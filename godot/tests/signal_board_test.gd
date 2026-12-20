extends SceneTree

const Boot := preload("res://app/boot.tscn")
const AudioTest := preload("res://tests/audio_test_support.gd")
const SignalAttempt := preload("res://scenes/star-letter-weaving/signal_attempt.gd")
const SignalBoard := preload("res://scenes/star-letter-weaving/signal_board.tscn")
const HomeInput := preload("res://tests/home_interaction_test.gd")
const SIZES := [Vector2i(320, 568), Vector2i(390, 844), Vector2i(430, 932)]
var failures: Array[String] = []
var destination := ""
var dimensions := Vector2i()
var _test_boot: Control
const LobbyTest := preload("res://tests/lobby_navigation_test.gd")

class CountAttempt extends "res://scenes/star-letter-weaving/signal_attempt.gd":
	var fits_calls := 0
	var inspect_calls := 0
	var catalog_checks := 0

	func gesture_enabled() -> bool:
		catalog_checks += 1
		return super.gesture_enabled()

	func fits(id: String, pose: Dictionary, layout: Dictionary = state) -> bool:
		fits_calls += 1
		return super.fits(id, pose, layout)

	func inspect(layout: Dictionary = state) -> Dictionary:
		inspect_calls += 1
		return super.inspect(layout)


func _initialize() -> void:
	call_deferred("_run")


func check(condition: bool, description: String) -> void:
	if not condition:
		failures.append("%d×%d %s" % [dimensions.x, dimensions.y, description])


func _run() -> void:
	var args := OS.get_cmdline_user_args()
	await _verify_coalesced_drag()
	await _verify_repeat_layout()
	await _verify_fold_layout()
	await _verify_tablet_paper()
	if "--coalesce-only" in args:
		for failure in failures:
			print("FAIL: ", failure)
		quit(int(not failures.is_empty()))
		return
	if not args.is_empty():
		destination = args[0]
		DirAccess.make_dir_recursive_absolute(destination)
	for viewport_size in SIZES:
		dimensions = viewport_size
		await _verify()
	for failure in failures:
		print("FAIL: ", failure)
	if failures.is_empty():
		print("PASS: S01 touch routing, three layouts, auto-read/diagnostics, letter timeline, replay, return and reduced motion")
	quit(int(not failures.is_empty()))


func _verify_coalesced_drag() -> void:
	dimensions = Vector2i(390, 844)
	var view := SubViewport.new()
	view.size = dimensions
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(view)
	var board := SignalBoard.instantiate() as Control
	view.add_child(board)
	board.set_anchors_preset(Control.PRESET_TOP_LEFT)
	board.size = view.size
	var state := CountAttempt.new("", SignalAttempt.levels()[0])
	board.begin(state)
	board.fit(Rect2(Vector2.ZERO, view.size))
	board.set_active(true)
	board.set_reduced_motion(true)
	var action: Dictionary = state.level.hintActions[0]
	var id: String = action.id
	var from: Vector2 = board.tray_slots[id].get_center()
	var target: Vector2 = (Vector2(action.x, action.y) + Vector2(2, 3) * 0.5) * board._cell() + board._origin()
	board._press_pointer(from, 0)
	board._move_pointer(from - Vector2(0, 15))
	board._flush_refresh()
	await process_frame
	await process_frame
	var draws := {}
	for key in ["background", "base", "lights", "paper_paint", "tray_paint", "front", "story_paper",
		"seam_lights", "release_lights", "story_result", "burst_lights", "ink_light"]:
		draws[key] = 0
		var canvas := board.get("_" + key) as Control
		canvas.draw.connect(func(): draws[key] += 1)
	state.fits_calls = 0
	for point in [target - Vector2(8, 0), target]:
		board._move_pointer(point)
	board._flush_refresh()
	await process_frame
	await process_frame
	check(state.fits_calls == 1, "Several queued drag points share one preview fits call; got %d" % state.fits_calls)
	for key in ["background", "base", "lights", "story_paper", "seam_lights", "release_lights", "story_result", "burst_lights", "ink_light"]:
		check(draws[key] == 0, "Pure Signal drag leaves static layer untouched: " + key)
	for key in ["paper_paint", "tray_paint", "front"]:
		check(draws[key] > 0, "Pure Signal drag redraws its live layer: " + key)
	state.inspect_calls = 0
	board._grab_id = id
	board._drop_cell = Vector2i(int(action.x), int(action.y))
	var seam_first: bool = board._local_seam_matches(true)
	var seam_second: bool = board._local_seam_matches(true)
	check(seam_first == seam_second, "Identical seam diagnostics return a stable answer")
	check(state.inspect_calls == 1, "Repeated identical seam diagnostics reuse one inspect; got %d" % state.inspect_calls)
	board._release_pointer(target)
	check(state.state.poses.has(id), "The coalesced preview releases through the same commit path")
	board._grab_id = id
	board._drop_cell = Vector2i(int(action.x), int(action.y))
	state.inspect_calls = 0
	board._local_seam_matches(true)
	check(state.inspect_calls == 1, "A committed placement invalidates the seam diagnostics cache; got %d" % state.inspect_calls)
	board._undo()
	board._grab_id = id
	board._drop_cell = Vector2i(int(action.x), int(action.y))
	state.inspect_calls = 0
	board._local_seam_matches(true)
	check(state.inspect_calls == 1, "Undo invalidates the seam diagnostics cache; got %d" % state.inspect_calls)
	check(not board.is_processing(), "A static reduced-motion Signal board disables its process")
	board.set_reduced_motion(false)
	var start: Vector2 = board.tray_slots[id].get_center()
	board._press_pointer(start, 0)
	board._move_pointer(start - Vector2(0, 15))
	board._flush_refresh()
	board._release_pointer(start)
	check(not board._return_flight.is_empty(), "Releasing outside the paper starts a return flight")
	state.catalog_checks = 0
	board._process(0.05)
	check(state.catalog_checks == 0, "Returning cards do not revalidate the catalog on intermediate frames")
	board._process(0.2)
	check(board._return_flight.is_empty() and state.catalog_checks == 1, "Landing restores the controls with one catalog check")
	board._select(id)
	board._rotate()
	board._refresh()
	var initial_width: float = board.tray_slots[id].size.x
	state.catalog_checks = 0
	board._process(0.075)
	check(board.tray_slots[id].size.x != initial_width and state.catalog_checks == 0,
		"A rotating tray card updates its width without revalidating the lamp")
	board._process(0.2)
	check(board.turn_hit == Rect2() and state.catalog_checks == 1, "S01 turning restores no hit target and checks the lamp once")
	state.level["fixture_only"] = true
	board._update_lamp()
	check(board._gesture_state().is_empty(), "A modified fixture with the same level ID never enables the real lamp")
	view.queue_free()
	await process_frame


