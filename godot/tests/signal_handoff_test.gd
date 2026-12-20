extends "res://tests/next_level_boot_test.gd"

## The existing attempt/board suites own solving and receipt permutations.
## This suite owns the asynchronous bridge from the actual letter to S02.
const Attempt := preload("res://scenes/star-letter-weaving/signal_attempt.gd")
const Board := preload("res://scenes/star-letter-weaving/signal_board.tscn")


func _run() -> void:
	var titles := ["第一封来信", "风里的来信", "两岸的灯", "一路灯火", "相似的邮戳", "一张白纸"]
	var board := Board.instantiate()
	for number in range(1, 31):
		var level: Dictionary = Attempt.open("", number).level
		var expected: String = titles[number - 1] if number <= titles.size() else level.title
		check(board._display_title(level) == expected, "Board and handoff display the intended title for " + level.localId)
	board.free()
	view = SubViewport.new()
	root.add_child(view)
	for dimensions in [Vector2i(320, 568), Vector2i(390, 844)]:
		view.size = dimensions
		for reduced in [false, true]:
			await _real_continuation(reduced)
		for after_swap in [false, true]:
			await _background_continuation(after_swap)
		await _session_boundaries()
		await _write_retry(false)
		await _write_retry(true)
		await _cold_pending()
		for pending_letter in [false, true]:
			await _successor_restore(pending_letter)
		await _replaced_successor()
		await _last_level()
		await _lifecycle()
	view.queue_free()
	await process_frame
	await create_timer(1.0).timeout
	for failure in failures:
		print("FAIL: ", failure)
	if failures.is_empty():
		print("PASS: Signal real S01 letter to S02 3/7, 0.95/0.12s input gates, duplicate input, lifecycle, session reset, pending receipt/write retry, successor opening/letter recovery and final return at 320/390")
	quit(int(not failures.is_empty()))


func _folder(tag: String) -> String:
	return "/tmp/signal-handoff-%d/%d-%s" % [OS.get_process_id(), view.size.x, tag]


func _new_boot(tag: String) -> Control:
	var boot := await open_boot(_folder(tag))
	if boot != null:
		var route := await enter_station(boot, "signal")
		route.level_requested.emit(1)
	return boot


func _letter(boot: Control, reduced: bool) -> Control:
	var board: Control = boot._signal_board
	finish(board, "signal", 1)
	check(board._reading == &"letter", "Authored S01 solution reaches the actual letter")
	boot.reduced_motion = reduced
	board.set_reduced_motion(reduced)
	return board


func _advance(board: Control, delta: float) -> void:
	# Drive the same process path without wall-clock/frame jitter at boundaries.
	board.set_process(false)
	board._process(delta)
	board.set_process(false)


func _screen(board: Control, point: Vector2) -> Vector2:
	return board._layer.get_global_transform() * point


func _tap(at: Vector2) -> void:
	InputFixture.mouse(view, at, true)
	InputFixture.mouse(view, at, false)


