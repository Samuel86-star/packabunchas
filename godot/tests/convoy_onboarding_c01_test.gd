extends SceneTree

const Scene := preload("res://scenes/starport-convoy/convoy_board.tscn")
const Attempt := preload("res://scenes/starport-convoy/convoy_attempt.gd")
const Model := preload("res://scenes/starport-convoy/convoy_model.gd")
const DIRECT := [[4,1], [3,1], [2,1], [2,2]]
const DETOUR := [[4,1], [3,1], [3,0], [2,0], [2,1], [2,2]]
const ONE_EDGE := [[4,1], [3,1]]
const SAFE := Rect2(0, 0, 390, 810)

# Sample the actual paint arguments without drawing outside a CanvasItem draw callback.
class HandProbe extends "res://scenes/starport-convoy/convoy_onboarding.gd":
	var tip := Vector2.ZERO
	var opacity := 0.0

	func stamp(_c: Control, _tile: Rect2, _center: Vector2, _alpha := 1.0, _factor := 1.0) -> void:
		pass

	func _hand(_c: Control, at: Vector2, alpha: float, _press: float, _size: float) -> void:
		tip = at
		opacity = alpha

	func sample(b: Control) -> void:
		opacity = 0
		paint_board(null, b)


var view: SubViewport
var board: Control
var sandbox: DirAccess
var failures: Array[String] = []


func _initialize() -> void:
	_run.call_deferred()


func check(ok: bool, message: String) -> void:
	if not ok:
		failures.append(message)
		printerr("FAIL: ", message)


func _run() -> void:
	sandbox = DirAccess.create_temp("convoy-c01-onboarding")
	if sandbox == null:
		printerr("Failed to isolate C01 onboarding saves")
		quit(1)
		return
	view = SubViewport.new()
	view.size = Vector2i(390, 844)
	root.add_child(view)
	board = Scene.instantiate()
	view.add_child(board)
	board.set_sound_enabled(false)
	_begin()
	check(board._onboarding != null, "Official unfinished C01 teaches the two actions")
	if failures.is_empty():
		_first_stroke()
		_early_input()
		_cancel_fade()
		_cancel_over_message()
		_hand_frames()
		_cars()
		_interruption()
		_held_pointer_interruption()
		for reduced in [false, true]:
			_rejection(reduced)
			await _dismiss_ready_hint(reduced)
		_failure()
		_launch()
		_undo_restart()
		_reduced()
		_other_level()
		check(sandbox.get_files().is_empty(), "Teaching, editing and returning from a trial create no save files")
		_multitouch_toolbar()
		_held_failure_return()
		_held_through_trial()
		_blocked_guide()
		_held_through_completion()
		_cancel_failure_return()
		_mixed_inputs()
		_interrupted_emulation()
		_first_clear()
		_lantern()
		for reduced in [false, true]:
			for mouse in [false, true]:
				await _car_to_lantern(reduced, mouse)
			for action in ["draw", "cancel", "blank"]:
				await _interrupt_lantern(reduced, action)
	view.queue_free()
	await process_frame
	if failures.is_empty():
		print("PASS: convoy C01 onboarding timing, car window, rejection recovery, lantern dismissal, 0 Hz and cleared replay")
	quit(0 if failures.is_empty() else 1)


func _begin(number := 1, reduced := false, slot := "edit") -> void:
	board.set_reduced_motion(reduced)
	board.begin(Attempt.open(sandbox.get_current_dir().path_join(slot), number))
	board.fit(SAFE)


# No awaits between actions. Advance only the board's clock, in frames small
# enough to catch timers mistakenly starting during the opening or a drag.
func _advance(seconds: float) -> void:
	var frames := ceili(seconds * 50.0)
	for i in frames:
		board._process(seconds / frames)


func _point(pair: Array) -> Vector2:
	return board.canvas_point(board.cell_center(board.cell_of(pair)))


func _touch(pair: Array, pressed: bool) -> void:
	_finger(_point(pair), 0, pressed)


func _finger(point: Vector2, index: int, pressed: bool, canceled := false) -> void:
	var event := InputEventScreenTouch.new()
	event.position = point
	event.index = index
	event.pressed = pressed
	event.canceled = canceled
	view.push_input(event, true)


func _stroke(cells: Array, held := false) -> void:
	if not held:
		_touch(cells.front(), true)
	for i in range(1, cells.size()):
		var drag := InputEventScreenDrag.new()
		drag.position = _point(cells[i])
		drag.relative = drag.position - _point(cells[i - 1])
		view.push_input(drag, true)
	_touch(cells.back(), false)


func _click(key: String, emulated := false) -> void:
	var point: Vector2 = board.target(key).get_global_rect().get_center()
	for pressed in [true, false]:
		var event := InputEventMouseButton.new()
		if emulated:
			event.device = InputEvent.DEVICE_ID_EMULATION
		event.button_index = MOUSE_BUTTON_LEFT
		event.position = point
		event.pressed = pressed
		view.push_input(event, true)


func _hidden(context: String) -> void:
	var guide = board._onboarding
	check(guide.track_alpha == 0 and guide.car_left <= 0 and guide.launch_alpha == 0
		and not guide.launch_hand, context)


func _independent() -> void:
	var a: Attempt = board.attempt
	check(a.gesture_status().free_remaining == 1 and a.gesture.total_used == 0
		and a.gesture_write_count == 0 and not a.assisted and not a.ever_assisted
		and a.hint_seen == 0, "Onboarding preserves the free lantern and independent record")