func _verify_repeat_layout() -> void:
	dimensions = Vector2i(390, 844)
	var view := SubViewport.new()
	view.size = dimensions
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(view)
	var board := SignalBoard.instantiate() as Control
	view.add_child(board)
	board.set_anchors_preset(Control.PRESET_TOP_LEFT)
	board.size = view.size
	var state := CountAttempt.new("/tmp/signal-repeat-layout-%d.cfg" % OS.get_process_id(), SignalAttempt.levels()[0])
	board.begin(state)
	board.fit(Rect2(Vector2.ZERO, view.size))
	board.set_active(true)
	board.set_reduced_motion(true)
	await process_frame
	await process_frame
	var draws := {"count": 0}
	for key in ["background", "base", "lights", "paper_paint", "tray_paint", "front", "story_paper",
		"seam_lights", "release_lights", "story_result", "burst_lights", "ink_light"]:
		(board.get("_" + key) as Control).draw.connect(func(): draws["count"] += 1)
	state.inspect_calls = 0
	board.fit(Rect2(Vector2.ZERO, view.size))
	board.fit(Rect2(Vector2.ZERO, view.size))
	await process_frame
	await process_frame
	check(draws["count"] == 0, "Repeating an identical fit reuses the existing layout without redraws; got %d" % draws["count"])
	check(state.inspect_calls == 0, "Repeating an identical fit skips board diagnostics; got %d" % state.inspect_calls)
	board._show_hint()
	await process_frame
	await process_frame
	check(board._gesture_copy.is_empty() and board._gesture_paint.visible, "The repeat-layout probe opens a pure gesture")
	check(draws["count"] > 0, "A hint state change still lays out and redraws")
	draws["count"] = 0
	board.fit(Rect2(Vector2.ZERO, view.size))
	await process_frame
	await process_frame
	check(draws["count"] == 0, "Repeating the hinted fit reuses the existing layout without redraws; got %d" % draws["count"])
	board._gesture_feedback("上次指引待领取")
	board._refresh()
	var header_key: Array = board._header_cache_key.duplicate(true)
	board._gesture_feedback("稍后再点提示")
	board._refresh()
	check(header_key != board._header_cache_key, "A different short message invalidates the header even with the same controls")
	board._dismiss_hint()
	board._onboarding.show_isolated(board, "A")
	board._process(.45)
	board._onboarding.show_isolated(board, "A")
	board._process(.45)
	check(board._onboarding.cause.get("kind", "") == "isolated" and board._onboarding.cause.left > 1.0,
		"A new causal bubble replaces the old expiry clock")
	board._process(1.4)
	check(board._onboarding.cause.is_empty(), "The replacement causal bubble expires from its own start time (cause=%s, hint=%s, processing=%s)" % [board._onboarding.cause, board._hint_note_visible(), board.is_processing()])
	board._onboarding.show_isolated(board, "A")
	board.begin(state)
	check(board._onboarding.cause.is_empty(), "Reopening cancels the old causal bubble")
	DirAccess.remove_absolute(state._path)
	DirAccess.remove_absolute(state._path + ".tmp")
	view.queue_free()
	await process_frame


func _verify_fold_layout() -> void:
	var view := SubViewport.new()
	root.add_child(view)
	var board := SignalBoard.instantiate() as Control
	view.add_child(board)
	var state := SignalAttempt.new("", SignalAttempt.levels()[0])
	board.begin(state)
	board.set_active(true)
	board.set_reduced_motion(true)
	var initial := state.state.duplicate(true)
	for extent: Vector2i in [Vector2i(460, 672), Vector2i(717, 781), Vector2i(327, 327), Vector2i(940, 665)]:
		dimensions = extent
		view.size = extent
		var safe := Rect2(0, 64, extent.x, extent.y - 80)
		board.set_native_capsule(Rect2(extent.x - 93, 24, 86, 32))
		board.fit(safe)
		check(board._pointer == -2 and not board._drop_update_pending, "A resize cancels an unfinished drag")
		var layer: Transform2D = board._layer.get_global_transform()
		var sheet: Rect2 = layer * board.paper
		check((layer * board._board_bounds).is_equal_approx(Rect2(Vector2.ZERO, extent)),
			"Desk fills the window behind the centered paper")
		check(board._title.end.y < board.paper.position.y and board.paper.end.y < board.tray.position.y
				and board.tray.end.y < board.footer.position.y and safe.encloses(layer * board.footer)
				and is_equal_approx(sheet.get_center().x, safe.get_center().x) and board._letter_rect().has_area(),
			"Refitting keeps title, playable paper, tray, letter and footer separated")
		if extent.x == 327:
			continue # The host blocks play while folded.
		check(sheet.size.y >= 180 and board._targets.Read.get_global_rect().size.y >= 44,
			"Paper remains usable above full-size controls")
		var slot: Rect2 = board.tray_slots.E
		check(board._paper_window.get_rect().encloses(board.paper_rect("C")), "S01 observation keeps C visible without answer framing")
		for id in state.state.poses:
			check(board._paper_window.get_rect().encloses(board.paper_rect(id)), "Initial card %s is visible at %s" % [id, extent])
		check(board._logical(layer * slot.get_center()).is_equal_approx(slot.get_center()), "Tray touch follows the column")
		if extent.x == 460:
			board._press_pointer(slot.get_center(), 0)
			board._move_pointer(slot.get_center() - Vector2(0, 15))
			board.fit(safe)
			check(board._gesture == &"drag", "An unchanged fit keeps the active drag")
		if extent.x == 717:
			board._press_pointer(slot.get_center(), 0)
			var second := InputEventScreenTouch.new()
			second.pressed = true
			second.index = 1
			board._input(second)
			check(board._extra_touches.size() == 2, "Both touches blocked until released")
			board.set_active(false)
			second.pressed = false
			board._input(second)
			board.set_active(true)
			_touch_event(view, layer * slot.get_center(), true)
			check(board._pointer == 0, "One finger can grab a card after folding with two fingers down")
			board._cancel_gesture()
			_touch_event(view, layer * slot.get_center(), false)
	check(state.state == initial, "Reflow does not edit cards or persist the teaching camera")
	view.queue_free()
	await process_frame


func _verify_tablet_paper() -> void:
	var view := SubViewport.new()
	root.add_child(view)
	var board := SignalBoard.instantiate() as Control
	view.add_child(board)
	var session: SignalAttempt = SignalAttempt.open("", 2)
	var initial := session.state.duplicate(true)
	board.begin(session)
	board.set_active(true)
	board.set_reduced_motion(true)
	for extent: Vector2i in [Vector2i(744, 1133), Vector2i(390, 844), Vector2i(320, 568), Vector2i(744, 1133)]:
		dimensions = extent
		view.size = extent
		var tablet := extent.x == 744
		var safe := Rect2(0, 100, 744, 1009) if tablet else Rect2(0, 64, extent.x, extent.y - 80)
		var capsule := Rect2(extent.x - 112, 49 if tablet else 24, 86, 32)
		board.set_native_capsule(capsule)
		board.fit(safe)
		var layer: Transform2D = board._layer.get_global_transform()
		var pane: Rect2 = board._paper_window.get_rect()
		for id in ["A", "C", "D"]:
			check(pane.encloses(board.paper_rect(id)), "S02 opens with the full %s card on paper" % id)
		check(session.state == initial and board._camera == Vector2.ZERO, "Reflow preserves the saved camera and card state")
		if not tablet:
			check(board._title.position.y == (47 if extent.x == 320 else 64), "Phones retain the original title margin")
			continue
		_check_tray_caption(board)
		check((layer * pane).size.y >= 379 and board._cell() == 16.0
			and board.tray.size == Vector2(280, 106) and board._tray_content.size.y == 59
			and board.footer.size == Vector2(280, 54)
			and is_equal_approx(board._board_bounds.end.y - board.footer.end.y, 36.0)
			and is_equal_approx(board.footer.position.y - board.tray.end.y, 6.0),
			"Tablet gains playable paper without shrinking the cards or moving the controls")
		for message in ["还差 4 张", "还有 2 组没接通"]:
			var notice: Rect2 = board._diagnostic_rect(message)
			check(pane.encloses(notice) and not board._has_card_at(notice),
				"S02 feedback uses free space beside the first card: " + message)
		check(safe.encloses(layer * board._title) and not capsule.intersects(layer * board._title)
			and board._title.position.y >= board._menu.get_rect().end.y
			and board._title.position.y >= board._locate.get_rect().end.y
			and not board._locate.get_rect().intersects(board._menu.get_rect()),
			"Navigation and the diagnostic action stay above the raised banner")
		var close: Rect2 = board._targets.CloseHint.get_rect()
		check(board._help.encloses(close) and board._title.has_point(close.get_center())
			and close.end.y <= board.paper.position.y, "The help dismissal follows the title and clears the play area")
		check(board._letter_rect().end.y < board._letter_action_rect().position.y
			and safe.encloses(layer * board._letter_action_rect()), "The expanded letter keeps Continue in reach")
	view.queue_free()
	await process_frame


