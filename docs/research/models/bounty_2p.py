"""One tagging round, 2 players, zero-sum points, budgets not binding, coins 1 point per 3. Rooms have a base value, a seal
bonus, an age (bounty) and may be one-hatch (sealed at purchase). A buys first, then B. Equilibrium over 120x120 tag orders.
IOU: the buyer later seals only if worth it: loses min(bonus, swing of the debt)."""
import numpy as np, itertools
P=np.array(list(itertools.permutations(range(1,6))),float);K=len(P);L=1/3
def cost(rule,me,riv,age,one,bonus):               # points lost relative to getting the room for free
    if rule=='ONE': return np.where(riv>=me,2*riv,me)*L-age*L
    if rule=='STAKE': return (2*riv+me-age)*L
    loan=age if rule=='IOU loan' else 0*age
    debt=2*(riv+loan)*L
    return (2-age)*L+np.where(one,debt,np.minimum(debt,bonus))
def game(d,rule):
    vA,vB,age,one,bon=d;A,B=P[:,None,:],P[None,:,:]
    a=vA-cost(rule,A,B,age,one,bon);b=vB-cost(rule,B,A,age,one,bon)
    s=np.sort(b,2);rb=np.where(b.argmax(2)[:,:,None]==np.arange(5),s[:,:,-2:-1],s[:,:,-1:])
    q=a-np.maximum(rb,0);return q.max(2),q.argmax(2)
def solve(M,T=1200):
    r=np.zeros(K);c=np.zeros(K);X=np.zeros(K);Y=np.zeros(K)
    f=lambda z:z/z.sum() if z.sum()>0 else np.full(K,1/K)
    for t in range(1,T+1):
        x=f(r);u=M@f(c);r=np.maximum(r+u-x@u,0);x=f(r);y=f(c);w=-(x@M);c=np.maximum(c+w-y@w,0);y=f(c);X+=t*x;Y+=t*y
    x,y=X/X.sum(),Y/Y.sum();return x,y,((M@y).max()+(x@M).min())/2
rk=lambda v:np.argsort(np.argsort(v+1e-6*np.arange(5)))+1.
ix=lambda t:int((P==t).all(1).argmax())
rng=np.random.default_rng(3);deals=[]
for _ in range(60):
    z=rng.normal(size=5);one=rng.random(5)<.23;bon=rng.uniform(1,4,5)
    mk=lambda:7+2*np.sqrt(.5)*(z+rng.normal(size=5))+bon*0
    deals.append((mk()+bon,mk()+bon,np.array([0,0,1,2,4.])[rng.permutation(5)],one,bon))
print('loss per round of habits: 5 on rival favourite | 5 on oldest | 5 on rival best deal (value+bounty) | random || share of rooms bought first that are: one-hatch(23% of rooms), age 4 (20%)')
for rule in ['ONE','STAKE','IOU loan','IOU gift']:
    R=[];S=[]
    for d in deals:
        M,pick=game(d,rule);x,y,val=solve(M);vA,vB,age,one,bon=d;W=x[:,None]*y[None]
        row=[]
        for h in (lambda r:rk(r),lambda r:rk(age+.01*r),lambda r:rk(r+age*L)):
            row.append(((val-M[ix(h(vB))].min())+(M[:,ix(h(vA))].max()-val))/2)
        row.append(((M.mean(1).max()-val)+(val-M.mean(0).min()))/2);R.append(row);S.append((( W*one[pick]).sum(),(W*(age[pick]==4)).sum()))
    print(f'{rule:9}',np.round(np.mean(R,0),2),'||',np.round(np.mean(S,0),2))