func _first_stroke() -> void:
	var guide = board._onboarding
	_advance(0.44)
	check(board.intro_active and guide.track_alpha == 0, "No coaching during entry")
	_advance(0.02)
	check(not board.intro_active and board.wechat_has_motion(), "Entry starts the active wait")
	_advance(0.32)
	check(guide.track_alpha == 0, "Wait 0.35 s after settling")
	_advance(0.06)
	check(guide.track_alpha > 0 and guide.track_alpha < 1, "Begin fading in just after 0.35 s")
	_advance(0.20)
	check(is_equal_approx(guide.track_alpha, 1.0), "Reach full opacity in 0.22 s")
	check(board.note_lines()[0] == "沿格子划出轨道，让 ① 先到、② 后到。", "C01 default guide")
	_touch([4,1], true)
	_advance(0.08)
	check(guide.track_alpha > 0 and guide.track_alpha < 1, "Press fades coaching smoothly")
	_advance(0.075)
	check(guide.track_alpha == 0, "Clear the hand by 0.15 s")
	_stroke(ONE_EDGE, true)
	_advance(1.0)
	check(board.attempt.history.size() == 1 and board.attempt.tracks.has("3,1"), "One edge commits")
	_hidden("One edge retires the first step")
	check(not board.wechat_has_motion(), "Settled one-edge edit returns to 0 Hz")
	_stroke([[3,1]])
	check(board.note_lines()[0] == "再点一下拆这格，沿着轨道划可以连着拆。", "Selected rail keeps erase instructions")
	_click("Undo")
	_advance(1.0)
	check(board.attempt.tracks == board.attempt.level.initial, "Undo restores C01")
	_hidden("Undo never revives the first step")
	_stroke(ONE_EDGE)
	board.set_active(false)
	board.restart()
	_advance(1.0)
	_hidden("Menu holds restart")
	board.set_active(true)
	_advance(0.44)
	check(board.intro_active and board.attempt.tracks == board.attempt.level.initial, "Restart replays the landing")
	_advance(0.34)
	check(not board.intro_active and board._onboarding.track_alpha == 0, "Restart waits after landing")
	_advance(0.06)
	check(board._onboarding.track_alpha > 0 and board._onboarding.track_alpha < 1, "Restart fades in after 0.45 + 0.35 s")
	_advance(0.20)
	check(is_equal_approx(board._onboarding.track_alpha, 1.0), "Restart finishes the 0.22 s fade")
	_independent()


func _early_input() -> void:
	for elapsed in [0.15, 0.60]:
		_begin()
		_advance(elapsed)
		_touch([4,1], true)
		_advance(1.0)
		_hidden("An early finger preempts coaching")
		_stroke(ONE_EDGE, true)
		_advance(1.0)
		check(board.attempt.history.size() == 1, "Early stroke reaches the board")
		_hidden("Early commit retires coaching")


func _cancel_fade() -> void:
	for reduced in [false, true]:
		_begin(1, reduced)
		_advance(1.1)
		var guide = board._onboarding
		check(guide.track_alpha == 1, "Start the empty press with a fully visible coach")
		_touch([0,3], true)
		_advance(0.20)
		check(guide.track_alpha == 0, "Empty press fades the drawing coach out")
		_touch([0,3], false)
		if reduced:
			check(guide.track_alpha == 1 and not board.wechat_has_motion(), "Reduced cancel restores a still coach")
		else:
			check(guide.track_alpha < 0.2, "Empty release cannot jump to full opacity")
			_advance(0.11)
			check(guide.track_alpha > 0.3 and guide.track_alpha < 0.7, "Cancel fades back over 0.22 seconds")
			_advance(0.14)
			check(guide.track_alpha == 1, "Cancel restores the drawing coach")
		check(board.attempt.history.is_empty(), "Empty press makes no edit")


func _cancel_over_message() -> void:
	for reduced in [false, true]:
		for car in [false, true]:
			_begin(1, reduced)
			_advance(1.1)
			_stroke([[4,0]] if car else [[4,1], [4,2]])
			_advance(0.5)
			var guide = board._onboarding
			check(guide.track_alpha == 0 and (guide.car_left > 0 if car else not board._feedback.is_empty()),
				"Car or rejection replaces the fully visible coach")
			_touch([0,3], true)
			_advance(0.2)
			_hidden("An empty press during the message cannot reveal the coach")
			_touch([0,3], false)
			check(guide.car_left == 0 and board._feedback.is_empty() and board.attempt.history.is_empty(),
				"Cancel dismisses the message without editing")
			if reduced:
				check(guide.track_alpha == 1 and not board.wechat_has_motion(), "Reduced cancel restores a still guide")
			else:
				check(guide.track_alpha == 0, "Cancel cannot reuse opacity from before the message")
				_advance(0.11)
				check(is_equal_approx(guide.track_alpha, 0.5), "Dismissed message fades back halfway at 110 ms")
				_advance(0.11)
				check(is_equal_approx(guide.track_alpha, 1.0), "Dismissed message restores the coach at 220 ms")


func _hand_frames() -> void:
	const FRAME := 1.0 / 60.0
	for phase in [0.8, 1.30, 1.70]:
		_begin()
		var guide := HandProbe.new()
		guide.sheet = board._onboarding.sheet
		board._onboarding = guide
		_advance(0.45 + 0.35 + phase)
		guide.sample(board)
		var tip := guide.tip
		check(guide.track_alpha == 1 and (guide.opacity > 0) == (phase < 1.62), "Start in the expected hand pose")
		_touch([0,3], true)
		for frame in 4:
			var previous := guide.track_alpha
			board._process(FRAME)
			guide.sample(board)
			check(guide.track_alpha > 0 and guide.track_alpha < previous, "Press fades on each frame")
			check(guide.tip.is_equal_approx(tip) and is_equal_approx(guide.opacity, guide.track_alpha if phase < 1.62 else 0.0),
				"Press holds the sliding, landed or invisible hand pose at %s, frame %d" % [phase, frame])
		var partial := guide.track_alpha
		var hand := guide.opacity
		_touch([0,3], false)
		guide.sample(board)
		check(is_equal_approx(guide.track_alpha, partial) and is_equal_approx(guide.opacity, hand)
			and guide.tip.is_equal_approx(tip), "Partial release keeps paper and hand continuous")
		for frame in 14:
			var previous := guide.track_alpha
			board._process(FRAME)
			guide.sample(board)
			check(guide.track_alpha >= previous and guide.track_alpha - previous < 0.13,
				"Partial release fades back without a single-frame jump")
			check(guide.tip.x <= tip.x + 0.01 and tip.x - guide.tip.x < 2.0, "Hand resumes without snapping back")
			if phase == 1.70:
				check(guide.opacity == 0, "The hand remains hidden until the next cycle")
			tip = guide.tip
		check(guide.track_alpha == 1 and board.attempt.history.is_empty(), "Partial cancel restores the guide only")
		_touch([0,3], true)
		_advance(0.03)
		partial = guide.track_alpha
		_touch([0,3], false)
		check(partial > 0 and partial < 1 and is_equal_approx(guide.track_alpha, partial),
			"A 30 ms tap preserves the exact release opacity")


