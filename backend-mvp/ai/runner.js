// ai/runner.js
// Runs user-submitted Python code against hidden tests in a Pyodide sandbox.
// Loaded as a Worker thread by run-job.js.

const { parentPort, workerData } = require('worker_threads');
const path = require('path');

// Pyodide in Node.js workers has trouble writing to stdout/stderr (fd 1/2 may not
// exist in the worker context). Replace process.stdout/stderr with no-ops to prevent
// wasm crashes after tests complete.
const origStdoutWrite = process.stdout.write.bind(process.stdout);
const origStderrWrite = process.stderr.write.bind(process.stderr);
process.stdout.write = () => true;
process.stderr.write = () => true;

let pyodidePromise = null;

// Lazy-load Pyodide (cached across runs in the same worker)
function getPyodide() {
  if (!pyodidePromise) {
    const { loadPyodide } = require('pyodide');
    pyodidePromise = loadPyodide().then(async (py) => {
      // Pre-load numpy (used by job-10, job-12)
      await py.loadPackage(['numpy']);
      return py;
    });
  }
  return pyodidePromise;
}

async function runTests() {
  const { code, problemPath } = workerData;
  const { hiddenTests, functionName } = require(problemPath);

  let py;
  try {
    py = await getPyodide();
  } catch (e) {
    parentPort.postMessage({
      success: false,
      error: 'Failed to load Pyodide: ' + e.message,
    });
    return;
  }

  // Run user code to define the function
  try {
    py.runPython(code);
  } catch (e) {
    // Syntax/import/runtime error in user code
    const total = hiddenTests.length;
    parentPort.postMessage({
      success: true,
      score: { passed: 0, total },
      results: hiddenTests.map(t => ({
        id: t.id,
        description: t.description,
        passed: false,
        error: 'Python error: ' + (e.message || String(e)),
        timeMs: 0,
      })),
    });
    return;
  }

  // Verify the function exists
  let fn;
  try {
    fn = py.globals.get(functionName);
  } catch (e) {
    parentPort.postMessage({
      success: false,
      error: `Function '${functionName}' not defined`,
    });
    return;
  }
  if (typeof fn !== 'function') {
    parentPort.postMessage({
      success: false,
      error: `'${functionName}' is not a function (got ${typeof fn})`,
    });
    return;
  }

  // Build the test harness
  function callUserFn(name, args) {
    // Marshal args: arrays/dicts/primitives → Python
    // Use globals.set to avoid PyProxy cleanup issues
    const pyArgs = args.map((a, i) => {
      const key = `__arg_${i}__`;
      py.globals.set(key, py.toPy(a));
      return py.globals.get(key);
    });
    const fn = py.globals.get(name);
    const result = fn(...pyArgs);
    if (result === null || result === undefined) {
      return null;
    }

    // For numpy arrays, use Python's .tolist() to get a clean JS-native structure.
    // Otherwise toJs({dict_converter, create_proxies:false}).
    let js;
    if (result && result.type && typeof result.type === 'string' && result.type.startsWith('numpy.')) {
      // Use Python-side tolist() then toJs() for clean conversion
      py.globals.set('__result__', result);
      const pyList = py.runPython('__result__.tolist()');
      js = pyList.toJs ? pyList.toJs({ dict_converter: Object.fromEntries, create_proxies: false }) : pyList;
      if (pyList.destroy) pyList.destroy();
    } else if (result && typeof result.toJs === 'function') {
      js = result.toJs({ dict_converter: Object.fromEntries, create_proxies: false });
    } else {
      js = result;
    }

    // Destroy pyProxy to release memory
    if (result.destroy) result.destroy();
    return js;
  }

  function expectEqual(actual, expected, message) {
    const a = JSON.stringify(actual);
    const e = JSON.stringify(expected);
    if (a !== e) {
      throw new Error(`${message}: expected ${e}, got ${a}`);
    }
  }

  function expectClose(actual, expected, tol, message) {
    if (Math.abs(actual - expected) > tol) {
      throw new Error(`${message}: expected ~${expected} (±${tol}), got ${actual}`);
    }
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
      const timeoutMs = test.timeout || 5000;
      await Promise.race([
        Promise.resolve(test.run({ callUserFn, expectEqual, expectClose })),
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
