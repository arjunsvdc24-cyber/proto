// frontend/run-job.js
// Public API: takes (jobId, userCode) -> returns test results for frontend problems.

const { Worker } = require('worker_threads');
const path = require('path');

const PROBLEMS = {
  'job-5-todolist': () => require('./problems/job-5-todolist.js'),
  'job-6-searchbar': () => require('./problems/job-6-searchbar.js'),
  'job-7-form-validation': () => require('./problems/job-7-form-validation.js'),
  'job-8-useeffect-loop': () => require('./problems/job-8-useeffect-loop.js'),
};

async function runJob(jobId, userCode) {
  if (!PROBLEMS[jobId]) {
    throw new Error(`Unknown frontend job: ${jobId}`);
  }

  const problem = PROBLEMS[jobId]();
  const problemPath = path.resolve(__dirname, `./problems/${jobId}.js`);

  // For job-8, mock fetch with the user list
  const fetchMock = jobId === 'job-8-useeffect-loop' ? 'users' : null;

  return new Promise((resolve, reject) => {
    const worker = new Worker(path.join(__dirname, 'runner.js'), {
      workerData: { code: userCode, problemPath, fetchMock },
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
