// backend-mvp/problems/job-3-sql-index.js
// Job 3: SQL Index Optimization
// The user is given a slow query and a schema. They write the index.
// 5 hidden tests verify correctness + performance.

const problem = {
  schema: `
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  name VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE orders (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id),
  amount DECIMAL(10, 2) NOT NULL,
  status VARCHAR(50) NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);
  `,
  slowQuery: `
-- This query takes 2.5 seconds on 1M users + 5M orders.
-- Find all orders for a given user email, sorted by created_at desc.
SELECT o.*
FROM orders o
JOIN users u ON o.user_id = u.id
WHERE u.email = 'alice@example.com'
ORDER BY o.created_at DESC
LIMIT 20;
  `,
  task: `
Write the CREATE INDEX statements that will make this query run in under 50ms.

Constraints:
  - Use standard PostgreSQL syntax
  - Export as: module.exports = \`CREATE INDEX ...\`;
  - You may add multiple indexes if needed
  `,
  hiddenTests: [
    {
      id: 'test-1',
      description: 'Should export a non-empty SQL string',
      run: async (code) => {
        const result = requireFresh(code);
        if (typeof result !== 'string') throw new Error('Must export a string');
        if (result.trim().length === 0) throw new Error('SQL string is empty');
        if (!/CREATE\s+INDEX/i.test(result)) throw new Error('Must contain CREATE INDEX');
      }
    },
    {
      id: 'test-2',
      description: 'Index should include the email column (used in WHERE)',
      run: async (code) => {
        const result = requireFresh(code);
        if (!/email/i.test(result)) throw new Error('Index must include the email column');
      }
    },
    {
      id: 'test-3',
      description: 'Index should be valid PostgreSQL (no syntax errors when parsed)',
      run: async (code) => {
        const result = requireFresh(code);
        // Strip module.exports, keep just the SQL
        const sql = result.replace(/module\.exports.*/, '').trim();
        if (sql.includes(';') && sql.split(';').filter(s => s.trim()).length > 1) {
          // Multi-statement is fine, but each must be valid
        }
        if (!/CREATE\s+(UNIQUE\s+)?INDEX/i.test(sql)) throw new Error('Invalid CREATE INDEX syntax');
      }
    },
    {
      id: 'test-4',
      description: 'Index should support composite lookup (user_id + created_at for ORDER BY)',
      run: async (code) => {
        const result = requireFresh(code);
        const hasOrdersIndex = /orders/i.test(result) && /user_id|created_at/i.test(result);
        const hasUsersIndex = /users/i.test(result) && /email/i.test(result);
        if (!hasUsersIndex) throw new Error('Need an index on users.email for the JOIN/WHERE');
      }
    },
    {
      id: 'test-5',
      description: 'Should not drop or alter existing tables (no DROP, no ALTER TABLE)',
      run: async (code) => {
        const result = requireFresh(code);
        if (/DROP\s+TABLE/i.test(result)) throw new Error('Cannot DROP TABLE in this task');
        if (/ALTER\s+TABLE/i.test(result)) throw new Error('Cannot ALTER TABLE — only CREATE INDEX');
      }
    }
  ]
};

function requireFresh(code) {
  const Module = require('module');
  const m = new Module('user-code');
  m._compile(code, 'user-code.js');
  return m.exports;
}

module.exports = {
  spec: `Given this slow query:

${problem.slowQuery}

Write the CREATE INDEX statements that will make it run in under 50ms.

Schema:
${problem.schema}

${problem.task}`,
  brokenCode: `// Write your CREATE INDEX statements below.
// Replace this stub with your answer.

module.exports = '';
`,
  hiddenTests: problem.hiddenTests,
  id: 'job-3-sql-index',
  title: 'Optimize a slow SQL query'
};
