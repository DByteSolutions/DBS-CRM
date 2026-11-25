import assert from 'node:assert/strict';
import { EffectiveGrants } from '@dream-byte/shared';
import {
  canAccessRoute,
  filterNavByPermissions,
} from './authNavigation';
import { ADMIN_NAV_ITEMS } from './navigation';
import {
  provisionEmployeeCrmAccount,
  revokeAdminAccountSessions,
  updateAdminAccountStatus,
} from './accountsApi';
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
  console.log('  DREAM BYTE SOLUTIONS — ACCOUNT MANAGEMENT TEST SUITE');
  console.log('================================================================\n');

  await runTest('1. /admin/accounts route & nav item restricted strictly to super_admin grant', () => {
    const empGrants: EffectiveGrants = {
      modules: { dashboard: { actions: ['view'], scope: 'own' } },
      sensitiveGrants: [],
    };
    const adminGrants: EffectiveGrants = {
      modules: { super_admin: { actions: ['view', 'manage'], scope: 'all' } },
      sensitiveGrants: ['admin:view_dashboard'],
    };

    assert.equal(canAccessRoute('/admin/accounts', empGrants), false);
    assert.equal(
      filterNavByPermissions(ADMIN_NAV_ITEMS, empGrants).some(
        (i) => i.id === 'admin-accounts'
      ),
      false
    );
    assert.equal(canAccessRoute('/admin/accounts', adminGrants), true);
    assert.equal(
      filterNavByPermissions(ADMIN_NAV_ITEMS, adminGrants).some(
        (i) => i.id === 'admin-accounts'
      ),
      true
    );
  });

  await runTest('2. accountsApi sends credentialed CSRF-protected requests for provision, status, and session revocation', async () => {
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
          JSON.stringify({ success: true, data: { csrfToken: 'csrf-step38-token-12345' } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.endsWith('/admin/accounts/provision')) {
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              account: { id: 'acc-1', status: 'INVITED' },
              invitationDelivery: { status: 'NOT_CONFIGURED', message: 'Pending' },
            },
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.endsWith('/status')) {
        return new Response(
          JSON.stringify({
            success: true,
            data: { account: { id: 'acc-1', status: 'SUSPENDED' }, revokedSessionCount: 1 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.endsWith('/revoke-sessions')) {
        return new Response(
          JSON.stringify({ success: true, data: { revokedCount: 2 } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('{}', { status: 404 });
    }) as typeof fetch;

    try {
      const prov = await provisionEmployeeCrmAccount({
        employeeId: '664fa1e2b83c4d1290a11201',
        primaryRole: 'EMPLOYEE',
      });
      assert.equal(prov.account.status, 'INVITED');

      const susp = await updateAdminAccountStatus({
        accountId: 'acc-1',
        status: 'SUSPENDED',
        reason: 'Security review',
      });
      assert.equal(susp.revokedSessionCount, 1);

      const rev = await revokeAdminAccountSessions({
        accountId: 'acc-1',
        reason: 'Session cleanup',
      });
      assert.equal(rev.revokedCount, 2);

      assert.equal(
        calls.filter((c) => c.method !== 'GET').every((c) => c.csrf === 'csrf-step38-token-12345'),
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
