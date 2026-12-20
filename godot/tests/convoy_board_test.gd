extends SceneTree
## Isolated native regression for durable ceremony gating and scaled active targets.
const Scene := preload("res://scenes/starport-convoy/convoy_board.tscn")
const Attempt := preload("res://scenes/starport-convoy/convoy_attempt.gd")
const Fixtures := preload("res://tests/ch1_fixtures.gd")

class PrewarmBoard extends "res://scenes/starport-convoy/convoy_board.gd":
	signal prewarm_draw
	var starts := 0
	func _prewarm_renderer_available() -> bool:
		return true
	func _prewarm_wait_post_draw() -> void:
		await prewarm_draw
	func _prewarm_ceremony_resources() -> void:
		starts += 1
		super._prewarm_ceremony_resources()

var errors: Array[String] = []
var board: Control
var view: SubViewport
var cues: Array = []
var receipts: Array = []
var progress_events: Array = []
var clicks: Array = []
var played: Array = []
var output := ""
var fixture := OS.get_temp_dir().path_join("convoy-board-%d" % OS.get_process_id())
var safe := Rect2()


func _initialize() -> void:
	call_deferred("_run")


func check(value: bool, label: String) -> void:
	if not value:
		errors.append(label)
		printerr("FAIL: ", label)


func draw_solution(a: Attempt) -> void:
	for operation in Fixtures.audit("convoy", a.level.id).routes:
		check(a.apply_stroke(operation.cells, operation.get("erase", false)).ok, "Legal witness edit")


func active_targets(label: String) -> void:
	var active: Array = []
	for key in board.get("_controls"):
		var button: Button = board.target(key)
		if not button.visible or button.disabled:
			continue
		var bounds := button.get_global_rect()
		check(bounds.size.x >= 43.99 and bounds.size.y >= 43.99, "%s %s actual target >= 44x44: %s" % [label, key, bounds])
		check(Rect2(Vector2.ZERO, Vector2(view.size)).grow(0.01).encloses(bounds), "%s %s fits viewport" % [label, key])
		if key not in ["Back", "Settings"]:
			check(safe.grow(0.01).encloses(bounds), "%s %s stays within safe area" % [label, key])
		else:
			# Capsule-axis navigation is above the content safe top, but must
			# remain inside the raw system safe area and clear of the capsule.
			var raw_top := WechatPlatform.raw_top(Vector2(view.size))
			var navigation_safe := Rect2(safe.position.x, raw_top, safe.size.x, safe.end.y - raw_top)
			check(navigation_safe.grow(0.01).encloses(bounds), "%s %s stays within raw system safe area" % [label, key])
			check(not bounds.intersects(board.get("_capsule")), "%s %s clears host capsule" % [label, key])
		for other: Button in active:
			check(not bounds.intersects(other.get_global_rect().grow(-0.001)), "%s %s overlaps %s" % [label, key, other.name])
		active.append(button)
	var back: Rect2 = board.target("Back").get_global_rect()
	var settings: Rect2 = board.target("Settings").get_global_rect()
	var css_scale := WechatPlatform.logical_scale(Vector2(view.size))
	var center_spacing := (settings.get_center().x - back.get_center().x) / css_scale.x
	var expected_spacing := 50.0 if board.get("_capsule").has_area() else 50.0 * maxf(1.0, safe.size.x / 390.0) / css_scale.x
	check(absf(center_spacing - expected_spacing) < 0.5, "%s top navigation center spacing matches the shared route unit" % label)
	var visuals := {"Undo": board.layout.actions[0], "Hint": board.hint_action_rect(false), "HintClose": board.hint_action_rect(true), "Trial": board.layout.actions[2]}
	for i in board.review_actions().size():
		visuals["Review%d" % i] = board.layout.actions[i]
	for i in 2:
		check(board.layout.actions[i + 1].position.x - board.layout.actions[i].end.x >= 7.99, "%s tool gap >=8" % label)
	for key in visuals:
		if board.target(key).visible:
			var visual: Rect2 = visuals[key]
			var actual_center: Vector2 = board.target(key).get_global_rect().get_center()
			if key == "Hint" and board.attempt.gesture_enabled():
				actual_center = board.canvas_point(board.target("Hint")._core.get_center())
			check(board.canvas_point(visual.get_center()).is_equal_approx(actual_center), "%s %s paint and core hit centers align" % [label, key])


func shot(label: String) -> void:
	if output.is_empty():
		return
	board.set_process(false)
	await process_frame
	RenderingServer.force_draw(false)
	RenderingServer.force_sync()
	var picture := view.get_texture().get_image()
	check(picture != null and picture.save_png(output.path_join(label + ".png")) == OK, "Capture " + label)


func _run() -> void:
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--capture-dir="):
			output = arg.trim_prefix("--capture-dir=")
	if not output.is_empty():
		DirAccess.make_dir_recursive_absolute(output)
	DirAccess.make_dir_recursive_absolute(fixture)
	view = SubViewport.new()
	view.size = Vector2i(390, 844)
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(view)
	board = Scene.instantiate()
	check(board.art.get("_pill_style") is StyleBoxFlat, "Convoy pills use one preallocated StyleBoxFlat")
	view.add_child(board)
	# Assert the production cue schedule without enqueueing audio into a headless
	# host whose audio thread may not drain before this deterministic test exits.
	board.set_sound_enabled(false)
	board.motion.cue.connect(func(id: String, at: float): cues.append([id, at]))
	board.back_requested.connect(func(receipt: Dictionary):
		if board.attempt.consume_receipt(receipt.completionId):
			receipts.append(receipt)
		else:
			board.receipt_save_failed())
	board.progress_changed.connect(func(): progress_events.append(true))
	safe = Rect2(0, 0, 390, 810)
	board.ui_click_requested.connect(func(): clicks.append(true))
	board.cue_played.connect(func(id: String, _time: float): played.append(id))
	await _check_layer_redraw()
	await _check_prewarm_retry()
	_check_level_intro()
	_check_wechat_touch_ids()
	_check_straight_strokes()
	_check_junction_ports()
	_check_c11_exit()
	_check_gestures()
	_check_budget_feedback()
	_check_click_feedback()
	_check_obstruction()
	_check_receipt_hint_copy()
	_check_hint_close()
	await _check_hint_save_gate()
	for number in range(1, 7):
		_check_save_gate(number)
	for pixels in [Vector2i(320,568), Vector2i(390,844), Vector2i(430,932)]:
		await _check_targets(pixels)
		await _check_seven_cells(pixels)
		await _check_campaign_stops(pixels)
	view.queue_free()
	await process_frame
	board = null
	view = null
	if errors.is_empty():
		print("PASS convoy board: once-only level opening and first-frame touch; mode-free gestures/cascade undo/cancellation, failure editing/feedback/hints, pause/step; durable C01–06 ceremony/receipt gates; 320/390/430 targets and gestures")
	quit(0 if errors.is_empty() else 1)


func _check_layer_redraw() -> void:
	var paint_source := FileAccess.get_file_as_string("res://scenes/starport-convoy/convoy_paint.gd")
	var navigation_source := paint_source.get_slice("func navigation(", 1).get_slice("static func dizzy_orbit(", 0)
	check(navigation_source.contains("Nav.paint(c, b.target(\"Back\"), b.target(\"Settings\"))"),
		"Navigation uses the shared 37px artwork instead of a local circle painter")
	board.set_active(true)
	board.set_reduced_motion(true)
	board.set_sound_enabled(false)
	board.begin(_gesture_fixture())
	board.fit(safe)
	await process_frame
	await process_frame
	var draws := {"background": 0, "effects": 0, "canvas": 0, "board_static": 0, "board_dynamic": 0, "hud": 0, "goal_layer": 0, "goal_fx": 0, "footer_layer": 0, "footer_fx": 0, "nav_layer": 0, "ceremony_fg": 0}
	for key in draws:
		var canvas := board.get("_" + key) as Control
		check(canvas != null, "Convoy has a separate layer: " + key)
		if canvas != null:
			canvas.draw.connect(func(): draws[key] += 1)
	board._start_stroke(-1, board.cell_center(Vector2i(1, 1)))
	board._trace_to(board.cell_center(Vector2i(2, 1)))
	await process_frame
	await process_frame
	check(draws.background == 0 and draws.effects == 0, "Convoy drag leaves static backdrop and water/light untouched")
	check(draws.canvas == 0 and draws.board_static == 0 and draws.nav_layer == 0, "Convoy drag leaves the public frame, stable board and navigation cached")
	check(draws.board_dynamic > 0 and draws.goal_layer == 0 and draws.footer_layer == 0 and draws.footer_fx > 0 and draws.hud == 0, "Convoy drag redraws only dynamic board and direct note text; all SubViewport caches stay unchanged")
	board.ambient += 1.0
	board._redraw()
	await process_frame
	await process_frame
	check(draws.background == 0 and draws.effects > 0, "Convoy ambient change redraws water/light without the static backdrop")
	board.cancel_gesture()
	board.set_reduced_motion(false)


func _check_prewarm_retry() -> void:
	var probe := PrewarmBoard.new()
	view.add_child(probe)
	probe.size = Vector2(390, 844)
	probe.set_sound_enabled(false)
	var a := Attempt.open("", 1) as Attempt
	draw_solution(a)
	probe.begin(a, false)
	probe.fit(safe)
	probe.trial()
	await process_frame
	await process_frame
	check(probe.starts == 1 and probe.get("_prewarm_running") == true, "Successful trial enters the running prewarm state")
	check(probe.motion._textures.is_empty() and probe.motion._spark == null,
		"The shader frame must not decode the ceremony textures")
	if probe.get("_prewarm_running") != true:
		probe.queue_free()
		await process_frame
		return
	probe.hide()
	probe.prewarm_draw.emit()
	await process_frame
	check(probe.get("_prewarm_running") == false and probe.get("_prewarm_done") == false,
		"Interrupted prewarm clears running without claiming completion")
	probe.begin(a, false)
	probe.trial()
	await process_frame
	await process_frame
	check(probe.starts == 2 and probe.get("_prewarm_running") == true,
		"A later successful trial retries prewarm after hide interruption")
	for step in 12:
		var before: int = probe.motion._textures.size()
		probe.prewarm_draw.emit()
		await process_frame
		check(probe.motion._textures.size() - before <= 1, "One trial frame loads at most one cart or prop")
		if step == 0:
			check(probe.motion._spark != null and probe.motion._glow == null, "First texture step loads only the spark")
	check(probe.motion._textures.size() == 5 and probe.motion._steam != null, "Warm-up covers the whole ceremony")
	check(probe.get("_prewarm_running") == false and probe.get("_prewarm_done") == true and probe._prewarm_viewport == null,
		"Only a complete shader and texture sequence marks prewarm done")
	probe.release_cache_viewports(true)
	check(probe.get("_prewarm_running") == false and probe.get("_prewarm_done") == false,
		"Texture release resets completed prewarm state")
	probe.begin(a, false)
	probe.trial()
	await process_frame
	await process_frame
	check(probe.starts == 3 and probe.get("_prewarm_running") == true,
		"Successful trial prewarms again after texture release")
	probe.hide()
	probe.prewarm_draw.emit()
	probe.queue_free()
	await process_frame


