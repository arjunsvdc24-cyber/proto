// ai/problems/job-10-one-hot-encode.js
// Job 10: One-hot encode a categorical column using numpy
// - Returns numpy array of shape (len(labels), len(categories))
// - 1 at the column matching the label, 0 elsewhere
// - Unknown labels get an all-zero row

const spec = `Build a function one_hot_encode(labels, categories) that returns a 2D numpy array.

Input:
  - labels: a list of strings (categorical values to encode)
  - categories: a list of unique strings (the full set of possible categories, in order)

Output:
  - A numpy array of shape (len(labels), len(categories)) and dtype int (or float).
  - For each row i, there should be a 1 at the column index where categories matches labels[i].
  - If labels[i] is not in categories, the entire row should be all zeros.

Function name: one_hot_encode
Example:
  Input:  labels=['cat','dog','fish'], categories=['dog','cat','fish']
  Output: [[0,1,0], [1,0,0], [0,0,1]]
`;

const brokenCode = `import numpy as np

# Bug: uses argmax of a one-hot vector built from the LABEL position in the
# list, not its position in the CATEGORIES list. So if the order of categories
# differs from the order of labels, the encoding is wrong.
def one_hot_encode(labels, categories):
    arr = np.zeros((len(labels), len(categories)), dtype=int)
    for i, label in enumerate(labels):
        if label in categories:
            # BUG: this finds the index in the WRONG list
            col = labels.index(label)  # BUG: should be categories.index(label)
            arr[i, col] = 1
    return arr
`;

const hiddenTests = [
  {
    id: 'test-1',
    description: 'Returns a numpy array',
    run: ({ callUserFn }) => {
      const result = callUserFn('one_hot_encode', [['cat', 'dog'], ['dog', 'cat']]);
      if (!Array.isArray(result) && !(result && result.length !== undefined)) {
        throw new Error('not an array');
      }
      if (!Array.isArray(result[0])) {
        throw new Error('not 2D');
      }
    }
  },
  {
    id: 'test-2',
    description: 'Output shape is (len(labels), len(categories))',
    run: ({ callUserFn, expectEqual }) => {
      const result = callUserFn('one_hot_encode', [
        ['cat', 'dog', 'cat', 'fish'],
        ['cat', 'dog', 'fish']
      ]);
      // result is an array of rows, each row is an array
      expectEqual(result.length, 4, 'row count');
      expectEqual(result[0].length, 3, 'col count');
    }
  },
  {
    id: 'test-3',
    description: 'Correct values when categories order matches labels order',
    run: ({ callUserFn, expectEqual }) => {
      const result = callUserFn('one_hot_encode', [
        ['cat', 'dog', 'fish'],
        ['cat', 'dog', 'fish']
      ]);
      expectEqual(result[0], [1, 0, 0], 'cat');
      expectEqual(result[1], [0, 1, 0], 'dog');
      expectEqual(result[2], [0, 0, 1], 'fish');
    }
  },
  {
    id: 'test-4',
    description: 'Correct values when categories order DIFFERS from labels order',
    run: ({ callUserFn, expectEqual }) => {
      // categories = ['fish', 'cat', 'dog']  (alphabetical)
      // labels = ['cat', 'dog', 'fish']     (different order)
      const result = callUserFn('one_hot_encode', [
        ['cat', 'dog', 'fish'],
        ['fish', 'cat', 'dog']
      ]);
      // cat is at index 1 of categories → [0, 1, 0]
      // dog is at index 2 of categories → [0, 0, 1]
      // fish is at index 0 of categories → [1, 0, 0]
      expectEqual(result[0], [0, 1, 0], 'cat (index 1)');
      expectEqual(result[1], [0, 0, 1], 'dog (index 2)');
      expectEqual(result[2], [1, 0, 0], 'fish (index 0)');
    }
  },
  {
    id: 'test-5',
    description: 'Unknown label produces an all-zero row',
    run: ({ callUserFn, expectEqual }) => {
      const result = callUserFn('one_hot_encode', [
        ['cat', 'alien', 'dog'],
        ['cat', 'dog']
      ]);
      // 2 categories, 3 labels → 3x2 result
      expectEqual(result[0], [1, 0], 'cat');
      expectEqual(result[1], [0, 0], 'unknown → all zeros');
      expectEqual(result[2], [0, 1], 'dog');
    }
  }
];

module.exports = {
  spec,
  brokenCode,
  hiddenTests,
  functionName: 'one_hot_encode',
  id: 'job-10-one-hot-encode',
  title: 'Fix one-hot encode — wrong column index'
};
