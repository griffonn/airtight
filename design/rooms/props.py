"""Furniture. Every piece: size (width, depth, height in cells), whether it stands against a wall, and how to draw it.
Pieces face -Y, towards the viewer's left; the placer turns them."""
import math, random
from math import pi, cos, sin

P = {}


def prop(w, d, h, wall=False):
    def keep(f):
        P[f.__name__] = (w, d, h, wall, f)
        return f
    return keep


# ---- quarters
@prop(.5, .8, .28)
def bed(k):
    k.box(0, 0, .03, .48, .78, .1, k.ink)
    k.box(0, 0, .11, .44, .74, .08, 'cream', .03)
    k.box(0, -.12, .13, .47, .5, .09, k.deep, .04)
    k.box(0, -.0, .19, .47, .1, .035, k.light, .015)
    k.box(0, .25, .17, .34, .18, .07, 'white', .035)
    k.box(0, .38, .03, .48, .04, .24, k.ink)


@prop(.5, .8, .3)
def coffin(k):
    k.box(0, 0, .02, .46, .76, .16, 'wood', .02)
    k.box(0, 0, .14, .38, .68, .05, 'cream', .02)
    k.box(0, -.16, .16, .38, .36, .05, k.deep, .025)
    k.box(0, .24, .17, .28, .15, .06, 'white', .03)
    k.box(.24, 0, .1, .03, .76, .2, 'brown', .01)


@prop(.86, .46, .62, True)
def bunk(k):
    for z in (.04, .34):
        k.box(0, 0, z, .84, .42, .06, k.ink)
        k.box(0, 0, z + .05, .8, .38, .05, 'cream', .025)
        k.box(.1, 0, z + .07, .56, .4, .05, k.deep if z < .2 else 'yellow', .025)
        k.box(-.3, 0, z + .09, .14, .28, .05, 'white', .025)
    for x in (-.41, .41):
        for y in (-.2, .2):
            k.cyl(x, y, 0, .02, .6, 'metal')


@prop(.5, .5, .26)
def table(k):
    k.cyl(0, 0, 0, .06, .18, 'steel')
    k.cyl(0, 0, .18, .2, .035, 'cream')
    for i, (x, y) in enumerate(((-.07, .03), (.06, .07), (.03, -.08))):
        k.box(x, y, .215, .07, .1, .008, 'red' if i == 1 else 'white', 0, rz=i)
    for a in (.8, 3.9):
        k.cyl(.23 * cos(a) * 1.0, .23 * sin(a), 0, .065, .11, k.deep)


@prop(.34, .28, .6, True)
def locker(k):
    k.box(0, 0, 0, .32, .26, .58, k.deep)
    for x in (-.08, .08):
        k.box(x, -.13, .03, .14, .02, .52, k.light, .008)
        k.box(x, -.145, .44, .08, .01, .015, k.ink, 0)
        k.box(x, -.145, .4, .08, .01, .015, k.ink, 0)
    k.ball(.02, -.15, .28, .014, 'yellow')


@prop(.24, .24, .6)
def porch_lamp(k):
    k.cyl(0, 0, 0, .09, .03, k.ink)
    k.cyl(0, 0, .03, .018, .42, k.ink)
    k.box(0, 0, .43, .13, .13, .13, 'lamp', .02)
    k.cyl(0, 0, .55, .11, .06, k.ink, r2=.02)


@prop(.76, .36, .36, True)
def sofa(k):
    k.box(0, 0, .03, .74, .34, .13, k.deep, .04)
    k.box(0, .12, .1, .74, .11, .24, k.deep, .05)
    for x in (-.33, .33):
        k.box(x, 0, .08, .1, .34, .16, k.deep, .045)
    for x in (-.13, .13):
        k.box(x, -.04, .14, .25, .24, .07, k.light, .035)
    k.box(.16, .04, .2, .14, .05, .13, 'yellow', .025, rx=-.3)


@prop(.3, .3, .36)
def pot_plant(k):
    k.cyl(0, 0, 0, .07, .13, 'orange', r2=.1)
    for i in range(7):
        k.leaf(0, 0, .13, .09 + .02 * (i % 3), 'leaf' if i % 2 else 'green', i * 2 * pi / 7, .5 + .35 * (i % 2))


@prop(.36, .24, .24)
def suitcase(k):
    k.box(0, 0, 0, .34, .2, .2, 'brown', .03)
    for x in (-.09, .09):
        k.box(x, 0, 0, .03, .21, .205, 'yellow', .005)
    k.ring(0, 0, .2, .045, .012, k.ink, 'y')


