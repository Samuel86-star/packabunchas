extends SceneTree
## Capture the runtime CanvasItem at native 2× with isolated offline attempts.

const Scene := preload("res://scenes/starport-convoy/convoy_board.tscn")
const Boot := preload("res://app/boot.tscn")
const Attempt := preload("res://scenes/starport-convoy/convoy_attempt.gd")
const HomeTest := preload("res://tests/home_interaction_test.gd")

var _view: SubViewport
var _board: Control
var _logical: Vector2i
var _output: String
var _bottom: int
var _cues: Array[Dictionary] = []
var _metrics := {}
var _errors: Array[String] = []


func _initialize() -> void:
	call_deferred("_run")


func _run() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() < 2:
		printerr("Usage: capture_convoy.gd -- <output> <320|390> [--smoke]")
		quit(1)
		return
	_logical = Vector2i(320,568) if args[1] == "320" else Vector2i(390,844)
	_bottom = 34 if _logical.x == 320 else 0
	_output = args[0]
	DirAccess.make_dir_recursive_absolute(_output)
	_view = SubViewport.new()
	_view.size = _logical * 2
	_view.size_2d_override = _logical
	_view.size_2d_override_stretch = true
	_view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(_view)
	var mirror := TextureRect.new()
	mirror.texture = _view.get_texture()
	mirror.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	mirror.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	root.add_child(mirror)
	mirror.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_board = Scene.instantiate()
	_view.add_child(_board)
	_board.set_process(false)
	_board.cue_played.connect(func(id: String, at: float): _cues.append({"id":id, "time":at}))
	for number in [1, 2, 24]:
		_open(number)
		await _shot("c%02d-opening" % number)
		_measure("c%02d-opening" % number)
	if "--host-only" in args:
		await _capture_host()
		await _finish()
		return
	if "--smoke" in args:
		await _finish()
		return
	if "--ceremony-only" not in args:
		await _capture_editing()
		await _capture_trial()
		await _capture_host()
	await _record("a", 1, 2.95, [0.10, 0.42, 1.19, 1.66, 2.36, 2.88, 2.95])
	if _logical.x == 390:
		await _record("b", 24, 3.55, [0.42, 1.19, 1.66, 2.28, 3.30, 3.48, 3.55])
		await _record("c", 2, 1.45, [0.15, 0.42, 0.66, 1.13, 1.28, 1.45])
	await _finish()


func _expect(ok: bool, description: String) -> void:
	if not ok:
		_errors.append(description)


func _finish() -> void:
	var json := FileAccess.open(_output.path_join("measurements.json"), FileAccess.WRITE)
	json.store_string(JSON.stringify(_metrics, "  "))
	for error in _errors:
		printerr("FAIL: ", error)
	_view.queue_free()
	await process_frame
	print("Convoy native %dx%d capture: %d failures" % [_logical.x, _logical.y, _errors.size()])
	quit(0 if _errors.is_empty() else 1)


func _safe() -> Rect2:
	return Rect2(Vector2.ZERO, Vector2(_logical) - Vector2(0, _bottom))


func _open(level: int) -> void:
	_board.begin(Attempt.open("", level))
	_board.fit(_safe())
	_board.set_reduced_motion(false)
	_board.set_sound_enabled(true)


func _place(routes: Array) -> void:
	for cells in routes:
		_expect(_board.attempt.apply_stroke(cells).ok, "Fixture stroke must be legal")


func _tap(board: Control, name: String) -> void:
	var button: Button = board.target(name)
	_expect(button.visible and not button.disabled, name + " must be available")
	var at := button.get_global_rect().get_center()
	HomeTest.mouse(_view, at, true)
	HomeTest.mouse(_view, at, false)


func _drag_move(at: Vector2) -> void:
	var event := InputEventMouseMotion.new()
	event.position = at
	event.global_position = at
	event.button_mask = MOUSE_BUTTON_MASK_LEFT
	_view.push_input(event, true)


func _point(board: Control, pair: Variant) -> Vector2:
	return board.canvas_point(board.cell_center(board.cell_of(pair)))


func _drag(board: Control, path: Array, release := true) -> void:
	HomeTest.mouse(_view, _point(board, path[0]), true)
	for position in path.slice(1):
		_drag_move(_point(board, position))
	if release:
		HomeTest.mouse(_view, _point(board, path[-1]), false)