func _cars() -> void:
	for x in [1, 4]:
		for drag in [false, true]:
			_begin()
			_advance(1.1)
			_stroke([[x,0], [x,1]] if drag else [[x,0]])
			var guide = board._onboarding
			check(guide.car_left > 0 and guide.track_alpha == 0 and board.attempt.history.is_empty()
				and board.selected_cell == Vector2i(-1,-1), "Car at x=%d, drag=%s explains without editing" % [x, drag])
			_advance(1.78)
			check(guide.car_left > 0 and guide.track_alpha == 0, "Car bubble exclusively owns its 1.8 s")
			_advance(0.04)
			check(guide.car_left <= 0, "Car bubble expires at 1.8 s")
			_independent()
	_begin()
	_advance(1.1)
	_stroke([[4,0]])
	check(board._onboarding.car_left > 0, "Car explanation is visible before drawing through it")
	_stroke([[4,0], [4,1], [3,1]])
	check(board.attempt.tracks.has("3,1") and board._onboarding.car_left <= 0,
		"Drawing a valid edge from a car clears the bubble without swallowing the edit")
	_begin()
	_advance(1.1)
	_stroke([[4,0]])
	_advance(0.5)
	_stroke([[4,0]])
	check(board.selected_cell == Vector2i(4,0) and board._onboarding.car_left <= 0,
		"Second tap during the bubble selects the rail under the car")
	_stroke([[4,0]])
	check(not board.attempt.tracks.has("4,0") and board._onboarding.car_left <= 0,
		"Third tap erases the selected rail without a new bubble")
	for pixels in [Vector2i(320, 568), Vector2i(390, 844)]:
		view.size = pixels
		for x in [1, 4]:
			_begin()
			if pixels.x == 320:
				board.fit(Rect2(0, 0, 320, 568))
			check(board.layout.compact == (pixels.x == 320), "Car input uses the requested layout")
			_advance(1.1)
			var car := Vector2i(x, 0)
			var point: Vector2 = board.cell_center(car) + Vector2.ONE * (board.layout.cell / 2.0 - 1)
			board._start_stroke(0, point)
			board._release_stroke(point)
			check(board._onboarding.car_left > 0 and board.selected_cell == Vector2i(-1, -1),
				"Whole car cell explains at the corner %s/%d" % [pixels, x])
			_advance(0.5)
			_stroke([[x,0], [x,1]])
			check(board._onboarding.car_left > 1.7 and board._feedback.is_empty() and board.attempt.history.is_empty(),
				"Repeated car drag explains again instead of suggesting erase")
			_advance(2.0)
			_stroke([[x,0]])
			check(board._onboarding.car_left > 1.7 and board.selected_cell == Vector2i(-1,-1)
				and board.attempt.history.is_empty(), "An expired bubble cannot silently select the car rail")
			_advance(1.75)
			_touch([x,0], true)
			_advance(0.15)
			_touch([x,0], false)
			check(board.selected_cell == car and board._onboarding.car_left <= 0,
				"Press while the bubble is visible selects even when release is later")
			_stroke([[x,0]])
			check(not board.attempt.tracks.has("%d,0" % x), "Selected car rail can still be erased")
			_independent()
	_begin()
	_stroke([[4,1]])
	_stroke([[1,0]])
	check(board.selected_cell == Vector2i(1,0) and board._onboarding.car_left == 0,
		"Selecting another rail first allows a direct switch to the car rail")


func _interruption() -> void:
	_begin()
	_advance(1.1)
	_stroke([[4,0]])
	board.set_active(false)
	_hidden("Menu immediately clears the car bubble")
	_advance(2.0)
	_hidden("Menu stays quiet")
	board.set_active(true)
	_advance(1.0)
	check(board._onboarding.track_alpha > 0, "Resume unfinished teaching")
	board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
	_hidden("Focus loss hides teaching")
	_advance(1.0)
	_hidden("Unfocused board remains quiet")
	board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	_advance(1.0)
	check(board._onboarding.track_alpha > 0, "Focus resumes teaching")
	board.fit(Rect2(0, 0, 389, 810))
	_hidden("Resizing immediately removes stale positioning")
	board.fit(SAFE)
	_stroke(DIRECT)
	_advance(0.2)
	board.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	_advance(6.0)
	_hidden("Background time cannot advance launch coaching")
	board.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
	_advance(0.1)
	_hidden("Background did not consume the remaining wait")
	_advance(0.6)
	check(board._onboarding.launch_alpha > 0 and not board._onboarding.launch_hand, "Resume the launch wait")
	_click("Hint")
	check(board._hint_note_visible(), "Ready route yields lantern text")
	_advance(5.0)
	_hidden("Launch coaching cannot overlap a lantern note")
	_independent()


