import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fetchEmployeeDirectory } from '../src/lib/accountsApi';
import { listEmployeeRequests } from '../src/lib/employeeRequestsApi';
import { fetchTeams } from '../src/lib/teamsApi';

const pagination = { page: 2, limit: 5, totalCount: 11, totalPages: 3 };
const items = [{ id: 'fixture-record' }];

test('Team & People loaders keep records and pagination in both API response formats', async (context) => {
  const loaders = [
    { path: '/teams', load: fetchTeams },
    { path: '/employees', load: fetchEmployeeDirectory },
    { path: '/employee-requests', load: listEmployeeRequests },
  ];
  const responses = [
    { success: true, data: items, meta: { pagination } },
    { success: true, data: { items, pagination } },
  ];
  const fetchMock = context.mock.method(globalThis, 'fetch', async () => Response.json(responses[0]));

  for (const { path, load } of loaders) {
    for (const response of responses) {
      fetchMock.mock.mockImplementationOnce(async () => Response.json(response));
      const result = await load({ page: 2, limit: 5, search: 'Fixture' });
      assert.deepEqual(result, { items, pagination });
      const [url] = fetchMock.mock.calls.at(-1)!.arguments;
      assert.ok(String(url).endsWith(`${path}?page=2&limit=5&search=Fixture`));
    }
  }
});

test('Employee Documents gets its employee options from the current directory response', async (context) => {
  const { fetchCanonicalEmployeeOptions } = await import('../src/lib/employeeDocumentsApi');
  const employee = {
    id: 'employee-1',
    employeeCode: 'EMP-001',
    fullName: 'QA employee',
    department: 'Development',
    designation: 'Engineer',
  };
  context.mock.method(globalThis, 'fetch', async () =>
    Response.json({ success: true, data: [employee], meta: { pagination } })
  );
  assert.deepEqual(await fetchCanonicalEmployeeOptions(), [employee]);
});