@prop(.22, .22, .26)
def teddy(k):
    k.ball(0, 0, .08, .08, 'wood')
    k.ball(0, -.01, .185, .062, 'wood')
    for s in (-1, 1):
        k.ball(s * .045, 0, .235, .024, 'brown')
        k.ball(s * .05, -.07, .03, .03, 'wood')
        k.ball(s * .022, -.06, .2, .008, 'black')
    k.ball(0, -.06, .175, .022, 'cream')


@prop(.4, .36, .44, True)
def washer(k):
    k.box(0, 0, 0, .38, .34, .42, 'white', .03)
    k.cyl(0, -.175, .18, .125, .03, k.ink, axis='y')
    k.cyl(0, -.19, .18, .095, .02, 'water', axis='y')
    k.box(.08, -.172, .35, .14, .01, .035, k.deep, 0)
    k.ball(-.1, -.172, .367, .02, 'red')


@prop(.56, .28, .5, True)
def tv(k):
    k.box(0, 0, 0, .5, .24, .15, 'wood', .02)
    k.box(0, 0, .16, .42, .16, .29, k.ink, .03)
    k.box(0, -.08, .19, .35, .02, .23, 'screen', .01)
    k.cyl(-.05, 0, .44, .008, .12, 'metal')


@prop(.5, .3, .34)
def padded_cube(k):
    k.box(-.1, 0, 0, .27, .27, .27, 'cream', .06)
    k.box(.16, .0, 0, .17, .17, .17, k.light, .045, rz=.4)


# ---- garden
def sprout(k, x, y, z, s=1.0):
    k.cyl(x, y, z, .008, .07 * s, 'lime')
    for a in (.3, .3 + pi):
        k.leaf(x, y, z + .05 * s, .045 * s, 'green', a, .5)


@prop(.78, .3, .26)
def planter(k):
    k.box(0, 0, 0, .76, .28, .12, 'cream', .03)
    k.box(0, 0, .1, .7, .22, .03, k.ink, .01)
    for i in range(4):
        sprout(k, -.255 + i * .17, 0, .12, 1.2)


@prop(.42, .3, .26)
def herb_box(k):
    k.box(0, 0, 0, .4, .28, .12, 'cream', .03)
    k.box(0, 0, .1, .34, .22, .03, k.ink, .01)
    for x in (-.1, .1):
        sprout(k, x, 0, .12, 1.3)


@prop(.36, .36, .62)
def tomatoes(k):
    k.cyl(0, 0, 0, .12, .13, 'orange', r2=.15)
    k.cyl(0, 0, .12, .01, .48, 'wood')
    for i in range(8):
        k.leaf(0, 0, .18 + i * .045, .085, 'leaf' if i % 2 else 'green', i * 2.2, .3)
    for i in range(5):
        a = i * 2.5 + .4
        k.ball(.1 * cos(a), .1 * sin(a), .22 + .07 * i, .038, 'red')


@prop(.42, .42, .34)
def mushrooms(k):
    k.box(0, 0, 0, .38, .3, .08, 'brown', .03)
    for x, y, h, r, m in ((-.07, .03, .17, .115, 'red'), (.1, -.02, .1, .085, 'orange'), (-.02, -.09, .06, .055, 'cream')):
        k.cyl(x, y, .06, .03, h, 'cream')
        k.ball(x, y, .06 + h, r, m, sz=.6)
        for a in (0, 2, 4):
            k.ball(x + r * .55 * cos(a), y + r * .55 * sin(a), .06 + h + r * .46, r * .16, 'white')


@prop(.34, .22, .24)
def watering_can(k):
    k.cyl(-.02, 0, 0, .09, .15, 'yellow')
    k.box(.12, 0, .1, .16, .025, .025, 'yellow', .008, ry=-.6)
    k.ring(-.1, 0, .1, .05, .012, 'yellow', 'y')


@prop(.3, .3, .62)
def grow_lamp(k):
    k.cyl(0, 0, 0, .09, .03, 'dark')
    k.cyl(0, 0, .03, .015, .48, 'metal')
    k.cyl(0, 0, .5, .15, .07, 'dark', r2=.05)
    k.cyl(0, 0, .485, .12, .02, 'grow')
    sprout(k, .05, -.06, .02, 1.6)


