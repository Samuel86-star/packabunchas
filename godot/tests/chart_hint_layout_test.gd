extends SceneTree
## Check visual hint regions, short status and explicit samples at both phone geometries.

const Scene := preload("res://scenes/star-chart-puzzle/chart_board.tscn")
const Attempt := preload("res://scenes/star-chart-puzzle/chart_attempt.gd")

var failures: Array[String] = []
var min_size := 100.0


func _initialize() -> void:
	_run.call_deferred()


func check(ok: bool, detail: String) -> void:
	if not ok and failures.size() < 20:
		failures.append(detail)


func _run() -> void:
	var puzzles: Array = preload("res://assets/chart-play/catalog.tres").data.puzzles.values()
	check(puzzles.size() == 30, "requires all production boards")
	for logical in [Vector2i(320, 568), Vector2i(390, 844)]:
		for density in [1, 2]:
			for inset in [0, 34]:
				_measure(puzzles, logical, density, inset)
	_downsampled_window()
	for failure in failures:
		print("FAIL: ", failure)
	if failures.is_empty():
		print("PASS: 30 boards, recommendations and 656 region/step states at 1x and 2x on 320x568 and 390x844 with 0/34 safe insets; smallest %.1f px" % min_size)
	quit(int(not failures.is_empty()))


func _measure(puzzles: Array, logical: Vector2i, density: int, inset: int) -> void:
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
	var count := 0
	for level: Dictionary in puzzles:
		var a := Attempt.new("", level, level.key)
		board.attempt = a
		board.fit(Rect2(Vector2.ZERO, Vector2(logical) - Vector2(0, inset)))
		board.set_active(true)
		board.set_reduced_motion(true)
		board.teaching = false
		check(board.paint.level_title(level) == "第%d关 · %s" % [int(level.number), level.title], level.id + " title")
		check(board.layout.cell >= 44 and board.layout.goal.end.y < board.layout.board_outer.position.y, level.id + " frame clearance")
		check(board.layout.goal.size.y == (44 if board.layout.compact else 60), level.id + " short status never expands the paper")
		check(board.layout.board_outer.end.y < board.layout.plaque.position.y, level.id + " board clears the tray plaque")
		check(board.layout.teach_hide.size.x >= 44 and board.layout.teach_hide.size.y >= 44
			and board.layout.goal.encloses(board.layout.teach_hide), level.id + " explicit-step touch area remains inside paper")
		var before := a._board()
		board.toggle_reference()
		check(board.overlays == 1.0, level.id + " free reference opens")
		board.toggle_reference()
		check(board.overlays == 0.0 and a._board() == before and not a.assisted and a.hint_reveal_count == 0, level.id + " free reference closes")
		board._hint()
		var recommended: String = a.hint_recommended()
		check(not recommended.is_empty() and recommended in a.page_pieces() and a.selected.is_empty(), level.id + " recommendation is visible without selecting")
		check(not board.paint.hint_region_box().has_area() and a.hint_answer().is_empty(), level.id + " recommendation gives no board slot")
		_check_card(board, board.paint.hint_copy({}), level.id + " recommendation")
		board._hint()
		for id: String in level.trayOrder:
			var index: int = a.candidates().find(id)
			a.change_page(floori(index / 3.0) + 1)
			check(a.select(id), id + " selection")
			var reveal_count: int = a.hint_reveal_count
			board._hint()
			check(a.hint_answer().is_empty() and not a.hint.get("revealed", false)
				and board.hint_action_visible() and a.hint_reveal_count == reveal_count, id + " first visual hint offers free explicit step")
			_check_hits(board, id)
			var clue: String = board.paint.hint_copy({})
			check(clue == "看看亮起的地方", id + " short visual status")
			_check_card(board, clue, id + " region")
			var region: Rect2i = a.hint_region()
			var pool: Rect2 = board.paint.hint_region_box()
			var target_cell := Vector2i(int(a.piece(id).col), int(a.piece(id).row))
			check(region.has_point(target_cell) and region.size.x > 0 and region.size.y > 0
				and region.size.x <= 2 and region.size.y <= 2, id + " bounded region contains the target")
			check(board.layout.board.encloses(pool) and pool.size == Vector2(region.size) * board.layout.cell, id + " light pool stays within frame")
			check(a.rotate() and a.hint_region() == region, id + " rotating selected piece keeps the same broad region")
			count += 1
			board._hint_action()
			check(a.hint_visible() and not board.hint_action_visible(), id + " explicit reveal")
			var copy: String = board.paint.hint_copy(a.hint_answer())
			var expected: String = "朝向已正确" if a.turns[id] == 0 else "顺转 %d 次" % posmod(-int(a.turns[id]), 4)
			check(copy == expected, id + " explicit live turn count")
			check(not board.paint.hint_region_box().has_area() and a.hint_recommended().is_empty(), id + " explicit step replaces coarse cues")
			_check_card(board, copy, id + " step")
			var sample: Rect2 = board.layout.teach_hide
			var sample_size := 22 if board.layout.compact else 24
			var sample_center := sample.get_center() - Vector2(0, 5)
			check(board.layout.goal.encloses(Rect2(sample_center - Vector2.ONE * sample_size * .75,
				Vector2.ONE * sample_size * 1.5)), id + " zero-degree sample clears paper edges")
			count += 1
	# Press the outermost part of the real compensated surface, above the
	# original 42.23-unit hit on 390/34. Verify dispatch through the viewport.
	var a := Attempt.new("", puzzles[21], puzzles[21].key)
	board.begin(a)
	board.fit(Rect2(Vector2.ZERO, Vector2(logical) - Vector2(0, inset)))
	board.set_active(true)
	board.set_reduced_motion(true)
	board._hide_teaching()
	var id: String = a.page_pieces()[0]
	board._select(id)
	board._hint()
	var turn: int = a.turns[id]
	_touch_top_edge(view, board.target("Rotate"))
	check(a.turns[id] == (turn + 1) % 4, "viewport rotation edge hit")
	_touch_top_edge(view, board.target("HintAction"))
	check(a.hint_visible(), "viewport explicit-step edge hit")
	_touch_top_edge(view, board.target("HideNote"))
	check(not board.hint_expanded(), "viewport collapse edge hit")
	check(count == 656, "656 measured region and step states per geometry/density/inset")
	view.free()


