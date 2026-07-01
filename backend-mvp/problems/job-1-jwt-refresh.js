// backend-mvp/problems/job-1-jwt-refresh.js
// Job 1: Fix JWT refresh loop
// The user is given broken code. They fix it.
// 5 hidden tests run against their solution.

const brokenCode = `// Problem: This function has an infinite loop when the token is expired.
// The refreshToken() function calls itself recursively without a termination
// condition when the token validation fails.
//
// Your task: Fix the bug so the function refreshes the token at most ONCE.
//
// Constraints:
//   - Do not change the function signature
//   - Do not add any external dependencies
//   - The function should return a new valid token
//   - If refresh fails after one attempt, throw an error (do not loop)

async function refreshToken(currentToken) {
  // Mock JWT validation
  const isExpired = (token) => {
    try {
      const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString());
      return payload.exp < Date.now() / 1000;
    } catch {
      return true; // invalid token = treat as expired
    }
  };

  // Mock token generator
  const generateNewToken = (oldToken) => {
    // BUG: This returns an EXPIRED token — causing infinite recursion
    const payload = { sub: 'user-123', exp: Math.floor(Date.now() / 1000) - 60 };
    const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
    const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
    return \`\${header}.\${body}.signature\`;
  };

  // BUG: Recursion with no termination — infinite loop when token is expired
  if (isExpired(currentToken)) {
    return refreshToken(generateNewToken(currentToken));
  }

  return currentToken;
}

module.exports = { refreshToken };
`;

// Hidden test cases. The user never sees these.
const hiddenTests = [
  {
    id: 'test-1',
    description: 'Should refresh an expired token exactly once (no infinite loop)',
    timeout: 2000, // 2s timeout — infinite loop will hit this
    run: async (code) => {
      const start = Date.now();
      const { refreshToken } = requireFresh(code);
      const expiredToken = makeToken({ sub: 'user-123', exp: Math.floor(Date.now() / 1000) - 60 });
      const result = await refreshToken(expiredToken);
      const elapsed = Date.now() - start;
      if (elapsed > 1500) throw new Error(`Took ${elapsed}ms — likely infinite loop`);
      if (!result || result === expiredToken) throw new Error('Did not return a new token');
    }
  },
  {
    id: 'test-2',
    description: 'Should return a valid (non-expired) token after refresh',
    run: async (code) => {
      const { refreshToken } = requireFresh(code);
      const expiredToken = makeToken({ sub: 'user-123', exp: Math.floor(Date.now() / 1000) - 60 });
      const result = await refreshToken(expiredToken);
      const payload = JSON.parse(Buffer.from(result.split('.')[1], 'base64').toString());
      if (payload.exp < Date.now() / 1000) throw new Error('Returned token is still expired');
    }
  },
  {
    id: 'test-3',
    description: 'Should not loop on a malformed token (return a new valid token or throw, but do it within 2s)',
    timeout: 2500,
    run: async (code) => {
      const { refreshToken } = requireFresh(code);
      const malformedToken = 'not.a.valid.token';
      const start = Date.now();
      // Either return a valid new token OR throw — but do NOT loop
      const result = await refreshToken(malformedToken).catch(e => ({ error: e.message }));
      const elapsed = Date.now() - start;
      if (elapsed > 2000) throw new Error(`Took ${elapsed}ms — likely infinite loop on malformed input`);
      // If they returned something, it should be a valid (non-malformed) token
      if (result && !result.error) {
        if (typeof result !== 'string' || !result.includes('.')) {
          throw new Error('Returned value should be a token string or an error');
        }
      }
    }
  },
  {
    id: 'test-4',
    description: 'Should return the same valid token if it is NOT expired',
    run: async (code) => {
      const { refreshToken } = requireFresh(code);
      const validToken = makeToken({ sub: 'user-123', exp: Math.floor(Date.now() / 1000) + 3600 });
      const result = await refreshToken(validToken);
      if (result !== validToken) throw new Error('Should return same token if not expired');
    }
  },
  {
    id: 'test-5',
    description: 'Should complete within 2 seconds (regression test for loops)',
    timeout: 2500,
    run: async (code) => {
      const { refreshToken } = requireFresh(code);
      const expiredToken = makeToken({ sub: 'user-123', exp: Math.floor(Date.now() / 1000) - 60 });
      await refreshToken(expiredToken);
    }
  }
];

// Helper: Clear require cache and load user code
function requireFresh(code) {
  const Module = require('module');
  const m = new Module('user-code');
  m._compile(code, 'user-code.js');
  return m.exports;
}

// Helper: Make a JWT-like token
function makeToken(payload) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${header}.${body}.signature`;
}

module.exports = {
  spec: `Fix the JWT refresh function so it does not infinite-loop on expired tokens.

The function should:
  - If the current token is valid, return it as-is
  - If the token is expired, refresh it ONCE and return the new token
  - If the refresh fails, throw an error (do not retry, do not loop)

Constraints:
  - Do not change the function signature
  - Do not add any external dependencies
  - The function should return a new valid token
  - If refresh fails after one attempt, throw an error (do not loop)
`,
  brokenCode,
  hiddenTests,
  id: 'job-1-jwt-refresh',
  title: 'Fix JWT refresh loop'
};
