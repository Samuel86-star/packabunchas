extends SceneTree

const Attempt := preload("res://scenes/star-chart-puzzle/chart_attempt.gd")
const Board := preload("res://scenes/star-chart-puzzle/chart_board.tscn")
const FONT := preload("res://assets/star-journal.ttf")
var failures: Array[String] = []
var catalog: Dictionary = preload("res://assets/chart-play/catalog.tres").data.puzzles
var fixture_root := "/tmp/chart-gesture-board-%d" % OS.get_process_id()
var fixture_serial := 0
var capture := ""
var safe_bottom := 0


class FakeChannel extends RefCounted:
	var launches: Array[Dictionary] = []
	func enabled() -> bool: return true
	func configured(_channel: String) -> bool: return false
	func available(_channel: String) -> bool: return false
	func start(channel: String, id: String) -> String:
		launches.append({"channel":channel, "id":id})
		return "unavailable"
	func result(_channel: String, _id: String) -> String: return "missing"
	func ack(_channel: String, _id: String) -> void: pass


func _initialize() -> void:
	_run.call_deferred()


func check(ok: bool, message: String) -> void:
	if not ok:
		failures.append(message)
		printerr("FAIL: ", message)


func _run() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() == 2 and args[0] == "--capture":
		capture = args[1]
	elif args.size() == 1 and args[0].begins_with("--capture="):
		capture = args[0].trim_prefix("--capture=")
	if not capture.is_empty():
		DirAccess.make_dir_recursive_absolute(capture)
	DirAccess.make_dir_recursive_absolute(fixture_root)
	check(ResourceLoader.exists("res://scenes/star-chart-puzzle/chart_gesture_paint.gd"), "Chart owns a read-only gesture paint layer")
	var probe = Board.instantiate()
	root.add_child(probe)
	for method in ["_request_gesture_hint", "_sync_hint_channel", "_gesture_spec", "_stop_gesture"]:
		check(probe.has_method(method), "Chart board exposes " + method)
	probe.free()
	if not failures.is_empty():
		quit(1)
		return
	for dimensions in [Vector2i(320, 568), Vector2i(390, 844)]:
		for inset in [0, 34]:
			safe_bottom = inset
			var view := SubViewport.new()
			view.size = dimensions * 2
			view.size_2d_override = dimensions
			view.size_2d_override_stretch = true
			view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
			root.add_child(view)
			var board = Board.instantiate()
			view.add_child(board)
			board.set_anchors_preset(Control.PRESET_TOP_LEFT)
			board.size = dimensions
			board.set_sound_enabled(false)
			board._hint_channel = FakeChannel.new()
			await _j07_two_stage_and_replay(view, board)
			await _animated_two_stage(view, board)
			await _j21_cross_page_interrupt(view, board)
			await _first_touch_rotation(view, board)
			await _first_touch_drag(view, board)
			await _cross_page_lift(view, board)
			await _reference_focus_and_reduced(view, board)
			view.queue_free()
			await process_frame
	_font_coverage()
	if failures.is_empty():
		print("PASS: chart two-beat J07 replay, J21 page interruption, first touch, reference/focus and reduced motion at 320/390 safe0/34")
	quit(0 if failures.is_empty() else 1)


func _begin(view: SubViewport, board: Control, id: String):
	fixture_serial += 1
	var a = Attempt.new(fixture_root.path_join("case%d.cfg" % fixture_serial), catalog[id], catalog[id].key)
	board.begin(a)
	board.fit(Rect2(Vector2.ZERO, Vector2(view.size_2d_override) - Vector2(0, safe_bottom)))
	board.set_active(true)
	board.set_reduced_motion(true)
	board.teaching = false
	board._refresh()
	return a


func _button(view: Viewport, board: Control, key: String) -> void:
	_tap(view, board.target(key).get_global_rect().get_center())


func _tap(view: Viewport, at: Vector2) -> void:
	_touch(view, at, true)
	_touch(view, at, false)


