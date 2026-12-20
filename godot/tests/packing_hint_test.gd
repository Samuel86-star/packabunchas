extends SceneTree

const Attempt := preload("res://scenes/packing/packing_attempt.gd")
const BudgetAttempt := preload("res://tests/packing_budget_attempt.gd")
const Support := preload("res://tests/packing_test_support.gd")
const Board := preload("res://scenes/packing/packing_board.tscn")
var failures: Array[String] = []
var fixture := "/tmp/packing-hints-%d.cfg" % OS.get_process_id()
var capture := ""


func _initialize() -> void:
	call_deferred("_run")


func check(value: bool, message: String) -> void:
	if not value:
		failures.append(message)


func _run() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() == 3 and args[0] == "--cold":
		var expected := int(args[2])
		var cold := Attempt.new(args[1], 1)
		check(cold.history.is_empty() and cold.placed_count() == 0, "Cold process discards unfinished moves")
		check(cold.assistance == expected, "Cold process retains confirmed assistance")
		for step in Support.cases()[0].witness:
			check(Support.apply(cold, step), "Cold recovery finishes puzzle")
		check(cold.persisted_clear and Attempt.new(args[1], 1).first_clear_assistance == expected, "Cold first clear persists confirmed attribution")
		_finish()
		return
	if args.size() == 2 and args[0] == "--capture":
		capture = args[1]
		DirAccess.make_dir_recursive_absolute(capture)
	_prefixes()
	_help_records()
	await _board_checks()
	_finish()


func _finish() -> void:
	for failure in failures:
		print("FAIL: ", failure)
	if failures.is_empty():
		print("PASS: packing full witness prefixes, hint targeting/pages, direct collapse and durable assistance including cold process recovery")
	quit(0 if failures.is_empty() else 1)


func _prefixes() -> void:
	var checked := 0
	for record: Dictionary in Support.cases():
		var state := Attempt.new("", int(record.id))
		var signature := state._signature()
		for step: Dictionary in record.witness:
			var next := state.verified_hint()
			check(not next.is_empty(), "P%02d author prefix has fully verified next action" % int(record.id))
			check(next.get("type") == step.type and next.get("id") == step.get("id") and next.get("index") == step.get("index"), "Next action retains witness owner")
			check(Support.apply(state, step), "Witness action accepted")
			checked += 1
		check(state.verified_hint().is_empty() and state.is_full(), "Completed boards reveal no further step")
		check(signature == state._signature(), "Hint facts do not change puzzle signature")
	var bad := Attempt.new("", 1)
	bad.level = bad.level.duplicate(true)
	bad.level.hintActions[-1].x = 500
	check(bad.verified_hint().is_empty(), "Invalid last action rejects otherwise legal opening hint")
	var off := Attempt.new("", 1)
	for i in 101:
		check(off.move(0, Vector3i(-1, -1, (off.poses[0].z + 1) % 4)), "History truncation fixture rotates")
	check(off.history.size() == 100 and not off.undo_reaches_opening() and off.verified_hint().is_empty(), "N-P2 capped history cannot promise opening undo")
	print("Verified packing witness prefixes: ", checked)


