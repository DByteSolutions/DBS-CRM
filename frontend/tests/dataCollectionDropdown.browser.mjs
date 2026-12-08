// Run against the local frontend and a disposable Chrome profile with remote debugging enabled.
// Node must provide the built-in WebSocket client. No CRM credentials or backend are required.
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';

const appUrl = process.env.CRM_BROWSER_APP_URL ?? 'http://localhost:3000';
const debuggerUrl = process.env.CRM_BROWSER_DEBUG_URL ?? 'http://127.0.0.1:9228';
const tabs = await fetch(`${debuggerUrl}/json/list`).then((response) => response.json());
const tab = tabs.find((target) => target.type === 'page' && target.url === 'about:blank');
assert.ok(tab, 'Open a blank tab in the disposable Chrome profile');
const socket = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true });
  socket.addEventListener('error', reject, { once: true });
});

let nextId = 0;
const pending = new Map();
socket.addEventListener('message', ({ data }) => {
  const { id, result, error } = JSON.parse(data);
  const request = pending.get(id);
  if (!request) return;
  pending.delete(id);
  if (error) request.reject(new Error(JSON.stringify(error)));
  else request.resolve(result);
});

function command(method, params = {}) {
  const id = ++nextId;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const { result, exceptionDetails } = await command('Runtime.evaluate', {
    expression,
    returnByValue: true,
  });
  assert.ok(!exceptionDetails, exceptionDetails?.exception?.description);
  return result.value;
}

async function waitFor(expression) {
  for (let attempt = 0; attempt < 150; attempt++) {
    if (await evaluate(expression)) return;
    await delay(200);
  }
  assert.fail(`Timed out on ${await evaluate('location.href')} waiting for ${expression}`);
}

function installApiFixture() {
  const now = new Date().toISOString();
  const prospects = Array.from({ length: 10 }, (_, index) => ({
    _id: String(index + 1),
    prospectCode: `P-${index + 1}`,
    companyName: `Fixture prospect ${index + 1}`,
    contactPerson: { name: 'Test contact' },
    source: 'Manual',
    status: 'Active',
    verificationStatus: index === 4 ? 'Converted to Lead' : 'Pending',
    isDuplicate: index === 0,
    duplicateStatus: index === 0 ? 'Possible' : 'None',
    createdAt: now,
    updatedAt: now,
  }));
  const fetchPage = window.fetch.bind(window);
  window.fetch = async (input, options) => {
    const url = new URL(input instanceof Request ? input.url : input, location.href);
    if (!url.pathname.includes('/api/v1/')) return fetchPage(input, options);
    let data = {};
    if (url.pathname.endsWith('/auth/me')) {
      data = {
        user: {
          id: 'dropdown-browser-fixture',
          email: 'example@example.test',
          primaryRole: 'SUPER_ADMIN',
          status: 'ACTIVE',
          mfaEnabled: true,
          themePreference: 'light',
          employee: { id: 'fixture', employeeCode: 'TEST', fullName: 'Test User' },
        },
        roleAssignments: [],
        effectiveGrants: {
          modules: { data_collection: { actions: ['view', 'edit'], scope: 'all' } },
          sensitiveGrants: [],
        },
        session: { assuranceLevel: 'MFA_VERIFIED', expiresAt: '2099-01-01T00:00:00Z' },
      };
    } else if (url.pathname.endsWith('/data-collection/prospects')) {
      data = {
        prospects,
        total: 20,
        statusCounts: { all: 20, pending: 9, verified: 0, duplicates: 1, converted: 1 },
      };
    } else if (url.pathname.endsWith('/attendance/me/history')) {
      data = {
        items: Array.from({ length: 7 }, (_, index) => ({
          id: String(index + 1),
          attendanceDate: '2026-01-0' + (index + 1),
          status: 'Present',
          checkInTime: null,
          checkOutTime: null,
          workDurationMinutes: null,
          workArrangement: 'Work From Office',
          finalizationState: 'PROVISIONAL',
          exceptionCodes: [],
          remarks: '',
        })),
        calendarDays: [],
      };
    } else {
      const prospect = prospects.find((row) => url.pathname.endsWith(`/prospects/${row._id}`));
      if (prospect) data = { prospect };
    }
    return Response.json({ success: true, data });
  };
}

const triggers = "document.querySelectorAll('table [data-action-dropdown-trigger]')";
const menu = "Array.from(document.body.children).find(node => node.style.visibility === 'visible' && node.textContent.includes('Edit Prospect'))";

