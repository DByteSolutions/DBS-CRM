from pathlib import Path
from collections import Counter
import json
import re

root = Path(__file__).resolve().parent
evidence = root / 'evidence'
inventory = json.loads((evidence / 'inventory.json').read_text())
datasets = {}
for file in ['browser-live','browser-live-rerun','browser-targeted-retry','browser-finance','browser-admin-team','browser-employee-request','api-live','api-live-rerun','api-finance-persistence','api-payment-approved','api-cross-module']:
    path = evidence / (file + '.jsonl')
    if not path.exists():
        continue
    for line in path.read_text().splitlines():
        try:
            record = json.loads(line)
        except ValueError:
            continue
        if record.get('status') and record.get('id'):
            datasets[record['id']] = (record, path.relative_to(root).as_posix())

def link(ids):
    items = []
    for case in ids.split(','):
        case = case.strip()
        if case in datasets:
            data, file = datasets[case]
            items.append(f'[{case}]({file})')
        elif case.startswith('suite'):
            items.append('[Backend suite](evidence/backend-suite-seeded.json)')
    return ' · '.join(items) or '—'

page_checks = {
 '/login': ('B01,B02,B03,B06', 'Browser login, invalid password, MFA and redirect. The full recovery flow has separate routes.'),
 '/admin/permissions': ('B04', 'Employee was redirected when visiting this admin route directly. Authorized control coverage remains open.'),
 '/team': ('B07', 'Populated team table and a search that produced the expected empty result.'),
 '/admin/employees': ('B08', 'Populated records on load and refresh.'),
 '/admin/requests': ('B09,A03', 'Named request displayed. Approval and history were verified via API and MongoDB.'),
 '/requests': ('B34,A03', 'Approved request appeared in the signed-in employee browser after refresh. Own-list, approval and history APIs were also verified.'),
 '/inquiries': ('B18,A04', 'Browser list response and real API create/detail/ownership checks. Populated browser rendering remains unverified.'),
 '/data-collection': ('B10,B11,A02,A08', 'Browser placement and persisted Verify. Other lifecycle steps were tested via API.'),
 '/dashboard': ('B12', 'Workspace load and HTTP response. Not a KPI reconciliation.'),
 '/leads': ('B13,A02', 'Populated lead rows. Converted lead persisted via API.'),
 '/clients': ('B14,A09', 'Populated browser rows and linked API workflow.'),
 '/deals': ('B15,A09', 'Route response plus real Won and client-link API workflow.'),
 '/projects': ('B16,A09', 'Populated browser rows and persisted link checks.'),
 '/tasks': ('B17,A10', 'Route smoke and API assignment, reschedule, complete, and reopen.'),
 '/admin/attendance': ('B19,suite', 'Populated daily register and simulated office-network test suite.'),
 '/admin/resumes': ('B20,suite', 'List response confirmed on retry. No populated candidate workflow.'),
 '/admin/documents': ('B21,suite', 'List response confirmed. No populated document workflow.'),
 '/calendar': ('B22,suite', 'Calendar events HTTP smoke. Editing and date-boundary browser flows unverified.'),
 '/chat': ('B23,A05', 'Browser list and real two-party API messaging. Browser realtime and unread behavior unverified.'),
 '/admin/quotations': ('B24,A09', 'List response and Mongo quotation references. Approval/PDF browser workflows untested.'),
 '/admin/invoices': ('B25,A06,A07', 'Browser list and persisted payment lifecycle via API. Duplicate payment handling failed.'),
 '/admin/finance': ('B32,B33,A06,A07', 'Finance Overview tabs showed empty results for populated invoice and quotation API responses. QA-004.'),
 '/team/hierarchy': ('B26', 'Reporting hierarchy API smoke.'),
 '/team/configuration': ('B27', 'Team configuration list API smoke.'),
 '/team/work-schedules': ('B28', 'Workday templates API smoke.'),
 '/reports': ('B29', 'Reports Overview read smoke. Report calculation and export workflows remain open.'),
 '/admin/accounts': ('B30', 'Account list smoke. Lifecycle and account variants unverified.'),
 '/admin/settings': ('B31', 'Settings API smoke. Browser edits and audit history unverified.'),
 '/my-attendance': ('suite', 'Mock browser styling and attendance backend evidence. No live personal attendance browser workflow.'),
}
page_status = {page['route']: ('PARTIAL' if page['route'] in page_checks else 'NOT TESTED') for page in inventory['pages']}
page_status['/admin/finance'] = 'FAIL'
for route,case in {'/team/hierarchy':'B26','/team/configuration':'B27','/team/work-schedules':'B28','/reports':'B29','/admin/accounts':'B30','/admin/settings':'B31'}.items():
    if datasets.get(case, ({},''))[0].get('status') != 'PASS':
        page_status[route] = 'NOT TESTED'
