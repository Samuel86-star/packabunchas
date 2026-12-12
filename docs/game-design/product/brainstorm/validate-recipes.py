"""Check the GDD's design examples; does not import or validate the game engine."""
from pathlib import Path
import re
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parent
BOARD = {(x, y) for x in range(4) for y in range(4)}
RING = [(0,0),(1,0),(2,0),(3,0),(3,1),(3,2),(3,3),(2,3),(1,3),(0,3),(0,2),(0,1)]
A = {(0,0),(0,1),(0,2),(1,2)}

def turn(cells, clockwise=True):
    return {(3-y,x) if clockwise else (y,3-x) for x,y in cells}

def pivot(cells, m, clockwise=True):
    mx,my = m
    return {(mx-(y-my),my+(x-mx)) if clockwise else (mx+(y-my),my-(x-mx)) for x,y in cells}

def score(m, ms, limit=12):
    assert 8 <= m <= limit and 0 <= ms < 120000
    return 100000 + 1000*(limit-m) + (120000-ms)//1000

assert len(RING) == len(set(RING)) == 12
for i in range(12):
    assert sum(abs(a-b) for a,b in zip(RING[i],RING[(i+1)%12])) == 1
    assert ((i+1)%12-1)%12 == i
assert turn(turn(A),False) == A
rotated = turn(A)
assert rotated == {(3,0),(2,0),(1,0),(1,1)}
goal = RING[(3+1)%12]
assert goal == (3,1) and goal not in rotated and (3,0) in rotated
shifted = {(x,y+1) for x,y in rotated}
assert goal in shifted
pieces = [shifted, {(0,0),(1,0),(2,0),(3,0)}, {(0,1),(0,2),(0,3),(1,3)}, {(2,2),(2,3),(3,2),(3,3)}]
occupied = set()
for piece in pieces:
    assert piece <= BOARD and not piece & occupied
    occupied |= piece
assert occupied == BOARD
cells = A
for _ in range(4):
    cells = turn(cells)
assert cells == A and RING[(3+4)%12] != RING[3]
for _ in range(8):
    cells = turn(cells)
assert cells == A and RING[(3+12)%12] == RING[3]
for a in range(12):
    for b in range(12):
        if a != b:
            assert (a+1)%12 != (b+1)%12

m = (1,1)
assert {(0,1),(1,2),(0,2)} <= A and m not in A
after = pivot(A,m)
assert after == {(2,0),(1,0),(0,0),(0,1)} and after <= BOARD and m not in after
assert {(1,0),(0,1),(0,0)} <= after
assert pivot(after,m,False) == A
assert (2,0) in after and (2,0) not in A  # new blocker rejects pivot
assert {(0,2),(1,2)} <= A-after
assert pivot(turn(A),(2,1)) == turn(pivot(A,m))

assert score(9,75000) == 103045
assert score(10,30000) == 102090
assert score(8,119000) == 104001
assert score(8,119999) > score(9,0)
assert 3*60+3*100+180+300 == 960
assert 60*20+6*40 == 1440
assert 7*2*20 == 280 and 7*(3*20+30) == 630
assert 7*30 == 210 and 7*(30+10) == 280
assert 630-60-100-180 == 290

for svg in (ROOT/'figures').glob('*.svg'):
    ET.parse(svg)
for md in ROOT.glob('*.md'):
    for target in re.findall(r'!?\[[^\]]*\]\(([^)]+)\)',md.read_text()):
        if not target.startswith(('http:','https:','#')):
            assert (md.parent/target.split('#')[0]).exists(), (md.name,target)
text = (ROOT/'gdd.md').read_text()
assert re.findall(r'^\| (D\d\d) ',text,re.M) == [f'D{i:02d}' for i in range(1,25)]
print('PASS: seat coordinates, inverse/period, complete tiling, magnetic pivot/contacts/blocker, scoring, economy, SVG XML, document links, 24 design slots.')
print('Scope: proposal math only; no game engine, full level solving, multiplayer, device or player validation.')