func _verify() -> void:
	var view := SubViewport.new()
	view.size = dimensions
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(view)
	var boot := Boot.instantiate()
	if not boot.has_method("phase_name"):
		check(false, "Boot script loads")
		boot.free()
		view.queue_free()
		await process_frame
		return
	_test_boot = boot
	var fixture := "/tmp/signal-board-%d-%d" % [OS.get_process_id(), dimensions.x]
	DirAccess.make_dir_recursive_absolute(fixture)
	var save := fixture.path_join("signal.cfg")
	boot.journey_save_path = ""
	boot.packing_save_path = ""
	boot.chart_save_dir = ""
	boot.bridge_save_path = ""
	boot.convoy_save_path = ""
	boot.signal_save_path = save
	boot.preferences_path = save + ".preferences"
	view.add_child(boot)
	var started := Time.get_ticks_msec()
	var deadline := started + 12000
	while boot.phase_name() != "home" and Time.get_ticks_msec() < deadline:
		if boot.phase_name() == "failed" and boot._in_flight.is_empty():
			break
		_focus_synthetic_input()
		await process_frame
		# Match chart_board_test: fixed frames can outrun threaded resource loads.
		if not boot._in_flight.is_empty():
			var ahead := roundi(boot._elapsed * 1000.0) - (Time.get_ticks_msec() - started)
			if ahead > 0:
				OS.delay_msec(ahead)
	if boot.phase_name() != "home":
		check(false, "Cold boot reaches Home (phase=%s, pending=%s)" % [boot.phase_name(), boot._in_flight.keys()])
		_test_boot = null
		view.queue_free()
		await process_frame
		return
	boot.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	await process_frame
	var home := boot.get_node("Stage/Home") as Control
	_click(view, home.get_global_transform() * Vector2(201, 348))
	await LobbyTest.wait_for_route(boot)
	var route := boot.get("_station_route") as Control
	check(route != null and route.visible, "Home plaque displays Signal route")
	if route != null:
		_click(view, route.level_center(1))
		var board := boot.get_node_or_null("SignalBoard") as Control
		check(board != null and board.visible, "S01 route opens an actual board")
		if board != null:
			await _verify_tray_paging(view, board)
			await _verify_board(view, boot, route, board, save + ".s01.cfg")
	_test_boot = null
	boot.free()
	await _verify_sound(view)
	await _verify_s06_auto_read(view)
	await _verify_s01_auto_read_resilience(view)
	view.queue_free()
	await create_timer(0.15).timeout
	DirAccess.remove_absolute(save)
	DirAccess.remove_absolute(save + ".preferences")


func _verify_sound(view: SubViewport) -> void:
	var board := SignalBoard.instantiate() as Control
	view.add_child(board)
	board.set_anchors_preset(Control.PRESET_TOP_LEFT)
	board.size = view.size
	var clicks: Array[bool] = []
	var cues: Array[StringName] = []
	board.ui_click_requested.connect(func(): clicks.append(true))
	board.read_audio_cue.connect(func(cue: StringName): cues.append(cue))
	board.begin(SignalAttempt.open("/tmp/signal-sound-%d" % OS.get_process_id(), 1))
	board.fit(Rect2(Vector2.ZERO, view.size))
	board.set_active(true)
	board.set_reduced_motion(true)
	check(clicks.is_empty(), "Signal initialization and restored tutorial are silent")
	_button(view, board, "Undo")
	check(clicks.is_empty(), "Disabled empty undo is silent")
	board._dismiss_hint()
	check(clicks.is_empty() and not board._targets.CloseHint.visible, "No legacy tutorial dismissal or close button remains")
	clicks.clear()
	var hint: Button = board._targets.Hint
	HomeInput.mouse(view, hint.get_global_rect().get_center(), true)
	var away := InputEventMouseMotion.new()
	away.position = Vector2(1, 1)
	away.button_mask = MOUSE_BUTTON_MASK_LEFT
	view.push_input(away, true)
	HomeInput.mouse(view, Vector2(1, 1), false)
	check(clicks.is_empty() and board._hint_step.is_empty() and not board._gesture_paint.visible, "Canceled button release is silent")
	_button(view, board, "Hint")
	_button(view, board, "Hint")
	check(clicks.size() == 2, "New hint and valid replay each click once")
	check(board._gesture_paint.visible and board.attempt.gesture.total_used == 1, "Replay keeps the original charge")
	_touch(view, _screen(board, board.paper.position + Vector2(8, 8)))
	check(clicks.size() == 2 and not board._gesture_paint.visible, "Touching empty paper silently stops replay")
	clicks.clear()
	var selected_before: String = board.selected
	var slot: Rect2 = board.tray_slots.A
	var edge := Vector2(slot.end.x, slot.get_center().y)
	_touch_event(view, _screen(board, edge - Vector2(1, 0)), true)
	_touch_event(view, _screen(board, edge + Vector2(1, 0)), false)
	check(clicks.is_empty() and board.selected == selected_before,
		"Releasing just outside the pressed card edge neither selects nor clicks")
	var card := _screen(board, board.tray_slots.A.get_center())
	_touch(view, card)
	_touch(view, card)
	check(clicks.size() == 1, "Selecting a new paper card clicks; repeating the selection is silent")
	clicks.clear()
	check(board.turn_hit == Rect2() and board.turn_tab == Rect2(), "S01 sound probe has no rotation hot zone")
	board._rotate()
	board._refresh()
	_button(view, board, "Undo")
	check(clicks.size() == 2, "Successful underlying turn and undo each click once")
	clicks.clear()
	_button(view, board, "Read")
	check(clicks.size() == 1 and cues.is_empty(), "Failed manual reading uses one generic click")
	board.set_sound_enabled(false)
	clicks.clear()
	_button(view, board, "Hint")
	_button(view, board, "CloseHint")
	check(clicks.is_empty() and not board._gesture_paint.visible, "Muted controls remain functional and silent")
	board.set_sound_enabled(true)
	board.set_active(false)
	_button(view, board, "Hint")
	check(clicks.is_empty(), "Inactive board controls stay silent")
	board.set_active(true)
	var solved = SignalAttempt.open("", 1)
	for action in solved.level.hintActions:
		check(solved.act(solved._native_action(action)), "Sound fixture follows the authored solution")
	board.begin(solved)
	board.set_reduced_motion(false)
	_button(view, board, "Read")
	check(clicks.is_empty() and board._reading == &"success", "Successful manual reading keeps its dedicated ceremony without generic overlap")
	board._cue_read(&"seam_chime")
	check(cues.size() == 1 and board._read_players[&"seam_chime"].playing, "Dedicated reading cue plays on activation")
	board.set_sound_enabled(false)
	board._cue_read(&"paper_foley")
	check(cues.size() == 1 and not board._read_players.values().any(func(player: AudioStreamPlayer): return player.playing),
		"Muting stops dedicated tails and suppresses later cues")
	board.set_sound_enabled(true)
	_button(view, board, "SkipRead")
	check(clicks.size() == 1 and board._reading == &"letter", "Skip uses one click and retains the letter")
	var action: Button = board._letter
	var sheet: Rect2 = board._letter_rect()
	var box := action.get_rect()
	check(is_equal_approx(box.get_center().x, sheet.get_center().x)
		and box.position.y - sheet.end.y >= 15 and box.size.y >= 44
		and box.end.y <= board._layer.size.y, "Letter action clears the sheet and the bottom safe inset")
	check(sheet.encloses(board._imprint_frame(sheet)) and not board._tray_window.visible
		and action.accessibility_name == "继续第2关", "Real imprint stays on the sheet and the separate exit names S02")
	check(board.return_glint_active() and not board.wechat_has_motion(),
		"The settled letter runs a rim light without requesting full-rate board motion")
	board.hide()
	check(not board._return_glint.is_processing(), "Hiding the board stops its isolated rim")
	board.show()
	check(board.return_glint_active() and board._return_glint.is_processing(), "Showing the letter re-arms its rim")
	board.set_active(false)
	check(not board.return_glint_active() and not board._return_glint.is_processing(), "Suspended letter sleeps")
	board.set_active(true)
	board.set_reduced_motion(true)
	check(not board.return_glint_active() and not board._return_glint.is_processing() and action.visible,
		"Reduced motion retains the actionable static rim")
	board.set_reduced_motion(false)
	var receipts: Array[Dictionary] = []
	board.continue_requested.connect(func(receipt: Dictionary): receipts.append(receipt))
	_click(view, _screen(board, sheet.get_center()))
	check(receipts.is_empty(), "Tapping the letter content cannot consume the result")
	var center := action.get_global_rect().get_center()
	HomeInput.mouse(view, center, true)
	check(action.is_pressed() and not board.return_glint_active() and not board._return_glint.is_processing(),
		"Pressing the external button stops the rim light immediately")
	HomeInput.mouse(view, center, false)
	board.request_continue()
	check(clicks.size() == 2 and receipts.size() == 1 and not board.return_glint_active(),
		"The external button dispatches the signed S01 receipt once and stops animating")
	clicks.clear()
	board.begin(SignalAttempt.open("", 1))
	board.request_back()
	check(clicks.size() == 1, "User system return clicks once")
	DirAccess.remove_absolute("/tmp/signal-sound-%d.s01.cfg" % OS.get_process_id())
	DirAccess.remove_absolute("/tmp/signal-sound-%d.s01.cfg.tmp" % OS.get_process_id())
	board.free()
	await process_frame


