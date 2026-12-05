#!/usr/bin/env python3
"""Audit the production J01–J30 cuts and phone-scale paintings. Python 3, Pillow, NumPy."""

import argparse
import csv
import hashlib
import json
import math
import platform
import re
from collections import Counter, defaultdict
from itertools import combinations
from pathlib import Path
from statistics import mean

import numpy as np
import PIL
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / 'godot/assets/chart-play'
FIXTURE = ROOT / 'godot/tests/fixtures/stage1-chart.json'
SIDES = ('top', 'right', 'bottom', 'left')
CONFUSION = 0.80
TRAP = 0.85


def sha256(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def load_production():
    catalog_file = ASSETS / 'catalog.tres'
    header, delimiter, payload = catalog_file.read_text().partition('\ndata = ')
    if not delimiter or 'type="JSON"' not in header:
        raise ValueError('Expected a Godot JSON resource in catalog.tres')
    catalog = json.loads(payload)
    levels = catalog['puzzles']
    fixtures = json.loads(FIXTURE.read_text())['isolated']
    ids = {f'J{i:02}' for i in range(1, 31)}
    if set(levels) != ids or len(fixtures) != 30 or {f['level']['id'] for f in fixtures} != ids:
        raise ValueError('Production and fixture must each contain J01–J30 exactly once')
    for record in fixtures:
        fixture = record['level']
        key = fixture['id']
        level = levels[key]
        rules = {k: v for k, v in level.items() if k not in ('imageSha256', 'cutSha256')}
        rules['image'] = None  # Fixture is deliberately texture-free.
        if fixture != rules:
            raise ValueError(f'{key}: fixture differs beyond the three production art fields')
        if (
            level['image'] != f'{key.lower()}.png'
            or sha256(ASSETS / level['image']) != level['imageSha256']
        ):
            raise ValueError(f'{key}: production PNG name or SHA-256 mismatch')
        validate_grid(level)
    provenance = {
        'catalog_sha256': sha256(catalog_file),
        'fixture_sha256': sha256(FIXTURE),
        'fixture_exceptions': ['image (null in fixture)', 'imageSha256', 'cutSha256'],
        'python': platform.python_version(),
        'pillow': PIL.__version__,
        'numpy': np.__version__,
    }
    return [levels[key] for key in sorted(ids)], provenance


def signature(piece):
    return tuple(piece['edges'][side] for side in SIDES)


def validate_grid(level):
    rows, cols = level['rows'], level['cols']
    pieces = {(p['row'], p['col']): p for p in level['pieces']}
    ids = {p['id'] for p in pieces.values()}
    pending, fixed = level['trayOrder'], level['preset']
    if (
        len(level['pieces']) != rows * cols
        or len(ids) != rows * cols
        or level['pageSize'] != 3
        or set(pending).intersection(fixed)
        or set(pending).union(fixed) != ids
        or len(pending) + len(fixed) != len(ids)
        or not pending
    ):
        raise ValueError(f"{level['id']}: invalid grid, preset or tray permutation")
    for row in range(rows):
        for col in range(cols):
            p = pieces[row, col]
            edges = signature(p)
            if p['initialTurn'] not in range(4) or (p['id'] in fixed and p['initialTurn'] != 0):
                raise ValueError(f"{p['id']}: invalid initial orientation")
            for side, (dr, dc) in enumerate(((-1, 0), (0, 1), (1, 0), (0, -1))):
                neighbor = pieces.get((row + dr, col + dc))
                if neighbor is None:
                    valid = edges[side] == 0
                else:
                    valid = edges[side] in (-1, 1) and edges[side] == -signature(neighbor)[(side + 2) % 4]
                if not valid:
                    raise ValueError(f"{p['id']} {SIDES[side]}: invalid contour")


def turn_signature(edges, clockwise):
    n = clockwise % 4
    return edges[-n:] + edges[:-n]


def matching_slots(edges, empty_slots, turns):
    """Each slot is counted once, even when several orientations fit it."""
    matches = {}
    for slot, target in empty_slots.items():
        orientations = [t for t in turns if turn_signature(edges, t) == target]
        if orientations:
            matches[slot] = orientations
    return matches


def analyze_level(level, features, seams, plan):
    ids = level['trayOrder']
    m = len(ids)
    pieces = {p['id']: p for p in level['pieces']}
    empty = {key: signature(pieces[key]) for key in ids}
    angles = Counter(pieces[key]['initialTurn'] for key in ids)
    turns = range(4) if angles[0] < m else [0]
    matches = {key: matching_slots(edges, empty, turns) for key, edges in empty.items()}
    # Counterfactual: keep only the locations of the flat frame edges.
    frame_only = {key: tuple(edge == 0 for edge in edges) for key, edges in empty.items()}
    # Distinguish a unique destination from a unique (destination, orientation).
    stats = {
        key: {
            'id': key,
            'preset': key in level['preset'],
            'edges': list(signature(p)),
            'initial_degrees': 90 * p['initialTurn'],
            **{k: v for k, v in features[key].items() if not k.startswith('_') and k != 'image'},
        }
        for key, p in pieces.items()
    }
    for key in ids:
        slots = matches[key]
        stats[key].update(
            k=len(slots),
            frame_only_k=len(matching_slots(frame_only[key], frame_only, turns)),
            states=sum(map(len, slots.values())),
            A=0.0,
            slots={s: [90 * q for q in qs] for s, qs in slots.items()},
        )
    pairs, confusions = [], []
    for a, b in combinations(ids, 2):
        allowed = matches[a].get(b, [])
        # All pairs have a reference score; only same-slot-signature orientations can add ambiguity.
        scores = {0: similarity(features[a], features[b], 0)}
        for q in sorted(set(allowed) - {0}):
            scores[q * 90] = (
                similarity(features[a], features[b], q) + similarity(features[b], features[a], -q)
            ) / 2
        best = max(allowed, key=lambda q: scores[q * 90]) if allowed else None
        score = scores[best * 90] if allowed else None
        pair = {
            'a': a,
            'b': b,
            'best_degrees': None if best is None else 90 * best,
            'compatible_similarity': score,
            'scores': scores,
        }
        pairs.append(pair)
        if score is not None:
            # Symmetric comparison under rigid rotation; the true slot contributes zero distractors.
            stats[a]['A'] += score
            stats[b]['A'] += score
            if score > CONFUSION:
                confusions.append(pair)
    traps, fixed_traps, self_scores = [], [], []
    for key, p in pieces.items():
        for q in range(1, 4):
            fit = turn_signature(signature(p), q) == signature(p)
            score = similarity(features[key], features[key], q)
            sample = {'id': key, 'degrees': 90 * q, 'similarity': score, 'fits': fit}
            self_scores.append(sample)
            if fit and score > TRAP:
                (fixed_traps if stats[key]['preset'] else traps).append(sample)
    pair_index = {frozenset((p['a'], p['b'])): p for p in pairs}
    design_pairs = []
    for group in plan['staging']['confusionGroups']:
        for local_a, local_b in combinations(group['pieces'], 2):
            a, b = (f"{level['id']}-{suffix}" for suffix in (local_a, local_b))
            pair = pair_index.get(frozenset((a, b)))
            status = (
                'preset'
                if pair is None
                else 'compatible'
                if pair['best_degrees'] is not None
                else 'different_contours'
            )
            design_pairs.append(
                {
                    'a': a,
                    'b': b,
                    'status': status,
                    'frame_compatible_degrees': [
                        90 * q
                        for q in turns
                        if (
                            a in frame_only
                            and b in frame_only
                            and turn_signature(frame_only[a], q) == frame_only[b]
                        )
                    ],
                    'compatible_similarity': pair['compatible_similarity'] if pair else None,
                    'intended_confusion': group['confusion'],
                    'intended_evidence': group['evidence'],
                }
            )
    loose = [stats[key] for key in ids]
    min_loose = min(loose, key=lambda p: p['I'])
    open_data = opening_audit(level, features, plan, pairs)
    return {
        'id': level['id'],
        'title': level['title'],
        'rows': level['rows'],
        'cols': level['cols'],
        'N': len(stats),
        'P': len(level['preset']),
        'M': m,
        'Q': math.ceil(m / 3),
        'R': m - angles[0],
        'n90': angles[1],
        'n180': angles[2],
        'n270': angles[3],
        'W_R': (2 * angles[1] + 1.5 * angles[2] + angles[3]) / m,
        'image_sha256': level['imageSha256'],
        'catalog_cut_sha256': level['cutSha256'],
        'd_anchor': open_data['d_anchor'],
        'opening': open_data,
        'tray': ids,
        'k_bar': mean(p['k'] for p in loose),
        'blind': sum(p['k'] == 1 for p in loose),
        'slot_count': sum(p['k'] for p in loose),
        'state_count': sum(p['states'] for p in loose),
        'forced_by_frame': sum(p['frame_only_k'] == 1 for p in loose),
        'blind_unique_state': sum(p['states'] == 1 for p in loose),
        'min_I': min_loose['I'],
        'min_id': min_loose['id'],
        'min_all_id': min(stats, key=lambda key: stats[key]['I']),
        'min_all_I': min(p['I'] for p in stats.values()),
        'blind_if_free_turns': sum(
            len(matching_slots(edges, empty, range(4))) == 1 for edges in empty.values()
        ),
        'low_suspects': [p['id'] for p in loose if p['I'] < LOW_I and p['k'] >= 2],
        'A_mean': mean(p['A'] for p in loose),
        'A_max': max(p['A'] for p in loose),
        'A_max_id': max(loose, key=lambda p: p['A'])['id'],
        'U': mean(p['U'] for p in loose),
        'N_conf': len(confusions),
        'confusions': confusions,
        'visual_pairs': pairs,
        'design_pairs': design_pairs,
        'T_rot': len({t['id'] for t in traps}),
        'traps': traps,
        'locked_self_matches': fixed_traps,
        'self_rotations': self_scores,
        'seams': seams,
        'pieces': stats,
    }


def normalize(values, bounds=None):
    lo, hi = bounds if bounds is not None else (min(values), max(values))
    if not all(type(v) in (int, float) and math.isfinite(v) for v in (lo, hi)) or hi < lo:
        raise ValueError(f'Invalid normalization interval: {bounds}')
    if hi == lo:
        return [0.0] * len(values)
    return [min(100.0, max(0.0, 100 * (v - lo) / (hi - lo))) for v in values]


def score_levels(levels, bounds=None):
    # Equal weights within each undocumented subscale; scale once over this production cohort.
    # M and Q get one combined size vote. A first-page anchor carries zero extra search.
    search_raw = [
        (level['M'] / 20 + level['Q'] / 7) / 2 + ((level['d_anchor'] or (level['Q'] + 1)) - 1) / 7
        for level in levels
    ]
    series = {
        'search_raw': search_raw,
        **{k: [level[k] for level in levels] for k in ('W_R', 'A_mean', 'A_max', 'N_conf', 'U')},
    }
    if bounds is None:
        bounds = {k: [min(values), max(values)] for k, values in series.items()}
    if not isinstance(bounds, dict) or set(bounds) != set(series):
        raise ValueError('Expected fixed bounds for search_raw, W_R, A_mean, A_max, N_conf and U')
    if any(not isinstance(pair, (list, tuple)) or len(pair) != 2 for pair in bounds.values()):
        raise ValueError('Each normalization range must contain a lower and upper bound')
    scaled = {k: normalize(values, bounds[k]) for k, values in series.items()}
    for index, level in enumerate(levels):
        parts = {
            'search': scaled['search_raw'][index],
            'rotation': scaled['W_R'][index],
            'joint': mean(scaled[k][index] for k in ('A_mean', 'A_max')),
            'confusion': mean(scaled[k][index] for k in ('N_conf', 'U')),
        }
        weights = {'search': 0.25, 'rotation': 0.20, 'joint': 0.35, 'confusion': 0.20}
        level['components'] = parts
        level['sdi_points'] = {k: v * weights[k] for k, v in parts.items()}
        level['SDI'] = sum(level['sdi_points'].values())
        if index:
            prev = levels[index - 1]
            level['delta_SDI'] = level['SDI'] - prev['SDI']
            level['delta_W_R'] = level['W_R'] - prev['W_R']
    return bounds


def _opening_cell(value):
    match = re.search(r'r(\d+)c(\d+)$', value)
    if not match:
        raise ValueError('Unknown chart piece ID: ' + value)
    return tuple(map(int, match.groups()))


def load_blueprint(repo_root):
    """Read live blueprint table plus live staging anchor bindings, keyed J01..J30.
    Deliberately no copied quotas or copied anchor IDs. Missing/duplicate rows fail.
    """
    root = Path(repo_root)
    relative = 'docs/review/level-design-staging/star-chart-puzzle/00-blueprint-30.md'
    path = root / relative
    content = path.read_text()
    result = {}
    fixture_path = root / 'godot/tests/fixtures/stage1-chart.json'
    fixtures = {
        row['level']['id']: row['fixture'] for row in json.loads(fixture_path.read_text())['isolated']
    }
    for number, line in enumerate(content.splitlines(), 1):
        if not re.match(r'\| J\d\d · ', line):
            continue
        cells = [cell.strip() for cell in line.strip('|').split('|')]
        key, title = cells[0].split(' · ', 1)
        if key in result:
            raise ValueError('Duplicate blueprint row: ' + key)
        cols, rows = map(int, cells[3].split('×'))
        n, p, m, q = map(int, cells[4].split('/'))
        s, u = map(float, cells[9].split('/'))
        candidates = list((path.parent / 'levels').glob('ch*-' + key.lower() + '.json'))
        if len(candidates) != 1:
            raise ValueError('Expected exactly one staging file for ' + key)
        staging_hash = hashlib.sha256(candidates[0].read_bytes()).hexdigest()
        if fixtures[key]['sourceSha256'] != staging_hash:
            raise ValueError(
                f'{key}: staging SHA256 differs from runtime fixture sourceSha256; regenerate/verify fixture before using design bindings'
            )
        staging = json.loads(candidates[0].read_text())
        if fixtures[key]['openingAnchors'] != staging['openingAnchors']:
            raise ValueError(key + ': fixture opening anchors differ from staging')
        result[key] = {
            'id': key,
            'title': title,
            'chapter': (int(key[1:]) - 1) // 6 + 1,
            'beat': cells[1],
            'difficulty': cells[2],
            'cols': cols,
            'rows': rows,
            'N': n,
            'P': p,
            'M': m,
            'Q': q,
            'R': int(re.match(r'\d+', cells[5])[0]),
            'scene': cells[6],
            'anchor_labels': cells[7],
            'cognitive_task': cells[8],
            'S_limit_percent': s,
            'U_limit_percent': u,
            'delta_cognition': cells[10],
            'staging': staging,
            'source': relative,
            'source_line': number,
            'staging_source': str(candidates[0].relative_to(root)),
            'blueprint_sha256': hashlib.sha256(content.encode()).hexdigest(),
            'staging_sha256': staging_hash,
            'fixture_sourceSha256_verified': True,
            'approved_original_order_exception': key == 'J04'
            and staging['version'] == 1
            and 'J04 保留获批的三片预置与原托盘顺序' in content,
        }
    if set(result) != {f'J{i:02}' for i in range(1, 31)}:
        raise ValueError('Blueprint must contain exactly J01–J30')
    return result


def _opening_scans(rows, cols, preset):
    """16 directional row/column straight/snake scans; preset removed afterward."""
    result = {}
    for axis in ('row', 'column'):
        for outer_reverse in (False, True):
            for inner_reverse in (False, True):
                for snake in (False, True):
                    outer = list(range(rows if axis == 'row' else cols))[:: (-1 if outer_reverse else 1)]
                    inner = list(range(cols if axis == 'row' else rows))[:: (-1 if inner_reverse else 1)]
                    seq = []
                    for band, a in enumerate(outer):
                        for b in inner[::-1] if snake and band % 2 else inner:
                            cell = (a, b) if axis == 'row' else (b, a)
                            if cell not in preset:
                                seq.append(cell)
                    key = f'{axis}:outer{"-" if outer_reverse else "+"}:inner{"-" if inner_reverse else "+"}:{"snake" if snake else "straight"}'
                    result[key] = seq
    return result


def opening_audit(level, features, blueprint, pairs):
    """Runtime level + features[id]={I,U} + one load_blueprint() entry.
    d_anchor combines measurable preset adjacency and DESIGN landmark declarations;
    it is provisional, never a claim of independently verified landmark recognition.
    """
    rows, cols = level['rows'], level['cols']
    page_size = level['pageSize']
    order = level['trayOrder']
    pieces = {p['id']: p for p in level['pieces']}
    preset = set(level['preset'])
    preset_cells = {_opening_cell(pid) for pid in preset}
    cells = [_opening_cell(pid) for pid in order]
    by_cell = {_opening_cell(pid): pid for pid in pieces}
    anchors = blueprint['staging']['openingAnchors']
    design_anchor_ids = {by_cell.get(_opening_cell(a['id'])) for a in anchors}
    design_anchor_ids.discard(None)
    nearby = {
        pid: [
            other
            for other in sorted(preset)
            if sum(abs(a - b) for a, b in zip(_opening_cell(pid), _opening_cell(other))) == 1
        ]
        for pid in order
    }
    adjacent = {pid for pid in order if nearby[pid]}
    # Use the full tray for this visual test, ignoring the mechanical signature.
    closest = {
        pid: max((pair['scores'][0] for pair in pairs if pid in (pair['a'], pair['b'])), default=0.0)
        for pid in order
    }
    distinctive = {
        pid
        for pid in design_anchor_ids
        if pid in closest and features[pid]['I'] >= LOW_I and closest[pid] <= CONFUSION
    }
    provisional = adjacent | distinctive

    def page(pid):
        return order.index(pid) // page_size + 1 if pid in order else None

    def depth(ids):
        return min((page(pid) for pid in ids if pid in order), default=None)

    anchor_status = []
    for anchor in anchors:
        pid = by_cell.get(_opening_cell(anchor['id']))
        actual_page = page(pid)
        anchor_status.append(
            {
                'id': pid,
                'design_id': anchor['id'],
                'label': anchor['label'],
                'design_page': anchor['page'],
                'actual_page': actual_page,
                'page_matches': actual_page == anchor['page'],
                'within_first_six': pid in order[:6],
                'max_upright_other_similarity': closest.get(pid),
                'distinctive_proxy': pid in distinctive,
                'I': features[pid]['I'] if pid in features else None,
                'low_I_proxy': features[pid]['I'] < LOW_I if pid in features else None,
                'adjacent_preset_ids': nearby.get(pid, []),
            }
        )
    pages = []
    for start in range(0, len(order), page_size):
        ids = order[start : start + page_size]
        evidence = []
        for pid in ids:
            kinds = []
            if pid in adjacent:
                kinds.append('preset_adjacency_geometry_verified')
            if pid in design_anchor_ids:
                kinds.append('design_landmark_label_unverified')
            # High I means signal-rich, not necessarily unique or a recognizable landmark.
            if features[pid]['I'] >= LOW_I:
                kinds.append('image_information_above_threshold_proxy')
            evidence.append(
                {
                    'id': pid,
                    'evidence_types': kinds,
                    'adjacent_preset_ids': nearby[pid],
                    'I': features[pid]['I'],
                    'U_proxy': features[pid]['U'],
                    'low_I_proxy': features[pid]['I'] < LOW_I,
                }
            )
        pages.append(
            {
                'page': start // page_size + 1,
                'ids': ids,
                'provisional_anchor_ids': [pid for pid in ids if pid in provisional],
                'all_low_I_proxy': all(features[pid]['I'] < LOW_I for pid in ids),
                'pieces': evidence,
            }
        )
    scans = _opening_scans(rows, cols, preset_cells)
    exact = [name for name, seq in scans.items() if seq == cells]
    # Consecutive triples in a scan are warning evidence only; chance overlap is common.
    local = []
    for start in range(max(0, len(order) - 2)):
        triple = cells[start : start + 3]
        matching = [
            name
            for name, seq in scans.items()
            if any(seq[j : j + 3] == triple for j in range(len(seq) - 2))
        ]
        if matching:
            local.append(
                {
                    'ids': order[start : start + 3],
                    'start_page': start // page_size + 1,
                    'end_page': (start + 2) // page_size + 1,
                    'matching_scans': matching,
                    'severity': 'local_warning_not_whole_deck_proof',
                }
            )
    page_chains = [
        p['page']
        for p in pages
        if len(p['ids']) >= 3
        and all(
            sum(abs(a - b) for a, b in zip(_opening_cell(x), _opening_cell(y))) == 1
            for x, y in zip(p['ids'], p['ids'][1:])
        )
    ]
    turns = Counter(pieces[pid]['initialTurn'] % 4 for pid in order)
    m = len(order)
    actual = {
        'cols': cols,
        'rows': rows,
        'N': len(pieces),
        'P': len(preset),
        'M': m,
        'Q': math.ceil(m / page_size),
        'R': sum(turns[t] for t in (1, 2, 3)),
        'pageSize': page_size,
        'turn_counts': {str(t * 90): turns[t] for t in range(4)},
        'W_R': (2 * turns[1] + 1.5 * turns[2] + turns[3]) / m if m else 0,
    }
    staged = blueprint['staging']
    planned_turns = Counter(staged['initialTurns'][pid] % 4 for pid in staged['trayOrder'])
    designed = {key: blueprint[key] for key in ('cols', 'rows', 'N', 'P', 'M', 'Q', 'R')}
    designed.update(
        pageSize=staged['pageSize'],
        turn_counts={str(t * 90): planned_turns[t] for t in range(4)},
        W_R=(2 * planned_turns[1] + 1.5 * planned_turns[2] + planned_turns[3]) / blueprint['M'],
    )
    differences = [
        {'field': key, 'design': designed[key], 'actual': actual[key]}
        for key in designed
        if designed[key] != actual[key]
    ]
    for anchor in anchor_status:
        if not anchor['page_matches']:
            differences.append(
                {
                    'field': 'anchor_page',
                    'id': anchor['id'],
                    'design': anchor['design_page'],
                    'actual': anchor['actual_page'],
                }
            )
    if level['title'] != blueprint['title']:
        differences.append({'field': 'title', 'design': blueprint['title'], 'actual': level['title']})
    if {_opening_cell(x) for x in staged['preplaced']} != preset_cells:
        differences.append({'field': 'preset_ids', 'design': staged['preplaced'], 'actual': sorted(preset)})
    staged_order = [_opening_cell(pid) for pid in staged['trayOrder']]
    if staged_order != cells:
        differences.append({'field': 'trayOrder', 'design': staged['trayOrder'], 'actual': order})
    wrong_turns = [
        {
            'id': pid,
            'design': staged['initialTurns'].get('r%dc%d' % _opening_cell(pid)),
            'actual': piece['initialTurn'],
        }
        for pid, piece in pieces.items()
        if staged['initialTurns'].get('r%dc%d' % _opening_cell(pid)) != piece['initialTurn']
    ]
    if wrong_turns:
        differences.append({'field': 'initialTurns_by_id', 'pieces': wrong_turns})
    d = depth(provisional)
    limit = 1 if blueprint['difficulty'] in ('D1', 'D2') else 2
    return {
        'id': level['id'],
        'd_anchor': d,
        'd_anchor_basis': 'edge adjacency OR a design landmark with I>=LOW_I and no upright loose lookalike above 0.80; human recognition unmeasured',
        'd_anchor_adjacency_only': depth(adjacent),
        'd_anchor_design_only': depth(design_anchor_ids),
        'd_anchor_human_verified': None,
        'anchor_depth_design_limit': limit,
        'anchor_depth_provisional_pass': d is not None and d <= limit,
        'first_page_low': pages[0]['all_low_I_proxy'] if pages else False,
        'first_page_low_definition': 'Every initial-page piece I < LOW_I; image proxy, not human legibility',
        'low_I_threshold': LOW_I,
        'first_six_ids': order[:6],
        'first_six_low_I_ids': [pid for pid in order[:6] if features[pid]['I'] < LOW_I],
        'first_six_design_anchor_ids': [pid for pid in order[:6] if pid in design_anchor_ids],
        'anchor_bindings': anchor_status,
        'pages': pages,
        'order_leak': bool(exact),
        'exact_scan_matches': exact,
        'approved_original_order_exception': blueprint['approved_original_order_exception'],
        'local_scan_warnings': local,
        'whole_page_adjacent_chain_warnings': page_chains,
        'order_evidence_boundary': 'Exact scan matches identify answer-position ordering. Local triples and adjacent cells only warn. Player use of this information is unmeasured.',
        'quota': {
            'design': designed,
            'actual': actual,
            'differences': differences,
            'difficulty_design': blueprint['difficulty'],
            'difficulty_runtime': level.get('difficulty'),
            'runtime_difficulty_unavailable': 'difficulty' not in level,
            'cognitive_knobs': {
                'design_task': blueprint['cognitive_task'],
                'design_transition': blueprint['delta_cognition'],
                'visual_cognition_measured': False,
                'S_limit_percent': blueprint['S_limit_percent'],
                'U_limit_percent': blueprint['U_limit_percent'],
                'image_U_proxy_not_human_area': True,
            },
        },
        'source': blueprint['source'],
        'source_line': blueprint['source_line'],
        'staging_source': blueprint['staging_source'],
        'staging_sha256': blueprint['staging_sha256'],
        'blueprint_sha256': blueprint['blueprint_sha256'],
        'fixture_sourceSha256_verified': blueprint['fixture_sourceSha256_verified'],
    }


UNIT = 41
CANVAS = 65
LOW_I = 1.0
CALIBRATION = {
    'status': 'engineering-initial-values; human-calibration-not-run',
    'scale': '41px square logical cell, 65px centred canvas; native polygon and UV; no UI border/shadow',
    'I': 'sqrt((Sobel-L*-RMS/2)^2+(Lab-colour-RMS-spread/6)^2); low iff I<1. Sobel divided by 8; 2px eroded opaque mask.',
    'U': '4x4 equal cells on the 41px logical body; each cell counts iff >50% valid pixels have Sobel magnitude<2 L*/px AND 3x3 local Lab RMS<3; U=hits/16. Protrusions enter I/similarity but not this body-aligned human-proxy grid.',
    'similarity': '0.20 Lab joint-histogram intersection + 0.35 aligned Lab exp(-RMS/18) + 0.35 local L* SSIM + 0.10 spatial HOG; only common 2px-eroded opaque pixels; no alpha/background/border score. Rotate A clockwise around logical centre.',
    'seam': 'True ChartArt curve, arc-spaced ~0.5px samples; normal strips at 0.5,1.5,2.5,3.5px on each side. Error=0.7 extrapolated interface DeltaE76 +0.3 normal-slope DeltaE76. Baseline compares unrotated wrong neighbours with complementary touching edge, excludes true neighbour; strictWrong additionally records full-slot-compatible rotated neighbours. Retain exact errors and IDs. G=(median wrong error+1)/(true error+1), larger is more discriminating. Level G=median evaluable seam G; weakest=min G. G_nearest uses closest wrong, guard against one plausible distraction hidden by median.',
    'limitations': [
        'Geometry and UV faithful, Pillow downsampling is an analysis proxy, not GPU capture.',
        'I, similarity, U and G constants are provisional; no human rating or semantic landmark inference.',
        'No wrong complementary-edge neighbour means G=null, never a pass.',
        'All internal seams are measured, but critical narrative/main-line seams need human annotation; no semantic main-line claim.',
        '4px normal strips can meet thin curved necks; invalid ownership samples are excluded and coverage is reported.',
    ],
}


def outline(piece):
    """Exact ChartArt._path vertices, plus explicit closed edge curves."""
    starts = [(-0.5, -0.5), (0.5, -0.5), (0.5, 0.5), (-0.5, 0.5)]
    tangents = [(1, 0), (0, 1), (-1, 0), (0, -1)]
    full, curves = [np.array(starts[0], float)], []
    for index, (start, tangent, sign) in enumerate(zip(starts, tangents, signature(piece))):
        p, t = np.array(start, float), np.array(tangent, float)
        normal = np.array([t[1], -t[0]]) * sign
        edge = [p, p + t * 0.35]
        if sign:
            for a, b, end in [
                (p + t * 0.44, p + t * 0.39 + normal * 0.04, p + t * 0.39 + normal * 0.10),
                (p + t * 0.39 + normal * 0.23, p + t * 0.61 + normal * 0.23, p + t * 0.61 + normal * 0.10),
                (p + t * 0.61 + normal * 0.04, p + t * 0.56, p + t * 0.65),
            ]:
                begin = edge[-1]
                for step in range(1, 9):
                    u = step / 8
                    edge.append(
                        (1 - u) ** 3 * begin
                        + 3 * (1 - u) ** 2 * u * a
                        + 3 * (1 - u) * u * u * b
                        + u**3 * end
                    )
        else:
            edge.append(p + t * 0.65)
        edge.append(p + t)
        curves.append(np.array(edge))
        full.extend(edge[1:] if index < 3 else edge[1:-1])
    return np.array(full), curves


def _lab(rgb):
    a = np.asarray(rgb, dtype=float) / 255.0
    linear = np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)
    xyz = (
        linear
        @ np.array(
            [
                [0.4124564, 0.3575761, 0.1804375],
                [0.2126729, 0.7151522, 0.0721750],
                [0.0193339, 0.1191920, 0.9503041],
            ]
        ).T
    )
    xyz /= np.array([0.95047, 1.0, 1.08883])
    f = np.where(xyz > (6 / 29) ** 3, np.cbrt(xyz), xyz / (3 * (6 / 29) ** 2) + 4 / 29)
    return np.stack(
        [116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], axis=-1
    )


