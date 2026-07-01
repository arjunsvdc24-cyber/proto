// frontend/problems/job-5-todolist.js
// Job 5: Fix TodoList — items not removing when X is clicked
// User is given broken code. 5 hidden tests check real DOM behavior.

const spec = `Build a TodoList component.

Requirements:
  - Renders an input field, an "Add" button, and a list of todo items
  - Each todo item has an X button to remove it
  - State: array of {id, text} objects
  - Each item gets a stable key
  - Removing an item updates the DOM (the item disappears)
  - The "Add" button adds a new item with the current input value
  - The input clears after adding

Props: none (self-contained)
State: useState for items and inputValue

DOM contract (tests check these):
  - input has class="todo-input"
  - add button has class="add-btn"
  - each todo item is a <li class="todo-item"> with text and a <button class="delete-btn">
  - the list wrapper is <ul class="todo-list">
`;

const brokenCode = `// Build a TodoList component.
// BUG: removeItem is mutating state directly. The UI does not update because React does not detect the change.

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
    items.push(newItem); // BUG: direct mutation
    setInput('');
  }

  function removeItem(id) {
    // BUG: filter returns a new array but we are not calling setItems
    const filtered = items.filter(item => item.id !== id);
    // Missing: setItems(filtered);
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
`;

const hiddenTests = [
  {
    id: 'test-1',
    description: 'Renders the initial items',
    run: async ({ render }) => {
      render();
      const items = document.querySelectorAll('.todo-item');
      if (items.length !== 2) throw new Error(`Expected 2 items, got ${items.length}`);
    }
  },
  {
    id: 'test-2',
    description: 'Click X removes the item from the DOM',
    run: async ({ render, click, wait }) => {
      render();
      const deleteButtons = document.querySelectorAll('.delete-btn');
      if (deleteButtons.length < 2) throw new Error('Delete buttons missing');
      click(deleteButtons[0]);
      await wait(50);
      const items = document.querySelectorAll('.todo-item');
      if (items.length !== 1) throw new Error(`Expected 1 item after delete, got ${items.length}`);
    }
  },
  {
    id: 'test-3',
    description: 'Adding an item via the input + Add button works',
    run: async ({ render, setInput, click, wait }) => {
      render();
      setInput('.todo-input', 'New task');
      click('.add-btn');
      await wait(50);
      const items = document.querySelectorAll('.todo-item');
      if (items.length !== 3) throw new Error(`Expected 3 items after add, got ${items.length}`);
      const texts = Array.from(items).map(el => el.textContent.replace('X', '').trim());
      if (!texts.includes('New task')) throw new Error('New task not in list');
    }
  },
  {
    id: 'test-4',
    description: 'Input clears after adding',
    run: async ({ render, setInput, click, wait }) => {
      render();
      setInput('.todo-input', 'Another task');
      click('.add-btn');
      await wait(50);
      const input = document.querySelector('.todo-input');
      if (input.value !== '') throw new Error(`Input should be empty after add, got "${input.value}"`);
    }
  },
  {
    id: 'test-5',
    description: 'Removing the last item leaves an empty list (not crash)',
    run: async ({ render, click, wait }) => {
      render();
      // Click all delete buttons
      const buttons = Array.from(document.querySelectorAll('.delete-btn'));
      for (const btn of buttons) {
        click(btn);
        await wait(20);
      }
      const items = document.querySelectorAll('.todo-item');
      if (items.length !== 0) throw new Error(`Expected 0 items, got ${items.length}`);
      // The add input and button should still be there
      if (!document.querySelector('.todo-input')) throw new Error('Input missing after removing all');
      if (!document.querySelector('.add-btn')) throw new Error('Add button missing after removing all');
    }
  }
];

module.exports = {
  spec,
  brokenCode,
  hiddenTests,
  id: 'job-5-todolist',
  title: 'Fix TodoList — items not removing'
};
