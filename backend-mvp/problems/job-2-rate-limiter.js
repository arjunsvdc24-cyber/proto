// backend-mvp/problems/job-2-rate-limiter.js
// Job 2: Build a rate limiter
// The user is given a spec. They build it from scratch.
// 5 hidden tests run against their solution.

const spec = `
// Build a rate limiter that allows max 100 requests per minute per IP.
//
// Function signature:
//   function createRateLimiter({ maxRequests, windowMs })
//     .check(ip) -> { allowed: boolean, remaining: number, resetAt: number }
//
// Requirements:
//   - Track requests per IP address
//   - Sliding window OR fixed window (your choice)
//   - Must handle concurrent calls
//   - resetAt is a Unix timestamp (ms) when the limit resets
//   - remaining is the number of requests left in the current window
//
// Example:
//   const limiter = createRateLimiter({ maxRequests: 100, windowMs: 60000 });
//   limiter.check('1.2.3.4'); // { allowed: true, remaining: 99, resetAt: ... }
//   // ... 99 more allowed ...
//   limiter.check('1.2.3.4'); // { allowed: false, remaining: 0, resetAt: ... }
//
// Constraints:
//   - Pure JavaScript, no external dependencies
//   - Must work in Node.js (CommonJS or ESM)
//   - Export the function as: module.exports = { createRateLimiter }
`;

const hiddenTests = [
  {
    id: 'test-1',
    description: 'Should allow exactly maxRequests requests per IP, then block',
    run: async (code) => {
      const { createRateLimiter } = requireFresh(code);
      const limiter = createRateLimiter({ maxRequests: 100, windowMs: 60000 });
      const ip = '1.2.3.4';
      // First 100 should be allowed
      for (let i = 0; i < 100; i++) {
        const r = limiter.check(ip);
        if (!r.allowed) throw new Error(`Request ${i + 1} should be allowed`);
      }
      // 101st should be blocked
      const blocked = limiter.check(ip);
      if (blocked.allowed) throw new Error('101st request should be blocked');
      if (blocked.remaining !== 0) throw new Error(`Remaining should be 0, got ${blocked.remaining}`);
    }
  },
  {
    id: 'test-2',
    description: 'Should track different IPs independently',
    run: async (code) => {
      const { createRateLimiter } = requireFresh(code);
      const limiter = createRateLimiter({ maxRequests: 5, windowMs: 60000 });
      // IP A: use up all 5
      for (let i = 0; i < 5; i++) limiter.check('ip-a');
      // IP B should still be allowed
      const r = limiter.check('ip-b');
      if (!r.allowed) throw new Error('IP B should not be affected by IP A');
    }
  },
  {
    id: 'test-3',
    description: 'Should return correct remaining count',
    run: async (code) => {
      const { createRateLimiter } = requireFresh(code);
      const limiter = createRateLimiter({ maxRequests: 10, windowMs: 60000 });
      const r1 = limiter.check('1.2.3.4');
      if (r1.remaining !== 9) throw new Error(`Expected 9 remaining, got ${r1.remaining}`);
      const r2 = limiter.check('1.2.3.4');
      if (r2.remaining !== 8) throw new Error(`Expected 8 remaining, got ${r2.remaining}`);
    }
  },
  {
    id: 'test-4',
    description: 'Should handle concurrent calls correctly (no race conditions)',
    async: true,
    run: async (code) => {
      const { createRateLimiter } = requireFresh(code);
      const limiter = createRateLimiter({ maxRequests: 50, windowMs: 60000 });
      const ip = 'concurrent-ip';
      // Fire 100 concurrent requests
      const promises = Array.from({ length: 100 }, () => Promise.resolve(limiter.check(ip)));
      const results = await Promise.all(promises);
      const allowed = results.filter(r => r.allowed).length;
      const blocked = results.filter(r => !r.allowed).length;
      // In a race-free impl: exactly 50 allowed, 50 blocked
      // In a racey impl: more than 50 allowed (over-limit)
      if (allowed > 50) throw new Error(`Race condition: ${allowed} allowed, expected 50`);
    }
  },
  {
    id: 'test-5',
    description: 'Should include a valid resetAt timestamp in the future',
    run: async (code) => {
      const { createRateLimiter } = requireFresh(code);
      const limiter = createRateLimiter({ maxRequests: 5, windowMs: 60000 });
      const r = limiter.check('1.2.3.4');
      if (typeof r.resetAt !== 'number') throw new Error('resetAt must be a number');
      if (r.resetAt <= Date.now()) throw new Error('resetAt must be in the future');
      if (r.resetAt > Date.now() + 70000) throw new Error('resetAt should be within window');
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
  brokenCode: `// Build a rate limiter that allows max N requests per window per IP.
// Replace the stub below.

function createRateLimiter({ maxRequests, windowMs }) {
  return {
    check(ip) {
      // TODO: implement
      return { allowed: true, remaining: maxRequests, resetAt: Date.now() + windowMs };
    }
  };
}

module.exports = { createRateLimiter };
`,
  hiddenTests,
  id: 'job-2-rate-limiter',
  title: 'Build a rate limiter'
};
