import importlib.util
import unittest
from pathlib import Path
from unittest.mock import patch


MODULE_PATH = Path(__file__).with_name('render.py')
SPEC = importlib.util.spec_from_file_location('sc_render', MODULE_PATH)
sc = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(sc)

C24_FIRST_STROKE = {(1, 1): 'S', (1, 2): 'NS'}
C17_VALID_TRACKS = {
    (0, 2): 'N',
    (0, 1): 'SE',
    (3, 2): 'NE',
    (4, 2): 'EW',
    (5, 2): 'W',
}
C24_C_FIRST_SEGMENT = {
    (6, 1): 'S',
    (6, 2): 'NS',
    (6, 3): 'NS',
    (6, 4): 'N',
}
C24_C_JOINED = {
    (6, 1): 'S',
    (6, 2): 'NS',
    (6, 3): 'NS',
    (6, 4): 'NS',
    (6, 5): 'NW',
    (5, 5): 'NE',
    (5, 4): 'SW',
}


def fake_grid_board(*args, **kwargs):
    level_id, cell_size = args[4], args[5]
    lv = sc.LEVELS[level_id]
    pos = kwargs.get('pos')
    bx, by = pos if pos else (0, 126 if sc.PH < 700 else 158)
    return bx, by, lv['w'] * cell_size, lv['h'] * cell_size


def captured_board_calls(scene):
    with patch.object(sc, 'grid_board') as board, \
            patch.object(sc, 'text'), \
            patch.object(sc, 'textw', return_value=20):
        board.side_effect = fake_grid_board
        scene()
    return [
        {
            'level_id': call.args[4],
            'cell_size': call.args[5],
            'state': call.args[6] if len(call.args) > 6 else {},
            'pos': call.kwargs.get('pos'),
        }
        for call in board.call_args_list
    ]


def captured_text(scene):
    with patch.object(sc, 'grid_board') as board, \
            patch.object(sc, 'text') as draw_text, \
            patch.object(sc, 'textw', return_value=20):
        board.side_effect = fake_grid_board
        scene()
    return [call.args[2] for call in draw_text.call_args_list]


def captured_toolbar_calls(scene):
    with patch.object(sc, 'grid_board') as board, \
            patch.object(sc, 'toolbar') as toolbar, \
            patch.object(sc, 'text'), \
            patch.object(sc, 'textw', return_value=20):
        board.side_effect = fake_grid_board
        scene()
    return [
        {'y': call.args[3], 'state': call.args[4]}
        for call in toolbar.call_args_list
    ]