def _shift(a, dx, dy):
    p = np.pad(a, ((1, 1), (1, 1)) + ((0, 0),) * (a.ndim - 2), mode='edge')
    h, w = a.shape[:2]
    return p[1 + dy : 1 + dy + h, 1 + dx : 1 + dx + w]


def _sobel(luminance):
    gx = (
        sum(
            weight * (_shift(luminance, 1, dy) - _shift(luminance, -1, dy))
            for dy, weight in [(-1, 1), (0, 2), (1, 1)]
        )
        / 8
    )
    gy = (
        sum(
            weight * (_shift(luminance, dx, 1) - _shift(luminance, dx, -1))
            for dx, weight in [(-1, 1), (0, 2), (1, 1)]
        )
        / 8
    )
    return gx, gy


def _mean3(a):
    return sum(_shift(a, x, y) for y in (-1, 0, 1) for x in (-1, 0, 1)) / 9


def _erode(mask, steps=2):
    for _ in range(steps):
        p = np.pad(mask, 1, constant_values=False)
        mask = np.logical_and.reduce(
            [p[y : y + mask.shape[0], x : x + mask.shape[1]] for y in range(3) for x in range(3)]
        )
    return mask


def _sample(field, xy):
    """Bilinear sampling; pixel centres use integer coordinates."""
    x, y = xy[..., 0], xy[..., 1]
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = x - x0, y - y0
    h, w = field.shape[:2]
    xa, xb = np.clip(x0, 0, w - 1), np.clip(x0 + 1, 0, w - 1)
    ya, yb = np.clip(y0, 0, h - 1), np.clip(y0 + 1, 0, h - 1)
    if field.ndim == 3:
        fx, fy = fx[..., None], fy[..., None]
    return (
        field[ya, xa] * (1 - fx) * (1 - fy)
        + field[ya, xb] * fx * (1 - fy)
        + field[yb, xa] * (1 - fx) * fy
        + field[yb, xb] * fx * fy
    )