func _held_pointer_interruption() -> void:
	for mouse in [false, true]:
		for pause in [false, true]:
			_begin()
			_advance(1.1)
			var press = InputEventMouseButton.new() if mouse else InputEventScreenTouch.new()
			if mouse:
				press.button_index = MOUSE_BUTTON_LEFT
			press.position = _point([4,1])
			press.pressed = true
			view.push_input(press, true)
			var label := "mouse=%s, pause=%s" % [mouse, pause]
			check(board._pointer == (-1 if mouse else 0), "Pointer owns the stroke: " + label)
			var suspend := Node.NOTIFICATION_APPLICATION_PAUSED if pause else Node.NOTIFICATION_APPLICATION_FOCUS_OUT
			var resume := Node.NOTIFICATION_APPLICATION_RESUMED if pause else Node.NOTIFICATION_APPLICATION_FOCUS_IN
			board.notification(suspend)
			check(board._pointer == board.NO_POINTER and board._touches.is_empty() and not board._touch_blocked
				and board._stroke.is_empty() and board.preview.is_empty(), "Standalone board drops the stroke: " + label)
			check(not board._guide_board.visible and not board._guide_hud.visible and not board.wechat_has_motion()
				and not board.is_processing(), "Suspended board hides both layers and rests: " + label)
			view.push_input(press, true)
			check(board._pointer == board.NO_POINTER and board._touches.is_empty(), "Ignore late down: " + label)
			_stroke(ONE_EDGE)
			_click("Trial")
			view.push_input(press, true)
			check(board.phase == "edit" and board.attempt.history.is_empty() and board._pointer == board.NO_POINTER
				and board._touches.is_empty() and not board.is_processing() and not board.wechat_has_motion(),
				"Background strokes, buttons and a new press are inert: " + label)
			board.notification(resume)
			_advance(0.3)
			check(board._onboarding.track_alpha == 1 and board._guide_board.visible and board._guide_hud.visible,
				"Coaching returns without a release event: " + label)
			press.pressed = false
			view.push_input(press, true)
			check(board.attempt.history.is_empty() and board.selected_cell == Vector2i(-1,-1),
				"A delayed release cannot edit or select the rail: " + label)
			_stroke(ONE_EDGE)
			check(board.attempt.history.size() == 1, "Next touch can draw normally: " + label)
			press.position = board.target("Undo").get_global_rect().get_center()
			press.pressed = true
			view.push_input(press, true)
			board.notification(suspend)
			board.notification(resume)
			press.pressed = false
			view.push_input(press, true)
			check(board.attempt.history.size() == 1, "Interrupted button release cannot undo: " + label)


func _multitouch_toolbar() -> void:
	for key in ["Undo", "Trial", "Hint"]:
		for button_first in [false, true]:
			for lift_first in [false, true]:
				var label := "%s button_first=%s lift_first=%s" % [key, button_first, lift_first]
				_begin(1, false, label)
				_advance(1.1)
				_stroke(ONE_EDGE)
				_advance(0.25)
				var tracks: Dictionary = board.attempt.tracks.duplicate()
				var button: Button = board.target(key)
				var tool := button.get_global_rect().get_center()
				var cell := _point([3,1])
				var first := tool if button_first else cell
				var second := cell if button_first else tool
				check(not button.disabled and board.attempt.history.size() == 1, "Live toolbar: " + label)
				_finger(first, 71, true)
				check(button.is_pressed() if button_first else board._pointer == 71, "First touch owns input: " + label)
				_finger(second, 83, true)
				check(board._touch_blocked and board._pointer == board.NO_POINTER and board.preview.is_empty()
					and not button.is_pressed(), "Second press cancels both targets: " + label)
				if lift_first:
					# WebKit can deliver an emulated click before the physical release.
					_click(key, true)
				_finger(first if lift_first else second, 71 if lift_first else 83, false)
				_finger(tool, 97, true)
				check(board._touch_blocked and not button.is_pressed(), "One finger still blocks the toolbar: " + label)
				_finger(tool, 97, false, true)
				_finger(second if lift_first else first, 83 if lift_first else 71, false)
				check(board.phase == "edit" and board.attempt.tracks == tracks and board.attempt.history.size() == 1
					and not board._gesture_paint.visible and board._touches.is_empty() and not board._touch_blocked,
					"Overlapping touches leave the edit intact: " + label)
				_independent()
				if lift_first:
					_stroke([[3,1], [2,1]])
					check(board.attempt.tracks.has("2,1") and board.attempt.history.size() == 2,
						"First single stroke after all releases commits: " + label)
				else:
					_finger(tool, 71, true)
					_finger(tool, 71, false)
					match key:
						"Undo": check(board.attempt.history.is_empty() and board.attempt.tracks == board.attempt.level.initial,
							"Single undo works with a reused touch ID: " + label)
						"Trial": check(board.phase == "run", "Single trial works: " + label)
						"Hint": check(board._gesture_paint.visible and board.attempt.gesture.total_used == 1,
							"Single hint spends exactly once: " + label)


func _blocked_guide() -> void:
	for reduced in [false, true]:
		for source in ["car", "grid", "launch"]:
			var label := "blocked-%s-%s" % [source, reduced]
			_begin(1, reduced, label)
			_advance(1.1)
			var guide = board._onboarding
			if source == "launch":
				_stroke(DIRECT)
				_advance(5.0)
				check(guide.launch_hand, label + " launch ready")
			if source == "car":
				_stroke([[4,0]])
				check(guide.car_left > 0, label + " car visible")
			var grid := _point([0,3])
			var button: Vector2 = board.target("Hint" if source == "car" else "Trial").get_global_rect().get_center()
			var first := button if source == "car" else grid
			var second := grid if source == "car" else button
			_finger(first, 7, true)
			_advance(.2)
			_hidden(label + " hidden before overlap")
			_finger(second, 8, true)
			_hidden(label + " no pop on second down")
			_advance(.25)
			_hidden(label + " hidden under both fingers")
			_finger(first, 7, false)
			_advance(.25)
			check(board._touch_blocked and not board._guide_board.visible and not board._guide_hud.visible,
				label + " partial lift stays hidden")
			_finger(second, 8, false, true)
			check(not board._touch_blocked and board.phase == "edit", label + " canceled last finger rearms")
			if source == "launch":
				check(guide.launch_hand and guide.launch_alpha == 1, label + " restores launch pose")
			elif reduced:
				check(guide.track_alpha == 1 and not board.is_processing(), label + " returns immediately at rest")
			else:
				check(guide.track_alpha == 0 and board.is_processing(), label + " wakes on final release")
				_advance(.11)
				check(is_equal_approx(guide.track_alpha, .5), label + " halfway")
				_advance(.11)
				check(is_equal_approx(guide.track_alpha, 1), label + " full")
			_independent()


