// Fixed solution for Job 8: UserList
// The fix: use a stable fetch function via useCallback, or properly structure the effect.

const { useState, useEffect, useCallback } = React;

function UserList() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('https://jsonplaceholder.typicode.com/users');
      if (!res.ok) throw new Error('Failed to fetch');
      const data = await res.json();
      setUsers(data);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  if (loading) return <div className="loading">Loading...</div>;
  if (error) return <div className="error">Error: {error}</div>;

  return (
    <div>
      <button className="refresh-btn" onClick={fetchUsers}>Refresh</button>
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