func _real_continuation(reduced: bool) -> void:
	var boot := await _new_boot("normal-" + str(reduced))
	if boot == null:
		return
	var board := _letter(boot, reduced)
	var route: Control = boot._station_route
	var source = board.attempt
	var events: Array[Dictionary] = []
	var routes: Array[bool] = []
	board.continue_requested.connect(func(receipt: Dictionary): events.append(receipt))
	route.visibility_changed.connect(func():
		if route.visible:
			routes.append(true))
	var sheet: Rect2 = board._letter_rect()
	var button: Button = board._letter
	check(not sheet.intersects(button.get_rect()), "Continue hit target remains outside the letter")
	for point in [sheet.get_center(), sheet.position + Vector2(16, 16), sheet.end - Vector2(16, 16)]:
		_tap(_screen(board, point))
	check(events.is_empty() and source.letter_pending and not source.receipt_consumed,
		"Actual letter interior taps cannot consume or start a handoff")
	click(button)
	check(board.is_level_handoff_active() and board.attempt == source and source.receipt_consumed,
		"Continue signs the real result then starts a visible handoff before replacing S01")
	check(board.wechat_has_motion(), "The renderer activity gate remains awake during the handoff")
	button.pressed.emit()
	board.request_continue()
	board.request_back()
	check(events.size() == 1 and not route.visible, "Repeated result and back input cannot duplicate or exit the handoff")
	var swap := 0.06 if reduced else 0.30
	var duration := 0.12 if reduced else 0.95
	_advance(board, swap - 0.001)
	check(board.attempt == source and board.is_level_handoff_active(), "The old letter remains until the authored swap boundary")
	var old_tray_serial: int = board._cache.serials.tray_static
	_advance(board, 0.002)
	var target = board.attempt
	check(target != source and target.level.localId == "S02" and target.state.poses.size() == 3
		and target.state.poses == target.level.initialPoses and not target.solved,
		"Swap opens the catalog's genuine S02 with its three starter cards, never a solved preview")
	check(board.is_level_handoff_active() and board._reading == &"" and not route.visible,
		"The new board exists under the remaining input gate")
	check(is_equal_approx(board._gesture_lamp_canvas.modulate.a, board._footer_view.modulate.a),
		"No hint counter floats below the destination title before the footer is revealed")
	var before: Dictionary = target.state.duplicate(true)
	_tap(_screen(board, board.tray_slots.values()[0].get_center()))
	board._targets.Hint.pressed.emit()
	board._targets.Undo.pressed.emit()
	board._targets.Read.pressed.emit()
	board._menu.pressed.emit()
	board._back.pressed.emit()
	board._press_pointer(board.tray_slots.values()[0].get_center(), 0)
	board._release_pointer(board.tray_slots.values()[0].get_center())
	check(target.state == before and board.selected.is_empty() and not board._gesture_paint.visible and board._hint_step.is_empty()
		and not boot._modal_open and not route.visible, "Stale controls and pointer input cannot mutate S02 during reveal")
	var elapsed := swap + 0.001
	if not reduced:
		var swap_serials: Dictionary = board._cache.serials.duplicate()
		check(swap_serials.tray_static == old_tray_serial, "The board exchange leaves tray rendering for a later frame")
		_advance(board, 0.10)
		elapsed += 0.10
		swap_serials.tray_static += 1
		check(swap_serials == board._cache.serials, "Only the tray is baked before the card reveal")
	_advance(board, duration - elapsed - 0.001)
	check(board.is_level_handoff_active() and board._targets.Hint.disabled,
		"Input stays locked through the final millisecond")
	_advance(board, 0.002)
	check(not board.is_level_handoff_active() and board._active and not board._targets.Hint.disabled
		and not board._back.disabled and not board._menu.disabled, "The authored duration restores board and navigation input")
	check(board._gesture_lamp_canvas.modulate == Color.WHITE and board._gesture_lamp_canvas.position == Vector2.ZERO,
		"Handoff restores the hint lamp along with the destination controls")
	check(events.size() == 1 and board.attempt == target and routes.is_empty()
		and route.level_state(1) == &"complete" and route.level_state(2) == &"current",
		"Exactly one signed S01 continuation opens exactly S02 without a route flash")
	var id: String = board.tray_slots.keys()[0]
	_tap(_screen(board, board.tray_slots[id].get_center()))
	check(board.selected == id, "The new board accepts a real card tap immediately after the gate")
	for canvas: Control in [board._story_result, board._front, board._chrome_view, board._header_view,
			board._paper_static_view, board._paper_paint, board._tray_static_view, board._tray_paint, board._footer_view]:
		check(canvas.modulate == Color.WHITE and canvas.position == Vector2.ZERO,
			"Finished handoff restores alpha and offset for " + str(canvas.name))
	_check_rotated_tray_hint(board, reduced)
	boot.queue_free()
	await process_frame


func _check_rotated_tray_hint(board: Control, reduced: bool) -> void:
	# Recreate the S02 playtest tray through the live controls after signing S01.
	for pair in [["B", 2], ["E", 2], ["F", 2], ["G", 3]]:
		_tap(_screen(board, board.tray_slots[pair[0]].get_center()))
		check(board.selected == pair[0], "Select S02 tray card " + pair[0])
		if not reduced:
			board._tab_fx.advance(0.3)
		for turn in pair[1]:
			_tap(_screen(board, board.turn_tab.get_center()))
			_advance(board, 0.25)
	var a = board.attempt
	var before: Dictionary = a.state.duplicate(true)
	check(before.turns.B == 2 and before.turns.E == 2 and before.turns.F == 2 and before.turns.G == 0
		and before.poses == a.level.initialPoses, "S02 has the observed tray and original A/C/D column")
	click(board._targets.Hint)
	check(board._hint_step.get("id") == "F" and board._hint_step.get("turns") == 3
		and board._gesture_paint.visible and board._gesture_copy.is_empty() and board._gesture_suspects.is_empty()
		and a.state == before and a.gesture.total_used == 1, "S02 shows one three-turn gesture without advising a retreat")


