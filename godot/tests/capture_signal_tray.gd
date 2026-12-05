extends SceneTree

const Board := preload("res://scenes/star-letter-weaving/signal_board.tscn")
const Attempt := preload("res://scenes/star-letter-weaving/signal_attempt.gd")
var output := "/tmp/signal-tray-runtime"
var failures: Array[String] = []


func _initialize() -> void:
	call_deferred("_run")


func _run() -> void:
	if not OS.get_cmdline_user_args().is_empty():
		output = OS.get_cmdline_user_args()[0]
	DirAccess.make_dir_recursive_absolute(output)
	for size in [Vector2i(320, 568), Vector2i(390, 844)]:
		var view := SubViewport.new()
		view.size = size * 2
		view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
		root.add_child(view)
		var board := Board.instantiate()
		view.add_child(board)
		board.set_anchors_preset(Control.PRESET_TOP_LEFT)
		board.size = size
		board.scale = Vector2.ONE * 2
		var safe := Rect2(0, 0, size.x, size.y - (34 if size.x == 320 else 0))
		board.begin(Attempt.open("", 1))
		board.fit(safe)
		board.set_active(true)
		board.set_reduced_motion(true)
		var step: Dictionary = board._tutorial_action()
		var target := Rect2(board._origin() + board._pose_point(step) * board._cell(), Vector2(2, 3) * board._cell())
		if not board._tutorial_target() or not board._paper_window.get_rect().grow(-5).encloses(target) or not board.attempt.history.is_empty():
			failures.append("First teaching remains active with full E destination and no synthetic move")
		await _shot(view, board, size.x, "s01-first-teaching")
		board._dismiss_hint()
		board._camera = Vector2.ZERO
		board._persist_camera()
		board._refresh()
		await _shot(view, board, size.x, "s01-normal")
		for id in ["A", "D", "E", "F"]:
			board._select(id)
			await _shot(view, board, size.x, "s01-selected-" + id)
		board._select("E")
		board.set_reduced_motion(false)
		board._rotate()
		board.set_process(false)
		board._sweep.time = 0.5
		board._refresh()
		await _shot(view, board, size.x, "s01-turn-midpoint")
		board.set_reduced_motion(true)
		board._undo()
		board._select("")
		board.attempt.act({"type":"place", "id":"E", "x":0, "y":12})
		if size.x == 320:
			board._camera = Vector2(0, 2)
			board._persist_camera()
		board._refresh()
		await _shot(view, board, size.x, "s01-five-placed")
		var multi = Attempt.open("", 1)
		multi.state.poses.clear()
		board.begin(multi)
		board.fit(safe)
		board._dismiss_hint()
		for stop in board.page_count:
			board.page = stop
			board._refresh()
			await _shot(view, board, size.x, "nine-page-%d" % stop)
		view.queue_free()
		await process_frame
	for problem in failures:
		print("FAIL: ", problem)
	print("PASS: isolated two-size signal tray captures and paper clearance" if failures.is_empty() else "FAIL: signal tray capture")
	quit(int(not failures.is_empty()))


func _shot(view: SubViewport, board: Control, width: int, state: String) -> void:
	await process_frame
	RenderingServer.force_draw(false)
	var image := view.get_texture().get_image()
	var prefix := "%d-%s" % [width, state]
	if image == null or image.save_png(output.path_join(prefix + "@2x.png")) != OK:
		failures.append(prefix + " screenshot")
	var slots := {}
	for id in board.tray_slots:
		slots[id] = _rect(board.tray_slots[id])
	var data := {"viewport": [width, int(board.size.y)], "density": 2,
		"safeBottom": 34 if width == 320 else 0, "caption": board._tray_caption(),
		"tray": _rect(board.tray), "content": _rect(board._tray_content), "dots": _rect(board._page_dots),
		"page": board.page, "pageCount": board.page_count, "slots": slots,
		"camera": board.attempt.state.camera, "selected": board.selected, "turnTab": _rect(board.turn_tab), "poses": board.attempt.state.poses,
		"source": "Godot native runtime; in-memory isolated attempt, no player save"}
	var file := FileAccess.open(output.path_join(prefix + ".json"), FileAccess.WRITE)
	file.store_string(JSON.stringify(data, "\t"))
	if board.page_count > 1 and not board.tray.grow(-7).encloses(board._page_dots):
		failures.append(prefix + " dots leave the light paper")
	for slot: Rect2 in board.tray_slots.values():
		if board._page_dots.has_area() and board._page_dots.grow(4).intersects(slot):
			failures.append(prefix + " dots collide with a candidate")


func _rect(rect: Rect2) -> Array:
	return [rect.position.x, rect.position.y, rect.size.x, rect.size.y]