def _inside(poly, points):
    x, y = points[..., 0], points[..., 1]
    result = np.zeros(x.shape, dtype=bool)
    for a, b in zip(poly, np.roll(poly, -1, axis=0)):
        if a[1] == b[1]:
            continue
        cross = ((a[1] > y) != (b[1] > y)) & (x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0])
        result ^= cross
    return result


def _turn_xy(points, q):
    q %= 4
    if q == 1:
        return np.stack([-points[..., 1], points[..., 0]], axis=-1)
    if q == 2:
        return -points
    if q == 3:
        return np.stack([points[..., 1], -points[..., 0]], axis=-1)
    return points


def _feature(image):
    rgba = np.asarray(image)
    lab = _lab(rgba[..., :3])
    mask = _erode(rgba[..., 3] >= 254)
    gx, gy = _sobel(lab[..., 0])
    grad = np.hypot(gx, gy)
    colours = lab[mask]
    energy = float(np.sqrt(np.mean(grad[mask] ** 2)))
    spread = float(np.sqrt(np.mean(np.sum((colours - colours.mean(axis=0)) ** 2, axis=1))))
    information = math.hypot(energy / 2, spread / 6)
    variance = np.maximum(0, _mean3(lab * lab) - _mean3(lab) ** 2)
    local = np.sqrt(variance.sum(axis=-1))
    uniform = (grad < 2) & (local < 3) & mask
    boundaries = np.linspace((CANVAS - UNIT) / 2, (CANVAS + UNIT) / 2, 5)
    yy, xx = np.indices(mask.shape)
    xx = xx + 0.5
    yy = yy + 0.5
    cells = []
    for r in range(4):
        for c in range(4):
            area = (
                (xx >= boundaries[c])
                & (xx < boundaries[c + 1])
                & (yy >= boundaries[r])
                & (yy < boundaries[r + 1])
                & mask
            )
            count = int(area.sum())
            fraction = float(uniform[area].mean()) if count else None
            cells.append(
                {
                    'cell': f'{r + 1},{c + 1}',
                    'validPixels': count,
                    'lowFraction': fraction,
                    'hit': bool(count and fraction > 0.5),
                }
            )
    return {
        'I': information,
        'U': sum(c['hit'] for c in cells) / 16,
        'U_cells': cells,
        'sobel_L_rms': energy,
        'Lab_rms_spread': spread,
        'visiblePixels': int(mask.sum()),
        'image': image,
        '_lab': lab,
        '_mask': mask,
        '_rotations': {0: (lab, mask, gx, gy)},
    }


