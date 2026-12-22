"""Synthetic preference experiment. Run with Python 3.11+ from any directory."""
from pathlib import Path
import csv, json
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, f1_score, roc_auc_score, log_loss

root = Path(__file__).parent
names = ['affordability', 'room', 'style', 'colour', 'dimension', 'material', 'durability', 'needs', 'saved']
rng = np.random.default_rng(47)
X = rng.binomial(1, [.5, .83, .5, .35, .88, .4, .5, .4, .12], size=(3200, len(names))).astype(float)
X[:, 0] = rng.uniform(0, 1, len(X)).round(4)
# Probabilistic synthetic labels, deliberately noisy. No observed human preferences.
odds = X @ np.array([2.6, 3.1, 1.5, .9, 3.6, .65, .6, 1.75, 1.3]) - 10.35
y = rng.binomial(1, 1 / (1 + np.exp(-odds)))
train, test = train_test_split(np.arange(len(X)), test_size=.25, stratify=y, random_state=47)
with (root/'examples.csv').open('w', newline='') as f:
    w = csv.writer(f)
    w.writerow(names + ['like','split'])
    testing = set(test)
    for i, row in enumerate(X):
        w.writerow([*row, y[i], 'test' if i in testing else 'train'])
model = LogisticRegression(C=2, max_iter=500).fit(X[train],y[train])
scores = model.predict_proba(X[test])[:,1]
pred = scores >= .5
metrics = dict(train=len(train), test=len(test), accuracy=accuracy_score(y[test],pred),
               f1=f1_score(y[test],pred), auc=roc_auc_score(y[test], scores),
               log_loss=log_loss(y[test],scores),majority_baseline=float(max(y[test].mean(),1-y[test].mean())))
(root/'evaluation.json').write_text(json.dumps(metrics,indent=2)+'\n')
(root/'model.json').write_text(json.dumps(dict(features=names, weights=model.coef_[0].tolist(),intercept=model.intercept_[0]),indent=2)+'\n')
print(metrics)