func _background_continuation(after_swap: bool) -> void:
	var boot := await _new_boot("background-" + str(after_swap))
	if boot == null:
		return
	var board := _letter(boot, false)
	var source = board.attempt
	var events: Array[Dictionary] = []
	board.continue_requested.connect(func(receipt: Dictionary): events.append(receipt))
	click(board._letter)
	_advance(board, 0.4 if after_swap else 0.1)
	boot.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	check(board.attempt.level.localId == "S02" and source.receipt_consumed and not board._active
		and not board.is_level_handoff_active() and board._targets.Hint.disabled,
		"Actual application pause settles S02 while the real Boot keeps input suspended")
	boot.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	boot.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
	check(board._active and not board._targets.Hint.disabled and not boot._station_route.visible
		and events.size() == 1, "Actual resume restores one settled S02 without replaying continuation")
	var id: String = board.tray_slots.keys()[0]
	_tap(_screen(board, board.tray_slots[id].get_center()))
	check(board.selected == id, "Resumed S02 accepts native pointer input")
	boot.queue_free()
	await process_frame


func _session_boundaries() -> void:
	var boot := await _new_boot("session")
	if boot == null:
		return
	var board: Control = boot._signal_board
	var a = board.attempt
	var updates: Array = []
	board.progress_changed.connect(func(): updates.append(true))
	board._dismiss_hint()
	board._select("A")
	board._rotate()
	board._refresh()
	board._read(true)
	check(a.history.size() == 1 and not a.state.report.ok and not FileAccess.file_exists(a._path)
		and updates.is_empty(), "A real edit and failed reading do not write or notify the map")
	var live: Dictionary = a.state.duplicate(true)
	boot.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	boot.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	boot.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
	check(board.attempt == a and a.state == live and not board._targets.Undo.disabled,
		"Suspending the running process preserves the edit and undo")
	board._undo()
	check(a.state == a._initial() and updates.is_empty(), "Undo after resume leaves the map untouched")
	board._select("A")
	board._rotate()
	board._refresh()
	board.request_back()
	check(boot._station_route.visible and not FileAccess.file_exists(a._path), "Back does not flush the edit")
	boot._station_route.level_requested.emit(1)
	check(board.visible and board.attempt.state == a._initial() and board.attempt.history.is_empty()
		and board._targets.Undo.disabled and not FileAccess.file_exists(a._path),
		"Re-entering the board opens the authored puzzle with no undo")
	boot.queue_free()
	await process_frame


func _write_retry(consume_only: bool) -> void:
	var boot := await _new_boot("retry-" + str(consume_only))
	if boot == null:
		return
	var board := _letter(boot, true)
	var source = board.attempt
	var identity: String = source.completion_id
	if consume_only:
		check(source.close_letter().completionId == identity, "Close durably before rejecting only receipt consumption")
	var bytes := FileAccess.get_file_as_bytes(source._path)
	check(DirAccess.make_dir_absolute(source._path + ".tmp") == OK, "Block the isolated continuation write")
	click(board._letter)
	check(board.attempt == source and not board.is_level_handoff_active() and not source.receipt_consumed
		and board._reading == &"letter" and not board._letter.disabled and source.completion_id == identity,
		"A failed close/signature leaves the same letter actionable without an animation")
	check(bytes == FileAccess.get_file_as_bytes(source._path), "Refused continuation preserves the confirmed file bytes")
	DirAccess.remove_absolute(source._path + ".tmp")
	click(board._letter)
	check(board.is_level_handoff_active() and source.receipt_consumed and source.completion_id == identity,
		"Retry starts one handoff only after the original receipt is durably signed")
	_advance(board, 0.121)
	check(board.attempt.level.localId == "S02" and not board.is_level_handoff_active(), "Recovered write continues to the exact successor")
	boot.queue_free()
	await process_frame


func _cold_pending() -> void:
	var folder := _folder("cold-pending")
	DirAccess.make_dir_recursive_absolute(folder)
	var source = Attempt.open(folder.path_join("signal-weaving"), 1)
	for step: Dictionary in source.level.hintActions:
		check(source.act(source._native_action(step)), "Cold fixture follows the authored S01 solution")
	check(source.read().firstClear and not source.close_letter().is_empty(), "Seed an older closed but unsigned letter")
	var identity: String = source.completion_id
	var bytes := FileAccess.get_file_as_bytes(source._path)
	var boot := await open_boot(folder)
	if boot == null:
		return
	var route := await enter_station(boot, "signal")
	route.level_requested.emit(1)
	var board: Control = boot._signal_board
	check(board._reading == &"letter" and board.attempt.completion_id == identity
		and bytes == FileAccess.get_file_as_bytes(source._path), "Cold entry preserves the prior pending result and bytes")
	click(board._letter)
	check(board.is_level_handoff_active() and board.attempt.completion_id == identity,
		"A recovered pending letter uses the same new handoff")
	_advance(board, 0.121)
	check(board.attempt.level.localId == "S02" and Attempt.open(boot.signal_save_path, 1).receipt_consumed,
		"Cold continuation signs once and opens S02")
	boot.queue_free()
	await process_frame