def _prepared(feature, q):
    q %= 4
    if q not in feature['_rotations']:
        lab = np.rot90(feature['_lab'], -q)
        mask = np.rot90(feature['_mask'], -q)
        gx, gy = _sobel(lab[..., 0])
        feature['_rotations'][q] = (lab, mask, gx, gy)
    return feature['_rotations'][q]


def similarity(featureA, featureB, clockwise_quarters_of_A=0):
    a, ma, gxa, gya = _prepared(featureA, clockwise_quarters_of_A)
    b, mb, gxb, gyb = _prepared(featureB, 0)
    mask = ma & mb
    if mask.sum() < 64:
        return 0.0
    ca, cb = a[mask], b[mask]
    bins = [np.linspace(0, 100, 9), np.linspace(-128, 128, 13), np.linspace(-128, 128, 13)]
    # D65 numerical roundoff can put pure white slightly above L*=100.
    ca_hist = np.clip(ca, [0, -128, -128], [100, 128, 128])
    cb_hist = np.clip(cb, [0, -128, -128], [100, 128, 128])
    ha = np.histogramdd(ca_hist, bins=bins)[0]
    hb = np.histogramdd(cb_hist, bins=bins)[0]
    histogram = float(np.minimum(ha / ha.sum(), hb / hb.sum()).sum())
    aligned = math.exp(-float(np.sqrt(np.mean(np.sum((ca - cb) ** 2, axis=1)))) / 18)
    # Local 3x3 SSIM must itself lie inside valid texture; otherwise the
    # padded texture outside the silhouette would leak into structure.
    inner = _erode(mask, 1)
    la, lb = a[..., 0], b[..., 0]
    ua, ub = _mean3(la), _mean3(lb)
    va = np.maximum(0, _mean3(la * la) - ua * ua)
    vb = np.maximum(0, _mean3(lb * lb) - ub * ub)
    cov = _mean3(la * lb) - ua * ub
    local_ssim = ((2 * ua * ub + 1) * (2 * cov + 9)) / ((ua * ua + ub * ub + 1) * (va + vb + 9))
    structure = float(np.clip(local_ssim[inner].mean(), 0, 1)) if inner.any() else 0

    # Spatial HOG bins cannot turn a relocated feature into a match.
    def hog(gx, gy):
        angle = (np.arctan2(gy, gx) % (math.pi)) * 8 / math.pi
        magnitude = np.hypot(gx, gy)
        result = []
        for y in np.array_split(np.arange(CANVAS), 4):
            for x in np.array_split(np.arange(CANVAS), 4):
                m = mask[np.ix_(y, x)]
                result.extend(
                    np.bincount(
                        np.floor(angle[np.ix_(y, x)][m]).astype(int).clip(0, 7),
                        weights=magnitude[np.ix_(y, x)][m],
                        minlength=8,
                    )
                )
        return np.array(result)

    hga, hgb = hog(gxa, gya), hog(gxb, gyb)
    norm = float(np.linalg.norm(hga) * np.linalg.norm(hgb))
    orient = (
        float(np.dot(hga, hgb) / norm)
        if norm > 1e-10
        else (1.0 if max(hga.sum(), hgb.sum()) < 1e-8 else 0.0)
    )
    return float(np.clip(0.20 * histogram + 0.35 * aligned + 0.35 * structure + 0.10 * orient, 0, 1))


