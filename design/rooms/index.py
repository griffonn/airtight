"""Updates sprites.json from the renders in build/, and draws one overview sheet per type. python3 design/rooms/index.py"""
import glob, json, os
from PIL import Image, ImageDraw, ImageFont
here = os.path.dirname(os.path.abspath(__file__))
# Pictures not rendered this time keep their entry; those of rooms that are gone are dropped.
info = json.load(open(f'{here}/sprites.json'))['pictures'] if os.path.exists(f'{here}/sprites.json') else {}
info.update({os.path.basename(f)[:-5]: json.load(open(f)) for f in glob.glob(f'{here}/build/info/*.json')})
ids = {r['id'] for f in ('rooms', 'hull') for r in json.load(open(f'{here}/{f}.json'))}
info = {k: info[k] for k in sorted(info, key=lambda k: k + '.json')      # the order of the file names
        if k.removesuffix('-fit').rsplit('-', 1)[0] in ids}
json.dump({'cell': 96, 'pictures': info}, open(f'{here}/sprites.json', 'w'), separators=(',', ':'))
font = lambda s: ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Bold.otf', s)
rooms = json.load(open(f'{here}/rooms.json'))
for t in dict.fromkeys(r['type'] for r in rooms):
    sheet = Image.new('RGB', (5 * 600 + 40, 3 * 540 + 40), '#10182a')
    d = ImageDraw.Draw(sheet)
    for i, r in enumerate([r for r in rooms if r['type'] == t]):
        im = Image.open(f"{here}/sprites/{r['id']}-0.webp").convert('RGBA')
        im.thumbnail((560, 450))
        x, y = 20 + i % 5 * 600, 20 + i // 5 * 540
        sheet.paste(im, (x + (600 - im.width) // 2, y + (470 - im.height) // 2), im)
        d.text((x + 300, y + 500), r['name'], font=font(26), fill='#e8ecf6', anchor='mm')
    sheet.save(f'{here}/sheets/{t}.jpg', quality=90)
print(len(info), 'pictures')