func _held_through_completion() -> void:
	var hits := []
	var menu := func(): hits.append("menu")
	var receipt := func(_data): hits.append("receipt")
	board.menu_requested.connect(menu)
	board.continue_requested.connect(receipt)
	board.back_requested.connect(receipt)
	for pending in [false, true]:
		for first in ["run", "Settings", "Return", "held-Back", "held-Settings"]:
			var label := "completion-%s-%s" % [pending, first]
			_begin(1, true, label)
			_stroke(DIRECT)
			var path: String = board.attempt._path + ".tmp"
			if pending:
				check(DirAccess.make_dir_absolute(path) == OK, label + " isolate failed save")
			_click("Trial")
			var point := _point([0,3])
			hits.clear()
			var navigation: bool = first.begins_with("held-")
			if navigation:
				point = board.target(first.trim_prefix("held-")).get_global_rect().get_center()
			if first == "run" or navigation:
				_finger(point, 7, true)
			board.advance_trial(100)
			var phase := "pending_save" if pending else "result"
			check(board.phase == phase and board.target("Return").visible, label + " reached " + phase)
			var id: String = board.attempt.completion_id
			if pending:
				check(DirAccess.remove_absolute(path) == OK, label + " allow next retry")
			if not navigation:
				if first != "run":
					point = board.target(first).get_global_rect().get_center()
					_finger(point, 7, true)
				var key := "Settings" if first == "Return" else "Return"
				var other: Vector2 = board.target(key).get_global_rect().get_center()
				_finger(other, 8, true)
				check(board._touch_blocked and not board.target(key).is_pressed(), label + " blocks second button")
				_finger(other, 8, false)
			_finger(point, 7, false)
			check(hits.is_empty() and board.phase == phase and board.attempt.persisted_clear == (not pending)
				and not board._touch_blocked and board._touches.is_empty(), label + " no navigation or early retry")
			_finger(board.target("Return").get_global_rect().get_center(), 7, true)
			_finger(board.target("Return").get_global_rect().get_center(), 7, false)
			check(board.phase == "result" and board.attempt.persisted_clear and board.attempt.completion_id == id
				and hits == ([] if pending else ["receipt"]), label + " single retry or continuation succeeds once")
	# The physical lift can arrive while result navigation is disabled.
	for key in ["Settings", "Back"]:
		_begin(1, false, "ceremony-" + key)
		_stroke(DIRECT)
		_click("Trial")
		hits.clear()
		var button: Button = board.target(key)
		var point := button.get_global_rect().get_center()
		_finger(point, 7, true)
		board.advance_trial(100)
		check(button.disabled and board._touches.has(7), "Ceremony retains the physical owner of " + key)
		_finger(point, 7, false)
		board.motion._process(10.0)
		check(hits.is_empty() and not button.disabled, "Ceremony release is inert")
		_finger(point, 9, true)
		_finger(point, 9, false)
		check(hits == ["menu" if key == "Settings" else "receipt"], "First new touch works after ceremony: " + key)
	board.menu_requested.disconnect(menu)
	board.continue_requested.disconnect(receipt)
	board.back_requested.disconnect(receipt)


func _cancel_failure_return() -> void:
	for mode in ["outside", "drag", "jump", "cancel", "multi", "normal"]:
		_begin(1, false, "return-" + mode)
		_stroke(ONE_EDGE)
		_click("Trial")
		board.advance_trial(100)
		var trial: Button = board.target("Trial")
		var point := trial.get_global_rect().get_center()
		_finger(point, 7, true)
		check(board.phase == "edit" and board._returned_on_press, "Immediate return on press")
		if mode == "multi":
			_touch([0,3], true)
			_touch([0,3], false)
		if mode in ["drag", "jump"]:
			var drag := InputEventScreenDrag.new()
			drag.index = 7
			drag.position = _point([0,3])
			drag.relative = drag.position - point
			view.push_input(drag, true)
		_finger(_point([0,3]) if mode in ["outside", "drag"] else point, 7, false, mode == "cancel")
		check(board.phase == "edit" and not board._returned_on_press, mode + " clears return without restarting")
		if mode == "outside":
			trial.grab_focus()
			for down in [true, false]:
				var key := InputEventKey.new()
				key.keycode = KEY_ENTER
				key.pressed = down
				view.push_input(key, true)
		else:
			trial.pressed.emit()
		check(board.phase == "run", mode + " next activation succeeds")


func _mixed_press(point: Vector2, mouse: bool, down: bool) -> void:
	if not mouse:
		_finger(point, 0, down)
		return
	var event := InputEventMouseButton.new()
	event.device = 0
	event.button_index = MOUSE_BUTTON_LEFT
	event.position = point
	event.pressed = down
	view.push_input(event, true)


func _mixed_inputs() -> void:
	for mouse_first in [true, false]:
		for key in ["Undo", "Trial", "Hint"]:
			# A stale release from the other device must not finish a new button press.
			_begin(1, false, "resume-%s-%s" % [mouse_first, key])
			_stroke(ONE_EDGE)
			var button: Button = board.target(key)
			var point := button.get_global_rect().get_center()
			_mixed_press(point, mouse_first, true)
			board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
			board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
			_mixed_press(point, not mouse_first, true)
			_mixed_press(point, mouse_first, false)
			check(button.is_pressed() and board.phase == "edit" and board.attempt.history.size() == 1,
				"Late release cannot activate " + key)
			_independent()
			_mixed_press(_point([0,3]), not mouse_first, false)
			_independent()
			check(not button.is_pressed() and board.phase == "edit" and board.attempt.history.size() == 1,
				"Cancel the new owner without side effects")
			_finger(point, 9, true)
			_finger(point, 9, false)
			match key:
				"Undo": check(board.attempt.history.is_empty(), "Owner undoes")
				"Trial": check(board.phase == "run", "Owner launches")
				"Hint": check(board.attempt.gesture.total_used == 1, "Owner requests one hint")
			for button_first in [true, false]:
				var label := "mixed-%s-%s-%s" % [mouse_first, key, button_first]
				_begin(1, false, label)
				_stroke(ONE_EDGE)
				var tool: Vector2 = board.target(key).get_global_rect().get_center()
				var cell := _point([3,1])
				var first := tool if button_first else cell
				var second := cell if button_first else tool
				_mixed_press(first, mouse_first, true)
				_mixed_press(second, not mouse_first, true)
				check(board._touch_blocked and board._pointer == board.NO_POINTER
					and not board.target(key).is_pressed(), label + " cancels both")
				_mixed_press(second, not mouse_first, false)
				check(board._touch_blocked, label + " first still held")
				_mixed_press(first, mouse_first, false)
				check(not board._touch_blocked and board._touches.is_empty() and board.phase == "edit"
					and board.attempt.history.size() == 1, label + " no action")
				_independent()
				var undo: Vector2 = board.target("Undo").get_global_rect().get_center()
				_mixed_press(undo, mouse_first, true)
				_mixed_press(undo, mouse_first, false)
				check(board.attempt.history.is_empty(), label + " single undo works")