def _arc_samples(curve):
    curve = curve * UNIT
    lengths = np.linalg.norm(np.diff(curve, axis=0), axis=1)
    cumulative = np.r_[0, np.cumsum(lengths)]
    # Endpoints are grid intersections and not an isolated seam.
    s = np.arange(3, cumulative[-1] - 3, 0.5)
    segment = np.minimum(np.searchsorted(cumulative, s, side='right') - 1, len(lengths) - 1)
    tangent = np.diff(curve, axis=0)[segment] / lengths[segment, None]
    point = curve[segment] + tangent * (s - cumulative[segment])[:, None]
    outward = np.stack([tangent[:, 1], -tangent[:, 0]], axis=-1)
    return point, outward


def _seam_error(left, right):
    # Left/right strips are ordered from interface outward, each 4 pixels.
    # Linear regressions to x=0 allow a smooth colour ramp across the seam.
    d = np.arange(4) + 0.5

    def intercept_slope(values):
        slope = np.sum(
            (d - d.mean())[None, :, None] * (values - values.mean(axis=1, keepdims=True)), axis=1
        ) / np.sum((d - d.mean()) ** 2)
        return values.mean(axis=1) - slope * d.mean(), slope

    ia, sa = intercept_slope(left)
    ib, sb = intercept_slope(right)
    colour = np.linalg.norm(ia - ib, axis=1)
    gradient = np.linalg.norm(sa + sb, axis=1)
    return float(np.mean(0.7 * colour + 0.3 * gradient)), float(colour.mean()), float(gradient.mean())


