extends SceneTree

const Attempt := preload("res://scenes/star-letter-weaving/signal_attempt.gd")
const Board := preload("res://scenes/star-letter-weaving/signal_board.tscn")
const FONT := preload("res://assets/star-journal.ttf")
var failures: Array[String] = []
var fixture_root := "/tmp/signal-gesture-board-%d" % OS.get_process_id()
var fixture_serial := 0
var capture := ""
var safe_bottom := 0


func _initialize() -> void:
	call_deferred("_run")


func check(value: bool, message: String) -> void:
	if not value:
		failures.append(message)
		print("FAIL: ", message)


func _run() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() == 2 and args[0] == "--capture":
		capture = args[1]
	elif args.size() == 1 and args[0].begins_with("--capture="):
		capture = args[0].trim_prefix("--capture=")
		DirAccess.make_dir_recursive_absolute(capture)
	DirAccess.make_dir_recursive_absolute(fixture_root)
	for dimensions in [Vector2i(320, 568), Vector2i(390, 844)]:
		for inset in [0, 34]:
			safe_bottom = inset
			var view := SubViewport.new()
			view.size = dimensions
			view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
			root.add_child(view)
			var board := Board.instantiate()
			view.add_child(board)
			board.set_anchors_preset(Control.PRESET_TOP_LEFT)
			board.size = dimensions
			board.set_sound_enabled(false)
			await _tutorial_and_lamp(view, board)
			await _rotation_first_touch(view, board)
			await _partial_rotation(view, board)
			await _rotation_framing(view, board)
			await _opening_pair(view, board)
			await _return_receiver(view, board)
			await _off_route_note(view, board)
			view.queue_free()
			await process_frame
	_font_coverage()
	for file in DirAccess.get_files_at(fixture_root):
		DirAccess.remove_absolute(fixture_root.path_join(file))
	DirAccess.remove_absolute(fixture_root)
	if failures.is_empty():
		print("PASS: signal six-state foundation, free S01 teaching, first-touch rotation, partial turns, opening pair, retreat and glyphs at 320/390 safe0/34")
	quit(0 if failures.is_empty() else 1)


func _begin(view: SubViewport, board: Control, id: int):
	fixture_serial += 1
	var a = Attempt.open(fixture_root.path_join("case%d" % fixture_serial), id)
	board.begin(a)
	board.fit(Rect2(Vector2.ZERO, Vector2(view.size) - Vector2(0, safe_bottom)))
	board.set_active(true)
	board.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
	board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	return a


func _button(view: Viewport, board: Control, key: String) -> void:
	var target: Button = board._targets[key]
	_tap(view, target.get_global_rect().get_center())


func _tap(view: Viewport, at: Vector2) -> void:
	for pressed in [true, false]:
		var event := InputEventScreenTouch.new()
		event.position = at
		event.index = 0
		event.pressed = pressed
		view.push_input(event, true)


func _present(view: SubViewport) -> void:
	await process_frame
	RenderingServer.force_draw(false)
	RenderingServer.force_sync()


func _wait_gesture(board: Control) -> void:
	if not board._gesture_page_pause.is_stopped():
		await board._gesture_page_pause.timeout


func _shot(view: SubViewport, label: String, seek := -1.0) -> void:
	if capture.is_empty() or DisplayServer.get_name() == "headless":
		return
	if seek >= 0.0 and is_instance_valid(view.get_child(0)):
		var board = view.get_child(0)
		board._gesture_paint.seek(seek)
	await _present(view)
	var path := capture.path_join("%s-%d-safe%d.png" % [label, view.size.x, safe_bottom])
	check(view.get_texture().get_image().save_png(path) == OK, "Capture " + path)


