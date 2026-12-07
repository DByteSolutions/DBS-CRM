import { describe, it, expect } from 'vitest';
import request from 'supertest';
import type { AuthenticatedActor, EffectiveGrants } from '@dream-byte/shared';
import app from '../src/app.js';
import {
  getEligibleWidgets,
  canAccessTeamOverview,
  updateWorkspacePreferences,
} from '../src/modules/dashboard/dashboard.service.js';

function makeActor(
  modules: EffectiveGrants['modules'],
  primaryRole: 'EMPLOYEE' | 'SALES_MANAGER' | 'PROJECT_MANAGER' | 'SUPER_ADMIN' = 'EMPLOYEE'
): AuthenticatedActor {
  return {
    user: {
      id: '65f000000000000000000001',
      email: 'test@dreambyte.local',
      primaryRole,
      status: 'ACTIVE',
      isEmailVerified: true,
      mfaEnabled: false,
    },
    employee: {
      id: '65f000000000000000000002',
      employeeCode: 'EMP-001',
      fullName: 'Test Employee',
      workEmail: 'test@dreambyte.local',
      designation: 'Executive',
      department: 'Sales',
      employmentStatus: 'Active',
    },
    roleAssignments: [],
    effectiveGrants: {
      modules,
      sensitiveGrants: [],
    },
    session: {
      sessionId: 'sess-test',
      issuedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 3600_000).toISOString(),
      idleExpiresAt: new Date(Date.now() + 1800_000).toISOString(),
      assuranceLevel: 'MFA_VERIFIED',
    },
  };
}

describe('Main Workspace Dashboard — RBAC, Effective Grants & Security Tests', () => {
  it('1. Rejects unauthenticated GET /api/v1/dashboard/workspace and /preferences with 401', async () => {
    const [ws, prefs] = await Promise.all([
      request(app).get('/api/v1/dashboard/workspace'),
      request(app).get('/api/v1/dashboard/preferences'),
    ]);
    expect(ws.status).toBe(401);
    expect(prefs.status).toBe(401);
  });

  it('2. Rejects unauthenticated PATCH /api/v1/dashboard/preferences with 401/403', async () => {
    const res = await request(app)
      .patch('/api/v1/dashboard/preferences')
      .send({ enabledWidgetIds: ['sales_pipeline_overview'] });
    expect([401, 403]).toContain(res.status);
  });

  it('3. Employee with Leads-only (own) sees lead widgets, no pipeline/projects/team overview', () => {
    const actor = makeActor({
      dashboard: { actions: ['view'], scope: 'own' },
      leads: { actions: ['view'], scope: 'own' },
    });
    const widgets = getEligibleWidgets(actor).map((w) => w.id);
    expect(widgets).toContain('lead_conversion_trend');
    expect(widgets).not.toContain('sales_pipeline_overview');
    expect(widgets).not.toContain('project_delivery_overview');
    expect(widgets).not.toContain('top_team_performance');
    expect(canAccessTeamOverview(actor)).toBe(false);
  });

  it('4. Project Manager with Projects + Tasks (own) sees project & task widgets, no sales pipeline', () => {
    const actor = makeActor(
      {
        dashboard: { actions: ['view'], scope: 'own' },
        projects: { actions: ['view'], scope: 'assigned' },
        tasks: { actions: ['view', 'create', 'edit'], scope: 'own' },
      },
      'PROJECT_MANAGER'
    );
    const widgets = getEligibleWidgets(actor).map((w) => w.id);
    expect(widgets).toContain('project_delivery_overview');
    expect(widgets).toContain('my_tasks');
    expect(widgets).not.toContain('lead_conversion_trend');
    expect(widgets).not.toContain('sales_pipeline_overview');
    expect(canAccessTeamOverview(actor)).toBe(false);
  });

  it('5. Sales Manager with Team scope on Deals/Reports gets Team Overview & Top Team Performance', () => {
    const actor = makeActor(
      {
        dashboard: { actions: ['view'], scope: 'team' },
        leads: { actions: ['view', 'create'], scope: 'team' },
        deals: { actions: ['view', 'create'], scope: 'team' },
        reports: { actions: ['view'], scope: 'team' },
      },
      'SALES_MANAGER'
    );
    const widgets = getEligibleWidgets(actor).map((w) => w.id);
    expect(widgets).toContain('sales_pipeline_overview');
    expect(widgets).toContain('top_team_performance');
    expect(canAccessTeamOverview(actor)).toBe(true);
  });

  it('6. Customize Dashboard rejects forged unauthorized widget IDs and unauthorized Team defaultTab', async () => {
    const actor = makeActor({
      dashboard: { actions: ['view'], scope: 'own' },
      leads: { actions: ['view'], scope: 'own' },
    });

    await expect(
      updateWorkspacePreferences({ enabledWidgetIds: ['sales_pipeline_overview'] }, actor)
    ).rejects.toThrow(/unauthorized widget/i);

    await expect(
      updateWorkspacePreferences({ enabledWidgetIds: ['lead_conversion_trend'], defaultTab: 'team' }, actor)
    ).rejects.toThrow(/Team Overview is not permitted/i);
  });
});
