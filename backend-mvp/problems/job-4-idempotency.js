// backend-mvp/problems/job-4-idempotency.js
// Job 4: Implement idempotency key for POST /refunds
// The user builds a real Express-style handler.
// 5 hidden tests run against their solution.

const spec = [
  'Implement an idempotent POST /refunds endpoint.',
  '',
  'Requirements:',
  '  - Client sends: { idempotencyKey: string, amount: number, userId: string }',
  '  - If the same idempotencyKey is sent twice within 24h, return the SAME response',
  '  - First request creates a refund and returns { refundId, status: "completed" }',
  '  - Missing or empty idempotencyKey returns 400',
  '  - Different key for same user creates a new refund',
  '  - Concurrent calls with the same key must dedupe (not create 2 refunds)',
  '',
  'Export a function that takes a request object and returns a response:',
  '  module.exports = async function handleRefund(req) { return { status, body }; }',
  '',
  'Mock storage: use global.refundStore (a Map) to persist results.',
  '  - global.refundStore.set(key, response)',
  '  - global.refundStore.get(key)',
  '  - global.refundStore.has(key)',
  '  - global.refundStore.clear()  // use this between tests if you want',
  '',
  'You can use it however you like (e.g. to simulate a DB).',
].join('\n');

const hiddenTests = [
  {
    id: 'test-1',
    description: 'Missing idempotencyKey should return 400',
    run: async (code) => {
      const handler = requireFresh(code);
      const r = await handler({ body: { amount: 100, userId: 'u1' } });
      if (r.status !== 400) throw new Error('Expected 400, got ' + r.status);
    }
  },
  {
    id: 'test-2',
    description: 'First request with a new key should return 200 with a refundId',
    run: async (code) => {
      const handler = requireFresh(code);
      global.refundStore = new Map();
      const r = await handler({ body: { idempotencyKey: 'key-1', amount: 100, userId: 'u1' } });
      if (r.status !== 200) throw new Error('Expected 200, got ' + r.status);
      if (!r.body.refundId) throw new Error('Missing refundId in response');
      if (r.body.status !== 'completed') throw new Error('Status should be completed');
    }
  },
  {
    id: 'test-3',
    description: 'Second request with the SAME key should return the SAME refundId (idempotent)',
    run: async (code) => {
      const handler = requireFresh(code);
      global.refundStore = new Map();
      const r1 = await handler({ body: { idempotencyKey: 'key-dup', amount: 100, userId: 'u1' } });
      const r2 = await handler({ body: { idempotencyKey: 'key-dup', amount: 100, userId: 'u1' } });
      if (r1.body.refundId !== r2.body.refundId) {
        throw new Error('Different refundIds: ' + r1.body.refundId + ' vs ' + r2.body.refundId);
      }
    }
  },
  {
    id: 'test-4',
    description: 'Concurrent calls with the same key should only create ONE refund',
    async: true,
    run: async (code) => {
      const handler = requireFresh(code);
      global.refundStore = new Map();
      const promises = Array.from({ length: 10 }, () =>
        handler({ body: { idempotencyKey: 'concurrent-key', amount: 50, userId: 'u1' } })
      );
      const results = await Promise.all(promises);
      const uniqueRefundIds = new Set(results.map(r => r.body && r.body.refundId).filter(Boolean));
      if (uniqueRefundIds.size > 1) {
        throw new Error('Created ' + uniqueRefundIds.size + ' refunds for same key — should be 1');
      }
    }
  },
  {
    id: 'test-5',
    description: 'Different keys for the same user should create DIFFERENT refunds',
    run: async (code) => {
      const handler = requireFresh(code);
      global.refundStore = new Map();
      const r1 = await handler({ body: { idempotencyKey: 'k-a', amount: 50, userId: 'u1' } });
      const r2 = await handler({ body: { idempotencyKey: 'k-b', amount: 50, userId: 'u1' } });
      if (r1.body.refundId === r2.body.refundId) {
        throw new Error('Different keys should create different refunds');
      }
    }
  }
];

function requireFresh(code) {
  const Module = require('module');
  const m = new Module('user-code');
  m._compile(code, 'user-code.js');
  return m.exports;
}

module.exports = {
  spec,
  brokenCode: `// Implement an idempotent POST /refunds handler.
// Replace the stub below with a real implementation.

async function handleRefund(req) {
  // TODO: implement
  return { status: 200, body: { refundId: 'stub', status: 'completed' } };
}

module.exports = handleRefund;
`,
  hiddenTests,
  id: 'job-4-idempotency',
  title: 'Implement idempotency for POST /refunds'
};
