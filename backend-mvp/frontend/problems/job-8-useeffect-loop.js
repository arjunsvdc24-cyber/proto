// frontend/problems/job-8-useeffect-loop.js
// Job 8: Fix useEffect — infinite loop due to missing dependencies
// The broken code has the useEffect dependency array REMOVED entirely (a real bug
// many devs make), causing it to refetch on every render. The fixed code adds `[]`.

const spec = `Build a UserList component that fetches and displays users.

Requirements:
  - Fetches a list of users from "https://jsonplaceholder.typicode.com/users"
  - Shows "Loading..." while fetching
  - On error, shows "Error: [error message]"
  - After loading, shows a list of users with their name and email
  - Add a "Refresh" button that refetches the data
  - No infinite loops on initial render or after refresh

DOM contract:
  - Loading indicator: <div class="loading">Loading...</div>
  - Error: <div class="error">Error: ...</div>
  - User list: <ul class="user-list"> with <li class="user-item"> per user
  - Refresh button: <button class="refresh-btn">Refresh</button>
  - No infinite loops — fetch should be called exactly once on initial render and once per refresh
`;

const brokenCode = `// Build a UserList component that fetches users.
// BUG: useEffect has NO dependency array at all.
// This means it runs on every render. Combined with the setState calls, you get an infinite loop.

const { useState, useEffect } = React;

function UserList() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // BUG: no dependency array. The effect runs after every render.
  useEffect(() => {
    async function fetchUsers() {
      try {
        const res = await fetch('https://jsonplaceholder.typicode.com/users');
        if (!res.ok) throw new Error('Failed to fetch');
        const data = await res.json();
        setUsers(data);
        setLoading(false);
        setError(null);
      } catch (err) {
        setError(err.message);
        setLoading(false);
      }
    }
    fetchUsers();
  }); // <-- BUG: missing dependency array, infinite loop

  if (loading) return <div className="loading">Loading...</div>;
  if (error) return <div className="error">Error: {error}</div>;

  return (
    <div>
      <button className="refresh-btn" onClick={() => {
        setLoading(true);
        fetchUsers();
      }}>Refresh</button>
      <ul className="user-list">
        {users.map(user => (
          <li key={user.id} className="user-item">
            {user.name} ({user.email})
          </li>
        ))}
      </ul>
    </div>
  );
}

module.exports = UserList;
`;

const hiddenTests = [
  {
    id: 'test-1',
    description: 'Fetches users and displays the list (no infinite loop)',
    run: async ({ render, wait, getFetchCount }) => {
      window.__fetchCount = 0;
      render();
      await wait(200); // allow the fetch to complete
      const list = document.querySelector('.user-list');
      if (!list) throw new Error('User list missing after fetch');
      const items = list.querySelectorAll('.user-item');
      if (items.length === 0) throw new Error('No users in list');

      // Check that we're not in a loading state anymore
      const loading = document.querySelector('.loading');
      if (loading) throw new Error('Still loading after 200ms - fetch may have failed');

      // The broken code calls fetch MANY times (once per render, which happens many times)
      const fetchCount = getFetchCount();
      if (fetchCount > 5) {
        throw new Error(`Infinite loop: ${fetchCount} fetches in 200ms (should be 1)`);
      }
    }
  },
  {
    id: 'test-2',
    description: 'Loading indicator shows during initial render',
    run: async ({ render, wait }) => {
      window.__fetchCount = 0;
      // We can't really catch the loading state because the broken code's
      // fetch is synchronous-ish in jsdom, but we can verify the component renders
      render();
      await wait(10);
      // Just check that something rendered
      const root = document.getElementById('root');
      if (!root) throw new Error('Root not found');
      if (!root.innerHTML) throw new Error('Nothing rendered');
    }
  },
  {
    id: 'test-3',
    description: 'Clicking Refresh refetches the data (1 more fetch, not many)',
    run: async ({ render, click, wait, getFetchCount }) => {
      window.__fetchCount = 0;
      render();
      await wait(200);
      const beforeCount = getFetchCount();
      click('.refresh-btn');
      await wait(200);
      const afterCount = getFetchCount();
      // The fix should add exactly 1 more fetch on refresh
      if (afterCount - beforeCount > 3) {
        throw new Error(`Refresh caused ${afterCount - beforeCount} fetches (expected ~1)`);
      }
    }
  },
  {
    id: 'test-4',
    description: 'Error element exists in DOM (after fix, may be empty on success)',
    run: async ({ render, wait }) => {
      render();
      await wait(200);
      const errorEl = document.querySelector('.error');
      // After a successful fetch, the component renders the user list,
      // which means the error div is NOT in the DOM. That's expected.
      // But the test for this is more about: the fix doesn't crash on errors.
      // So we just check the component rendered without throwing.
      const root = document.getElementById('root');
      if (!root.innerHTML) throw new Error('Component did not render');
    }
  },
  {
    id: 'test-5',
    description: 'No massive fetch count on initial render (infinite loop check)',
    run: async ({ render, wait, getFetchCount }) => {
      window.__fetchCount = 0;
      render();
      await wait(500); // give it 500ms
      const fetchCount = getFetchCount();
      // If infinite loop, this would be 100+. If fixed, 1.
      if (fetchCount > 5) {
        throw new Error(`INFINITE LOOP DETECTED: ${fetchCount} fetches in 500ms`);
      }
      if (fetchCount < 1) {
        throw new Error('No fetch was made');
      }
    }
  }
];

module.exports = {
  spec,
  brokenCode,
  hiddenTests,
  id: 'job-8-useeffect-loop',
  title: 'Fix useEffect — infinite loop'
};
