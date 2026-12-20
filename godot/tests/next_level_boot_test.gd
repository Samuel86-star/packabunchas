extends "res://tests/ch1_durability_test.gd"

## Reuse the real Boot and converted legal solutions. These checks exercise
## result controls through viewport input; durability_test owns cold recovery.
const InputFixture := preload("res://tests/home_interaction_test.gd")
const FIVE_BOARDS := {"packing": "PackingBoard", "chart": "ChartBoard", "bridge": "BridgeBoard", "convoy": "ConvoyBoard", "signal": "SignalBoard"}


func _run() -> void:
	view = SubViewport.new()
	root.add_child(view)
	for dimensions in [Vector2i(320, 568), Vector2i(390, 844)]:
		view.size = dimensions
		for station: String in FIVE_BOARDS:
			await check_continuation(station, (Convoy.levels().size() if station == "convoy" else 30) if dimensions.x == 390 else 7)
	view.queue_free()
	await process_frame
	await create_timer(1.0).timeout
	for failure in failures:
		print("FAIL: ", failure)
	if failures.is_empty():
		print("PASS: five real result buttons, 320/390 layouts, next authored level, chapter crossing, final return, replay, failed write retry and duplicate input")
	quit(int(not failures.is_empty()))


func primary(board: Control, station: String) -> Button:
	if station == "packing":
		return board._targets[&"Return"]
	if station == "signal":
		return board._letter
	if station == "chart" and board.next_level() == 0:
		check(not board.target("Return").visible, "Route-origin J30 has no duplicate bottom exit")
		return board.target("Back")
	return board.target("Return")


func click(button: Button) -> void:
	check(button.is_visible_in_tree() and not button.disabled, "Actual result control is actionable: " + str(button.accessibility_name))
	if button.is_visible_in_tree() and not button.disabled:
		var at := button.get_global_rect().get_center()
		var host := button.get_viewport()
		check(host.get_visible_rect().has_point(at), "Result control lies within the portrait viewport")
		InputFixture.mouse(host, at, true)
		InputFixture.mouse(host, at, false)


func level_number(board: Control, station: String) -> int:
	if station == "chart":
		return int(board.attempt.level_id)
	if station == "packing":
		return int(board.attempt.level.id)
	return int(board.attempt.level.get("number", str(board.attempt.level.id).get_slice(":", 1)))


func finish(board: Control, station: String, number: int) -> void:
	if station == "chart":
		var a = board.attempt
		while not a.completed:
			var id: String = a.page_pieces()[0]
			check(a.select(id), "Chart selects a real unsolved piece")
			for turn in posmod(-int(a.turns[id]), 4):
				check(a.rotate(), "Chart rotates toward the authored placement")
			var piece: Dictionary = a.piece(id)
			check(a.release_piece(id, piece.row, piece.col).ok, "Chart accepts the authored solution")
		board.progress_changed.emit()
		board.motion.begin("A")
		board.motion.settle()
		board._refresh()
	else:
		complete(board, station, number, false)
	check(board.attempt.persisted_clear, "%s %d has a durable solved result" % [station, number])


func check_continuation(station: String, last: int) -> void:
	var folder := "/tmp/next-level-%d/%d-%s" % [OS.get_process_id(), view.size.x, station]
	var boot := await open_boot(folder)
	if boot == null:
		return
	var route := await enter_station(boot, station)
	var catalog_last := Convoy.levels().size() if station == "convoy" else 30
	route.level_requested.emit(1)
	var shown_routes: Array[bool] = []
	route.visibility_changed.connect(func():
		if route.is_visible_in_tree():
			shown_routes.append(true))
	var board := boot.get_node(FIVE_BOARDS[station]) as Control
	for number in range(1, last + 1):
		check(board.visible and not route.visible and level_number(board, station) == number,
			"%s starts exactly level %d without presenting the route" % [station, number])
		if level_number(board, station) != number:
			break
		finish(board, station, number)
		var button := primary(board, station)
		if station == "packing":
			check(board._taking_off and button.accessibility_name == "跳过起飞",
				"%s %d starts takeoff immediately after its durable clear" % [station, number])
		else:
			var expected := "继续第%d关" % (number + 1) if number < catalog_last else "返回航线"
			check(button.accessibility_name == expected, "%s %d result label is %s, got %s" % [station, number, expected, button.accessibility_name])
		var previous = board.attempt
		shown_routes.clear()
		if number == 1 and station != "packing":
			# Closing a signal letter precedes signing; block both safely on disk.
			var bytes := FileAccess.get_file_as_bytes(previous._path)
			check(DirAccess.make_dir_absolute(previous._path + ".tmp") == OK, "Refuse result write in isolated fixture")
			click(button)
			check(board.visible and not route.visible and board.attempt == previous and not previous.receipt_consumed,
				station + " failed completion write keeps the original result available")
			check(FileAccess.get_file_as_bytes(previous._path) == bytes, station + " failed continuation preserves saved bytes")
			DirAccess.remove_absolute(previous._path + ".tmp")
		if station == "packing":
			board._takeoff_motion.advance(20.0)
		else:
			click(button)
		# A delayed second activation of the same native control must not skip.
		button.pressed.emit()
		if station == "signal" and number < catalog_last:
			check(await until(func(): return not board.is_level_handoff_active(), 2500),
				"Signal continuation finishes its bounded input gate")
		if number < catalog_last:
			check(board.visible and not route.visible and not boot._modal_open and level_number(board, station) == number + 1,
				"%s %d result click directly opens %d with no route/modal" % [station, number, number + 1])
			check(shown_routes.is_empty(), station + " never reveals the route between adjacent boards")
			check(route.level_state(number) == &"complete" and route.level_state(number + 1) == &"current",
				station + " confirms the solved node and unlocks exactly its successor")
		else:
			check(route.visible and not board.visible and route.level_state(catalog_last + 1) == &"unavailable", station + " final result returns to route with no invented level")
		if station != "packing":
			check(previous.receipt_consumed, station + " continuation consumes the original receipt once")
		if number < catalog_last and level_number(board, station) != number + 1:
			break
	# Explicit exit stays separate from the result primary action.
	if board.visible:
		var back: Button = board._targets[&"Back"] if station == "packing" else (board._back if station == "signal" else board.target("Back"))
		click(back)
	check(route.visible and not board.visible, station + " top Back exits to the route")
	# Farther progress must not turn a replay's Continue into 'first uncleared'.
	route.level_requested.emit(1)
	check(board.visible and level_number(board, station) == 1, station + " opens a cleared level for genuine replay")
	finish(board, station, 1)
	if station == "packing":
		check(primary(board, station).accessibility_name == "跳过起飞", station + " replay starts its standard takeoff")
		board._takeoff_motion.advance(20.0)
	else:
		check(primary(board, station).accessibility_name == "继续第2关", station + " replay label uses current + 1 despite later unlocks")
		click(primary(board, station))
		if station == "signal":
			check(await until(func(): return not board.is_level_handoff_active(), 2500),
				"Signal replay continuation finishes its bounded input gate")
	check(board.visible and not route.visible and level_number(board, station) == 2, station + " replay continues to the already cleared second level")
	check(not board.attempt.is_full() if station == "packing" else (not board.attempt.solved if station == "signal" else not board.attempt.completed),
		station + " already cleared successor opens as an editable replay")
	boot.queue_free()
	await process_frame