func _touch(view: Viewport, at: Vector2, pressed: bool) -> void:
	var event := InputEventScreenTouch.new()
	event.position = at
	event.index = 0
	event.pressed = pressed
	view.push_input(event, true)


func _drag(view: Viewport, at: Vector2) -> void:
	var event := InputEventScreenDrag.new()
	event.position = at
	event.index = 0
	view.push_input(event, true)


func _wait_gesture(board: Control) -> void:
	if is_instance_valid(board._gesture_page_pause) and not board._gesture_page_pause.is_stopped():
		await board._gesture_page_pause.timeout
	for frame in 90:
		if board._gesture_paint.visible or not board._gesture_copy.is_empty():
			return
		await process_frame
	check(false, "Gesture did not start within 90 frames: " + board._gesture_copy)


func _present() -> void:
	await process_frame
	RenderingServer.force_draw(false)
	RenderingServer.force_sync()


func _shot(view: SubViewport, label: String, seek := -1.0) -> void:
	if capture.is_empty() or DisplayServer.get_name() == "headless":
		return
	var board = view.get_child(0)
	if seek >= 0.0:
		board._gesture_paint.seek(seek)
	await _present()
	var path := capture.path_join("%s-%d-safe%d.png" % [label, view.size_2d_override.x, safe_bottom])
	check(view.get_texture().get_image().save_png(path) == OK, "Capture " + path)


func _j07_two_stage_and_replay(view: SubViewport, board: Control) -> void:
	var a = _begin(view, board, "J07")
	var target := "J07-r1c2"
	a.change_page(floori(a.candidates().find(target) / 3.0) + 1)
	board._select(target)
	var before: Dictionary = a._board()
	var badge: Vector2 = board.GesturePaint.toolbar_badge_center(board._hint_lamp_center(), 1.0, board._hint_label_rect())
	_tap(view, board.viewport_point(badge))
	await _wait_gesture(board)
	await _present()
	check(board._hint_step.get("id") == target and board._hint_step.get("turns") == 2, "J07 starts one two-turn authorization")
	check(board._gesture_paint.visible and a._board() == before and a.history.is_empty(), "Gesture never moves the real piece or history")
	check(board.hint_selected == target and board.target("Rotate").visible, "Display selection exposes the real knob before rotation")
	var spec: Dictionary = board._gesture_paint.current_spec()
	check(spec.get("hand_tip") == spec.get("knob_rect", Rect2()).get_center(), "Fingertip starts at the real knob center")
	check(spec.get("turns") == 2 and spec.get("target_outline", PackedVector2Array()).size() > 2, "Two turns continue into one unique target")
	_check_rotation_badge(spec, board)
	await _shot(view, "j07-turns-two", 0.52)
	board._stop_gesture()
	check(a.rotate(), "Player rotates the authorized piece once")
	var other := ""
	for id in a.page_pieces():
		if id != target:
			other = id
			break
	a.select(other)
	a.change_page(1 if a.page != 1 else 2)
	board._refresh()
	var bytes := FileAccess.get_file_as_bytes(a._path)
	var writes: int = a.gesture_write_count
	var reveals: int = a.hint_reveal_count
	var paper: Rect2 = board._gesture_bubble_rect()
	check(paper.has_area(), "Partial turn keeps the replay paper visible")
	_tap(view, board.viewport_point(Vector2(paper.get_center().x, paper.position.y + 1)))
	await _wait_gesture(board)
	await _present()
	check(board._hint_step.get("turns") == 1 and board.hint_selected == target, "Replay restores target and remaining turn")
	check(a.gesture_write_count == writes and a.hint_reveal_count == reveals and FileAccess.get_file_as_bytes(a._path) == bytes,
		"Cross-page replay is zero-write")
	await _shot(view, "j07-replay-one", 0.42)
	board._stop_gesture()
	board._activate_display_selection()
	check(a.selected == target and a.rotate() and a.turns[target] == 0, "Player uprights but does not place")
	_button(view, board, "Hint")
	await _wait_gesture(board)
	check(board._hint_step.get("turns") == 0, "Upright replay contains only the landing beat")
	await _shot(view, "j07-landing", 1.1)


