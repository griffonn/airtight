"""'Pressure' market: 5 slots in a ring, chips = price, total conserved. Buy slot i: pay its chips to the bank, then sow
those chips one by one clockwise from the next slot. A new module fills the slot. Lookahead vs greedy, values public."""
import numpy as np
L=1/3
def buy(p,i):
    q=list(p);c=q[i];q[i]=0
    for k in range(1,c+1): q[(i+k)%5]+=1
    return q
def best(p,V,s,d):                 # negamax over points; unknown refill valued at the mean
    b=(-1e9,0)
    for i in range(5):
        g=V[s][i]-L*p[i]
        if d>1:
            W=[v[:] for v in V];W[0][i]=W[1][i]=8.; g-=best(buy(p,i),W,1-s,d-1)[0]
        b=max(b,(g,i))
    return b
def play(d0,d1,rng,T=16):
    p=[3]*5; sc=[0,0]; nv=lambda:(lambda z:[8+2.5*.7071*(z+rng.normal()) for _ in 'ab'])(rng.normal())
    V=[list(x) for x in zip(*[nv() for _ in range(5)])]; pr=[]
    for t in range(T):
        s=t%2;i=best(p,V,s,(d0,d1)[s])[1];sc[s]+=V[s][i]-L*p[i];pr.append(p[i]);p=buy(p,i);V[0][i],V[1][i]=nv()
    return sc[0]-sc[1],np.mean(pr),max(p)
for d in (2,3,4):
    a=[play(d,1,np.random.default_rng(s)) for s in range(150)];b=[play(1,d,np.random.default_rng(s)) for s in range(150)]
    g=np.array([(x[0]-y[0])/2 for x,y in zip(a,b)]);print('lookahead',d,'beats greedy by',g.mean().round(2),'+-',(1.96*g.std()/len(g)**.5).round(2),'points a game (8 turns each); mean price',np.mean([x[1] for x in a+b]).round(2))