func _check_level_intro() -> void:
	var cue: String = board.LEVEL_START_CUE
	var prior_events := progress_events.size()
	board.set_sound_enabled(true)
	board.begin(Attempt.open("",1))
	board.fit(safe)
	check(board.intro_active and board.intro_elapsed == 0 and played == [cue], "New playable session opens and rings once at zero")
	var route: Array = Fixtures.audit("convoy",1).routes[0].cells
	var expected: Dictionary = board.attempt.preview_stroke(route)
	var touch := InputEventScreenTouch.new()
	touch.index = 0
	touch.pressed = true
	touch.position = board.canvas_point(board.cell_center(board.cell_of(route.front())))
	view.push_input(touch,true)
	check(not board.intro_active and board._pointer == 0, "Touch at t=0 settles the opening and starts the very same stroke")
	for cell in route.slice(1):
		var drag := InputEventScreenDrag.new()
		drag.index = touch.index
		drag.position = board.canvas_point(board.cell_center(board.cell_of(cell)))
		drag.relative = drag.position-touch.position
		view.push_input(drag,true)
		touch.position = drag.position
	touch.pressed = false
	view.push_input(touch,true)
	check(expected.ok and board.attempt.tracks == expected.tracks and board.attempt.history.size() == 1, "First touch commits exactly one full edit")
	_tap_target("Undo")
	check(board.attempt.history.is_empty() and played.count(cue) == 1 and not board.intro_active, "Undo accepts the first stroke without ringing again")

	board.set_active(false)
	board.begin(Attempt.open("",2))
	board._process(.6)
	check(not board.intro_active and played.count(cue) == 1, "A map travel cover holds the next announcement")
	board.set_active(true)
	board.set_active(true)
	board._process(.449)
	check(board.intro_active and played.count(cue) == 2, "Uncover starts the new level exactly once")
	board._process(.0011)
	check(not board.intro_active and board.intro_elapsed == board.INTRO_DURATION, "Opening ends at 450 ms")
	board.set_active(false)
	board.set_active(true)
	board.trial()
	board._back_to_edit()
	check(board.phase == "edit" and not board.intro_active and played.count(cue) == 2, "Resume and return-to-edit keep the same shift")
	draw_solution(board.attempt)
	board.restart()
	check(board.attempt.tracks == board.attempt.level.initial and not board.intro_active and played.count(cue) == 2, "Restart clears a real layout without a second opening")
	board._undo()
	check(board.attempt.tracks != board.attempt.level.initial and not board.intro_active and played.count(cue) == 2, "Undo restores the previous layout without ringing")
	check(progress_events.size() == prior_events, "Strokes, failed trials, restarts and undo do not refresh map progress")

	board.set_reduced_motion(true)
	board.begin(Attempt.open("",7))
	check(not board.intro_active and board.intro_elapsed == board.INTRO_DURATION and played.count(cue) == 3, "Reduced motion opens already landed with one quiet cue")
	check(board._audio[0].stream == board._sounds[cue] and board._audio[0].volume_db == -6.0, "Reduced opening plays the station bell six decibels lower")
	board.set_reduced_motion(false)
	board.set_sound_enabled(false)
	board.begin(Attempt.open(fixture.path_join("intro-hint"),3))
	check(board.intro_active and played.count(cue) == 3, "Muted opening animates in silence")
	_tap_target("Hint")
	check(not board._hint_step.is_empty() and not board.intro_active, "Gesture hint is usable during the opening")
	board.begin(Attempt.open("",3))
	_tap_target("Trial")
	check(board.phase == "run" and not board.intro_active, "Trial starts on the first press during the opening")
	board.begin(Attempt.open("",3))
	_tap_target("Undo")
	check(not board.intro_active and board.attempt.history.is_empty(), "Even a disabled undo press lands the board without changing history")
	board.begin(Attempt.open("",3),false)
	check(not board.intro_active, "Silent same-level reset starts in the resting pose")
	board.set_reduced_motion(true)
	played.clear()
	clicks.clear()
	progress_events.clear()


func _touch_tap_cell_id(cell: Vector2i, id: int) -> void:
	var point: Vector2 = board.canvas_point(board.cell_center(cell))
	var touch := InputEventScreenTouch.new()
	touch.index = id
	touch.position = point
	touch.pressed = true
	view.push_input(touch, true)
	touch.pressed = false
	view.push_input(touch, true)


func _touch_stroke_id(cells: Array, id: int) -> void:
	var touch := _begin_touch_stroke(cells, id)
	touch.pressed = false
	view.push_input(touch, true)


func _begin_touch_stroke(cells: Array, id: int) -> InputEventScreenTouch:
	var touch := InputEventScreenTouch.new()
	touch.index = id
	touch.position = board.canvas_point(board.cell_center(board.cell_of(cells[0])))
	touch.pressed = true
	view.push_input(touch, true)
	for value in cells.slice(1):
		_drag_touch_to(touch, board.cell_center(board.cell_of(value)))
	return touch


func _drag_touch_to(touch: InputEventScreenTouch, point: Vector2) -> void:
	var drag := InputEventScreenDrag.new()
	drag.index = touch.index
	drag.position = board.canvas_point(point)
	drag.relative = drag.position - touch.position
	view.push_input(drag, true)
	touch.position = drag.position


func _touch_trial_id(id: int) -> void:
	var point: Vector2 = board.target("Trial").get_global_rect().get_center()
	var touch := InputEventScreenTouch.new()
	touch.index = id
	touch.position = point
	touch.pressed = true
	view.push_input(touch, true)
	# WebKit emits the emulated mouse release before the real ScreenTouch release.
	# Push the same order explicitly; Viewport.push_input does not synthesize it.
	for pressed in [true, false]:
		var mouse := InputEventMouseButton.new()
		mouse.device = InputEvent.DEVICE_ID_EMULATION
		mouse.button_index = MOUSE_BUTTON_LEFT
		mouse.position = point
		mouse.pressed = pressed
		view.push_input(mouse, true)
	touch.pressed = false
	view.push_input(touch, true)


func _webkit_failure_fixture(next_id: int) -> Dictionary:
	var audit := Fixtures.audit("convoy", 3)
	var sample: Dictionary
	for candidate in audit.counterexamples:
		if candidate.id == "direct-order":
			sample = candidate
			break
	board.set_active(true)
	board.set_reduced_motion(true)
	board.begin(Attempt.open("", 3), false)
	board.fit(safe)
	for operation in sample.routes:
		_touch_stroke_id(operation.cells, next_id)
		next_id += 1
	check(board.attempt.history.size() == sample.routes.size(), "WebKit fixture lays every route through real touch input")
	return {"sample": sample, "next_id": next_id}


func _check_wechat_touch_ids() -> void:
	var fixture := _webkit_failure_fixture(100)
	var sample: Dictionary = fixture.sample
	var next_id: int = fixture.next_id
	_touch_trial_id(next_id)
	next_id += 1
	check(board.phase == "run", "WebKit emulated mouse release starts the trial")
	board.advance_trial(100)
	check(board.phase == "failure", "WebKit trial reaches its real order failure")
	check(board._touches.is_empty() and not board._touch_blocked, "Trial release cleans its non-board touch before entering run")
	for operation in sample.recovery.operations:
		var before: Dictionary = board.attempt.tracks.duplicate()
		var history_before: int = board.attempt.history.size()
		if operation.get("erase", false):
			var cell: Vector2i = board.cell_of(operation.cells[0])
			_touch_tap_cell_id(cell, next_id)
			next_id += 1
			_touch_tap_cell_id(cell, next_id)
			next_id += 1
		else:
			_touch_stroke_id(operation.cells, next_id)
			next_id += 1
		check(board.attempt.tracks != before and board.attempt.history.size() == history_before + 1,
			"Increasing WebKit ID edits directly after failure: " + str(operation))
		check(board._touches.is_empty() and not board._touch_blocked and board.phase == "edit",
			"Direct failure recovery leaves a clean touch state")

	fixture = _webkit_failure_fixture(next_id)
	sample = fixture.sample
	next_id = fixture.next_id
	_touch_trial_id(next_id)
	next_id += 1
	board.advance_trial(100)
	check(board.phase == "failure", "Second WebKit trial reaches failure")
	_touch_trial_id(next_id)
	next_id += 1
	check(board.phase == "edit" and board._touches.is_empty() and not board._touch_blocked,
		"Return-to-edit touch cannot leave a ghost ID")
	for operation in sample.recovery.operations:
		var before: Dictionary = board.attempt.tracks.duplicate()
		var history_before: int = board.attempt.history.size()
		if operation.get("erase", false):
			var cell: Vector2i = board.cell_of(operation.cells[0])
			_touch_tap_cell_id(cell, next_id)
			next_id += 1
			_touch_tap_cell_id(cell, next_id)
			next_id += 1
		else:
			_touch_stroke_id(operation.cells, next_id)
			next_id += 1
		check(board.attempt.tracks != before and board.attempt.history.size() == history_before + 1,
			"Increasing WebKit ID draws and erases after return-to-edit: " + str(operation))
		check(board._touches.is_empty() and not board._touch_blocked,
			"Return-to-edit recovery leaves no blocked or tracked touches")
	check(next_id >= 103, "Regression uses increasing nonzero 32-bit WebKit touch IDs")
	var held := InputEventScreenTouch.new()
	held.index = next_id
	held.pressed = true
	held.position = board.canvas_point(board.cell_center(Vector2i(1, 1)))
	view.push_input(held, true)
	board.hide()
	check(board._touches.is_empty() and not board._touch_blocked and board._pointer == board.NO_POINTER,
		"Hiding the board clears every held WebKit touch and gesture")
	board.show()
	held.pressed = false
	view.push_input(held, true)


func _check_receipt_hint_copy() -> void:
	for layer in [0, 1, 2, 3]:
		var a := Attempt.open("", 1) as Attempt
		if layer > 0:
			a.hint(layer)
		draw_solution(a)
		board.begin(a)
		board.set_reduced_motion(true)
		board.trial()
		board.advance_trial(100)
		check(board.phase == "result" and board.note_lines()[1] == "一共铺了%d条，%s。" % [a.tracks.size(), "看过具体一步" if layer == 3 else "参考了线索" if layer > 0 else "全程没用提示"], "Receipt counts every hint layer, including observation")
		check(a.assisted == (layer == 3), "Receipt wording preserves concrete-assistance scoring")
		var note: String = board.result_note()
		board._skip()
		check(board.result_note() == note, "Skipping preserves the same confirmed help wording")
		board.begin(a, false)
		check(board.result_note() == note, "Restored completion uses the same confirmed help wording")
	var base := fixture.path_join("legacy-depth")
	var saves: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://tests/fixtures/legacy/ch1-clears.json"))
	var captured := FileAccess.open(base + ".c01.cfg", FileAccess.WRITE)
	captured.store_string(saves["starport-convoy.c01.cfg"])
	captured.close()
	var frozen: Array = Fixtures.normalize(JSON.parse_string(FileAccess.get_file_as_string("res://tests/fixtures/legacy/convoy-ch1-levels.json")))
	var old := Attempt.open_fixture(frozen[0], base) as Attempt
	board.begin(old)
	check(board.phase == "result" and old.hint_seen == Attempt.LEGACY_HINT_UNKNOWN and board.note_lines()[1] == "一共铺了%d条轨道。" % old.tracks.size(), "Receipt reports rail count alone when old observation history is unknown")