func _tutorial_and_lamp(view: SubViewport, board: Control) -> void:
	var a = _begin(view, board, 1)
	check(board._onboarding.eligible and not a.assisted, "S01 proactive coaching does not mark assistance")
	check(a.gesture.total_used == 0, "S01 proactive coaching spends no quota")
	check(not board._gesture_paint.visible, "S01 proactive coaching never reuses the lantern ghost")
	check(not board._targets.has("NextHint") and board._gesture_copy.is_empty(), "No legacy hint drawer or long copy")
	check(board._gesture_state() == "free", "Initial lamp is free")
	_check_badge(board)
	var lamp: Vector2 = board._hint_lamp_center()
	check(board.has_method("_footer_button_rect"), "Footer drawing exposes its original core rect")
	if board.has_method("_footer_button_rect"):
		check(board._footer_button_rect(board._targets.Hint) == board._targets.Hint._core, "Bubble hit expansion cannot change footer art bounds")
	check(a.act(a._native_action(a.level.hintActions[0])), "Player independently connects the first S01 seam")
	board._update_after_move("E")
	check(board._onboarding.done and not a.assisted and a.tutorial_step == 0,
		"First legal seam retires proactive coaching without writes or assistance")
	board._undo()
	check(board._onboarding.done and a.state.poses.size() == 4,
		"Undo restores the opening without reviving coaching or consuming the hint route")
	check(a.gesture_enabled(), "S01 remains formal catalog content")
	if not a.gesture_enabled():
		for key in a.level:
			if a.level[key] != a._catalog()[0].get(key):
				print("DIFF ", key, " ", a.level[key], " vs ", a._catalog()[0].get(key))
	_button(view, board, "Hint")
	await _wait_gesture(board)
	await _present(view)
	check(board._hint_step.get("type") == "place" and board._gesture_paint.visible, "Explicit Hint starts a real placement ghost")
	check(a.assistance == "assisted" and a.gesture.total_used == 1, "Only explicit gesture marks assistance")
	check(board._gesture_state() == "replay" and board._gesture_copy.is_empty(), "Replay lamp has no top note")
	_check_bubble(board, lamp)
	await _shot(view, "free-replay", 0.85)
	check(a._apply_gesture_action(board._hint_step), "Player performs S01 placement")
	board._update_after_move("E")
	board._refresh()
	check(board._gesture_state() == "empty", "S01 reaches its one-hint cap")
	_check_bubble(board, lamp)
	await _shot(view, "empty")


func _rotation_first_touch(view: SubViewport, board: Control) -> void:
	var a = _begin(view, board, 2)
	var before: Dictionary = a.state.duplicate(true)
	var history: Array = a.history.duplicate(true)
	var camera: Vector2 = board._camera
	var card: Rect2 = board.paper_rect("A")
	for play in 3:
		_button(view, board, "Hint")
		await _wait_gesture(board)
		await _present(view)
		check(board._hint_step.get("type") == "rotate" and board._gesture_paint.visible, "S02 rotation ghost is visible")
		check(board._camera == camera and board.paper_rect("A") == card,
			"S02 tray rotation and replay keep the visible paper still")
		check(a.state == before and a.history == history and a.gesture.total_used == 1,
			"S02 replay preserves the saved camera, geometry and history with one charge")
	check(board.turn_hit.has_area(), "Real rotation target is exposed")
	_tap(view, board._layer.get_global_transform() * board.turn_hit.get_center())
	check(a.state.turns.F == 1 and not board._gesture_paint.visible, "First real press both interrupts and rotates")
	check(a.history.size() == 1, "First touch creates exactly one real action")
	await _shot(view, "first-touch")


func _rotation_framing(view: SubViewport, board: Control) -> void:
	var a = _begin(view, board, 3)
	var camera: Vector2 = board._camera
	check(not board.tray_slots.has("I"), "S03 starts with I on another tray page")
	for play in 2:
		_button(view, board, "Hint")
		await _wait_gesture(board)
		await _present(view)
		check(board.tray_slots.has("I") and board._gesture_paint.visible and board.turn_hit.has_area(),
			"S03 pages to I and exposes its real rotate control")
		check(board._camera == camera and a.gesture.total_used == 1,
			"Tray paging and replay leave the visible paper still")

	# S28 ends with a protected step. Exercise only the framing geometry,
	# without requesting or awarding a hint past the finish gate.
	a = _begin(view, board, 28)
	check(a.act(a._native_action(a.level.hintActions[0])), "S28 puts I on the paper")
	board._update_after_move("I")
	board._camera += Vector2(25, 0)
	board._refresh()
	var pane: Rect2 = board._paper_window.get_rect()
	check(not pane.intersects(board.paper_rect("I")), "The paper rotation begins outside the viewport")
	var route: Dictionary = a._gesture_route()
	check(route.get("action", {}).get("type") == "rotate" and route.action.id == "I", "S28 next move rotates the paper card")
	if not route.get("ok", false):
		return
	board._hint_step = route.action.duplicate(true)
	board._frame_gesture_target()
	check(pane.encloses(board.paper_rect("I")) and a.gesture.total_used == 0,
		"A paper rotation still frames its actual card without spending a hint")


