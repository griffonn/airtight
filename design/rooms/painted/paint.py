"""Paints rooms from their names over the plans of top.py with Nano Banana 3, and stops before the budget is passed.
  GAI_API_KEY=... python3 design/rooms/painted/paint.py [id ...]      without ids: every room that has no painting in top/ yet
The newest painting of a room goes to top/<id>.webp, all of them to build/painted/raw-top/, what each cost to build/painted/costs.jsonl.
Look at every painting, and paint those again that moved a wall or door. Extra wishes for a room are in wishes.json."""
import base64, io, json, os, sys, threading, time, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__))
out = f'{os.path.dirname(here)}/build/painted'
MODEL = 'gemini-nano-banana-3'
LIMIT, RESERVE = 13.5, .09             # dollars in all, with what the trials cost; held back per running call
RATIOS = ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9', '4:1', '1:4']
BACK = '#10182a'
STYLE = """Repaint this room of a board game as a beautiful, richly detailed hand-painted illustration.
The setting: a ramshackle, lovable space station of the FUTURE, built from second-hand parts. Cosy, lived-in, funny, a little worn.
It must be unmistakably science fiction at first sight, never an old farm, cellar or workshop on Earth. So at least half of what is seen
is space technology: hull panels with seams and bolts, sleek white and grey modules, glowing status lights and light strips, little holographic
displays (pictograms only), transparent tubes and capsules, robot arms and small maintenance robots, magnetic clamps, pressure tanks,
ribbed hoses, cable trunks, portholes with stars in the walls. The room's big thing is itself space technology, or an everyday thing absurdly
rebuilt with it. Homely second-hand things are mixed in between.
Style: traditional gouache and ink, like a page of a lavish illustrated children's book: visible brush strokes, slightly uneven
ink lines, varied colour inside every surface, pools of warm lamp light and soft cool shadows. Real materials: scuffed
white enamel, brushed metal, glass, rubber, glowing light, cloth; a little rust; wood only as a rare treat. It must NOT look like a 3D render, plastic, toy, vector or clay.
The room now looks empty. Fill it with large and small things in natural irregular groups of different size.

The view: from straight above, with the camera high over the middle of the room, as if its roof were lifted off. ALL walls, at the top, bottom, left
and right alike, lean OUTWARDS: their inner faces are visible on every side, the light top edge of each wall is the outer edge of the picture, and
where the wall meets the floor lies further in. Everything follows the same view: things standing on the floor show mainly their tops, and their
upper ends lean away from the middle towards the nearest wall; things on a wall have their foot towards the middle of the room and their head
towards the outside, so along the bottom wall they are upside down. There is no front side: if the picture is turned a quarter, it must look just as right.
Never show the outside of a wall. Light comes from the lamps in the room, not from one side.

Keep EXACTLY as in the picture, at the same pixel positions:
- the outline of the room, the light top edge of the walls, the line where walls and floor meet, the framing, the dark empty background;
- every sliding door: an opening IN the leaning wall, below its light top edge, narrower at the floor, with a slim frame, a dark leaf with a cyan line, and a cyan
  light strip in the top edge above it. Its position, size and shape stay, nothing overlaps it, and the floor right in front of it is free;
- the scale: a door is just wide enough for one person, size all things by that;
- any engine nozzles outside the walls.
Put the things on and along the walls and in the corners. {middle}
The room's main colour stays {colour}: walls and floor clearly read as that colour at thumbnail size, with other colours as accents.
Everything dark around the room is outer space, also a dark gap between two arms of a room: it is NOT floor. Leave it dark and empty,
with the same size. Nothing may reach over the walls into the dark. A big thing must fit on the floor that is there; if the room is narrow, lay it along the room or bend it around the corner.
No people. No text or letters or other numbers anywhere. Nothing crosses the outer edge of the walls.

This room: """
COLOUR = {'quarters': 'blue (periwinkle)', 'garden': 'green', 'tank': 'pale sea green / mint', 'engine': 'rust orange', 'reactor': 'lilac purple', 'hull': 'cool light grey'}
# The name is the brief, the type gives the common mood.
BY_NAME = """a {kind} called "{name}".
Take the name literally and seriously as the idea of the room, and let it decide everything: what is the one big, surprising, funny
thing that only a room of this name would have? Make that thing large and unmistakable, built into the room, so that someone who sees the
picture could guess the name. Work out every part of the name, its adjective too. Then let the smaller things tell the same story.
A room with another name must not be able to have this picture, so avoid stock clutter that fits any {kind}.
The name itself must not be written anywhere.
What all rooms of this type share, as a mood in the background and not as a list of things to draw: {mood}"""
MOOD = {
    'quarters': ('crew quarters', 'home, sleep and too little privacy; soft cloth, warm small lights, personal treasures.'),
    'garden': ('space station garden', 'damp, fertile and slightly out of control; life pushing through drainage grating, grow lights, drips, '
               'hydroponics, home-made gardening robots. Everything grows in station hardware, not on a lawn or outdoors.'),
    'tank': ('tank room', 'liquid under pressure, barely held in; pipes, gauges, wet tiles, reflections, patches.'),
    'engine': ('engine room', 'heat, noise, grease and misplaced confidence; worn metal, glowing things, tools left where they fell.'),
    'reactor': ('reactor room', 'humming energy nobody quite understands; strange glows, cables, dials, improvised safety.'),
}
# A plate with a bonus or penalty is put in the middle afterwards.
MIDDLE = ("The one big thing stands in the middle; the rest of the floor stays walkable.",
          "The middle of the room stays clear, quiet floor: something will be printed there later. So the one big thing stands against a wall or in a corner.")
