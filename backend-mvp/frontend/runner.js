// frontend/runner.js
// Runs user-submitted React JSX against hidden tests in a JSDOM sandbox.
// Loaded as a Worker thread by run-job.js.

const { parentPort, workerData } = require('worker_threads');
const { JSDOM } = require('jsdom');
const babel = require('@babel/core');
const Module = require('module');
const path = require('path');

async function runTests() {
  const { code, problemPath, fetchMock } = workerData;
  const { hiddenTests } = require(problemPath);

  // Set up JSDOM
  const dom = new JSDOM('<!DOCTYPE html><html><body><div id="root"></div></body></html>', {
    url: 'http://localhost/',
    pretendToBeVisual: true,
  });

  // Set up globals for React
  global.window = dom.window;
  global.document = dom.window.document;
  global.HTMLElement = dom.window.HTMLElement;
  global.Element = dom.window.Element;
  global.navigator = dom.window.navigator;
  global.getComputedStyle = dom.window.getComputedStyle;

  // Mock fetch if needed
  if (fetchMock) {
    global.fetch = async (url) => {
      window.__fetchCount = (window.__fetchCount || 0) + 1;
      if (fetchMock === 'users') {
        return {
          ok: true,
          json: async () => [
            { id: 1, name: 'Leanne Graham', email: 'Sincere@april.biz' },
            { id: 2, name: 'Ervin Howell', email: 'Shanna@melissa.tv' },
          ],
        };
      }
      return { ok: false, json: async () => ({}) };
    };
  }

  // Transpile user code with Babel (handles JSX)
  let transformed;
  try {
    const result = babel.transformSync(code, {
      presets: [
        ['@babel/preset-react', { runtime: 'classic' }]
      ],
      filename: 'user-code.jsx',
    });
    transformed = result.code;
  } catch (e) {
    const total = hiddenTests.length;
    parentPort.postMessage({
      success: true,
      score: { passed: 0, total },
      results: hiddenTests.map(t => ({
        id: t.id,
        description: t.description,
        passed: false,
        error: 'Syntax error: ' + e.message,
        timeMs: 0,
      })),
    });
    return;
  }

  // Load React
  const React = require('react');
  const ReactDOMClient = require('react-dom/client');
  const TestUtils = require('react-dom/test-utils');

  // Make React available globally (broken code uses `const { useState } = React`)
  global.React = React;
  global.ReactDOM = { render: () => {} }; // noop for ReactDOM.render
  global.ReactDOMClient = ReactDOMClient;
  global.useState = React.useState;
  global.useEffect = React.useEffect;
  global.useRef = React.useRef;
  global.useCallback = React.useCallback;
  global.useMemo = React.useMemo;

  // Compile user code in a fresh Module
  const m = new Module('user-code');
  try {
    m._compile(transformed, 'user-code.jsx');
  } catch (e) {
    // Compile error: return 0/5
    const total = hiddenTests.length;
    parentPort.postMessage({
      success: true,
      score: { passed: 0, total },
      results: hiddenTests.map(t => ({
        id: t.id,
        description: t.description,
        passed: false,
        error: 'Compile error: ' + e.message,
        timeMs: 0,
      })),
    });
    return;
  }

  const Component = m.exports.default || m.exports;

  if (typeof Component !== 'function') {
    const total = hiddenTests.length;
    parentPort.postMessage({
      success: true,
      score: { passed: 0, total },
      results: hiddenTests.map(t => ({
        id: t.id,
        description: t.description,
        passed: false,
        error: 'module.exports must be a React component (function). Your code must export a component.',
        timeMs: 0,
      })),
    });
    return;
  }

  // Build the test harness
  function makeHarness() {
    // Fresh DOM for each test
    const testDom = new JSDOM('<!DOCTYPE html><html><body><div id="root"></div></body></html>', {
      url: 'http://localhost/',
    });
    global.document = testDom.window.document;
    global.window = testDom.window;
    global.HTMLElement = testDom.window.HTMLElement;
    global.Element = testDom.window.Element;
    if (global.fetch) global.fetch = global.fetch; // preserve fetch mock
    const container = testDom.window.document.getElementById('root');

    function render(props = {}) {
      // Inject spy props for known components so tests can verify behavior.
      // The user's component code uses `props.onSearch(input)` which calls our spy.
      const wrappedProps = { ...props };
      if (Component.name === 'SearchBar') {
        wrappedProps.onSearch = (q) => {
          window.__lastSearchCalls = window.__lastSearchCalls || [];
          window.__lastSearchCalls.push(q);
        };
      }
      if (Component.name === 'SignupForm') {
        wrappedProps.onSubmit = (e) => {
          window.__lastSubmitCalls = window.__lastSubmitCalls || [];
          window.__lastSubmitCalls.push(e);
        };
      }
      const root = ReactDOMClient.createRoot(container);
      TestUtils.act(() => {
        root.render(React.createElement(Component, wrappedProps));
      });
    }

    function setInput(selector, value) {
      const input = typeof selector === 'string' ? document.querySelector(selector) : selector;
      if (!input) throw new Error(`No input found: ${selector}`);
      const nativeSetter = Object.getOwnPropertyDescriptor(testDom.window.HTMLInputElement.prototype, 'value').set;
      nativeSetter.call(input, value);
      TestUtils.act(() => {
        input.dispatchEvent(new testDom.window.Event('input', { bubbles: true }));
      });
    }

    function type(selector, value, delayMs = 10) {
      const input = typeof selector === 'string' ? document.querySelector(selector) : selector;
      if (!input) throw new Error(`No input found: ${selector}`);
      const nativeSetter = Object.getOwnPropertyDescriptor(testDom.window.HTMLInputElement.prototype, 'value').set;
      TestUtils.act(() => {
        nativeSetter.call(input, value);
        input.dispatchEvent(new testDom.window.Event('input', { bubbles: true }));
        input.dispatchEvent(new testDom.window.Event('change', { bubbles: true }));
      });
    }

    function click(target) {
      const el = typeof target === 'string' ? document.querySelector(target) : target;
      if (!el) throw new Error(`No click target: ${target}`);
      TestUtils.act(() => {
        el.dispatchEvent(new testDom.window.MouseEvent('click', { bubbles: true, cancelable: true }));
      });
    }

    function wait(ms = 50) {
      return new Promise(resolve => setTimeout(resolve, ms));
    }

    function getSearchCalls() {
      return window.__lastSearchCalls || [];
    }

    function getSubmitCalls() {
      return window.__lastSubmitCalls || [];
    }

    function getFetchCount() {
      return window.__fetchCount || 0;
    }

    return { render, setInput, type, click, wait, getSearchCalls, getSubmitCalls, getFetchCount };
  }

  // Run each test
  const results = [];
  for (const test of hiddenTests) {
    const testResult = {
      id: test.id,
      description: test.description,
      passed: false,
      error: null,
      timeMs: 0,
    };

    const start = Date.now();
    try {
      // Reset fetch count per test
      window.__fetchCount = 0;
      window.__lastSearchCalls = [];
      window.__lastSubmitCalls = [];

      const harness = makeHarness();
      const timeoutMs = 5000;
      await Promise.race([
        test.run(harness),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error(`Test exceeded ${timeoutMs}ms`)), timeoutMs)
        )
      ]);
      testResult.passed = true;
    } catch (e) {
      testResult.error = e.message || String(e);
    }
    testResult.timeMs = Date.now() - start;
    results.push(testResult);
  }

  const passed = results.filter(r => r.passed).length;
  const total = results.length;

  parentPort.postMessage({
    success: true,
    score: { passed, total },
    results,
  });
}

runTests().catch((e) => {
  parentPort.postMessage({
    success: false,
    error: e.message || String(e),
  });
});