@prop(.5, .5, .32)
def compost(k):
    k.ball(0, 0, .02, .22, 'brown', sz=.95)
    k.ball(.1, .06, .02, .14, '#6b4429')
    for x, y, z, m in ((-.05, -.13, .17, 'lime'), (.08, -.1, .16, 'red'), (.02, .0, .22, 'yellow'), (-.13, .02, .16, 'orange')):
        k.box(x, y, z, .06, .04, .02, m, .008, rz=x * 20)
    sprout(k, -.02, .03, .2, 1.1)


@prop(.56, .24, .6, True)
def algae(k):
    k.box(0, 0, 0, .54, .22, .07, 'dark')
    for i in range(3):
        k.cyl(-.17 + i * .17, 0, .07, .065, .42, 'glow' if i % 2 else 'lime')
        k.cyl(-.17 + i * .17, 0, .48, .072, .05, 'metal')


@prop(.8, .2, .6, True)
def trellis(k):
    k.box(0, 0, 0, .78, .18, .12, 'wood', .02)
    for i in range(4):
        k.cyl(-.3 + i * .2, .03, .1, .01, .48, 'cream')
        for j in range(4):
            k.leaf(-.3 + i * .2, 0, .15 + j * .1, .06, 'leaf' if (i + j) % 2 else 'lime', -pi / 2 + (1 if j % 2 else -1) * .9, .2)
    k.box(0, .03, .5, .7, .015, .015, 'cream', 0)


@prop(.8, .6, .2)
def rice(k):
    k.box(0, 0, 0, .78, .58, .07, 'wood', .02)
    k.box(0, 0, .05, .7, .5, .025, 'water', .0)
    for i in range(4):
        for j in range(3):
            for a in (-.35, 0, .35):
                k.box(-.24 + i * .16 + a * .05, -.15 + j * .15, .06, .012, .012, .12, 'lime', 0, ry=a)


@prop(.22, .22, .38)
def gnome(k):
    k.cyl(0, 0, 0, .075, .15, 'blue', r2=.05)
    k.ball(0, 0, .18, .05, 'pink')
    k.ball(0, -.03, .15, .05, 'white', sz=1.1)
    k.cyl(0, 0, .2, .06, .16, 'red', r2=.002)


@prop(.5, .5, .42)
def bush(k):
    k.cyl(0, 0, 0, .13, .12, 'cream', r2=.16)
    k.ball(0, 0, .22, .15, 'leaf')
    for i in range(7):
        a = i * 0.9
        k.ball(.11 * cos(a), .11 * sin(a), .2 + .03 * (i % 4), .075, 'green' if i % 2 else 'leaf')
    k.ball(.05, -.14, .25, .025, 'grow'); k.ball(-.1, -.1, .3, .025, 'yellow')


# ---- tank
@prop(.36, .36, .42)
def barrel(k):
    k.cyl(0, 0, 0, .155, .38, k.deep)
    for z in (.03, .18, .33):
        k.ring(0, 0, z, .155, .014, k.ink)
    k.cyl(0, 0, .38, .03, .03, 'yellow')


@prop(.26, .26, .6)
def gas_bottle(k):
    k.cyl(0, 0, 0, .1, .4, 'teal')
    k.ball(0, 0, .4, .098, 'teal', sz=.7)
    k.cyl(0, 0, .45, .028, .06, 'metal')
    k.ring(0, 0, .52, .045, .012, 'red')
    k.ring(0, 0, .28, .1, .012, 'cream')


@prop(.6, .26, .52, True)
def valve(k):
    k.cyl(0, .03, .22, .05, .58, 'metal', axis='x')
    for x in (-.2, .2):
        k.cyl(x, .03, .22, .075, .05, k.deep, axis='x')
        k.cyl(x, .03, 0, .04, .2, 'metal')
    k.cyl(0, -.04, .22, .015, .12, 'steel', axis='y')
    k.ring(0, -.1, .22, .1, .018, 'red', 'y')
    for a in (0, pi / 3, 2 * pi / 3):
        k.box(0, -.1, .212, .19, .016, .016, 'red', 0, ry=a)
    k.cyl(0, .03, .26, .02, .12, 'metal')
    k.cyl(0, 0, .42, .06, .03, 'white', axis='y')


@prop(.24, .24, .2)
def duck(k):
    k.ball(0, 0, .065, .085, 'yellow', sx=1, sy=1.2, sz=.8)
    k.ball(0, -.05, .15, .05, 'yellow')
    k.ball(0, -.1, .145, .02, 'orange', sz=.5)
    for s in (-1, 1):
        k.ball(s * .025, -.09, .165, .008, 'black')