func _check_save_gate(number: int) -> void:
	var base := fixture.path_join("first-%d" % number)
	var a := Attempt.open(base, number) as Attempt
	draw_solution(a)
	board.set_active(true)
	board.set_reduced_motion(false)
	board.begin(a)
	board.fit(safe)
	DirAccess.make_dir_absolute(a._path + ".tmp")
	cues.clear()
	receipts.clear()
	board.trial()
	board.advance_trial(100)
	var identity := a.completion_id
	check(board.phase == "pending_save" and a.completed and not a.persisted_clear, "C%02d refuses first clear" % number)
	check(cues.is_empty() and not board.motion.playing and not board.motion.result_visible and not board.motion.seal_visible(), "Rejected first clear has no ceremony or stamp")
	check(board.target("Return").visible and board.return_label() == "重试保存", "Pending solve exposes honest retry action")
	var unsaved_record: Dictionary = a._record()
	check(not a.restart() and a._record() == unsaved_record, "Domain restart cannot discard unsaved first result")
	for repeat in 3:
		board.request_return()
		board._main_action()
		board.trial()
		board.restart()
	check(a.completion_id == identity and a.first_clear and cues.is_empty() and receipts.is_empty(), "Repeated pending actions retain identity without presentation or receipt")
	board.set_active(false)
	board.request_return()
	board.set_active(true)
	board.set_reduced_motion(true)
	board.set_reduced_motion(false)
	board.begin(a)
	check(board.phase == "pending_save" and cues.is_empty(), "Reopening and lifecycle changes cannot turn a refused save into a ceremony")
	var cold := Attempt.open(base, number) as Attempt
	check(not cold.completed and not cold.persisted_clear and cold.tracks == cold.level.initial
		and cold.history.is_empty() and not FileAccess.file_exists(a._path), "Refused completion leaves no partial board on disk")
	DirAccess.remove_absolute(a._path + ".tmp")
	if number == 5:
		board.set_reduced_motion(true)
	board.request_return()
	var tier := "B" if number == 6 else "A"
	check(a.persisted_clear and a.completion_id == identity and board.phase == "result" and board.motion.tier == tier, "Retry confirms original identity and proper A/B tier")
	var pending_record: Dictionary = a._record()
	board.restart()
	check(not a.restart() and a._record() == pending_record and board.phase == "result", "Board and domain restart retain durable unconsumed result")
	check(receipts.is_empty(), "Save retry never doubles as route return")
	if number == 5:
		check(cues.is_empty() and board.motion.return_enabled, "Reduced-motion first clear settles without cues")
	else:
		board.request_return()
		board._main_action()
		board.trial()
		check(cues == [["convoy_signal_green", 0.0]] and receipts.is_empty(), "Repeated buttons do not restart first-clear theatre")
		match number:
			2:
				board.motion.sample(0.2)
				board._skip()
				board.motion._process(0.151)
			3:
				board.set_active(false)
				board.set_active(true)
			4:
				board.set_reduced_motion(true)
			_:
				board.motion.sample(4.0)
		check(board.motion.return_enabled, "Presentation settles to real return after lifecycle/skip/natural finish")
	var rail_count: int = a.tracks.size()
	check(board.note_lines()[1] == "一共铺了%d条，全程没用提示。" % rail_count, "Unassisted finish reports actual rail count")
	var cue_count := cues.size()
	var unsigned := a.completion_receipt()
	var progress_count := progress_events.size()
	DirAccess.make_dir_absolute(a._path + ".tmp")
	board.request_return()
	check(not a.save_ok and receipts.is_empty(), "Route receipt consumption can be refused")
	check(board.phase == "result" and board.motion.return_enabled and board.motion.result_visible and not board.motion.playing, "Refused return keeps settled result visible")
	check(board.result_note() == "这趟没存好，再点一次试试。" and board.return_label() == "返回航线" and not board.target("Return").disabled, "Refused return exposes visible retry feedback and active button")
	board.restart()
	board.request_return()
	check(not a.receipt_consumed and a._record() == pending_record and receipts.is_empty() and cues.size() == cue_count and progress_events.size() == progress_count, "Repeated refused return keeps result and emits no extra receipt, ceremony or progress")
	check(Attempt.open(base, number).completion_receipt() == unsigned, "Cold load preserves refused receipt identity")
	DirAccess.remove_absolute(a._path + ".tmp")
	board.request_return()
	board.request_return()
	check(receipts == [unsigned] and cues.size() == cue_count and progress_events.size() == progress_count, "Recovered return delivers the same receipt once without replaying presentation or progress")
	check(a.receipt_consumed and not a.consume_receipt(identity), "Receipt consumption is durable and once-only")
	cold = Attempt.open(base, number)
	board.begin(cold)
	check(board.motion.tier == tier and not board.motion.playing and not cold.completion_receipt().firstClear and cues.size() == cue_count, "Cold committed first clear is stationary without replaying or regranting")
	check(cold.restart(), "Completed attempt can replay")
	draw_solution(cold)
	board.set_reduced_motion(false)
	board.begin(cold)
	board.trial()
	board.advance_trial(100)
	check(board.phase == "result" and board.motion.tier == "C" and cold.completion_id != identity and cold.first_outcome.completionId == identity, "Actual replay retains the original first outcome and uses tier C")
	var replay_id: String = cold.completion_id
	board.restart()
	check(cold.completed and cold.completion_id == replay_id and not cold.restart(), "Replay receipt must also be consumed before restarting")
	check(cold.consume_receipt(replay_id), "Replay result has its own consumable receipt")
	board.restart()
	check(board.phase == "edit" and not cold.completed and cold.first_outcome.completionId == identity, "Consumed replay can restart without losing original first clear")


func _check_targets(pixels: Vector2i) -> void:
	board.set_native_capsule(Rect2())
	view.size = pixels
	board.set_deferred("size", Vector2(pixels))
	await process_frame
	var top := 64.0 if pixels.x == 320 else 100.0
	safe = Rect2(0, top, pixels.x, pixels.y - top - 34)
	_check_c02_junction()
	_check_c11_exit()
	_check_gestures()
	board.set_active(true)
	board.set_reduced_motion(true)
	board.begin(Attempt.open("", 6))
	board.fit(safe)
	active_targets("%d edit" % pixels.x)
	await shot("%d-edit" % pixels.x)
	board.attempt.apply_stroke([[3,0]], true)
	board._refresh()
	active_targets("%d undo" % pixels.x)
	board._undo()
	board._open_hint()
	active_targets("%d hint 1" % pixels.x)
	board._open_hint()
	active_targets("%d hint 2" % pixels.x)
	board._open_hint()
	active_targets("%d hint 3" % pixels.x)
	board._open_hint()
	board.trial()
	active_targets("%d running" % pixels.x)
	board._review_action(2)
	active_targets("%d paused" % pixels.x)
	board._review_action(2)
	board.advance_trial(100)
	active_targets("%d diagnosis" % pixels.x)
	await shot("%d-diagnosis" % pixels.x)
	board.attempt.apply_stroke([[3,0]], true)
	board._on_edit()
	board._refresh()
	active_targets("%d direct edit" % pixels.x)
	check(board.phase == "edit" and board.replay_data.is_empty() and board.target("Previous") == null, "Effective edit clears failure without a previous-trial UI")
	await shot("%d-direct-edit" % pixels.x)
	var collision := {"level": Attempt.levels()[6], "fixture": Fixtures.audit("convoy", 7)}
	board.begin(Attempt.open_fixture(collision.level))
	board.fit(safe)
	for operation in collision.fixture.counterexamples[0].routes:
		board.attempt.apply_stroke(operation.cells, operation.get("erase", false))
	board.trial()
	board.advance_trial(100)
	check(board.target("Undo").visible and board.target("Hint").visible and board.target("Trial").visible, "Collision keeps the three editor actions")
	active_targets("%d collision diagnosis and undo" % pixels.x)
	var missing := fixture.path_join("missing-%d/attempt" % pixels.x)
	var a := Attempt.open(missing, 1) as Attempt
	draw_solution(a)
	board.begin(a)
	board.fit(safe)
	board.trial()
	board.advance_trial(100)
	active_targets("%d pending" % pixels.x)
	await shot("%d-pending-save" % pixels.x)
	DirAccess.make_dir_recursive_absolute(missing.get_base_dir())
	board.set_reduced_motion(false)
	board.request_return()
	board.motion.sample(0.2)
	active_targets("%d skip" % pixels.x)
	if pixels.x in [320, 390]:
		var skip: Rect2 = board.target("Skip").get_global_rect()
		check(skip.size == Vector2(112 if pixels.x == 320 else 120, 44)
			and skip.get_center().is_equal_approx(board.canvas_point(board.layout.tray.get_center())),
			"Skip keeps its compact, centered target during departure")
	board.motion.sample(4.0)
	active_targets("%d result" % pixels.x)
	await shot("%d-result" % pixels.x)
	DirAccess.make_dir_absolute(a._path + ".tmp")
	board.request_return()
	check(not a.save_ok and not a.receipt_consumed, "Capture uses actual refused receipt write")
	active_targets("%d receipt retry" % pixels.x)
	await shot("%d-receipt-retry" % pixels.x)
	DirAccess.remove_absolute(a._path + ".tmp")


func _check_seven_cells(pixels: Vector2i) -> void:
	view.size = pixels
	board.set_deferred("size",Vector2(pixels))
	await process_frame
	for number in [25,27,29,30] + range(31, Attempt.levels().size() + 1):
		for insets in [Vector2(0,34), Vector2(64 if pixels.x == 320 else 100,0), Vector2(64 if pixels.x == 320 else 100,34)]:
			var top: float = insets.x
			var bottom: float = insets.y
			safe = Rect2(0,top,pixels.x,pixels.y-top-bottom)
			board.begin(Attempt.open("",number))
			if number in [27,30,36,37,39,41,42,59,60]:
				check(board.attempt.level.w == 7, "Exercise actual seven-column production boards at both insets")
			board.set_native_capsule(Rect2(pixels.x-93,24 if pixels.x == 320 else 60,86,32) if top > 0 else Rect2())
			board.fit(safe)
			var canvas: Control = board.get("_canvas")
			var grid: Rect2 = board.layout.grid
			var bounds := Rect2(board.canvas_point(grid.position),grid.size*canvas.scale)
			check(float(board.layout.cell)*canvas.scale.x >= 43.99,"C%02d %d actual safe-area cell >=44" % [number,pixels.x])
			check(safe.grow(0.01).encloses(bounds),"Seven-column grid stays in host safe bounds")
			check(board.layout.goal.end.y <= board.layout.well.position.y + 0.01,"Goal never overlaps seven-column board")
			check(board.layout.well.end.y <= (board.layout.tray.position.y if board.layout.compact else board.layout.guide.position.y)+0.01,"Seven-column board never overlaps lower controls")
			active_targets("C%02d %d top%d bottom%d" % [number,pixels.x,top,bottom])
			await shot("%d-c%02d-safe-top%d-bottom%d" % [pixels.x,number,top,bottom])
			board._open_hint()
			active_targets("C%02d %d hint top%d bottom%d" % [number,pixels.x,top,bottom])
			board._open_hint()
			board.trial()
			active_targets("C%02d %d run top%d bottom%d" % [number,pixels.x,top,bottom])
			board.advance_trial(100)
			check(board.phase == "failure", "Unedited late board enters diagnostic state")
			active_targets("C%02d %d failure top%d bottom%d" % [number,pixels.x,top,bottom])
			if number == 27:
				await shot("%d-c27-diagnosis-safe-top%d-bottom%d" % [pixels.x,top,bottom])


