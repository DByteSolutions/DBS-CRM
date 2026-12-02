import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { Types } from 'mongoose';
import app from '../src/app.js';
import { MessageModel } from '../src/models/communication/index.js';

describe('Internal Chat Location Sharing — Schema & Security Tests', () => {
  it('1. Rejects unauthenticated LOCATION message POST with 401/403', async () => {
    const convId = new Types.ObjectId().toString();
    const res = await request(app)
      .post(`/api/v1/chat/conversations/${convId}/messages`)
      .send({
        type: 'LOCATION',
        location: {
          latitude: 28.6279,
          longitude: 77.3649,
          locationKind: 'SELECTED',
          label: 'Test Location',
        },
      });
    expect([401, 403]).toContain(res.status);
  });

  it('2. Validates LOCATION message schema with valid coordinates', () => {
    const doc = new MessageModel({
      conversationId: new Types.ObjectId(),
      senderEmployeeId: new Types.ObjectId(),
      senderName: 'Test User',
      messageType: 'LOCATION',
      content: 'Sector 62, Noida',
      location: {
        latitude: 28.6279,
        longitude: 77.3649,
        accuracyMeters: 15,
        label: 'Sector 62, Noida',
        address: 'Noida, Uttar Pradesh 201309',
        locationKind: 'CURRENT',
      },
    });
    const err = doc.validateSync();
    expect(err).toBeUndefined();
  });

  it('3. Rejects out-of-range latitude/longitude in MessageModel schema', () => {
    const badLat = new MessageModel({
      conversationId: new Types.ObjectId(),
      messageType: 'LOCATION',
      content: 'Invalid',
      location: { latitude: 95, longitude: 77.36, locationKind: 'SELECTED' },
    });
    expect(badLat.validateSync()?.errors['location.latitude']).toBeDefined();

    const badLng = new MessageModel({
      conversationId: new Types.ObjectId(),
      messageType: 'LOCATION',
      content: 'Invalid',
      location: { latitude: 28.62, longitude: -185, locationKind: 'SELECTED' },
    });
    expect(badLng.validateSync()?.errors['location.longitude']).toBeDefined();
  });

  it('4. Rejects invalid locationKind in MessageModel schema', () => {
    const badKind = new MessageModel({
      conversationId: new Types.ObjectId(),
      messageType: 'LOCATION',
      content: 'Invalid',
      location: { latitude: 28.62, longitude: 77.36, locationKind: 'LIVE' },
    });
    expect(badKind.validateSync()?.errors['location.locationKind']).toBeDefined();
  });
});