@prop(.34, .34, .44)
def pickle_jar(k):
    k.cyl(0, 0, 0, .145, .32, 'jar')
    for i in range(5):
        a = i * 1.26 - 1.5
        k.ball(.12 * cos(a), .12 * sin(a), .14 + .04 * (i % 3), .036, 'pickle', sz=2.4)
    k.cyl(0, 0, .32, .13, .07, 'yellow')


@prop(.56, .36, .38)
def pump(k):
    k.box(0, 0, 0, .52, .32, .05, 'dark')
    k.cyl(-.08, 0, .18, .11, .28, k.deep, axis='x')
    k.cyl(.16, 0, .18, .13, .1, 'metal', axis='x')
    k.cyl(.16, 0, .25, .045, .12, 'metal')
    k.cyl(-.08, 0, .27, .03, .05, 'red')


@prop(.9, .9, .6)
def vat(k):
    k.cyl(0, 0, 0, .42, .36, k.deep)
    for z in (.05, .31):
        k.ring(0, 0, z, .42, .02, k.ink)
    k.cyl(0, 0, .355, .38, .02, 'water')
    k.ring(0, 0, .37, .4, .025, 'metal')
    duck_at(k, .1, -.08, .36)


def duck_at(k, x, y, z):
    k.ball(x, y, z + .04, .07, 'yellow', sy=1.2, sz=.8)
    k.ball(x, y - .045, z + .11, .042, 'yellow')
    k.ball(x, y - .088, z + .105, .016, 'orange', sz=.5)


@prop(.8, .8, .16)
def pool(k):
    k.ring(0, 0, .05, .34, .05, 'cream')
    k.cyl(0, 0, .0, .33, .06, 'water')
    duck_at(k, .08, 0, .05)


@prop(.5, .3, .34)
def thermos(k):
    k.cyl(0, 0, .13, .12, .34, 'red', axis='x')
    k.cyl(.2, 0, .13, .09, .09, 'cream', axis='x')
    k.cyl(-.19, 0, .13, .122, .04, 'metal', axis='x')


@prop(.4, .3, .3)
def gravy(k):
    k.ball(0, 0, .15, .15, 'white', sx=1.15, sz=.75)
    k.cyl(0, 0, .2, .13, .02, 'brown')
    k.cyl(0, 0, 0, .09, .05, 'white')
    k.ring(-.17, 0, .17, .05, .015, 'white', 'y')


@prop(.34, .2, .6, True)
def ladder(k):
    for x in (-.13, .13):
        k.box(x, 0, 0, .03, .04, .6, 'yellow', .008)
    for i in range(5):
        k.box(0, 0, .08 + i * .11, .25, .03, .025, 'yellow', .006)


# ---- engine
@prop(.62, .46, .46)
def motor(k):
    k.box(0, 0, 0, .58, .36, .06, 'dark')
    k.box(0, 0, .06, .5, .3, .18, 'steel', .03)
    for x in (-.16, 0, .16):
        k.cyl(x, 0, .23, .065, .14, 'metal')
        k.cyl(x, 0, .36, .03, .05, 'red')
    for i in range(4):
        k.box(-.18 + i * .12, -.16, .09, .05, .02, .12, 'dark', .005)


@prop(.3, .2, .34)
def fuel_can(k):
    k.box(0, 0, 0, .26, .15, .25, 'red', .03)
    k.box(0, -.075, .05, .14, .012, .14, 'yellow', .005)
    k.box(-.03, 0, .27, .14, .03, .025, 'red', .01)
    k.cyl(.09, 0, .24, .025, .07, 'dark')


@prop(.36, .22, .24)
def toolbox(k):
    k.box(0, 0, 0, .34, .18, .12, 'blue', .02)
    k.box(0, 0, .11, .32, .16, .04, 'dark', .01)
    k.ring(0, 0, .14, .07, .013, 'metal', 'y', arc=.5)
    k.box(.02, -.03, .14, .22, .03, .02, 'metal', .006, rz=.3)


@prop(.54, .22, .56, True)
def fan(k):
    k.box(0, .03, 0, .52, .14, .53, 'dark', .03)
    k.cyl(0, -.045, .265, .21, .02, 'black', axis='y')
    k.ring(0, -.06, .265, .21, .02, 'metal', 'y')
    for i in range(5):
        a = i * 2 * pi / 5
        k.box(.1 * cos(a), -.06, .25 + .1 * sin(a), .17, .02, .055, 'yellow', .01, ry=-a)
    k.ball(0, -.07, .265, .04, 'metal')


