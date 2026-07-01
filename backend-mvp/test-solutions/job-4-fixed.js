// Fixed solution for Job 4: Idempotency
const inflight = new Map();

module.exports = async function handleRefund(req) {
  const { idempotencyKey, amount, userId } = req.body || {};

  if (!idempotencyKey || typeof idempotencyKey !== 'string' || idempotencyKey.trim() === '') {
    return { status: 400, body: { error: 'idempotencyKey is required' } };
  }

  // If we already have a result for this key, return it
  if (global.refundStore.has(idempotencyKey)) {
    return global.refundStore.get(idempotencyKey);
  }

  // If a request is already in flight for this key, wait for it
  if (inflight.has(idempotencyKey)) {
    return inflight.get(idempotencyKey);
  }

  // Process the refund
  const promise = (async () => {
    const refundId = `refund-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const result = { status: 200, body: { refundId, status: 'completed', amount, userId } };
    global.refundStore.set(idempotencyKey, result);
    return result;
  })();

  inflight.set(idempotencyKey, promise);
  const result = await promise;
  inflight.delete(idempotencyKey);
  return result;
};