def _seams(level, full_lab, geometries):
    pieces = level['pieces']
    by_cell = {(p['col'], p['row']): p for p in pieces}
    records = []
    for a in pieces:
        center_a = np.array([a['col'] + 0.5, a['row'] + 0.5]) * UNIT
        for side, delta in [(1, (1, 0)), (2, (0, 1))]:
            b = by_cell.get((a['col'] + delta[0], a['row'] + delta[1]))
            if b is None:
                continue
            center_b = np.array([b['col'] + 0.5, b['row'] + 0.5]) * UNIT
            local, normal = _arc_samples(geometries[a['id']][1][side])
            world = local + center_a
            distance = (np.arange(4) + 0.5)[None, :, None]
            left = world[:, None, :] - normal[:, None, :] * distance
            right = world[:, None, :] + normal[:, None, :] * distance
            # All 8 sample points must belong to the claimed two pieces.
            valid = _inside(geometries[a['id']][0], (left - center_a) / UNIT).all(axis=1) & _inside(
                geometries[b['id']][0], (right - center_b) / UNIT
            ).all(axis=1)
            left, right = left[valid], right[valid]
            rec = {
                'id': a['id'] + '|' + b['id'],
                'a': a['id'],
                'b': b['id'],
                'side': SIDES[side],
                'samplePositions': int(valid.sum()),
                'eligiblePositions': len(valid),
                'coverage': float(valid.mean()),
                'stripPixelsEachSide': 4,
                'correct': None,
                'wrong': [],
                'strictWrong': [],
                'G': None,
                'G_nearest': None,
            }
            if len(left) < 4:
                rec['reason'] = 'insufficient valid curved-strip ownership'
                records.append(rec)
                continue
            la = _sample(full_lab, left - 0.5)
            rb = _sample(full_lab, right - 0.5)
            true, colour, gradient = _seam_error(la, rb)
            rec['correct'] = {
                'piece': b['id'],
                'clockwiseQuarter': 0,
                'error': true,
                'colourError': colour,
                'gradientError': gradient,
            }
            for candidate in pieces:
                if candidate['id'] == a['id']:
                    continue
                for q in range(4):
                    if candidate['id'] == b['id'] and q == 0:
                        continue
                    rotated = turn_signature(signature(candidate), q)
                    opposite = (side + 2) % 4
                    if rotated[opposite] != signature(b)[opposite]:
                        continue
                    baseline = q == 0 and candidate['id'] != b['id']
                    strict = rotated == signature(b)
                    if not (baseline or strict):
                        continue
                    rel = _turn_xy(right - center_b, -q)
                    owning = _inside(geometries[candidate['id']][0], rel / UNIT).all(axis=1)
                    if not owning.all():
                        # Same signature should imply identical geometric support.
                        raise AssertionError('Touching-edge-compatible seam geometry mismatch')
                    source = rel + np.array([candidate['col'] + 0.5, candidate['row'] + 0.5]) * UNIT
                    wrong = _sample(full_lab, source - 0.5)
                    error, ce, ge = _seam_error(la, wrong)
                    sample = {
                        'piece': candidate['id'],
                        'clockwiseQuarter': q,
                        'error': error,
                        'colourError': ce,
                        'gradientError': ge,
                        'fullSlotCompatible': strict,
                    }
                    if baseline:
                        rec['wrong'].append(sample)
                    if strict:
                        rec['strictWrong'].append(sample)
            if rec['wrong']:
                rec['wrong'].sort(key=lambda row: (row['error'], row['piece'], row['clockwiseQuarter']))
                errors = [row['error'] for row in rec['wrong']]
                rec['G'] = (float(np.median(errors)) + 1) / (true + 1)
                rec['G_nearest'] = (min(errors) + 1) / (true + 1)
                rec['wrongMedianError'] = float(np.median(errors))
                rec['closestWrong'] = rec['wrong'][0]
            else:
                rec['reason'] = 'no unrotated complementary-edge wrong neighbour'
            strict_errors = [row['error'] for row in rec['strictWrong']]
            rec['G_strict'] = (float(np.median(strict_errors)) + 1) / (true + 1) if strict_errors else None
            records.append(rec)
    measured = [r for r in records if r['G'] is not None]
    weakest = min(measured, key=lambda r: r['G']) if measured else None
    nearest = min(measured, key=lambda r: r['G_nearest']) if measured else None
    return {
        'G': float(np.median([r['G'] for r in measured])) if measured else None,
        'G_min': weakest['G'] if weakest else None,
        'weakestSeam': weakest['id'] if weakest else None,
        'G_nearest_min': nearest['G_nearest'] if nearest else None,
        'weakestNearestSeam': nearest['id'] if nearest else None,
        'evaluatedSeams': len(measured),
        'totalSeams': len(records),
        'seams': records,
        'definition': CALIBRATION['seam'],
        'criticalMainLineStatus': 'not-semantically-annotated',
    }