@prop(.5, .4, .14)
def gears(k):
    for x, y, r, m in ((-.09, .02, .13, 'copper'), (.14, -.04, .085, 'metal')):
        k.cyl(x, y, .01, r, .06, m)
        n = 10 if r > .1 else 7
        for i in range(n):
            a = i * 2 * pi / n
            k.box(x + (r + .01) * cos(a), y + (r + .01) * sin(a), .01, .045, .04, .06, m, .006, rz=a)
        k.cyl(x, y, .07, r * .3, .02, 'dark')


@prop(.38, .38, .26)
def tyres(k):
    for z in (.06, .17):
        k.ring(0, 0, z, .12, .057, 'rubber')
    k.cyl(0, 0, .0, .09, .1, 'metal')


@prop(.5, .86, .5)
def turbine(k):
    for y in (-.25, .25):
        k.box(0, y, 0, .36, .07, .12, 'dark')
    k.cyl(0, 0, .25, .19, .74, k.light, axis='y')
    for y in (-.3, 0, .3):
        k.cyl(0, y, .25, .205, .05, 'steel', axis='y')
    k.cyl(0, -.38, .25, .15, .03, 'black', axis='y')
    k.ring(0, -.39, .25, .17, .03, 'metal', 'y')
    k.ball(0, -.4, .25, .05, 'yellow')


@prop(.24, .24, .32)
def cone(k):
    k.box(0, 0, 0, .21, .21, .025, 'orange', .01)
    k.cyl(0, 0, .02, .085, .11, 'orange', r2=.055)
    k.cyl(0, 0, .13, .054, .06, 'white', r2=.036)
    k.cyl(0, 0, .19, .035, .09, 'orange', r2=.012)


@prop(.34, .34, .62)
def stovepipe(k):
    k.box(0, 0, 0, .3, .3, .22, 'dark', .03)
    k.box(0, -.15, .05, .16, .02, .11, 'flame', .01)
    k.cyl(0, .03, .22, .055, .32, 'black')
    k.cyl(0, .03, .54, .09, .05, 'black', r2=.02)


@prop(.24, .24, .58)
def spray(k):
    k.cyl(0, 0, 0, .1, .38, 'yellow')
    k.cyl(0, 0, .12, .102, .12, 'red')
    k.cyl(0, 0, .38, .1, .05, 'metal', r2=.04)
    k.cyl(0, 0, .43, .035, .07, 'white')


@prop(.28, .28, .6)
def bottle(k):
    k.cyl(0, 0, .08, .095, .3, 'glow')
    k.cyl(0, 0, .38, .095, .1, 'glow', r2=.035)
    k.cyl(0, 0, .48, .04, .05, 'red')
    for i in range(3):
        k.box(.11 * cos(i * 2.1), .11 * sin(i * 2.1), .0, .08, .015, .16, 'red', .005, rz=i * 2.1)


@prop(.46, .3, .6)
def boosters(k):
    for x in (-.11, .11):
        k.cyl(x, 0, .05, .095, .38, 'cream')
        k.cyl(x, 0, .43, .095, .13, 'red', r2=.01)
        k.cyl(x, 0, 0, .08, .06, 'dark', r2=.05)
    for z, m in ((.16, 'green'), (.32, 'blue')):
        k.box(0, 0, z, .43, .21, .025, m, .01)


@prop(.5, .5, .5)
def funnel(k):
    k.cyl(0, 0, 0, .05, .18, 'metal')
    k.cyl(0, 0, .17, .05, .2, 'metal', r2=.21)
    k.ring(0, 0, .375, .21, .018, 'steel')
    k.cyl(0, 0, .36, .19, .01, 'flame')
    k.cyl(0, 0, 0, .12, .03, 'dark')


@prop(.5, .3, .36)
def leaf_blower(k):
    k.box(-.1, 0, .03, .22, .2, .22, 'green', .05)
    k.cyl(.12, 0, .12, .045, .3, 'dark', axis='x')
    k.cyl(.26, 0, .12, .065, .06, 'dark', axis='x')
    k.ring(-.1, 0, .26, .06, .016, 'dark', 'y')