func _interrupted_emulation() -> void:
	_begin(1, false, "interrupted-emulation")
	_advance(1.1)
	var hint: Button = board.target("Hint")
	var point := hint.get_global_rect().get_center()
	var mouse := InputEventMouseButton.new()
	mouse.device = InputEvent.DEVICE_ID_EMULATION
	mouse.button_index = MOUSE_BUTTON_LEFT
	mouse.position = point
	_finger(point, 93, true)
	mouse.pressed = true
	view.push_input(mouse, true)
	board.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	board.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
	_finger(point, 98, true)
	mouse.pressed = false
	view.push_input(mouse, true)
	_finger(point, 93, false)
	check(hint.is_pressed() and not board._gesture_paint.visible, "Old emulated release cannot finish the new press")
	_finger(point, 98, false, true)
	_independent()
	_finger(point, 99, true)
	_click("Hint", true)
	check(board.attempt.gesture.total_used == 1, "Paired WebKit release still works before the physical lift")
	_finger(point, 99, false)
	check(board.attempt.gesture.total_used == 1 and board._touches.is_empty(), "Physical lift does not double spend")

	# Undoing the last edit disables the button before the touch-up arrives.
	for mouse_first in [false, true]:
		_begin(1, false, "emulated-undo-" + str(mouse_first))
		_stroke(ONE_EDGE)
		var undo: Button = board.target("Undo")
		var undo_at := undo.get_global_rect().get_center()
		mouse.position = undo_at
		mouse.pressed = true
		if mouse_first:
			view.push_input(mouse, true)
		_finger(undo_at, 7, true)
		if not mouse_first:
			view.push_input(mouse, true)
		mouse.pressed = false
		view.push_input(mouse, true)
		check(undo.disabled and board._touches.has(7) and board.attempt.history.is_empty(), "Paired undo consumes the last edit")
		_finger(undo_at, 7, false)
		_stroke(ONE_EDGE)
		_finger(undo_at, 8, true)
		check(undo.is_pressed(), "New touch can press re-enabled Undo")
		_finger(undo_at, 8, false)
		check(board.attempt.history.is_empty(), "First pure touch undoes the next edit")


func _held_failure_return() -> void:
	for key in ["Undo", "Trial", "Hint", "grid"]:
		for release_return_first in [false, true]:
			var label := "Held return, %s, return up first=%s" % [key, release_return_first]
			_begin(1, false, label)
			_stroke(ONE_EDGE)
			_click("Trial")
			_advance(9.0)
			check(board.phase == "failure", label + " starts in diagnosis")
			var back: Vector2 = board.target("Trial").get_global_rect().get_center()
			_finger(back, 7, true)
			check(board.phase == "edit", label + " returns immediately on press")
			var point: Vector2 = _point([3,1]) if key == "grid" else board.target(key).get_global_rect().get_center()
			_finger(point, 8, true)
			check(board._touch_blocked and board._pointer == board.NO_POINTER, label + " blocks the second finger")
			if release_return_first:
				_finger(back, 7, false)
			_finger(_point([2,1]) if key == "grid" else point, 8, false)
			if not release_return_first:
				_finger(back, 7, false)
			check(board.phase == "edit" and board.attempt.history.size() == 1 and board.attempt.tracks.has("3,1")
				and board._touches.is_empty() and not board._touch_blocked, label + " cannot edit or relaunch")
			_independent()
			_stroke([[3,1], [2,1]])
			check(board.attempt.history.size() == 2, label + " resumes drawing on the next stroke")


func _held_through_trial() -> void:
	for key in ["Undo", "Trial", "Hint"]:
		_begin(1, false, "trial-hold-" + key)
		_stroke(ONE_EDGE)
		_click("Trial")
		check(board.phase == "run", "Press during playback")
		_touch([3,1], true)
		_advance(9.0)
		check(board.phase == "failure" and board._pointer == board.NO_POINTER, "Playback ignores the resting finger")
		var point: Vector2 = board.target(key).get_global_rect().get_center()
		_finger(point, 1, true)
		_finger(point, 1, false)
		_touch([3,1], false)
		check(board.phase == "failure" and board.attempt.history.size() == 1 and board._touches.is_empty()
			and not board._touch_blocked, "Resting finger blocks the newly displayed " + key)
		_independent()
		_stroke([[3,1], [2,1]])
		check(board.phase == "edit" and board.attempt.history.size() == 2, "First stroke can repair the failed run")


func _rejection(reduced: bool) -> void:
	_begin(1, reduced)
	_advance(1.1)
	_stroke([[4,1], [4,2]])
	check(not board._feedback.is_empty() and board.attempt.history.is_empty(), "Closed exit rejects the opening stroke")
	_hidden("Rejection owns the footer before the first edit")
	_advance(1.79)
	check(not board._feedback.is_empty(), "Rejection remains for 1.8 seconds")
	_advance(0.11)
	check(board._feedback.is_empty() and board._onboarding.track_alpha > 0, "Drawing coach resumes after rejection")
	if reduced:
		check(not board.is_processing() and not board.wechat_has_motion(), "Recovered static drawing coach rests")
	_stroke(DIRECT)
	_advance(0.7)
	for stroke in [[[4,1], [4,2]], [[1,1], [2,1]]]:
		_stroke(stroke)
		check(not board._feedback.is_empty() and board.attempt.history.size() == 1, "Invalid branch keeps successful route")
		_hidden("Rejection temporarily replaces launch coaching")
		# Cross the whole timeout in one frame as well as in normal frame steps.
		if reduced:
			board._process(1.9)
		else:
			_advance(1.9)
		check(board._feedback.is_empty() and board._onboarding.launch_alpha > 0 and not board._onboarding.launch_hand,
			"Launch paper resumes without spending rejected time")
	_advance(3.54)
	check(not board._onboarding.launch_hand, "Hand still waits before 4.5 visible seconds")
	_advance(0.12)
	check(board._onboarding.launch_hand, "Hand resumes after 4.5 seconds of eligible time")
	_independent()


