"""One-off: puts the new doors (an opening in the wall) into paintings made with the old ones (a plate on the wall), and has them painted in.
  GAI_API_KEY=... python3 design/rooms/painted/retouch.py <id ...>        paid, about $0.06 each
Needs the old plans and paintings in build/painted/old/plans and old/art: make them with top.py and top/ of commit f59439e."""
import sys
from concurrent.futures import ThreadPoolExecutor
import json
from station import *; from paint import send, frame
OLD=f'{out}/old'
TEXT="""This is a finished hand-painted picture (gouache and ink) of a room in a board game, seen from straight above, all walls leaning outwards.
Only its sliding doors were replaced by flat, unpainted drawings. Finish the picture: paint these doors so that they truly belong to it.
- Each door is an opening built INTO the leaning wall: it lies in the plane of that wall, below the wall's light top edge, and narrows towards the floor as the wall does.
  Keep its position, size and shape exactly. Slim frame of worn enamelled metal in the colour of the wall with a few bolts, a dark steel sliding leaf set back a little
  with a soft shadow under the frame, its thin cyan light line, and the cyan light strip in the top edge above it. Brush strokes and uneven ink lines as in the rest.
- The wall left and right of each door is a flat patch too: paint it as the same wall, with the same panels, seams, wear and light as the wall around it, up to the corners.
- Things that are cut off or run into a door: complete them beside the door, smaller if needed, or leave them out. Nothing overlaps a door or its frame, and the floor
  right in front of it is free, with a soft pool of light. Loose ends of white door posts left over from the former doors vanish. No posts, bars or strips stand or lie on the floor at a door.
Everything else stays EXACTLY as it is, same pixels, same colours, same framing: every object, the walls and their light top edge, the floor, the dark empty background.
No text, no people."""
def ready(key):
    plan,ox,oy=draw(ROOMS[key]); old=Image.open(f'{OLD}/plans/{key}.png')
    if old.size!=plan.size: raise SystemExit(f'{key} size')
    _,(W,H)=frame(plan.width+40,plan.height+40); x,y=(W-plan.width)//2,(H-plan.height)//2
    flat=Image.new('RGB',(W,H),BACK); flat.paste(old,(x,y),old)
    raw=np.asarray(Image.open(f'{OLD}/art/{key}.webp').convert('RGB').resize((W,H),Image.LANCZOS))
    _,M=cv2.findTransformECC(edges(np.asarray(flat)),edges(raw),np.eye(2,3,dtype='float32'),cv2.MOTION_AFFINE,(3,200,1e-6),None,5)
    art=Image.fromarray(cv2.warpAffine(raw,M,(W,H),flags=cv2.INTER_CUBIC|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE))
    full=Image.new('RGB',(W,H),BACK); full.paste(plan,(x,y),plan)
    m=Image.new('L',(W,H)); d=ImageDraw.Draw(m); o=ROOMS[key]['orientations'][0]
    at=lambda ps:[(a*PX+ox+x,b*PX+oy+y) for a,b in ps]
    poly=S.outline(o,key)
    for h in o['hatches']:
        (mx,my),(dx,dy)=S.hatch_mid(h),S.DIRS[h[2]]
        loc=lambda u,v:(mx-dx*v-dy*u,my-dy*v+dx*u)
        d.polygon(at([loc(-.37,-.02),loc(.37,-.02),loc(.35,.375),loc(-.35,.375)]),fill=255)
    # the top edge everywhere
    e=Image.new('L',(W,H)); q=ImageDraw.Draw(e); q.polygon(at(poly.exterior.coords),fill=255); q.polygon(at(poly.buffer(-RIM-.012,join_style=2).exterior.coords),fill=0)
    m=Image.fromarray(np.maximum(np.asarray(m),np.asarray(e)))
    return Image.composite(full,art,m)
def go(key):
    g=ready(key); g.save(f'{OLD}/in-{key}.png'); send(key,g,TEXT)
if __name__=='__main__':
    with ThreadPoolExecutor(8) as p: list(p.map(go,sys.argv[1:]))
