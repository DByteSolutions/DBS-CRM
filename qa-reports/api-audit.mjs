import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const workspace=process.argv[2];
if (!workspace?.startsWith('/tmp/dreambyte-enterprise.')) throw new Error('Disposable QA workspace required');
const require=createRequire(workspace+'/backend/package.json');
const {generateTotpCodeForStep}=require('./dist/modules/auth/mfa.service.js');
const {MongoClient,ObjectId}=require('mongoose').mongo;
const credentials=JSON.parse(fs.readFileSync(workspace+'/credentials.json','utf8'));
const dbName='dreambyte_enterprise_browser_qa';
const client=new MongoClient('mongodb://127.0.0.1:20437/'+dbName+'?replicaSet=rs0');
await client.connect();
const db=client.db(dbName);
const base='http://localhost:20438/api/v1';
const origin='http://localhost:30430';
const known=new Map();
const itemId=item=>item?._id??item?.id;
const objId=id=>new ObjectId(id);
async function request(jar, method, endpoint, payload, options={}) {
  assert.ok(endpoint.startsWith('/') && !endpoint.startsWith('//'));
  const headers={Origin:origin,Accept:'application/json','X-DBS-Client':'CRM'};
  if(jar.size) headers.Cookie=Array.from(jar,([name,value])=>name+'='+value).join('; ');
  if (method!=='GET' && jar.get('dbs_csrf') && !options.omitCsrf) headers['X-CSRF-Token']=jar.get('dbs_csrf');
  if(payload!==undefined) headers['Content-Type']='application/json';
  const response=await fetch(base+endpoint,{method,headers,body:payload===undefined?undefined:JSON.stringify(payload),redirect:'manual'});
  for(const cookie of response.headers.getSetCookie()){
    const [pair]=cookie.split(';'); const index=pair.indexOf('=');
    jar.set(pair.slice(0,index),pair.slice(index+1));
  }
  const isJson=response.headers.get('content-type')?.includes('application/json');
  return {http:response.status,body:isJson?await response.json():null};
}
function expect(response,status,label) {
  assert.equal(response.http,status,label+' returned '+response.http+' '+(response.body?.error?.code??''));
  return response.body?.data;
}
async function login(role) {
  if(known.has(role))return known.get(role);
  let jar=new Map();
  if(role==='SUPER_ADMIN'){
    jar=new Map(JSON.parse(fs.readFileSync(workspace+'/admin-browser-session.json','utf8')).map(c=>[c.name,c.value]));
  } else {
    const {email,password,secret}=credentials[role];
    expect(await request(jar,'GET','/auth/csrf'),200,'CSRF bootstrap');
    const totpCode=secret?generateTotpCodeForStep(secret,Math.floor(Date.now()/30000)):undefined;
    expect(await request(jar,'POST','/auth/login',{email,password,totpCode}),200,'Login '+role);
  }
  const me=expect(await request(jar,'GET','/auth/me'),200,'GET current session '+role);
  assert.equal(me.user.primaryRole,role==='SECOND_EMPLOYEE'?'EMPLOYEE':role);
  const office={jar,me};known.set(role,office);return office;
}
async function step(id,description,fn) {
  if (process.env.QA_CASES && !process.env.QA_CASES.split(',').includes(id)) return;
  try{console.log(JSON.stringify({id,description,status:'PASS',evidence:await fn()}));}
  catch(error){console.log(JSON.stringify({id,description,status:'FAIL',error:error.message}));}
}
try {
  const modules=[
    ['teams','/teams?limit=3'],
    ['hr_records','/employees/hr-records'],
    ['leads','/leads?limit=3'],
    ['projects','/projects?limit=3'],
    ['invoices','/finance/invoices?limit=3'],
    ['resumes','/candidates?limit=3'],
  ];
  for(const role of ['SUPER_ADMIN','SALES_MANAGER','PROJECT_MANAGER','HR','FINANCE','EMPLOYEE']){
    await step('R-'+role,'Six representative route permissions for '+role,async()=>{
      const {jar,me}=await login(role);
      const evidence=[];
      for(const [module,endpoint] of modules){
        const allowed=Boolean(me.effectiveGrants.modules[module]?.actions.includes('view'));
        const result=await request(jar,'GET',endpoint);
        evidence.push({module,wanted:allowed?200:403,actual:result.http});
      }
      assert.ok(evidence.every(one=>one.wanted===one.actual),JSON.stringify(evidence));
      return {assurance:me.session.assuranceLevel,checks:evidence};
    });
  }
  await step('A01','Unauthenticated request and missing CSRF token are rejected',async()=>{
    const missing=await request(new Map(),'GET','/employee-requests');
    expect(missing,401,'Unauthenticated request');
    const {jar}=await login('SUPER_ADMIN');
    const invalid=await request(jar,'POST','/data-collection/prospects',{companyName:'Not inserted'},{omitCsrf:true});
    expect(invalid,403,'Missing CSRF');
    assert.equal(await db.collection('prospects').countDocuments({companyName:'Not inserted'}),0);
    return {unauthenticated:missing.http,missingCsrf:invalid.http,inserted:0};
  });
  await step('A02','Prospect create, duplicate detection, verify, convert, and idempotent linked Lead',async()=>{
    const {jar}=await login('SUPER_ADMIN');
    const unique='Enterprise QA Prospect '+Date.now();
    const email='prospect-'+Date.now()+'@enterprise-qa.example.test';
    const payload={companyName:unique,contactPerson:{name:'Synthetic Contact',email},source:'Manual Entry'};
    const data=expect(await request(jar,'POST','/data-collection/prospects',payload),201,'Create prospect');
    const id=itemId(data.prospect), path='/data-collection/prospects/'+id;
    assert.equal((await db.collection('prospects').findOne({_id:objId(id)})).companyName,unique);
    const duplicate=expect(await request(jar,'POST','/data-collection/prospects',{...payload,companyName:unique+' duplicate'}),201,'Create duplicate');
    assert.equal(duplicate.prospect.isDuplicate,true);
    const verify=expect(await request(jar,'POST',path+'/verify',{decision:'Verified'}),200,'Verify prospect');
    assert.equal(verify.prospect.verificationStatus,'Verified');
    const converted=expect(await request(jar,'POST',path+'/convert'),200,'Convert prospect');
    const again=expect(await request(jar,'POST',path+'/convert'),200,'Repeat conversion');
    const leadId=itemId(converted.lead);
    assert.equal(itemId(again.lead),leadId);
    const lead=await db.collection('leads').findOne({_id:objId(leadId)});
    const prospect=await db.collection('prospects').findOne({_id:objId(id)});
    assert.equal(String(lead.originatingProspectId),id);
    assert.equal(String(prospect.convertedLeadId),leadId);
    return {prospect:id,lead:leadId,duplicate:'detected',reverseReferences:true,idempotent:true};
  });
  await step('A03','Employee request isolation, admin approval, and durable history',async()=>{
    const {jar:mine}=await login('EMPLOYEE');
    const {jar:other}=await login('SECOND_EMPLOYEE');
    const {jar:admin}=await login('SUPER_ADMIN');
    const list=expect(await request(mine,'GET','/employee-requests?view=mine'),200,'Requester list');
    const fixture=list.find(row=>row.requestId==='QA-AUDIT-001');
    assert.ok(fixture);
    const id=itemId(fixture), endpoint='/employee-requests/'+id;
    const forbidden=await request(other,'GET',endpoint);
    assert.ok([403,404].includes(forbidden.http),'Non-owner returned '+forbidden.http);
    const approved=expect(await request(admin,'POST',endpoint+'/approve',{notes:'Synthetic approval audit'}),200,'Approve request');
    assert.equal(approved.status,'Approved');
    const history=expect(await request(mine,'GET',endpoint+'/history'),200,'Requester history');
    assert.ok(history.some(entry=>entry.newStatus==='Approved'));
    assert.equal((await db.collection('employee_requests').findOne({_id:objId(id)})).status,'Approved');
    return {request:id,nonOwner:forbidden.http,approval:'Approved',history:true};
  });
  await step('A04','Create and retrieve a synthetic inquiry with another employee denied',async()=>{
    const {jar:mine}=await login('EMPLOYEE');
    const {jar:other}=await login('SECOND_EMPLOYEE');
    const title='Enterprise QA inquiry '+Date.now();
    const row=await request(mine,'POST','/internal-inquiries',{title,category:'General Inquiry',description:'Synthetic internal help request for verification'});
    const data=expect(row,201,'Create inquiry');
    const id=itemId(data.inquiry??data);
    assert.ok(id,'Response missing inquiry id');
    const read=expect(await request(mine,'GET','/internal-inquiries/'+id),200,'Get own inquiry');
    assert.equal(read.inquiry.title,title);
    const unrelated=await request(other,'GET','/internal-inquiries/'+id);
    assert.ok([403,404].includes(unrelated.http),'Non-owner returned '+unrelated.http);
    assert.equal((await db.collection('internal_inquiries').findOne({_id:objId(id)})).title,title);
    return {inquiry:id,read:200,nonOwner:unrelated.http};
  });
  await step('A05','Two synthetic employees share a message with outsider denied',async()=>{
    const {jar:sender}=await login('EMPLOYEE');
    const {jar:recipient}=await login('SECOND_EMPLOYEE');
    const {jar:outsider}=await login('SALES_MANAGER');
    const data=expect(await request(sender,'POST','/chat/conversations',{type:'DIRECT',targetEmployeeId:credentials.SECOND_EMPLOYEE.employeeId}),201,'Create direct chat');
    const id=data.conversationId;
    const content='Enterprise QA synthetic chat '+Date.now();
    expect(await request(sender,'POST','/chat/conversations/'+id+'/messages',{content,messageType:'TEXT'}),201,'Send message');
    const received=expect(await request(recipient,'GET','/chat/conversations/'+id+'/messages'),200,'Recipient message history');
    assert.ok((received.messages??received.items??received).some(row=>row.content===content));
    const denied=await request(outsider,'GET','/chat/conversations/'+id+'/messages');
    assert.ok([400,403,404].includes(denied.http) && !denied.body?.data,'Outsider returned '+denied.http);
    assert.equal(await db.collection('messages').countDocuments({conversationId:objId(id),content}),1);
    return {conversation:id,recipient:200,outsider:denied.http,persisted:1};
  });
  await step('A06','Synthetic INR invoice issue and partial/full payments persist',async()=>{
    const {jar}=await login('FINANCE');
    const clients=expect(await request(jar,'GET','/clients?limit=1'),200,'Client reference');
    const clientId=itemId(clients.clients[0]);
    const issueDate='2026-12-08';
    const created=expect(await request(jar,'POST','/finance/invoices',{clientId,issueDate,dueDate:'2026-12-18',lineItems:[{description:'Synthetic audit line',quantity:2,unitPricePaise:50000,taxRatePercent:18}]}),201,'Create invoice');
    const invoiceId=itemId(created.invoice??created);
    const path='/finance/invoices/'+invoiceId;
    expect(await request(jar,'POST',path+'/issue'),200,'Issue invoice');
    let record=await db.collection('invoices').findOne({_id:objId(invoiceId)});
    assert.equal(record.currency,'INR');
    assert.equal(record.grandTotalPaise,118000);
    const pay=async(amountPaise,marker)=>expect(await request(jar,'POST','/finance/payments',{
      invoiceId,amountPaise,paymentMethod:'Other',paymentDate:issueDate,paymentReference:'Synthetic only '+invoiceId+' '+marker,idempotencyKey:invoiceId+'-'+marker,verifyImmediately:true
    }),201,'Record payment');
    const {jar:approver}=await login('SUPER_ADMIN');
    const first=await pay(35000,'partial');
    await pay(35000,'partial');
    assert.equal(await db.collection('payments').countDocuments({invoiceId:objId(invoiceId)}),1);
    if(first.payment.verificationStatus==='Pending Verification')
      expect(await request(approver,'POST','/finance/payments/'+itemId(first.payment)+'/verify'),200,'Approve partial payment');
    record=await db.collection('invoices').findOne({_id:objId(invoiceId)});
    assert.equal(record.paidAmountPaise,35000);
    assert.equal(expect(await request(jar,'GET',path),200,'Partial invoice detail').invoice.balanceDuePaise,83000);
    const last=await pay(83000,'remainder');
    if(last.payment.verificationStatus==='Pending Verification')
      expect(await request(approver,'POST','/finance/payments/'+itemId(last.payment)+'/verify'),200,'Approve final payment');
    record=await db.collection('invoices').findOne({_id:objId(invoiceId)});
    assert.equal(record.paidAmountPaise,118000);
    assert.equal(expect(await request(jar,'GET',path),200,'Paid invoice detail').invoice.balanceDuePaise,0);
    assert.equal(await db.collection('payments').countDocuments({invoiceId:objId(invoiceId)}),2);
    return {invoice:invoiceId,currency:'INR',invoiceTotalPaise:118000,balanceAfterPartial:83000,finalBalance:0};
  });
  await step('A07','Duplicate payment reference returns a stable business error without leaking database internals',async()=>{
    const {jar}=await login('FINANCE');
    const invoice=await db.collection('invoices').findOne({ notes: 'Enterprise duplicate reference QA' });
    const clients=expect(await request(jar,'GET','/clients?limit=1'),200,'Get finance client');
    const target=invoice??(expect(await request(jar,'POST','/finance/invoices',{
      clientId:itemId(clients.clients[0]),issueDate:'2026-12-08',dueDate:'2026-12-18',notes:'Enterprise duplicate reference QA',issueImmediately:true,
      lineItems:[{description:'QA duplicate reference scenario',quantity:1,unitPricePaise:100000,taxRatePercent:18}]
    }),201,'Create duplicate-reference fixture').invoice);
    const id=String(itemId(target));
    const reference='Enterprise duplicate '+Date.now();
    const body={invoiceId:id,amountPaise:1000,paymentMethod:'Other',paymentDate:'2026-12-08',paymentReference:reference,verifyImmediately:true};
    expect(await request(jar,'POST','/finance/payments',{...body,idempotencyKey:reference+'-first'}),201,'First reference');
    const second=await request(jar,'POST','/finance/payments',{...body,idempotencyKey:reference+'-second'});
    const count=await db.collection('payments').countDocuments({paymentReference:reference.toUpperCase()});
    const persisted=await db.collection('payments').findOne({paymentReference:reference.toUpperCase()});
    const leaked=/E11000|uniq_active_payment_reference|duplicate key error collection|payments collection/i.test(JSON.stringify(second.body??{}));
    console.log(JSON.stringify({id:'A07-evidence',http:second.http,code:second.body?.error?.code,persistedPayments:count,persistedPaymentId:String(persisted?._id),persistedPaymentNumber:persisted?.paymentNumber,internalDatabaseDetailsExposed:leaked}));
    assert.equal(count,1,'Only one payment should persist');
    assert.equal(second.http,409,'Duplicate reference should return HTTP 409');
    assert.equal(second.body?.error?.code,'CONFLICT');
    assert.equal(leaked,false);
    return {http:second.http,count,persistedPaymentId:String(persisted._id),persistedPaymentNumber:persisted.paymentNumber};
  });
  await step('A11','Concurrent retries preserve idempotency and reject reference races',async()=>{
    const {jar}=await login('FINANCE');
    const {jar:approver}=await login('SUPER_ADMIN');
    const clientResponse=expect(await request(jar,'GET','/clients?limit=1'),200,'Get isolated finance client');
    const clientId=itemId(clientResponse.clients[0]);
    const createIssuedInvoice=async(label)=>{
      const data=expect(await request(jar,'POST','/finance/invoices',{clientId,issueDate:'2026-12-08',dueDate:'2026-12-18',
        notes:'Enterprise concurrent payment QA '+label,issueImmediately:true,
        lineItems:[{description:'Synthetic concurrency check',quantity:1,unitPricePaise:100000,taxRatePercent:18}]}),201,'Create issued concurrency invoice');
      return itemId(data.invoice??data);
    };
    const sameInvoice=await createIssuedInvoice('same-key');
    const sameKey='same-key-'+Date.now();
    const sameReference='Concurrent same key '+sameInvoice;
    const samePayload={invoiceId:sameInvoice,amountPaise:1000,paymentMethod:'Other',paymentDate:'2026-12-08',
      paymentReference:sameReference,idempotencyKey:sameKey,verifyImmediately:true};
    const replayResponses=await Promise.all([
      request(jar,'POST','/finance/payments',samePayload),
      request(jar,'POST','/finance/payments',samePayload),
    ]);
    assert.deepEqual(replayResponses.map(response=>response.http).sort(),[201,201]);
    const replayIds=replayResponses.map(response=>String(itemId(response.body.data.payment)));
    assert.equal(replayIds[0],replayIds[1]);
    assert.equal(await db.collection('payments').countDocuments({idempotencyKey:sameKey}),1);
    const replayPayment=replayResponses[0].body.data.payment;
    if(replayPayment.verificationStatus==='Pending Verification')
      expect(await request(approver,'POST','/finance/payments/'+itemId(replayPayment)+'/verify'),200,'Verify same-key payment once');
    assert.equal((await db.collection('invoices').findOne({_id:objId(sameInvoice)})).paidAmountPaise,1000);

    const raceInvoice=await createIssuedInvoice('different-keys');
    const raceReference='Concurrent reference '+raceInvoice;
    const raceBody={invoiceId:raceInvoice,amountPaise:1000,paymentMethod:'Other',paymentDate:'2026-12-08',
      paymentReference:raceReference,verifyImmediately:true};
    const raceResponses=await Promise.all([
      request(jar,'POST','/finance/payments',{...raceBody,idempotencyKey:'race-a-'+raceInvoice}),
      request(jar,'POST','/finance/payments',{...raceBody,idempotencyKey:'race-b-'+raceInvoice}),
    ]);
    assert.deepEqual(raceResponses.map(response=>response.http).sort(),[201,409]);
    assert.equal(await db.collection('payments').countDocuments({paymentReference:raceReference.toUpperCase()}),1);
    const winningResponse=raceResponses.find(response=>response.http===201);
    if(winningResponse.body.data.payment.verificationStatus==='Pending Verification')
      expect(await request(approver,'POST','/finance/payments/'+itemId(winningResponse.body.data.payment)+'/verify'),200,'Verify winning reference payment');
    assert.equal((await db.collection('invoices').findOne({_id:objId(raceInvoice)})).paidAmountPaise,1000);
    return {sameKeyHttp:replayResponses.map(response=>response.http),sameKeyPaymentId:replayIds[0],sameKeyCount:1,
      referenceRaceHttp:raceResponses.map(response=>response.http),referenceRaceCount:1,invoicePaidPaise:1000};
  });
  await step('A12','Invoice and quotation filters and pagination return the requested records',async()=>{
    const {jar}=await login('FINANCE');
    const pageOneResponse=await request(jar,'GET','/finance/invoices?page=1&limit=1');
    const pageTwoResponse=await request(jar,'GET','/finance/invoices?page=2&limit=1');
    const first=expect(pageOneResponse,200,'Invoice page one');
    const second=expect(pageTwoResponse,200,'Invoice page two');
    assert.equal(pageOneResponse.body.meta.pagination.page,1);
    assert.equal(pageTwoResponse.body.meta.pagination.page,2);
    assert.notEqual(first[0].id,second[0].id,'Invoice pagination repeated the same record');
    const invoiceSearch=expect(await request(jar,'GET','/finance/invoices?search='+encodeURIComponent(first[0].invoiceNumber)),200,'Search invoice by number');
    assert.equal(invoiceSearch.length,1);
    assert.equal(invoiceSearch[0].id,first[0].id);

    const quotationList=expect(await request(jar,'GET','/finance/quotations?page=1&limit=1'),200,'Quotation page one');
    assert.equal(quotationList.length,1);
    const quotationSearch=expect(await request(jar,'GET','/finance/quotations?search='+encodeURIComponent(quotationList[0].quoteNumber)),200,'Search quotation by number');
    assert.equal(quotationSearch.length,1);
    assert.equal(quotationSearch[0].id,quotationList[0].id);
    return {invoicePageIds:[first[0].id,second[0].id],invoicePagination:pageOneResponse.body.meta.pagination,
      invoiceSearch:invoiceSearch[0].invoiceNumber,quotationSearch:quotationSearch[0].quoteNumber};
  });
  await step('A08','Browser verification is present in MongoDB',async()=>{
    const lines=fs.readFileSync('qa-reports/evidence/browser-live-rerun.jsonl','utf8').split('\n').filter(line=>line.startsWith('{'));
    const result=lines.map(JSON.parse).find(line=>line.id==='B11'&&line.status==='PASS');
    assert.ok(result);
    const id=result.evidence.recordPath.split('/').at(-1);
    const row=await db.collection('prospects').findOne({_id:objId(id)});
    assert.equal(row.verificationStatus,'Verified');
    return {prospect:id,verificationStatus:row.verificationStatus};
  });
  await step('A09','Client, won opportunity, project and quotation retain cross-module references',async()=>{
    const {jar}=await login('SUPER_ADMIN');
    const name='Enterprise synthetic client '+Date.now();
    const account=expect(await request(jar,'POST','/clients',{companyName:name,accountType:'Customer',industry:'Technology',location:'Noida',status:'Active',accountHealth:'Healthy'}),201,'Create client').client;
    const clientId=itemId(account);
    const deal=expect(await request(jar,'POST','/deals',{title:name+' deal',companyName:name,serviceType:'IT Consulting',stage:'Discovery',dealValueRupees:50000,probability:40,expectedCloseDate:'2026-12-31'}),201,'Create deal').deal;
    const dealId=itemId(deal);
    const won=expect(await request(jar,'POST','/deals/'+dealId+'/won',{notes:'Synthetic contract'}),200,'Win deal').deal;
    assert.equal(won.status,'Won');assert.equal(won.dealValueRupees,50000);
    expect(await request(jar,'POST','/deals/'+dealId+'/link-client',{clientId}),200,'Link won deal to client');
    const project=expect(await request(jar,'POST','/projects',{title:name+' project',projectCode:'PRJ-QA-'+Date.now(),projectType:'Web Development',
      projectManagerId:credentials.SUPER_ADMIN.employeeId,projectManagerName:'Enterprise QA SUPER_ADMIN',status:'Planning',priority:'Medium',budgetPaise:5000000,
      startDate:'2026-12-08',deadline:'2027-01-30',clientId,clientName:name,originatingDealId:dealId}),201,'Create project').project;
    const stored=await db.collection('projects').findOne({_id:objId(itemId(project))});
    assert.equal(String(stored.clientId),clientId);assert.equal(String(stored.originatingDealId),dealId);
    const quote=expect(await request(jar,'POST','/finance/quotations',{clientId,dealId,title:'Synthetic QA quotation',issueDate:'2026-12-08',
      validUntil:'2027-01-08',lineItems:[{description:'QA delivery',quantity:1,unitPricePaise:50000,taxRatePercent:18}]}),201,'Create quotation');
    const quoteId=itemId(quote.quotation??quote);
    const savedQuote=await db.collection('quotations').findOne({_id:objId(quoteId)});
    assert.equal(String(savedQuote.dealId),dealId);assert.equal(String(savedQuote.clientId),clientId);assert.equal(savedQuote.currency,'INR');
    return {client:clientId,deal:dealId,project:itemId(project),quotation:quoteId};
  });
  await step('A10','Assign, reschedule, complete and reopen a synthetic task',async()=>{
    const {jar}=await login('SUPER_ADMIN');const {jar:assignee}=await login('EMPLOYEE');
    const title='Enterprise synthetic task '+Date.now();
    const task=expect(await request(jar,'POST','/tasks',{title,description:'QA only',assignedTo:credentials.EMPLOYEE.employeeId,
      assignedToName:'Enterprise QA EMPLOYEE',priority:'High',startDate:'2026-12-08',dueDate:'2026-12-19'}),201,'Create task').task;
    const id=itemId(task),endpoint='/tasks/'+id;
    expect(await request(assignee,'GET',endpoint),200,'Assignee view');
    expect(await request(jar,'PATCH',endpoint,{dueDate:'2026-12-22'}),200,'Reschedule task');
    const completed=expect(await request(jar,'POST',endpoint+'/complete'),200,'Complete task').task;
    assert.equal(completed.status,'Completed');
    expect(await request(jar,'POST',endpoint+'/reopen'),200,'Reopen task');
    const stored=await db.collection('tasks').findOne({_id:objId(id)});
    assert.equal(String(stored.assignedTo),credentials.EMPLOYEE.employeeId);
    assert.notEqual(stored.status,'Completed');
    assert.ok(String(stored.dueDate).includes('22'));
    return {task:id,finalStatus:stored.status,assignedAndRescheduled:true};
  });
} finally {await client.close();}