func _dismiss_ready_hint(reduced: bool) -> void:
	_begin(1, reduced, "ready")
	_stroke(DIRECT)
	_advance(0.7)
	_click("Hint")
	check(board._hint_note_visible() and board._gesture_copy == "路线已排好，点试运行试试", "Ready route shows actual hint text")
	await process_frame
	await process_frame
	var draws := [0]
	var count_draw := func(): draws[0] += 1
	board._guide_hud.draw.connect(count_draw)
	_tap_blank()
	check(board._gesture_copy.is_empty() and not board._hint_note_visible() and not board.target("HintClose").visible
		and board._onboarding.launch_alpha > 0 and board._guide_hud.visible and board.is_processing(),
		"Blank tap immediately restores launch paper and its remaining clock")
	await process_frame
	await process_frame
	board._guide_hud.draw.disconnect(count_draw)
	check(draws[0] > 0, "Dismissal actually paints the launch HUD")
	_independent()


func _failure() -> void:
	_begin()
	_advance(1.1)
	_click("Trial")
	_advance(5.0)
	check(board.phase == "failure", "Trial with the original gap reaches diagnosis")
	_hidden("Diagnosis owns the board")
	_click("Trial")
	_stroke(DIRECT)
	_advance(5.0)
	check(board.phase == "edit" and Model.simulate(board.attempt.level, board.attempt.tracks).status == "success",
		"Player can fix the gap after diagnosis")
	_hidden("Even an early trial retires the launch cue")
	_independent()


func _launch() -> void:
	_begin()
	_advance(1.1)
	_stroke(DIRECT)
	var guide = board._onboarding
	check(Model.simulate(board.attempt.level, board.attempt.tracks).status == "success", "Direct route works")
	_advance(0.38)
	_hidden("Launch bubble waits 0.4 s")
	_advance(0.06)
	check(guide.launch_alpha > 0 and not guide.launch_hand, "Launch bubble appears after 0.4 s")
	_advance(4.04)
	check(guide.launch_alpha > 0 and not guide.launch_hand, "No hand before 4.5 s")
	_advance(0.06)
	check(guide.launch_hand, "Hand joins after 4.5 s")
	_stroke([[3,1]])
	_stroke([[3,1]])
	check(Model.simulate(board.attempt.level, board.attempt.tracks).status != "success", "Double tap disconnects route")
	_hidden("Disconnection immediately clears launch coaching")
	_click("Undo")
	_advance(0.38)
	_hidden("Restoring the route starts a fresh wait")
	_advance(0.06)
	check(guide.launch_alpha > 0 and not guide.launch_hand, "Reconnect restores the bubble only")
	_click("Trial")
	check(board.phase == "run", "Trial button starts playback")
	_hidden("Trial dismisses all coaching")
	_click("Review0")
	_click("Undo")
	_stroke(DETOUR)
	_advance(5.0)
	check(board.phase == "edit" and board.attempt.tracks.has("3,0")
		and Model.simulate(board.attempt.level, board.attempt.tracks).status == "success", "Reconnected via detour")
	_hidden("Trial permanently retires launch coaching, even through undo")
	_independent()
	board.restart()
	_stroke(DETOUR)
	_advance(0.38)
	_hidden("Detour also waits 0.4 s")
	_advance(0.06)
	check(board._onboarding.launch_alpha > 0 and not board._onboarding.launch_hand,
		"Restart restores launch teaching for a non-reference solution")


func _undo_restart() -> void:
	_begin()
	var original: String = board.attempt.attempt_id
	_stroke(DIRECT)
	_click("Trial")
	_click("Review0")
	board.restart()
	var middle: String = board.attempt.attempt_id
	_stroke(DETOUR)
	board.restart()
	_click("Undo")
	_advance(0.7)
	check(board.attempt.attempt_id == middle and board._onboarding.launch_alpha > 0,
		"Undo second restart restores the unlaunched detour")
	_click("Undo")
	_advance(1.2)
	_hidden("Undo detour cannot revive its retired track coach")
	_click("Undo")
	_advance(5.0)
	check(board.attempt.attempt_id == original and Model.simulate(board.attempt.level, board.attempt.tracks).status == "success",
		"Undo restart restores the original successful route")
	_hidden("Original trial remains retired through two restarts")
	_click("Undo")
	_advance(1.2)
	check(board.attempt.tracks == board.attempt.level.initial, "Undo original stroke")
	_hidden("Original drawing coach remains retired")
	_independent()


func _reduced() -> void:
	_begin(1, true)
	_advance(1.0)
	check(board._onboarding.track_alpha > 0 and not board.wechat_has_motion(), "Static track teaching rests at 0 Hz")
	_stroke([[1,0]])
	check(board._onboarding.car_left > 0 and board.wechat_has_motion(), "Car timer wakes reduced board")
	_advance(2.5)
	check(board._onboarding.car_left <= 0 and not board.wechat_has_motion(), "Car timer settles at 0 Hz")
	_stroke(DIRECT)
	_advance(0.7)
	check(board._onboarding.launch_alpha > 0 and board.wechat_has_motion(), "Reduced board still waits for launch hand")
	_advance(4.0)
	check(board._onboarding.launch_hand and not board.wechat_has_motion(), "Static launch hand rests at 0 Hz")
	_independent()


func _other_level() -> void:
	_begin(2)
	_advance(5.5)
	check(board._onboarding == null and board.note_lines()[0] == "横竖划格子铺轨，点一下再划就能拆。",
		"C02 keeps its original editing copy and no tutorial")
	_stroke([[0,0], [1,1]])
	_advance(1.9)
	check(not board._feedback.is_empty() and board._feedback_time == 0, "C02 keeps persistent edit errors")


