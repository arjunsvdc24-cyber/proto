// Fixed solution for Job 2: Rate limiter
function createRateLimiter({ maxRequests, windowMs }) {
  const store = new Map(); // ip -> [{ timestamp }]

  return {
    check(ip) {
      const now = Date.now();
      const windowStart = now - windowMs;

      // Get or initialize the request log for this IP
      let requests = store.get(ip) || [];

      // Remove requests outside the current window
      requests = requests.filter(ts => ts > windowStart);

      if (requests.length >= maxRequests) {
        // Over limit
        const oldest = requests[0];
        const resetAt = oldest + windowMs;
        store.set(ip, requests);
        return { allowed: false, remaining: 0, resetAt };
      }

      // Allow
      requests.push(now);
      store.set(ip, requests);
      return {
        allowed: true,
        remaining: maxRequests - requests.length,
        resetAt: requests[0] + windowMs,
      };
    },
  };
}

module.exports = { createRateLimiter };
