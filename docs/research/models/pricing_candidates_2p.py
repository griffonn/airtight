"""One tagging round, 2 players, public values, zero-sum points; A buys first, then B. Budgets not binding.
Compares pricing rules by how costly simple fixed tagging rules are against a best-responding opponent."""
import numpy as np, itertools
P=np.array(list(itertools.permutations(range(1,6))),float); K=len(P); L=1/3
def price(rule,me,riv):            # -> (what I lose, what rival gains), in coins
    if rule=='v0/top rival tag': return riv,riv
    if rule=='stake':            return riv+me,riv
    if rule=='one price':        m=np.maximum(me,riv); return m,np.where(riv>=me,m,0)
def game(vA,vB,rule):
    A,B=P[:,None,:],P[None,:,:]
    a=vA-L*sum(price(rule,A,B)); b=vB-L*sum(price(rule,B,A))
    s=np.sort(b,2); rb=np.where(b.argmax(2)[:,:,None]==np.arange(5),s[:,:,-2:-1],s[:,:,-1:])
    q=a-np.maximum(rb,0); return q.max(2),q.argmax(2)
def solve(M,T=1500):
    r=np.zeros(K);c=np.zeros(K);X=np.zeros(K);Y=np.zeros(K)
    f=lambda z:z/z.sum() if z.sum()>0 else np.full(K,1/K)
    for t in range(1,T+1):
        x=f(r);u=M@f(c);r=np.maximum(r+u-x@u,0);x=f(r)
        y=f(c);w=-(x@M);c=np.maximum(c+w-y@w,0);y=f(c);X+=t*x;Y+=t*y
    x,y=X/X.sum(),Y/Y.sum(); return x,y,((M@y).max()+(x@M).min())/2
rk=lambda v:np.argsort(np.argsort(v))+1.
ix=lambda t:int((P==t).all(1).argmax())
rng=np.random.default_rng(1);deals=[]
for _ in range(40):
    z=rng.normal(size=5);mk=lambda:8+2.5*np.sqrt(.5)*(z+rng.normal(size=5));deals.append((mk(),mk()))
print('rule | choice changed by tags | loss per round of fixed rules: 5-on-rival-best, 5-on-own-best, by sum, by difference | random')
for rule in ['v0/top rival tag','stake','one price']:
    R=[]
    for vA,vB in deals:
        M,pick=game(vA,vB,rule);x,y,val=solve(M)
        row=[(x[:,None]*y[None]*(pick!=(vA[None]-0).argmax())).sum()]
        for h in (lambda o,r:rk(r),lambda o,r:rk(o),lambda o,r:rk(o+r),lambda o,r:rk(r-o)):
            la=val-M[ix(h(vA,vB))].min(); lb=M[:,ix(h(vB,vA))].max()-val; row.append((la+lb)/2)
        row.append(((M.mean(1).max()-val)+(val-M.mean(0).min()))/2); R.append(row)
    print(f'{rule:18}|',np.round(np.mean(R,0),2))