func _tap_target(key: String, outside := false) -> void:
	var point: Vector2 = board.target(key).get_global_rect().get_center()
	var down := InputEventMouseButton.new()
	down.button_index = MOUSE_BUTTON_LEFT
	down.position = point
	down.pressed = true
	view.push_input(down,true)
	if outside:
		point = Vector2(389,0)
		var move := InputEventMouseMotion.new()
		move.position = point
		move.button_mask = MOUSE_BUTTON_MASK_LEFT
		view.push_input(move,true)
	var up := InputEventMouseButton.new()
	up.button_index = MOUSE_BUTTON_LEFT
	up.position = point
	view.push_input(up,true)


func _check_click_feedback() -> void:
	board.set_sound_enabled(true)
	board.set_reduced_motion(true)
	board.begin(Attempt.open("",1),false)
	board.fit(safe)
	var route: Array = Fixtures.audit("convoy",1).routes[0].cells
	var original: Dictionary = board.attempt.tracks.duplicate()
	var down := InputEventMouseButton.new()
	down.button_index = MOUSE_BUTTON_LEFT
	down.pressed = true
	down.position = board.canvas_point(board.cell_center(board.cell_of(route[0])))
	view.push_input(down,true)
	for cell in route.slice(1):
		var move := InputEventMouseMotion.new()
		move.position = board.canvas_point(board.cell_center(board.cell_of(cell)))
		move.button_mask = MOUSE_BUTTON_MASK_LEFT
		view.push_input(move,true)
	var canceled := InputEventMouseButton.new()
	canceled.button_index = MOUSE_BUTTON_LEFT
	canceled.position = board.canvas_point(board.cell_center(board.cell_of(route.back())))
	canceled.canceled = true
	view.push_input(canceled,true)
	check(board.attempt.tracks == original and board.attempt.history.is_empty() and board.preview.is_empty()
		and played.is_empty() and clicks.is_empty(),"Canceled real mouse stroke clears preview without committing rails or emitting feedback")
	board.begin(Attempt.open(fixture.path_join("click-hint"),6),false)
	board.fit(safe)
	_tap_target("Hint", true)
	check(clicks.is_empty() and board._hint_step.is_empty(), "Dragged-out button cancels silently")
	board.set_sound_enabled(false)
	_tap_target("Hint")
	check(clicks.is_empty() and not board._hint_step.is_empty(),"Muted gesture hint plays without a click request")
	board.set_sound_enabled(true)
	for i in 3:
		_tap_target("Hint")
	check(clicks.size() == 3 and board.hint_layer == 0,"Hint advance and close each click once")
	board.set_active(false)
	board.target("Hint").pressed.emit()
	check(clicks.size() == 3,"Covered board rejects a stale activation")
	board.set_active(true)
	board.attempt.apply_stroke([[3,0]],true)
	board._refresh()
	_tap_target("Undo")
	check(clicks.size() == 3 and played == ["convoy_lay_rail"],"Undo retains one dedicated cue without stacking")
	board._stop_audio()
	_tap_target("Trial")
	_tap_target("Review2")
	check(clicks.size() == 5 and board.get("_paused"),"Trial start and pause each click once")
	_tap_target("Review1")
	check(clicks.size() == 5 and played.size() == 2,"Single step uses only its existing dedicated cue")
	board._stop_audio()
	_tap_target("Review0")
	check(clicks.size() == 6 and board.phase == "edit","Returning from run clicks once")
	board.trial()
	board.advance_trial(100)
	board._stop_audio()
	var before := clicks.size()
	board.begin(Attempt.open("",1),false)
	check(clicks.size() == before,"Programmatic restore stays silent")
	var a: Attempt = Attempt.open(fixture.path_join("click-save"),1)
	draw_solution(a)
	board.begin(a,false)
	DirAccess.make_dir_absolute(a._path+".tmp")
	board.trial()
	board.advance_trial(100)
	board._stop_audio()
	before = clicks.size()
	_tap_target("Return")
	check(clicks.size() == before + 1 and board.phase == "pending_save","Refused save retry clicks once")
	DirAccess.remove_absolute(a._path+".tmp")
	board.set_reduced_motion(false)
	var sound_count := played.size()
	_tap_target("Return")
	check(clicks.size() == before + 1 and played.size() == sound_count + 1 and played.back() == "convoy_signal_green", "Successful retry retains immediate dedicated cue without generic stacking")
	board.motion.sample(0.2)
	_tap_target("Skip")
	check(clicks.size() == before + 2,"Skip clicks once")
	board.target("Return").pressed.emit()
	check(clicks.size() == before + 2,"Guarded result return stays silent")
	board.motion._process(0.151)
	_tap_target("Return")
	board.target("Return").pressed.emit()
	check(clicks.size() == before + 3,"Settled receipt returns with exactly one click")
	board.begin(Attempt.open("",1),false)
	# Remove the receipt-only test listener for the ordinary empty back signal.
	var connections: Array = board.back_requested.get_connections()
	for connection in connections:
		board.back_requested.disconnect(connection.callable)
	board.request_back()
	check(clicks.size() == before + 3,"Programmatic back remains silent")
	board.begin(Attempt.open("",1),false)
	_tap_target("Back")
	board.target("Back").pressed.emit()
	check(clicks.size() == before + 4,"Ordinary user back clicks once")
	for connection in connections:
		board.back_requested.connect(connection.callable)
	board.set_sound_enabled(false)
	played.clear()


func _tap_cell(cell: Vector2i, offset := Vector2.ZERO, release_offset := Vector2.ZERO) -> void:
	var p: Vector2 = board.cell_center(cell) + offset
	board._start_stroke(-1, p)
	board._release_stroke(p + release_offset)


func _gesture_fixture() -> Attempt:
	var level: Dictionary = Attempt.levels()[0].duplicate(true)
	level.w = 7
	level.h = 7
	level.blocks = []
	level.fixed = {"5,5": 10}
	level.junctions = {}
	level.initial = {}
	level.ships = [{"id": "a", "x": 0, "y": 0}]
	level.exit = {"x": 6, "y": 6}
	level.order = ["a"]
	level.budget = null
	level.hintTracks = {}
	return Attempt.open_fixture(level)


func _stroke_cells(cells: Array) -> void:
	board._start_stroke(-1, board.cell_center(board.cell_of(cells[0])))
	for cell in cells.slice(1):
		board._trace_to(board.cell_center(board.cell_of(cell)))
	board._release_stroke(board.cell_center(board.cell_of(cells.back())))


func _check_budget_feedback() -> void:
	board.begin(Attempt.open("",5))
	board.fit(safe)
	_stroke_cells([[1,0],[2,0],[3,0],[3,1],[3,2]])
	var branch := [[1,3],[0,3],[0,2],[0,1],[1,1],[2,1],[2,2],[3,2]]
	var mouth: Vector2 = board.cell_center(Vector2i(3,2))
	var dock: Vector2 = board.cell_center(Vector2i(4,2))
	board._start_stroke(-1,board.cell_center(board.cell_of(branch[0])))
	for cell in branch.slice(1):
		board._trace_to(board.cell_center(board.cell_of(cell)))
	board._trace_to(dock)
	check(board.note_lines()[0] == "这笔要用8条轨道，还差1条。", "Budget preview reports this gesture's cost with seven rails still available")
	board._trace_to(mouth)
	check(board.budget_shortfall() == 0, "Rewinding to an affordable stroke clears the warning immediately")
	board._release_stroke(mouth)
	var snapshot: Dictionary = board.attempt.tracks.duplicate()
	var edits: int = board.attempt.history.size()
	check(snapshot.size() == 11 and board.budget_shortfall() == 0, "Legally spending the last rail is allowed")
	for calm in [false,true]:
		board.set_reduced_motion(calm)
		board._open_hint()
		_stroke_cells([[3,2],[4,2]])
		check(board.budget_shortfall() == 1 and board.note_lines()[0] == "轨道用完了，还差1条。", "Exit shortage overrides an open hint after release in both motion modes")
		check(board.attempt.tracks == snapshot and board.attempt.history.size() == edits, "Budget rejection preserves tracks and undo history")
		board._process(1.9)
		check(board.budget_shortfall() == 0 and not board.note_lines()[0].contains("还差"), "Budget cue expires and the hint returns")
	_stroke_cells([[3,2],[3,3]])
	check(board.budget_shortfall() == 0, "A closed junction port has its own cause even when no rails remain")
	board._undo()
	check(board.attempt.tracks.size() == 4 and board.budget_shortfall() == 0, "Undo refunds the real track count")


func _check_straight_strokes() -> void:
	board.set_active(true)
	board.begin(Attempt.open("", 1))
	board.fit(safe)
	var start: Vector2 = board.cell_center(Vector2i(4, 1))
	var mid: Vector2 = board.cell_center(Vector2i(3, 1))
	var turn: Vector2 = board.cell_center(Vector2i(2, 1))
	var junction: Vector2 = board.cell_center(Vector2i(2, 2))
	var edge := float(board.layout.cell) * 0.5 - 2.0
	var initial: Dictionary = board.attempt.tracks.duplicate()
	var two: Dictionary = board.attempt.preview_stroke([[4,1],[3,1],[2,1]]).tracks
	var one: Dictionary = board.attempt.preview_stroke([[4,1],[3,1]]).tracks
	var up: Dictionary = board.attempt.preview_stroke([[2,2],[2,1]]).tracks
	for path in [
		[start + Vector2.UP * edge, turn + Vector2.UP * edge, 60, two],
		[turn + Vector2.DOWN * edge, start + Vector2.DOWN * edge, 1, two],
		[junction + Vector2.RIGHT * edge, turn + Vector2.RIGHT * edge, 60, up],
		[start, turn + Vector2.LEFT * edge, 1, two],
		[start, turn + Vector2.RIGHT * edge, 1, one],
	]:
		var a: Vector2 = path[0]
		var z: Vector2 = path[1]
		board._start_stroke(-1, a)
		for i in range(1, path[2] + 1):
			board._trace_to(a.lerp(z, float(i) / path[2]))
		check(board.preview == path[3] and board.attempt.tracks == initial, "C01 straight preview includes only crossed cells from %s to %s" % [a, z])
		board._release_stroke(z)
		check(board.attempt.tracks == path[3] and board.attempt.history.size() == 1, "C01 commits that preview as one stroke")
		board._undo()
		check(board.attempt.tracks == initial and board.attempt.history.is_empty(), "C01 undo restores prelaid rail")

	board._start_stroke(-1, board.cell_center(Vector2i(4, 0)))
	board._trace_to(start - Vector2(0, board.layout.cell - 10))
	check(not board.note_lines()[0].contains("退回"), "Starting a drag does not announce a rewind")
	board._trace_to(start)
	check(not board.note_lines()[0].contains("拆") and board.selection_seams().is_empty(), "Extending C01 prelaid rail shows neither cut marks nor removal copy")
	board._trace_to(mid)
	board._trace_to(junction)
	check(board.preview.is_empty() and board.attempt.tracks == initial, "A corner crossing never guesses a turn")
	board._trace_to(mid + Vector2.DOWN * edge)
	check(board.preview.is_empty() and board.note_lines()[1].contains("上一格中间"), "A corner brush keeps the instruction to return inside the last confirmed cell")
	board._trace_to(mid)
	check(board.preview == one, "Returning to the last confirmed cell restores the preview")
	board._trace_to(turn)
	board._release_stroke(junction)
	var full: Dictionary = Attempt.open("", 1).preview_stroke([[4,1],[3,1],[2,1],[2,2]]).tracks
	check(board.attempt.tracks == full and board.attempt.history.size() == 1, "Correcting the corner in the same drag commits one complete C01 route")


