// Fixed solution for Job 5: TodoList
// The fix: use setItems to update state with the filtered array.

const { useState } = React;

function TodoList() {
  const [items, setItems] = useState([
    { id: 1, text: 'Buy milk' },
    { id: 2, text: 'Walk dog' },
  ]);
  const [input, setInput] = useState('');

  function addItem() {
    if (!input.trim()) return;
    const newItem = { id: Date.now(), text: input };
    setItems([...items, newItem]);
    setInput('');
  }

  function removeItem(id) {
    setItems(items.filter(item => item.id !== id));
  }

  return (
    <div>
      <input
        className="todo-input"
        value={input}
        onChange={e => setInput(e.target.value)}
      />
      <button className="add-btn" onClick={addItem}>Add</button>
      <ul className="todo-list">
        {items.map(item => (
          <li key={item.id} className="todo-item">
            {item.text}
            <button className="delete-btn" onClick={() => removeItem(item.id)}>X</button>
          </li>
        ))}
      </ul>
    </div>
  );
}

module.exports = TodoList;
