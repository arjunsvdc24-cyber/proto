// ai/problems/job-11-train-test-split.js
// Job 11: train_test_split with deterministic seeding
// - Same seed → same split (reproducible)
// - Different seed → different split
// - test_size is a fraction
// - X and y stay aligned after splitting

const spec = `Build a function train_test_split(X, y, test_size=0.2, random_state=None) that splits data.

Input:
  - X: a list of features (any elements, we don't care about their type)
  - y: a list of labels (same length as X)
  - test_size: a float between 0 and 1 (the fraction of data to put in the test set)
  - random_state: an int seed for reproducibility (or None)

Output:
  - A 4-tuple: (X_train, X_test, y_train, y_test)
  - X_train and X_test together contain all elements of X (in some shuffled order)
  - y_train and y_test together contain all elements of y (matching X_train/X_test)
  - The length of X_test is round(len(X) * test_size)

Function name: train_test_split
Example:
  X = [1, 2, 3, 4, 5], y = ['a','b','c','d','e'], test_size=0.2, random_state=42
  → X_test has 1 element, X_train has 4 elements, y stays aligned with X
`;

const brokenCode = `# Bug 1: doesn't use random_state (no reproducibility)
# Bug 2: uses len(X) - 1 instead of round(len(X) * test_size) for test set size
import random

def train_test_split(X, y, test_size=0.2, random_state=None):
    if random_state is not None:
        random.seed(random_state)
    indices = list(range(len(X)))
    random.shuffle(indices)
    # BUG: test_size is a fraction, but this code treats it as absolute count
    split_idx = len(X) - 1  # BUG: should be round(len(X) * test_size)
    test_idx = indices[:split_idx]
    train_idx = indices[split_idx:]
    X_test = [X[i] for i in test_idx]
    X_train = [X[i] for i in train_idx]
    y_test = [y[i] for i in test_idx]
    y_train = [y[i] for i in train_idx]
    return X_train, X_test, y_train, y_test
`;

const hiddenTests = [
  {
    id: 'test-1',
    description: 'Test set has the correct size (round(len(X) * test_size))',
    run: ({ callUserFn, expectEqual }) => {
      const result = callUserFn('train_test_split', [
        [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
        ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'],
        0.3, 42
      ]);
      const X_train = result[0], X_test = result[1];
      // 10 * 0.3 = 3, so test set should have 3
      expectEqual(X_test.length, 3, 'test set size');
      expectEqual(X_train.length, 7, 'train set size');
    }
  },
  {
    id: 'test-2',
    description: 'Same seed produces the same split (reproducible)',
    run: ({ callUserFn, expectEqual }) => {
      const X = [1, 2, 3, 4, 5, 6, 7, 8];
      const y = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
      const r1 = callUserFn('train_test_split', [X, y, 0.5, 42]);
      const r2 = callUserFn('train_test_split', [X, y, 0.5, 42]);
      expectEqual(r1[0], r2[0], 'X_train differs between calls with same seed');
      expectEqual(r1[1], r2[1], 'X_test differs between calls with same seed');
    }
  },
  {
    id: 'test-3',
    description: 'Different seeds produce different splits',
    run: ({ callUserFn, expectEqual }) => {
      const X = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
      const y = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];
      const r1 = callUserFn('train_test_split', [X, y, 0.5, 42]);
      const r2 = callUserFn('train_test_split', [X, y, 0.5, 99]);
      // The X_test sets should be different (different seeds → different shuffles)
      const same = JSON.stringify(r1[1]) === JSON.stringify(r2[1]);
      if (same) throw new Error('different seeds produced identical splits');
    }
  },
  {
    id: 'test-4',
    description: 'X and y stay aligned (each X[i] still has its original y[i])',
    run: ({ callUserFn }) => {
      const X = [1, 2, 3, 4, 5, 6, 7, 8];
      const y = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
      // map each X value to its y label
      const lookup = {};
      for (let i = 0; i < X.length; i++) lookup[X[i]] = y[i];
      const r = callUserFn('train_test_split', [X, y, 0.5, 42]);
      const X_train = r[0], y_train = r[2];
      const X_test = r[1], y_test = r[3];
      for (let i = 0; i < X_train.length; i++) {
        if (lookup[X_train[i]] !== y_train[i]) {
          throw new Error(`X_train[${i}]=${X_train[i]} but y_train[${i}]=${y_train[i]}`);
        }
      }
      for (let i = 0; i < X_test.length; i++) {
        if (lookup[X_test[i]] !== y_test[i]) {
          throw new Error(`X_test[${i}]=${X_test[i]} but y_test[${i}]=${y_test[i]}`);
        }
      }
    }
  },
  {
    id: 'test-5',
    description: 'No data is lost: train and test together contain all original X values',
    run: ({ callUserFn }) => {
      const X = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
      const y = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];
      const r = callUserFn('train_test_split', [X, y, 0.3, 7]);
      const X_train = r[0], X_test = r[1];
      const combined = [...X_train, ...X_test].sort((a, b) => a - b);
      const expected = X.slice().sort((a, b) => a - b);
      if (JSON.stringify(combined) !== JSON.stringify(expected)) {
        throw new Error('train + test does not contain all original X values: got ' + JSON.stringify(combined));
      }
    }
  }
];

module.exports = {
  spec,
  brokenCode,
  hiddenTests,
  functionName: 'train_test_split',
  id: 'job-11-train-test-split',
  title: 'Fix train_test_split — seeding + split ratio'
};