func _capture_editing() -> void:
	_open(24)
	var baseline: Rect2 = _board.layout.grid
	var initial: Dictionary = _board.attempt.tracks.duplicate()
	var witness: Array = _board.attempt.level.solution[0]
	_drag(_board, witness, false)
	await _shot("c24-rail-preview")
	_expect(not _board.preview.is_empty() and _board.attempt.tracks == initial, "Stroke preview must be separate from tracks")
	HomeTest.mouse(_view, _point(_board, witness[-1]), false)
	_expect(_board.attempt.history.size() == 1, "A continuous stroke commits once")
	_place(_board.attempt.level.solution.slice(1))
	_board.track_feedback = 0.0
	await _shot("c24-route-interfaces")
	var fitted: Dictionary = _board.attempt.tracks.duplicate()
	var count: int = _board.attempt.history.size()
	_tap(_board, "Erase")
	await _shot("c24-erase")
	var removing := []
	for cell in witness:
		var k := "%s,%s" % [int(cell[0]), int(cell[1])]
		if _board.attempt.level.junctions.has(k) or _board.attempt.level.fixed.has(k):
			break
		if _board.attempt.level.ships.any(func(boat): return int(boat.x) == int(cell[0]) and int(boat.y) == int(cell[1])):
			continue
		if removing.is_empty() or (_board.cell_of(removing[-1]) - _board.cell_of(cell)).length() == 1:
			removing.append(cell)
	_expect(removing.size() >= 2, "Erase witness fixture must cover more than one cell")
	_drag(_board, removing)
	_expect(_board.attempt.history.size() == count + 1 and _board.attempt.tracks.size() < fitted.size(), "Erase frees budget in one undo")
	_tap(_board, "Undo")
	_expect(_board.attempt.tracks == fitted, "One undo restores a continuous erase")
	var single: Array = [removing[0]]
	_drag(_board, single)
	_expect(_board.attempt.history.size() == count + 1 and _board.attempt.tracks.size() < fitted.size(), "Tap erases one rail and releases budget")
	_tap(_board, "Undo")
	var prohibited: Dictionary = _board.attempt.level.ships[0]
	_drag(_board, [[prohibited.x, prohibited.y]])
	_expect(_board.attempt.history.size() == count and _board.attempt.tracks == fitted, "Erase of a protected endpoint is atomic")
	_board.trial()
	_expect(_board.layout.grid == baseline, "C24 trial must preserve grid")
	_board.advance_trial(.26)
	await _shot("c24-trial-running")
	_tap(_board, "Review0")
	_expect(_board.get("_paused"), "Pause freezes playback")
	var tick: int = _board.trial_tick
	_tap(_board, "Review1")
	_expect(_board.trial_tick == tick + 1, "Single step advances exactly one tick")
	await _shot("c24-single-step")
	_tap(_board, "Review2")
	_expect(_board.phase == "edit" and _board.layout.grid == baseline, "Return to edit keeps grid")
	_open(17)
	for cells in _board.attempt.level.counterexamples[0].paths:
		_drag(_board, cells)
	await _shot("c17-budget")
	_open(1)
	_tap(_board, "Hint")
	await _shot("c01-hint-1")
	_tap(_board, "Review1")
	await _shot("c01-hint-2")
	_tap(_board, "Review1")
	_expect(_board.attempt.assisted, "Only a confirmed concrete hint records assistance")
	await _shot("c01-hint-3")
	_expect(_board.review_actions() == ["收起提示"] and not _board.target("Trial").visible
		and _board.target("Review0").visible, "Third hint has exactly one close control")
	_expect(_board.action_tray().size.y < _board.layout.tray.size.y,
		"Single-action hint contracts the leather tray")