func _help_records() -> void:
	var state := Attempt.new(fixture, 1)
	var signature := state._signature()
	var events: Array = []
	state.verified_play_saved.connect(func(): events.append(true))
	check(state.record_hint(1) and state.record_hint(2), "Free layers can be persisted")
	check(state.hint_seen == 2 and state.assistance == Attempt.HELP_INDEPENDENT and state.history.is_empty(), "Light hints remain separate from geometry")
	check(events.is_empty() and not state.persisted_clear, "Hint-only save never advances Home or clears")
	var token := state.attempt_id
	check(state.record_hint(3) and state.assistance == Attempt.HELP_ASSISTED and state.save_ok, "Visible explicit action persists assistance")
	var restored := Attempt.new(fixture, 1)
	check(restored.attempt_id != token and restored.assistance == Attempt.HELP_ASSISTED and restored.hint_seen == 3, "Revealed answer survives cold recovery")
	for step in Support.cases()[0].witness:
		check(Support.apply(state, step), "Assisted witness completes")
	check(Attempt.new(fixture, 1).first_clear_assistance == Attempt.HELP_ASSISTED, "First clear stores actual assistance")
	state.restart()
	check(state.attempt_id != token and state.assistance == Attempt.HELP_INDEPENDENT and state.hint_seen == 0 and state.ever_assisted, "Restart separates new attempt and history")
	for step in Support.cases()[0].witness:
		check(Support.apply(state, step), "Independent replay completes")
	check(Attempt.new(fixture, 1).first_clear_assistance == Attempt.HELP_ASSISTED, "Replay never rewrites first-clear attribution")
	check(state._signature() == signature, "Assistance records preserve geometry signature")
	DirAccess.remove_absolute(fixture)

	state = Attempt.new(fixture, 1)
	state.record_hint(2)
	for step in Support.cases()[0].witness:
		check(Support.apply(state, step), "Continuous light-hint attempt finishes")
	check(Attempt.new(fixture, 1).first_clear_assistance == Attempt.HELP_INDEPENDENT, "Light hints alone preserve independent first-clear attribution")
	DirAccess.remove_absolute(fixture)
	state = Attempt.new(fixture, 1)
	state.record_hint(3)
	Support.apply(state, Support.cases()[0].witness[0])
	state.undo()
	check(state.assistance == Attempt.HELP_ASSISTED and state.hint_seen == 3, "Undo never erases answer facts")
	DirAccess.remove_absolute(fixture)

	state = Attempt.new(fixture, 1)
	state.record_hint(3)
	for step in Support.cases()[0].witness.slice(0, -1):
		Support.apply(state, step)
	DirAccess.make_dir_absolute(fixture + ".tmp")
	Support.apply(state, Support.cases()[0].witness[-1])
	check(not state.persisted_clear and state.first_clear_assistance == Attempt.HELP_ASSISTED, "Failed completion keeps only an in-memory candidate attribution")
	DirAccess.remove_absolute(fixture + ".tmp")
	state.restart()
	check(state.first_clear_assistance == Attempt.HELP_UNKNOWN and Attempt.new(fixture, 1).first_clear_assistance == Attempt.HELP_UNKNOWN,
		"Restart before any durable first clear discards the unconfirmed candidate attribution")
	DirAccess.remove_absolute(fixture)

	# Legacy valid geometry gets unknown rather than a fabricated independent label.
	state = Attempt.new(fixture, 1)
	state.record_hint(1)
	var file := ConfigFile.new()
	file.load(fixture)
	file.erase_section_key("p01", "help")
	file.save(fixture)
	var legacy := Attempt.new(fixture, 1)
	check(legacy.assistance == Attempt.HELP_UNKNOWN and not legacy._read_only, "Legacy without help remains playable and unknown")
	for step in Support.cases()[0].witness:
		check(Support.apply(legacy, step), "Legacy completes")
	check(Attempt.new(fixture, 1).first_clear_assistance == Attempt.HELP_UNKNOWN, "Legacy first clear remains unknown")
	DirAccess.remove_absolute(fixture)

	# Normal interrupted play, refused answer, and confirmed retry each cross a process boundary.
	for scenario in ["no_hint", "refused", "retry"]:
		state = Attempt.new(fixture, 1)
		check(Support.apply(state, Support.cases()[0].witness[0]), "Play an unfinished witness prefix")
		var expected := Attempt.HELP_INDEPENDENT
		if scenario != "no_hint":
			check(state.record_hint(1), "Persist only a light hint")
			check(DirAccess.make_dir_absolute(fixture + ".tmp") == OK, "Block an existing attempt's writes")
			check(state.record_hint(1) and state.record_hint(2), "Light hints remain available during refusal")
			var durable_bytes := FileAccess.get_file_as_bytes(fixture)
			check(not state.record_hint(3) and not state.save_ok, "A refused answer is withheld")
			check(state.hint_seen == 2 and state.assistance == Attempt.HELP_INDEPENDENT and not state.ever_assisted,
				"Refused reveal rolls back only tentative assistance")
			check(FileAccess.get_file_as_bytes(fixture) == durable_bytes, "Refusal preserves the saved attempt")
			DirAccess.remove_absolute(fixture + ".tmp")
			if scenario == "retry":
				check(state.record_hint(3) and state.save_ok, "Explicit retry commits before revealing")
				expected = Attempt.HELP_ASSISTED
		state = null
		var output: Array = []
		var exit_code := OS.execute(OS.get_executable_path(), ["--headless", "--path", ProjectSettings.globalize_path("res://"), "--log-file", fixture + ".log", "--script", "res://tests/packing_hint_test.gd", "--", "--cold", fixture, str(expected)], output, true)
		check(exit_code == 0, "Cold completion after %s: %s" % [scenario, output])
		check(Attempt.new(fixture, 1).first_clear_assistance == expected, "Parent reopens the durable first clear after " + scenario)
		DirAccess.remove_absolute(fixture)
		DirAccess.remove_absolute(fixture + ".log")

	# With no durable evidence at all, keep playing but do not reveal an answer.
	state = Attempt.new(fixture, 1)
	DirAccess.make_dir_absolute(fixture + ".tmp")
	check(not state.record_hint(3) and state.assistance == Attempt.HELP_INDEPENDENT and not FileAccess.file_exists(fixture), "First write refusal never releases untraceable answer")
	DirAccess.remove_absolute(fixture + ".tmp")
	check(state.record_hint(3) and state.save_ok, "First-write refusal can retry successfully")
	var old_assisted := Attempt.new(fixture, 1)
	state.restart()
	check(state.record_hint(1), "Supersede the old ledger")
	check(not old_assisted.record_hint(3) and old_assisted.assistance == Attempt.HELP_ASSISTED and old_assisted.ever_assisted,
		"Rejected repeat reveal retains assistance already confirmed for the old attempt")
	var stale := Attempt.new(fixture, 1)
	var prior_help := [stale.assistance, stale.hint_seen, stale.ever_assisted]
	state.restart()
	check(state.record_hint(2), "Advance the current ledger")
	var before := FileAccess.get_file_as_bytes(fixture)
	check(not stale.record_hint(3), "Stale instance cannot reveal an unattributed action")
	check(not stale.save_ok and FileAccess.get_file_as_bytes(fixture) == before, "Delayed hint cannot overwrite a newer attempt")
	check([stale.assistance, stale.hint_seen, stale.ever_assisted] == prior_help, "Stale rejected reveal preserves earlier assistance only")
	var deleted := Attempt.new(fixture, 1)
	prior_help = [deleted.assistance, deleted.hint_seen, deleted.ever_assisted]
	DirAccess.remove_absolute(fixture)
	check(not deleted.record_hint(3) and not FileAccess.file_exists(fixture), "Deleted attempt cannot silently recreate ownership and reveal")
	check([deleted.assistance, deleted.hint_seen, deleted.ever_assisted] == prior_help, "Deleted-file rejected reveal does not fabricate assistance")
	state = Attempt.new(fixture, 1)
	state.record_hint(1)
	file.load(fixture)
	var corrupt: Dictionary = file.get_value("p01", "help")
	var foreign := corrupt.duplicate()
	foreign.attempt_id = Attempt.new("", 2).attempt_id
	file.set_value("p01", "help", foreign)
	file.save(fixture)
	before = FileAccess.get_file_as_bytes(fixture)
	check(not Attempt.new(fixture, 1).record_hint(3) and FileAccess.get_file_as_bytes(fixture) == before,
		"A different saveId cannot supply this level's hint provenance")
	corrupt.current = "false"
	file.set_value("p01", "help", corrupt)
	file.save(fixture)
	before = FileAccess.get_file_as_bytes(fixture)
	var neighbor := Attempt.new(fixture, 2)
	neighbor.record_hint(1)
	check(not neighbor.save_ok and FileAccess.get_file_as_bytes(fixture) == before, "Malformed neighboring assistance is byte-preserved")
	DirAccess.remove_absolute(fixture)