page_status['/my-attendance'] = 'MOCK ONLY'

def table(file, heading, columns, rows, intro=''):
    text = '# ' + heading + '\n\n' + (intro + '\n\n' if intro else '')
    text += '| ' + ' | '.join(columns) + ' |\n| ' + ' | '.join(['---']*len(columns)) + ' |\n'
    for row in rows:
        text += '| ' + ' | '.join(str(value).replace('|','\\|').replace('\n',' ') for value in row) + ' |\n'
    (root / file).write_text(text)

table('QA_PAGE_BY_PAGE_MATRIX.md','Page-by-page matrix',['Route','Status','Actual coverage','Evidence'],[
    (p['route'],page_status[p['route']],page_checks.get(p['route'],('','No page workflow executed.'))[1],link(page_checks.get(p['route'],('',''))[0])) for p in inventory['pages']
], 'A partial result means some browser behaviors were exercised. It is not a sign-off for every control on the page. For API-only evidence, the browser page stays NOT TESTED.')

api_cases = {
 ('GET','/api/v1/auth/me'):'B03,B06,R-EMPLOYEE',
 ('POST','/api/v1/auth/login'):'B02,B03,B06',
 ('POST','/api/v1/auth/logout'):'B05',
 ('GET','/api/v1/teams'):'B07,R-EMPLOYEE',
 ('GET','/api/v1/employees'):'B08',
 ('GET','/api/v1/employees/hr-records'):'R-HR,R-EMPLOYEE',
 ('GET','/api/v1/employee-requests'):'B09,A03',
 ('GET','/api/v1/employee-requests/:id'):'A03',
 ('GET','/api/v1/employee-requests/:id/history'):'A03',
 ('POST','/api/v1/employee-requests/:id/approve'):'A03',
 ('GET','/api/v1/data-collection/prospects'):'B10',
 ('POST','/api/v1/data-collection/prospects'):'A01,A02',
 ('POST','/api/v1/data-collection/prospects/:id/verify'):'B11,A02,A08',
 ('POST','/api/v1/data-collection/prospects/:id/convert'):'A02',
 ('GET','/api/v1/dashboard/workspace'):'B12',
 ('GET','/api/v1/leads'):'B13,R-SALES_MANAGER',
 ('GET','/api/v1/clients'):'B14,A06',
 ('POST','/api/v1/clients'):'A09',
 ('GET','/api/v1/deals'):'B15',
 ('POST','/api/v1/deals'):'A09',
 ('POST','/api/v1/deals/:id/won'):'A09',
 ('POST','/api/v1/deals/:id/link-client'):'A09',
 ('GET','/api/v1/projects'):'B16,R-PROJECT_MANAGER',
 ('POST','/api/v1/projects'):'A09',
 ('GET','/api/v1/tasks'):'B17',
 ('POST','/api/v1/tasks'):'A10',
 ('GET','/api/v1/tasks/:id'):'A10',
 ('PATCH','/api/v1/tasks/:id'):'A10',
 ('POST','/api/v1/tasks/:id/complete'):'A10',
 ('POST','/api/v1/tasks/:id/reopen'):'A10',
 ('GET','/api/v1/internal-inquiries'):'B18',
 ('POST','/api/v1/internal-inquiries'):'A04',
 ('GET','/api/v1/internal-inquiries/:id'):'A04',
 ('GET','/api/v1/attendance/daily'):'B19',
 ('GET','/api/v1/candidates'):'B20,R-HR',
 ('GET','/api/v1/employee-documents'):'B21',
 ('GET','/api/v1/calendar/events'):'B22',
 ('GET','/api/v1/chat/conversations'):'B23',
 ('POST','/api/v1/chat/conversations'):'A05',
 ('GET','/api/v1/chat/conversations/:id/messages'):'A05',
 ('POST','/api/v1/chat/conversations/:id/messages'):'A05',
 ('GET','/api/v1/finance/quotations'):'B24',
 ('POST','/api/v1/finance/quotations'):'A09',
 ('GET','/api/v1/finance/invoices'):'B25,R-FINANCE',
 ('POST','/api/v1/finance/invoices'):'A06',
 ('GET','/api/v1/finance/invoices/:id'):'A06',
 ('POST','/api/v1/finance/invoices/:id/issue'):'A06',
 ('POST','/api/v1/finance/payments'):'A06,A07',
 ('POST','/api/v1/finance/payments/:id/verify'):'A06',
 ('GET','/api/v1/settings'):'suite,B31',
 ('GET','/api/v1/teams/reporting-hierarchy'):'B26',
 ('GET','/api/v1/teams/workday-templates'):'B28',
 ('GET','/api/v1/reports/overview'):'B29',
 ('GET','/api/v1/admin/accounts'):'B30',
}
api_rows=[]
for route in inventory['routes']:
    keys=[(route['method'],path) for path in route['mountedPaths']]
    matched=next((key for key in keys if key in api_cases),None)
    cases=api_cases.get(matched,'')
    status='NOT TESTED'
    if cases:
        outcomes=[datasets[case][0]['status'] for case in cases.split(',') if case in datasets]
        if matched==('POST','/api/v1/finance/payments'): status='FAIL'
        elif matched==('GET','/api/v1/settings'): status='PARTIAL'
        elif outcomes: status='PASS' if all(r=='PASS' for r in outcomes) else 'PARTIAL'
    api_rows.append((route['method'],', '.join(route['mountedPaths']) or route['relativePath'],status,route['ref'],link(cases)))