def texture_features(level, image_path):
    with Image.open(image_path) as png:
        source = png.convert('RGB')
    # Downsample painting once at the common 41px logical-cell scale. Each
    # piece samples the SAME shared image across tabs; never square-crop first.
    scaled = source.resize((level['cols'] * UNIT, level['rows'] * UNIT), Image.Resampling.LANCZOS)
    full = np.asarray(scaled)
    full_lab = _lab(full)
    features = {}
    geometries = {}
    yy, xx = np.indices((CANVAS, CANVAS), dtype=float)
    local = np.stack([xx + 0.5 - CANVAS / 2, yy + 0.5 - CANVAS / 2], axis=-1)
    for piece in level['pieces']:
        poly, curves = outline(piece)
        geometries[piece['id']] = (poly, curves)
        mask = Image.new('L', (CANVAS * 4, CANVAS * 4))
        vertices = (poly * UNIT + CANVAS / 2) * 4
        ImageDraw.Draw(mask).polygon([tuple(x) for x in vertices], fill=255)
        mask = mask.resize((CANVAS, CANVAS), Image.Resampling.LANCZOS)
        center = np.array([piece['col'] + 0.5, piece['row'] + 0.5]) * UNIT
        colour = np.clip(np.rint(_sample(full, local + center - 0.5)), 0, 255).astype(np.uint8)
        rgba = np.dstack([colour, np.asarray(mask)])
        features[piece['id']] = _feature(Image.fromarray(rgba))
    return features, _seams(level, full_lab, geometries)


