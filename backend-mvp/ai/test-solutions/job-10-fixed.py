# Fixed solution for Job 10: one_hot_encode
import numpy as np

def one_hot_encode(labels, categories):
    arr = np.zeros((len(labels), len(categories)), dtype=int)
    for i, label in enumerate(labels):
        if label in categories:
            col = categories.index(label)
            arr[i, col] = 1
    return arr