HULL = {
    'hub': """the hub, the heart of the station, where all its ways meet: the first module that everything else was bolted to. One big thing:
a round docking and control column with glowing rings and a small holographic model of the station. Round it a few homely traces of the crew.""",
    'corridor': """a plain connecting corridor between rooms, so, other than asked above, it stays QUIET and mostly empty, calmer than any room: hull panels, a
walkway with worn floor markings, handrails, cable trunks and pipes along the walls, small light strips, and at most two or three small funny
things that somebody left there.""",
}
lock, running = threading.Lock(), 0


def inline(im):
    buf = io.BytesIO(); im.save(buf, 'PNG')
    return {'inlineData': {'mimeType': 'image/png', 'data': base64.b64encode(buf.getvalue()).decode()}}


def spent():
    p = f'{out}/costs.jsonl'
    return sum(json.loads(l)['usd'] for l in open(p)) if os.path.exists(p) else 0


def frame(w, h):
    """The ratio that wastes least, and the padded size."""
    def pad(r):
        a, b = map(int, r.split(':'))
        return (w, round(w * b / a)) if w / h > a / b else (round(h * a / b), h)
    r = min(RATIOS, key=lambda r: pad(r)[0] * pad(r)[1])
    return r, pad(r)


def brief(room):
    wishes = json.load(open(f'{here}/wishes.json'))
    if room['type'] == 'hull':
        text = HULL['hub' if room['id'] == 'hub' else 'corridor']
    else:
        kind, mood = MOOD[room['type']]
        text = BY_NAME.format(kind=kind, name=room['name'], mood=mood)
    if len(room['orientations'][0]['cells']) <= 4 and room['type'] != 'hull':
        text += '\nThis room is small: few things, drawn large and clear, rather than many tiny ones.'
    return text + ('\n' + wishes[room['id']] if room['id'] in wishes else '')


def paint(room):
    im = Image.open(f"{out}/top/{room['id']}.png").convert('RGBA')
    _, (W, H) = frame(im.width + 40, im.height + 40)
    guide = Image.new('RGB', (W, H), BACK)
    guide.paste(im, ((W - im.width) // 2, (H - im.height) // 2), im)
    send(room['id'], guide, STYLE.format(colour=COLOUR[room['type']], middle=MIDDLE[bool(room.get('icons')) or room['id'].startswith('corridor')]) + brief(room))


def send(key, guide, text):
    """One paid picture from a picture and words, in the guide's framing."""
    global running
    with lock:
        if spent() + (running + 1) * RESERVE > LIMIT:
            return print(key, 'skipped: budget')
        running += 1
    try:
        W, H = guide.size
        ratio, _ = frame(W, H)
        # As sharp as the guide is enough.
        body = {'contents': [{'parts': [inline(guide), {'text': text}]}],
                'generationConfig': {'responseModalities': ['IMAGE'], 'imageConfig': {'aspectRatio': ratio, 'imageSize': '1K' if W * H < 1.1e6 else '2K'}}}
        req = urllib.request.Request(f'https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent', json.dumps(body).encode(),
                                     {'Content-Type': 'application/json', 'x-goog-api-key': os.environ['GAI_API_KEY']})
        for wait in (10, 25, 0):
            try:
                res = json.load(urllib.request.urlopen(req, timeout=280))
                break
            except urllib.error.HTTPError as e:
                if e.code not in (429, 500, 503) or not wait:
                    return print(key, e.code, e.read().decode()[:400])
                time.sleep(wait)
        u = res['usageMetadata']
        image = sum(d['tokenCount'] for d in u.get('candidatesTokensDetails', []) if d['modality'] == 'IMAGE')
        words = u.get('candidatesTokenCount', 0) - image + u.get('thoughtsTokenCount', 0)
        usd = (u['promptTokenCount'] * 1.5 + image * 30 + words * 7.5) / 1e6
        with lock:
            open(f'{out}/costs.jsonl', 'a').write(json.dumps({'id': key, 'usd': usd, 'usage': u}) + '\n')
        pictures = [p['inlineData'] for p in res['candidates'][0].get('content', {}).get('parts', []) if 'inlineData' in p and not p.get('thought')]
        if not pictures:
            return print(key, 'no picture', json.dumps(res)[:400])
        got = Image.open(io.BytesIO(base64.b64decode(pictures[-1]['data']))).convert('RGB')
        os.makedirs(f'{out}/raw-top', exist_ok=True)
        n = next(n for n in range(99) if not os.path.exists(f'{out}/raw-top/{key}-n{n}.png'))
        got.save(f'{out}/raw-top/{key}-n{n}.png')
        got.save(f'{here}/top/{key}.webp', quality=84)
        print(f'{key}-n{n} {got.size} ${usd:.3f}, in all ${spent():.2f}', flush=True)
    finally:
        with lock:
            running -= 1


if __name__ == '__main__':
    ids = sys.argv[1:]
    rooms = [r for f in ('hull', 'rooms') for r in json.load(open(f'{os.path.dirname(here)}/{f}.json'))]
    rooms = [r for r in rooms if (r['id'] in ids if ids else not os.path.exists(f"{here}/top/{r['id']}.webp"))]
    rooms = [r for r in rooms if os.path.exists(f"{out}/top/{r['id']}.json")]
    with ThreadPoolExecutor(8) as pool:
        list(pool.map(paint, rooms))
