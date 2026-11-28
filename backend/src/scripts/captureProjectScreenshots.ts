import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { connectDatabase, disconnectDatabase } from '../database/connection.js';
import { UserModel } from '../models/identity/index.js';
import { ProjectModel } from '../models/projects/index.js';
import { createAuthenticatedSession } from '../modules/auth/session.service.js';

const ARTIFACT_DIR = '/Users/deepanshtyagi/.gemini/antigravity/brain/e8ddfb2b-ef73-4afa-a159-d68b3b40defe';
const CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const DEBUG_PORT = 9226;

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function getAuthToken() {
  await connectDatabase();
  const user = await UserModel.findOne({ status: 'ACTIVE' }).lean();
  if (!user) throw new Error('No active user found');

  const session = await createAuthenticatedSession({
    userId: user._id,
    primaryRole: user.primaryRole || 'SUPER_ADMIN',
    assuranceLevel: 'MFA_VERIFIED',
    ipAddress: '127.0.0.1',
    userAgent: 'HeadlessScreenshotTester',
  });

  const firstProject = await ProjectModel.findOne({ isDeleted: false }).lean();
  await disconnectDatabase();

  return {
    token: session.rawSessionToken,
    projectId: firstProject?._id ? firstProject._id.toString() : 'PRJ-2026-001',
  };
}

async function sendCDP(ws: any, method: string, params: any = {}) {
  const id = Math.floor(Math.random() * 1000000);
  return new Promise((resolve, reject) => {
    const handleMsg = (event: any) => {
      try {
        const raw = event?.data ?? event;
        const msg = JSON.parse(raw.toString());
        if (msg.id === id) {
          if (ws.removeEventListener) ws.removeEventListener('message', handleMsg);
          else if (ws.removeListener) ws.removeListener('message', handleMsg);
          if (msg.error) reject(msg.error);
          else resolve(msg.result);
        }
      } catch (err) {
        // ignore non-json
      }
    };
    if (ws.addEventListener) ws.addEventListener('message', handleMsg);
    else if (ws.on) ws.on('message', handleMsg);
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function captureUrl(ws: any, url: string, outputFile: string, waitTime = 4000) {
  console.log(`Navigating to ${url}...`);
  await sendCDP(ws, 'Page.navigate', { url });
  await sleep(waitTime);

  console.log(`Capturing screenshot to ${outputFile}...`);
  const result: any = await sendCDP(ws, 'Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: false,
  });

  fs.writeFileSync(outputFile, Buffer.from(result.data, 'base64'));
  console.log(`Saved screenshot: ${outputFile} (${Math.round((result.data.length * 0.75) / 1024)} KB)`);
}

async function clickTabAndCapture(ws: any, tabText: string, outputFile: string, waitTime = 3000) {
  console.log(`Clicking tab containing text: ${tabText}...`);
  await sendCDP(ws, 'Runtime.evaluate', {
    expression: `
      (() => {
        const buttons = Array.from(document.querySelectorAll('button'));
        const target = buttons.find(b => b.textContent && b.textContent.includes('${tabText}'));
        if (target) {
          target.click();
          return true;
        }
        return false;
      })()
    `,
  });
  await sleep(waitTime);

  console.log(`Capturing screenshot to ${outputFile}...`);
  const result: any = await sendCDP(ws, 'Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: false,
  });

  fs.writeFileSync(outputFile, Buffer.from(result.data, 'base64'));
  console.log(`Saved screenshot: ${outputFile} (${Math.round((result.data.length * 0.75) / 1024)} KB)`);
}

async function main() {
  console.log('1. Fetching auth session from database...');
  const { token, projectId } = await getAuthToken();
  console.log('Got session token and projectId:', projectId);

  console.log('2. Starting headless Chrome with remote debugging on port', DEBUG_PORT);
  const chromeProcess = spawn(
    CHROME_PATH,
    [
      '--headless',
      '--disable-gpu',
      `--remote-debugging-port=${DEBUG_PORT}`,
      '--user-data-dir=/tmp/chrome-dbs-project-runner',
      '--window-size=1440,900',
      'about:blank',
    ],
    { stdio: 'ignore' }
  );

  await sleep(2000);

  try {
    const versionRes = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/version`);
    const versionData: any = await versionRes.json();
    console.log('Connected to Chrome:', versionData.Browser);

    const newTabRes = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/new?about:blank`, { method: 'PUT' });
    const tabData: any = await newTabRes.json();
    const wsUrl = tabData.webSocketDebuggerUrl;

    const ws = new WebSocket(wsUrl);
    await new Promise((resolve) => {
      if (ws.addEventListener) ws.addEventListener('open', resolve);
      else (ws as any).on('open', resolve);
    });

    await sendCDP(ws, 'Page.enable');
    await sendCDP(ws, 'Network.enable');

    console.log('Setting auth cookie dbs_session...');
    await sendCDP(ws, 'Network.setCookie', {
      name: 'dbs_session',
      value: token,
      domain: 'localhost',
      path: '/',
      httpOnly: true,
      sameSite: 'Lax',
    });

    // 1. Projects Main View (Approved Layout 2)
    await captureUrl(
      ws,
      'http://localhost:3000/projects',
      path.join(ARTIFACT_DIR, 'projects_layout2_verified.png'),
      4000
    );

    // 2. Kanban Board Tab
    await clickTabAndCapture(
      ws,
      'Kanban Board',
      path.join(ARTIFACT_DIR, 'projects_kanban_verified.png'),
      3000
    );

    // 3. Gantt Chart Tab
    await clickTabAndCapture(
      ws,
      'Gantt Chart',
      path.join(ARTIFACT_DIR, 'projects_gantt_verified.png'),
      3000
    );

    // 4. Resources / Team Workload Tab
    await clickTabAndCapture(
      ws,
      'Resources',
      path.join(ARTIFACT_DIR, 'projects_workload_verified.png'),
      3000
    );

    // 5. Project Details Page (/projects/:id)
    await captureUrl(
      ws,
      `http://localhost:3000/projects/${projectId}`,
      path.join(ARTIFACT_DIR, 'projects_details_verified.png'),
      4000
    );

    ws.close();
    console.log('All screenshots captured successfully!');
  } finally {
    chromeProcess.kill();
  }
}

main().catch((err) => {
  console.error('Error in captureProjectScreenshots:', err);
  process.exit(1);
});
