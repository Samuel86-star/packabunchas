"""Check the illustrative states, not the production game or player experience."""
import json
import re
from pathlib import Path

source = Path(__file__).with_name('steps.html').read_text()
data = json.loads(re.search(r'id="pinke-design-data">\s*(.*?)\s*</script>', source, re.S).group(1))


def cells(board, symbol):
    return {(x, y) for y, row in enumerate(board) for x, value in enumerate(row) if value == symbol}


def normalize(points):
    x0, y0 = min(x for x, _ in points), min(y for _, y in points)
    return frozenset((x - x0, y - y0) for x, y in points)


def rotations(shape):
    result = set()
    for _ in range(4):
        result.add(normalize(shape))
        shape = {( -y, x) for x, y in shape}
    return result


def placements(shape, area):
    result = set()
    for rotation in rotations(shape):
        for x in range(4):
            for y in range(4):
                placed = frozenset((x + dx, y + dy) for dx, dy in rotation)
                if placed <= area:
                    result.add(placed)
    return result


edge, middle, turn = data['route']['edge'], data['route']['middle'], data['turn']
l_shape = {(0, 0), (0, 1), (0, 2), (1, 2)}
square = {(0, 0), (1, 0), (0, 1), (1, 1)}
for route in (edge, middle):
    assert len(route[0]['board']) == 4 and all(len(row) == 4 for row in route[0]['board'])
    assert all(len(cells(route[0]['board'], p)) == 4 for p in 'PYCD')
    for p in 'PD':
        assert cells(route[0]['board'], p) == cells(route[1]['board'], p)
    assert not cells(route[1]['board'], 'Y') and not cells(route[1]['board'], 'C')
    assert len(cells(route[1]['board'], '.')) == 8

assert not placements(l_shape, cells(middle[1]['board'], '.')), 'An L unexpectedly fits the bad branch'
assert middle[2]['board'] == middle[0]['board'], 'Rollback must restore the entire state'
for p in 'UV':
    assert normalize(cells(edge[2]['board'], p)) in rotations(l_shape)
assert cells(edge[2]['board'], 'U') | cells(edge[2]['board'], 'V') == cells(edge[1]['board'], '.')
for p in 'PD':
    assert cells(edge[2]['board'], p) == cells(edge[0]['board'], p)
assert len(cells(edge[3]['board'], '.')) == 16

area = {(x, y) for y in range(4) for x in range(3)} - {(0, 3)}
for s in turn:
    assert cells(s['board'], '#') == {(0, 3)}
    if cells(s['board'], 'H'):
        assert len(cells(s['board'], 'H')) == 3
    for p in 'CD':
        if cells(s['board'], p):
            assert normalize(cells(s['board'], p)) == frozenset(square)
assert {(2-y, x) for x, y in cells(turn[1]['board'], 'H')} == cells(turn[2]['board'], 'H')
assert {(x-2, y) for x, y in cells(turn[2]['board'], 'H')} == cells(turn[3]['board'], 'H')
assert not cells(turn[-1]['board'], '.')

# Enumerate terminal tilings: no horizontal heavy bar can finish this board.
solutions = []
for h in placements({(0, 0), (1, 0), (2, 0)}, area):
    remaining = area - h
    for c in placements(square, remaining):
        d = remaining - c
        if normalize(d) == frozenset(square):
            solutions.append((h, c, d))
assert solutions
assert all(len({x for x, _ in h}) == 1 for h, _, _ in solutions)
print('PASS: route branches, persistent passengers, rollback, L impossibility, turn mapping, and complete tilings.')
print(f'P3 terminal tilings: {len(solutions)} labeled solutions; every heavy bar is vertical. No optimal-action claim.')