func _verify_location(view: SubViewport, board: Control, label: String) -> void:
	var poses: Dictionary = board.attempt.state.poses.duplicate(true)
	_button(view, board, "Read")
	check(board._locate.visible and board._locate.accessibility_name == label, "Diagnosis identifies " + label)
	var notice: Rect2 = board._diagnostic_rect(board._diagnostic.message)
	check(board.paper.encloses(notice) and not board._has_card_at(notice), "Diagnosis leaves the cards visible: " + label)
	var target: Dictionary = poses[board._report.groups.back().front()] if label == "看分组" else board._diagnostic.contacts[0].a
	_button(view, board, "Locate")
	var focus: Vector2 = board._origin() + board._pose_point(target) * board._cell()
	check(board.paper.has_point(focus) and board.attempt.state.poses == poses, "Locate reveals the diagnosed area without moving cards")


func _verify_s06_auto_read(view: SubViewport) -> void:
	var board := SignalBoard.instantiate() as Control
	view.add_child(board)
	board.set_anchors_preset(Control.PRESET_TOP_LEFT)
	board.size = view.size
	var clicks: Array[bool] = []
	board.ui_click_requested.connect(func(): clicks.append(true))
	var playing: Array[WeakRef] = []
	for finish_by_turning in [false, true]:
		var a = SignalAttempt.open("", 6)
		var actions: Array = a.level.hintActions
		# The last two authored actions turn G and place it against F.
		for step in actions.slice(0, actions.size() - 2):
			check(a.act(a._native_action(step)), "S06 opening follows the verified solution")
		var turn: Dictionary = a._native_action(actions[-2])
		var landing: Dictionary = a._native_action(actions[-1])
		check(a.act(landing if finish_by_turning else turn), "S06 last card starts one action from success")
		a.act({"type": "pan", "dx": landing.x, "dy": 0})
		board.set_reduced_motion(finish_by_turning)
		board.begin(a)
		board.fit(Rect2(Vector2.ZERO, view.size))
		board.set_active(true)
		await process_frame
		if finish_by_turning:
			check(not a.inspect().ok, "Seven with mismatched G cannot read automatically")
			check(board._tray_label_text() == "7 张已齐 · 看看接缝" and board._tray_caption() == "点译读，看看接缝", "Bad seams call for inspection instead of an eighth card")
			_verify_location(view, board, "看接缝")
			_touch(view, _screen(board, board.paper_rect("G").get_center()))
			_touch(view, _screen(board, board.turn_tab.get_center()))
		else:
			var start := _screen(board, board.tray_slots.G.get_center())
			var target: Vector2 = board._origin() + (Vector2(landing.x, landing.y) + Vector2(1.5, 1)) * board._cell()
			_gesture(view, start, _screen(board, target), true)
		check(a.inspect().ok and not a.letter_pending, "S06 final touch makes the pictured seven-card solution")
		var clicks_after_edit := clicks.size()
		var blank := _screen(board, board.paper.end - Vector2(18, 36))
		_touch_event(view, blank, true)
		await create_timer(0.6).timeout
		check(not a.letter_pending, "The letter waits while a finger is on the sheet")
		_touch_event(view, blank, false)
		check(board.wechat_has_motion(), "The WeChat frame gate stays awake for the read countdown")
		await _await_letter_commit(board)
		check(a.letter_pending and a.cleared and not a.completion_id.is_empty(),
			"S06 auto-reads after a harmless tap, without pressing Read")
		check(clicks.size() == clicks_after_edit, "Automatic reading and harmless blank taps do not add generic clicks")
		if a.letter_pending:
			if board._reading == &"success":
				await board.get_node("FeedbackMotion").animation_finished
			check(board._reading == &"letter", "S06 opens the letter without pressing Read or Skip")
			if not finish_by_turning:
				# The reduced-motion case stops the first ceremony's players.
				playing = AudioTest.playbacks(board)
				await _shot(view, "s06-auto-letter")
	check(await AudioTest.free_and_wait(board, playing), "Mixer releases the S06 reading cues")


