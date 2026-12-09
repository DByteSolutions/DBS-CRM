import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { setTimeout as delay } from 'node:timers/promises';
const workspace = process.argv[2];
if (!workspace?.startsWith('/tmp/dreambyte-enterprise.')) throw new Error('Disposable QA workspace required');
const require = createRequire(workspace + '/backend/package.json');
const accounts = JSON.parse(fs.readFileSync(workspace + '/credentials.json','utf8'));
const { generateTotpCodeForStep } = require('./dist/modules/auth/mfa.service.js');
const base = 'http://localhost:30430';
const tab = (await fetch('http://127.0.0.1:9240/json/list').then(r=>r.json())).find(t=>t.type==='page');
const socket = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((resolve,reject)=>{socket.addEventListener('open',resolve,{once:true});socket.addEventListener('error',reject,{once:true});});
let seq=0;
const pending=new Map(), events=[];
socket.addEventListener('message',({data})=>{
  const {id,result,error,method,params}=JSON.parse(data);
  if (method==='Network.responseReceived') {
    const url=new URL(params.response.url);
    if(url.port==='20438') events.push({path:url.pathname,status:params.response.status});
    if(url.port==='20438' && params.response.status>=400) console.log(JSON.stringify({network:pathOnly(url),status:params.response.status}));
  }
  if(method==='Runtime.exceptionThrown') console.log(JSON.stringify({browserException:params.exceptionDetails.text}));
  if (!pending.has(id)) return;
  const next=pending.get(id);pending.delete(id);if(error) next.reject(new Error(error.message));else next.resolve(result);
});
const pathOnly=url=>url.pathname;
function command(method,params={}) {const id=++seq;return new Promise((resolve,reject)=>{pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}));});}
async function evaluate(expression) {
  const {result,exceptionDetails}=await command('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
  if(exceptionDetails) throw new Error(exceptionDetails.exception?.description??exceptionDetails.text);
  return result.value;
}
async function waitFor(fn, label = 'browser state') {
  for(let i=0;i<45;i++){try {if(await fn())return;}catch{} await delay(120);}
  throw new Error('Timed out waiting for '+label);
}
const wait = (expression,label) => waitFor(()=>evaluate(expression),label);
async function step(id,description,fn){
  if (process.env.QA_BROWSER_RETRY && !process.env.QA_BROWSER_RETRY.split(',').includes(id)) return;
  try{const evidence=await fn(); console.log(JSON.stringify({id,description,status:'PASS',evidence}));}
  catch(error){
    console.log(JSON.stringify({id,description,status:'FAIL',error:error.message,at:await evaluate('location.pathname').catch(()=>null)}));
    if (!await evaluate("location.pathname.startsWith('/login')").catch(()=>true)) {
      const shot=await command('Page.captureScreenshot',{format:'png'}).catch(()=>null);
      if(shot) fs.writeFileSync('qa-reports/evidence/'+id+'.png',Buffer.from(shot.data,'base64'));
    }
  }
}
const go=path=>command('Page.navigate',{url:base+path});
async function fill(name,value){
  await evaluate(`(() => {const input=document.querySelector('input[name="'+${JSON.stringify(name)}+'"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,${JSON.stringify(value)}); input.dispatchEvent(new Event('input',{bubbles:true}));})()`);
}
async function click(expression) {
  const point=await evaluate(`(() => {const element=${expression}; element.scrollIntoView({block:'nearest',inline:'nearest'});const r=element.getBoundingClientRect();const x=r.left+r.width/2,y=r.top+r.height/2;return {x,y,hit:element.contains(document.elementFromPoint(x,y))};})()`);
  assert.ok(point.hit,'Target is clipped or covered');
  for(const type of ['mousePressed','mouseReleased'])await command('Input.dispatchMouseEvent',{type,x:point.x,y:point.y,button:'left',clickCount:1});
}
const signInButton="document.querySelector('form button[type=submit]')";
const visibleMenu="Array.from(document.body.children).find(e=>e.style.position==='fixed' && e.style.zIndex==='49' && getComputedStyle(e).visibility==='visible')";
const selectors="document.querySelectorAll('table [data-action-dropdown-trigger]')";
async function signIn(account) {
  await go('/login');
  await wait("Boolean(document.querySelector('input[name=email]'))",'login form');
  await fill('email',account.email);
  await fill('password',account.password);
  await click(signInButton);
  if (account.secret) {
    await wait("Boolean(document.querySelector('input[name=totpCode]'))",'MFA challenge');
    await fill('totpCode',generateTotpCodeForStep(account.secret,Math.floor(Date.now()/30000)));
    await click(signInButton);
  }
  await wait("location.pathname !== '/login' && Boolean(document.querySelector('main'))",'signed in workspace');
}
async function pageSmoke(path, api, content) {
  const start=events.length;
  await go(path);
  await waitFor(()=>events.slice(start).some(e=>e.path===api && e.status===200),api+' HTTP 200');
  await wait("location.pathname === "+JSON.stringify(path.split('?')[0])+" && Boolean(document.querySelector('main'))",'workspace render');
  if(content) await wait(content,'authorized records');
  return {http:200,path,rows:await evaluate("document.querySelectorAll('main tbody tr').length")};
}
await command('Page.enable');
await command('Runtime.enable');
await command('Network.enable');
await command('Network.clearBrowserCookies');
await command('Network.setBlockedURLs',{urls:['https://dbs-crm-nine.vercel.app/*','https://dream-byte-crm-backend.onrender.com/*','http://localhost:5001/*','http://127.0.0.1:5001/*']});
await command('Emulation.setFocusEmulationEnabled',{enabled:true});
await command('Emulation.setDeviceMetricsOverride',{width:1536,height:1300,deviceScaleFactor:1,mobile:false});
try {
  if (process.env.QA_BROWSER_RETRY) {
    for (const cookie of JSON.parse(fs.readFileSync(workspace+'/admin-browser-session.json','utf8'))) {
      await command('Network.setCookie',{...cookie,url:base,httpOnly:cookie.name==='dbs_session',sameSite:'Lax'});
    }
  }
  await step('B01','Anonymous protected route redirects to login',async()=>{await go('/projects');await wait("location.pathname === '/login'","login redirect");return 'Redirected from /projects';});
  await step('B02','Incorrect password is rejected in the browser',async()=>{
    await wait("Boolean(document.querySelector('input[name=email]'))",'login form');
    const start=events.length;
    await fill('email',accounts.EMPLOYEE.email);await fill('password','deliberately-incorrect-qa-password');await click(signInButton);
    await waitFor(()=>events.slice(start).some(e=>e.path==='/api/v1/auth/login'&&e.status===401),'incorrect password 401');
    assert.equal(await evaluate('location.pathname'),'/login');return 'HTTP 401 and stayed on sign-in';
  });
  await step('B03','Employee login succeeds and session persists across refresh',async()=>{
    await signIn(accounts.EMPLOYEE);
    const landing=await evaluate('location.pathname');
    const start=events.length;await command('Page.reload');
    await waitFor(()=>events.slice(start).some(e=>e.path==='/api/v1/auth/me'&&e.status===200),'session restore');
    return {landing,sessionAfterRefresh:200};
  });
  await step('B04','Employee cannot open Admin Roles directly',async()=>{
    await go('/admin/permissions');
    await wait("location.pathname !== '/admin/permissions' && Boolean(document.querySelector('main'))",'restricted route redirect');
    return await evaluate('location.pathname');
  });
  await step('B05','Employee logout invalidates browser access',async()=>{
    const status=await evaluate(`(async()=>{const token=document.cookie.split('; ').find(c=>c.startsWith('dbs_csrf='))?.split('=')[1];return (await fetch('http://localhost:20438/api/v1/auth/logout',{method:'POST',credentials:'include',headers:{'X-CSRF-Token':decodeURIComponent(token??'')}})).status})()`);
    assert.equal(status,200);await go('/projects');await wait("location.pathname === '/login'","login redirect after logout");
    return 'Logout REST request succeeded and protected page redirected';
  });
  if (!process.env.QA_BROWSER_RETRY) await command('Network.clearBrowserCookies');
  await step('B06','Super Admin signs in through the browser MFA challenge',async()=>{
    await signIn(accounts.SUPER_ADMIN);
    const data=await evaluate("(async()=>{const r=await fetch('http://localhost:20438/api/v1/auth/me',{credentials:'include'});const j=await r.json();return {status:r.status,role:j.data?.user?.primaryRole};})()");
    assert.deepEqual(data,{status:200,role:'SUPER_ADMIN'});return data;
  });
  const adminCookies=(await command('Network.getCookies',{urls:[base,'http://localhost:20438']})).cookies;
  if (!process.env.QA_BROWSER_RETRY) fs.writeFileSync(workspace+'/admin-browser-session.json',JSON.stringify(adminCookies.filter(c=>['dbs_session','dbs_csrf'].includes(c.name)).map(c=>({name:c.name,value:c.value}))),{mode:0o600});
  await step('B07','Team rows load and search changes the rendered result',async()=>{
    await pageSmoke('/team','/api/v1/teams',"document.querySelectorAll('main tbody tr').length > 2");
    const input=`document.querySelector('input[placeholder^="Search teams"]')`;
    await evaluate(`(()=>{const el=${input};Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'qa-no-matching-team-994');el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    await wait("document.querySelector('main').innerText.includes('No teams found.')",'filtered empty state');
    return 'Populated rows changed to a filtered empty state';
  });
  await step('B08','Employee directory renders after refresh',async()=>{
    const before=await pageSmoke('/admin/employees','/api/v1/employees',"document.querySelectorAll('main tbody tr').length > 2");
    await command('Page.reload');await wait("document.querySelectorAll('main tbody tr').length > 2",'employee records after refresh');
    return before;
  });
  await step('B09','Admin Employee Requests renders the named fixture',()=>pageSmoke('/admin/requests','/api/v1/employee-requests',"document.querySelector('main').innerText.includes('QA-AUDIT-001')"));
  await step('B10','Prospect dropdown opens first, middle and last with no table geometry change',async()=>{
    await pageSmoke('/data-collection','/api/v1/data-collection/prospects',`${selectors}.length>=10`);
    const results=[];
    for (const index of [0,4,9]) {
      const snapshot=()=>evaluate("JSON.stringify(Array.from(document.querySelectorAll('header,aside,table,tr')).map(e=>e.getBoundingClientRect().toJSON()))");
      const before=await snapshot();
      await click(`${selectors}[${index}]`);
      await wait(`Boolean(${visibleMenu})`,'portalled menu');
      const direction=await evaluate(`(${visibleMenu}).getBoundingClientRect().bottom <= ${selectors}[${index}].getBoundingClientRect().top + 1 ? 'up' : 'down'`);
      assert.equal(before,await snapshot());
      for(const type of ['keyDown','keyUp']) await command('Input.dispatchKeyEvent',{type,key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
      await wait(`!(${visibleMenu})`,'Escape dismissal');
      results.push(direction);
    }
    assert.deepEqual(results,['down','down','up']);return results;
  });
  await step('B11','Live prospect Verify action persists and disappears after reload',async()=>{
    const index=await evaluate("Array.from(document.querySelectorAll('main tbody tr')).findIndex(row=>row.innerText.includes('Pending'))");
    assert.ok(index>=0,'No pending fixture');
    const company=await evaluate(`${selectors}[${index}].closest('tr').cells[2].textContent.trim()`);
    await click(`${selectors}[${index}]`);
    await wait(`Boolean(${visibleMenu})`,'prospect actions');
    const verify=`Array.from((${visibleMenu}).querySelectorAll('button')).find(e=>e.textContent.trim()==='Mark Verified')`;
    assert.ok(await evaluate(`Boolean(${verify})`),'Missing action');
    const start=events.length;
    await click(verify);
    await waitFor(()=>events.slice(start).some(e=>e.path.endsWith('/verify')&&e.status===200),'verification HTTP 200');
    const recordPath=events.slice(start).find(e=>e.path.endsWith('/verify')&&e.status===200).path.replace(/\/verify$/,'');
    await command('Page.reload');
    await wait(`Array.from(document.querySelectorAll('main tbody tr')).some(row=>row.innerText.includes(${JSON.stringify(company)}) && row.innerText.includes('Verified'))`,'verified state after refresh');
    return {company,recordPath};
  });
  let number=12;
  for(const [path,api] of [
    ['/dashboard','/api/v1/dashboard/workspace'],['/leads','/api/v1/leads'],['/clients','/api/v1/clients'],['/deals','/api/v1/deals'],['/projects','/api/v1/projects'],['/tasks','/api/v1/tasks'],['/inquiries','/api/v1/internal-inquiries'],['/admin/attendance','/api/v1/attendance/daily'],['/admin/resumes','/api/v1/candidates'],['/admin/documents','/api/v1/employee-documents'],['/calendar','/api/v1/calendar/events'],['/chat','/api/v1/chat/conversations'],['/admin/quotations','/api/v1/finance/quotations'],['/admin/invoices','/api/v1/finance/invoices']
  ]) await step('B'+number++,path+' route and expected API smoke',()=>pageSmoke(path,api));
  for (const [id,path,api] of [
    ['B26','/team/hierarchy','/api/v1/teams/reporting-hierarchy'],
    ['B27','/team/configuration','/api/v1/teams'],
    ['B28','/team/work-schedules','/api/v1/teams/workday-templates'],
    ['B29','/reports','/api/v1/reports/overview'],
    ['B30','/admin/accounts','/api/v1/admin/accounts'],
    ['B31','/admin/settings','/api/v1/settings'],
  ]) await step(id,path+' browser route smoke',()=>pageSmoke(path,api));
  await step('B32','Finance overview displays the invoices returned by its API',async()=>{
    await pageSmoke('/admin/finance?tab=invoices','/api/v1/finance/invoices');
    await wait("document.querySelector('main').innerText.includes('No invoices found.') || document.querySelectorAll('main tbody tr').length > 0",'resolved invoices tab');
    const result=await evaluate("(async()=>{const r=await fetch('http://localhost:20438/api/v1/finance/invoices',{credentials:'include'});const j=await r.json();return {http:r.status,records:j.data?.length ?? 0,empty:document.querySelector('main').innerText.includes('No invoices found.')}})()");
    console.log(JSON.stringify({id:'B32-evidence',...result}));
    assert.ok(result.http===200&&result.records>0,'Invoices fixture missing');
    assert.equal(result.empty,false,'Invoice UI reports no rows although its HTTP 200 returned '+result.records+' records');
    return result;
  });
  await step('B33','Finance overview displays the quotations returned by its API',async()=>{
    await pageSmoke('/admin/finance?tab=quotations','/api/v1/finance/quotations');
    await wait("document.querySelector('main').innerText.includes('No quotations found.') || document.querySelectorAll('main tbody tr').length > 0",'resolved quotations tab');
    const result=await evaluate("(async()=>{const r=await fetch('http://localhost:20438/api/v1/finance/quotations',{credentials:'include'});const j=await r.json();return {http:r.status,records:j.data?.length ?? 0,empty:document.querySelector('main').innerText.includes('No quotations found.')}})()");
    console.log(JSON.stringify({id:'B33-evidence',...result}));
    assert.ok(result.http===200&&result.records>0,'Quotations fixture missing');
    assert.equal(result.empty,false,'Quotation UI reports no rows although its HTTP 200 returned '+result.records+' records');
    return result;
  });
  await step('B36','Finance search carries through to invoice and quotation tabs',async()=>{
    await pageSmoke('/admin/finance?tab=overview','/api/v1/finance/overview');
    const references=await evaluate("(async()=>{const [i,q]=await Promise.all([fetch('http://localhost:20438/api/v1/finance/invoices',{credentials:'include'}).then(r=>r.json()),fetch('http://localhost:20438/api/v1/finance/quotations',{credentials:'include'}).then(r=>r.json())]);return {invoice:i.data?.[0]?.invoiceNumber,quotation:q.data?.[0]?.quoteNumber}})()");
    assert.ok(references.invoice&&references.quotation,'Finance search fixtures were not available');
    await evaluate(`(()=>{const el=Array.from(document.querySelectorAll('main input')).find(input=>input.placeholder==='Search invoice/client...');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,${JSON.stringify(references.invoice)});el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    const invoiceStart=events.length;
    await waitFor(()=>events.slice(invoiceStart).some(e=>e.path==='/api/v1/finance/invoices'&&e.status===200),'searched invoices response');
    await click("Array.from(document.querySelectorAll('main button')).find(e=>e.innerText.includes('Invoices & Billing'))");
    await wait("document.querySelectorAll('main tbody tr').length===1",'filtered invoice row');
    assert.ok(await evaluate(`document.querySelector('main tbody tr').innerText.includes(${JSON.stringify(references.invoice)})`));
    await click("Array.from(document.querySelectorAll('main button')).find(e=>e.innerText.includes('Finance Overview'))");
    await evaluate(`(()=>{const el=Array.from(document.querySelectorAll('main input')).find(input=>input.placeholder==='Search invoice/client...');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,${JSON.stringify(references.quotation)});el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    const quoteStart=events.length;
    await waitFor(()=>events.slice(quoteStart).some(e=>e.path==='/api/v1/finance/quotations'&&e.status===200),'searched quotations response');
    await click("Array.from(document.querySelectorAll('main button')).find(e=>e.innerText.includes('Quotations'))");
    await wait("document.querySelectorAll('main tbody tr').length===1",'filtered quotation row');
    assert.ok(await evaluate(`document.querySelector('main tbody tr').innerText.includes(${JSON.stringify(references.quotation)})`));
    return {invoice:references.invoice,invoiceRows:1,quotation:references.quotation,quotationRows:1};
  });
  await step('B37','Finance Overview shows an API error instead of a false empty invoices state',async()=>{
    await command('Network.setBlockedURLs',{urls:['https://dbs-crm-nine.vercel.app/*','https://dream-byte-crm-backend.onrender.com/*','http://localhost:5001/*','http://127.0.0.1:5001/*','http://localhost:20438/api/v1/finance/invoices*']});
    await go('/admin/finance?tab=invoices');
    await wait("document.querySelector('main').innerText.includes('Unable to load invoices.')",'invoice API error state');
    const state=await evaluate("({error:document.querySelector('main').innerText.includes('Unable to load invoices.'),empty:document.querySelector('main').innerText.includes('No invoices found.')})");
    assert.deepEqual(state,{error:true,empty:false});
    await command('Network.setBlockedURLs',{urls:['https://dbs-crm-nine.vercel.app/*','https://dream-byte-crm-backend.onrender.com/*','http://localhost:5001/*','http://127.0.0.1:5001/*']});
    return state;
  });
  await step('B38','Finance Overview shows an API error instead of a false empty quotations state',async()=>{
    await command('Network.setBlockedURLs',{urls:['https://dbs-crm-nine.vercel.app/*','https://dream-byte-crm-backend.onrender.com/*','http://localhost:5001/*','http://127.0.0.1:5001/*','http://localhost:20438/api/v1/finance/quotations*']});
    await go('/admin/finance?tab=quotations');
    await wait("document.querySelector('main').innerText.includes('Unable to load quotations.')",'quotation API error state');
    const state=await evaluate("({error:document.querySelector('main').innerText.includes('Unable to load quotations.'),empty:document.querySelector('main').innerText.includes('No quotations found.')})");
    assert.deepEqual(state,{error:true,empty:false});
    await command('Network.setBlockedURLs',{urls:['https://dbs-crm-nine.vercel.app/*','https://dream-byte-crm-backend.onrender.com/*','http://localhost:5001/*','http://127.0.0.1:5001/*']});
    return state;
  });
  await step('B34','Employee sees the approved request after reload',async()=>{
    await command('Network.clearBrowserCookies');
    await signIn(accounts.EMPLOYEE);
    const before=await pageSmoke('/requests','/api/v1/employee-requests',"document.querySelector('main').innerText.includes('QA-AUDIT-001')");
    await command('Page.reload');
    await wait("document.querySelector('main')?.innerText.includes('QA-AUDIT-001') && document.querySelector('main').innerText.includes('Approved')",'approved request on refresh');
    return before;
  });
  await step('B35','Sidebar Log out button revokes access',async()=>{
    const button="Array.from(document.querySelectorAll('aside button')).find(el=>el.textContent.trim().toLowerCase()==='log out')";
    await wait(`Boolean(${button})`,'sidebar Log out button');
    await click(button);
    await wait("location.pathname === '/login'",'logout landing');
    await go('/requests');
    await wait("location.pathname === '/login'",'anonymous requests protection');
    return 'Clicked sidebar Log out and protected page redirected to login';
  });
} finally {
  await go('/login').catch(()=>{});
  await command('Network.clearBrowserCookies').catch(()=>{});
  socket.close();
}
