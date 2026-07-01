# Fixed solution for Job 11: train_test_split
import random

def train_test_split(X, y, test_size=0.2, random_state=None):
    if random_state is not None:
        random.seed(random_state)
    indices = list(range(len(X)))
    random.shuffle(indices)
    n_test = round(len(X) * test_size)
    test_idx = indices[:n_test]
    train_idx = indices[n_test:]
    X_test = [X[i] for i in test_idx]
    X_train = [X[i] for i in train_idx]
    y_test = [y[i] for i in test_idx]
    y_train = [y[i] for i in train_idx]
    return X_train, X_test, y_train, y_test