func _verify_s01_auto_read_resilience(view: SubViewport) -> void:
	var board := SignalBoard.instantiate() as Control
	view.add_child(board)
	board.set_anchors_preset(Control.PRESET_TOP_LEFT)
	board.size = view.size
	board.set_reduced_motion(true)
	for mode in ["pan", "bounced_eighth"]:
		var a = SignalAttempt.open("", 1)
		var actions: Array = a.level.hintActions
		for step in actions.slice(0, actions.size() - 1):
			check(a.act(a._native_action(step)), "S01 setup follows authored steps")
		board.begin(a)
		board.fit(Rect2(Vector2.ZERO, view.size))
		board.set_active(true)
		await process_frame
		_place(view, board, actions[-1], false)
		check(a.inspect().ok and not a.letter_pending, "S01 7th card completes the connected chain")
		await create_timer(0.12).timeout
		if mode == "pan":
			var start := _screen(board, board.paper.end - Vector2(18, 36))
			_gesture(view, start, start - Vector2(0, 48))
		else:
			var card_a := _screen(board, board.tray_slots.A.get_center())
			var occupied := _screen(board, board.paper_rect("C").get_center())
			_gesture(view, card_a, occupied)
		check(a.inspect().ok and not a.letter_pending, "S01 %s leaves the 7/7 board valid" % mode)
		check(float(board.get("_auto_read_elapsed")) >= 0.0,
			"S01 %s pauses rather than permanently cancelling auto-read" % mode)
		await _await_letter_commit(board)
		check(a.letter_pending and a.cleared and board._reading == &"letter",
			"S01 auto-reads after %s settles" % mode)
		check(board._header_subtitle() == "七张已连成，译读完成", "An open letter no longer asks to be opened")
	# Explicit Hint cancellation keeps auto-read off, stays 0 Hz idle, and lights the Read ready rim.
	var cancelled = SignalAttempt.open("/tmp/signal-ready-%d-%d" % [OS.get_process_id(), view.size.x], 1)
	for step in cancelled.level.hintActions.slice(0, cancelled.level.hintActions.size() - 1):
		cancelled.act(cancelled._native_action(step))
	board.begin(cancelled)
	board.fit(Rect2(Vector2.ZERO, view.size))
	board.set_active(true)
	await process_frame
	_place(view, board, cancelled.level.hintActions[-1], false)
	check(cancelled.inspect().ok, "S01 valid 7/7 ready before Hint cancel")
	check(board._tray_caption() == "剩下两张不用接" and board._header_subtitle() == "七张已连成，正在译读",
		"The solved tray stops inviting an eighth card immediately")
	var ledger: Dictionary = cancelled.gesture.duplicate(true)
	_button(view, board, "Hint")
	check(board._hint_note_visible() and board._gesture_copy == "七张已连成，点译读开信"
		and board._targets.Hint.accessibility_description == board._gesture_copy
		and not board._gesture_paint.visible and board._gesture_suspects.is_empty(),
		"Hint on a solved board offers opening the letter without suggesting more moves")
	check(cancelled.gesture == ledger and not cancelled.assisted and cancelled.gesture_preflight_count == 0
		and not FileAccess.file_exists(cancelled._path), "Solved Hint bypasses authorization and save writes")
	_button(view, board, "CloseHint")
	await create_timer(0.55).timeout
	check(not cancelled.cleared and float(board.get("_auto_read_elapsed")) < 0.0,
		"Explicit Hint cancellation still prevents auto-read")
	check(not board.wechat_has_motion(), "Cancelled 7/7 ready rim stays 0 Hz idle")
	var footer_key: Array = board.get("_footer_cache_key")
	check(footer_key.size() > 10 and footer_key[10] == true,
		"Cancelled 7/7 board bakes the steady ready glow on Read")
	check(board._tray_label_text() == "已接满 7 张" and board._header_subtitle() == "七张已连成，点译读开信"
		and is_equal_approx(board._tray_card_tint().a, 0.45),
		"Solved 7/7 board shows clear closure copy and dims spare tray cards")
	# Disconnected 7/7 warns to inspect seams and softens spare cards; 8/7 warns to return excess.
	cancelled.act({"type": "place", "id": "A", "x": 5, "y": 1})
	board._update_after_move("A")
	check(board._tray_label_text() == "多放 1 张 · 拖回" and board._tray_caption() == "把多放的卡拖回这里"
		and is_equal_approx(board._tray_card_tint().a, 0.70),
		"Eight cards on paper prompt returning the excess card")
	cancelled.undo()
	cancelled.act({"type": "place", "id": "G", "x": 5, "y": 1})
	board._update_after_move("G")
	board._refresh()
	check(board._tray_label_text() == "7 张已齐 · 还没连成一组" and board._tray_caption() == "把七张连成一组"
		and is_equal_approx(board._tray_card_tint().a, 0.70),
		"Disconnected seven cards ask for one group without blaming the seams")
	var text_width: float = board._art.ink_width(board._tray_label_text(), 10 if board._compact else 14,
		board._art.text_raster(board._base), true)
	check(text_width <= board._tray_label.size.x - 24 and board._tray_label.size.x < board.tray.size.x,
		"Group feedback fits between both studs without reducing the standard type size")
	_verify_location(view, board, "看分组")
	_button(view, board, "Undo")
	_button(view, board, "Hint")
	_button(view, board, "Read")
	check(cancelled.cleared and cancelled.letter_pending and cancelled.first_clear_assistance == "independent"
		and board._header_subtitle() == "七张已连成，译读完成",
		"Undo restores the solved state and Read opens the letter directly from the free reminder")
	# S02 invites selection, relays to the real knob and retires on the first rotation.
	var s02 = SignalAttempt.open("", 2)
	board.begin(s02)
	board.fit(Rect2(Vector2.ZERO, view.size))
	board.set_active(true)
	board._process(0.62)
	check(board._onboarding.stage == 1 and board.selected.is_empty() and not board._gesture_paint.visible
		and not s02.assisted and s02.gesture.total_used == 0,
		"S02 invites selection without preselecting F or using a lantern ghost")
	check(board._tray_label_text() == "待选 · 再接 4 张", "S02 tray plaque counts needed cards")
	_touch(view, _screen(board, board.tray_slots.F.get_center()))
	check(board._onboarding.copy == "点旋钮顺转 90°，换边比比图案" and board.selected == "F",
		"S02 coaching relays to the player's actual knob")
	_touch(view, _screen(board, board.turn_tab.get_center()))
	check(s02.state.turns.F == 1 and board._onboarding.done and s02.tutorial_step == 0
		and not board._gesture_paint.visible and not s02.assisted,
		"S02 first rotation retires proactive coaching without legacy writes or assistance")
	# Budget timeout feedback stays calm and highlights no cards.
	board._handle_gesture({"state": "blocked", "reason": "budget"})
	check(board._gesture_copy == "稍后再点提示看这步" and board._gesture_suspects.is_empty()
		and board._gesture_conflicts.is_empty(), "Budget timeout never shows false off-route suspects")
	board.free()
	await process_frame


func _tray_span(board: Control) -> Rect2:
	var span := Rect2()
	for box: Rect2 in board.tray_slots.values():
		span = span.merge(box) if span.has_area() else box
	for peek in board.tray_peeks.values():
		span = span.merge(peek.clip)
	return span


func _verify_tray_paging(view: SubViewport, board: Control) -> void:
	var original = board.attempt
	var reduced: bool = board._reduced
	await _verify_tray_follow(view, board)
	for number in [2, 6]:
		board.begin(SignalAttempt.open("", number))
		board.set_reduced_motion(true)
		_button(view, board, "Hint")
		var ids: Array = board._ordered_candidates()
		var first := _tray_span(board)
		var start := _screen(board, board.tray.get_center())
		var end := start - Vector2(75, 0)
		if number == 2:
			await _shot(view, "s02-tray-first")
		var reachable := {}
		check(board.page_count > 1, "Overflowing candidates can be paged")
		for index in board.page_count:
			check(board.page == index, "One swipe advances one stop")
			_check_tray_caption(board)
			var span := _tray_span(board)
			check(is_equal_approx(first.position.x, span.position.x) and is_equal_approx(first.end.x, span.end.x),
				"Paging keeps both visible edges at their opening positions")
			for id in board.tray_slots:
				reachable[id] = true
			if index + 1 < board.page_count:
				_gesture(view, start, end)
		check(reachable.size() == ids.size(), "Every candidate can be reached as a complete card")
		var last: Rect2 = board.tray_slots[ids.back()]
		check(is_equal_approx(last.end.x, first.end.x), "The last card aligns with the opening right margin")
		if number == 2:
			await _shot(view, "s02-tray-last")
		_touch(view, _screen(board, last.get_center()))
		check(board.selected == ids.back(), "The last full card remains selectable")
		board.set_reduced_motion(false)
		_touch_event(view, start, true)
		var swipe := InputEventScreenDrag.new()
		swipe.position = end
		swipe.relative = end - start
		view.push_input(swipe, true)
		check(board.tray_slots[ids.back()] == last, "Holding a swipe past the end cannot expose blank paper")
		_touch_event(view, end, false)
		for back in range(1, board.page_count):
			_gesture(view, end, start)
			var snap: Tween = board._page_tween
			var deadline := Time.get_ticks_msec() + 1500
			while snap != null and snap.is_running() and Time.get_ticks_msec() < deadline:
				_focus_synthetic_input()
				await process_frame
		check(board.page == 0 and board.tray_slots.has(ids.front()), "Swiping back restores the first full card")
	board.begin(original)
	board.set_reduced_motion(reduced)


func _verify_tray_follow(view: SubViewport, board: Control) -> void:
	board.begin(SignalAttempt.open("", 8))
	board.set_reduced_motion(true)
	var first_x: float = board.tray_slots.E.position.x
	var start: Vector2 = board.tray_slots.E.get_center()
	var previous := 0.0
	_touch_event(view, _screen(board, start), true)
	for distance: float in [12, 40, 80, 120, 36]:
		var drag := InputEventScreenDrag.new()
		drag.position = _screen(board, start - Vector2(distance, 0))
		drag.relative = drag.position - _screen(board, start - Vector2(previous, 0))
		view.push_input(drag, true)
		await process_frame
		await process_frame
		var expected := minf(distance, board._page_offsets[1])
		check(board.tray_slots.has("E") and is_equal_approx(first_x - board.tray_slots.E.position.x, expected),
			"Held S08 card follows %.0f px, clipped to the adjacent stop, including reversal" % distance)
		previous = distance
	var cancel := InputEventScreenTouch.new()
	cancel.position = _screen(board, start - Vector2(previous, 0))
	cancel.canceled = true
	view.push_input(cancel, true)
	await process_frame
	check(board.page == 0 and is_equal_approx(board.tray_slots.E.position.x, first_x),
		"Cancel restores the opening card positions without another touch")
	check(board._tray_static_view.visible and not board._tray_page_faces.visible and not board.is_processing(),
		"Cancel returns the tray to its static image and stops board processing")


