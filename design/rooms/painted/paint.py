"""Paints the rooms of rooms.json over their guides with Nano Banana 3, and stops before the budget is passed.
  GAI_API_KEY=... python3 design/rooms/painted/paint.py --only id,id [--note "extra wish"]
Raw pictures go to build/painted/raw/<id>-<n>.png, what each cost to build/painted/costs.jsonl."""
import argparse, base64, io, json, os, threading, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__))
out = f'{os.path.dirname(here)}/build/painted'
# Dollars per million tokens: in, picture out, words and thoughts out. And the size asked for, and what to hold back per running call.
MODELS = {
    'nb3': ('gemini-nano-banana-3', 1.5, 30, 7.5, '2K', .09),
    'nb3-1k': ('gemini-nano-banana-3', 1.5, 30, 7.5, '1K', .07),
    'lite': ('gemini-3.1-flash-lite-image', .25, 30, 1.5, '1K', .04),       # Nano Banana 2 Lite
}
LIMIT = 1.66                          # dollars in all (5 + 2 NIS, with room for the exchange rate)
RATIOS = ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9']
BACK = '#10182a'
STYLE = """Repaint this room of a board game as a beautiful, richly detailed hand-painted illustration.
The setting: a ramshackle, lovable space station of the FUTURE, built from second-hand parts. Cosy, lived-in, funny, a little worn.
It must be unmistakably science fiction at first sight, never an old farm, cellar or workshop on Earth. So at least half of what is seen
is space technology: hull panels with seams and bolts, sleek white and grey modules, glowing status lights and light strips, little holographic
displays (pictograms only), transparent tubes and capsules, robot arms and small maintenance robots, magnetic clamps, pressure tanks,
ribbed hoses, cable trunks, portholes with stars in the back wall. The room's big thing is itself space technology, or an everyday thing absurdly
rebuilt with it. Homely second-hand things are mixed in between.
Style: traditional gouache and ink, like a page of a lavish illustrated children's book: visible brush strokes, slightly uneven
ink lines, varied colour inside every surface, pools of warm lamp light and soft cool shadows. Real materials: scuffed
white enamel, brushed metal, glass, rubber, glowing light, cloth; a little rust; wood only as a rare treat. It must NOT look like a 3D render, plastic, toy, vector or clay.
The room now looks empty. Fill it: large and small things along the walls, in the corners and on the walls, some reaching towards the
middle, in natural irregular groups of different size, so that no large part of the floor is bare.

Keep EXACTLY as in the picture, at the same pixel positions:
- the outline of the room and its walls, the framing, the camera (straight from the front, high above; no other perspective), the dark empty background;
- every white sliding door with cyan light, its position, size and shape, and the space right in front of it free;
- any engine nozzles outside the walls;
- the number in the cream circle, the icon in its circle, and the green or pink plate in the middle (if any): flat, sharp, fully visible, with nothing on them.
Furniture that is there may be replaced by better versions of the same kind, in about the same place.
The room's main colour stays {colour}: walls and floor clearly read as that colour at thumbnail size, with other colours as accents.
Everything dark around the room is outer space, also a dark gap between two arms of a room: it is NOT floor. Leave it dark and empty,
with the same size. Nothing may rise above the back wall into the dark: draw tall things lower. A big thing must fit on the floor that is there; if the room is narrow, lay it along the room or bend it around the corner.
No people. No text or letters or other numbers anywhere. Nothing crosses the outer edge of the walls.

This room: """
COLOUR = {'quarters': 'blue (periwinkle)', 'garden': 'green', 'tank': 'pale sea green / mint', 'engine': 'rust orange', 'reactor': 'lilac purple'}
# For rooms whose text in rooms.json is empty: the name is the brief, the type gives the common mood.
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
    kind, mood = MOOD[room['type']]
    return json.load(open(f'{here}/rooms.json'))[room['id']] or BY_NAME.format(kind=kind, name=room['name'], mood=mood)


