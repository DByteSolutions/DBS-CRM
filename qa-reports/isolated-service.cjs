const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { createRequire } = require('node:module');

const workspace = process.argv[2];
if (!workspace || !workspace.startsWith('/tmp/dreambyte-enterprise.')) throw new Error('A disposable audit checkout is required');
process.chdir(path.join(workspace, 'backend'));
const load = part => require(path.join(workspace, 'backend', 'dist', part));
const requireBackend = createRequire(path.join(workspace, 'backend', 'package.json'));
const { connectDatabase } = load('database/connection.js');
const { createApp } = load('app.js');
const { runCanonicalSeed } = load('database/seeds/seedRunner.js');
const { UserModel, EmployeeModel } = load('models/identity/index.js');
const { RoleModel, EmployeeRoleAssignmentModel } = load('models/access/index.js');
const { EmployeeRequestModel } = load('models/hr/index.js');
const { hashPassword } = load('modules/auth/password.service.js');
const { generateTotpSecretBase32, encryptTotpSecret } = load('modules/auth/mfa.service.js');
const { PRIVILEGED_MFA_ROLES } = load('authorization/sensitivePermissions.js');
const { seedCanonicalClients } = load('database/seeds/seedData/canonicalClientsSeed.js');
const { seedCanonicalDeals } = load('database/seeds/seedData/canonicalDealsSeed.js');
const { seedCanonicalProjects } = load('database/seeds/seedData/canonicalProjectsSeed.js');
const { seedCanonicalLeads } = load('database/seeds/seedData/canonicalLeadsSeed.js');
const { seedCanonicalDataCollection } = load('database/seeds/seedData/canonicalDataCollectionSeed.js');
const databaseName = 'dreambyte_enterprise_browser_qa';
const uri = 'mongodb://127.0.0.1:20437/' + databaseName + '?replicaSet=rs0';

(async () => {
  if (process.env.MONGODB_URI !== uri || process.env.NODE_ENV !== 'test') throw new Error('Incorrect QA database configuration');
  await connectDatabase({uri,dbName:databaseName,expectedReplicaSet:'rs0'});
  await runCanonicalSeed({dryRun:false});
  await seedCanonicalClients();
  await seedCanonicalDeals();
  await seedCanonicalProjects();
  await seedCanonicalLeads();
  await seedCanonicalDataCollection();
  const credentials = {};
  const password = 'Qa!2' + crypto.randomBytes(18).toString('hex');
  const passwordHash = await hashPassword(password);
  for (const [index, role] of ['SUPER_ADMIN','SALES_MANAGER','PROJECT_MANAGER','HR','FINANCE','EMPLOYEE','EMPLOYEE'].entries()) {
    const key = index === 6 ? 'SECOND_EMPLOYEE' : role;
    const email = key.toLowerCase() + '@enterprise-qa.example.test';
    const secret = PRIVILEGED_MFA_ROLES.has(role) ? generateTotpSecretBase32() : undefined;
    const user = await UserModel.create({email,passwordHash,primaryRole:role,status:'ACTIVE',totpEnabled:!!secret,...(secret ? {totpSecretEncrypted:encryptTotpSecret(secret)} : {})});
    const employee = await EmployeeModel.create({
      userId:user._id, workEmail:email, employeeCode:'QA-ENT-'+index, fullName:'Enterprise QA '+key,
      initials:'QA', department:role==='HR'?'Human Resources':role==='FINANCE'?'Finance':'Project Operations',
      designation:'Synthetic Audit Operator', employmentStatus:'Active', employmentType:'Full-time Permanent',joinDate:'2025-01-01',location:'Noida',
    });
    const roleDoc=await RoleModel.findOne({code:role,status:'Active'});
    await EmployeeRoleAssignmentModel.create({employeeId:employee._id,userId:user._id,roleId:roleDoc._id,roleCode:role,isPrimary:true,status:'Active',assignedBy:user._id,assignedAt:new Date()});
    credentials[key] = {email,password,secret,employeeId:String(employee._id),userId:String(user._id)};
  }
  await EmployeeRequestModel.create({requestId:'QA-AUDIT-001',employeeId:credentials.EMPLOYEE.employeeId,requestType:'WFH',startDate:'2026-12-08',endDate:'2026-12-08',reason:'Synthetic audit request',status:'Pending',assignedApproverEmployeeId:credentials.SUPER_ADMIN.employeeId});
  fs.writeFileSync(path.join(workspace,'credentials.json'),JSON.stringify(credentials),{mode:0o600,flag:'wx'});
  createApp({allowedOrigins:['http://localhost:30430']}).listen(20438,'127.0.0.1',()=>console.log('QA API available on loopback'));
})().catch(error=>{console.error(error.name,error.message);process.exitCode=1;requireBackend('mongoose').disconnect();});