func _capture_trial() -> void:
	_open(2)
	var baseline: Rect2 = _board.layout.grid
	var example: Dictionary = _board.attempt.level.counterexamples.filter(func(item): return item.expect == "collision")[0]
	_place(example.paths)
	_tap(_board, "Trial")
	_board.advance_trial(.27)
	await _shot("c02-trial-running")
	_board.advance_trial(10)
	_expect(_board.phase == "failure" and _board.trial_tick == int(example.tick) - 1, "Failure freezes last legal tick")
	_expect(_board.layout.grid == baseline, "Failure must preserve grid")
	await _shot("c02-failure")
	for i in 3:
		var button: Button = _board.target("Review%d" % i)
		_expect(button.visible and _board.action_tray().encloses(button.get_rect()),
			"All three diagnosis actions occupy the leather toolbar")
	_expect(_board.target("Trial").visible, "Failure retains the return to editing action")
	_tap(_board, "Review0")
	await _shot("c02-find-problem")
	_tap(_board, "Review1")
	_expect(not _board.diagnosis_paths().is_empty(), "Find approaches should show real paths")
	await _shot("c02-check-approaches")
	_tap(_board, "Trial")
	_tap(_board, "Undo")
	_tap(_board, "Previous")
	await _shot("c02-previous-trial")
	_expect(_board.layout.grid == baseline, "Previous trial must preserve grid")


func _capture_host() -> void:
	_board.hide()
	var boot := Boot.instantiate()
	var saves := _output.path_join("isolated").path_join(str(OS.get_process_id()))
	DirAccess.make_dir_recursive_absolute(saves)
	boot.journey_save_path = ""
	boot.preferences_path = saves.path_join("preferences.cfg")
	boot.convoy_save_path = saves.path_join("convoy")
	boot.bridge_save_path = saves.path_join("bridge")
	boot.packing_save_path = saves.path_join("packing.cfg")
	boot.signal_save_path = saves.path_join("signal.cfg")
	boot.chart_save_dir = saves.path_join("chart")
	boot.reduced_motion = true
	_view.add_child(boot)
	var deadline := Time.get_ticks_msec() + 12000
	while boot.phase_name() != "home" and Time.get_ticks_msec() < deadline:
		await process_frame
	_expect(boot.phase_name() == "home", "Boot reaches Home")
	if boot.phase_name() != "home":
		boot.queue_free()
		_board.show()
		return
	boot.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	var home: Control = boot.get_node("Stage/Home")
	var at := home.get_global_transform() * Vector2(605.73, 952.38)
	HomeTest.mouse(_view, at, true)
	HomeTest.mouse(_view, at, false)
	var route: Control = boot.get_node_or_null("StationRoute")
	_expect(route != null and route.station_key == &"convoy", "Actual home touch opens fifth station")
	if route == null:
		boot.queue_free()
		_board.show()
		return
	_expect(route.level_state(1) == &"current" and route.level_state(2) == &"locked", "Fresh isolated route starts with C02 locked")
	route.fit(_safe(), boot._route_unit(_safe()))
	route.focus_current()
	await process_frame
	at = route.level_center(1)
	HomeTest.mouse(_view, at, true)
	HomeTest.mouse(_view, at, false)
	var board: Control = boot.get_node_or_null("ConvoyBoard")
	_expect(board != null, "Actual map touch opens C01")
	if board == null:
		print("C01 target: ", at, " with viewport ", boot.size, " route rect ", route.get_rect(), " C01 state ", route.level_state(1))
		await _shot("route-entry-debug")
		boot.queue_free()
		_board.show()
		return
	board.fit(_safe())
	board.set_process(false)
	_tap(board, "Settings")
	await _shot("c01-menu")
	boot._game_menu_action(&"rules")
	var guide: Control = boot.get_node("StationGuide")
	_expect(guide.visible and guide.page_count() == 3, "Shared menu opens three-step guide")
	boot._fit_station_guide(_safe())
	await _shot("c01-guide")
	var card := guide.get_node("Card") as Control
	var footer := card.get_node("Return") as Button
	_expect(footer.size.x >= card.size.x * 0.82, "Guide uses a full width leather footer")
	for i in [2, 3]:
		var start := card.get_global_rect().get_center()
		HomeTest.mouse(_view, start, true)
		_drag_move(start - Vector2(90,0))
		HomeTest.mouse(_view, start - Vector2(90,0), false)
		_expect(guide.current_page == i - 1, "Swipe opens the next guide page")
		await _shot("c01-guide-%d" % i)
	HomeTest.mouse(_view, footer.get_global_rect().get_center(), true)
	HomeTest.mouse(_view, footer.get_global_rect().get_center(), false)
	_expect(not guide.visible, "Leather footer returns to the same board")
	_drag(board, board.attempt.level.solution[0])
	var receipts: Array[Dictionary] = []
	boot.convoy_returned.connect(func(receipt: Dictionary): receipts.append(receipt))
	board.trial()
	board.advance_trial(15)
	_expect(board.motion.return_enabled and board.attempt.completed, "Reduced motion has immediate stable receipt")
	await _shot("c01-reduced-result")
	route.set_reduced_motion(false)
	board.set_reduced_motion(false)
	_tap(board, "Return")
	board.request_return()
	_expect(route.visible and route.level_state(1) == &"complete" and route.level_state(2) == &"current" and receipts.size() == 1,
		"Actual receipt unlocks C02 and is sent once")
	_expect(not receipts.is_empty() and receipts[0].firstClear, "Recorded map receipt is a genuine first clear")
	var return_motion: AnimationPlayer = route.get("_signal_return_motion")
	_expect(return_motion.is_playing(), "Convoy first return plays the route light up")
	return_motion.seek(0.11, true)
	await _shot("c01-return-signal")
	return_motion.seek(0.77, true)
	await _shot("c01-return-route")
	boot.queue_free()
	await process_frame
	_board.show()


