// apps/api/src/__tests__/tutorial.test.ts
//
// Contract tests for the tutorial route. Validates:
//   1. Tracks list returns the curated first-day track
//   2. Track fetch returns steps with the right shape (id, route, target, etc.)
//   3. /for-route?route=X only returns steps scoped to that route
//   4. Unknown track / step returns a 404-shaped payload
//   5. Missing route query returns 400-shaped payload

import { describe, it, expect, beforeAll } from 'vitest';
import Fastify, { type FastifyInstance } from 'fastify';
import tutorialRoutes, { _resetCache } from '../routes/tutorial.js';

let app: FastifyInstance;

beforeAll(async () => {
  _resetCache();
  app = Fastify();
  await app.register(tutorialRoutes);
  await app.ready();
});

describe('tutorial route', () => {
  it('GET /tutorial/tracks lists the curated tracks', async () => {
    const res = await app.inject({ method: 'GET', url: '/tracks' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.version).toMatch(/^\d+\./);
    expect(Array.isArray(body.tracks)).toBe(true);
    const ids = body.tracks.map((t: { id: string }) => t.id);
    expect(ids).toContain('first-day');
  });

  it('GET /tutorial/tracks/first-day returns 3 steps on /dashboard', async () => {
    const res = await app.inject({ method: 'GET', url: '/tracks/first-day' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.id).toBe('first-day');
    expect(body.label).toBeTruthy();
    expect(body.steps).toHaveLength(3);
    for (const step of body.steps) {
      expect(step.id).toBeTruthy();
      expect(step.route).toBe('/dashboard');
      expect(step.target).toBeTruthy();
      expect(step.title).toBeTruthy();
      expect(step.body).toBeTruthy();
      expect(['top', 'bottom', 'left', 'right']).toContain(step.position);
    }
  });

  it('GET /tutorial/tracks/first-day/for-route?route=/dashboard scopes steps', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/tracks/first-day/for-route?route=/dashboard',
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.route).toBe('/dashboard');
    expect(body.steps).toHaveLength(3);
  });

  it('GET /tutorial/tracks/first-day/for-route?route=/onboard returns empty', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/tracks/first-day/for-route?route=/onboard',
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.steps).toHaveLength(0);
  });

  it('GET /tutorial/tracks/first-day/for-route without ?route returns 400', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/tracks/first-day/for-route',
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('route_query_required');
  });

  it('GET /tutorial/tracks/unknown returns 404', async () => {
    const res = await app.inject({ method: 'GET', url: '/tracks/unknown' });
    expect(res.statusCode).toBe(404);
    expect(res.json().error).toBe('tutorial_track_not_found');
  });

  it('GET /tutorial/tracks/first-day/steps/open-onboard returns the step', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/tracks/first-day/steps/open-onboard',
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.id).toBe('open-onboard');
    expect(body.target).toBe('open-onboard');
    expect(body.cta.href).toBe('/onboard');
  });

  it('GET /tutorial/tracks/first-day/steps/unknown returns 404', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/tracks/first-day/steps/unknown',
    });
    expect(res.statusCode).toBe(404);
    expect(res.json().error).toBe('tutorial_step_not_found');
  });

  it('every step has a cta.label and cta.href when present', async () => {
    const res = await app.inject({ method: 'GET', url: '/tracks/first-day' });
    const body = res.json();
    for (const step of body.steps) {
      if (step.cta) {
        expect(step.cta.label).toBeTruthy();
        expect(step.cta.href).toMatch(/^\//);
      }
    }
  });
});