func _check_junction_ports() -> void:
	for scenario in [[7, [3,3], [3,2]], [12, [1,1], [2,1]], [18, [3,2], [2,2]]]:
		var a := Attempt.open("", scenario[0]) as Attempt
		board.begin(a, false)
		board.fit(safe)
		var path: Array = scenario.slice(1)
		var expected := a.preview_stroke(path)
		var start: Vector2 = board.cell_center(board.cell_of(path[0]))
		var end: Vector2 = board.cell_center(board.cell_of(path[1]))
		var touch := _begin_touch_stroke(path, 45)
		_drag_touch_to(touch, end + (end - start) * 0.7)
		check(expected.ok and board.preview == expected.tracks and board.note_lines()[0].contains("接上汇口")
			and board.note_lines()[1].contains("还剩%d条" % [a.level.budget - expected.projected]),
			"C%02d rotated junction keeps the legal connection and budget" % scenario[0])
		touch.pressed = false
		view.push_input(touch, true)
		check(a.tracks == expected.tracks and a.history.size() == 1, "Rotated junction commits once")
	# The opposite port is open on this approach. Even a short extension must count.
	board.begin(Attempt.open("", 5), false)
	var through := _begin_touch_stroke([[2,2],[3,2]], 46)
	_drag_touch_to(through, board.cell_center(Vector2i(3,2)) + Vector2.RIGHT * board.layout.cell * 0.7)
	check(board._stroke.back() == Vector2i(4,2) and board.preview.has("4,2"), "C05 open exit still takes a short extension")
	through.pressed = false
	view.push_input(through, true)


func _check_c02_junction() -> void:
	# The recorded C02 board already has the lower car's long return track.
	var a := Attempt.open("", 2) as Attempt
	board.begin(a, false)
	board.fit(safe)
	_touch_stroke_id([[3,4],[2,4],[1,4],[0,4],[0,3],[1,3],[2,3],[3,3]], 40)
	var original := a.tracks.duplicate()
	var upper := [[0,2],[1,2],[2,2],[2,3]]
	var expected: Dictionary = a.preview_stroke(upper).tracks
	var straight: Dictionary = a.preview_stroke(upper.slice(0, 3)).tracks
	var center: Vector2 = board.cell_center(Vector2i(2,3))
	var cell: float = board.layout.cell
	var edge := center + Vector2.DOWN * cell * 0.5
	var near := edge + Vector2.DOWN * 5.0
	var far := edge + Vector2.DOWN * (cell * 0.25 + 1.0)
	var connected := "接上汇口了，松手铺好。"
	check(original.size() == 9 and a.history.size() == 1, "C02 lower track ready")
	for mode in ["drag", "release", "fast", "turn", "recover", "too far", "cancel", "second touch", "backtrack"]:
		var touch := _begin_touch_stroke(upper.slice(0, 3), 41)
		check(board.preview == straight and board.note_lines()[0] != connected, "C02 straight rail has not turned yet")
		if mode != "fast":
			_drag_touch_to(touch, center)
			check(board.preview == expected and board.note_lines()[0] == connected and board.diagnosis_marks().is_empty(),
				"C02 entering the north port confirms the junction without a stale error")
		if mode in ["fast", "release"]:
			touch.position = board.canvas_point(near)
		else:
			for position in [near, edge + Vector2.DOWN * cell * 0.25]:
				_drag_touch_to(touch, position)
				check(board.preview == expected and board.note_lines()[0] == connected and board._stroke.size() == 4,
					"C02 drift up to a quarter cell keeps the exact turn and endpoint")
		match mode:
			"turn":
				_drag_touch_to(touch, board.cell_center(Vector2i(3,3)))
				check(board._stroke.back() == Vector2i(3,3), "C02 can turn right after junction drift")
			"recover", "too far":
				_drag_touch_to(touch, far)
				check(board.preview.is_empty() and board.note_lines()[0].contains("退回金色圆心"),
					"C02 deep overshoot explains how to recover before lifting")
				if mode == "recover":
					_drag_touch_to(touch, center)
					check(board.preview == expected and board.note_lines()[0] == connected, "C02 return restores the junction")
			"backtrack":
				_drag_touch_to(touch, board.cell_center(Vector2i(2,2)))
				check(board.preview == straight and board.note_lines()[0] != connected, "C02 backtracking removes the turn")
			"cancel": touch.canceled = true
			"second touch": _touch_tap_cell_id(Vector2i(0,1), 42)
		check(a.tracks == original and a.history.size() == 1, "C02 drag never edits the real board")
		touch.pressed = false
		view.push_input(touch, true)
		if mode in ["too far", "cancel", "second touch"]:
			if mode == "too far":
				check(board.note_lines()[0].contains("划过头") and not board.note_lines()[0].contains("退回"),
					"C02 after release explains what to do on the next attempt")
		else:
			var rewind: bool = mode == "backtrack"
			check(a.tracks == (straight if rewind else expected) and a.history.size() == 2,
				"C02 commits only the intended stroke on " + mode)
			check(a.trial().status == ("failure" if rewind else "success"), "C02 route outcome on " + mode)
			if a.history.size() == 2:
				board._undo()
		check(a.tracks == original and a.history.size() == 1 and board.preview.is_empty()
			and board._touches.is_empty() and not board._touch_blocked, "C02 keeps the first track after undo or rejection on " + mode)

	# Starting from the closed side or turning into it is not a straight overrun.
	board.begin(Attempt.open("", 2), false)
	_touch_stroke_id([[2,4],[2,3]], 43)
	check(board.attempt.history.is_empty() and board.note_lines()[0] == "从另一边接过来试试。", "C02 cannot enter from the south")
	var side := _begin_touch_stroke([[1,3],[2,3]], 44)
	side.position = board.canvas_point(near)
	side.pressed = false
	view.push_input(side, true)
	check(board.attempt.history.is_empty() and board.note_lines()[0] == "从另一边接过来试试。", "C02 cannot turn into the closed port")


func _check_c11_exit() -> void:
	var a := Attempt.open(fixture.path_join("exit-%d" % view.size.x), 11) as Attempt
	board.begin(a, false)
	board.fit(safe)
	var route := [[0,2],[1,2],[2,2],[2,3],[2,4],[2,5]]
	var expected: Dictionary = a.preview_stroke(route).tracks
	var ledger := a.gesture.duplicate(true)
	var progress := progress_events.size()
	var below_exit := Vector2(board.cell_center(Vector2i(2, 5)).x, board.layout.grid.end.y + 8.0)
	var touch := _begin_touch_stroke(route, 30)
	for point in [below_exit, below_exit + Vector2(board.layout.cell, 6.0)]:
		_drag_touch_to(touch, point)
		check(board.preview == expected and a.tracks.is_empty() and a.history.is_empty(),
			"Overshooting past bottom exit keeps full preview without leaking into neighbour cell")
	touch.pressed = false
	view.push_input(touch, true)
	check(a.tracks == expected and a.history.size() == 1, "Releasing after exit border overshoot commits full C11 route")
	_tap_target("Undo")
	check(a.tracks.is_empty() and a.history.is_empty(), "One undo removes the entire C11 stroke")

	# A release can be the only sample after the turn. No intermediate drag
	# events are required, including when resuming a partially laid route.
	touch = _begin_touch_stroke(route.slice(0, 3), 31)
	touch.position = board.canvas_point(below_exit)
	touch.pressed = false
	view.push_input(touch, true)
	check(a.tracks == expected and a.history.size() == 1, "C11 fast release crosses the full straight tail")
	_tap_target("Undo")
	var partial: Dictionary = a.preview_stroke(route.slice(0, 4)).tracks
	_touch_stroke_id(route.slice(0, 4), 32)
	check(a.tracks == partial and a.history.size() == 1, "C11 partial rail stops above exit")
	touch = _begin_touch_stroke([[2,3]], 33)
	touch.position = board.canvas_point(below_exit)
	touch.pressed = false
	view.push_input(touch, true)
	check(a.tracks == expected and a.history.size() == 2, "C11 extends an existing rail to the exit in one touch")
	_tap_target("Undo")
	check(a.tracks == partial and a.history.size() == 1, "Undo of extension preserves the original rail")
	_tap_target("Undo")

	_touch_stroke_id([[2,6],[2,5],[2,4]], 34)
	check(a.tracks.is_empty() and a.history.is_empty(), "C11 cannot start laying rail from outside the grid")
	for stop in ["cancel", "second finger", "closed port", "corner"]:
		touch = _begin_touch_stroke(route.slice(0, 5), 34)
		if stop in ["cancel", "second finger"]:
			_drag_touch_to(touch, below_exit)
			check(board.preview == expected, "C11 has a valid preview before " + stop)
		match stop:
			"cancel": touch.canceled = true
			"second finger": _touch_tap_cell_id(Vector2i(4, 2), 35)
			"corner":
				# Exit diagonally through the corner between (2,4) and (3,5).
				var from: Vector2 = board.cell_center(Vector2i(2, 4))
				touch.position = board.canvas_point(from + Vector2.ONE * (below_exit.y - from.y))
			"closed port":
				# Rewind to the junction, then continue through its closed north side.
				touch.position = board.canvas_point(Vector2(below_exit.x, board.layout.grid.position.y - 8.0))
		touch.pressed = false
		view.push_input(touch, true)
		check(a.tracks.is_empty() and a.history.is_empty() and board.preview.is_empty()
			and board._touches.is_empty() and not board._touch_blocked, "C11 rejects the entire stroke on " + stop)
	check(a.gesture == ledger and not a.assisted and not FileAccess.file_exists(a._path)
		and progress_events.size() == progress, "C11 editing never consumes hints, saves progress or changes the route")