async function click(element) {
  const { x, y, hit } = await evaluate(`(() => {
    const target = (${element});
    const rect = target.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    return { x, y, hit: target.contains(document.elementFromPoint(x, y)) };
  })()`);
  assert.ok(hit, `Click target at (${x}, ${y}) is clipped or covered: ${element}`);
  await command('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await command('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
}

async function escape() {
  await command('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await command('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await waitFor(`!(${menu})`);
}

async function open(index, direction, expectedActions) {
  const trigger = `${triggers}[${index}]`;
  await click(trigger);
  await waitFor(`Boolean(${menu})`);
  const geometry = await evaluate(`(() => {
    const trigger = (${trigger}).getBoundingClientRect();
    const panel = ${menu};
    const rect = panel.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    const table = (${triggers}[0]).closest('table').parentElement.getBoundingClientRect();
    return {
      rect: rect.toJSON(),
      trigger: trigger.toJSON(),
      table: table.toJSON(),
      style: panel.style.cssText,
      computed: [getComputedStyle(panel).top, getComputedStyle(panel).left, getComputedStyle(panel).position, panel.getAnimations().length, getComputedStyle(panel).transitionProperty, getComputedStyle(panel).animationName],
      above: rect.bottom <= trigger.top,
      below: rect.top >= trigger.bottom,
      fits: rect.top >= Math.max(0, table.top) - 1
        && rect.bottom <= Math.min(innerHeight, table.bottom) + 1
        && rect.left >= 0 && rect.right <= innerWidth
        && panel.contains(hit),
      count: panel.querySelectorAll('button').length,
      height: rect.height
    };
  })()`);
  assert.ok(geometry[direction], `Row ${index} direction: ${JSON.stringify(geometry)}`);
  assert.ok(geometry.fits, `Row ${index} clipping or stacking: ${JSON.stringify(geometry)}`);
  assert.equal(geometry.count, expectedActions);
  return geometry.height;
}

async function layoutSnapshot() {
  return evaluate(`(() => {
    const table = ${triggers}[0].closest('table');
    const describe = (node) => {
      const { x, y, width, height } = node.getBoundingClientRect();
      return { x, y, width, height, scrollTop: node.scrollTop, scrollLeft: node.scrollLeft };
    };
    return [describe(document.scrollingElement), ...Array.from(table.rows, describe),
      describe(table.parentElement), describe(table.parentElement.nextElementSibling)];
  })()`);
}

try {
  await command('Page.enable');
  await command('Emulation.setFocusEmulationEnabled', { enabled: true });
  await command('Emulation.setDeviceMetricsOverride', { width: 1536, height: 1300, deviceScaleFactor: 1, mobile: false });
  await command('Page.addScriptToEvaluateOnNewDocument', { source: `(${installApiFixture.toString()})()` });
  await command('Page.navigate', { url: `${appUrl}/data-collection` });
  await waitFor(`${triggers}.length === 10`);
  const before = await layoutSnapshot();
  const tall = await open(0, 'below', 5);
  assert.deepEqual(await layoutSnapshot(), before, 'Opening leaves rows, pagination, and scroll offsets unchanged');
  await escape();
  assert.ok(await evaluate(`document.activeElement === ${triggers}[0]`), 'Escape restores trigger focus');

  const short = await open(4, 'below', 2);
  assert.ok(tall > short, 'Panel height follows the available actions');
  await click("document.querySelector('table thead')");
  await waitFor(`!(${menu})`);

  await open(9, 'above', 4);
  assert.deepEqual(await layoutSnapshot(), before, 'Opening upward leaves the page layout unchanged');
  await escape();

  await command('Emulation.setDeviceMetricsOverride', { width: 400, height: 850, deviceScaleFactor: 1, mobile: false });
  await evaluate(`${triggers}[0].scrollIntoView({ block: 'center', inline: 'nearest' })`);
  await open(0, 'below', 5);
  await evaluate(`${triggers}[0].closest('table').parentElement.scrollLeft = 0`);
  await waitFor(`!(${menu})`);
  await evaluate(`${triggers}[0].scrollIntoView({ block: 'center', inline: 'nearest' })`);
  await open(0, 'below', 5);
  await click(`Array.from((${menu}).querySelectorAll('button')).find(button => button.textContent.includes('Edit Prospect'))`);
  await waitFor(`!(${menu}) && document.body.innerText.includes('Save Changes')`);

  await command('Emulation.setDeviceMetricsOverride', { width: 1536, height: 1300, deviceScaleFactor: 1, mobile: false });
  await command('Page.navigate', { url: `${appUrl}/my-attendance` });
  await waitFor(`${triggers}.length === 7`);
  await evaluate(`${triggers}[0].scrollIntoView({ block: 'center', inline: 'nearest' })`);
  await click(`${triggers}[0]`);
  const attendanceMenu = "Array.from(document.body.children).find(node => node.style.visibility === 'visible' && node.textContent.includes('Request Regularization'))";
  assert.ok(await evaluate(`Boolean(${attendanceMenu})`), JSON.stringify(await evaluate(`(() => {
    const trigger = ${triggers}[0];
    if (!trigger) return { removed: true };
    const ancestors = [];
    for (let node = trigger; node; node = node.parentElement) {
      const { overflowX, overflowY } = getComputedStyle(node);
      ancestors.push([node.tagName, overflowX, overflowY, node.getBoundingClientRect().toJSON()]);
    }
    return { expanded: trigger.getAttribute('aria-expanded'), ancestors };
  })()`)));
  const light = await evaluate(`getComputedStyle(${attendanceMenu}).backgroundColor`);
  await evaluate("document.documentElement.classList.add('dark')");
  const dark = await evaluate(`getComputedStyle(${attendanceMenu}).backgroundColor`);
  assert.notEqual(dark, light, 'The portalled attendance menu applies its dark surface');
  assert.equal(await evaluate(`(${attendanceMenu}).querySelector('a').getAttribute('href')`), '/requests');
  await escape();
  await waitFor(`!(${attendanceMenu})`);
  console.log('Browser dropdown checks passed for Data Collection and My Attendance (mock API).');
} finally {
  await command('Page.navigate', { url: 'about:blank' });
  socket.close();
}