func _partial_rotation(view: SubViewport, board: Control) -> void:
	var a = _begin(view, board, 30)
	_button(view, board, "Hint")
	await _wait_gesture(board)
	await _present(view)
	check(board._hint_step.get("turns") == 3, "S30 shows a three-turn authorization")
	check(board.selected == "G" and board.turn_tab.has_area(), "Rotate playback selects G and exposes the real green knob")
	var rotation_spec: Dictionary = board._gesture_paint.current_spec()
	check(rotation_spec.get("knob_rect") == board.turn_tab, "Fingertip targets the visible green knob center")
	_check_rotation_badge(rotation_spec, board)
	await _shot(view, "turns-three", 1.15)
	board._stop_gesture()
	board.selected = "G"
	board._place_turn()
	check(a.act({"type": "rotate", "id": "G"}), "Player turns once")
	board._update_after_move("G")
	var bytes := FileAccess.get_file_as_bytes(a._path)
	var writes: int = a.gesture_write_count
	var bubble: Rect2 = board._gesture_bubble_rect()
	check(bubble.has_area() and board._targets.Hint.get_rect().encloses(bubble), "Replay bubble shares the Hint hit target")
	_tap(view, board._layer.get_global_transform() * bubble.get_center())
	await _wait_gesture(board)
	await _present(view)
	check(board._hint_step.get("turns") == 2 and board._hint_step.get("target_turn") == 3, "Replay dynamically leaves two turns")
	check(a.gesture_write_count == writes and FileAccess.get_file_as_bytes(a._path) == bytes, "Partial rotation replay is zero-write")
	await _shot(view, "turns-two", 0.75)


func _opening_pair(view: SubViewport, board: Control) -> void:
	var a = _begin(view, board, 6)
	_button(view, board, "Hint")
	await _wait_gesture(board)
	await _present(view)
	check(board._hint_step.get("type") == "opening_pair" and board._hint_step.get("placements", []).size() == 2, "S06 demonstrates the first seam pair")
	check(board._gesture_paint.visible and a.state.poses.is_empty(), "Opening ghosts never place real cards")
	await _shot(view, "opening-pair", 0.85)
	var rotated = _begin(view, board, 23)
	_button(view, board, "Hint")
	await _wait_gesture(board)
	await _present(view)
	check(board._hint_step.get("placements", []).size() == 2, "S23 exposes two rotated anchors")
	var first: Dictionary = board._gesture_paint.current_spec().get("first", {})
	check(first.get("id") == "D", "S23 labels the actual first anchor")
	for key in ["badge_center", "label_center"]:
		var at: Vector2 = first.get(key, first.target_rect.get_center())
		check(not first.target_rect.has_point(at), "S23 " + key + " stays outside anchor symbols")
	if board._hint_step.get("placements", []).size() == 2:
		check(board._hint_step.placements[0].turns == 1 and board._hint_step.placements[1].turns == 1, "S23 shows both required rotations")
	await _shot(view, "opening-pair-rotated", 1.15)
	board._stop_gesture()
	check(rotated.act({"type": "rotate", "id": "D"}), "S23 player rotates first anchor")
	check(rotated.act({"type": "place", "id": "D", "x": 37, "y": -19}), "S23 player places first anchor anywhere")
	board._update_after_move("D")
	board._refresh()
	_button(view, board, "Hint")
	await _wait_gesture(board)
	await _present(view)
	check(board._hint_step.get("placements", []).size() == 2 and board._hint_step.placements[1].x == 34 and board._hint_step.placements[1].y == -19, "S23 replay translates second anchor to the real first card")
	await _shot(view, "opening-pair-translated", 1.15)


func _return_receiver(view: SubViewport, board: Control) -> void:
	var a = _begin(view, board, 25)
	check(a.act(a._native_action(a.level.hintActions[0])), "S25 independently places the new anchor")
	board._update_after_move("F")
	board._refresh()
	_button(view, board, "Hint")
	await _wait_gesture(board)
	await _present(view)
	check(board._hint_step.get("type") == "return", "S25 demonstrates a tray return")
	var spec: Dictionary = board._gesture_paint.current_spec()
	var receiver: Rect2 = spec.get("pocket_rect", Rect2())
	check(receiver.has_area() and board.tray.encloses(receiver), "Return receiver stays inside the tray")
	check(not receiver.intersects(board._tray_label), "Return receiver clears the tray plaque")
	if board.page_count > 1:
		check(not receiver.intersects(board._page_dots), "Return receiver clears page dots")
	check(receiver.encloses(spec.get("target_rect", Rect2())), "Return ghost lands inside the valid receiver")
	await _shot(view, "return-receiver", 0.85)