# ---- reactor
@prop(.5, .5, .6)
def core(k):
    k.cyl(0, 0, 0, .21, .08, k.ink)
    k.cyl(0, 0, .08, .12, .38, 'glow')
    for i in range(4):
        a = pi / 4 + i * pi / 2
        k.box(.16 * cos(a), .16 * sin(a), .05, .04, .04, .44, k.deep, .01, rz=a)
    k.cyl(0, 0, .47, .2, .07, k.ink)
    k.ring(0, 0, .28, .17, .018, 'metal')


@prop(1.3, 1.3, .6)
def tokamak(k):
    k.cyl(0, 0, 0, .58, .05, k.ink)
    k.ring(0, 0, .22, .4, .13, 'violet', seg=48)
    for i in range(8):
        a = i * pi / 4
        k.box(.4 * cos(a), .4 * sin(a), .04, .32, .07, .36, k.deep, .04, rz=a)
    k.cyl(0, 0, .04, .13, .46, 'metal')
    k.cyl(0, 0, .5, .09, .05, 'glow')


@prop(.46, .3, .4)
def battery(k):
    k.box(0, 0, 0, .42, .26, .27, k.ink, .025)
    k.box(0, 0, .2, .425, .265, .05, 'yellow', .01)
    for x, m in ((-.12, 'red'), (.12, 'metal')):
        k.cyl(x, 0, .27, .04, .05, m)
    k.ring(-.02, 0, .29, .11, .014, 'red', 'y', arc=.5)


@prop(.34, .34, .5)
def coil(k):
    k.cyl(0, 0, 0, .14, .06, k.ink)
    k.cyl(0, 0, .06, .05, .3, 'cream')
    for i in range(6):
        k.ring(0, 0, .1 + i * .045, .075, .02, 'copper')
    k.ball(0, 0, .42, .07, 'violet')


@prop(.6, .32, .5, True)
def console(k):
    k.box(0, .05, 0, .56, .2, .22, k.deep, .02)
    k.box(0, -.02, .2, .56, .26, .04, k.ink, .01, rx=.35)
    for i, m in enumerate(('red', 'yellow', 'glow', 'red')):
        k.ball(-.18 + i * .12, -.06, .235, .022, m)
    k.box(0, .11, .24, .46, .05, .24, k.ink, .02)
    k.box(0, .08, .27, .4, .01, .18, 'screen', 0)


@prop(.5, .5, .44)
def rods(k):
    k.box(0, 0, 0, .44, .44, .1, k.ink, .02)
    for i in range(3):
        for j in range(3):
            if (i + j) % 4 != 3:
                k.cyl(-.13 + i * .13, -.13 + j * .13, .1, .036, .2 + .05 * ((i * j + i) % 3), 'glow' if (i + j) % 2 == 0 else 'metal')


@prop(.34, .34, .4)
def waste(k):
    k.cyl(0, 0, 0, .14, .34, 'yellow')
    for z in (.03, .31):
        k.ring(0, 0, z, .14, .013, 'dark')
    k.cyl(0, 0, .12, .143, .1, 'dark')
    k.ball(.06, -.04, .34, .06, 'glow', sz=.6)
    k.ball(.13, -.08, .22, .035, 'glow', sz=2.2)


@prop(.5, .24, .5)
def magnet(k):
    k.ring(0, 0, .2, .15, .055, 'red', 'y', arc=.5, start=pi)
    for x in (-.15, .15):
        k.cyl(x, 0, .2, .055, .13, 'red')
        k.cyl(x, 0, .33, .057, .08, 'metal')
    k.box(0, 0, 0, .3, .16, .06, k.ink)


@prop(.72, .24, .14)
def power_strip(k):
    k.box(0, 0, 0, .66, .17, .07, 'cream', .025)
    for i in range(4):
        k.box(-.21 + i * .14, 0, .07, .08, .1, .05 if i % 2 else .006, 'dark' if i % 2 else 'steel', .01)
    k.box(.29, 0, .065, .04, .08, .02, 'red', .005)


@prop(.74, .2, .5, True)
def radiator(k):
    for i in range(6):
        k.box(-.28 + i * .112, 0, .04, .085, .12, .4, 'cream', .035)
    for z in (.08, .36):
        k.cyl(0, 0, z, .025, .7, 'metal', axis='x')
    k.ring(.34, -.05, .12, .04, .012, 'red', 'y')


