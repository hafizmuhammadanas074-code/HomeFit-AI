"""Reference inference using the same exported parameters as TypeScript."""
import math, json
from pathlib import Path
model = json.loads((Path(__file__).parent/'model.json').read_text())
def rank(rows):
    def evaluate(row):
        x = [row[k] for k in model['features']]
        total = model['intercept'] + sum(a*b for a,b in zip(x,model['weights']))
        return dict(id=row['id'],score=1/(1+math.exp(-total)),
                    reasons=[k for k in model['features'] if row[k] >= .5])
    return sorted(map(evaluate,rows),key=lambda row: -row['score'])
if __name__ == '__main__':
    print(rank([dict(id=i,**dict(zip(model['features'],values))) for i,values in enumerate(
        [[.7,1,1,0,1,1,0,1,0],[.3,1,0,1,1,0,0,0,0]])]))
