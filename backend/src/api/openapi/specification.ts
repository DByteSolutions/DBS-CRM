import { DEFAULT_PAGINATION } from '../../config/constants.js';

export interface OpenApiSpecification {
  openapi: string;
  info: {
    title: string;
    version: string;
    description: string;
  };
  servers: Array<{ url: string; description: string }>;
  tags: Array<{ name: string; description: string }>;
  paths: Record<string, unknown>;
  components: {
    schemas: Record<string, unknown>;
    securitySchemes: Record<string, unknown>;
  };
  'x-planned-modules': Array<{
    prefix: string;
    module: string;
    status: 'planned';
    targetPhase: string;
  }>;
}

export function buildOpenApiSpecification(): OpenApiSpecification {
  return {
    openapi: '3.0.3',
    info: {
      title: 'Dream Byte Solutions CRM API',
      version: '1.0.0',
      description:
        'Core REST API specification for Dream Byte Solutions CRM. Implemented endpoints represent Step 3.2–3.5 infrastructure; domain business endpoints are listed under x-planned-modules.',
    },
    servers: [
      {
        url: '/api/v1',
        description: 'Versioned v1 API base path',
      },
    ],
    tags: [
      {
        name: 'System',
        description: 'Health, readiness, and API specification endpoints',
      },
      {
        name: 'Authentication',
        description:
          'Database-backed session authentication, CSRF, and active session endpoints (Step 3.6)',
      },
      {
        name: 'Employee Directory',
        description:
          'Non-confidential employee directory endpoints (Step 3.8)',
      },
      {
        name: 'Admin Accounts',
        description:
          'Authorized employee CRM account provisioning & lifecycle management (Step 3.8)',
      },
      {
        name: 'Roles & Permissions',
        description:
          'System & custom roles, 24-module permissions, role assignments, and audit history (Step 3.9)',
      },
    ],
    paths: {
      '/auth/csrf': {
        get: {
          tags: ['Authentication'],
          summary: 'Issue CSRF token cookie',
          description:
            'Issues a double-submit CSRF cookie (dbs_csrf) and returns the token for X-CSRF-Token header submission.',
          responses: {
            '200': { description: 'CSRF token issued' },
          },
        },
      },
      '/auth/login': {
        post: {
          tags: ['Authentication'],
          summary: 'Authenticate credentials and start server session',
          description:
            'Validates email/password against Argon2id hash, enforces IP rate limit & account lockout, requires CSRF header + cookie, and sets HttpOnly dbs_session cookie.',
          parameters: [
            {
              name: 'X-CSRF-Token',
              in: 'header',
              required: true,
              schema: { type: 'string' },
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['email', 'password'],
                  properties: {
                    email: { type: 'string', format: 'email' },
                    password: { type: 'string', minLength: 1, maxLength: 128 },
                    rememberMe: { type: 'boolean', default: false },
                  },
                },
              },
            },
          },
          responses: {
            '200': { description: 'Authenticated session created' },
            '400': { description: 'Validation error' },
            '401': { description: 'Invalid credentials' },
            '403': { description: 'CSRF invalid, inactive account, or MFA required' },
            '423': { description: 'Account temporarily locked' },
            '429': { description: 'IP rate limit exceeded' },
          },
        },
      },
      '/auth/logout': {
        post: {
          tags: ['Authentication'],
          summary: 'Revoke current session and clear cookies',
          security: [{ SessionCookie: [] }],
          parameters: [
            {
              name: 'X-CSRF-Token',
              in: 'header',
              required: true,
              schema: { type: 'string' },
            },
          ],
          responses: {
            '200': { description: 'Session revoked' },
            '401': { description: 'Unauthenticated' },
            '403': { description: 'CSRF validation failed' },
          },
        },
      },
      '/auth/logout-all': {
        post: {
          tags: ['Authentication'],
          summary: 'Revoke all active sessions for the current user',
          security: [{ SessionCookie: [] }],
          parameters: [
            {
              name: 'X-CSRF-Token',
              in: 'header',
              required: true,
              schema: { type: 'string' },
            },
          ],
          responses: {
            '200': { description: 'All active sessions revoked' },
            '401': { description: 'Unauthenticated' },
            '403': { description: 'CSRF validation failed' },
          },
        },
      },
      '/auth/me': {
        get: {
          tags: ['Authentication'],
          summary: 'Retrieve current authenticated user profile and effective grants',
          security: [{ SessionCookie: [] }],
          responses: {
            '200': { description: 'Authenticated user DTO' },
            '401': { description: 'Unauthenticated or expired session' },
          },
        },
      },
      '/auth/sessions': {
        get: {
          tags: ['Authentication'],
          summary: 'List active session metadata for the current user',
          security: [{ SessionCookie: [] }],
          responses: {
            '200': { description: 'Active session metadata list' },
            '401': { description: 'Unauthenticated or expired session' },
          },
        },
      },
      '/auth/setup-account/validate': {
        post: {
          tags: ['Authentication'],
          summary: 'Validate an account activation setup token',
          parameters: [
            {
              name: 'X-CSRF-Token',
              in: 'header',
              required: true,
              schema: { type: 'string' },
            },
          ],
          responses: {
            '200': { description: 'Setup token is valid and active' },
            '401': { description: 'Setup token is invalid, expired, or used' },
            '403': { description: 'CSRF validation failed' },
          },
        },
      },
      '/auth/setup-account': {
        post: {
          tags: ['Authentication'],
          summary: 'Consume single-use setup token and set initial password',
          parameters: [
            {
              name: 'X-CSRF-Token',
              in: 'header',
              required: true,
              schema: { type: 'string' },
            },
          ],
          responses: {
            '200': { description: 'Account activated successfully' },
            '400': { description: 'Password policy validation error' },
            '401': { description: 'Setup token is invalid, expired, or used' },
            '403': { description: 'CSRF validation failed' },
          },
        },
      },
      '/employees': {
        get: {
          tags: ['Employee Directory'],
          summary: 'List non-confidential employee directory records',
          security: [{ SessionCookie: [] }],
          responses: { '200': { description: 'Paginated employee directory' } },
        },
      },
      '/employees/{id}': {
        get: {
          tags: ['Employee Directory'],
          summary: 'Get single employee directory profile',
          security: [{ SessionCookie: [] }],
          responses: { '200': { description: 'Employee directory profile' } },
        },
        patch: {
          tags: ['Employee Directory'],
          summary: 'Update approved non-confidential employee directory fields',
          security: [{ SessionCookie: [] }],
          responses: { '200': { description: 'Updated employee directory profile' } },
        },
      },
      '/admin/accounts': {
        get: {
          tags: ['Admin Accounts'],
          summary: 'List CRM user accounts with linked employee & role summaries',
          security: [{ SessionCookie: [] }],
          responses: { '200': { description: 'Paginated account directory' } },
        },
      },
      '/admin/accounts/{id}': {
        get: {
          tags: ['Admin Accounts'],
          summary: 'Get account detail and security audit history',
          security: [{ SessionCookie: [] }],
          responses: { '200': { description: 'Account detail & audit history' } },
        },
      },
      '/admin/accounts/provision': {
        post: {
          tags: ['Admin Accounts'],
          summary: 'Provision a pending INVITED CRM account for an eligible canonical employee',
          security: [{ SessionCookie: [] }],
          responses: { '201': { description: 'Account provisioned in INVITED state' } },
        },
      },
      '/admin/accounts/{id}/status': {
        patch: {
          tags: ['Admin Accounts'],
          summary: 'Update account status (ACTIVE, SUSPENDED, DEACTIVATED, UNLOCKED)',
          security: [{ SessionCookie: [] }],
          responses: { '200': { description: 'Account status updated' } },
        },
      },
      '/admin/accounts/{id}/revoke-sessions': {
        post: {
          tags: ['Admin Accounts'],
          summary: 'Force-revoke all active sessions for a user account',
          security: [{ SessionCookie: [] }],
          responses: { '200': { description: 'Active sessions revoked' } },
        },
      },
      '/admin/accounts/{id}/effective-permissions': {
        get: {
          tags: ['Roles & Permissions'],
          summary: 'Compute live effective permissions for an account or employee',
          security: [{ SessionCookie: [] }],
          responses: { '200': { description: 'Effective grants & assigned roles' } },
        },
      },
      '/admin/roles': {
        get: {
          tags: ['Roles & Permissions'],
          summary: 'List system and custom roles',
          security: [{ SessionCookie: [] }],
          responses: { '200': { description: 'Paginated roles list' } },
        },
        post: {
          tags: ['Roles & Permissions'],
          summary: 'Create a custom role',
          security: [{ SessionCookie: [] }],
          responses: { '201': { description: 'Custom role created' } },
        },
      },
      '/admin/roles/{id}': {
        get: {
          tags: ['Roles & Permissions'],
          summary: 'Get role details',
          security: [{ SessionCookie: [] }],
          responses: { '200': { description: 'Role detail' } },
        },
        patch: {
          tags: ['Roles & Permissions'],
          summary: 'Update custom role metadata or permission matrix',
          security: [{ SessionCookie: [] }],
          responses: { '200': { description: 'Custom role updated' } },
        },
      },
      '/admin/roles/{id}/duplicate': {
        post: {
          tags: ['Roles & Permissions'],
          summary: 'Duplicate an existing role into a new custom role',
          security: [{ SessionCookie: [] }],
          responses: { '201': { description: 'Role duplicated' } },
        },
      },
      '/admin/roles/{id}/status': {
        patch: {
          tags: ['Roles & Permissions'],
          summary: 'Activate or deactivate a custom role',
          security: [{ SessionCookie: [] }],
          responses: { '200': { description: 'Role status updated' } },
        },
      },
      '/admin/roles/{id}/history': {
        get: {
          tags: ['Roles & Permissions'],
          summary: 'View role audit history',
          security: [{ SessionCookie: [] }],
          responses: { '200': { description: 'Role audit trail' } },
        },
      },
      '/admin/permissions': {
        get: {
          tags: ['Roles & Permissions'],
          summary: 'Get canonical 24-module permission registry',
          security: [{ SessionCookie: [] }],
          responses: { '200': { description: 'Canonical permission registry' } },
        },
      },
      '/admin/role-assignments': {
        get: {
          tags: ['Roles & Permissions'],
          summary: 'List employee role assignments',
          security: [{ SessionCookie: [] }],
          responses: { '200': { description: 'Paginated role assignments' } },
        },
        post: {
          tags: ['Roles & Permissions'],
          summary: 'Assign a role to an eligible employee',
          security: [{ SessionCookie: [] }],
          responses: { '201': { description: 'Role assigned' } },
        },
      },
      '/admin/role-assignments/{id}': {
        delete: {
          tags: ['Roles & Permissions'],
          summary: 'Revoke an active employee role assignment',
          security: [{ SessionCookie: [] }],
          responses: { '200': { description: 'Role assignment revoked' } },
        },
      },
      '/health': {
        get: {
          tags: ['System'],
          summary: 'Liveness probe',
          description:
            'Verifies the Express process is alive. Also aliased at /api/health for backward compatibility.',
          responses: {
            '200': {
              description: 'Service is alive',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ApiSuccessResponse' },
                },
              },
            },
          },
        },
      },
      '/ready': {
        get: {
          tags: ['System'],
          summary: 'Readiness probe',
          description:
            'Verifies MongoDB connectivity and replica-set transaction readiness.',
          responses: {
            '200': {
              description: 'Database and transaction infrastructure ready',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ApiSuccessResponse' },
                },
              },
            },
            '503': {
              description: 'Database or replica-set unavailable',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ApiErrorResponse' },
                },
              },
            },
          },
        },
      },
      '/openapi.json': {
        get: {
          tags: ['System'],
          summary: 'OpenAPI 3.0.3 specification document',
          description:
            'Returns the machine-readable OpenAPI JSON specification (disabled in production unless ENABLE_OPENAPI_DOCS=true).',
          responses: {
            '200': {
              description: 'OpenAPI specification JSON',
            },
            '404': {
              description: 'Documentation disabled in production environment',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ApiErrorResponse' },
                },
              },
            },
          },
        },
      },
    },
    components: {
      securitySchemes: {
        SessionCookie: {
          type: 'apiKey',
          in: 'cookie',
          name: 'dbs_session',
          description:
            'Server-verified HTTP-only session cookie (wired in Step 3.6 Auth & RBAC).',
        },
      },
      schemas: {
        PaginationMeta: {
          type: 'object',
          required: ['page', 'limit', 'totalCount', 'totalPages'],
          properties: {
            page: { type: 'integer', minimum: 1, default: DEFAULT_PAGINATION.page },
            limit: {
              type: 'integer',
              minimum: 1,
              maximum: DEFAULT_PAGINATION.maxLimit,
              default: DEFAULT_PAGINATION.limit,
            },
            totalCount: { type: 'integer', minimum: 0 },
            totalPages: { type: 'integer', minimum: 0 },
          },
        },
        ResponseMeta: {
          type: 'object',
          required: ['timestamp'],
          properties: {
            timestamp: { type: 'string', format: 'date-time' },
            requestId: { type: 'string' },
            pagination: { $ref: '#/components/schemas/PaginationMeta' },
          },
        },
        ApiSuccessResponse: {
          type: 'object',
          required: ['success', 'data', 'meta'],
          properties: {
            success: { type: 'boolean', enum: [true] },
            message: { type: 'string' },
            data: { type: 'object', additionalProperties: true },
            meta: { $ref: '#/components/schemas/ResponseMeta' },
          },
        },
        ApiErrorDetail: {
          type: 'object',
          required: ['code'],
          properties: {
            code: {
              type: 'string',
              enum: [
                'VALIDATION_ERROR',
                'AUTHENTICATION_REQUIRED',
                'PERMISSION_DENIED',
                'NOT_FOUND',
                'DUPLICATE_RESOURCE',
                'CONFLICT',
                'INVALID_STATE_TRANSITION',
                'UNSUPPORTED_MEDIA_TYPE',
                'RATE_LIMIT_EXCEEDED',
                'UNSUPPORTED_OPERATION',
                'INTERNAL_SERVER_ERROR',
                'SERVICE_UNAVAILABLE',
                'DATABASE_UNAVAILABLE',
                'DATABASE_TRANSACTIONS_UNAVAILABLE',
              ],
            },
            details: {},
          },
        },
        ApiErrorResponse: {
          type: 'object',
          required: ['success', 'message', 'error', 'meta'],
          properties: {
            success: { type: 'boolean', enum: [false] },
            message: { type: 'string' },
            error: { $ref: '#/components/schemas/ApiErrorDetail' },
            meta: { $ref: '#/components/schemas/ResponseMeta' },
          },
        },
      },
    },
    'x-planned-modules': [
      { prefix: '/api/v1/auth', module: 'Authentication & Sessions', status: 'planned', targetPhase: 'Step 3.6' },
      { prefix: '/api/v1/roles', module: 'Roles & Permissions', status: 'planned', targetPhase: 'Step 3.6' },
      { prefix: '/api/v1/employees', module: 'Employees & HR', status: 'planned', targetPhase: 'Step 3.7+' },
      { prefix: '/api/v1/attendance', module: 'Attendance & Leave', status: 'planned', targetPhase: 'Step 3.7+' },
      { prefix: '/api/v1/leads', module: 'Leads & Daily Updates', status: 'planned', targetPhase: 'Step 3.7+' },
      { prefix: '/api/v1/clients', module: 'Clients & Deals', status: 'planned', targetPhase: 'Step 3.7+' },
      { prefix: '/api/v1/projects', module: 'Projects & Tasks', status: 'planned', targetPhase: 'Step 3.7+' },
      { prefix: '/api/v1/finance', module: 'Quotations, Invoices & Payments', status: 'planned', targetPhase: 'Step 3.7+' },
      { prefix: '/api/v1/recruitment', module: 'Recruitment & Candidates', status: 'planned', targetPhase: 'Step 3.7+' },
      { prefix: '/api/v1/chat', module: 'Internal Chat', status: 'planned', targetPhase: 'Step 3.7+' },
      { prefix: '/api/v1/settings', module: 'System Settings & Audit', status: 'planned', targetPhase: 'Step 3.7+' },
    ],
  };
}
