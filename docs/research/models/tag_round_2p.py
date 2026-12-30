# One tagging round, 2 players, public module values, zero-sum in points. A buys first, then B.
# lam = points per coin. own = share of buyer's own tag paid to the bank. Budgets not binding.
import numpy as np, itertools, sys
P=np.array(list(itertools.permutations(range(1,6))),float); K=len(P)
def solve(M,T=6000):
    r=np.zeros(K);c=np.zeros(K);X=np.zeros(K);Y=np.zeros(K)
    f=lambda z: z/z.sum() if z.sum()>0 else np.full(K,1/K)
    for t in range(1,T+1):
        x=f(r); u=M@f(c); r=np.maximum(r+u-x@u,0); x=f(r)
        y=f(c); w=-(x@M); c=np.maximum(c+w-y@w,0); y=f(c)
        X+=t*x;Y+=t*y
    x=X/X.sum();y=Y/Y.sum(); return x,y,(M@y).max(),(x@M).min()
def game(vA,vB,lam,own):
    # tags: rows A's tags, cols B's. netB[a][b][j]: B's gain buying j
    A=P[:,None,:];B=P[None,:,:]
    a=vA-lam*(2*B+own*A); b=vB-lam*(2*A+own*B)      # K,K,5
    o=np.sort(b,axis=2); top,sec=o[:,:,-1],o[:,:,-2]; arg=b.argmax(2)
    rb=np.where(arg[:,:,None]==np.arange(5),sec[:,:,None],top[:,:,None])
    q=a-np.maximum(rb,0); pick=q.argmax(2); return q.max(2),pick
rng=np.random.default_rng(1); N=30
deals=[]
for _ in range(N):
    z=rng.normal(size=5); mk=lambda: 8+2.5*(np.sqrt(.5)*z+np.sqrt(.5)*rng.normal(size=5)); deals.append((mk(),mk()))
print('lam own | A picks differently than with no tags | eff.#strategies A,B | swing sd over tags | loss of simple rule (B, best-responded) | loss of random tags | gap')
for lam,own in [(0,0),(.2,0),(1/3,0),(.5,0),(1/3,1),(.5,1)]:
    R=[]
    for vA,vB in deals:
        M,pick=game(vA,vB,lam,own); x,y,hi,lo=solve(M,1500)
        _,p0=game(vA,vB,0,0); d=(x[:,None]*y[None]*(pick!=p0)).sum()
        e=lambda q:np.exp(-(q[q>0]*np.log(q[q>0])).sum())
        rule=np.argsort(np.argsort(vA))+1.; j=int((P==rule).all(1).argmax()) # B tags by A's value
        val=(hi+lo)/2
        R.append((d,e(x),e(y),M.std(),M[:,j].max()-val,M.mean(1).max()-val,hi-lo))
    print(f'{lam:.2f} {own} |',np.round(np.mean(R,0),2))
