// ai/problems/job-12-accuracy-metrics.js
// Job 12: Compute accuracy, precision, recall for binary classification
// - Positive class is 1
// - Return 0.0 for precision/recall when denominator is 0 (avoid divide-by-zero)

const spec = `Build a function compute_metrics(y_true, y_pred) that returns classification metrics.

Input:
  - y_true: list of true labels (0 or 1)
  - y_pred: list of predicted labels (0 or 1)
  - Both lists have the same length

Output:
  - A dict with three keys:
    - 'accuracy' (float): (TP + TN) / (TP + TN + FP + FN)
    - 'precision' (float): TP / (TP + FP), or 0.0 if TP + FP == 0
    - 'recall' (float): TP / (TP + FN), or 0.0 if TP + FN == 0
  - Positive class is 1 (so 0 is the negative class)

Confusion matrix:
  - TP (True Positive):  y_true=1, y_pred=1
  - TN (True Negative):  y_true=0, y_pred=0
  - FP (False Positive): y_true=0, y_pred=1
  - FN (False Negative): y_true=1, y_pred=0

Function name: compute_metrics
Example:
  y_true=[1,1,0,0,1,0], y_pred=[1,0,0,0,1,1]
  → TP=2, TN=2, FP=1, FN=1
  → accuracy = 4/6 ≈ 0.667
  → precision = 2/3 ≈ 0.667
  → recall = 2/3 ≈ 0.667
`;

const brokenCode = `# Bug: precision and recall formulas use the wrong denominators
def compute_metrics(y_true, y_pred):
    tp = tn = fp = fn = 0
    for t, p in zip(y_true, y_pred):
        if t == 1 and p == 1: tp += 1
        elif t == 0 and p == 0: tn += 1
        elif t == 0 and p == 1: fp += 1
        elif t == 1 and p == 0: fn += 1
    total = tp + tn + fp + fn
    accuracy = (tp + tn) / total if total > 0 else 0.0
    # BUG: precision denominator is wrong (should be TP+FP, not TP+FN)
    precision = tp / (tp + fn) if (tp + fn) > 0 else 0.0
    # BUG: recall denominator is wrong (should be TP+FN, not TP+FP)
    recall = tp / (tp + fp) if (tp + fp) > 0 else 0.0
    return {'accuracy': accuracy, 'precision': precision, 'recall': recall}
`;

const hiddenTests = [
  {
    id: 'test-1',
    description: 'Returns a dict with accuracy, precision, recall',
    run: ({ callUserFn }) => {
      const result = callUserFn('compute_metrics', [[1, 0, 1, 0], [1, 0, 1, 0]]);
      if (typeof result !== 'object' || result === null) throw new Error('not a dict');
      if (typeof result.accuracy !== 'number') throw new Error('accuracy not a number');
      if (typeof result.precision !== 'number') throw new Error('precision not a number');
      if (typeof result.recall !== 'number') throw new Error('recall not a number');
    }
  },
  {
    id: 'test-2',
    description: 'Perfect predictions → accuracy=precision=recall=1.0',
    run: ({ callUserFn, expectClose }) => {
      const result = callUserFn('compute_metrics', [
        [1, 0, 1, 0, 1, 0],
        [1, 0, 1, 0, 1, 0]
      ]);
      expectClose(result.accuracy, 1.0, 0.001, 'accuracy');
      expectClose(result.precision, 1.0, 0.001, 'precision');
      expectClose(result.recall, 1.0, 0.001, 'recall');
    }
  },
  {
    id: 'test-3',
    description: 'Asymmetric case: precision and recall should differ',
    run: ({ callUserFn, expectClose }) => {
      // y_true = [1, 1, 1, 0, 0, 0, 0, 0]
      // y_pred = [1, 1, 0, 0, 0, 0, 1, 1]
      // TP=2, TN=3, FP=2, FN=1
      // accuracy = 5/8 = 0.625
      // precision = 2/4 = 0.5
      // recall = 2/3 ≈ 0.6667
      const result = callUserFn('compute_metrics', [
        [1, 1, 1, 0, 0, 0, 0, 0],
        [1, 1, 0, 0, 0, 0, 1, 1]
      ]);
      expectClose(result.accuracy, 5/8, 0.001, 'accuracy');
      expectClose(result.precision, 0.5, 0.001, 'precision');
      expectClose(result.recall, 2/3, 0.001, 'recall');
    }
  },
  {
    id: 'test-4',
    description: 'All predictions are 0 (no positives) → precision=0.0, recall=0.0',
    run: ({ callUserFn, expectClose }) => {
      const result = callUserFn('compute_metrics', [
        [1, 1, 0, 0, 1, 0],
        [0, 0, 0, 0, 0, 0]
      ]);
      // accuracy = 3/6 = 0.5 (the 3 zeros that match)
      // TP=0, FP=0 → precision = 0/0 → must be 0.0
      // TP=0, FN=3 → recall = 0/3 = 0.0
      expectClose(result.accuracy, 0.5, 0.001, 'accuracy');
      expectClose(result.precision, 0.0, 0.001, 'precision');
      expectClose(result.recall, 0.0, 0.001, 'recall');
    }
  },
  {
    id: 'test-5',
    description: 'Edge: zero-division case where TP=0, FP=0 returns 0.0 not crash',
    run: ({ callUserFn, expectClose }) => {
      const result = callUserFn('compute_metrics', [
        [0, 0, 0, 0],
        [0, 0, 0, 0]
      ]);
      // All 0s, all correct → accuracy = 1.0
      // No positive examples at all → TP+FP=0, precision=0.0
      // No positive examples at all → TP+FN=0, recall=0.0
      expectClose(result.accuracy, 1.0, 0.001, 'accuracy');
      expectClose(result.precision, 0.0, 0.001, 'precision');
      expectClose(result.recall, 0.0, 0.001, 'recall');
    }
  }
];

module.exports = {
  spec,
  brokenCode,
  hiddenTests,
  functionName: 'compute_metrics',
  id: 'job-12-accuracy-metrics',
  title: 'Fix compute_metrics — precision/recall denominators swapped'
};
