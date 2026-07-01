// Fixed solution for Job 3: SQL index
module.exports = `
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_orders_user_created ON orders(user_id, created_at DESC);
`;
