const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const root = process.cwd();
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)]);
const parse = file => ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, file.endsWith('tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
const visit = (node, callback) => { callback(node); ts.forEachChild(node, child => visit(child, callback)); };
const ref = (source,node) => path.relative(root,source.fileName)+':'+(source.getLineAndCharacterOfPosition(node.getStart(source)).line+1);
const value = node => node && ts.isStringLiteralLike(node) ? node.text : null;
const frontend = walk('frontend/src');
const pages = frontend.filter(file => /\/page\.tsx$/.test(file)).map(file => ({route:'/'+file.slice('frontend/src/app/'.length).split('/').filter(part => !part.startsWith('(') && part !== 'page.tsx').join('/'),file,status:'NOT TESTED'}));
const forms = [], actions = [], tables = [], inputs = [];
for (const file of frontend.filter(file=>file.endsWith('.tsx'))) {
  const source=parse(file);
  visit(source,node=>{
    if (!ts.isJsxOpeningElement(node) && !ts.isJsxSelfClosingElement(node)) return;
    const tag=node.tagName.getText(source);
    const attributes=node.attributes.properties.filter(ts.isJsxAttribute);
    const relevant = attributes.filter(attr=>/^(onClick|onSubmit|href|type|aria-label|title|placeholder|onChange)$/.test(attr.name.getText(source)));
    const entry={ref:ref(source,node),tag,attributes:Object.fromEntries(relevant.map(attr=>[attr.name.getText(source),attr.initializer?.getText(source).replace(/\s+/g,' ').slice(0,220)])),status:'NOT TESTED'};
    if (tag==='form' || tag==='Form') forms.push(entry);
    if (/^(button|Button|a|Link|ActionDropdown|ActionDropdownPanel)$/.test(tag) || attributes.some(attr=>attr.name.getText(source)==='onClick')) actions.push(entry);
    if (/Table$|^table$/.test(tag)) tables.push(entry);
    if (/^(input|select|textarea|Input|Select|Textarea|Pagination|Dialog|Modal|Tooltip)$/.test(tag)) inputs.push(entry);
  });
}
const routeFiles=walk('backend/src').filter(file=>file.includes('/routes/') || file.endsWith('.routes.ts'));
const mounts = [], routes = [];
for(const file of routeFiles){
  const source=parse(file);
  visit(source,node=>{
    if(!ts.isCallExpression(node)||!ts.isPropertyAccessExpression(node.expression)) return;
    const name=node.expression.name.text, router=node.expression.expression.getText(source); 
    if(name==='use' && router.endsWith('Router')){
      const prefix=value(node.arguments[0]);
      const child=node.arguments[prefix===null?0:1]?.getText(source);
      if(child) mounts.push({file,router,prefix:prefix??'',child});
    }
    if(!/^(get|post|patch|put|delete|all)$/.test(name) || value(node.arguments[0])===null)return;
    routes.push({ref:ref(source,node),file,router,method:name.toUpperCase(),relativePath:value(node.arguments[0]),guardsAndHandler:node.arguments.slice(1).map(a=>a.getText(source).replace(/\s+/g,' ')),status:'NOT TESTED'});
  });
}
const rootMounts=mounts.filter(x=>x.file==='backend/src/routes/index.ts');
for(const route of routes) {
  const tagged=rootMounts.filter(x=>x.child===route.router);
  if(!tagged.length) {
    const source=fs.readFileSync(route.file,'utf8');
    if(route.router==='router' && route.file.endsWith('/task.routes.ts')) tagged.push(...rootMounts.filter(x=>x.child==='tasksRouter'));
    if(route.router==='router' && source.includes('createAuthRouter')) tagged.push(...rootMounts.filter(x=>x.child==='authRouter'));
  }
  route.mountedPaths=tagged.map(m=>('/api'+(m.router==='apiV1Router'?'/v1':'')+m.prefix+route.relativePath).replace(/\/$/,''));
}
const models=walk('backend/src/models').filter(file=>file.endsWith('.ts')).flatMap(file=>[...fs.readFileSync(file,'utf8').matchAll(/collection:\s*['"]([^'"]+)['"]/g)].map(m=>({collection:m[1],file})));
const navigation=fs.readFileSync('frontend/src/lib/navigation.ts','utf8');
const sidebar=[...navigation.matchAll(/id:\s*'([^']+)',\s*label:\s*'([^']+)',\s*href:\s*'([^']+)'/g)].map(m=>({id:m[1],label:m[2],href:m[3]}));
const roles=['SUPER_ADMIN','SALES_MANAGER','PROJECT_MANAGER','EMPLOYEE','HR','FINANCE'];
const inventory={pages,forms,actions,tables,inputs,routes,models,sidebar,roles};
fs.writeFileSync('qa-reports/evidence/inventory.json',JSON.stringify(inventory,null,2)+'\n');
console.log(Object.fromEntries(Object.entries(inventory).map(([key, entries])=>[key,entries.length])));