func _check_tray_caption(board: Control) -> void:
	var caption: String = board._tray_caption()
	var base := "向上拖卡，对齐两格图案" if board.attempt.level.id == "signal:01" else "轻点选卡转向，向上拖卡"
	check(caption == base + ("，横滑翻页" if board.page_count > 1 else ""),
		"Before seven cards the caption matches the signed level-specific drag and paging copy")
	var font: Font = board._art.FONT
	var pixels := 18 if board._compact else 22
	var ink: Rect2 = board._art.CanvasText.ink_bounds(font, caption, pixels)
	var advance: float = font.get_string_size(caption, HORIZONTAL_ALIGNMENT_LEFT, -1, pixels).x
	ink.position += Vector2(-advance * 0.5, (font.get_ascent(pixels) - font.get_descent(pixels)) * 0.5)
	ink = Rect2(ink.position / 2.0, ink.size / 2.0)
	ink.position += Vector2(board.tray.get_center().x, board.tray.end.y - (12 if board._compact else 14))
	var content_paper: Rect2 = board.tray.grow(-3.9)
	check(content_paper.encloses(ink.grow_individual(19, 0, 19, 0)), "Caption and both drawn rules fit the light paper")
	for slot: Rect2 in board.tray_slots.values():
		check(slot.end.y + 4 <= ink.position.y, "Caption clears the complete card and upright letter")
	if board.page_count == 1:
		check(board._page_dots == Rect2() and board.tray_peeks.is_empty(), "One visible group has no page dots or peeking cards")
		check(is_equal_approx(_tray_span(board).get_center().x, board.tray.get_center().x), "Single-page group is centered")
	else:
		var dots: Rect2 = board._page_dots
		check(content_paper.encloses(dots.grow(3)), "Every page dot has paper clearance on every side")
		check(not dots.grow(3).intersects(board._tray_label), "Page dots clear the centered plaque")
		for slot: Rect2 in board.tray_slots.values():
			check(not dots.grow(4).intersects(slot), "Page dots clear visible cards")
		for x in [board.tray.position.x + 9, board.tray.end.x - 9]:
			for y in [board.tray.position.y + 9, board.tray.end.y - 9]:
				check(not dots.grow(4).intersects(Rect2(x - 1.65, y - 1.65, 3.3, 3.3)), "Page dots clear decorative rivets")