def draw_sheets(levels, images, directory, original_pairs=()):
    """Paste every thumbnail at native scale, including protrusions outside its 41px cell."""
    paper = '#ebe2ce'
    ink = '#292123'
    blind_levels = [level for level in levels if level['blind'] == level['M']]
    width = max(960, 90 + max((level['M'] for level in blind_levels), default=0) * 67)
    first = Image.new('RGB', (width, 600 + 88 * len(blind_levels)), paper)
    pen = ImageDraw.Draw(first)
    pen.text(
        (10, 8), 'OPENING | Page 1 and 2 design anchors in their initial orientation. 41 px cell.', fill=ink
    )

    def tile(canvas, key, x, y, quarters=0):
        cut = images[key].rotate(-90 * quarters)
        canvas.paste(cut, (int(x), int(y)), cut)

    for i, level in enumerate(levels):
        x, y = 6 + (i % 6) * (width // 6), 34 + (i // 6) * 104
        bindings = level['opening']['anchor_bindings']
        pen.text((x, y), level['id'], fill=ink)
        for j, a in enumerate(bindings[:2]):
            pid = a['id']
            xx = x + j * 75
            tile(first, pid, xx, y + 12, level['pieces'][pid]['initial_degrees'] // 90)
            pen.text((xx + 6, y + 74), f"{pid.split('-')[1]} p{a['actual_page']}", fill=ink)
    pen.text(
        (10, 561),
        'SHAPE-ONLY | All initially empty slots unique at 0 degrees. Pieces below follow actual tray order.',
        fill=ink,
    )
    for i, level in enumerate(blind_levels):
        y = 589 + i * 88
        pen.text((10, y + 22), level['id'], fill=ink)
        pen.text((10, y + 38), f"{level['blind']}/{level['M']}", fill=ink)
        for j, pid in enumerate(level['tray']):
            x = 75 + 67 * j
            tile(first, pid, x, y)
            pen.text((x + 9, y + 62), pid.split('-')[1], fill=ink)
    first.save(directory / 'opening-shapes-41px.png')

    # Include every low-information/trap hit. If none hit, show nearest counterexamples.
    candidates = [(level, p) for level in levels for p in level['pieces'].values() if p.get('k', 0) >= 2]
    low = sorted(candidates, key=lambda item: item[1]['I'])
    rows = []
    old_ids = {frozenset((p['a'], p['b'])) for p in original_pairs}
    if old_ids:
        for level in levels:
            for pair in level['design_pairs']:
                a, b = pair['a'], pair['b']
                if frozenset((a, b)) in old_ids:
                    continue
                degrees = level['pieces'][a].get('slots', {}).get(b, [])
                label = 'NEW DESIGN | fit' if degrees else 'NEW DESIGN | no fit'
                rows.append((label, a, min(degrees, default=0) // 90, b, 0))
    for level, p in low[: max(8, sum(p['I'] < LOW_I for _, p in low))]:
        choices = [
            v
            for v in level['visual_pairs']
            if p['id'] in (v['a'], v['b']) and v['best_degrees'] is not None
        ]
        best = max(choices, key=lambda v: v['compatible_similarity'])
        a, b = best['a'], best['b']
        # Put the flagged piece at left, oriented to the most similar compatible slot at right.
        q = best['best_degrees'] // 90
        if p['id'] == b:
            a, b, q = b, a, (-q) % 4
        rows.append((f"I RANK={p['I']:.2f} k={p['k']}", a, q, b, 0))
    all_pieces = [p for level in levels for p in level['pieces'].values()]
    for label, pool in [('ALL', all_pieces), ('TRAY', [p for p in all_pieces if not p['preset']])]:
        p = min(pool, key=lambda p: p['I'])
        rows.append((f"{label} MIN I={p['I']:.2f}", p['id'], 0, p['id'], 0))
    rotations = sorted(
        (
            t
            for level in levels
            for t in level['self_rotations']
            if t['fits'] and not level['pieces'][t['id']]['preset']
        ),
        key=lambda t: -t['similarity'],
    )
    for t in rotations[: max(6, sum(t['similarity'] > TRAP for t in rotations))]:
        rows.append((f"ROT s={t['similarity']:.3f}", t['id'], 0, t['id'], t['degrees'] // 90))
    pairs = sorted(
        (v for level in levels for v in level['visual_pairs'] if v['best_degrees'] is not None),
        key=lambda v: -v['compatible_similarity'],
    )
    for v in pairs[: max(8, sum(v['compatible_similarity'] > CONFUSION for v in pairs))]:
        rows.append(
            (f"PAIR s={v['compatible_similarity']:.3f}", v['a'], v['best_degrees'] // 90, v['b'], 0)
        )
    weak_seams = sorted(
        (
            r
            for level in levels
            for r in level['seams']['seams']
            if r['G_nearest'] is not None and r['G_nearest'] < 1
        ),
        key=lambda r: r['G_nearest'],
    )
    # Authored examples of a continuous rope, an occluded gunwale and a cable under a beam.
    mainline_ids = {'J06-r1c0|J06-r1c1', 'J17-r1c0|J17-r1c1', 'J29-r1c1|J29-r1c2'}
    review_seams = list(weak_seams)
    for level in levels:
        review_seams.extend(
            seam
            for seam in level['seams']['seams']
            if seam['id'] in mainline_ids and seam['G_nearest'] is not None and seam not in weak_seams
        )
    pair_height = 40 + 102 * math.ceil(len(rows) / 4)
    second = Image.new('RGB', (840, pair_height + 30 + 153 * math.ceil(len(review_seams) / 3)), paper)
    pen = ImageDraw.Draw(second)
    pen.text(
        (10, 7),
        'TEXTURE | Each pair at native phone scale. Degrees clockwise from the original. Ranked within each test.',
        fill=ink,
    )
    for i, (label, a, qa, b, qb) in enumerate(rows):
        x, y = 6 + i % 4 * 210, 31 + i // 4 * 102
        pen.text((x, y), label, fill=ink)
        samples = ((a, qa),) if a == b and qa == qb else ((a, qa), (b, qb))
        for j, (pid, q) in enumerate(samples):
            xx = x + j * 100
            tile(second, pid, xx, y + 12, q)
            pen.text((xx, y + 76), f'{pid} {q * 90}', fill=ink)
    pen.text(
        (10, pair_height),
        'SEAMS | Same fixed piece. Left = real neighbour. Right = best wrong touching edge; other 3 edges may differ.',
        fill=ink,
    )
    for i, seam in enumerate(review_seams):
        x = 8 + (i % 3) * 280
        y = pair_height + 25 + (i // 3) * 153
        a, b, wrong = seam['a'], seam['b'], seam['closestWrong']['piece']
        pen.text((x, y), f"{a}  G_nearest={seam['G_nearest']:.3f}", fill=ink)
        for j, neighbour in enumerate((b, wrong)):
            xx = x + 128 * j
            dx, dy = (UNIT, 0) if seam['side'] == 'right' else (0, UNIT)
            tile(second, a, xx, y + 12)
            tile(second, neighbour, xx + dx, y + 12 + dy)
            pen.text((xx + 3, y + 119), ('true ' if j == 0 else 'wrong ') + neighbour, fill=ink)
    second.save(directory / 'texture-risks-41px.png')


def curve_summary(levels):
    templates = defaultdict(list)
    for level in levels:
        # Sort by board position, independently of tray order and serialization order.
        definition = tuple(
            tuple(level['pieces'][f"{level['id']}-r{r}c{c}"]['edges'])
            for r in range(level['rows'])
            for c in range(level['cols'])
        )
        templates[(level['rows'], level['cols'], definition)].append(level['id'])
    chapters = []
    for start in range(0, len(levels), 6):
        group = levels[start : start + 6]
        sdi = [level['SDI'] for level in group]
        chapters.append(
            {
                'chapter': start // 6 + 1,
                'SDI': sdi,
                'W_R': [level['W_R'] for level in group],
                'mean_SDI': mean(sdi),
                'k_range': [min(level['k_bar'] for level in group), max(level['k_bar'] for level in group)],
                'blind': sum(level['blind'] for level in group),
                'M': sum(level['M'] for level in group),
                'breath_lower_than_both_neighbours': sdi[2] > sdi[3] < sdi[4],
                'peak_id': max(group, key=lambda level: level['SDI'])['id'],
            }
        )
    return {
        'chapters': chapters,
        'identical_edge_layouts': list(templates.values()),
        'flat_steps_abs_delta_le_3': [level['id'] for level in levels[1:] if abs(level['delta_SDI']) <= 3],
        'large_steps_abs_delta_ge_20': [
            level['id'] for level in levels[1:] if abs(level['delta_SDI']) >= 20
        ],
    }


def compare_design_pairs(previous, current):
    """Follow the original piece IDs across revisions, even if the authored examples change."""
    by_id = {level['id']: level for level in current}
    comparison = []
    for old in previous:
        level = by_id[old['id']]
        current_pairs = {frozenset((p['a'], p['b'])) for p in level['design_pairs']}
        for original in old['design_pairs']:
            a, b = original['a'], original['b']
            source, target = level['pieces'][a], level['pieces'][b]
            turns = range(4) if level['R'] else (0,)
            source_frame = tuple(s == 0 for s in source['edges'])
            target_frame = tuple(s == 0 for s in target['edges'])
            comparison.append(
                {
                    'id': level['id'],
                    'a': a,
                    'b': b,
                    'before_status': original['status'],
                    'after_degrees': source.get('slots', {}).get(b, []),
                    'after_frame_degrees': [
                        90 * q for q in turns if turn_signature(source_frame, q) == target_frame
                    ],
                    'still_authored': frozenset((a, b)) in current_pairs,
                }
            )
    return comparison


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=Path('/tmp/chart-audit-30'))
    parser.add_argument(
        '--bounds-from',
        type=Path,
        metavar='BASELINE.json',
        help='Reuse normalization_ranges from an earlier audit. Scores saturate at 0 and 100.',
    )
    args = parser.parse_args()
    bounds = None
    previous = {}
    if args.bounds_from:
        if args.bounds_from.resolve() == (args.output / 'audit.json').resolve():
            parser.error('Use a separate output directory to preserve the baseline audit.')
        try:
            previous = json.loads(args.bounds_from.read_text())
            bounds = previous['normalization_ranges']
            if not isinstance(bounds, dict):
                raise ValueError('Missing normalization_ranges object')
        except (OSError, ValueError, KeyError, TypeError) as error:
            parser.error(f'Cannot read normalization bounds: {error}')
    levels, provenance = load_production()
    blueprint = load_blueprint(ROOT)
    results, images = [], {}
    for level in levels:
        features, seams = texture_features(level, ASSETS / level['image'])
        result = analyze_level(level, features, seams, blueprint[level['id']])
        results.append(result)
        images.update({key: f['image'] for key, f in features.items()})
    normalization = score_levels(results, bounds)
    directory = args.output
    directory.mkdir(parents=True, exist_ok=True)
    original_pairs = []
    if previous.get('levels') and all('design_pairs' in level for level in previous['levels']):
        original_pairs = compare_design_pairs(previous['levels'], results)
    draw_sheets(results, images, directory, original_pairs)
    payload = {
        'inputs': provenance,
        'texture_method': CALIBRATION,
        'normalization_ranges': normalization,
        'normalization_basis': (
            {'method': 'fixed', 'source_sha256': sha256(args.bounds_from)}
            if args.bounds_from
            else {'method': 'current-cohort'}
        ),
        'totals': {
            k: sum(level[k] for level in results)
            for k in ('N', 'P', 'M', 'R', 'blind', 'forced_by_frame', 'N_conf', 'T_rot')
        },
        'curve': curve_summary(results),
        'levels': results,
    }
    if original_pairs:
        payload['original_design_pairs'] = original_pairs
    (directory / 'audit.json').write_text(
        json.dumps(payload, ensure_ascii=False, allow_nan=False, indent=1) + '\n'
    )
    fields = (
        'id title rows cols N P M Q d_anchor R n90 n180 n270 W_R k_bar blind '
        'slot_count state_count min_id min_I N_conf T_rot U A_mean A_max A_max_id SDI'
    ).split()
    with (directory / 'summary.tsv').open('w', newline='') as f:
        writer = csv.DictWriter(f, fieldnames=fields + ['G_seam'], delimiter='\t', extrasaction='ignore')
        writer.writeheader()
        for level in results:
            writer.writerow({**level, 'G_seam': level['seams']['G']})
    print(f"{len(results)} levels; {payload['totals']}; output {directory}")


if __name__ == '__main__':
    main()
