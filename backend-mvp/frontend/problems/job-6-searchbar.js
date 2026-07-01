// frontend/problems/job-6-searchbar.js
// Job 6: Fix SearchBar — debounce broken
// User is given broken code that fires onSearch on every keystroke. They must debounce.

const spec = `Build a SearchBar component with debouncing.

Requirements:
  - Input field where the user types
  - Calls onSearch(query) when the user stops typing for 300ms
  - If the user types fast, only ONE onSearch call after they stop (not one per keystroke)
  - If the input is empty, do NOT call onSearch
  - Has a clear button (class="clear-btn") that empties the input and triggers a search with ''

Props:
  - onSearch(query: string) — your callback

State: useState for inputValue, useRef for the timer

DOM contract:
  - input has class="search-input"
  - clear button has class="clear-btn"
  - onSearch is exposed via window.__lastSearchCalls (test hook) — append to that array

Hint: use setTimeout / clearTimeout with a useRef to track the timer ID.
`;

const brokenCode = `// Build a SearchBar component with debouncing.
// BUG: onSearch fires on every keystroke. There is no debounce.

const { useState, useEffect } = React;

function SearchBar({ onSearch }) {
  const [input, setInput] = useState('');

  // BUG: this fires on every input change, not debounced
  useEffect(() => {
    onSearch(input);
  }, [input]);

  return (
    <div>
      <input
        className="search-input"
        value={input}
        onChange={e => setInput(e.target.value)}
      />
      <button
        className="clear-btn"
        onClick={() => setInput('')}
      >Clear</button>
    </div>
  );
}

module.exports = SearchBar;
`;

const hiddenTests = [
  {
    id: 'test-1',
    description: 'Typing fast (5 chars in 50ms) results in only 1 onSearch call after debounce',
    run: async ({ render, type, wait, getSearchCalls }) => {
      render();
      window.__lastSearchCalls = [];
      const fakeOnSearch = (q) => window.__lastSearchCalls.push(q);
      // Re-render with the fake onSearch
      // Actually the test will just inspect window.__lastSearchCalls after typing
      type('.search-input', 'hello', 10); // 10ms per keystroke = 50ms total
      await wait(50);
      await wait(300); // wait for debounce
      // We expect the calls to be <= 1 (debounced) — but the broken code fires 5 times
      const calls = getSearchCalls();
      if (calls.length > 1) throw new Error(`Expected <= 1 call (debounced), got ${calls.length}: ${JSON.stringify(calls)}`);
    }
  },
  {
    id: 'test-2',
    description: 'Empty input does not call onSearch',
    run: async ({ render, setInput, wait, getSearchCalls }) => {
      render();
      window.__lastSearchCalls = [];
      // Render with a wrapper that captures onSearch
      setInput('.search-input', 'a');
      await wait(350);
      setInput('.search-input', '');
      await wait(350);
      const calls = getSearchCalls();
      // The fix must skip onSearch when input is empty
      const hasEmptyCall = calls.some(c => c === '');
      if (hasEmptyCall) throw new Error('Should not call onSearch for empty input');
    }
  },
  {
    id: 'test-3',
    description: 'Clear button empties the input',
    run: async ({ render, setInput, click, wait }) => {
      render();
      setInput('.search-input', 'something');
      await wait(10);
      click('.clear-btn');
      await wait(20);
      const input = document.querySelector('.search-input');
      if (input.value !== '') throw new Error(`Input should be empty after clear, got "${input.value}"`);
    }
  },
  {
    id: 'test-4',
    description: 'The final search value is the full string (not partial)',
    run: async ({ render, type, wait, getSearchCalls }) => {
      render();
      window.__lastSearchCalls = [];
      type('.search-input', 'react', 10);
      await wait(400);
      const calls = getSearchCalls();
      if (calls.length === 0) throw new Error('Expected at least 1 call after debounce');
      if (calls[calls.length - 1] !== 'react') {
        throw new Error(`Final call should be 'react', got '${calls[calls.length - 1]}'`);
      }
    }
  },
  {
    id: 'test-5',
    description: 'Multiple bursts of typing trigger multiple searches (debounce resets per burst)',
    run: async ({ render, type, wait, getSearchCalls }) => {
      render();
      window.__lastSearchCalls = [];
      type('.search-input', 'a', 10);
      await wait(400); // debounce fires
      type('.search-input', 'b', 10); // append
      await wait(400); // debounce fires again
      const calls = getSearchCalls();
      if (calls.length !== 2) throw new Error(`Expected 2 calls (one per burst), got ${calls.length}: ${JSON.stringify(calls)}`);
    }
  }
];

module.exports = {
  spec,
  brokenCode,
  hiddenTests,
  id: 'job-6-searchbar',
  title: 'Fix SearchBar — debounce broken'
};
