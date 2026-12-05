"""Small invariants for the chart audit. Run directly with python3 -B."""

import unittest

import numpy as np
from PIL import Image, ImageDraw
from chart_difficulty_audit import (
    CANVAS,
    LOW_I,
    SIDES,
    _feature,
    compare_design_pairs,
    matching_slots,
    normalize,
    outline,
    score_levels,
    similarity,
    turn_signature,
)


class GeometryTest(unittest.TestCase):
    def test_clockwise_moves_top_to_right_without_inverting_polarity(self):
        edge = (0, 1, -1, 0)
        self.assertEqual(turn_signature(edge, 1), (0, 0, 1, -1))
        self.assertEqual(turn_signature(edge, 4), edge)
        self.assertEqual(turn_signature(edge, -1), (1, -1, 0, 0))

    def test_only_empty_slots_with_exact_or_rotated_contour_fit(self):
        edge = (0, 1, -1, 0)
        slots = {'own': edge, 'quarter': (0, 0, 1, -1), 'reflected': (0, -1, 1, 0)}
        self.assertEqual(matching_slots(edge, slots, [0]), {'own': [0]})
        self.assertEqual(matching_slots(edge, slots, range(4)), {'own': [0], 'quarter': [1]})

    def test_half_turn_symmetry_counts_two_slots_and_four_states(self):
        edge = (1, -1, 1, -1)
        slots = {'own': edge, 'twin': (-1, 1, -1, 1)}
        matches = matching_slots(edge, slots, range(4))
        self.assertEqual(matches, {'own': [0, 2], 'twin': [1, 3]})
        self.assertEqual((len(matches), sum(map(len, matches.values()))), (2, 4))

    def test_fourfold_symmetry_is_still_a_single_slot(self):
        edge = (1, 1, 1, 1)
        self.assertEqual(matching_slots(edge, {'only': edge}, range(4)), {'only': [0, 1, 2, 3]})

    def test_replacing_a_corner_edge_pair_preserves_the_original_denominator(self):
        before = [
            {
                'id': 'J03',
                'design_pairs': [
                    {'a': 'corner', 'b': 'edge', 'status': 'different_contours'},
                    {'a': 'corner', 'b': 'other_corner', 'status': 'different_contours'},
                ],
            }
        ]
        after = [
            {
                'id': 'J03',
                'R': 1,
                'design_pairs': [{'a': 'other_corner', 'b': 'corner'}, {'a': 'edge', 'b': 'other_edge'}],
                'pieces': {
                    'corner': {'edges': [0, 1, -1, 0], 'slots': {'other_corner': [90]}},
                    'edge': {'edges': [0, 1, -1, -1]},
                    'other_corner': {'edges': [0, 0, 1, -1]},
                },
            }
        ]
        replaced, retained = compare_design_pairs(before, after)
        self.assertFalse(replaced['still_authored'])
        self.assertEqual(replaced['after_degrees'], [])
        self.assertEqual(replaced['after_frame_degrees'], [])
        self.assertTrue(retained['still_authored'])
        self.assertEqual(retained['after_degrees'], [90])
        self.assertEqual(retained['after_frame_degrees'], [90])

    def test_complementary_curves_meet_along_their_entire_contour(self):
        left = {'edges': dict(zip(SIDES, (0, 1, 0, 0)))}
        right = {'edges': dict(zip(SIDES, (0, 0, 0, -1)))}
        _, left_edges = outline(left)
        _, right_edges = outline(right)
        np.testing.assert_allclose(left_edges[1], right_edges[3][::-1] + [1, 0], atol=1e-12)

    def test_flat_white_is_low_information_and_rotation_invariant(self):
        f = _feature(Image.new('RGBA', (CANVAS, CANVAS), 'white'))
        self.assertLess(f['I'], LOW_I)
        self.assertEqual(f['U'], 1)
        self.assertAlmostEqual(similarity(f, f, 1), 1.0)

    def test_realigning_a_landmark_restores_similarity(self):
        tile = Image.new('RGBA', (CANVAS, CANVAS), 'navy')
        ImageDraw.Draw(tile).rectangle((3, 8, 29, 44), fill='gold')
        a = _feature(tile)
        b = _feature(tile.transpose(Image.Transpose.ROTATE_270))
        self.assertAlmostEqual(similarity(a, b, 1), 1.0)
        self.assertLess(similarity(a, b, 0), 0.8)

    def test_flat_subscale_cannot_imply_a_difficulty_difference(self):
        self.assertEqual(normalize([0, 0]), [0, 0])
        self.assertEqual(normalize([1, 2, 5]), [0, 25, 100])

    def test_fixed_scale_uses_original_units_and_clips_at_its_ends(self):
        self.assertEqual(normalize([-1, 2, 7], [1, 5]), [0, 25, 100])
        self.assertEqual(normalize([1, 2], [0, 0]), [0, 0])
        for invalid in ([2, 1], [0, float('nan')]):
            with self.assertRaises(ValueError):
                normalize([1], invalid)

    def test_same_level_gets_same_score_when_the_other_levels_change(self):
        first = dict(M=3, Q=1, d_anchor=1, W_R=0, A_mean=0, A_max=0, N_conf=0, U=0)
        middle = dict(first, M=9, Q=3, W_R=0.5, A_mean=0.2, A_max=0.3, U=0.1)
        last = dict(first, M=18, Q=6, W_R=1, A_mean=0.6, A_max=0.8, U=0.3)
        bounds = score_levels([first, middle, last])
        fresh = dict(middle)
        score_levels([fresh], bounds)
        self.assertEqual(fresh['sdi_points'], middle['sdi_points'])
        with self.assertRaises(ValueError):
            score_levels([fresh], {'W_R': [0, 1]})


if __name__ == '__main__':
    unittest.main()