func _record(tier: String, level: int, duration: float, keys: Array) -> void:
	_open(level)
	var baseline: Rect2 = _board.layout.grid
	_place(_board.attempt.level.solution)
	if tier == "c":
		_board.attempt.trial()
		_board.attempt.finish_trial()
		_board.attempt.restart()
		_place(_board.attempt.level.solution)
	_board.trial()
	_board.advance_trial(float(_board.attempt.level.design.arrivalTicks[-1]) * .55 - .001)
	_cues.clear()
	_board.advance_trial(.002)
	var motion: Node = _board.motion
	motion.sample(0)
	_expect(_board.attempt.completed and motion.tier.to_lower() == tier, "Run should enter the requested ceremony tier")
	var directory := tier + "-frames"
	DirAccess.make_dir_recursive_absolute(_output.path_join(directory))
	# Interleave special stills with the movie on the SAME forward timeline. A 30 Hz
	# movie can round a short seal dive to a single frame; preserve the exact edges.
	var settle_ms := roundi(motion.receipt_settled_at() * 1000.0)
	var seal_ms := roundi(motion.seal_appears_at() * 1000.0)
	var impact_ms := roundi(motion.seal_contact_at() * 1000.0)
	var samples := {}
	for frame in ceili((duration + .34) * 30):
		var us := roundi(frame * 1000000.0 / 30)
		_add_sample(samples, us, directory + "/%05d" % frame)
	for i in keys.size():
		_add_sample(samples, roundi(ceili(float(keys[i]) * 30 - .0001) * 1000000.0 / 30), "%s-key-%02d" % [tier,i+1])
	var detail := {settle_ms*1000: "paper-rest", (seal_ms-1)*1000: "seal-before",
		seal_ms*1000: "seal-first", impact_ms*1000: "seal-contact",
		roundi(motion.return_sheen_peak_at()*1000000): "return-sheen"}
	detail[180000 if tier != "c" else 100000] = "wave-early"
	detail[460000 if tier != "c" else 220000] = "wave-late"
	detail[{"a":2360000, "b":2830000, "c":920000}[tier]] = "receding"
	if tier == "b":
		detail[2000000] = "sky-lights"
		detail[2440000] = "sky-train"
	for us in detail:
		_add_sample(samples, us, tier + "-" + detail[us])
	# Observe the paper offset and the exact predicate used by the seal painter
	# every millisecond around their transitions, including the empty interval.
	for ms in range(settle_ms-160, impact_ms+1):
		if not samples.has(ms*1000):
			samples[ms*1000] = []
	var times := samples.keys()
	times.sort()
	var rest_since := -1
	var first_seal := -1
	var peak_strength := -1.0
	for us: int in times:
		motion.sample(us/1000000.0)
		if us >= (settle_ms-160)*1000 and us <= impact_ms*1000 and first_seal < 0:
			if motion.seal_visible():
				first_seal = us
			elif motion.result_visible and absf(motion.receipt_offset()) < 0.000001:
				if rest_since < 0:
					rest_since = us
			else:
				rest_since = -1
		if detail.get(us, "") == "return-sheen":
			peak_strength = motion.return_sheen_strength()
		for name in samples[us]:
			await _shot(name)
	var rest_interval := (first_seal - rest_since)/1000000.0
	_expect(rest_since >= 0 and absi(rest_since - settle_ms*1000) <= 1000, "Paper reached its measured resting position")
	_expect(first_seal == seal_ms*1000 and rest_interval >= .119999, "Paper rested for 120 ms before visible seal")
	_expect(impact_ms-seal_ms <= 100 and impact_ms > seal_ms, "Visible seal dive takes at most 100 ms")
	_expect(peak_strength > .0 and peak_strength <= .35, "Return button localized sheen has approved peak opacity")
	_metrics[tier+"-ceremony"] = {"paperRestAt":rest_since/1000000.0, "sealFirstAt":first_seal/1000000.0,
		"paperSettledBeforeSeal":rest_interval, "sealContactAt":impact_ms/1000.0,
		"sheenPeakAt":motion.return_sheen_peak_at(), "sheenPeakAlpha":peak_strength,
		"stillTimes":{}, "probeResolutionSeconds":.001}
	for us: int in detail:
		_metrics[tier+"-ceremony"].stillTimes[detail[us]] = us/1000000.0
	_expect(_board.layout.grid == baseline and motion.return_enabled, "Ceremony result preserves board geometry")
	await _shot(tier + "-stamp-settled")
	_measure(tier + "-stamp-settled")
	var cues := FileAccess.open(_output.path_join(tier+"-cues.json"), FileAccess.WRITE)
	cues.store_string(JSON.stringify(_cues, "  "))


