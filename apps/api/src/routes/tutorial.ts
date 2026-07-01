// apps/api/src/routes/tutorial.ts
//
// W4.9 in-page spotlight overlay — the floating layer that highlights
// specific click targets on the live dashboard, distinct from the
// modal-style OnboardingTour. Each step pins to a DOM target via a
// data-tutorial-id attribute, and the client-side SpotlightOverlay
// positions a hint card around the matched element.
//
// Source of truth: content/tutorial/steps.json. Loaded at module init.
// Routes:
//   GET /tutorial/tracks            → all track summaries
//   GET /tutorial/tracks/:trackId   → full step list for a track
//   GET /tutorial/tracks/:trackId/:stepId → one step
//
// Matching is route-scoped: a step only fires when the client reports
// it is on the step's route. We don't gate on user identity here —
// completion is tracked client-side via localStorage (per-user) the
// same way the modal tour does it.

import type { FastifyPluginAsync } from 'fastify';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

interface TutorialCta {
  label: string;
  href: string;
}

interface TutorialStep {
  id: string;
  route: string;
  target: string;
  title: string;
  body: string;
  position: 'top' | 'bottom' | 'left' | 'right';
  cta?: TutorialCta;
}

interface TutorialTrack {
  label: string;
  routes: string[];
  steps: TutorialStep[];
}

interface TutorialFile {
  $schema?: string;
  version: string;
  description?: string;
  tracks: Record<string, TutorialTrack>;
}

let _file: TutorialFile | null = null;

function loadFile(): TutorialFile {
  if (_file) return _file;
  // Resolve relative to this module so it works regardless of cwd
  // (vitest runs from apps/api but the file lives at the repo root).
  // Walk up from apps/api/src/routes/ to the repo root.
  const here = dirname(fileURLToPath(import.meta.url));
  const candidates = [
    resolve(here, '..', '..', '..', 'content', 'tutorial', 'steps.json'), // apps/api/src/routes -> repo root
    resolve(here, '..', '..', '..', '..', 'content', 'tutorial', 'steps.json'), // in case src/ is bundled
    resolve(process.cwd(), 'content', 'tutorial', 'steps.json'), // dev fallback
  ];
  let lastErr: unknown = null;
  for (const p of candidates) {
    try {
      const raw = JSON.parse(readFileSync(p, 'utf-8')) as TutorialFile;
      _file = raw;
      return raw;
    } catch (e) {
      lastErr = e;
    }
  }
  throw new Error(
    `tutorial: could not find content/tutorial/steps.json from ${here} (cwd=${process.cwd()}): ${String(lastErr)}`,
  );
}

export function _resetCache(): void {
  _file = null;
}

export function listTracks(): Array<{ id: string; label: string; routes: string[]; stepCount: number }> {
  const f = loadFile();
  return Object.entries(f.tracks).map(([id, t]) => ({
    id,
    label: t.label,
    routes: t.routes,
    stepCount: t.steps.length,
  }));
}

export function getTrack(trackId: string): TutorialTrack | null {
  const f = loadFile();
  return f.tracks[trackId] ?? null;
}

export function getStep(trackId: string, stepId: string): TutorialStep | null {
  const track = getTrack(trackId);
  if (!track) return null;
  return track.steps.find((s) => s.id === stepId) ?? null;
}

export function stepsForRoute(trackId: string, route: string): TutorialStep[] {
  const track = getTrack(trackId);
  if (!track) return [];
  return track.steps.filter((s) => s.route === route);
}

const tutorialRoutes: FastifyPluginAsync = async (app) => {
  app.get('/tracks', async () => {
    return { tracks: listTracks(), version: loadFile().version };
  });

  app.get<{ Params: { trackId: string } }>('/tracks/:trackId', async (req, reply) => {
    const track = getTrack(req.params.trackId);
    if (!track) {
      return reply.code(404).send({ error: 'tutorial_track_not_found', trackId: req.params.trackId });
    }
    return {
      id: req.params.trackId,
      label: track.label,
      routes: track.routes,
      steps: track.steps,
    };
  });

  app.get<{ Params: { trackId: string; stepId: string } }>(
    '/tracks/:trackId/steps/:stepId',
    async (req, reply) => {
      const step = getStep(req.params.trackId, req.params.stepId);
      if (!step) {
        return reply.code(404).send({
          error: 'tutorial_step_not_found',
          trackId: req.params.trackId,
          stepId: req.params.stepId,
        });
      }
      return { trackId: req.params.trackId, ...step };
    },
  );

  app.get<{ Params: { trackId: string }; Querystring: { route?: string } }>(
    '/tracks/:trackId/for-route',
    async (req, reply) => {
      const track = getTrack(req.params.trackId);
      if (!track) {
        return reply.code(404).send({ error: 'tutorial_track_not_found', trackId: req.params.trackId });
      }
      const route = req.query.route;
      if (!route) {
        return reply.code(400).send({ error: 'route_query_required' });
      }
      return {
        trackId: req.params.trackId,
        route,
        steps: stepsForRoute(req.params.trackId, route),
      };
    },
  );
};

export default tutorialRoutes;
