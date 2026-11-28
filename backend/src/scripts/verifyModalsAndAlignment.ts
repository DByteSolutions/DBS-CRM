import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { connectDatabase, disconnectDatabase } from '../database/connection.js';
import { UserModel } from '../models/identity/index.js';
import { createAuthenticatedSession } from '../modules/auth/session.service.js';

const ARTIFACT_DIR = '/Users/deepanshtyagi/.gemini/antigravity/brain/e8ddfb2b-ef73-4afa-a159-d68b3b40defe';
const CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const DEBUG_PORT = 9238;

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

  await disconnectDatabase();
  return session.rawSessionToken;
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
        // ignore
      }
    };
    if (ws.addEventListener) ws.addEventListener('message', handleMsg);
    else if (ws.on) ws.on('message', handleMsg);
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function captureScreenshot(ws: any, outputFile: string) {
  const result: any = await sendCDP(ws, 'Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  fs.writeFileSync(outputFile, Buffer.from(result.data, 'base64'));
  console.log(`Saved screenshot: ${outputFile}`);
}

async function evalInPage(ws: any, expression: string) {
  return sendCDP(ws, 'Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
}

async function main() {
  console.log('1. Getting auth session token...');
  const token = await getAuthToken();
  console.log('Token ready.');

  console.log('2. Starting headless Chrome on port', DEBUG_PORT);
  const chromeProcess = spawn(
    CHROME_PATH,
    [
      '--headless=new',
      '--disable-gpu',
      `--remote-debugging-port=${DEBUG_PORT}`,
      '--user-data-dir=/tmp/chrome-modals-test',
      '--window-size=1440,900',
      'about:blank',
    ],
    { stdio: 'ignore' }
  );

  await sleep(1500);

  try {
    const newTabRes = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/new?about:blank`, { method: 'PUT' });
    const tabData: any = await newTabRes.json();
    const ws = new WebSocket(tabData.webSocketDebuggerUrl);
    await new Promise((resolve) => {
      if (ws.addEventListener) ws.addEventListener('open', resolve);
      else (ws as any).on('open', resolve);
    });

    await sendCDP(ws, 'Page.enable');
    await sendCDP(ws, 'Network.enable');

    await sendCDP(ws, 'Network.setCookie', {
      name: 'dbs_session',
      value: token,
      domain: 'localhost',
      path: '/',
      httpOnly: true,
      sameSite: 'Lax',
      url: 'http://localhost:3000',
    });

    // -------------------------------------------------------------
    // 1. CLIENTS PAGE: Click '+' on Account Types
    // -------------------------------------------------------------
    console.log('Navigating to http://localhost:3000/clients...');
    await sendCDP(ws, 'Page.navigate', { url: 'http://localhost:3000/clients' });
    await sleep(4000);

    console.log('Clicking "+" button in ACCOUNT TYPES sidebar...');
    await evalInPage(ws, `
      (() => {
        const btn = document.querySelector('button[title="Add Account Type"]');
        if (btn) btn.click();
      })()
    `);
    await sleep(1000);

    await captureScreenshot(ws, path.join(ARTIFACT_DIR, 'clients_add_account_type_modal.png'));

    // Close modal
    await evalInPage(ws, `
      (() => {
        const cancel = Array.from(document.querySelectorAll('button')).find(b => b.textContent?.trim() === 'Cancel');
        if (cancel) cancel.click();
      })()
    `);
    await sleep(500);

    // -------------------------------------------------------------
    // 2. PROJECTS PAGE: Main layout + Search/Filter Alignment
    // -------------------------------------------------------------
    console.log('Navigating to http://localhost:3000/projects...');
    await sendCDP(ws, 'Page.navigate', { url: 'http://localhost:3000/projects' });
    await sleep(4000);

    await captureScreenshot(ws, path.join(ARTIFACT_DIR, 'projects_aligned_filters_verified.png'));

    // -------------------------------------------------------------
    // 3. PROJECTS PAGE: Click '+' on Project Types
    // -------------------------------------------------------------
    console.log('Clicking "+" button in Project Types sidebar...');
    await evalInPage(ws, `
      (() => {
        const btn = document.querySelector('button[title="Add Project Type"]');
        if (btn) btn.click();
      })()
    `);
    await sleep(1000);

    await captureScreenshot(ws, path.join(ARTIFACT_DIR, 'projects_add_type_modal.png'));

    // Close modal
    await evalInPage(ws, `
      (() => {
        const cancel = Array.from(document.querySelectorAll('button')).find(b => b.textContent?.trim() === 'Cancel');
        if (cancel) cancel.click();
      })()
    `);
    await sleep(500);

    // -------------------------------------------------------------
    // 3b. PROJECTS PAGE: Click '+' on Saved Views
    // -------------------------------------------------------------
    console.log('Clicking "+" button in Saved Views sidebar...');
    await evalInPage(ws, `
      (() => {
        const btn = document.querySelector('button[title="Save current view"]');
        if (btn) btn.click();
      })()
    `);
    await sleep(1000);

    await captureScreenshot(ws, path.join(ARTIFACT_DIR, 'projects_save_view_modal.png'));

    // Close modal
    await evalInPage(ws, `
      (() => {
        const cancel = Array.from(document.querySelectorAll('button')).find(b => b.textContent?.trim() === 'Cancel');
        if (cancel) cancel.click();
      })()
    `);
    await sleep(500);

    // -------------------------------------------------------------
    // 4. PROJECTS PAGE: Click "+ Add Project"
    // -------------------------------------------------------------
    console.log('Clicking "+ Add Project" button...');
    await evalInPage(ws, `
      (() => {
        const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent?.includes('Add Project'));
        if (btn) btn.click();
      })()
    `);
    await sleep(1000);

    await captureScreenshot(ws, path.join(ARTIFACT_DIR, 'projects_add_project_modal.png'));

    // Close modal
    await evalInPage(ws, `
      (() => {
        const cancel = Array.from(document.querySelectorAll('button')).find(b => b.textContent?.trim() === 'Cancel');
        if (cancel) cancel.click();
      })()
    `);
    await sleep(500);

    // -------------------------------------------------------------
    // 5. PROJECTS PAGE: Click "Manage Columns"
    // -------------------------------------------------------------
    console.log('Clicking "Manage Columns" button...');
    await evalInPage(ws, `
      (() => {
        const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent?.includes('Manage Columns'));
        if (btn) btn.click();
      })()
    `);
    await sleep(1000);

    await captureScreenshot(ws, path.join(ARTIFACT_DIR, 'projects_manage_columns_modal.png'));

    ws.close();
    console.log('All requested modals and alignment screenshots captured successfully!');
  } finally {
    chromeProcess.kill();
  }
}

main().catch((err) => {
  console.error('Test error:', err);
  process.exit(1);
});