table('QA_API_VERIFICATION.md','API verification',['Method','Declared path','Status','Source','Evidence'],api_rows,
      'PASS applies to the specific live HTTP case linked in the evidence column. Guard and handler details are in the inventory JSON. NOT TESTED means not individually reconciled to live assertions in this endpoint matrix. The separate backend JSON includes additional executed API assertions.')

workflows=[
 ('Prospect to lead conversion','PASS','A02','MongoDB reverse references and idempotent conversion verified.'),
 ('Browser Verify prospect','PASS','B11,A08','Browser click, API response, reload and MongoDB document verified.'),
 ('Client to won deal to project and quotation','PASS','A09','API cross-reference persistence verified. Full browser chain not exercised.'),
 ('Assign, reschedule, complete and reopen task','PASS','A10','API and stored assignment and status verified.'),
 ('Employee request approval and history','PASS','A03','Owner history and persisted approval checked.'),
 ('Inquiry creation and own detail','PASS','A04','API and stored inquiry verified.'),
 ('Direct message and participant isolation','PASS','A05','Two-party API and Mongo persistence verified.'),
 ('Issue invoice and approve partial/full payments','PASS','A06','Paise arithmetic and payment persistence verified.'),
 ('Duplicate payment reference','FAIL','A07','One payment persisted. API returned HTTP 500 and exposed database details.'),
 ('Populated resume upload lifecycle','NOT TESTED','','No candidate upload/persistence execution.'),
 ('Employee file upload, replace and archive','NOT TESTED','','No populated browser file lifecycle executed.'),
 ('Settings mutation and audit workflow','PARTIAL','suite','Backend integration coverage without browser workflow.'),
 ('Production office and deployed hosting chain','BLOCKED','','Physical network and authorized deployed test environment unavailable.'),
]
table('QA_DATABASE_PERSISTENCE.md','Database persistence',['Workflow','Status','Evidence','What was checked'],[(name,status,link(cases),text) for name,status,cases,text in workflows],
      'Mongo assertions used the isolated QA database on loopback. Browser-to-database coverage is explicit where executed.')