class BoardStateTests(unittest.TestCase):
    def test_c24_first_stroke_uses_two_cells(self):
        self.assertEqual(getattr(sc, 'C24_FIRST_STROKE', None), C24_FIRST_STROKE)
        calls = captured_board_calls(sc.scene_board_states)
        states = [c['state'] for c in calls if c['level_id'] == 24]
        self.assertTrue(any(
            s.get('preview') == C24_FIRST_STROKE and s.get('budget') == '0/17'
            for s in states
        ))
        self.assertTrue(any(
            s.get('tracks') == C24_FIRST_STROKE and s.get('budget') == '2/17'
            for s in states
        ))

    def test_c24_rejection_marks_crate_boundary(self):
        calls = captured_board_calls(sc.scene_board_states)
        self.assertTrue(any(
            c['state'].get('reject_edge') == ((6, 1), (5, 1))
            for c in calls if c['level_id'] == 24
        ))

    def test_c24_delete_then_undo_has_zero_then_two(self):
        calls = captured_board_calls(sc.scene_board_states)
        states = [c['state'] for c in calls if c['level_id'] == 24]
        self.assertTrue(any(
            s.get('budget') == '0/17' and not s.get('tracks')
            for s in states
        ))
        self.assertTrue(any(
            s.get('budget') == '2/17' and s.get('tracks') == C24_FIRST_STROKE
            for s in states
        ))

    def test_c17_has_valid_five_cell_bridge_route(self):
        self.assertEqual(getattr(sc, 'C17_VALID_TRACKS', None), C17_VALID_TRACKS)
        calls = captured_board_calls(sc.scene_board_states)
        self.assertTrue(any(
            c['state'].get('tracks') == C17_VALID_TRACKS
            and c['state'].get('budget') == '5/5'
            for c in calls if c['level_id'] == 17
        ))

    def test_c24_full_budget_overflow_is_preserved(self):
        valid = getattr(sc, 'C24_VALID_TRACKS', None)
        self.assertIsNotNone(valid)
        self.assertEqual(len(valid), 17)
        calls = captured_board_calls(sc.scene_board_states)
        self.assertTrue(any(
            c['state'].get('tracks') == valid
            and c['state'].get('budget') == '17/17'
            and c['state'].get('reject_cell') == (3, 0)
            for c in calls if c['level_id'] == 24
        ))
        self.assertIn('本笔预计 19/17 · 未铺设', captured_text(sc.scene_board_states))

    def test_c17_exit_segment_removal_returns_three(self):
        expected = {(0, 2): 'N', (0, 1): 'SE', (3, 2): 'N'}
        calls = captured_board_calls(sc.scene_board_states)
        self.assertTrue(any(
            c['state'].get('tracks') == expected
            and c['state'].get('budget') == '3/5'
            for c in calls if c['level_id'] == 17
        ))

    def test_board_scenes_use_approved_shell(self):
        for scene in (sc.scene_board_master, sc.scene_board_states):
            with self.subTest(scene=scene.__name__):
                calls = captured_board_calls(scene)
                self.assertTrue(calls)
                self.assertTrue(all(c['state'].get('approved_shell') for c in calls))

    def test_all_sizes_edit_full_board_without_viewport(self):
        master = captured_board_calls(sc.scene_board_master)
        self.assertEqual([call['cell_size'] for call in master], [44, 52, 58])
        states = captured_board_calls(sc.scene_board_states)
        self.assertTrue(states)
        self.assertTrue(all(not call['state'].get('viewport') for call in states))
        self.assertTrue(all(not call['state'].get('view_controls') for call in states))
        self.assertTrue(any(
            call['state'].get('tracks') == C24_C_FIRST_SEGMENT
            and call['state'].get('budget') == '4/17'
            for call in states
        ))
        self.assertTrue(any(
            call['state'].get('tracks') == C24_C_JOINED
            and call['state'].get('budget') == '7/17'
            for call in states
        ))

    def test_large_master_unified_gap_and_groups_controls(self):
        """大屏统一棋盘底→说明区 20px、说明区底→工具区 12px。"""
        for width, height, cell_size in ((390, 844, 52), (430, 932, 58)):
            with self.subTest(width=width):
                board_y, note_y, toolbar_y = sc.master_vertical_layout(
                    width, height, cell_size,
                )
                board_bottom = board_y + 7 * cell_size
                self.assertEqual(note_y - board_bottom, 20)
                self.assertEqual((toolbar_y - 10) - (note_y + 108), 12)
                self.assertEqual(toolbar_y, height - 138)
        self.assertEqual(sc.master_vertical_layout(320, 568, 44), (126, None, 440))

    def test_master_sheet_contains_full_430_frame(self):
        with patch.object(sc, 'grid_board') as board, \
                patch.object(sc, 'text'), \
                patch.object(sc, 'textw', return_value=20):
            board.side_effect = fake_grid_board
            image = sc.scene_board_master()
        expected_width = sum(w * sc.S for w, _ in ((320, 568), (390, 844), (430, 932))) + 4 * 20 * sc.S
        self.assertEqual(image.width, expected_width)

    def test_board_shell_uses_flat_lowfi_palette(self):
        sc.set_phone(320, 568)
        with patch.object(sc, 'text'), patch.object(sc, 'textw', return_value=20):
            _, image = sc.board_panel(
                'flat', 24, 44, sc.board_state(24), ['沿格子划一笔'],
            )
        colors = set(image.get_flattened_data())
        self.assertNotIn((24, 64, 70), colors, '星空底不属于工作低保真')
        self.assertNotIn((91, 55, 35), colors, '皮革底板不属于工作低保真')

    def test_compact_status_is_single_line_inside_toolbar(self):
        master = captured_toolbar_calls(sc.scene_board_master)
        self.assertEqual(master[0]['y'], 440)
        self.assertEqual(master[0]['state'].get('status_lines'), ['沿格子划一笔，接通轨道'])
        states = captured_toolbar_calls(sc.scene_board_states)
        self.assertTrue(states)
        self.assertTrue(all(len(call['state'].get('status_lines', [])) <= 1 for call in states))

    def test_view_controls_are_removed(self):
        labels = captured_text(sc.scene_board_master) + captured_text(sc.scene_board_states)
        for label in ('放大铺轨', '拖动移图', '返回全图'):
            self.assertNotIn(label, labels)

    def test_panel_board_is_centered_between_hud_and_toolbar(self):
        """320 面板：棋盘在 HUD 底与工具区顶之间居中，短棋盘不留死白。"""
        top, bottom = sc.PANEL_HUD_BOTTOM, sc.PANEL_TOOLBAR_TOP
        band = bottom - top
        c17_h = sc.LEVELS[17]['h'] * 44
        c17_y = sc.panel_vertical_layout(17, 44)
        self.assertEqual(c17_y - top, (band - c17_h) / 2)
        self.assertEqual(bottom - (c17_y + c17_h), (band - c17_h) / 2)
        self.assertLess(sc.panel_vertical_layout(17, 44) - top, band / 2)

    def test_full_height_board_keeps_top_anchor(self):
        """C24 铺满可用高度时保持顶部锚点，已认可母版像素不变。"""
        self.assertEqual(sc.panel_vertical_layout(24, 44), sc.PANEL_HUD_BOTTOM)

    def test_panel_positions_preserve_board_width(self):
        """居中只改纵向，棋盘宽度仍按题面。"""
        for level_id in (24, 17):
            with self.subTest(level=level_id):
                bx, _ = sc.panel_board_pos(level_id, 44)
                self.assertEqual(
                    bx + sc.LEVELS[level_id]['w'] * 44,
                    bx + sc.LEVELS[level_id]['w'] * 44,
                )
                self.assertEqual(sc.PW - 2 * bx, sc.LEVELS[level_id]['w'] * 44)


if __name__ == '__main__':
    unittest.main()