func _first_clear() -> void:
	_begin(1, true, "clear")
	_advance(1.0)
	_stroke(DETOUR)
	_advance(5.0)
	_click("Trial")
	_advance(10.0)
	var saved = Attempt.open(sandbox.get_current_dir().path_join("clear"), 1)
	check(saved.completed and saved.persisted_clear and not saved.first_outcome.get("assisted", true)
		and saved.gesture.total_used == 0, "Real detour clear persists independently")
	board.begin(saved)
	check(board._onboarding == null, "Restoring a completed C01 skips teaching")
	check(saved.consume_receipt(saved.completion_id), "Consume the persisted victory before replay")
	var replay = Attempt.open(sandbox.get_current_dir().path_join("clear"), 1)
	check(replay.completed and replay.receipt_consumed, "Map sees a signed off C01")
	replay.begin_replay()
	board.begin(replay)
	check(not replay.completed and replay.route_cleared and board._onboarding == null
		and board.note_lines()[0] == "横竖划格子铺轨，点一下再划就能拆。", "Map replay uses the regular footer with no teaching")
	board.begin(saved)
	board.restart()
	check(not saved.completed and saved.route_cleared and board._onboarding == null
		and board.note_lines()[0] == "横竖划格子铺轨，点一下再划就能拆。", "Menu restart of a cleared C01 skips teaching")


func _tap_blank() -> void:
	for pressed in [true, false]:
		var touch := InputEventScreenTouch.new()
		touch.position = board.canvas_point(Vector2(200, 120))
		touch.pressed = pressed
		view.push_input(touch, true)


func _car_to_lantern(reduced: bool, mouse: bool) -> void:
	var label := "car-lamp reduced=%s mouse=%s" % [reduced, mouse]
	_begin(1, reduced, label)
	_advance(1.1)
	var guide = board._onboarding
	for cancel in [true, false]:
		_stroke([[4,0]])
		await process_frame
		check(guide.car_left > 0 and board._guide_hud.visible, label + " shows the car paper")
		var event: InputEvent = InputEventMouseButton.new() if mouse else InputEventScreenTouch.new()
		if mouse:
			event.button_index = MOUSE_BUTTON_LEFT
		event.position = board.target("Hint").get_global_rect().get_center()
		event.pressed = true
		view.push_input(event, true)
		for frame in 7:
			check(guide.car_left == 0 and guide.track_alpha == 0 and not board._guide_board.visible
				and not board._guide_hud.visible and not board._gesture_paint.visible
				and board.attempt.gesture.total_used == 0, "%s hides both coaches on hold frame %d" % [label, frame])
			await process_frame
		event.pressed = false
		if cancel:
			event.position = Vector2(5, 5)
		view.push_input(event, true)
		if cancel:
			await process_frame
			check(guide.track_alpha == 1 and not board._gesture_paint.visible, label + " recovers after release outside")
			_independent()
		else:
			for frame in 3:
				check(board._gesture_paint.visible and not board._guide_board.visible and not board._guide_hud.visible
					and board.attempt.gesture.total_used == 1, "%s shows only the lantern on release frame %d" % [label, frame])
				await process_frame


func _interrupt_lantern(reduced: bool, action: String) -> void:
	var label := "lamp-%s-%s" % [action, reduced]
	_begin(1, reduced, label)
	_advance(1.1)
	var guide = board._onboarding
	check(guide.track_alpha == 1, label + " starts fully visible")
	if action == "cancel":
		_stroke([[4,0]])
		check(guide.car_left > 0, "Car bubble precedes the hint")
	_click("Hint")
	await process_frame
	await process_frame
	check(board._gesture_paint.visible and guide.track_alpha == 0 and guide.car_left == 0,
		label + " lantern owns the board")
	var draws := [0, 0]
	var count_board := func(): draws[0] += 1
	var count_hud := func(): draws[1] += 1
	board._guide_board.draw.connect(count_board)
	board._guide_hud.draw.connect(count_hud)
	if action == "blank":
		_tap_blank()
	else:
		_touch([4,1] if action == "draw" else [0,3], true)
		check(board._pointer == 0 and not board._gesture_paint.visible, label + " first press owns the stroke")
		for ms in [0, 10, 20, 30, 40, 50]:
			if ms > 0:
				board._process(0.01)
			check(guide.track_alpha == 0 and not board._guide_board.visible and not board._guide_hud.visible,
				"%s stays hidden at %d ms" % [label, ms])
		if reduced:
			await process_frame
			await process_frame
			check(draws == [0, 0], label + " never paints the coach under the finger")
		if action == "draw":
			_stroke(ONE_EDGE, true)
		else:
			_touch([0,3], false)
	if action == "draw":
		_advance(0.5)
		check(board.attempt.tracks.has("3,1") and board.attempt.history.size() == 1
			and guide.track_alpha == 0, label + " commits and retires coaching")
	else:
		check(board.attempt.history.is_empty() and not board._gesture_paint.visible, label + " closes without editing")
		for step in 3:
			if step > 0:
				_advance(0.11)
			check(is_equal_approx(guide.track_alpha, 1.0 if reduced else step * 0.5),
				"%s restores at %d ms" % [label, step * 110])
	check(board.attempt.gesture.total_used == 1, label + " spends only one hint")
	if reduced:
		for frame in 40:
			await process_frame
		check(draws == ([0, 0] if action == "draw" else [1, 1]) and not board.is_processing()
			and not board.wechat_has_motion(), label + " draws only the returning static layers, then rests")
	board._guide_board.draw.disconnect(count_board)
	board._guide_hud.draw.disconnect(count_hud)


func _lantern() -> void:
	_begin(1, false, "lamp")
	_advance(1.1)
	_stroke([[4,0]])
	_independent()
	_click("Hint")
	check(board._gesture_paint.visible and board.attempt.gesture.total_used == 1, "Only explicit lantern spends one hint")
	_hidden("Lantern replaces the car bubble immediately")
	_advance(1.0)
	_hidden("Teaching does not overlap the lantern hand")
	_touch([4,1], true)
	check(not board._gesture_paint.visible and board._pointer != board.NO_POINTER, "First grid touch interrupts the lamp and owns the stroke")
	_stroke(ONE_EDGE, true)
	check(board.attempt.history.size() == 1 and board.attempt.tracks.has("3,1")
		and board.attempt.gesture.total_used == 1, "Interrupting touch lays rail without a second press or charge")
