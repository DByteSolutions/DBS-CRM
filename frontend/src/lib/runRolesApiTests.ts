import assert from 'node:assert/strict';
import {
  assignBackendRole,
  createBackendRole,
  duplicateBackendRole,
  revokeBackendRoleAssignment,
  updateBackendRoleStatus,
} from './rolesApi';
import { clearInMemoryCsrfToken } from './apiClient';

interface TestResult {
  name: string;
  passed: boolean;
}

const results: TestResult[] = [];

async function runTest(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    results.push({ name, passed: true });
    console.log(`✅ [PASS] ${name}`);
  } catch (err) {
    console.error(
      `❌ [FAIL] ${name} -> ${err instanceof Error ? err.message : String(err)}`
    );
    results.push({ name, passed: false });
  }
}

async function main() {
  console.log('================================================================');
  console.log('  DREAM BYTE SOLUTIONS — ROLES API INTEGRATION TEST SUITE');
  console.log('================================================================\n');

  await runTest('1. rolesApi attaches credentials and CSRF tokens on role CRUD & assignments', async () => {
    clearInMemoryCsrfToken();
    const calls: Array<{ url: string; method: string; csrf?: string }> = [];
    const origFetch = globalThis.fetch;

    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const headers = (init?.headers ?? {}) as Record<string, string>;
      calls.push({ url, method, csrf: headers['X-CSRF-Token'] });

      if (url.endsWith('/auth/csrf')) {
        return new Response(
          JSON.stringify({ success: true, data: { csrfToken: 'csrf-step39-token-12345' } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.endsWith('/admin/roles')) {
        return new Response(
          JSON.stringify({ success: true, data: { role: { id: 'role-1', code: 'CUSTOM_QA' } } }),
          { status: 201, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.endsWith('/duplicate')) {
        return new Response(
          JSON.stringify({ success: true, data: { role: { id: 'role-2', code: 'CUSTOM_QA_2' } } }),
          { status: 201, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.endsWith('/status')) {
        return new Response(
          JSON.stringify({ success: true, data: { role: { id: 'role-1', status: 'Inactive' } } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.endsWith('/admin/role-assignments')) {
        return new Response(
          JSON.stringify({ success: true, data: { assignment: { id: 'asgn-1', status: 'Active' } } }),
          { status: 201, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('/admin/role-assignments/')) {
        return new Response(
          JSON.stringify({ success: true, data: { revoked: true, assignmentId: 'asgn-1' } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('{}', { status: 404 });
    }) as typeof fetch;

    try {
      const created = await createBackendRole({
        name: 'QA Lead',
        description: 'QA role',
      });
      assert.equal(created.role.id, 'role-1');

      const dup = await duplicateBackendRole('role-1', { name: 'QA Copy' });
      assert.equal(dup.role.id, 'role-2');

      const toggled = await updateBackendRoleStatus('role-1', 'Inactive', 'Test');
      assert.equal(toggled.role.status, 'Inactive');

      const assigned = await assignBackendRole({
        employeeId: 'emp-1',
        roleId: 'role-1',
      });
      assert.equal(assigned.assignment.id, 'asgn-1');

      const revoked = await revokeBackendRoleAssignment('asgn-1');
      assert.equal(revoked.revoked, true);

      assert.equal(
        calls.filter((c) => c.method !== 'GET').every((c) => c.csrf === 'csrf-step39-token-12345'),
        true
      );
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed).length;
  console.log(`\nVERIFICATION RESULTS: ${passed} PASSED, ${failed} FAILED`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
