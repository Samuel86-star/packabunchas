extends SceneTree
## Chart lantern states, core-only footer art and short-note geometry.

const Scene := preload("res://scenes/star-chart-puzzle/chart_board.tscn")
const Attempt := preload("res://scenes/star-chart-puzzle/chart_attempt.gd")
const FONT := preload("res://assets/star-journal.ttf")
var failures: Array[String] = []


func _initialize() -> void:
	_run.call_deferred()


func check(ok: bool, detail: String) -> void:
	if not ok:
		failures.append(detail)
		printerr("FAIL: ", detail)


func _run() -> void:
	var puzzles: Dictionary = preload("res://assets/chart-play/catalog.tres").data.puzzles
	for logical in [Vector2i(320, 568), Vector2i(390, 844)]:
		for density in [1, 2]:
			for inset in [0, 34]:
				_measure(puzzles.J07, logical, density, inset)
	_short_note(puzzles.J04)
	_font_coverage()
	if failures.is_empty():
		print("PASS: chart six lantern states, core-only footer, badges, bubbles and final-piece short note at 320/390 safe0/34")
	quit(0 if failures.is_empty() else 1)


func _board(level: Dictionary, logical: Vector2i, density: int, inset: int, save_path := "") -> Array:
	var view := SubViewport.new()
	view.render_target_update_mode = SubViewport.UPDATE_DISABLED
	view.size = logical * density
	view.size_2d_override = logical
	view.size_2d_override_stretch = true
	root.add_child(view)
	var board := Scene.instantiate()
	view.add_child(board)
	board.set_sound_enabled(false)
	board.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	var a := Attempt.new(save_path, level, level.key)
	board.begin(a)
	board.fit(Rect2(Vector2.ZERO, Vector2(logical) - Vector2(0, inset)))
	board.set_active(true)
	board.set_reduced_motion(true)
	board.teaching = false
	board._refresh()
	return [view, board, a]


func _measure(level: Dictionary, logical: Vector2i, density: int, inset: int) -> void:
	var fixture := _board(level, logical, density, inset)
	var view: SubViewport = fixture[0]
	var board: Control = fixture[1]
	var a = fixture[2]
	a.advance_hint()
	board._refresh()
	check(board.target("Hint").visible and not board._targets.has("HintAction"), "Hint remains in place without Show Step")
	check(board._gesture_copy.is_empty() and not board._gesture_paint.visible, "Legacy actions cannot start a gesture or open a note")
	check(not board.paint.hint_region_box().has_area(), "Legacy 2x2 region never returns")
	var center: Vector2 = board._hint_lamp_center()
	var label_box: Rect2 = board._hint_label_rect()
	for state in ["free", "replay", "share", "video", "claim", "empty"]:
		board._gesture_lamp = state
		board._gesture_free = 1
		var hint: Button = board.target("Hint")
		hint.set_paper(board._gesture_bubble_rect())
		var core: Rect2 = hint._core
		check(board._footer_button_rect(hint) == core, state + " footer art uses original core")
		var lamp_size := Vector2(13.5, 16.5) if board.layout.compact else Vector2(17, 20)
		var lamp := Rect2(board._hint_lamp_center() - lamp_size * 0.5, lamp_size)
		var label: Rect2 = board._hint_label_rect()
		check(lamp.get_center().is_equal_approx(center) and label.is_equal_approx(label_box),
			state + " keeps the lantern and label in place")
		var reference: Rect2 = board.target("ToolReference").visual_bounds
		if state in ["free", "video", "claim"]:
			var at: Vector2 = board.GesturePaint.toolbar_badge_center(center, 1.0, label)
			var badge := Rect2(at - Vector2.ONE * 10, Vector2.ONE * 20)
			check(core.encloses(badge), state + " badge stays inside the clean core edge")
			check(badge.position.x >= label.end.x and at.y < label.position.y and not badge.intersects(lamp)
				and not badge.intersects(label), state + " badge hangs off the upper right of the final Hint glyph")
			check(not badge.intersects(reference) and not badge.intersects(board.layout.tray), state + " badge clears neighbor and tray")
			check(Rect2(Vector2.ZERO, board.layout.view).encloses(badge), state + " badge clears screen edges")
		else:
			var bubble: Rect2 = board._gesture_bubble_rect()
			board.pressed_depth["Hint"] = 1.0
			check(board._gesture_bubble_rect() == hint._paper, state + " press depth leaves the paper on its hit target")
			board.pressed_depth["Hint"] = 0.0
			check(bubble.has_area() and bubble.position.x >= core.position.x and bubble.end.x <= core.end.x,
				state + " paper stays within the width of Hint")
			var tip: Vector2 = board.GesturePaint.bubble_tip(center, bubble, 1.0, label)
			check(tip.x > label.end.x and tip.distance_to(Vector2(label.end.x, label.position.y)) <= 4
				and tip.y > bubble.end.y and core.has_point(tip), state + " paper points to the last Hint glyph")
			check(hint._has_point(bubble.position + Vector2(4, 1) - hint.position), state + " upper paper edge activates Hint")
			check(not bubble.intersects(lamp) and not bubble.intersects(label), state + " bubble clears lantern and label")
			check(not bubble.intersects(reference) and not bubble.intersects(board.layout.tray), state + " bubble clears neighbor and tray")
			check(Rect2(Vector2.ZERO, board.layout.view).encloses(bubble), state + " bubble clears screen edges")
		var expected_hit := core
		if board._gesture_bubble_rect().has_area():
			expected_hit = expected_hit.merge(board._gesture_bubble_rect())
		check(hint.get_rect().encloses(expected_hit), state + " paper shares the single Hint hit target")
		var hit: Rect2 = view.get_stretch_transform() * hint.get_global_rect()
		check(hit.size.x >= 43.9999 and hit.size.y >= 43.9999, state + " keeps a 44px hit area")
	view.free()