func _check_rotation_badge(spec: Dictionary, board: Control) -> void:
	var at: Vector2 = spec.get("badge_center", Vector2.INF)
	var box := Rect2(at - Vector2.ONE * 9.5, Vector2.ONE * 19)
	var bounds: Rect2 = spec.get("badge_bounds", Rect2())
	check(bounds.has_area() and bounds.encloses(box), "Turn badge stays inside its safe tray region")
	check(not box.intersects(spec.get("knob_rect", Rect2())), "Turn badge clears the knob")
	check(not box.intersects(spec.get("hand_rect", Rect2())), "Turn badge clears the right-down palm")
	check(not box.intersects(spec.get("source_bounds", Rect2())), "Turn badge clears the rotating picture")
	check(not box.intersects(board.layout.plaque), "Turn badge clears the tray plaque")
	for dot in board.Layout.dots(board.layout, board.attempt.page_count()):
		check(not box.grow(2.5).has_point(dot), "Turn badge clears page dots")


func _animated_two_stage(view: SubViewport, board: Control) -> void:
	var a = _begin(view, board, "J07")
	var target := "J07-r1c2"
	a.change_page(floori(a.candidates().find(target) / 3.0) + 1)
	board._select(target)
	board.set_reduced_motion(false)
	_button(view, board, "Hint")
	await _wait_gesture(board)
	await _present()
	check(board._gesture_paint.visible and not board._gesture_paint.reduced, "Full-motion gesture uses the animated two-beat clock")
	var before: Dictionary = a._board()
	await _shot(view, "j07-animated-turn", 0.52)
	check(a._board() == before, "Mid-rotation capture leaves geometry untouched")
	await _shot(view, "j07-animated-drag", 1.75)
	check(a._board() == before, "Mid-drag capture leaves geometry untouched")
	await _shot(view, "j07-animated-landing", 2.70)
	check(a._board() == before, "Landing capture leaves geometry untouched")
	board._stop_gesture()


func _j21_cross_page_interrupt(view: SubViewport, board: Control) -> void:
	var a = _begin(view, board, "J21")
	a.change_page(6)
	board._refresh()
	_button(view, board, "Hint")
	check(a.page == 6 and board._display_page() != 6, "Automatic target paging is display-only")
	check(not board._gesture_paint.visible and not board._gesture_page_pause.is_stopped(), "Gesture waits for the page settle beat")
	board._turn_page(5)
	check(a.page == 5 and board._gesture_page_pause.is_stopped() and not board._gesture_paint.visible,
		"Manual paging immediately cancels automatic playback")
	await create_timer(0.4).timeout
	check(not board._gesture_paint.visible, "Cancelled page timer never restarts behind the player")
	_button(view, board, "Hint")
	await _wait_gesture(board)
	await _present()
	check(board._gesture_paint.visible and board.target("Rotate").visible, "Settled cross-page target exposes its real control")
	await _shot(view, "j21-cross-page", 0.8)


func _first_touch_rotation(view: SubViewport, board: Control) -> void:
	var a = _begin(view, board, "J07")
	var target := "J07-r0c1"
	board._select(target)
	_button(view, board, "Hint")
	await _wait_gesture(board)
	await _present()
	check(board.target("Rotate").visible and board._gesture_paint.visible, "Rotation control and ghost are both visible")
	var revision: int = a._revision
	_button(view, board, "Rotate")
	check(a.turns[target] == 0 and not board._gesture_paint.visible, "First real press interrupts and rotates")
	check(a._revision == revision, "First touch rotates without writing")


