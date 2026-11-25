import assert from 'node:assert/strict';
import { EffectiveGrants } from '@dream-byte/shared';
import {
  canAccessRoute,
  filterNavByPermissions,
  getDefaultLandingRoute,
  sanitizeReturnUrl,
} from './authNavigation';
import { MAIN_NAV_ITEMS, ADMIN_NAV_ITEMS } from './navigation';
import {
  ApiClientError,
  apiRequest,
  clearInMemoryCsrfToken,
  setApiUnauthorizedHandler,
} from './apiClient';

interface TestResult {
  name: string;
  passed: boolean;
  error?: string;
}

const results: TestResult[] = [];

async function runTest(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    results.push({ name, passed: true });
    console.log(`✅ [PASS] ${name}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    results.push({ name, passed: false, error: msg });
    console.error(`❌ [FAIL] ${name} -> ${msg}`);
  }
}

async function main() {
  console.log('================================================================');
  console.log('  DREAM BYTE SOLUTIONS — FRONTEND AUTHENTICATION TEST SUITE');
  console.log('================================================================\n');

  await runTest('1. sanitizeReturnUrl blocks open redirects and auth-route loops', () => {
    assert.equal(sanitizeReturnUrl('/leads'), '/leads');
    assert.equal(sanitizeReturnUrl('/admin/finance?tab=invoices'), '/admin/finance?tab=invoices');
    assert.equal(sanitizeReturnUrl('//evil.com'), null);
    assert.equal(sanitizeReturnUrl('https://evil.com/phish'), null);
    assert.equal(sanitizeReturnUrl('/\\evil.com'), null);
    assert.equal(sanitizeReturnUrl('/login'), null);
    assert.equal(sanitizeReturnUrl('/setup-account?token=secret'), null);
  });

  await runTest('2. Null / unauthenticated grants deny all routes and hide all navigation', () => {
    assert.equal(canAccessRoute('/dashboard', null), false);
    assert.equal(canAccessRoute('/admin', undefined), false);
    assert.equal(filterNavByPermissions(MAIN_NAV_ITEMS, null).length, 0);
    assert.equal(filterNavByPermissions(ADMIN_NAV_ITEMS, null).length, 0);
  });

  await runTest('3. Standard EMPLOYEE grants hide admin/HR/finance links and deny direct URLs', () => {
    const empGrants: EffectiveGrants = {
      modules: {
        dashboard: { actions: ['view'], scope: 'own' },
        tasks: { actions: ['view', 'edit'], scope: 'assigned' },
        chat: { actions: ['view', 'create'], scope: 'own' },
      },
      sensitiveGrants: [],
    };
    assert.equal(canAccessRoute('/dashboard', empGrants), true);
    assert.equal(canAccessRoute('/tasks/task-1', empGrants), true);
    assert.equal(canAccessRoute('/admin/employees', empGrants), false);
    assert.equal(canAccessRoute('/admin/finance', empGrants), false);
    assert.equal(canAccessRoute('/admin/permissions', empGrants), false);
    assert.equal(filterNavByPermissions(ADMIN_NAV_ITEMS, empGrants).length, 0);
    assert.equal(
      getDefaultLandingRoute({
        primaryRole: 'EMPLOYEE',
        roleAssignments: [],
        effectiveGrants: empGrants,
      }),
      '/dashboard'
    );
  });

  await runTest('4. SALES_MANAGER grants allow deals/leads/quotations and block HR & invoices', () => {
    const salesGrants: EffectiveGrants = {
      modules: {
        dashboard: { actions: ['view'], scope: 'team' },
        leads: { actions: ['view', 'create', 'edit'], scope: 'all' },
        deals: { actions: ['view', 'create', 'approve'], scope: 'all' },
        quotations: { actions: ['view', 'create'], scope: 'all' },
      },
      sensitiveGrants: ['finance:create_quotation'],
    };
    assert.equal(canAccessRoute('/deals', salesGrants), true);
    assert.equal(canAccessRoute('/admin/quotations', salesGrants), true);
    assert.equal(canAccessRoute('/admin/employees', salesGrants), false);
    assert.equal(canAccessRoute('/admin/invoices', salesGrants), false);
    assert.equal(
      getDefaultLandingRoute({
        primaryRole: 'SALES_MANAGER',
        roleAssignments: [],
        effectiveGrants: salesGrants,
      }),
      '/deals'
    );
  });

  await runTest('5. HR grants allow HR & recruitment routes and block finance & permissions', () => {
    const hrGrants: EffectiveGrants = {
      modules: {
        dashboard: { actions: ['view'], scope: 'own' },
        hr_records: { actions: ['view', 'edit'], scope: 'all' },
        hr_documents: { actions: ['view'], scope: 'all' },
        resumes: { actions: ['view', 'create'], scope: 'all' },
        attendance: { actions: ['view', 'edit'], scope: 'all' },
      },
      sensitiveGrants: ['hr:view_record'],
    };
    assert.equal(canAccessRoute('/admin/employees', hrGrants), true);
    assert.equal(canAccessRoute('/admin/resumes', hrGrants), true);
    assert.equal(canAccessRoute('/admin/finance', hrGrants), false);
    assert.equal(canAccessRoute('/admin/permissions', hrGrants), false);
    assert.equal(
      getDefaultLandingRoute({
        primaryRole: 'HR',
        roleAssignments: [],
        effectiveGrants: hrGrants,
      }),
      '/admin/employees'
    );
  });

  await runTest('6. FINANCE grants allow finance/quotations/invoices and block HR & settings', () => {
    const finGrants: EffectiveGrants = {
      modules: {
        dashboard: { actions: ['view'], scope: 'own' },
        finance_overview: { actions: ['view'], scope: 'all' },
        quotations: { actions: ['view', 'approve'], scope: 'all' },
        invoices: { actions: ['view', 'create', 'edit'], scope: 'all' },
      },
      sensitiveGrants: ['finance:record_payment'],
    };
    assert.equal(canAccessRoute('/admin/finance', finGrants), true);
    assert.equal(canAccessRoute('/admin/invoices', finGrants), true);
    assert.equal(canAccessRoute('/admin/employees', finGrants), false);
    assert.equal(canAccessRoute('/admin/settings', finGrants), false);
    assert.equal(
      getDefaultLandingRoute({
        primaryRole: 'FINANCE',
        roleAssignments: [],
        effectiveGrants: finGrants,
      }),
      '/admin/finance'
    );
  });

  await runTest('7. PROJECT_MANAGER and SUPER_ADMIN deterministic landing routes respect grants', () => {
    const pmGrants: EffectiveGrants = {
      modules: {
        projects: { actions: ['view', 'edit'], scope: 'all' },
        tasks: { actions: ['view', 'assign'], scope: 'all' },
      },
      sensitiveGrants: [],
    };
    assert.equal(
      getDefaultLandingRoute({
        primaryRole: 'PROJECT_MANAGER',
        roleAssignments: [],
        effectiveGrants: pmGrants,
      }),
      '/projects'
    );

    const adminGrants: EffectiveGrants = {
      modules: {
        super_admin: { actions: ['view', 'manage'], scope: 'all' },
        permissions: { actions: ['view', 'manage'], scope: 'all' },
        settings: { actions: ['view', 'manage'], scope: 'all' },
      },
      sensitiveGrants: ['admin:view_dashboard', 'admin:manage_roles'],
    };
    assert.equal(
      getDefaultLandingRoute({
        primaryRole: 'SUPER_ADMIN',
        roleAssignments: [],
        effectiveGrants: adminGrants,
      }),
      '/admin'
    );
  });

  await runTest('8. apiClient attaches credentials=include, X-CSRF-Token on POST, and triggers 401 handler', async () => {
    clearInMemoryCsrfToken();
    const calls: Array<{ url: string; method: string; headers: Record<string, string>; credentials?: RequestCredentials }> = [];

    const originalFetch = globalThis.fetch;
    let unauthorizedTriggered = false;
    setApiUnauthorizedHandler(() => {
      unauthorizedTriggered = true;
    });

    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const headers = (init?.headers ?? {}) as Record<string, string>;
      calls.push({ url, method, headers, credentials: init?.credentials });

      if (url.endsWith('/auth/csrf')) {
        return new Response(
          JSON.stringify({
            success: true,
            data: { csrfToken: 'csrf-token-test-1234567890' },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.endsWith('/auth/logout')) {
        return new Response(
          JSON.stringify({
            success: true,
            data: { loggedOut: true },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.endsWith('/auth/me')) {
        return new Response(
          JSON.stringify({
            success: false,
            message: 'Session expired',
            error: { code: 'AUTHENTICATION_REQUIRED' },
          }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('{}', { status: 404 });
    }) as typeof fetch;

    try {
      const res = await apiRequest<{ loggedOut: boolean }>('/auth/logout', {
        method: 'POST',
      });
      assert.equal(res.loggedOut, true);
      assert.equal(calls.length, 2);
      assert.equal(calls[0].url.endsWith('/auth/csrf'), true);
      assert.equal(calls[1].credentials, 'include');
      assert.equal(calls[1].headers['X-CSRF-Token'], 'csrf-token-test-1234567890');
      assert.equal(calls[1].headers['X-DBS-Client'], 'CRM');

      await assert.rejects(
        () => apiRequest('/auth/me'),
        (err: unknown) => err instanceof ApiClientError && err.status === 401
      );
      assert.equal(unauthorizedTriggered, true);
    } finally {
      setApiUnauthorizedHandler(null);
      globalThis.fetch = originalFetch;
    }
  });

  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed).length;

  console.log('\n================================================================');
  console.log(`  VERIFICATION RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('================================================================');

  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
