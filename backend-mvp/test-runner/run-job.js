// backend-mvp/test-runner/run-job.js
// Public API: takes (jobId, userCode) -> returns test results

const { Worker } = require('worker_threads');
const path = require('path');

const PROBLEMS = {
  'job-1-jwt-refresh': () => require('../problems/job-1-jwt-refresh.js'),
  'job-2-rate-limiter': () => require('../problems/job-2-rate-limiter.js'),
  'job-3-sql-index': () => require('../problems/job-3-sql-index.js'),
  'job-4-idempotency': () => require('../problems/job-4-idempotency.js'),
};

async function runJob(jobId, userCode) {
  if (!PROBLEMS[jobId]) {
    throw new Error(`Unknown job: ${jobId}`);
  }

  const problem = PROBLEMS[jobId]();
  const problemPath = path.resolve(__dirname, `../problems/${jobId}.js`);

  return new Promise((resolve, reject) => {
    const worker = new Worker(path.join(__dirname, 'runner.js'), {
      workerData: { code: userCode, problemPath },
    });

    let resolved = false;

    worker.on('message', (result) => {
      resolved = true;
      worker.terminate();
      resolve({
        jobId,
        title: problem.title,
        ...result,
      });
    });

    worker.on('error', (err) => {
      if (!resolved) {
        resolved = true;
        reject(err);
      }
    });

    worker.on('exit', (code) => {
      if (!resolved && code !== 0) {
        reject(new Error(`Worker exited with code ${code}`));
      }
    });

    // Hard cap: 30s total
    setTimeout(() => {
      if (!resolved) {
        resolved = true;
        worker.terminate();
        reject(new Error('Test run exceeded 30s total timeout'));
      }
    }, 30000);
  });
}

module.exports = { runJob, PROBLEMS };