TURNED = """The first picture is the floor plan to paint over. The second picture is a finished painting of the SAME room, before the room was turned
{turn}. Paint the first picture so that it is clearly the same room after the turn, in the same hand-painted ink and gouache style,
with the same palette and light.

From the FIRST picture, at exactly its pixel positions: the outline of the room, every wall, every white door with cyan light (no more and no
fewer doors, each facing the way it does there), the number in its circle, the icon in its circle and the green or pink plate, with their
contents unchanged. The dark areas are outer space, also a gap between two arms of the room: leave them dark, empty and the same size.
From the SECOND picture: the things in the room. The same one big thing, the same machines, characters, plants and small things, with the same
design and colours, and as many of them. Ignore its outline, doors and marks.
Arrange those things anew for the turned floor: {sides}. Free floor lies before each door.

The camera did NOT turn. Every thing stands upright, seen from the front and from high above, exactly as in the second picture: plants grow
towards the top of the picture, characters stand on their feet, water falls down, lamps hang from the top, portholes are only in back walls.
Nothing lies on its side or upside down. Nothing rises above the back walls. No people, no text."""
TURN = {
    1: ('a quarter clockwise', 'what stood at the back is now along the right side, the left side came to the back, the right side to the front'),
    2: ('half around', 'what stood at the back is now at the front, what stood left is now right, and the other way round'),
    3: ('a quarter counterclockwise', 'what stood at the back is now along the left side, the right side came to the back, the left side to the front'),
}


def finished(room):
    im = Image.open(f"{here}/sprites/{room['id']}@2x.webp").convert('RGBA')
    flat = Image.new('RGB', im.size, BACK)
    flat.paste(im, mask=im)
    return flat


def paint(room, note, t, model):
    name, cost_in, cost_image, cost_words, size, reserve = MODELS[model]
    global running
    key = room['id'] + (f'-{t}' if t else '')
    with lock:
        if spent() + (running + 1) * reserve > LIMIT:
            return print(key, 'skipped: budget')
        running += 1
    try:
        im = Image.open(f"{out}/sprites/{key}-marked.webp").convert('RGBA')
        ratio, (W, H) = frame(im.width + 40, im.height + 40)
        guide = Image.new('RGB', (W, H), BACK)
        guide.paste(im, ((W - im.width) // 2, (H - im.height) // 2), im)
        pictures = [guide, finished(room)] if t else [guide]
        text = TURNED.format(turn=TURN[t][0], sides=TURN[t][1]) + ('\n' + note if note else '') if t else STYLE.format(colour=COLOUR[room['type']]) + brief(room) + ('\n' + note if note else '')
        body = {'contents': [{'parts': [*map(inline, pictures), {'text': text}]}],
                'generationConfig': {'responseModalities': ['IMAGE'], 'imageConfig': {'aspectRatio': ratio, 'imageSize': size}}}
        req = urllib.request.Request(f'https://generativelanguage.googleapis.com/v1beta/models/{name}:generateContent', json.dumps(body).encode(),
                                     {'Content-Type': 'application/json', 'x-goog-api-key': os.environ['GAI_API_KEY']})
        try:
            res = json.load(urllib.request.urlopen(req, timeout=280))
        except urllib.error.HTTPError as e:
            return print(room['id'], e.code, e.read().decode()[:600])
        u = res['usageMetadata']
        image = sum(d['tokenCount'] for d in u.get('candidatesTokensDetails', []) if d['modality'] == 'IMAGE')
        words = u.get('candidatesTokenCount', 0) - image + u.get('thoughtsTokenCount', 0)
        usd = (u['promptTokenCount'] * cost_in + image * cost_image + words * cost_words) / 1e6
        with lock:
            open(f'{out}/costs.jsonl', 'a').write(json.dumps({'id': key, 'model': name, 'usd': usd, 'usage': u}) + '\n')
        os.makedirs(f'{out}/raw', exist_ok=True)
        pictures = [p['inlineData'] for p in res['candidates'][0].get('content', {}).get('parts', []) if 'inlineData' in p and not p.get('thought')]
        if not pictures:
            return print(room['id'], 'no picture', json.dumps(res)[:400])
        n = next(n for n in range(99) if not os.path.exists(f"{out}/raw/{key}-v{n}.png"))
        got = Image.open(io.BytesIO(base64.b64decode(pictures[-1]['data']))).convert('RGB')
        got.save(f"{out}/raw/{key}-v{n}.png")
        print(f"{key}-v{n} {got.size} {ratio} ${usd:.3f}, in all ${spent():.3f}")
    finally:
        with lock:
            running -= 1


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--only', required=True); ap.add_argument('--note', default='')
    ap.add_argument('--t', default='0', help='1,2,3: turn the finished first orientation (finish.py) by so many quarters')
    ap.add_argument('--model', default='nb3', choices=MODELS)
    arg = ap.parse_args()
    rooms = [r for r in json.load(open(f'{os.path.dirname(here)}/rooms.json')) if r['id'] in arg.only.split(',')]
    with ThreadPoolExecutor(10) as pool:
        list(pool.map(lambda job: paint(job[0], arg.note, job[1], arg.model), [(r, int(t)) for r in rooms for t in arg.t.split(',')]))