@prop(.62, .26, .3)
def fuse(k):
    for x in (-.24, .24):
        k.box(x, 0, 0, .06, .2, .1, 'dark')
        k.cyl(x, 0, .15, .085, .1, 'copper', axis='x')
    k.cyl(0, 0, .15, .07, .4, 'cream', axis='x')
    k.cyl(0, 0, .15, .072, .12, 'black', axis='x')


@prop(.7, .22, .36)
def truss(k):
    for y in (-.07, .07):
        for z in (.02, .26):
            k.box(0, y, z, .68, .03, .03, 'metal', .006)
    for i in range(4):
        k.box(-.25 + i * .165, -.07, .14, .26, .02, .02, 'steel', 0, ry=(1 if i % 2 else -1) * .95)
        k.box(-.33 + i * .22, 0, .02, .03, .16, .27, 'metal', .006)


@prop(.44, .44, .5)
def cooker(k):
    k.cyl(0, 0, .03, .18, .26, 'metal')
    k.cyl(0, 0, .28, .185, .04, 'steel')
    k.ball(0, 0, .31, .16, 'metal', sz=.5)
    k.cyl(0, 0, .38, .02, .06, 'red')
    for x in (-.2, .2):
        k.box(x, 0, .22, .09, .07, .03, 'dark', .01)


@prop(.34, .2, .5, True)
def crate_stack(k):
    k.box(0, 0, 0, .3, .18, .22, 'wood', .015)
    k.box(.02, 0, .22, .22, .16, .18, 'brown', .015)


@prop(.34, .34, .3)
def crate(k):
    k.box(0, 0, 0, .29, .29, .26, 'wood', .015)
    for z in (.02, .2):
        k.box(0, 0, z, .3, .3, .035, 'brown', .005)


@prop(.3, .24, .22)
def doorstop(k):
    k.box(0, 0, .03, .28, .16, .06, 'yellow', .01, ry=-.3)
    k.box(.03, 0, 0, .2, .16, .06, 'yellow', .01)