func _check_gestures() -> void:
	board.set_active(true)
	board.set_reduced_motion(true)
	board.begin(_gesture_fixture())
	board.fit(safe)
	var chain := [[1,1],[2,1],[3,1],[4,1]]
	_stroke_cells(chain)
	var original: Dictionary = board.attempt.tracks.duplicate()
	check(original.size() == 4 and board.attempt.history.size() == 1, "One draw commits one complete stroke")
	board._start_stroke(-1, board.cell_center(Vector2i(1,3)))
	var near_edge: Vector2 = board.cell_center(Vector2i(2,3)) - Vector2(float(board.layout.cell)/2.0 - 2.0,0)
	board._trace_to(near_edge)
	check(board.get("_stroke").size() == 1, "Crossing a cell edge by less than four pixels does not enter the neighbour")
	board.cancel_gesture()
	board._start_stroke(-1, board.cell_center(Vector2i(1,3)))
	board._trace_to(board.cell_center(Vector2i(2,4)) + Vector2(1, 0))
	board._release_stroke(board.cell_center(Vector2i(2,4)) + Vector2(1, 0))
	check(board.attempt.tracks == original and board.attempt.history.size() == 1, "Fast diagonal corner brush cannot skip a neighbour's four-pixel core")
	_tap_cell(Vector2i(5,5))
	check(board.selected_cell == Vector2i(-1,-1) and board.attempt.tracks == original, "Fixed copper rail cannot enter selection or erase state")
	_tap_cell(Vector2i(2,1))
	check(board.selected_cell == Vector2i(2,1) and board.attempt.tracks == original and not board.selection_seams().is_empty(), "First tap selects silver rail and exposes seams without editing")
	board._process(9)
	var edge := Vector2(float(board.layout.cell) / 2.0 - 2.0, 0)
	_tap_cell(Vector2i(2,1), edge, Vector2(4,0))
	check(not board.attempt.tracks.has("2,1") and not board.attempt.tracks.has("1,1") and board.attempt.tracks.has("3,1"), "Selected sub-eight-pixel edge brush removes start and cascade only, without a time window")
	board._undo()
	check(board.attempt.tracks == original, "One undo restores single removal and cascading ports")
	_tap_cell(Vector2i(2,1), edge, Vector2(4,0))
	check(board.selected_cell == Vector2i(-1,-1) and board.attempt.tracks == original, "Unselected edge brush cancels click")
	_stroke_cells(chain)
	check(board.attempt.history.size() == 1 and board.note_lines() == ["想拆这段？先点一下，再沿路划。", ""], "Unselected drag along existing rail explains selection without history")
	_tap_cell(Vector2i(2,1))
	board._start_stroke(-1,board.cell_center(Vector2i(2,1)))
	board._trace_to(board.cell_center(Vector2i(3,1)))
	check(board.erasing and board.erase_preview().size() == 4 and not board.erase_ports().is_empty() and board.attempt.tracks == original, "Continuous erase previews all cleared cascade cells and reclaimed ports before commit")
	board._release_stroke(board.cell_center(Vector2i(3,1)))
	check(board.attempt.tracks.is_empty() and board.attempt.history.size() == 2, "Connected erase commits once")
	board._undo()
	check(board.attempt.tracks == original, "One undo restores whole continuous erase")
	_tap_cell(Vector2i(2,1))
	board._start_stroke(-1,board.cell_center(Vector2i(2,1)))
	board._trace_to(board.cell_center(Vector2i(3,1)))
	board._trace_to(board.cell_center(Vector2i(2,1)))
	check(board.erase_preview().is_empty() and board.erase_ports().is_empty(),"Rewinding the cut to its origin clears the live cut preview")
	board._release_stroke(board.cell_center(Vector2i(2,1)))
	check(board.attempt.tracks == original and board.attempt.history.size() == 1, "Erasing back to start cancels the stroke")
	_stroke_cells([[2,1],[3,1],[3,2]])
	check(board.attempt.tracks == original and board.attempt.history.size() == 1, "Leaving connected silver rail rejects whole erase")
	var edge_expected: Dictionary = board.attempt.preview_stroke([[5,6],[6,6]]).tracks
	board._start_stroke(-1, board.cell_center(Vector2i(5,6)))
	board._trace_to(board.cell_center(Vector2i(6,6)))
	var past_right := Vector2(board.layout.grid.end.x + 18.0, board.cell_center(Vector2i(6,6)).y)
	board._trace_to(past_right)
	board._trace_to(past_right + Vector2(6.0, -board.layout.cell))
	board._release_stroke(past_right + Vector2(6.0, -board.layout.cell))
	check(board.attempt.tracks == edge_expected and board.attempt.history.size() == 2, "Overshooting past 7x7 exit clamps cleanly and commits without neighbour drift")
	board._undo()
	var fast_expected: Dictionary = board.attempt.preview_stroke([[6,5],[6,6]]).tracks
	board._start_stroke(-1, board.cell_center(Vector2i(6,5)))
	var past_bottom := Vector2(board.cell_center(Vector2i(6,6)).x, board.layout.grid.end.y + 24.0)
	board._trace_to(past_bottom)
	board._release_stroke(past_bottom)
	check(board.attempt.tracks == fast_expected and board.attempt.history.size() == 2, "Single-frame fast swipe past outer exit still enters exit cell and commits")
	board._undo()
	board._start_stroke(-1, board.cell_center(Vector2i(0,0)))
	board._trace_to(board.layout.grid.position - Vector2(20.0, 20.0))
	board._release_stroke(board.layout.grid.position - Vector2(20.0, 20.0))
	check(board.attempt.tracks == original and board.attempt.history.size() == 1 and board.selected_cell == Vector2i(-1,-1), "Dragging out from a single edge cell commits nothing")
	_tap_cell(Vector2i(2,1))
	board._start_stroke(-1,board.cell_center(Vector2i(2,1)))
	board._trace_to(board.cell_center(Vector2i(3,1)))
	board.set_active(false)
	board.set_active(true)
	board._release_stroke(board.cell_center(Vector2i(3,1)))
	check(board.attempt.tracks == original and board.preview.is_empty(), "Background suspension cancels pending geometry")
	var touch := InputEventScreenTouch.new()
	touch.index = 0
	touch.pressed = true
	touch.position = board.canvas_point(board.cell_center(Vector2i(2,1)))
	board._input(touch)
	touch.index = 1
	board._input(touch)
	touch.pressed = false
	board._input(touch)
	touch.index = 2
	touch.pressed = true
	board._input(touch)
	check(board.get("_pointer") == board.NO_POINTER and board.get("_touch_blocked"), "Multitouch blocks new strokes until every finger lifts")
	for id in [0,2]:
		touch.index = id
		touch.pressed = false
		board._input(touch)
	check(not board.get("_touch_blocked") and board.attempt.tracks == original, "All fingers lifted rearm input without partial edits")
	board.trial()
	board.advance_trial(100)
	var failure: Dictionary = board.replay_data.duplicate(true)
	board._process(.12) # Reduced-motion diagnosis finishes its fade before selection.
	var frozen: Array = board.visible_boats()
	var diagnostic: Array = board.note_lines()
	_tap_cell(Vector2i(2,1))
	check(board.phase == "failure" and board.visible_boats() == frozen and board.replay_data == failure, "Failure selection preserves actual stopped carts and replay")
	_stroke_cells([[2,1],[3,1],[3,2]])
	check(board.phase == "failure" and board.note_lines()[0] == diagnostic[0] and board.note_lines()[1] != diagnostic[1], "Failure rejection borrows only diagnostic second line")
	board._process(1.79)
	check(board.note_lines()[1] != diagnostic[1], "Failure edit feedback persists for its promised duration")
	board._process(0.02)
	check(board.note_lines() == diagnostic and board.replay_data == failure, "Failure feedback restores diagnosis after 1.8 seconds")
	for i in 3:
		board._open_hint()
	check(board.hint_layer == 2 and board.hint_label() == "收起" and not board.attempt.assisted, "Unavailable verified step falls back to relationship then closes")
	board._open_hint()
	check(board.note_lines() == diagnostic and board.replay_data == failure, "Closing hints restores failure diagnosis")
	_tap_cell(Vector2i(2,1))
	check(board.phase == "edit" and board.replay_data.is_empty() and board.hint_layer == 0, "First effective failure edit immediately returns to editing")
	board._undo()
	check(board.attempt.tracks == original and board.phase == "edit", "Failure direct edit is restored with one undo")
	var valid := Attempt.open("", 1) as Attempt
	draw_solution(valid)
	board.begin(valid)
	var solved: Dictionary = valid.tracks.duplicate()
	board.trial()
	board._review_action(2)
	var tick: int = board.trial_tick
	board.advance_trial(100)
	check(board.trial_tick == tick and not board.target("Review1").disabled, "Pause stops automatic beats and reveals next beat")
	board._review_action(1)
	check(board.trial_tick == tick + 1 and board.phase == "run", "Next beat validates exactly one beat")
	if board.phase == "run":
		board._review_action(0)
		check(board.trial_tick == 0 and board.attempt.tracks == solved and board.get("_trial").is_empty(), "Back to edit clears playback while preserving rails")
	board.begin(Attempt.open("",1))
	board.fit(safe)


func _failure_fixture(number: int, case_id: String, base := "") -> Attempt:
	var a: Attempt
	var examples: Array
	if case_id == "tail-closed-loop-cycle":
		var frozen: Dictionary = Fixtures.normalize(JSON.parse_string(FileAccess.get_file_as_string("res://tests/fixtures/legacy/convoy-replay-cases.json"))).cycle
		a = Attempt.open_fixture(frozen.level, base)
		examples = frozen.audit.counterexamples
	else:
		a = Attempt.open(base, number)
		examples = Fixtures.audit("convoy", number).counterexamples
	for candidate in examples:
		if candidate.id == case_id:
			for operation in candidate.routes:
				check(a.apply_stroke(operation.cells, operation.get("erase", false)).ok, "Failure witness " + case_id)
			return a
	check(false, "Missing failure witness " + case_id)
	return a


func _show_failure(a: Attempt, reduce := false) -> void:
	board.set_active(true)
	board.set_reduced_motion(reduce)
	board.begin(a)
	board.fit(safe)
	board.trial()
	board.advance_trial(100)
	check(board.phase == "failure" and board.fail_fx.active and board.fail_fx.elapsed == 0, "Failure commits immediately and starts its independent clock at zero")


func _mouse_target(key: String, pressed: bool) -> void:
	var event := InputEventMouseButton.new()
	event.button_index = MOUSE_BUTTON_LEFT
	event.position = board.target(key).get_global_rect().get_center()
	event.pressed = pressed
	view.push_input(event, true)