auth=[
 ('Correct credentials','PASS','B03,B06'),
 ('Wrong password','PASS','B02'),
 ('Unknown user','PARTIAL','suite'),
 ('Field validation','PARTIAL','suite'),
 ('Account deactivation','PARTIAL','suite'),
 ('Role dashboard redirects','PARTIAL','B03,B04,B06'),
 ('Refresh session persistence','PASS','B03'),
 ('Idle and absolute expiration','PARTIAL','suite'),
 ('Logout request','PASS','B05'),
 ('Access after logout','PASS','B05'),
 ('Anonymous protected route','PASS','B01'),
 ('Password reset browser workflow','NOT TESTED',''),
 ('MFA challenge and correct TOTP','PASS','B06'),
 ('Account lockout','PARTIAL','suite'),
 ('Controlled login rate limit','PARTIAL','suite'),
 ('Multiple browser tabs','NOT TESTED',''),
]
role_rows=[(role,'PARTIAL',link('R-'+role),'Six authenticated HTTP checks passed. Full UI, write-action and scope matrix outstanding.') for role in inventory['roles']]
table('QA_AUTH_RBAC.md','Authentication and RBAC',['Authentication check','Status','Evidence'],[(name,status,link(cases)) for name,status,cases in auth],
      'The browser used real password login and the configured MFA challenge. Partial results include backend-only verification without corresponding browser coverage.')
with (root/'QA_AUTH_RBAC.md').open('a') as file:
    file.write('\n## Role sample\n\n| Role | Status | Evidence | Scope |\n|---|---|---|---|\n')
    for row in role_rows:file.write('| '+' | '.join(row)+' |\n')
    file.write('\nThe employee directory is guarded by teams:view. The HR record endpoint requires hr_records:view and was used for the restricted HR checks. Employee request, inquiry and chat non-owner checks used separate synthetic accounts.\n')

attendance=[
 ('Daily register','PARTIAL','B19','Populated rows and HTTP response. UI filters and corrections were not exercised.'),
 ('Monthly register and calendar','NOT TESTED','','No browser calendar reconciliation.'),
 ('WFO automatic check-in and no duplicates','PARTIAL','suite','Simulated backend checks.'),
 ('Approved and disabled office policy','PARTIAL','suite','Simulated allow/deny checks.'),
 ('Signed assertion validity, expiry and invalid signature','PARTIAL','suite','Backend verification only.'),
 ('WFH, Field Work and WFO override','PARTIAL','suite','Simulated arrangement checks.'),
 ('Hybrid office day','PARTIAL','suite','Backend check only.'),
 ('Header timer, checkout and reload','NOT TESTED','','No complete browser checkout workflow.'),
 ('Correction validation','PARTIAL','suite','Backend validation checked.'),
 ('Attendance calculations','PARTIAL','suite','Backend hours and late-classification assertions.'),
 ('Physical office Wi-Fi and deployed proxy','BLOCKED','','Physical office network and deployed QA access unavailable.'),
]
table('QA_ATTENDANCE_WORKFLOWS.md','Attendance workflows',['Check','Status','Evidence','Scope'],[(n,s,link(c),t) for n,s,c,t in attendance],
      'The backend office-network test suite used controlled assertions and checked withholding unauthorized WFO attendance. No actual office network or production attendance was modified.')