func _verify_board(view: SubViewport, boot: Control, route: Control, board: Control, save: String) -> void:
	if board._onboarding.eligible:
		check(board._paper_window.get_rect().encloses(board.paper_rect("C")) and not board._gesture_paint.visible,
			"S01 observation keeps C visible and never shows an E paper ghost")
	await _shot(view, "entry")
	check(board.tray_slots.keys() == (["A", "D", "E", "F"] if dimensions.x == 320 else ["A", "D", "E", "F", "G"]),
		"First page shows the authored tray capacity")
	check(board.attempt.state.poses.size() == 4, "Four starter cards")
	var small := dimensions.x == 320
	var read_sfx := board.get_node_or_null("ReadSFX")
	check(read_sfx != null and read_sfx.get_child_count() == 4
		and read_sfx.get_children().all(func(player: AudioStreamPlayer):
			return player.bus == &"SFX" and player.stream != null and player.stream.get_length() > 0.0),
		"The four translated-letter cues have playable assets on the SFX bus")
	var letter_bounds: Rect2 = board._letter_rect()
	var title_bounds: Rect2 = board.get("_title")
	check(letter_bounds.position.y >= title_bounds.end.y + 4,
		"The entire letter clears the 7/7 task banner")
	check(dimensions.x == 430 or (board.paper == (Rect2(20, 99, 280, 261) if small else Rect2(12, 141, 366, 446))
		and board.tray == (Rect2(20, 366, 280, 106) if small else Rect2(12, 593, 366, 138))
		and board.footer == (Rect2(20, 478, 280, 54) if small else Rect2(12, 739, 366, 64))),
		"The approved tray caption has its own paper space without reducing the card or tool sizes")
	var close_button: Button = board.get("_targets").CloseHint
	_focus_synthetic_input()
	check(board._onboarding.eligible and not close_button.visible and not board.attempt.assisted,
		"First-time coaching is visual, uncharged and has no text drawer")
	board._dismiss_hint()
	check(board._onboarding.eligible and not close_button.visible and board.attempt.state.poses.size() == 4
		and board.attempt.tutorial_step == 0, "No legacy tutorial dismissal mutates the new session")
	_check_tray_caption(board)
	await _shot(view, "normal")
	await _check_ambient(view, board)
	for id in ["A", "D", "E"]:
		if not board.tray_slots.has(id):
			check(false, "Missing tray slot " + id)
			continue
		_touch(view, _screen(board, board.tray_slots[id].get_center()))
		await create_timer(0.15).timeout
		check(board.selected == id and board.turn_hit == Rect2() and board.turn_tab == Rect2(),
			"S01 hides %s's tray knob and hit target while retaining selection" % id)
		_check_tray_caption(board)
		await _shot(view, "selected-" + id)
		board._rotate()
		check(board.attempt.state.turns[id] == 1, "S01 underlying rotation remains legal for %s" % id)
		await create_timer(0.2).timeout
		_button(view, board, "Undo")
		check(board.attempt.state.turns[id] == 0, "Undo restores orientation")
		_check_high_drag(view, board, id)
	await _check_tray_turns(view, board)
	_button(view, board, "Read")
	check(board.get("_reading") == &"failure" and board.get("_diagnostic").kind == "count",
		"4/7 translate remains actionable")
	await create_timer(0.21).timeout
	await _shot(view, "translate-fail")
	var witness: Array = board.attempt.level.hintActions
	_place(view, board, witness[0], true)
	check(board.get("_reading") == &"" and board.attempt.state.poses.has("E")
		and board.attempt.state.turns.E == 0, "High drag supersedes the turn tap and interrupts a flip")
	check(board.selected == "E" and board.turn_hit == Rect2() and board.turn_tab == Rect2(),
		"S01 paper selection also has no rotation knob or hit target")
	if not destination.is_empty():
		await create_timer(0.15).timeout
		await _shot(view, "paper-selected-E")
	var live: Dictionary = board.attempt.state.duplicate(true)
	boot.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	check(not (board.get_node("AmbientMotion") as AnimationPlayer).is_playing(), "Pause settles board")
	_focus_synthetic_input()
	boot.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
	check((board.get_node("AmbientMotion") as AnimationPlayer).is_playing(), "Resume rearms ambient lamp")
	var disk = board.attempt.get_script().new(save, board.attempt.level)
	check(board.attempt.state == live and not board.attempt.history.is_empty(),
		"Background resume keeps the dropped card and local undo stack")
	check(not FileAccess.file_exists(save) and disk.state == disk._initial() and disk.history.is_empty(),
		"Tray gestures, failed reading, dropping and backgrounding leave no disk progress")
	_place(view, board, witness[1], false)
	var used_before: int = board.attempt.gesture.total_used
	_button(view, board, "Hint")
	check(board.get("_hint_step").is_empty()
		and not board._gesture_paint.visible and board._gesture_copy == "只剩最后一步，自己试试"
		and board._gesture_suspects.is_empty() and board._gesture_conflicts.is_empty()
		and board.attempt.gesture.total_used == used_before and not board._targets.has("NextHint"),
		"Protected final step shows only a free finish note without legacy text tiers")
	if not destination.is_empty():
		await create_timer(0.18).timeout
		await _shot(view, "hint-finish")
	board._dismiss_hint()
	var misplaced: Dictionary = witness[2].duplicate()
	misplaced.x = 5
	misplaced.y = 1
	_place(view, board, misplaced, false)
	check(board.attempt.inspect().count == 7 and not board.attempt.inspect().ok, "Seven cards can be disconnected")
	var reminder_deadline := Time.get_ticks_msec() + 5000
	while board._onboarding.cause.get("kind", "") != "groups" and Time.get_ticks_msec() < reminder_deadline:
		_focus_synthetic_input()
		await process_frame
	check(not board.attempt.cleared and board.get("_reading") == &""
		and board._onboarding.cause.get("kind", "") == "groups", "Disconnected seven receives one delayed group bubble")
	await _shot(view, "group-reminder")
	await create_timer(2.3).timeout
	check(board._onboarding.cause.is_empty() and not board._has_board_motion(),
		"The group bubble expires without a legacy reminder clock")
	_button(view, board, "Undo")
	var cues: Array[StringName] = []
	board.read_audio_cue.connect(func(cue: StringName):
		cues.append(cue)
		if read_sfx != null:
			var player := read_sfx.get_node_or_null(NodePath(str(cue))) as AudioStreamPlayer
			check(player != null and player.playing, "%s cue starts its audio player" % cue))
	_place(view, board, witness[2], false)
	check(board.attempt.inspect().ok, "Touch placements form a real seven-card solution")
	if not board.attempt.inspect().ok:
		return
	await create_timer(0.18).timeout
	await _shot(view, "read-priming")
	check(not board.attempt.cleared, "The read waits for the last card and its rest window")
	_button(view, board, "Hint")
	await create_timer(0.60).timeout
	check(not board.attempt.cleared, "Opening a hint cancels auto-read immediately")
	_button(view, board, "CloseHint")
	boot.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	boot.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
	await create_timer(0.55).timeout
	check(not board.attempt.cleared, "Returning to a valid interrupted board does not auto-start reading")
	_button(view, board, "Undo")
	_place(view, board, witness[2], false)
	check(board.attempt.inspect().ok, "The fresh edit restores a connected layout")
	await _await_letter_commit(board)
	check(board.attempt.cleared and board.attempt.letter_pending, "A connected seven auto-commits before its animation")
	if not board.attempt.letter_pending:
		return
	var reading := board.get_node("FeedbackMotion") as AnimationPlayer
	check(reading.current_animation == &"read_success" and is_equal_approx(reading.current_animation_length, 2.60),
		"First clear runs the 78-frame timeline")
	var skip: Button = board.get("_targets").SkipRead
	check(skip.visible and skip.size.y >= 44.0 and skip.get_rect().end.y <= float(dimensions.y),
		"The skip target is fully inside the viewport")
	var playback_time: float = board.get("read_time")
	board.set("read_time", 2.35)
	check(skip.visible, "Skip is still available during its fade")
	board.set("read_time", 2.41)
	check(not skip.visible, "Skip no longer has a hit target when the return action begins to appear")
	if not skip.visible:
		_button(view, board, "SkipRead")
		check(board.get("_reading") == &"success", "The faded skip does not handle a tap")
	board.set("read_time", playback_time)
	var stored_camera: Dictionary = board.attempt.state.camera.duplicate()
	if not destination.is_empty() and reading.is_playing():
		reading.pause()
		for frame in [0, 13, 20, 27, 33, 35, 36, 39, 42, 47, 49, 52, 55, 61, 65, 69, 71, 72, 74, 77]:
			reading.seek(float(frame) / 30.0, true, true)
			await _shot(view, "read-f%02d" % frame)
		reading.play()
	await create_timer(2.65 if destination.is_empty() else 0.50).timeout
	check(board.get("_reading") == &"letter", "Native timeline transitions to the real letter")
	check(board.attempt.state.camera == stored_camera, "The paper framing never changes the stored camera")
	if destination.is_empty():
		check(cues == [&"seam_chime", &"gather_breath", &"seal_resonance", &"paper_foley"],
			"The first-clear timeline plays the four audio cues in order (received %s)" % [cues])
	await _shot(view, "read-f78")
	await _retry_failed_return(view, boot, route, board, save)
	check(not board.visible and route.visible and route.level_state(1) == &"complete"
		and route.level_state(2) == &"current", "First return unlocks S02 and shows the same map")
	var track := route.get_node("SignalReturnMotion") as AnimationPlayer
	check(track.is_playing(), "First return starts the dedicated route timeline")
	var receipt: Dictionary = board.attempt.close_letter()
	check(not board.attempt.consume_receipt(receipt.completionId), "Receipt cannot replay after return")
	var duplicate := receipt.duplicate()
	duplicate.firstClear = true
	check(not route.celebrate_signal_return(duplicate), "Route also rejects a duplicate first-clear celebration")
	await create_timer(0.4).timeout
	await _shot(view, "route-return")
	_click(view, route.level_center(1))
	check(board.visible and board.attempt.state.poses.size() == 4, "Replay opens a fresh S01 with previous clear retained")
	for action in witness:
		if action.type == "place":
			_place(view, board, action, false)
	await _await_letter_commit(board)
	check(reading.current_animation == &"read_replay" and is_equal_approx(reading.current_animation_length, 1.10),
		"Replay auto-reads on the shorter timeline")
	await _shot(view, "read-replay")
	await create_timer(0.13).timeout
	check(read_sfx != null and read_sfx.get_children().any(func(player: AudioStreamPlayer): return player.playing),
		"Replay is playing a cue before being skipped")
	_button(view, board, "SkipRead")
	check(board.get("_reading") == &"letter", "Skipping leaves the same letter available")
	check(read_sfx != null and not read_sfx.get_children().any(func(player: AudioStreamPlayer): return player.playing),
		"Skipping also stops all sound tails")
	_button(view, board, "Back")
	_click(view, route.level_center(1))
	board.set_reduced_motion(true)
	for action in witness:
		if action.type == "place":
			_place(view, board, action, false)
	await _await_letter_commit(board)
	check(board.get("_reading") == &"letter" and not board.get_node("FeedbackMotion").is_playing()
		and not board.get_node("AmbientMotion").is_playing(), "Reduced motion keeps the board playable and shows the letter directly")
	await _shot(view, "read-reduced")
	_button(view, board, "Back")
	check(route.level_state(2) == &"current" and board.attempt.completion_id == receipt.completionId and not track.is_playing(),
		"Replay does not change the first-clear receipt")


func _await_letter_commit(board: Control) -> void:
	var until := Time.get_ticks_msec() + 1400
	while not board.attempt.letter_pending and Time.get_ticks_msec() < until:
		_focus_synthetic_input()
		await process_frame


func _check_ambient(view: SubViewport, board: Control) -> void:
	var lamp := board.get_node("AmbientMotion") as AnimationPlayer
	check(lamp.is_playing() and is_equal_approx(lamp.current_animation_length, 7.0),
		"Idle lantern uses the seven-second loop")
	lamp.seek(1.75, true)
	check(is_equal_approx(sin(board.get("lamp_phase")), 1.0), "Warm-light peak follows the ambient track")
	await _shot(view, "lamp-bright")
	lamp.seek(5.25, true)
	check(is_equal_approx(sin(board.get("lamp_phase")), -1.0), "Warm-light trough follows the ambient track")
	await _shot(view, "lamp-dim")
	board.set_reduced_motion(true)
	check(not lamp.is_playing() and board.get("lamp_phase") == 0.0,
		"Reduced motion settles the lantern at its neutral appearance")
	await _shot(view, "lamp-reduced")
	board.set_reduced_motion(false)


func _check_high_drag(view: Viewport, board: Control, id: String) -> void:
	var slot: Rect2 = board.tray_slots[id]
	_touch(view, _screen(board, slot.get_center()))
	var upper: Vector2 = slot.position + Vector2(slot.size.x * 0.5, 9)
	var start := _screen(board, upper)
	check(board.turn_hit == Rect2(), "S01 upper face has no hidden rotation hot zone for %s" % id)
	var blank: Vector2 = board.paper.position + Vector2(32, 43)
	_gesture(view, start, _screen(board, blank), true)
	check(board.attempt.state.poses.has(id) and board.attempt.state.turns[id] == 0,
		"%s upper-face drag picks up the card without rotating it" % id)
	if board.attempt.state.poses.has(id):
		_gesture(view, _screen(board, board.paper_rect(id).get_center()), _screen(board, board.tray.get_center()))
		check(not board.attempt.state.poses.has(id), "%s returns to the actual tray" % id)
		_button(view, board, "Undo")
		_button(view, board, "Undo")


