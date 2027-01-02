from st import *
f=lambda s:ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Bold.otf',s)
G=72
W=Image.new('RGBA',(2200,2560),'#10182a');d=ImageDraw.Draw(W)
d.text((40,24),'Joint set: 45° slants, doors only on straight walls',font=f(38),fill='white')
d.text((40,76),'White squares: the cells a room owns. The empty half of a cut cell can be used only by another slant.',font=f(22),fill='#aeb9cc')
def one(n,x,y):
    o=R[n]['o'][0];T=Image.new('RGBA',((o['width']+2)*PX,(o['height']+2)*PX));put(T,n,0,1,1)
    T=T.resize((T.width*G//PX,T.height*G//PX),Image.LANCZOS);W.alpha_composite(T,(int(x-G),int(y-G)))
    for a,b in o['cells']: d.rectangle([x+a*G,y+b*G,x+(a+1)*G,y+(b+1)*G],outline='#dfe6f2',width=1)
    d.text((x,y-32),n,font=f(20),fill='white')
def row(ns,y,gap,x=40):
    for n in ns: one(n,x,y);x+=max(R[n]['o'][0]['width']*G,250)+gap
row(['Porch Light Cabin','Suspicious Corner Planter','The Sloshing Wedge','Two-Stroke Wonder','Slumping Compost Heap'],170,90)
row(['Secondhand Pyramid','Cracked Cupola','Surplus Nose Cone','Tapered Regret'],540,90)
row(['Dented Funnel','Chipped Doorstop'],850,90)
json.dump([['Slumping Compost Heap',0,0,0],['Four-Bed Closet',0,1,-1],['Mouldy Window Box',2,2,1]],open('inset.json','w'))
I,pl,_=station_im('inset.json');print('inset plates',len(pl));I=I.resize((I.width*60//PX,I.height*60//PX),Image.LANCZOS);W.alpha_composite(I,(1130,810))
d.multiline_text((1130+I.width,900),'Straight rooms against a slant:\na grey plate closes a pocket\nwith walls on both sides,\nany other half stays open space.',font=f(22),fill='#dfe6f2',spacing=10)
d.text((40,1290),'Two stations',font=f(30),fill='white')
x=20
for i in (11,13):
    I,pl,sh=station_im(f'st{i}.json');s=1070/max(I.width,I.height*.9);I=I.resize((int(I.width*s),int(I.height*s)),Image.LANCZOS);W.alpha_composite(I,(x,1330));x+=I.width+20;print(i,I.size,len(json.load(open(f'st{i}.json'))))
W.convert('RGB').save('joint.png')