func _check_obstruction() -> void:
	board.set_process(false)
	board.set_sound_enabled(true)
	played.clear()
	var cases := [
		[3, "direct-order", "order"],
		[7, "same-target-collision", "collision"],
		[7, "opposite-swap-collision", "swap"],
		[1, "stop-before-exit", "broken"],
		[6, "initial-old-port-reverse", "reverse"],
		[17, "tail-closed-loop-cycle", "cycle"],
	]
	for fixture_case in cases:
		board._stop_audio()
		played.clear()
		_show_failure(_failure_fixture(fixture_case[0], fixture_case[1]))
		var fx = board.fail_fx
		check(fx.kind == fixture_case[2], "Correct failure effect branch " + fixture_case[2])
		check(played.count("convoy_trial_fail") == 1, "Exactly one automatic failure sound")
		var frozen: Dictionary = board.get("_trial").duplicate(true)
		var tick: int = board.trial_tick
		var stops: Array = board.visible_boats()
		board._process(.16)
		var probes: Array = board.visible_boats()
		for i in probes.size():
			if probes[i].id not in fx.ids:
				check(probes[i].at == stops[i].at and probes[i].oops == 0 and probes[i].tilt == 0, "Uninvolved cars never probe or change faces")
		if fx.code == "order":
			check(fx.ids.size() == 1 and fx.expected not in fx.ids and is_zero_approx(fx.expected_hop()), "Only the early boat approaches the gate before the queue handoff")
			for i in probes.size():
				if probes[i].id in fx.ids:
					check(is_equal_approx(probes[i].at.distance_to(stops[i].at), .28 * board.layout.cell), "Early car probes exactly .28 cell")
		elif fx.code == "collision":
			check(not fx.contacts.is_empty(), "Collision has exact contact geometry")
			for i in probes.size():
				if probes[i].id in fx.ids:
					check(is_equal_approx(probes[i].at.distance_to(stops[i].at), .26 * board.layout.cell), "Collision participants probe exactly .26 cell")
		elif fx.code == "broken":
			for i in probes.size():
				if probes[i].id in fx.ids:
					check(is_equal_approx(probes[i].at.distance_to(stops[i].at), .22 * board.layout.cell), "Broken or reversed track brakes in the last known direction by .22 cell")
		elif fx.code == "cycle":
			check(not fx.cycle_paths.is_empty() and fx.cycle_progress() == 1, "Cycle sweep completes the full loop by .16 seconds")
			for id in fx.cycle_paths:
				var loop: Array = fx.cycle_paths[id]
				check(loop.size() > 2 and loop.front() == loop.back(), "Cycle evidence is a genuinely closed loop")
				var path: Array = board.dispatch_paths()[id]
				check(loop.size() < path.size() and path.front() not in loop, "Cycle excludes its upstream approach")
		board._process(.18)
		var returned: Array = board.visible_boats()
		for i in returned.size():
			check(returned[i].at.is_equal_approx(stops[i].at), "Rebound returns to last committed positions at .34")
			check(is_equal_approx(returned[i].oops, 1.0 if returned[i].id in fx.ids else 0.0), "Only involved cars retain confused faces")
		check(is_zero_approx(fx.evidence_alpha()), "Evidence starts only after rebound")
		board._process(.11)
		check(is_equal_approx(fx.evidence_alpha(), 1) and fx.button_alpha() > 0, "Evidence is readable at .45 while button crossfade is in progress")
		board._process(.29)
		var ambient_before: float = board.ambient
		board._process(.8)
		if fx.code == "order":
			check(board.dizzy_ambient_active() and not fx.is_animating() and is_equal_approx(board.ambient-ambient_before,.8), "Only the ambient clock advances after an order failure settles")
			check(fx.sheen_progress(board.ambient) < 0 and board.diagnosis_marks().is_empty(), "The queue foil pauses and the stopped exit has no extra tile marker")
			for boat in board.visible_boats():
				if boat.id in fx.ids:
					check(absf(boat.tilt) > .02 and boat.oops == 1, "The early cart sways in place with its concerned face")
				else:
					check(boat.tilt == 0, "The other boats remain still")
			board.set_reduced_motion(true)
			ambient_before = board.ambient
			board._process(.8)
			check(not board.dizzy_ambient_active() and board.ambient == ambient_before and fx.dizzy_angle(board.ambient) == 0 and fx.sheen_progress(board.ambient) < 0, "Reduced motion freezes the stars and disables the foil and idle clock")
			board.set_reduced_motion(false)
			check(fx.order_mark_alpha() == 1 and board.replay_data.code == "order" and fx.expected not in fx.ids, "Settled order highlights the expected cart without floating labels")
		elif fx.code == "collision":
			check(board.dizzy_ambient_active() and not fx.is_animating() and fx.dizzy_alpha() == 1 and is_equal_approx(board.ambient - ambient_before, .8), "Collision stars keep orbiting after recoil has settled")
			check(fx.order_mark_alpha() == 0 and fx.sheen_progress(board.ambient) < 0, "The queue has no order cue for a collision")
			board.set_reduced_motion(true)
			ambient_before = board.ambient
			board._process(.8)
			check(not board.dizzy_ambient_active() and board.ambient == ambient_before and fx.dizzy_angle(board.ambient) == 0 and fx.dizzy_alpha() == 1, "Reduced motion holds the collision stars in place")
			board.set_reduced_motion(false)
		else:
			check(not board.dizzy_ambient_active() and board.ambient == ambient_before, "Other obstructions keep their settled board still")
			check(fx.order_mark_alpha() == 0, "Other failure kinds never highlight the order queue")
		board._advance_one()
		check(not fx.is_animating() and fx.edge_glow() < .0001 and played.count("convoy_trial_fail") == 1, "Tail settles by .74 without repeating sound")
		check(board.trial_tick == tick and board.get("_trial") == frozen, "Effects never change committed logical frames or beat")
		board.set_active(false)
		board.set_active(true)
		check(played.count("convoy_trial_fail") == 1, "Foreground return cannot replay failure sound")

	# A real right-button press starts returning before release, using the exact
	# currently visible probe position; its release must not start another trial.
	var a := _failure_fixture(3, "direct-order", fixture.path_join("obstruction-save"))
	a.hint(3)
	_show_failure(a)
	board._process(.10)
	var origins: Array = board.visible_boats()
	var tracks: Dictionary = a.tracks.duplicate()
	var history: Array = a.history.duplicate(true)
	var bytes := FileAccess.get_file_as_bytes(a._path)
	var revision: int = a._revision
	var assisted: bool = a.assisted
	var hint_seen: int = a.hint_seen
	var last_trial: Dictionary = a.last_trial.duplicate(true)
	_mouse_target("Trial", true)
	check(board.phase == "edit" and board.fail_fx.returning and board.trial_tick == 0 and board.arrivals().is_empty(), "Return press immediately enters edit and resets visible counter")
	check(board.replay_data.is_empty() and board.target("Trial").accessibility_name == "试运行", "Return press immediately clears evidence and restores trial semantics")
	check(board.fail_fx.order_mark_alpha() == 0 and not board.dizzy_ambient_active() and board.fail_fx.dizzy_alpha() == 0, "Return releases the stars and gold slot on press")
	var beginning: Array = board.visible_boats()
	for i in beginning.size():
		check(beginning[i].at.is_equal_approx(origins[i].at) and beginning[i].oops == 0, "Return begins at the visible probe with normal faces")
	_mouse_target("Trial", false)
	check(board.phase == "edit", "The same return-button release does not start a new run")
	board._process(.125)
	var halfway: Array = board.visible_boats()
	board._process(.125)
	var settled: Array = board.visible_boats()
	for i in settled.size():
		check(halfway[i].at.is_equal_approx((origins[i].at + settled[i].at) * .5), "Return is halfway at .125 and reaches start by .25")
	check(not board.fail_fx.returning and a.tracks == tracks and a.history == history and a.assisted == assisted and a.hint_seen == hint_seen, "Return preserves rails, undo history and hint facts")
	check(a._revision == revision and FileAccess.get_file_as_bytes(a._path) == bytes and a.last_trial == last_trial, "Return never writes persistence or rewrites the simulation result")

	# Find a released counterexample where some boats already arrived. Those cars
	# must reappear at the exit when returning, not teleport in from their starts.
	var partial: Attempt
	for entry in Fixtures.data("convoy").levels:
		for candidate in entry.counterexamples:
			var current: Attempt = Attempt.open("", entry.id)
			var legal := true
			for operation in candidate.routes:
				legal = current.apply_stroke(operation.cells, operation.get("erase", false)).ok and legal
			if legal:
				var run := current.trial()
				if run.status == "failure" and not run.arrivals.is_empty():
					partial = current
					break
		if partial != null:
			break
	check(partial != null, "A released partial-arrival failure exercises return from exit")
	if partial != null:
		_show_failure(partial)
		var arrived: Array = board.arrivals().duplicate()
		_tap_target("Trial")
		var all_cars: Array = board.visible_boats()
		check(all_cars.size() == partial.level.ships.size(), "Return includes cars that had already disappeared through the exit")
		var exit_cell := Vector2i(partial.level.exit.x, partial.level.exit.y)
		var exit_at: Vector2 = board.art.cart_on_rail(board.cell_center(exit_cell), board.layout.cell, board._rail_for(exit_cell))
		for car in all_cars:
			if car.id in arrived:
				check(car.at == exit_at and car.oops == 0, "Already-arrived car starts return at the exit with a normal face")
		board._process(.25)

	# Paused single-step reaches the same immediate failure boundary and emits
	# its sound once; the hidden former next-beat key cannot replay it.
	board._stop_audio()
	board.set_reduced_motion(false)
	board.begin(_failure_fixture(6, "initial-old-port-reverse", fixture.path_join("pause-reverse")))
	board.fit(safe)
	_tap_target("Trial")
	_tap_target("Review2")
	played.clear()
	var step_guard := 0
	while board.phase == "run" and step_guard < 100:
		board._stop_audio()
		_tap_target("Review1")
		step_guard += 1
	check(board.phase == "failure" and board.fail_fx.elapsed == 0 and played.count("convoy_trial_fail") == 1, "Manual next-beat starts failure at zero and sounds exactly once")
	board.target("Review1").pressed.emit()
	check(played.count("convoy_trial_fail") == 1, "Stale single-step activation cannot repeat failure")
	board._process(.05)
	_mouse_target("Hint", true)
	check(not board.fail_fx.is_animating() and board.phase == "failure", "Hint press settles failure immediately without clearing diagnosis")
	_mouse_target("Hint", false)
	check(not board._hint_step.is_empty() and not board.replay_data.is_empty(), "The interrupting hint click plays over the preserved failure")

	# Reduced motion is a .12 second stationary fade and an instant return.
	_show_failure(_failure_fixture(3, "direct-order"), true)
	check(board.fail_fx.order_mark_alpha() == 1 and board.note_lines()[1] == "点轨道就能改。", "Reduced order starts with stationary roles and a short editing instruction")
	var reduced_stops: Array = board.visible_boats()
	board._process(.06)
	check(is_equal_approx(board.fail_fx.evidence_alpha(), .5), "Reduced-motion failure uses a .12 second fade")
	for i in reduced_stops.size():
		check(board.visible_boats()[i].at == reduced_stops[i].at and board.visible_boats()[i].tilt == 0, "Reduced motion never moves or tilts a car")
	board._process(.06)
	check(not board.fail_fx.is_animating(), "Reduced failure finishes at .12 seconds")
	_tap_target("Trial")
	check(board.phase == "edit" and not board.fail_fx.returning, "Reduced return is instantaneous")

	_show_failure(_failure_fixture(3, "direct-order", fixture.path_join("hint-order")))
	_tap_target("Hint")
	check(not board._hint_step.is_empty() and board.fail_fx.order_mark_alpha() == 1 and not board.replay_data.is_empty(), "Gesture hint keeps the expected slot and order evidence")
	_tap_target("HintClose")
	check(board.note_lines() == ["该①先进站，②抢先到了门口。","点轨道就能改。"] and board.fail_fx.order_mark_alpha() == 1, "Closing the gesture restores the compact order note")
	var ship: Dictionary = board.attempt.level.ships[0]
	var rail := Vector2i(ship.x, ship.y)
	_stroke_cells([rail])
	check(board.phase == "failure" and board.fail_fx.order_mark_alpha() == 1, "Selecting a rail preserves the order marks")
	_stroke_cells([rail])
	check(board.phase == "edit" and board.fail_fx.order_mark_alpha() == 0, "Committing the erase clears the expected slot")
	_show_failure(_failure_fixture(3, "direct-order"), true)
	board.restart()
	check(board.phase == "edit" and board.fail_fx.order_mark_alpha() == 0, "Restart also clears the expected slot")

	# Canceling an in-flight return with a real hint press settles at once and
	# still delivers that very click, rather than eating the input.
	_show_failure(_failure_fixture(3, "direct-order", fixture.path_join("return-hint")))
	_tap_target("Trial")
	board._process(.05)
	_mouse_target("Hint", true)
	check(not board.fail_fx.returning, "Hint press immediately settles return before release")
	_mouse_target("Hint", false)
	check(not board._hint_step.is_empty(), "Hint receives the same press that interrupted return")

	# Failed selection/cancel/rejection preserves diagnosis; accepted changes
	# and successful undo leave failure immediately, without a waiting state.
	board.begin(_gesture_fixture())
	_stroke_cells([[1,1],[2,1],[3,1]])
	board.trial()
	board.advance_trial(100)
	var replay: Dictionary = board.replay_data.duplicate(true)
	board._start_stroke(-1, board.cell_center(Vector2i(2,1)))
	check(not board.fail_fx.is_animating() and board.phase == "failure", "Grid press settles obstruction immediately")
	board.cancel_gesture()
	check(board.replay_data == replay, "Canceled stroke retains failure evidence")
	_tap_cell(Vector2i(2,1))
	check(board.phase == "failure" and board.replay_data == replay, "Selection retains failure evidence")
	_tap_cell(Vector2i(2,1))
	check(board.phase == "edit" and not board.fail_fx.active and board.replay_data.is_empty(), "First valid erase clears failure in the same input")
	board._undo()
	board.trial()
	board.advance_trial(100)
	_mouse_target("Undo", true)
	check(not board.fail_fx.is_animating(), "Undo down immediately settles the failure")
	_mouse_target("Undo", false)
	check(board.phase == "edit" and not board.fail_fx.active, "Successful undo directly leaves failure")

	_show_failure(_failure_fixture(3, "direct-order"))
	board._process(.1)
	board.set_active(false)
	check(not board.fail_fx.is_animating(), "Background settles obstruction clock")
	board.set_active(true)
	_tap_target("Trial")
	board.set_active(false)
	check(not board.fail_fx.returning, "Background settles return clock")
	board.set_active(true)
	board.begin(Attempt.open("", 1))
	check(not board.fail_fx.active and not board.fail_fx.returning and board.fail_fx.ids.is_empty(), "Changing level clears every obstruction field")
	board.set_sound_enabled(false)
	played.clear()