func _tap(view: SubViewport, board: Control, key: String) -> void:
	_touch(view, board.get_node(key).get_global_rect().get_center())


func _touch(view: Viewport, point: Vector2) -> void:
	for pressed in [true, false]:
		var event := InputEventScreenTouch.new()
		event.position = point
		event.pressed = pressed
		view.push_input(event, true)


func _shot(view: SubViewport, name: String) -> void:
	if capture.is_empty():
		return
	await process_frame
	RenderingServer.force_draw(false)
	var bitmap := view.get_texture().get_image()
	check(bitmap.get_size() == view.size and bitmap.get_pixel(view.size.x / 2, 150) != Color.BLACK, "Capture contains the actual rendered board")
	check(bitmap.save_png(capture.path_join("%s-%d.png" % [name, view.size.x])) == OK, "Save actual Godot screenshot")


func _board_checks() -> void:
	for dimensions in [Vector2i(320, 568), Vector2i(390, 844)]:
		var view := SubViewport.new()
		view.size = dimensions
		view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
		root.add_child(view)
		var board := Board.instantiate()
		view.add_child(board)
		board.set_sound_enabled(false)
		board._touch_paging = true
		board.set_reduced_motion(true)
		for id in [1, 2, 8, 9, 15, 17, 25, 29]:
			var board_file := fixture + ".board-%d-%d" % [dimensions.x, id]
			var state := Attempt.new(board_file, id)
			board.begin(state)
			board.fit(Rect2(Vector2.ZERO, Vector2(dimensions) - Vector2(0, 34)), 1.0)
			board.set_active(true)
			if id in [9, 17, 29]:
				board._page = board._page_count() - 1
				board._update_tools()
			_tap(view, board, "Hint")
			await create_timer(0.5).timeout
			check(board._hint_level == 3 and not board._hint_step.is_empty(), "All campaign levels directly authorize a concrete gesture")
			var snapshot := [state.hint_seen, state.assistance, state.history.duplicate(true), state.poses.duplicate()]
			var close := board.get_node("Collapse") as Button
			if board._hint_message().is_empty():
				check(not close.visible, "A pure gesture has no standalone close")
				_touch(view, Vector2(4, dimensions.y - 6))
				check(not board._gesture_paint.visible, "Touching the board stops the hand")
			else:
				check(close.visible and close.size.x >= 44 and close.size.y >= 44, "An explanatory note keeps reachable direct close")
				check(not close.get_rect().intersects(board._grid), "Close never steals a playable grid cell")
				for partner in state.poses.size():
					if board._piece_visible(partner):
						check(not close.get_rect().intersects(board.piece_bounds(partner)), "Close does not cover any live partner")
				_tap(view, board, "Collapse")
				check(not board._hint and board._hint_level == 0, "Direct close hides the note")
			check(snapshot == [state.hint_seen, state.assistance, state.history, state.poses], "Dismissal never deepens or records an answer")
			_tap(view, board, "Hint")
			await create_timer(0.5).timeout
			check(board._hint_level == 3 and not board._hint_step.is_empty() and board._gesture_paint.visible and board._gesture_paint.can_present(board._gesture_paint._spec), "Explicit replay uses valid actual target and control geometry")
			if id in [9, 17, 29]:
				check(board._piece_visible(board._hint_target()), "N-P1 explicit target auto-pages from last pocket page")
			await _shot(view, "p%02d-gesture" % id)
			if id == 1:
				var target: int = board._hint_target()
				_touch(view, board.piece_bounds(2).get_center())
				check(board.selected == 2 and board._hint_target() == target and board._hint_step.id == "A", "N-P1 selecting another partner cannot change the authorized target")
				await _shot(view, "p01-other-selected")
				_touch(view, Vector2(4, dimensions.y - 40))
				check(board.selected == -1 and board._hint_target() == target, "Blank selection does not remove authorization")
			DirAccess.remove_absolute(board_file)
		# Preserve capped-history protection through the current gesture entry.
		var truncated_path := fixture + ".truncated" + str(dimensions.x)
		var truncated := BudgetAttempt.new(truncated_path, 15)
		board.begin(truncated)
		board.fit(Rect2(Vector2.ZERO, Vector2(dimensions) - Vector2(0, 34)), 1.0)
		var movable := -1
		for piece in truncated.poses.size():
			if truncated.poses[piece].x < 0 and not truncated.level.pieces[piece].get("heavy", false):
				movable = piece
				break
		check(movable >= 0, "Truncated history fixture has an ordinary waiting partner")
		for i in 101:
			check(truncated.move(movable, Vector3i(-1, -1, (truncated.poses[movable].z + 1) % 4)), "Truncated history fixture accepts a real rotation")
		check(not truncated.undo_reaches_opening(), "Fixture actually loses the opening undo history")
		truncated.force_timeout = true
		_tap(view, board, "Hint")
		check(board._hint_message().contains("设置") and not board._hint_message().contains("可撤销"), "N-P2 truncated history gives free settings restart guidance")
		DirAccess.remove_absolute(truncated_path)
		var blocked_path := fixture + ".page" + str(dimensions.x)
		var blocked := Attempt.new(blocked_path, 9)
		board.begin(blocked)
		board.fit(Rect2(Vector2.ZERO, Vector2(dimensions) - Vector2(0, 34)), 1.0)
		board.set_active(true)
		board._page = board._page_count() - 1
		board._update_tools()
		var old_page: int = board._page
		check(DirAccess.make_dir_absolute(blocked_path + ".tmp") == OK, "Block P09 first authorization at the real Hint button")
		_tap(view, board, "Hint")
		check(board._hint_step.is_empty() and not board._hint_focus_bounds().has_area() and board._page == old_page and board.selected < 0,
			"Refused authorization exposes no mark, target selection or page")
		check(board._hint_message().contains("再点") and blocked.hint_seen == 0 and not blocked.ever_assisted and blocked.gesture_status().total_used == 0,
			"Retry note records neither assistance nor quota for an unseen answer")
		DirAccess.remove_absolute(blocked_path + ".tmp")
		check(board._hint_step.is_empty(), "Storage recovery alone does not reveal the answer")
		_tap(view, board, "Hint")
		await create_timer(0.5).timeout
		check(board._hint_level == 3 and not board._hint_step.is_empty() and board._piece_visible(board._hint_target()), "Next tap directly retries the same concrete step")
		check(Attempt.new(blocked_path, 9).assistance == Attempt.HELP_ASSISTED, "Visible P09 answer reads back as assisted")
		board.selected = -1
		board._page = old_page
		board._update_tools()
		DirAccess.remove_absolute(blocked_path)
		_tap(view, board, "Hint")
		check(board._hint_step.is_empty() and board._page == old_page and board.selected < 0, "Lost ownership leaves pocket page and selection untouched")
		view.queue_free()
		await process_frame
