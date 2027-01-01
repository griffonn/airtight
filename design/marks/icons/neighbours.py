"""Writes the neighbour marks: the points on top, two rooms below, joined (hatch link) or apart (shared wall, as drawn
by choice of the owner). One file per value the deck uses (src/deck/station). Run in this folder: python3 neighbours.py"""
INK = '#141a26'
DIGITS = {  # strokes in a box 5 wide, 8.6 high
    '1': 'M.8 2L3.2 0V8.6', '2': 'M.2 2C.6-.7 4.8-.7 4.8 2.3C4.8 4.2 2.6 5.6.2 8.6H5',
    '3': 'M.3 1.2C1.6-.6 4.7-.2 4.7 2.1C4.7 3.6 3.5 4.2 2 4.2C3.6 4.2 5 4.9 5 6.4C5 9 1.4 9.3.1 7.4',
    '+': 'M2.8 1.5V7.1M0 4.3H5.6', '-': 'M0 4.3H5.2'}
# Joined: one shape with a double arrow cut out of it. Apart: two plain rooms.
LINKED = ('M1 13H10.5V15.6H13.5V13H23V23H13.5V20.6H10.5V23H1Z'
          'M4 18.1L8 14.8V17H16V14.8L20 18.1L16 21.4V19.2H8V21.4Z')
TOUCH = 'M1 13H9.6V23H1ZM14.4 13H23V23H14.4Z'


def mark(rooms, points):
    sign, digit = ('+' if points > 0 else '-'), str(abs(points))
    left = 12 - (5.6 + 2.8 + 5) / 2
    number = (f'<g fill="none" stroke="{INK}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">'
              f'<path transform="translate({left:.1f} 1.4)" d="{DIGITS[sign]}"/>'
              f'<path transform="translate({left + 8.4:.1f} 1.4)" d="{DIGITS[digit]}"/></g>')
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">{number}'
            f'<path fill="{INK}" fill-rule="evenodd" d="{rooms}"/></svg>\n')


for name, rooms, values in (('link', LINKED, (1, 2, 3)), ('touch', TOUCH, (1, 2, 3, -1, -2))):
    for v in values:
        with open(f'{name}-{"plus" if v > 0 else "minus"}{abs(v)}.svg', 'w') as f:
            f.write(mark(rooms, v))