func _successor_restore(pending_letter: bool) -> void:
	var folder := _folder("successor-" + str(pending_letter))
	DirAccess.make_dir_recursive_absolute(folder)
	var saved = Attempt.open(folder.path_join("signal-weaving"), 2)
	var steps: Array = saved.level.hintActions
	for step: Dictionary in steps:
		check(saved.act(saved._native_action(step)), "Successor fixture applies an authored S02 move")
		if not pending_letter and saved.state.poses != saved.level.initialPoses:
			break
	check(saved.act({"type": "pan", "dx": 2, "dy": -3}), "Successor fixture uses a nondefault camera")
	if pending_letter:
		check(saved.read().firstClear and saved.letter_pending and not saved.receipt_consumed,
			"Successor fixture has a durable unread S02 result")
	else:
		check(not saved.inspect().ok and saved.mark_assisted(), "Successor has help but remains genuinely unfinished")
	check(saved.state.poses != saved.level.initialPoses and saved.save_ok,
		"Successor fixture genuinely differs from the initial layout")
	var expected: Dictionary = saved.state.duplicate(true) if pending_letter else saved._initial()
	var identity: String = saved.completion_id
	var bytes := FileAccess.get_file_as_bytes(saved._path)
	var boot := await open_boot(folder)
	if boot == null:
		return
	var route := await enter_station(boot, "signal")
	route.level_requested.emit(1)
	var board := _letter(boot, true)
	click(board._letter)
	_advance(board, 0.121)
	var restored = board.attempt
	check(restored.level.localId == "S02" and restored.state == expected
		and restored.history.is_empty() and board._camera == Vector2(expected.camera.x, expected.camera.y),
		"Continuation opens the successor's initial layout or pending letter without prior undo")
	check(FileAccess.get_file_as_bytes(saved._path) == bytes,
		"Opening the saved successor does not rewrite its progress")
	if pending_letter:
		check(board._reading == &"letter" and restored.letter_pending and not restored.receipt_consumed
			and restored.completion_id == identity and board._letter.is_visible_in_tree()
			and not board._letter.disabled and board._letter.accessibility_name == "继续第3关",
			"An unread successor stays readable and actionable with its original receipt")
		_tap(_screen(board, board._letter_rect().get_center()))
		_advance(board, 1.0)
		check(board.attempt == restored and restored.letter_pending and not restored.receipt_consumed
			and FileAccess.get_file_as_bytes(saved._path) == bytes,
			"An existing S02 letter waits for an explicit signature despite interior taps and elapsed time")
		click(board._letter)
		check(board.is_level_handoff_active() and restored.receipt_consumed
			and restored.completion_id == identity, "Only the player's S02 Continue signs the preserved receipt")
		_advance(board, 0.121)
		check(board.attempt.level.localId == "S03" and Attempt.open(boot.signal_save_path, 2).receipt_consumed,
			"Explicit successor signature durably advances to S03")
	else:
		check(board._reading == &"" and not board.is_level_handoff_active() and board._targets.Undo.disabled and restored.assisted,
			"A fresh unfinished successor keeps its durable help and cannot undo a previous session")
	boot.queue_free()
	await process_frame


func _replaced_successor() -> void:
	var boot := await _new_boot("replaced-successor")
	if boot == null:
		return
	var board := _letter(boot, false)
	var source = board.attempt
	click(board._letter)
	var signed_bytes := FileAccess.get_file_as_bytes(source._path)
	check(source.receipt_consumed and board.is_level_handoff_active(), "The original S01 is already signed")
	# The same catalog number now belongs to a different session.
	var replacement = Attempt.open(boot.signal_save_path, 2)
	for step: Dictionary in replacement.level.hintActions:
		check(replacement.act(replacement._native_action(step)), "Prepare an isolated replayable S02")
	check(replacement.read().firstClear and not replacement.close_letter().is_empty()
		and replacement.consume_receipt(replacement.completion_id), "The replacement would restart on a normal entry")
	var replacement_bytes := FileAccess.get_file_as_bytes(replacement._path)
	boot._signal_attempts[2] = replacement
	_advance(board, 1.0)
	check(board.attempt == source and not board.visible and boot._station_route.visible
		and not board.is_level_handoff_active(), "A stale continuation returns to the route without opening a replacement S02")
	check(replacement.inspect().ok and replacement_bytes == FileAccess.get_file_as_bytes(replacement._path),
		"A stale handoff cannot restart or rewrite a different S02")
	check(signed_bytes == FileAccess.get_file_as_bytes(source._path) and source.receipt_consumed,
		"Falling back to the route preserves the signed receipt byte for byte")
	boot.queue_free()
	await process_frame