func _add_sample(samples: Dictionary, us: int, label: String) -> void:
	if not samples.has(us):
		samples[us] = []
	samples[us].append(label)


func _measure(name: String) -> void:
	var data: Dictionary = _board.layout
	var measurements: Dictionary = _board.art.measurements()
	var converted := {}
	for tag in measurements:
		var entry: Dictionary = measurements[tag]
		converted[tag] = {"copy": entry.copy, "target": [entry.target.x, entry.target.y], "delta": [entry.delta.x, entry.delta.y],
			"ink": [entry.ink.x / 2, entry.ink.y / 2]}
		_expect(absf(entry.delta.x) <= .2501 and absf(entry.delta.y) <= .2501, "%s text ink must be within 0.25 logical px" % tag)
	if name.ends_with("-opening"):
		var outer: Rect2 = data.well
		var cells: Rect2 = data.grid
		_expect(outer == cells.grow(data.rim), "Copper frame follows the actual question dimensions")
		_expect(converted.has("exit") and converted.exit.copy == "出口", "Exit plate renders both live glyphs")
		if converted.has("exit"):
			var ink_size := Vector2(converted.exit.ink[0], converted.exit.ink[1])
			var ink_at := Vector2(converted.exit.target[0], converted.exit.target[1])
			var exit_center: Vector2 = _board.cell_center(_board.cell_of([_board.attempt.level.exit.x, _board.attempt.level.exit.y]))
			var exit_box := Rect2(exit_center-Vector2.ONE*data.cell*.5, Vector2.ONE*data.cell)
			_expect(exit_box.encloses(Rect2(ink_at-ink_size*.5, ink_size)), "Exit ink is wholly inside its cell")
	for name_of_target in ["Back", "Settings", "Rail", "Erase", "Undo", "Hint", "Trial", "Skip", "Return"]:
		var target_size: Vector2 = _board.target(name_of_target).size
		_expect(target_size.x >= 44.0 and target_size.y >= 44.0, "All targets are at least 44×44")
	_metrics[name] = {"grid": _rect(data.grid), "cell": data.cell, "well": _rect(data.well), "guide": _rect(data.guide),
		"tray": _rect(data.tray), "goal": _rect(data.goal), "receipt": _rect(data.receipt), "plaque":_rect(data.plaque),
		"main":_rect(data.main), "returnButton":_rect(data.return), "rim":data.rim, "tools":data.tools.map(_rect), "labels": converted}


func _rect(box: Rect2) -> Array:
	return [box.position.x, box.position.y, box.size.x, box.size.y]


func _shot(label: String) -> void:
	await process_frame
	RenderingServer.force_draw(false)
	RenderingServer.force_sync()
	var img := _view.get_texture().get_image()
	if img == null or img.get_size() != _logical * 2 or img.save_png(_output.path_join(label+".png")) != OK:
		_expect(false, "Could not save native 2× viewport: " + label)
