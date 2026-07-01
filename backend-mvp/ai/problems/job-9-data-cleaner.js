// ai/problems/job-9-data-cleaner.js
// Job 9: Clean a list of user dicts
// - Strip whitespace from name and email
// - Drop users with no name or no email
// - Lowercase the email
// - Return a new list (don't mutate the input)

const spec = `Build a function clean_users(users) that cleans a list of user dicts.

Input: a list of dicts, each with 'name' (str or None) and 'email' (str or None) fields.

Output: a NEW list of cleaned dicts. Do not mutate the input.

Cleaning rules:
  1. Strip leading/trailing whitespace from the 'name' field
  2. Strip leading/trailing whitespace from the 'email' field
  3. Lowercase the 'email' field
  4. Drop users whose 'name' is None, empty, or whitespace-only
  5. Drop users whose 'email' is None, empty, or whitespace-only

Function name: clean_users
Example:
  Input:  [{'name': '  Alice  ', 'email': '  ALICE@X.COM  '}]
  Output: [{'name': 'Alice', 'email': 'alice@x.com'}]
`;

const brokenCode = `# Bug 1: forgets to strip whitespace
# Bug 2: doesn't drop users with empty email
# Bug 3: doesn't lowercase the email
def clean_users(users):
    result = []
    for user in users:
        if user.get('name') and user.get('email'):
            result.append({
                'name': user['name'],       # BUG: no strip
                'email': user['email']      # BUG: no lowercase
            })
    return result
`;

const hiddenTests = [
  {
    id: 'test-1',
    description: 'Strips leading/trailing whitespace from name',
    run: ({ callUserFn, expectEqual }) => {
      const result = callUserFn('clean_users', [[
        { name: '  Alice  ', email: 'alice@x.com' }
      ]]);
      expectEqual(result[0].name, 'Alice', 'name not stripped');
    }
  },
  {
    id: 'test-2',
    description: 'Lowercases the email field',
    run: ({ callUserFn, expectEqual }) => {
      const result = callUserFn('clean_users', [[
        { name: 'Alice', email: 'ALICE@X.COM' }
      ]]);
      expectEqual(result[0].email, 'alice@x.com', 'email not lowercased');
    }
  },
  {
    id: 'test-3',
    description: 'Drops users with empty/whitespace-only name',
    run: ({ callUserFn, expectEqual }) => {
      const result = callUserFn('clean_users', [[
        { name: '', email: 'a@x.com' },
        { name: '   ', email: 'b@x.com' },
        { name: null, email: 'c@x.com' },
        { name: 'Alice', email: 'd@x.com' },
      ]]);
      expectEqual(result.length, 1, 'should keep only Alice');
      expectEqual(result[0].name, 'Alice', 'wrong user kept');
    }
  },
  {
    id: 'test-4',
    description: 'Drops users with empty/whitespace-only email',
    run: ({ callUserFn, expectEqual }) => {
      const result = callUserFn('clean_users', [[
        { name: 'Alice', email: '' },
        { name: 'Bob', email: '   ' },
        { name: 'Carol', email: 'carol@x.com' },
      ]]);
      expectEqual(result.length, 1, 'should keep only Carol');
      expectEqual(result[0].name, 'Carol', 'wrong user kept');
    }
  },
  {
    id: 'test-5',
    description: 'Returns a new list (does not mutate the input)',
    run: ({ callUserFn, expectEqual }) => {
      const input = [{ name: '  Alice  ', email: '  ALICE@X.COM  ' }];
      const result = callUserFn('clean_users', [input]);
      // input should be unchanged
      expectEqual(input[0].name, '  Alice  ', 'input was mutated');
      // result should be a different list
      if (result === input) throw new Error('returned the same list object');
      // result should have cleaned data
      expectEqual(result[0].name, 'Alice', 'name not cleaned in result');
      expectEqual(result[0].email, 'alice@x.com', 'email not cleaned in result');
    }
  }
];

module.exports = {
  spec,
  brokenCode,
  hiddenTests,
  functionName: 'clean_users',
  id: 'job-9-data-cleaner',
  title: 'Fix data cleaner — whitespace, casing, nulls'
};