func _check_card(board: Control, copy: String, id: String) -> void:
	var l: Dictionary = board.layout
	var box: Rect2 = board.paint.author_note_box(l)
	var body: Rect2 = board.paint.hint_body_box(box)
	var size_px := 12.0 if l.compact else 13.0
	var extent: Vector2 = board.art.ink_extent(board._canvas, copy, size_px)
	var ink := Rect2(Vector2(body.position.x, body.get_center().y - extent.y * .5), extent)
	var card: Rect2 = l.goal
	check(extent.y > 0 and card.encloses(ink.grow(0.5)) and ink.size.x <= body.size.x
		and ink.size.y <= body.size.y, id + " unabridged status fits paper without type shrinking")
	check(not ink.intersects(l.thumb), id + " thumbnail clearance")
	for key in ["HideNote", "HintAction"]:
		var target: Button = board.target(key)
		check(not target.visible or not ink.intersects(Rect2(target.position, target.size)),
			id + " " + key + " control clearance")
	check(size_px >= 9.0, id + " legible type size: " + str(size_px))
	min_size = minf(min_size, size_px)


func _check_hits(board: Control, id: String) -> void:
	var safe: Rect2 = board._effective
	var rotation: Button = board.target("Rotate")
	var hits := []
	for key in ["HintAction", "HideNote", "Rotate", "ToolReference", "Reference", "Back", "Settings"]:
		var button: Button = board.target(key)
		var hit := button.get_global_rect()
		check(hit.size.x >= 43.9999 and hit.size.y >= 43.9999 and safe.grow(0.001).encloses(hit),
			id + " viewport touch area for " + key + " " + str(hit))
		for other: Rect2 in hits:
			check(not hit.intersects(other), id + " disjoint viewport touch targets " + key)
		hits.append(hit)
	for index in board.attempt.page_pieces().size():
		check(not rotation.get_rect().intersects(board.slot_rect(index)), id + " rotate clears every piece grab")


func _downsampled_window() -> void:
	var view := SubViewport.new()
	view.size = Vector2i(390, 844)
	view.size_2d_override = Vector2i(780, 1688)
	view.size_2d_override_stretch = true
	root.add_child(view)
	var board := Scene.instantiate()
	view.add_child(board)
	board.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	board.set_sound_enabled(false)
	var level: Dictionary = preload("res://assets/chart-play/catalog.tres").data.puzzles.J22
	board.begin(Attempt.new("", level, level.key))
	board.fit(Rect2(0, 0, 780, 1620))
	board.set_active(true)
	board.set_reduced_motion(true)
	board._hide_teaching()
	board._select(board.attempt.page_pieces()[0])
	board._hint()
	for key in ["HintAction", "HideNote", "Rotate"]:
		var hit: Rect2 = view.get_stretch_transform() * board.target(key).get_global_rect()
		check(hit.size.x >= 43.9999 and hit.size.y >= 43.9999, "A downsampled project canvas still covers 44 real pixels: " + key)
	view.free()


func _touch_top_edge(view: Viewport, button: Button) -> void:
	var rect := button.get_global_rect()
	for pressed in [true, false]:
		var event := InputEventScreenTouch.new()
		event.position = Vector2(rect.get_center().x, rect.position.y + 0.25)
		event.pressed = pressed
		view.push_input(event, true)