func _off_route_note(view: SubViewport, board: Control) -> void:
	var a = _begin(view, board, 11)
	var fixtures: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://tests/fixtures/stage1-signal.json"))
	for step in fixtures.levels[10].counterexamples[0].actions:
		if step.type != "read":
			a.act(a._native_action(step))
	board.begin(a)
	board.fit(Rect2(Vector2.ZERO, Vector2(view.size) - Vector2(0, safe_bottom)))
	board.set_active(true)
	var used: int = a.gesture.total_used
	_button(view, board, "Hint")
	check(board._gesture_copy == "先撤销或取回外侧卡", "Dead end gets one short retreat note")
	check(a.gesture.total_used == used and not board._gesture_paint.visible, "Dead end neither charges nor plays")
	check(board._targets.CloseHint.visible, "Short note owns an independent close target")
	_check_badge(board)
	await _shot(view, "off-route")


func _check_badge(board: Control) -> void:
	var lamp := _lamp_rect(board)
	var label: Rect2 = board._hint_label_rect()
	var at: Vector2 = board.GesturePaint.toolbar_badge_center(lamp.get_center(), 1.0, label)
	var box := Rect2(at - Vector2.ONE * 10, Vector2.ONE * 20)
	var core: Rect2 = board._targets.Hint._core
	check(core.encloses(box) and not box.intersects(lamp), "Badge sits inside Hint and clears the wick")
	check(box.position.x >= label.end.x and at.y < label.position.y and not box.intersects(label),
		"Badge hangs off the upper right of the final Hint glyph")


func _check_bubble(board: Control, lamp: Vector2) -> void:
	var box: Rect2 = board._gesture_bubble_rect()
	var hint: Button = board._targets.Hint
	check(board._hint_lamp_center().is_equal_approx(lamp), "Hint state does not shift the lamp")
	var label: Rect2 = board._hint_label_rect()
	var tip: Vector2 = board.GesturePaint.bubble_tip(lamp, box, 1.0, label)
	check(box.has_area() and not box.intersects(label) and not box.intersects(_lamp_rect(board)),
		"Paper clears the Hint label and lamp")
	check(tip.x > label.end.x and tip.distance_to(Vector2(label.end.x, label.position.y)) <= 4
		and tip.y > box.end.y and hint._core.has_point(tip), "Paper points to the last Hint glyph")
	check(not box.intersects(board.tray) and not board._tray_caption().is_empty(), "Paper leaves the tray caption visible")
	check(hint._paper == box and hint._has_point(box.position + Vector2(4, 0.5) - hint.position),
		"Paper and touch area still match after releasing Hint")
	check(hint.get_rect().encloses(box) and not box.intersects(board._targets.Read.get_rect())
		and not box.intersects(board._targets.Undo.get_rect()), "Only Hint owns the paper")


func _lamp_rect(board: Control) -> Rect2:
	var lamp: Vector2 = board._hint_lamp_center()
	return Rect2(lamp - Vector2(6.75, 8.25), Vector2(13.5, 16.5))


func _check_rotation_badge(spec: Dictionary, board: Control) -> void:
	var at: Vector2 = spec.get("badge_center", Vector2.INF)
	var box := Rect2(at - Vector2.ONE * 9.5, Vector2.ONE * 19)
	var bounds: Rect2 = spec.get("badge_bounds", Rect2())
	check(bounds.has_area() and bounds.encloses(box), "Rotation badge stays inside the tray")
	check(not box.intersects(spec.get("knob_rect", Rect2())), "Rotation badge clears the real knob")
	check(not box.intersects(board._tray_label), "Rotation badge clears the tray plaque")
	if board.page_count > 1:
		check(not box.intersects(board._page_dots), "Rotation badge clears page dots")


func _font_coverage() -> void:
	var copy := "×123再看一遍自愿分享本局提示已用完先撤销或取回外侧卡只剩最后一步自己试试暂时记不住一步稍后再收起上次指引待领取已得一次指引，点「提示」查看。暂未保存，稍后再点「提示」查看。暂时无法保存指引点后看这请重进本关再看这次暂时无法领取正在待选再接已满查缝多放拖回点卡转向向上横滑翻页七张连成译读开信·，"
	copy += "选卡后点旋钮剩下两张不用接把多放的卡拖回这里七张连成一组检查接缝"
	for character in copy:
		check(FONT.has_char(character.unicode_at(0)), "Missing glyph: " + character)
