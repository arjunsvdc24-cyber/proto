// Fixed solution for Job 6: SearchBar
// The fix: use a useRef timer + setTimeout to debounce, and skip onSearch for empty input.

const { useState, useEffect, useRef } = React;

function SearchBar({ onSearch }) {
  const [input, setInput] = useState('');
  const timerRef = useRef(null);

  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (input === '') return; // do not call onSearch for empty input
    timerRef.current = setTimeout(() => {
      onSearch(input);
    }, 300);

    return () => clearTimeout(timerRef.current);
  }, [input, onSearch]);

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