func _first_touch_drag(view: SubViewport, board: Control) -> void:
	var a = _begin(view, board, "J07")
	var target := ""
	for id in a.candidates():
		if int(a.turns[id]) == 0:
			target = id
			break
	check(not target.is_empty(), "Fixture includes an upright piece")
	a.change_page(floori(a.candidates().find(target) / 3.0) + 1)
	board._select(target)
	_button(view, board, "Hint")
	await _wait_gesture(board)
	var from: Vector2 = board.viewport_point(board.slot_point(target))
	var to: Vector2 = board.viewport_point(board.cell_center(board.piece_cell(target)) + Vector2(0, board.drag_lift()))
	_touch(view, from, true)
	_drag(view, from - Vector2(0, 20))
	_drag(view, to)
	check(board.drag_id == target and not board._gesture_paint.visible, "First real drag takes ownership immediately")
	_touch(view, to, false)
	check(target in a.placed, "The same first touch can complete its real drop")


func _cross_page_lift(view: SubViewport, board: Control) -> void:
	var a = _begin(view, board, "J10")
	var target := "J10-r2c2"
	board._select(target)
	for turn in posmod(-int(a.turns[target]), 4):
		board._rotate()
	_button(view, board, "Hint")
	await _wait_gesture(board)
	for action in ["cancel", "tap", "place"]:
		board._turn_page(2)
		board._select(a.page_pieces()[0])
		_button(view, board, "Hint")
		await _wait_gesture(board)
		check(a.page == 2 and board._display_page() == 1 and board.hint_selected == target,
			"Replaying the hint shows the original piece on another page")
		var revision: int = a._revision
		var bytes := FileAccess.get_file_as_bytes(a._path)
		var start: Vector2 = board.viewport_point(board.slot_point(target))
		_touch(view, start, true)
		if action == "place":
			_drag(view, start - Vector2(0, 20))
			check(board.drag_id == target, "The first drag lifts the replayed piece")
		check(a._revision == revision and FileAccess.get_file_as_bytes(a._path) == bytes,
			action + ": pressing or lifting across hint pages leaves the save untouched")
		if action == "cancel":
			board._cancel_gesture()
		elif action == "tap":
			_touch(view, start, false)
		else:
			var end: Vector2 = board.viewport_point(board.cell_center(board.piece_cell(target)) + Vector2(0, board.drag_lift()))
			_drag(view, end)
			_touch(view, end, false)
		var cold = Attempt.new(a._path, a.puzzle, a.level_id)
		check(a._revision == revision and FileAccess.get_file_as_bytes(a._path) == bytes
			and cold._board() == a._initial_board() and cold.history.is_empty(),
			action + ": completion of the gesture never writes the activated page or placement")
		check(cold.assisted and cold.gesture.grants == a.gesture.grants and cold.gesture.total_used == 1,
			action + ": first touch preserves the original hint entitlement")
		check(a.page == 1 and (action != "place" or target in a.placed) and (action != "tap" or a.selected == target),
			action + ": the action takes effect on the visible page")


func _reference_focus_and_reduced(view: SubViewport, board: Control) -> void:
	var a = _begin(view, board, "J07")
	_button(view, board, "Hint")
	await _wait_gesture(board)
	await _present()
	check(board._gesture_paint.visible, "Gesture starts before reference test")
	board.toggle_reference()
	check(not board._gesture_paint.visible and a.obscured, "Reference immediately clears the gesture cursor")
	board.toggle_reference()
	check(not board._gesture_paint.visible and not a.obscured, "Closing reference never autoplays")
	board.set_active(false)
	board.set_active(true)
	check(not board._gesture_paint.visible, "Foreground return never autoplays")
	_button(view, board, "Hint")
	await _wait_gesture(board)
	check(board._gesture_paint.visible and not board._gesture_paint.is_processing(), "Reduced motion uses a static readable endpoint")
	await _shot(view, "reduced-motion", 1.0)


func _font_coverage() -> void:
	var copy := "×123再看一遍自愿分享本局提示已用完只剩最后一片，试试看上次指引待领取已得一次指引，点「提示」查看。暂未保存，稍后再点「提示」查看。暂时无法保存指引请重进本关再看收起提示原图"
	for character in copy:
		check(FONT.has_char(character.unicode_at(0)), "Missing glyph: " + character)
