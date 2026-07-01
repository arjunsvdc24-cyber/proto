// backend-mvp/test-runner/runner.js
// Runs user-submitted code against hidden tests in a sandboxed Web Worker.
// Returns pass/fail with specific failure reasons.

const { parentPort, workerData } = require('worker_threads');
const { hiddenTests } = require(workerData.problemPath);

async function runTests() {
  const results = [];
  const { code } = workerData;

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
      // Run with a hard timeout (default 3s per test, 2s for loop tests)
      const timeout = test.timeout || 3000;
      await Promise.race([
        test.run(code),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error(`Test exceeded ${timeout}ms timeout`)), timeout)
        )
      ]);
      testResult.passed = true;
    } catch (e) {
      testResult.passed = false;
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