func _last_level() -> void:
	var boot := await _new_boot("last")
	if boot == null:
		return
	# This fixture addresses the final-result branch; catalog unlock reachability
	# remains covered by next_level_boot_test across the complete released route.
	check(boot._open_signal_board(Attempt.levels().size()), "Open the real final catalog attempt")
	var board: Control = boot._signal_board
	finish(board, "signal", Attempt.levels().size())
	check(board._letter.accessibility_name == "返回航线", "Final letter names its actual destination")
	click(board._letter)
	check(not board.visible and boot._station_route.visible and not board.is_level_handoff_active()
		and board.attempt.level.localId == "S30" and board.attempt.receipt_consumed,
		"The last letter returns directly without a fabricated next-level interlude")
	boot.queue_free()
	await process_frame


func _lifecycle() -> void:
	for interruption in ["pause-before", "pause-after", "reduce", "hide", "replace", "reenter"]:
		var board := Board.instantiate() as Control
		view.add_child(board)
		board.set_anchors_preset(Control.PRESET_TOP_LEFT)
		board.size = view.size
		var source = Attempt.open("", 1)
		for step: Dictionary in source.level.hintActions:
			source.act(source._native_action(step))
		source.read()
		board.begin(source)
		board.fit(Rect2(Vector2.ZERO, view.size))
		board.set_active(true)
		board.set_reduced_motion(false)
		var target = Attempt.open("", 2)
		var opened: Array[bool] = []
		var opens_after_reentry: Array[bool] = []
		var open_next := func() -> bool:
			opened.append(true)
			if interruption == "reenter":
				board.begin(source)
				var newer := func() -> bool:
					opens_after_reentry.append(true)
					board.begin(target)
					return true
				check(board.start_level_handoff(target, newer), "A new letter can start its own continuation during the old callback")
				return false
			board.set_reduced_motion(false)
			board.begin(target)
			board.fit(Rect2(Vector2.ZERO, view.size))
			return true
		check(board.start_level_handoff(target, open_next), interruption + " starts handoff")
		check(not board.start_level_handoff(target, open_next), interruption + " rejects a second handoff")
		_advance(board, 0.4 if interruption == "pause-after" else 0.1)
		match interruption:
			"pause-before", "pause-after":
				board.set_active(false)
				check(board.attempt == target and not board._active and not board.is_level_handoff_active()
					and board._targets.Hint.disabled and opened.size() == 1,
					interruption + " settles once while keeping the board inactive")
				board.set_active(true)
				check(board._active and not board._targets.Hint.disabled, "Resume restores settled S02 input")
			"reduce":
				board.set_reduced_motion(true)
				check(board.attempt == target and not board.is_level_handoff_active() and board._reduced
					and opened.size() == 1, "Switching reduced motion settles once without a stranded gate")
			"hide":
				board.hide()
				check(not board.is_level_handoff_active() and opened.is_empty(), "Navigation hide invalidates the pending open callback")
			"reenter":
				_advance(board, 0.21)
				check(board.is_level_handoff_active() and board.attempt == source and opens_after_reentry.is_empty(),
					"Returning from an obsolete open cannot cancel or advance the newer handoff")
			"replace":
				board.begin(Attempt.open("", 3))
				check(not board.is_level_handoff_active() and opened.is_empty(), "External begin invalidates the old open callback")
		_advance(board, 2.0)
		check(opened.size() == (0 if interruption in ["hide", "replace"] else 1),
			interruption + " never invokes a late or duplicate callback")
		if interruption == "reenter":
			check(opens_after_reentry.size() == 1 and board.attempt == target and not board.is_level_handoff_active(),
				"The replacement continuation completes exactly once")
		if interruption == "replace":
			check(board.attempt.level.localId == "S03", "The replaced board keeps its newer attempt")
		board.queue_free()
		await process_frame