func _check_hint_close() -> void:
	for pixels in [Vector2i(320, 568), Vector2i(390, 844)]:
		view.size = pixels
		board.set_anchors_and_offsets_preset(Control.PRESET_TOP_LEFT)
		board.size = Vector2(pixels)
		safe = Rect2(0, 0, pixels.x, pixels.y - 34)
		var a := Attempt.open(fixture.path_join("hint-close-%d" % pixels.x), 3) as Attempt
		draw_solution(a)
		# Erase one editable rail to create a reproducible failed trial.
		check(a.apply_stroke([[1, 0]], true).changed, "Hint-close fixture opens a broken route")
		check(a.apply_stroke([[0, 2]], true).changed, "Hint-close fixture leaves two atomic repairs")
		board.begin(a, false)
		board.fit(safe)
		board.trial()
		board.advance_trial(100)
		check(board.phase == "failure", "Hint-close fixture preserves failure")
		var diagnostic: Array = board.note_lines().duplicate()
		var replay: Dictionary = board.replay_data.duplicate(true)
		_tap_target("Hint")
		active_targets("%d gesture hint" % pixels.x)
		var record: Dictionary = a._record()
		_tap_target("Hint")
		check(not board._hint_step.is_empty() and a._record() == record, "Middle Hint replays instead of closing or charging: step=%s before=%s after=%s" % [board._hint_step, record.gesture, a._record().gesture])
		_tap_target("HintClose")
		check(board._hint_step.is_empty() and board.note_lines() == diagnostic and board.replay_data == replay,
			"Paper close restores exactly the previous failure")
		check(a._record() == record, "Closing does not edit or count a new reveal")


func _check_hint_save_gate() -> void:
	for pixels in [Vector2i(320, 568), Vector2i(390, 844)]:
		view.size = pixels
		board.size = Vector2(pixels)
		safe = Rect2(0, 0, pixels.x, pixels.y - 34)
		for seeded in [false, true]:
			var base := fixture.path_join("hint-gate-%d-%s" % [pixels.x, seeded])
			var a := Attempt.open(base, 3) as Attempt
			if seeded:
				check(a.save(), "Hint UI baseline persists")
			board.begin(a, false)
			board.fit(safe)
			DirAccess.make_dir_absolute(a._path + ".tmp")
			var facts := a._record()
			_tap_target("Hint")
			check(board._hint_step.is_empty() and not a.save_ok and not a.assisted and a._record() == facts, "Refused gesture has no answer and no accounting")
			check(board.note_lines() == ["暂时无法保存，请重试", ""], "Refusal gives a one-line retry note")
			check(board.target("HintClose").visible, "Refused gesture keeps the paper close target")
			active_targets("%d gesture refusal" % pixels.x)
			if seeded:
				await shot("%d-hint-refused" % pixels.x)
			DirAccess.remove_absolute(a._path + ".tmp")
			_tap_target("Hint")
			check(not board._hint_step.is_empty() and a.assisted and Attempt.open(base, 3).assisted, "One real retry click saves and reveals the gesture")
			check(a.gesture_mark_presented(a.gesture.authorization.id), "Retry confirms its first frame")
			if seeded:
				await shot("%d-hint-retried" % pixels.x)
			_tap_target("Hint")
			check(not board._hint_step.is_empty() and not board.note_lines()[0].contains("无法保存"), "Middle Hint replays the authorized action")
			_tap_target("HintClose")
			check(board._hint_step.is_empty(), "Paper close dismisses only the presentation")
			var action: Dictionary = a.gesture.authorization.action
			check(a.apply_stroke(action.cells, action.erase).changed, "Player completes the first authorized action")
			board._on_edit()
			DirAccess.make_dir_absolute(a._path + ".tmp")
			facts = a._record()
			_tap_target("Hint")
			check(board._hint_step.is_empty() and board.note_lines()[0] == "本局提示已用完" and a._record() == facts and a.assisted and a.save_ok, "An exhausted offline entry attempts no second write")
			_tap_target("HintClose")
			DirAccess.remove_absolute(a._path + ".tmp")
			_tap_target("Trial")
			check(board.phase == "run", "Refused help keeps normal trial action usable")
		var failed := Attempt.open(fixture.path_join("refused-close-%d" % pixels.x), 3) as Attempt
		draw_solution(failed)
		check(failed.apply_stroke([[1, 0]], true).changed, "Refusal fixture removes one real solution rail")
		check(failed.apply_stroke([[0, 2]], true).changed, "Refusal fixture leaves two atomic repairs")
		_show_failure(failed)
		board.fail_fx.settle()
		var diagnosis: Array = board.note_lines().duplicate()
		var replay: Dictionary = board.replay_data.duplicate(true)
		DirAccess.make_dir_absolute(failed._path + ".tmp")
		_tap_target("Hint")
		var facts: Dictionary = failed._record()
		_tap_target("HintClose")
		check(board.phase == "failure" and board.note_lines() == diagnosis and board.replay_data == replay and failed._record() == facts, "Refused gesture closes to the exact failure scene without recording help")
		DirAccess.remove_absolute(failed._path + ".tmp")
		_tap_target("Hint")
		check(not board._hint_step.is_empty() and board.replay_data == replay, "Recovered storage reveals over the same failure")
	# An exit after a refused reveal must not retry an unconfirmed hint.
	var base := fixture.path_join("hint-exit")
	var a := Attempt.open(base, 3) as Attempt
	board.begin(a, false)
	board.fit(safe)
	DirAccess.make_dir_absolute(a._path + ".tmp")
	_tap_target("Hint")
	DirAccess.remove_absolute(a._path + ".tmp")
	# Avoid the completion-only receipt listener; production route accepts empty receipts.
	var listeners: Array = board.back_requested.get_connections()
	for connection in listeners:
		board.back_requested.disconnect(connection.callable)
	_tap_target("Back")
	var cold := Attempt.open(base, 3) as Attempt
	check(not cold.assisted and cold.gesture.total_used == 0 and not a.save_ok
		and not FileAccess.file_exists(a._path), "Exit neither retries a refused save nor fabricates an assisted result")
	for connection in listeners:
		board.back_requested.connect(connection.callable)


func _check_campaign_stops(pixels: Vector2i) -> void:
	board.set_native_capsule(Rect2())
	safe = Rect2(0,0,pixels.x,pixels.y-34)
	var waited := 0
	var rear_ends := 0
	for number in range(43,61):
		var a := Attempt.open("",number) as Attempt
		check(not a.level.get("stops", {}).is_empty(), "C%02d has production stop facilities" % number)
		draw_solution(a)
		board.set_reduced_motion(false)
		board.begin(a,false)
		board.fit(safe)
		board.trial()
		for frame in board._trial.frames:
			for cart in frame.boats:
				if cart.get("wait",0) <= 0:
					continue
				waited += 1
				board.trial_tick = int(frame.tick)
				board._clock = 0.0
				var before: Array = board.visible_boats().filter(func(boat): return boat.id == cart.id)
				board._clock = board.BEAT*.5
				var middle: Array = board.visible_boats().filter(func(boat): return boat.id == cart.id)
				var key := "%d,%d" % [cart.x,cart.y]
				check(before[0].at == middle[0].at and board.stop_waiting(key), "C%02d waits in its actual occupied stop without movement or hop" % number)
				check(board.stop_pulse(key) > .6, "C%02d pulses only its actual waiting beat" % number)
				board.set_reduced_motion(true)
				var pulse: float = board.stop_pulse(key)
				board._clock = board.BEAT*.8
				check(board.stop_pulse(key) == pulse, "C%02d reduced-motion stop stays still" % number)
				board.set_reduced_motion(false)
		for sample in Fixtures.audit("convoy",number).counterexamples:
			if sample.phase != "simulate" or sample.result.code != "collision":
				continue
			var bad := Attempt.open("",number) as Attempt
			for op in sample.routes:
				check(bad.apply_stroke(op.cells,op.get("erase",false)).ok, "Production collision has legal public-budget strokes")
			board.begin(bad,false)
			board.fit(safe)
			board.trial()
			board.advance_trial(100)
			if not board._trial.error.attempts.any(func(step): return step.get("wait",false)):
				continue
			rear_ends += 1
			check(board.phase == "failure" and board.replay_data.title.contains("还在停靠"), "Production board explains stop rear-end cause")
			active_targets("C%02d production stop failure %d" % [number,pixels.x])
			if number == 49:
				await shot("%d-c49-stop-rear-end" % pixels.x)
	check(waited > 0 and rear_ends > 0, "Formal stop chapters exercise real waiting and rear-end playback at every supported size")
