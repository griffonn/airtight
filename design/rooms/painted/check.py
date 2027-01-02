"""Checks the paintings in top/ against their plans: walls and doors in place, nothing painted outside. Prints LOOK at doubtful ones; look at all anyway.
  python3 design/rooms/painted/check.py [id ...]"""
import os, sys
from multiprocessing import Pool
import cv2
import numpy as np
from PIL import Image
from paint import BACK, frame, here
from station import back, edges
from top import PX, ROOMS, S, draw

cv2.setNumThreads(1)


def check(key):
    plan, ox, oy = draw(ROOMS[key])
    _, (W, H) = frame(plan.width + 40, plan.height + 40)
    x, y = (W - plan.width) // 2, (H - plan.height) // 2
    flat = Image.new('RGB', (W, H), BACK); flat.paste(plan, (x, y), plan)
    flat = np.asarray(flat)
    raw = np.asarray(Image.open(f'{here}/top/{key}.webp').convert('RGB').resize((W, H), Image.LANCZOS))
    ef, er = edges(flat), edges(raw)
    try:
        score, M = cv2.findTransformECC(ef, er, np.eye(2, 3, dtype='float32'), cv2.MOTION_AFFINE, (3, 150, 1e-5), None, 5)
    except cv2.error:
        return f'{key}: does not match at all   <-- LOOK', True
    moved = max(np.abs(M @ [u, v, 1] - [u, v]).max() for u in (x, x + plan.width) for v in (y, y + plan.height))
    art = cv2.warpAffine(raw, M, (W, H), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
    inside = np.zeros((H, W), 'uint8'); inside[y:y + plan.height, x:x + plan.width] = np.asarray(plan)[..., 3] > 127
    dark = np.abs(cv2.GaussianBlur(art, (0, 0), 2).astype(int) - back).max(-1) < 45
    over = 1 - dark[cv2.dilate(inside, np.ones((25, 25))) == 0].mean()
    # The pale top of the wall, all the way round.
    rim = (cv2.erode(inside, np.ones((3, 3))) > 0) & (cv2.erode(inside, np.ones((13, 13))) == 0)
    ea, doors = edges(art), []
    for cx, cy, side in ROOMS[key]['orientations'][0]['hatches']:
        mx, my = x + ox + (cx + (.5, 1, .5, 0)[side]) * PX, y + oy + (cy + (0, .5, 1, .5)[side]) * PX
        rim[max(0, int(my - 75)):int(my + 75), max(0, int(mx - 75)):int(mx + 75)] = False
        b = np.s_[max(0, int(my - 75)):int(my + 75), max(0, int(mx - 75)):int(mx + 75)]
        doors.append(np.corrcoef(ea[b].ravel(), ef[b].ravel())[0, 1])
    gone = dark[rim].mean()
    bad = score < .55 or moved > 5 or over > .02 or gone > .08 or min(doors) < .5
    return f'{key}: match {score:.2f}, moved {moved:.1f} px, outside {over:.1%}, rim gone {gone:.1%}, worst door {min(doors):.2f}' + ('   <-- LOOK' if bad else ''), bad


if __name__ == '__main__':
    with Pool(2) as pool:
        res = pool.map(check, [k for k in ROOMS if os.path.exists(f'{here}/top/{k}.webp') and (not sys.argv[1:] or k in sys.argv[1:])], 1)
    print('\n'.join(t for t, bad in res if bad), f'\n{len(res)} checked, {sum(b for _, b in res)} to look at')
