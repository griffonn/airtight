from st import *
f=lambda s:ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Bold.otf',s)
G=70
W=Image.new('RGBA',(2200,2420),'#10182a');d=ImageDraw.Draw(W)
d.text((40,24),'Square-cornered triangles: one 45° cut, doors only on straight walls',font=f(38),fill='white')
d.text((40,76),'White lines: the cells a room owns. A cut always runs corner to corner through half cells.',font=f(22),fill='#aeb9cc')
rows=[['Porch Light Cabin','Suspicious Corner Planter','The Sloshing Wedge','Two-Stroke Wonder','Slumping Compost Heap'],['Tapered Regret','Chipped Doorstop','Secondhand Pyramid','Cracked Cupola'],['Surplus Nose Cone','Dented Funnel']]
pos=[(rows[0],40,170),(rows[1],40,530),(rows[2],40,0)]
def one(n,x,y):
    o=R[n]['o'][0];T=Image.new('RGBA',((o['width']+2)*PX,(o['height']+2)*PX));put(T,n,0,1,1)
    T=T.resize((T.width*G//PX,T.height*G//PX),Image.LANCZOS);W.alpha_composite(T,(int(x-G),int(y-G)))
    for a,b in o['cells']: d.rectangle([x+a*G,y+b*G,x+(a+1)*G,y+(b+1)*G],outline='#dfe6f2',width=1)
    d.text((x,y-30),n,font=f(20),fill='white')
x=40
for n in rows[0]: one(n,x,170);x+=max(R[n]['o'][0]['width']*G+100,360)
x=40
for n in rows[1]: one(n,x,530);x+=R[n]['o'][0]['width']*G+110
one('Surplus Nose Cone',40+1490,530+0) if 0 else None
one('Dented Funnel',x,530)
one('Surplus Nose Cone',40,870)
d.multiline_text((470,880),'Top row: true right triangles, 3 or 4 cells a side.\nTapered Regret, Chipped Doorstop: the same with a blunt end.\nPyramid, Cupola, Funnel, Nose Cone: a cut on both sides, no longer triangles.\n\nIn a station, a half cell is free only for the opposite half of another cut room.\nGrey plates: drawn by the board where an empty half is closed in.',font=f(24),fill='#dfe6f2',spacing=10)
d.text((40,1180),'Two stations (slant against slant, and against straight rooms)',font=f(30),fill='white')
x=20
for i in (1,3):
    I,pl,sh=station_im(f'st{i}.json');s=1060/max(I.width,I.height*.93);I=I.resize((int(I.width*s),int(I.height*s)),Image.LANCZOS);W.alpha_composite(I,(x,1230));x+=I.width+20;print(i,len(pl),sh)
W.convert('RGB').save('sketch.png')