func _check_tray_turns(view: Viewport, board: Control) -> void:
	for id in ["A", "D", "E"]:
		if not board.tray_slots.has(id):
			check(false, "Multiple horizontal cards keep %s reachable" % id)
			return
		_touch(view, _screen(board, board.tray_slots[id].get_center()))
		board._rotate()
		check(board.attempt.state.turns[id] == 1, "S01 rotation commits before animation without a knob")
		var until := Time.get_ticks_msec() + 220
		while Time.get_ticks_msec() < until:
			var previous := -INF
			var bounds: Rect2 = board.get("_tray_content")
			for slot in board.tray_slots.values():
				check(slot.position.x >= previous + 7.99 and slot.position.x >= bounds.position.x - 0.01
					and slot.end.x <= bounds.end.x + 0.01, "Rotating projected cards keep their 8 px gap and fit within the tray")
				previous = slot.end.x
			await process_frame
		check(board.tray_slots.has(id) and board.tray_slots[id].size.x >= board.tray_slots[id].size.y - 7.1,
			"%s settles horizontal and complete" % id)
	await _shot(view, "three-horizontal")
	for id in ["G", "F", "E"]:
		_button(view, board, "Undo")
		check(board.attempt.state.turns[id] == 0, "Horizontal orientation remains reversible")


func _place(view: Viewport, board: Control, action: Dictionary, high: bool) -> void:
	var id: String = action.id
	if not board.tray_slots.has(id):
		check(false, "Action card absent " + id)
		return
	var card: Rect2 = board.tray_slots[id]
	var ratio := Vector2(0.5, 0.15 if high else 0.5)
	var center := card.position + ratio * card.size
	var point := Vector2(action.x, action.y)
	var target: Vector2 = (point + Vector2(2, 3) * ratio) * board._cell() + board._origin()
	var landing := Rect2(point * board._cell() + board._origin(), Vector2(2, 3) * board._cell())
	if not board._paper_window.get_rect().grow(-5).encloses(landing):
		var from: Vector2 = board.paper.position + Vector2(22, 155)
		var shift: float = board.paper.get_center().y - target.y
		_gesture(view, _screen(board, from), _screen(board, from + Vector2(0, shift)))
		target = (point + Vector2(2, 3) * ratio) * board._cell() + board._origin()
	_gesture(view, _screen(board, center), _screen(board, target), true)


func _screen(board: Control, point: Vector2) -> Vector2:
	return board.get("_layer").get_global_transform() * point


func _button(view: Viewport, board: Control, key: String) -> void:
	var button: Button = board.get("_targets")[key]
	_click(view, button.get_global_rect().get_center())


func _focus_synthetic_input() -> void:
	# Captures can run behind the editor. Synthetic input models a focused game.
	if is_instance_valid(_test_boot) and not _test_boot.get("_focused"):
		_test_boot.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)


func _click(view: Viewport, point: Vector2) -> void:
	_focus_synthetic_input()
	HomeInput.mouse(view, point, true)
	HomeInput.mouse(view, point, false)


func _touch(view: Viewport, point: Vector2) -> void:
	_touch_event(view, point, true)
	_touch_event(view, point, false)


func _touch_event(view: Viewport, point: Vector2, pressed: bool) -> void:
	if pressed:
		_focus_synthetic_input()
	var event := InputEventScreenTouch.new()
	event.position = point
	event.index = 0
	event.pressed = pressed
	view.push_input(event, true)


func _gesture(view: Viewport, from: Vector2, to: Vector2, lift := false) -> void:
	_touch_event(view, from, true)
	var points := [from.lerp(to, 0.5), to]
	if lift:
		points.push_front(from - Vector2(0, 15))
	for point in points:
		var event := InputEventScreenDrag.new()
		event.index = 0
		event.position = point
		event.relative = event.position - from
		view.push_input(event, true)
	_touch_event(view, to, false)


func _shot(view: SubViewport, state: String) -> void:
	if destination.is_empty():
		return
	await process_frame
	_focus_synthetic_input()
	RenderingServer.force_draw(false)
	var image := view.get_texture().get_image()
	check(image != null and image.save_png("%s/%d-%s.png" % [destination, dimensions.x, state]) == OK, state + " screenshot")


func _retry_failed_return(view: SubViewport, boot: Control, route: Control, board: Control, save: String) -> void:
	var track := route.get_node("SignalReturnMotion") as AnimationPlayer
	var starts: Array[StringName] = []
	track.animation_started.connect(func(animation: StringName): starts.append(animation))
	for receipt in [{}, {"firstClear": true, "completionId": "wrong-id"}]:
		route._scroll_to(route._offset + 24.0)
		var offset: float = route._offset
		boot._return_to_signal_route(receipt)
		check(board.visible and not route.visible and starts.is_empty() and not board.attempt.receipt_consumed
			and is_equal_approx(route._offset, offset), "Empty/wrong signal return cannot bypass unsigned letter")
	var identity: String = board.attempt.completion_id
	route._scroll_to(route._offset + 24.0)
	var offset: float = route._offset
	var original := FileAccess.get_file_as_bytes(save)
	check(DirAccess.make_dir_absolute(save + ".tmp") == OK, "Inject signal letter-close write failure")
	_button(view, board, "Back")
	check(board.visible and board.attempt.letter_pending and not board.attempt.receipt_consumed and starts.is_empty(),
		"Failed signal return retains letter and retry without focus or celebration")
	check(FileAccess.get_file_as_bytes(save) == original, "Failed signal return preserves original bytes")
	await _shot(view, "close-save-failed")
	DirAccess.remove_absolute(save + ".tmp")
	check(board.attempt.completion_id == identity and board.attempt.letter_pending,
		"Failed close keeps the same pending letter in place")
	# Inject only after close_letter has succeeded: this is the second write,
	# not another failure of closing the letter itself.
	board.back_requested.disconnect(boot._return_to_signal_route)
	var closed_bytes: Array[PackedByteArray] = []
	board.back_requested.connect(func(receipt: Dictionary):
		closed_bytes.append(FileAccess.get_file_as_bytes(save))
		check(not board.attempt.letter_pending and board.attempt.return_receipt() == receipt,
			"Receipt submission follows a durable letter close")
		check(DirAccess.make_dir_absolute(save + ".tmp") == OK, "Inject receipt-consumption write failure")
		boot._return_to_signal_route(receipt), CONNECT_ONE_SHOT)
	_button(view, board, "Back")
	board.back_requested.connect(boot._return_to_signal_route)
	check(board.visible and not route.visible and board.get("_reading") == &"letter"
		and board.get("_letter").visible and not board.attempt.letter_pending
		and not board.attempt.save_ok and not board.attempt.receipt_consumed and starts.is_empty()
		and board.attempt.completion_id == identity and is_equal_approx(route._offset, offset),
		"Rejected receipt stays on the result with visible retry, original ID and unchanged route focus")
	check(closed_bytes.size() == 1 and FileAccess.get_file_as_bytes(save) == closed_bytes[0],
		"Rejected receipt preserves the successful close bytes")
	check(board._imprint_frame(board._letter_rect()).end.y <= board.get("_letter").position.y - 24,
		"The visible save-failure message clears the result imprint and retry button")
	await _shot(view, "receipt-save-failed")
	DirAccess.remove_absolute(save + ".tmp")
	var retry_revision: int = board.attempt._revision
	_button(view, board, "Back")
	check(board.attempt.receipt_consumed and board.attempt._revision == retry_revision + 1
		and starts.size() == 1 and is_equal_approx(route._offset, clampf(route._world_y(2) - route._focus_y(), route._min_offset, route._max_offset)),
		"Recovered signal return consumes once, focuses next level and celebrates once")
	var offset_after: float = route._offset
	boot._return_to_signal_route({"firstClear": true, "completionId": identity})
	check(starts.size() == 1 and is_equal_approx(route._offset, offset_after), "Duplicate signal return has no second focus or celebration")