# Which furniture each room gets, most telling first. What does not fit beside the signs is left out.
ROOMS = {
    'coffin-bunk': ['coffin', 'suitcase', 'teddy'],
    'leaky-crew-can': ['bed', 'duck'],
    'four-bed-closet': ['bed', 'bed', 'bunk', 'teddy'],
    'night-shift-tube': ['bed', 'porch_lamp', 'suitcase'],
    'porch-light-cabin': ['porch_lamp', 'bed', 'pot_plant'],
    'timeshare-duplex': ['bed', 'table', 'suitcase', 'suitcase'],
    'secondhand-capsule': ['bed', 'sofa', 'suitcase', 'pot_plant'],
    'split-level-sublet': ['bed', 'bed', 'tv', 'locker', 'pot_plant'],
    'padded-panic-cube': ['padded_cube', 'teddy', 'bed'],
    'two-bad-neighbours': ['bed', 'bed', 'locker', 'tv'],
    'porthole-rotunda': ['table', 'bed', 'pot_plant'],
    'overbooked-barracks': ['bed', 'bed', 'bed', 'bunk', 'bunk', 'suitcase', 'suitcase'],
    'recalled-sleep-drum': ['bed', 'bed', 'washer', 'teddy'],
    'condemned-longhouse': ['bunk', 'table', 'bed', 'sofa', 'porch_lamp', 'locker', 'suitcase'],
    'bulk-discount-bunkhouse': ['bunk', 'bunk', 'bed', 'bed', 'table', 'washer', 'locker', 'pot_plant', 'teddy'],
    'mouldy-window-box': ['herb_box', 'watering_can'],
    'dripping-herb-gutter': ['planter', 'watering_can'],
    'suspicious-corner-planter': ['mushrooms', 'gnome'],
    'tomato-tunnel': ['tomatoes', 'tomatoes', 'watering_can'],
    'cracked-cupola': ['bush', 'watering_can'],
    'long-bean-trellis': ['trellis', 'trellis', 'watering_can', 'herb_box'],
    'bent-croquet-hoop': ['planter', 'bush', 'gnome'],
    'weedy-courtyard': ['bush', 'bush', 'gnome', 'watering_can'],
    'overgrown-atrium': ['bush', 'tomatoes', 'bush', 'grow_lamp', 'planter'],
    'slumping-compost-heap': ['compost', 'compost', 'watering_can', 'gnome'],
    'bruised-grow-dome': ['grow_lamp', 'planter', 'tomatoes'],
    'algae-horseshoe': ['algae', 'algae', 'planter', 'algae', 'watering_can'],
    'oval-mushroom-orbit': ['mushrooms', 'mushrooms', 'mushrooms', 'grow_lamp'],
    'kudzu-containment-dome': ['bush', 'trellis', 'bush', 'grow_lamp', 'gnome'],
    'leaky-rice-paddy': ['rice', 'rice', 'rice', 'watering_can', 'grow_lamp', 'rice', 'gnome'],
    'expired-oxygen': ['gas_bottle', 'gas_bottle'],
    'pickle-barrel': ['pickle_jar', 'barrel'],
    'discount-hydrazine': ['gas_bottle', 'barrel', 'gas_bottle'],
    'the-sloshing-wedge': ['duck', 'valve', 'barrel'],
    'dented-thermos': ['thermos', 'barrel', 'duck'],
    'leftover-gravy-boat': ['gravy', 'valve', 'barrel'],
    'lucky-horseshoe-sump': ['pump', 'valve', 'duck', 'barrel'],
    'salami-casing': ['pump', 'barrel', 'valve', 'gas_bottle'],
    'septic-cube': ['vat', 'valve', 'pump', 'ladder'],
    'bulging-bladder': ['vat', 'pump', 'valve', 'duck', 'barrel'],
    'surplus-pressure-cooker': ['cooker', 'valve', 'duck', 'barrel'],
    'bulk-slurry-drum': ['vat', 'pump', 'valve', 'barrel'],
    'double-wide-slosh': ['vat', 'pool', 'pump', 'valve', 'ladder', 'gas_bottle', 'barrel'],
    'condemned-grain-silo': ['vat', 'crate', 'ladder', 'crate', 'valve', 'barrel'],
    'the-mother-load': ['vat', 'vat', 'pump', 'valve', 'valve', 'pool', 'ladder', 'gas_bottle', 'barrel', 'barrel'],
    'aerosol-thruster': ['spray'],
    'bottle-rocket': ['bottle', 'cone'],
    'lit-stovepipe': ['stovepipe', 'fuel_can', 'cone'],
    'two-stroke-wonder': ['motor', 'fuel_can'],
    'bungee-corded-boosters': ['boosters', 'toolbox'],
    'dented-funnel': ['funnel', 'toolbox', 'cone'],
    'leaf-blower-modified': ['leaf_blower', 'fuel_can', 'motor'],
    'muffler-no-warranty': ['turbine', 'toolbox', 'tyres'],
    'surplus-nose-cone': ['cone', 'motor', 'toolbox', 'cone'],
    'rusty-afterburner': ['turbine', 'gears', 'fuel_can', 'fan'],
    'long-haul-clunker': ['motor', 'tyres', 'fan', 'toolbox', 'turbine'],
    'tapered-regret': ['turbine', 'gears', 'fan', 'cone'],
    'big-bad-backfire': ['turbine', 'motor', 'fuel_can', 'fan', 'tyres'],
    'overdue-freight-pusher': ['turbine', 'crate', 'crate', 'motor', 'fan', 'toolbox', 'tyres'],
    'salvaged-booster-block': ['turbine', 'turbine', 'boosters', 'fan', 'gears', 'fuel_can', 'motor', 'cone'],
    'jump-started-battery': ['battery', 'waste'],
    'blown-fuse': ['fuse'],
    'salvaged-truss': ['truss', 'battery'],
    'chipped-doorstop': ['doorstop', 'coil'],
    'daisy-chained-power-strip': ['power_strip', 'battery', 'power_strip'],
    'horseshoe-magnet': ['magnet', 'coil', 'waste'],
    'spent-fuel-rack': ['rods', 'rods', 'waste', 'console'],
    'extension-cord-junction': ['power_strip', 'coil', 'console', 'power_strip'],
    'secondhand-pyramid': ['core', 'console', 'waste', 'coil'],
    'overwound-electromagnet': ['coil', 'magnet', 'coil', 'console'],
    'dented-pressure-cooker': ['cooker', 'core', 'console', 'waste'],
    'bargain-bin-tokamak': ['tokamak', 'console', 'coil', 'coil', 'waste'],
    'gold-foil-drum': ['core', 'rods', 'console', 'battery', 'coil'],
    'leaky-radiator': ['radiator', 'core', 'radiator', 'console', 'waste', 'battery'],
    'mostly-international-station': ['tokamak', 'console', 'rods', 'radiator', 'battery', 'waste', 'truss'],
}
