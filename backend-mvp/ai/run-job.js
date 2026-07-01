// ai/run-job.js
// Public API: takes (jobId, userCode) -> returns test results for AI problems.

const { Worker } = require('worker_threads');
const path = require('path');

const PROBLEMS = {
  'job-9-data-cleaner': () => require('./problems/job-9-data-cleaner.js'),
  'job-10-one-hot-encode': () => require('./problems/job-10-one-hot-encode.js'),
  'job-11-train-test-split': () => require('./problems/job-11-train-test-split.js'),
  'job-12-accuracy-metrics': () => require('./problems/job-12-accuracy-metrics.js'),
};

async function runJob(jobId, userCode) {
  if (!PROBLEMS[jobId]) {
    throw new Error(`Unknown AI job: ${jobId}`);
  }

  const problem = PROBLEMS[jobId]();
  const problemPath = path.resolve(__dirname, `./problems/${jobId}.js`);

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

    // Pyodide cold start can take 10-20s. Give the worker 60s.
    setTimeout(() => {
      if (!resolved) {
        resolved = true;
        worker.terminate();
        reject(new Error('Test run exceeded 60s total timeout'));
      }
    }, 60000);
  });
}

module.exports = { runJob, PROBLEMS };