finance=[
 ('Quotation linkage to the client and won opportunity','PASS','A09','API and MongoDB references.'),
 ('Quotation edit/approval/download flow','NOT TESTED','','No full browser sequence.'),
 ('Invoice create, issue and INR amount','PASS','A06','Persisted INR and amount.'),
 ('Partial and full payments with separate verification','PASS','A06','Pending payments verified by the authorized approver and reread.'),
 ('Same-key repeat submission','PASS','A06','No duplicate payment inserted.'),
 ('Reference collision with different idempotency key','FAIL','A07','QA-001.'),
 ('Overview, receivables and aging','PARTIAL','suite','Backend calculations verified. Browser chart and record reconciliation remaining.'),
 ('Finance Overview invoices tab','FAIL','B32','API returned records while the screen rendered its empty message. QA-004.'),
 ('Finance Overview quotations tab','FAIL','B33','API returned records while the screen rendered its empty message. QA-004.'),
 ('PDF download and invoice changes','NOT TESTED','','No browser verification.'),
]
table('QA_FINANCE_WORKFLOWS.md','Finance workflows',['Check','Status','Evidence','Scope'],[(n,s,link(c),t) for n,s,c,t in finance])

other=[
 ('Team & People data loading','PARTIAL','B07,B08,B09'),
 ('Dashboard metrics and widgets','PARTIAL','B12,suite'),
 ('Lead management','PARTIAL','B13,A02,suite'),
 ('Client management','PARTIAL','B14,A09,suite'),
 ('Sales pipeline','PARTIAL','B15,A09,suite'),
 ('Project management','PARTIAL','B16,A09,suite'),
 ('Tasks and follow-ups','PARTIAL','B17,A10'),
 ('Internal inquiries and requests','PARTIAL','A03,A04,B18'),
 ('Resume and employee documents','PARTIAL','B20,B21,suite'),
 ('Calendar','PARTIAL','B22,suite'),
 ('Chat realtime and unread','PARTIAL','A05,B23'),
 ('Notification delivery and mark-read','NOT TESTED',''),
 ('Reports browser export workflow','NOT TESTED',''),
 ('Settings updates and audit','PARTIAL','suite'),
 ('Global dropdown menus','PARTIAL','B10,B11'),
 ('External email delivery','BLOCKED',''),
]
table('QA_OTHER_MODULES.md','Other module workflows',['Workflow','Status','Evidence'],[(name,status,link(cases)) for name,status,cases in other])

summary=[
 ('Pages',list(page_status.values())),
 ('Forms',['PARTIAL' if '/login/page.tsx:' in form['ref'] else 'NOT TESTED' for form in inventory['forms']]),
 ('Buttons/Actions',['PARTIAL' if row['ref'] in ['frontend/src/app/login/page.tsx:292','frontend/src/components/modules/data-collection/CollectedDataView.tsx:688','frontend/src/components/modules/data-collection/CollectedDataView.tsx:721'] else 'NOT TESTED' for row in inventory['actions']]),
 ('APIs',[row[2] for row in api_rows]),
 ('Database Workflows',[row[1] for row in workflows]),
 ('Authentication',[row[1] for row in auth]),
 ('RBAC',[row[1] for row in role_rows]),
 ('Attendance',[row[1] for row in attendance]),
 ('Finance',[row[1] for row in finance]),
 ('Other Modules',[row[1] for row in other]),
]
columns=['PASS','FAIL','PARTIAL','BLOCKED','NOT TESTED','MOCK ONLY']
rows=[]
for name,statuses in summary:
    counts=Counter(statuses)
    rows.append((name,len(statuses),*(counts[s] for s in columns)))
table('QA_EXECUTIVE_SUMMARY.md','Executive summary',['Category','Discovered',*columns],rows,
      'Deployment sign-off is withheld. A finance reference collision returns HTTP 500 and exposes internal database details. Finance Overview also hides populated invoice and quotation lists. The full seeded backend suite passed 323/323, the fresh suite exposed a missing dependency in the connectivity fixture, and browser and workflow coverage is still partial. Counts use page/JSX/API declarations and the named workflow cases in the detail reports. They are separate denominators. MOCK ONLY is shown separately so page counts reconcile.')
