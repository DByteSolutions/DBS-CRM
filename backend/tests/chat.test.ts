import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';

describe('Phase 3 — Step 3.23 Internal Chat Security & API Tests', () => {
  it('1. Unauthenticated GET /api/v1/chat/conversations is rejected with 401', async () => {
    const app = createApp();
    const res = await request(app).get('/api/v1/chat/conversations');
    expect(res.status).toBe(401);
  });

  it('2. Unauthenticated POST /api/v1/chat/conversations is rejected with 401/403', async () => {
    const app = createApp();
    const res = await request(app)
      .post('/api/v1/chat/conversations')
      .send({ type: 'DIRECT', targetEmployeeId: '507f1f77bcf86cd799439011' });
    expect([401, 403]).toContain(res.status);
  });

  it('3. Unauthenticated GET /api/v1/chat/search is rejected with 401', async () => {
    const app = createApp();
    const res = await request(app).get('/api/v1/chat/search?q=secret');
    expect(res.status).toBe(401);
  });

  it('4. Unauthenticated GET /api/v1/chat/attachments/:m/:a is rejected with 401', async () => {
    const app = createApp();
    const res = await request(app).get('/api/v1/chat/attachments/507f1f77bcf86cd799439011/507f1f77bcf86cd799439012');
    expect(res.status).toBe(401);
  });

  it('5. Unauthenticated POST /api/v1/chat/messages/:id/reactions is rejected with 401/403', async () => {
    const app = createApp();
    const res = await request(app)
      .post('/api/v1/chat/messages/507f1f77bcf86cd799439011/reactions')
      .send({ emoji: '👍' });
    expect([401, 403]).toContain(res.status);
  });
});