func _short_note(level: Dictionary) -> void:
	var fixture := _board(level, Vector2i(320, 568), 1, 34, "/tmp/chart-hint-layout-%d.cfg" % OS.get_process_id())
	var view: SubViewport = fixture[0]
	var board: Control = fixture[1]
	var a = fixture[2]
	while a.candidates().size() > 1:
		var id: String = a.page_pieces()[0]
		a.select(id)
		while a.turns[id] != 0:
			a.rotate()
		var target: Dictionary = a.piece(id)
		a.release_piece(id, int(target.row), int(target.col))
	board._refresh()
	var bytes := FileAccess.get_file_as_bytes(a._path)
	board._hint()
	check(board._gesture_copy == "只剩最后一片，试试看", "Final piece gets the exact free short note")
	check(board._gesture_copy.length() <= 14 and board.target("HideNote").visible and board.target("Hint").visible,
		"Short note owns close while replay entrance stays in place")
	check(a.gesture.total_used == 0 and not a.assisted and FileAccess.get_file_as_bytes(a._path) == bytes,
		"Final-piece guard performs no accounting or write")
	var extent: Vector2 = board.art.ink_extent(board._canvas, board._gesture_copy, 11)
	var left: float = board.layout.thumb.end.x + 8
	var width: float = board.layout.teach_hide.position.x - 5 - left
	check(extent.x <= width, "Short note fits the goal paper without shrinking")
	board._hide_note()
	check(board._gesture_copy.is_empty() and board.target("Hint").visible, "Closing note preserves Hint")
	view.free()


func _font_coverage() -> void:
	var copy := "×123再看一遍自愿分享本局提示已用完只剩最后一片，试试看上次指引待领取已得一次指引，点「提示」查看。暂未保存，稍后再点「提示」查看。暂时无法保存，请重试存档已变化，请重进本关稍后再点提示收起"
	for character in copy:
		check(FONT.has_char(character.unicode_at(0)), "Missing glyph: " + character)
