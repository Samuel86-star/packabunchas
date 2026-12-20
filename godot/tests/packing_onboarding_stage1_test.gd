extends SceneTree
## Signed onboarding stage-one interaction contracts. Uses isolated saves only.
const Board := preload("res://scenes/packing/packing_board.tscn")
const Attempt := preload("res://scenes/packing/packing_attempt.gd")
const Support := preload("res://tests/packing_test_support.gd")
const InputTest := preload("res://tests/home_interaction_test.gd")

# Only application-wide notifications reach this sibling. Board-only interruption
# fixtures must still run all assertions and never count as environment events.
class FocusMonitor extends Node:
	signal changed(focused: bool)

	func _notification(what: int) -> void:
		if what == NOTIFICATION_APPLICATION_FOCUS_OUT or what == NOTIFICATION_APPLICATION_FOCUS_IN:
			changed.emit(what == NOTIFICATION_APPLICATION_FOCUS_IN)


var failures: Array[String] = []
var capture := ""
var fixture_root := "/tmp/packing-onboarding-stage1-%d" % OS.get_process_id()
var fixture_serial := 0
var view: SubViewport
var board: Control


func _initialize() -> void:
	call_deferred("_run")


func check(value: bool, message: String) -> void:
	if not value:
		failures.append(message)
		print("FAIL: ", message)


func _begin(id: int, reduced := false) -> RefCounted:
	fixture_serial += 1
	var state := Attempt.new(fixture_root.path_join("%d.cfg" % fixture_serial), id)
	board.begin(state)
	board.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
	board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	board.fit(Rect2(Vector2.ZERO, Vector2(view.size)), 1.0)
	board.set_active(true)
	board.set_reduced_motion(reduced)
	return state


func _grab(index: int) -> Vector2:
	var bounds: Rect2 = board.piece_bounds(index)
	var shape: Array = board.attempt.shape(index, board.attempt.poses[index].z)
	var cell: float = bounds.size.x / board._piece_extent(index).x
	return bounds.position + (Vector2(shape.front()) + Vector2.ONE * 0.5) * cell


func _tap(at: Vector2) -> void:
	InputTest.mouse(view, at, true)
	InputTest.mouse(view, at, false)


func _button(key: StringName) -> void:
	var button := board.get_node(NodePath(key)) as Button
	_tap(button.get_global_rect().get_center())


func _drag_to(index: int, cell: Vector2i) -> void:
	var shape: Array = board.attempt.shape(index, board.attempt.poses[index].z)
	var anchor := Vector2(shape.front()) + Vector2.ONE * 0.5
	var end: Vector2 = board.cell_center(cell) + (anchor - Vector2.ONE * 0.5) * board._cell()
	var start := _grab(index)
	InputTest.mouse(view, start, true)
	var motion := InputEventMouseMotion.new()
	motion.position = end
	motion.relative = end - start
	motion.button_mask = MOUSE_BUTTON_MASK_LEFT
	view.push_input(motion, true)
	InputTest.mouse(view, end, false)


func _finish_feedback() -> void:
	var motion := board.get_node("FeedbackMotion") as AnimationPlayer
	if motion.is_playing():
		motion.advance(1.0)
	elif board._blocked_left > 0.0:
		board._process(0.51)


func _piece_id(index: int) -> String:
	return str(board.attempt.level.pieces[index].id)


func _former_rotate_hit(index: int) -> Rect2:
	# Independent geometric witness for the control position used by P02–P30.
	var body := board.piece_bounds(index) as Rect2
	var half := maxf(22.0 * board._unit, maxf(board._minimum_hit.x, board._minimum_hit.y) * 0.5)
	var center := Vector2(body.get_center().x, body.position.y - half - 2.0 * board._unit)
	return Rect2(center - Vector2.ONE * half, Vector2.ONE * half * 2.0)


func _p01_no_rotation_target(index: int, phase: String) -> void:
	var state = board.attempt
	var label := "P01 %s %s" % [_piece_id(index), phase]
	_tap(_grab(index))
	var control := board.get_node("Rotate") as Button
	check(board.selected == index, label + " remains selectable")
	check(not control.visible and control.disabled and not control.is_visible_in_tree(), label + " has no visible or accessible rotation target")
	check(board._rotate_layout(index).is_empty(), label + " owns no rotation layout or hit rectangle")
	var spec: Dictionary = board._gesture_spec({"type": "rotate", "id": _piece_id(index)})
	check(not spec.has("control_rect") and not board._gesture_can_present({"type": "rotate", "id": _piece_id(index)}),
		label + " has no hand guide to an unavailable knob")
	var before: Array = state.poses.duplicate()
	var history: int = state.history.size()
	_tap(_former_rotate_hit(index).get_center())
	check(state.poses == before and state.history.size() == history, label + " former knob position cannot rotate or record a move")
	board._rotate()
	check(state.poses == before and state.history.size() == history, label + " hidden action guard rejects rotation")


func _p01_rotation_exception() -> void:
	for index in 3:
		_begin(1)
		_p01_no_rotation_target(index, "pocket")
		var witness: Dictionary = Support.cases()[0].witness[index]
		_drag_to(index, Vector2i(int(witness.x), int(witness.y)))
		_finish_feedback()
		check(board.attempt.poses[index].x >= 0, "P01 drag still boards " + _piece_id(index))
		_p01_no_rotation_target(index, "aboard")
		_button(&"Undo")
		_finish_feedback()
		check(board.attempt.poses[index].x < 0, "P01 undo still returns " + _piece_id(index))
		_p01_no_rotation_target(index, "after undo")


func _p01_play_recovery_and_hint() -> void:
	var state := _begin(1)
	_drag_to(0, Vector2i(1, 0))
	_finish_feedback()
	check(state.poses[0] == Vector3i(1, 0, 0), "P01 permits a legal centre placement")
	var history: int = state.history.size()
	_drag_to(1, Vector2i(1, 0))
	check(state.history.size() == history and state.poses[1].x < 0 and board._feedback == board.Feedback.BLOCKED,
		"P01 overlap is rejected without a new undo record")
	_finish_feedback()
	_button(&"Hint")
	check(not board._hint_step.is_empty() and board._hint_step.get("type") != "rotate" and board._gesture_paint.visible,
		"P01 off-route hint presents a usable non-rotation action")
	check(state.gesture.total_used == 1, "P01 first valid hint charges exactly once")
	var writes: int = state.gesture_write_count
	_button(&"Hint")
	check(state.gesture.total_used == 1 and state.gesture_write_count == writes, "P01 replay is free")
	_drag_to(0, Vector2i(0, 0))
	_finish_feedback()
	_drag_to(1, Vector2i(2, 0))
	_finish_feedback()
	check(state.placed_count() == 2, "P01 allows readjustment after a rejected drop and a hint")
	_drag_to(2, Vector2i(0, 2))
	check(state.is_full() and state.persisted_clear and board._taking_off, "P01 drag-only completion keeps durable clear and takeoff")
	_expect_pickup_idle("P01 takeoff")


func _p01_reachable_hint_layouts() -> void:
	var checked_states := 0
	var state := _begin(1)
	var square_slots: Array[Vector3i] = [Vector3i(-1, -1, 0)]
	for y in 2:
		for x in 3:
			square_slots.append(Vector3i(x, y, 0))
	var strip_slots: Array[Vector3i] = [Vector3i(-1, -1, 0), Vector3i(0, 0, 0), Vector3i(0, 1, 0), Vector3i(0, 2, 0)]
	for a in square_slots:
		for b in square_slots:
			for c in strip_slots:
				var poses: Array[Vector3i] = [a, b, c]
				if not state._valid_layout(poses) or poses.all(func(pose): return pose.x >= 0):
					continue
				state.poses.assign(poses)
				checked_states += 1
				var ready: Dictionary = state.gesture_preflight()
				if not ready.get("ok", false):
					check(ready.get("reason") == "finish", "P01 reachable layout only withholds hints at the protected ending")
					continue
				check(ready.action.get("type") != "rotate", "P01 reachable hint never requires a hidden rotation")
				board.begin(state)
				board._update_tools()
				check(board._gesture_can_present(ready.action), "P01 reachable hint has real source and destination geometry")
	check(checked_states == 36, "P01 audit covers all 36 legal non-full drag-only layouts")
	print("P01 reachable hint layouts: ", checked_states)


func _pickup_piece() -> int:
	var value = board.get("_pickup_piece")
	return int(value) if value != null else -2


func _pickup_progress() -> float:
	var value = board.get("_pickup_progress")
	return float(value) if value != null else -1.0


func _pickup_running() -> bool:
	var tween = board.get("_pickup_tween")
	return tween is Tween and tween.is_running()


func _trace_pickup(label: String) -> void:
	print("Pickup ", label, " frame=", Engine.get_process_frames(), " dt=", root.get_process_delta_time(),
		" focus=", board._gesture_focused, " drag=", board._drag, " piece=", _pickup_piece(),
		" progress=", _pickup_progress(), " offset=", board._pickup_offset)


func _cleanup_fixtures() -> void:
	for name in DirAccess.get_files_at(fixture_root):
		DirAccess.remove_absolute(fixture_root.path_join(name))
	DirAccess.remove_absolute(fixture_root)


func _application_focus_changed(focused: bool) -> void:
	_trace_pickup("application focus=" + str(focused))
	if not focused and (board._drag >= 0 or _pickup_piece() >= 0):
		printerr("ENVIRONMENT: application focus interrupted the pickup fixture")
		_cleanup_fixtures()
		quit(2 if failures.is_empty() else 1)


func _expect_pickup_idle(label: String) -> void:
	check(_pickup_piece() == -1 and _pickup_progress() == 0.0, label + ": pickup owner and progress reset")
	var offset = board.get("_pickup_offset")
	check(offset is Vector2 and offset == Vector2.ZERO, label + ": visual offset returns to zero")
	check(board.get("_pickup_tween") == null, label + ": no pickup tween keeps running")


func _motion_to(at: Vector2) -> void:
	var motion := InputEventMouseMotion.new()
	motion.position = at
	motion.button_mask = MOUSE_BUTTON_MASK_LEFT
	view.push_input(motion, true)


func _pickup_near_zero() -> void:
	_begin(1)
	var at := _grab(0)
	for residual in [0.0000074882, 0.000001]:
		InputTest.mouse(view, at, true)
		# Simulate the last nonzero return sample. The smaller offset is
		# itself within Vector2's approximate equality tolerance.
		board._pickup_progress = 0.5
		board._pickup_progress = residual
		check(_pickup_piece() == 0 and _pickup_progress() == residual and board._pickup_offset != Vector2.ZERO,
			"Near-zero fixture starts with a real owner and displacement")
		InputTest.mouse(view, at, false)
		_expect_pickup_idle("Near-zero release %.10f" % residual)


# Sample after the pickup tween on the same clock. SceneTree timers fire
# before tweens and can consume the entire interval on the startup frame.
func _pickup_interval(seconds: float) -> Signal:
	return create_tween().tween_interval(seconds).finished


func _pickup_press_and_drag() -> void:
	var state := _begin(1)
	var original_bounds: Rect2 = board.piece_bounds(0)
	var original_poses: Array = state.poses.duplicate()
	var original_writes: int = state.gesture_write_count
	InputTest.mouse(view, _grab(0), true)
	_trace_pickup("press")
	var original_grip: Vector2 = board._grip
	check(_pickup_piece() == 0 and _pickup_progress() >= 0.0, "Press starts pickup immediately without a delayed input gate")
	check(board.piece_bounds(0).is_equal_approx(original_bounds) and state.poses == original_poses and state.history.is_empty(),
		"Pickup leaves real bounds, poses and undo history untouched")
	check(state.gesture_write_count == original_writes and state.gesture.total_used == 0, "Pickup performs no save or hint accounting")
	await _pickup_interval(0.14)
	_trace_pickup("held")
	var held_offset = board.get("_pickup_offset")
	check(is_equal_approx(_pickup_progress(), 1.0), "Pickup reaches one stable held pose")
	check(held_offset is Vector2 and held_offset.y >= -4.0 * board._unit and held_offset.y <= -2.0 * board._unit,
		"Pickup lift stays within the approved small phone range")
	check(board.piece_bounds(0).is_equal_approx(original_bounds) and board._grip == original_grip,
		"Visual lift never changes hit geometry or grab offset")
	var stable_offset = held_offset
	await _pickup_interval(0.14)
	check(board.get("_pickup_offset") == stable_offset and not _pickup_running(), "Holding is static and owns no looping tween")
	var destination: Vector2 = board.cell_center(Vector2i(0, 0)) + Vector2(board.attempt.shape(0, 0).front()) * board._cell()
	_motion_to(destination)
	check(board._moving, "Real drag threshold still starts movement")
	var drag_offset = board.get("_pickup_offset")
	_motion_to(destination + Vector2(2, 0))
	check(board.get("_pickup_offset") == drag_offset and board._grip == original_grip,
		"Dragging freezes the existing lift instead of adding follow distance")
	InputTest.mouse(view, destination, false)
	_expect_pickup_idle("Legal placement hands back to existing settle feedback")
	check(state.poses[0] == Vector3i(0, 0, 0) and state.history.size() == 1, "Pickup drag commits exactly the original legal move")

	var history: int = state.history.size()
	InputTest.mouse(view, _grab(1), true)
	await _pickup_interval(0.05)
	InputTest.mouse(view, _grab(1), false)
	await _pickup_interval(0.14)
	_expect_pickup_idle("Quick tap release")
	check(board.selected == 1 and state.history.size() == history and state.poses[1].z == 0,
		"Quick tap retains legal selection without rotating or recording")

	InputTest.mouse(view, _grab(1), true)
	InputTest.mouse(view, _grab(1), false)
	_expect_pickup_idle("Same-frame press and release")
	InputTest.mouse(view, _grab(1), true)
	await _pickup_interval(0.14)
	InputTest.mouse(view, _grab(1), false)
	await _pickup_interval(0.03)
	InputTest.mouse(view, _grab(1), true)
	await _pickup_interval(0.14)
	check(_pickup_piece() == 1 and is_equal_approx(_pickup_progress(), 1.0), "Repress during return owns the newest animation")
	InputTest.mouse(view, _grab(1), false)
	await _pickup_interval(0.14)
	_expect_pickup_idle("Repressed partner releases cleanly")

	InputTest.mouse(view, _grab(0), true)
	await _pickup_interval(0.02)
	InputTest.mouse(view, _grab(1), true)
	check(_pickup_piece() == 1, "Fast partner switch has only one pickup owner")
	InputTest.mouse(view, _grab(1), false)
	await _pickup_interval(0.14)
	_expect_pickup_idle("Fast partner switch leaves neither partner floating")

	InputTest.mouse(view, _grab(0), true)
	await _pickup_interval(0.03)
	check(board._drag == 0 and _pickup_piece() == 0, "Focus loss fixture interrupts an active press")
	board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
	_trace_pickup("explicit focus loss")
	_expect_pickup_idle("Focus loss")
	check(board._drag < 0, "Focus loss cancels the stale touch owner")
	InputTest.mouse(view, _grab(0), false)
	board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	_expect_pickup_idle("Focus recovery does not replay pickup")

	InputTest.mouse(view, _grab(0), true)
	await _pickup_interval(0.03)
	board.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	_expect_pickup_idle("Application pause")
	InputTest.mouse(view, _grab(0), false)
	board.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
	_expect_pickup_idle("Application resume does not replay pickup")

	InputTest.mouse(view, _grab(0), true)
	await _pickup_interval(0.03)
	board.set_active(false)
	_expect_pickup_idle("Menu deactivation")
	InputTest.mouse(view, _grab(0), false)
	board.set_active(true)
	InputTest.mouse(view, _grab(0), true)
	await _pickup_interval(0.03)
	board.fit(Rect2(Vector2.ZERO, Vector2(view.size)), 1.0)
	_expect_pickup_idle("Resize and safe-area relayout")
	InputTest.mouse(view, _grab(0), false)
	InputTest.mouse(view, _grab(0), true)
	await _pickup_interval(0.03)
	board.restart()
	_expect_pickup_idle("Restart")
	InputTest.mouse(view, _grab(0), false)
	InputTest.mouse(view, _grab(0), true)
	await _pickup_interval(0.03)
	board.begin(Attempt.new("", 2))
	_expect_pickup_idle("Next level begin")
	check(board.selected < 0, "Next level inherits no selected partner")
	InputTest.mouse(view, _grab(0), false)


func _pickup_cancel_reduced_and_paging() -> void:
	var state := _begin(1)
	var at := _grab(0)
	var touch := InputEventScreenTouch.new()
	touch.position = at
	touch.pressed = true
	view.push_input(touch, true)
	await _pickup_interval(0.06)
	var cancel := InputEventScreenTouch.new()
	cancel.position = at
	cancel.pressed = false
	cancel.canceled = true
	view.push_input(cancel, true)
	await _pickup_interval(0.14)
	_expect_pickup_idle("Canceled touch")
	check(state.poses[0].x < 0 and state.history.is_empty(), "Canceled touch does not edit the puzzle")

	state = _begin(1, true)
	InputTest.mouse(view, _grab(0), true)
	await _pickup_interval(0.03)
	var reduced_offset = board.get("_pickup_offset")
	check(_pickup_piece() == 0 and is_equal_approx(_pickup_progress(), 1.0), "Reduced motion keeps a stable pressed state")
	check(reduced_offset is Vector2 and reduced_offset.is_equal_approx(Vector2.ZERO), "Reduced motion has zero pickup displacement")
	check(not _pickup_running(), "Reduced motion creates no movement tween")
	InputTest.mouse(view, _grab(0), false)
	_expect_pickup_idle("Reduced-motion release")

	state = _begin(9)
	InputTest.mouse(view, _grab(0), true)
	await _pickup_interval(0.04)
	InputTest.mouse(view, _grab(0), false)
	board._turn_page(1)
	_expect_pickup_idle("Page transition")
	check(board._page == 1 and state.history.is_empty(), "Paging keeps its original model behavior")


func _pickup_fixed_heavy_and_rebound() -> void:
	var state := _begin(5)
	var fixed_bounds: Rect2 = board.piece_bounds(0)
	InputTest.mouse(view, _grab(0), true)
	_expect_pickup_idle("Fixed partner press")
	check(board._drag < 0 and board.selected < 0, "Fixed partner never suggests pickup")
	_motion_to(_grab(0) + Vector2(16, 0))
	check(board._constraint_piece == 0 and board._constraint_tween != null and board.wechat_has_motion(),
		"The rail responds without starting a drag")
	board._constraint_tween.custom_step(0.04)
	check(board._constraint_shift() > 1.0 and board._constraint_shift() <= 2.0
		and board.piece_bounds(0) == fixed_bounds and not board._moving, "Rail shake only offsets paint")
	board._constraint_tween.custom_step(0.08)
	check(board._constraint_shift() < 0.0, "Rail springs back in the opposite direction")
	InputTest.mouse(view, _grab(0), false)
	InputTest.mouse(view, _grab(1), true)
	await _pickup_interval(0.14)
	check(_pickup_piece() == 1 and is_equal_approx(_pickup_progress(), 1.0), "Movable heavy partner lifts like an ordinary partner")
	check(board._constraint_piece == 1 and not board.get_node("Rotate").visible
		and not is_zero_approx(board._constraint_shift()), "Heavy pickup shakes the bubble but grants no local rotation")
	var placement: Dictionary = Support.cases()[4].witness[0]
	var destination: Vector2 = board.cell_center(Vector2i(int(placement.x), int(placement.y))) + Vector2(board.attempt.shape(1, state.poses[1].z).front()) * board._cell()
	_motion_to(destination)
	check(board._moving and board._constraint_piece == -1 and board._constraint_tween == null
		and board._rule_tip_piece == -1 and board._rule_tip_left == 0.0,
		"The refusal and rule bubble disappear at drag start, before release")
	InputTest.mouse(view, destination, false)
	_expect_pickup_idle("Heavy legal placement")
	check(state.poses[1].x >= 0 and not board.get_node("Rotate").visible, "Heavy drag remains legal without a new rotation ability")
	_tap(_grab(1))
	check(board._rule_tip_copy == board.HEAVY_IN_BAY_TIP_COPY, "In-bay heavy partner explains drag and cabin turn")
	_drag_to(1, Vector2i(3, 0))
	_finish_feedback()
	if state.poses[1].x >= 0:
		_tap(_grab(1))
		check(board._rule_tip_copy == board.HEAVY_OUT_BAY_TIP_COPY, "Out-of-bay heavy partner explains dragging into the turn bay")
	for reduced in [false, true]:
		_begin(5, reduced)
		for index in [0, 1]:
			_tap(_grab(index))
			check(board._constraint_piece == index, "Both restrictions keep their own tap feedback")
			var response: Tween = board._constraint_tween
			response.custom_step(0.06)
			check(is_zero_approx(board._constraint_shift()) == reduced, "Reduced mode keeps feedback stationary")
			response.custom_step(1.0)
			check(board._constraint_piece < 0 and board._constraint_tween == null,
				"Refusal fades out and releases its animation")
			check(board._rule_tip_piece == index and board._rule_tip_bubble_rect().has_area(),
				"Causal rule bubble remains scheduled after the short physical shake")
			if index == 1:
				check(board._rule_tip_delay > 0.0, "Heavy text bubble waits until the 0.60s refusal icon fades out")
				board._advance_rule_tip(0.65)
				var heavy_box: Rect2 = board._rule_tip_bubble_rect()
				check(board._rule_tip_delay == 0.0 and heavy_box.end.y <= board.piece_bounds(1).position.y
					and not heavy_box.intersects(board.Art.pocket_plaque_bounds(board._pocket)),
					"Heavy text bubble appears tightly above the partner inside the pocket without hitting the plaque")
			board._advance_rule_tip(2.0)
			check(board._rule_tip_piece < 0 and board._rule_tip_left == 0.0 and not board.wechat_has_motion(),
				"Causal rule bubble expires after 1.8s and returns to 0 Hz idle")
		_tap(_grab(1))
		board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
		check(board._constraint_piece < 0 and board._constraint_tween == null and board._rule_tip_piece < 0,
			"Focus loss cancels both refusal and rule bubble")

	state = _begin(1)
	_drag_to(0, Vector2i(0, 0))
	_finish_feedback()
	InputTest.mouse(view, _grab(1), true)
	await _pickup_interval(0.14)
	var blocked_at: Vector2 = board.cell_center(Vector2i(0, 0)) + Vector2(board.attempt.shape(1, 0).front()) * board._cell()
	_motion_to(blocked_at)
	InputTest.mouse(view, blocked_at, false)
	_expect_pickup_idle("Rejected drop starts existing rebound")
	check(board._feedback == board.Feedback.BLOCKED and state.poses[1].x < 0, "Pickup does not replace blocked feedback or accept overlap")
	_finish_feedback()
	_drag_to(1, Vector2i(2, 0))
	_expect_pickup_idle("Immediate drag after rebound")
	check(state.poses[1] == Vector3i(2, 0, 0), "Partner can be dragged again after a rejected drop")


func _p02_and_p03_preserved() -> void:
	var state := _begin(2)
	var witness: Array = Support.cases()[1].witness
	var first: Dictionary = witness[0]
	var target := 0
	for index in state.poses.size():
		if _piece_id(index) == first.get("id", ""):
			target = index
			break
	_tap(_grab(target))
	var rotate := board.get_node("Rotate") as Button
	check(first.get("type") == "rotate" and rotate.visible and not rotate.disabled, "P02 exposes its ordinary rotation target after selection")
	var facing: int = state.poses[target].z
	_button(&"Rotate")
	_finish_feedback()
	check(state.poses[target].z == (facing + 1) % 4 and state.history.size() == 1, "P02 rotation changes orientation once and records one move")
	var placement: Dictionary = witness[1]
	_drag_to(target, Vector2i(int(placement.x), int(placement.y)))
	_finish_feedback()
	check(state.poses[target].x >= 0, "P02 remains draggable after rotating")
	state = _begin(3)
	_button(&"TurnLeft")
	_finish_feedback()
	check(state.history.size() == 1 and state._cabin_turns == [1], "P03 cabin control still turns once")


func _p03_cabin_intro(reduced: bool) -> void:
	const DEFAULT := "- 拖伙伴登船 -"
	var state := _begin(3, reduced)
	var turn := board.get_node("TurnLeft") as Button
	var center := turn.get_global_rect().get_center()
	check(state.level.localId == "P04" and state.level.saveId == 4 and board._show_cabin_intro
		and board._cabin_intro_phase == 0 and board._pocket_instruction() == DEFAULT,
		"Displayed P03 arms near-button Option C and keeps the default pocket footer")
	board._advance_cabin_intro(0.35)
	check(board._cabin_intro_phase == 0, "Phase 1 waits 0.6s before appearing")
	board._advance_cabin_intro(0.30)
	check(board._cabin_intro_phase == 1, "Phase 1 bubble appears after 0.6s")
	var bubble: Rect2 = board._cabin_intro_bubble_rect()
	check(bubble.has_area() and bubble.position.y >= board._goal.end.y
		and bubble.end.y <= turn.visual_bounds.position.y
		and bubble.position.x >= board._goal.position.x and bubble.end.x <= board._goal.end.x,
		"P03 paper bubble stays cleanly between goal banner and turn button")
	_tap(_grab(1))
	var rail_bubble: Rect2 = board._rule_tip_bubble_rect()
	check(board._rule_tip_piece == 1 and board._rule_tip_copy == board.RAIL_TIP_COPY
		and rail_bubble.has_area() and not rail_bubble.intersects(bubble)
		and not rail_bubble.intersects(turn.get_rect()),
		"P03 rail tap shows the causal bubble clear of the turn button and Option C bubble")
	var piece: int = board._pocket_ids[0]
	_tap(_grab(piece))
	_button(&"Rotate")
	_finish_feedback()
	check(state.history.size() == 1 and board._show_cabin_intro and board._cabin_intro_phase == 1,
		"Rotating the loose partner does not dismiss the cabin guide")
	# Drag the loose partner directly onto the cabin center to trigger a genuine blocked drop.
	var piece_pos := _grab(piece)
	InputTest.mouse(view, piece_pos, true)
	_motion_to(board._grid.get_center())
	InputTest.mouse(view, board._grid.get_center(), false)
	_finish_feedback()
	check(state.poses[piece].x < 0 and board._cabin_intro_phase == 2,
		"One blocked placement immediately escalates to Phase 2 hand cue")
	if reduced:
		check(not board.wechat_has_motion(), "Reduced Phase 2 settles back to 0 Hz idle")
	InputTest.mouse(view, center, true)
	board._advance_cabin_intro(0.20)
	check(board._turn_preview.get("allowed", false) and board._show_cabin_intro and board._cabin_intro_fade == 0.0,
		"Holding the dial fades the guide out without completing the lesson")
	_motion_to(board._grid.get_center())
	InputTest.mouse(view, board._grid.get_center(), false)
	check(board._turn_preview.is_empty() and state.history.size() == 1
		and board._cabin_intro_hand_retired and board._cabin_intro_phase == 1,
		"Moving off the dial retires the hand cue and falls back to the Phase 1 bubble")
	_drag_to(piece, Vector2i(1, 0))
	_finish_feedback()
	board._advance_cabin_intro(7.0)
	check(board._cabin_intro_phase == 1, "Retired hand cue never re-arms on further blocks or idle time")
	if reduced:
		check(not board.wechat_has_motion(), "Reduced retired Phase 1 stays 0 Hz idle")
	_button(&"TurnLeft")
	_finish_feedback()
	check(state.history.size() == 2 and not board._show_cabin_intro and board._cabin_intro_phase == 0,
		"Only a successful turn dismisses the cabin guide")
	_button(&"Undo")
	_finish_feedback()
	check(state._cabin_turns == [0] and not board._show_cabin_intro,
		"Undo does not replay the cabin guide")
	check(state.gesture.total_used == 0 and state.gesture_write_count == 0,
		"The cabin guide neither charges nor writes a hint")
	board.restart()
	check(board._show_cabin_intro and board._cabin_intro_phase == 0 and not board._cabin_intro_hand_retired,
		"Replay resets the two-stage cabin guide")
	board._advance_cabin_intro(6.1)
	check(board._cabin_intro_phase == 2, "6s idle foreground time also reaches Phase 2")
	InputTest.mouse(view, center, true)
	board.set_active(false)
	board.set_active(true)
	InputTest.mouse(view, center, false)
	check(state.history.is_empty() and board._show_cabin_intro and not board._cabin_intro_hand_retired,
		"An interrupted preview cannot turn the cabin or retire the hand cue")
	_button(&"Hint")
	check(state.gesture.total_used == 1 and board._show_cabin_intro and board._cabin_intro_suppressed(),
		"Active lantern hint suppresses the cabin guide without dismissing it")
	board._stop_gesture()
	check(board._show_cabin_intro and not board._cabin_intro_suppressed(),
		"Ending the lantern hint restores the unfinished cabin guide")
	turn.pressed.emit()
	check(state._cabin_turns == [1] and not board._show_cabin_intro,
		"Accessible activation also dismisses the cabin guide on success")
	_begin(4, reduced)
	check(not board._show_cabin_intro and board._pocket_instruction() == DEFAULT,
		"Displayed P04 never inherits the P03 cabin guide")


func _check_free_guidance() -> void:
	var state = board.attempt
	check(state.gesture.total_used == 0 and state.gesture_write_count == 0,
		"P%02d automatic guidance consumes no hints and writes no receipts" % state.level.id)


func _check_control_tip() -> void:
	var layout: Dictionary = board._rule_tip_layout()
	check(not layout.is_empty() and layout.box.position.y >= board._goal.end.y
		and layout.box.end.y <= layout.btn.position.y, "Tip fits above the control and below the goal")
	if layout.get("tail_dir") == "bottom":
		check(layout.tip.y > layout.box.end.y and layout.tip.y <= layout.btn.position.y - 1.0,
			"Tail points out of the bubble without touching the control")
	else:
		check(layout.get("tail_dir") == "none", "Tight control rows only allow a tail-free fallback")


func _check_undo_tip(key: StringName, copy: String) -> void:
	check(board._notice.is_empty() and board._rule_tip_control == key and board._rule_tip_copy == copy
		and board._rule_tip_left == 1.8, "Undo uses a local lock bubble: " + copy)
	_check_control_tip()
	board._advance_rule_tip(1.79)
	check(board._rule_tip_left > 0.0, "Undo bubble lasts the full interval")
	board._advance_rule_tip(0.02)
	check(board._rule_tip_left == 0.0 and not board.wechat_has_motion(), "Lock undo settles to 0 Hz")


func _later_chapter_guidance(reduced: bool) -> void:
	# Opt-1: Cross-line drop stays silent; clicking the blocked turn button shows a 1.8s near-button bubble.
	var state := _begin(8, reduced)
	var cross_piece := -1
	var cross_cell := Vector2i(-1, -1)
	var bay_zero: Array[int] = [0]
	for i in state.poses.size():
		if state.poses[i].x >= 0 or state.level.pieces[i].get("locked", false):
			continue
		for y in int(state.level.height):
			for x in int(state.level.width):
				var candidate := Vector3i(x, y, state.poses[i].z)
				if state.can_move(i, candidate) and not board._crossing_edges(i, candidate, bay_zero).is_empty():
					cross_piece = i
					cross_cell = Vector2i(x, y)
					break
			if cross_piece >= 0:
				break
		if cross_piece >= 0:
			break
	check(cross_piece >= 0, "P08 fixture locates a legal cross-line drop for Opt-1")
	_drag_to(cross_piece, cross_cell)
	_finish_feedback()
	check(state.poses[cross_piece].x == cross_cell.x and board._notice.is_empty()
		and board._rule_tip_control == &"" and board._rule_tip_left == 0.0,
		"Opt-1 never pops a turn-block bubble during or after a cross-line drop")
	var turn_left := board.get_node("TurnLeft") as Button
	_tap(turn_left.get_global_rect().get_center())
	var opt1_box: Rect2 = board._rule_tip_bubble_rect()
	check(board._notice.is_empty() and not board.get("_notice_edges").is_empty()
		and board._rule_tip_control == &"TurnLeft" and board._rule_tip_copy == board.TURN_BLOCK_CROSS_COPY
		and opt1_box.has_area() and opt1_box.position.y >= board._goal.end.y
		and opt1_box.end.y <= turn_left.visual_bounds.position.y
		and opt1_box.position.x >= board._goal.position.x and opt1_box.end.x <= board._goal.end.x,
		"Opt-1 shows near-button warm-paper bubble and cross-line edge only when blocked turn is clicked")
	board._advance_rule_tip(2.0)
	check(board._rule_tip_control == &"" and board._rule_tip_left == 0.0 and not board.wechat_has_motion(),
		"Opt-1 bubble expires after 1.8s and settles to 0 Hz idle")

	var at := turn_left.get_global_rect().get_center()
	InputTest.mouse(view, at, true)
	check(board._rule_tip_left == 1.8, "A blocked press starts one bubble")
	board._advance_rule_tip(1.9)
	InputTest.mouse(view, at, false)
	check(board._rule_tip_left == 0.0 and board._notice_edges.is_empty() and not board.wechat_has_motion(),
		"P08 long press cannot renew the expired bubble on release")
	InputTest.mouse(view, at, true)
	_motion_to(board._grid.get_center())
	InputTest.mouse(view, board._grid.get_center(), false)
	check(board._rule_tip_left == 0.0 and board._notice_edges.is_empty() and state.history.size() == 1,
		"P08 slide-out cancels both the bubble and its highlighted edge")

	# Opt-2 & Opt-6: P13 dual independent cabins single-stage intro; hold preview uses zero middle banner.
	_check_free_guidance()
	state = _begin(13, reduced)
	var p13_left := board.get_node("TurnLeft") as Button
	check(board._show_cabin_intro and board._cabin_intro_mode == &"p13_dual"
		and board._cabin_intro_phase == 0 and board._cabin_intro_hand_retired,
		"Opt-2 arms single-stage dual-cabin intro on formal P13")
	board._advance_cabin_intro(0.65)
	var p13_box: Rect2 = board._cabin_intro_bubble_rect()
	check(board._cabin_intro_phase == 1 and p13_box.has_area()
		and p13_box.position.y >= board._goal.end.y and p13_box.end.y <= p13_left.visual_bounds.position.y
		and p13_box.position.x >= board._goal.position.x and p13_box.end.x <= board._goal.end.x,
		"Opt-2 bubble fits cleanly centered above both turn buttons")
	board._advance_cabin_intro(7.0)
	check(board._cabin_intro_phase == 1, "Opt-2 stays single-stage and never escalates to a hand cue")
	if reduced:
		check(not board.wechat_has_motion(), "Reduced Opt-2 settles back to 0 Hz idle")
	# Return B to the pocket so D can straddle both cabins, then undo to a left-only block.
	InputTest.mouse(view, _grab(1), true)
	_motion_to(board._pocket.get_center())
	InputTest.mouse(view, board._pocket.get_center(), false)
	_finish_feedback()
	_drag_to(3, Vector2i(1, 0))
	_finish_feedback()
	_drag_to(3, Vector2i(2, 0))
	_finish_feedback()
	check(not state.cabin_turn_status(0).allowed and not state.cabin_turn_status(1).allowed
		and board._cabin_intro_suppressed(), "P13 crossing both cabins pauses the invitation before tapping")
	_button(&"TurnLeft")
	check(board._rule_tip_control == &"TurnLeft", "P13 still explains a blocked turn on demand")
	board._advance_rule_tip(1.9)
	check(board._rule_tip_control.is_empty() and board._cabin_intro_suppressed()
		and not board.wechat_has_motion() and not board.is_processing(), "P13 stays idle after the cause expires")
	_button(&"Undo")
	_finish_feedback()
	board._advance_cabin_intro(0.3)
	check(not state.cabin_turn_status(0).allowed and state.cabin_turn_status(1).allowed
		and not board._cabin_intro_suppressed() and board._cabin_intro_phase == 1,
		"P13 undo restores the unfinished invitation with only the right cabin available")
	for i in 2:
		_button(&"Undo")
		_finish_feedback()
	var p13_center := p13_left.get_global_rect().get_center()
	InputTest.mouse(view, p13_center, true)
	check(board._turn_preview.get("allowed", false) and board._notice.is_empty(),
		"Opt-6 keeps middle banner empty during hold-to-preview")
	InputTest.mouse(view, p13_center, false)
	_finish_feedback()
	check(not board._show_cabin_intro and state.history.size() == 1,
		"Opt-2 dismisses on first successful turn")
	_button(&"Undo")
	_finish_feedback()
	check(not board._show_cabin_intro, "Opt-2 undo does not replay the intro")
	_check_free_guidance()
	board.restart()
	check(board._show_cabin_intro and board._cabin_intro_mode == &"p13_dual",
		"Opt-2 replay resets the single-stage intro")
	_check_free_guidance()
	_begin(14, reduced)
	check(not board._show_cabin_intro, "P14 never inherits P13 dual-cabin intro")

	# Opt-3: P19 linked gears two-stage intro (bubble + delayed hand, no post-turn ghost).
	_check_free_guidance()
	state = _begin(19, reduced)
	var p19_left := board.get_node("TurnLeft") as Button
	check(board._show_cabin_intro and board._cabin_intro_mode == &"p19_gears"
		and board._cabin_intro_phase == 0 and not board._cabin_intro_hand_retired,
		"Opt-3 arms two-stage linked-gears intro on formal P19")
	board._advance_cabin_intro(0.65)
	var p19_box: Rect2 = board._cabin_intro_bubble_rect()
	check(board._cabin_intro_phase == 1 and p19_box.has_area()
		and p19_box.position.y >= board._goal.end.y and p19_box.end.y <= p19_left.visual_bounds.position.y,
		"Opt-3 Phase 1 bubble appears above TurnLeft after 0.6s")
	board._advance_cabin_intro(6.0)
	check(board._cabin_intro_phase == 2, "Opt-3 escalates to Phase 2 hold hand after 6s idle")
	if reduced:
		check(not board.wechat_has_motion(), "Reduced Opt-3 Phase 2 settles back to 0 Hz idle")
	_drag_to(3, Vector2i(2, 0))
	_finish_feedback()
	_button(&"TurnLeft")
	board._advance_rule_tip(1.9)
	check(not state.cabin_turn_status(0).allowed and board._cabin_intro_suppressed()
		and not board.wechat_has_motion(), "P19 blocked turn stays silent after the cause bubble expires")
	_button(&"Undo")
	_finish_feedback()
	board._advance_cabin_intro(0.3)
	check(state.cabin_turn_status(0).allowed and not board._cabin_intro_suppressed()
		and board._cabin_intro_phase == 2 and not board._cabin_intro_hand_retired,
		"P19 removing the crossing restores the unfinished hand cue")
	var p19_center := p19_left.get_global_rect().get_center()
	InputTest.mouse(view, p19_center, true)
	_motion_to(board._grid.get_center())
	InputTest.mouse(view, board._grid.get_center(), false)
	check(board._cabin_intro_hand_retired and board._cabin_intro_phase == 1,
		"Opt-3 preview cancel retires the hand cue without dismissing the bubble")
	_button(&"TurnLeft")
	_finish_feedback()
	check(not board._show_cabin_intro and state.history.size() == 1,
		"Opt-3 dismisses permanently on first successful linked turn")
	_button(&"Undo")
	_finish_feedback()
	check(not board._show_cabin_intro, "Opt-3 undo does not replay the intro")
	_check_free_guidance()
	_begin(20, reduced)
	check(not board._show_cabin_intro, "P20 never inherits P19 linked-gears intro")

	# Opt-4: P25 clutch single-stage intro + toggle lock bubble + no persistent middle banner.
	_check_free_guidance()
	state = _begin(25, reduced)
	check(board._show_cabin_intro and board._cabin_intro_mode == &"p25_clutch"
		and board._cabin_intro_hand_retired and board._notice.is_empty(),
		"Opt-4 arms single-stage clutch intro on formal P25 without a persistent middle lock banner")
	board._advance_cabin_intro(0.65)
	var p25_box: Rect2 = board._cabin_intro_bubble_rect()
	var lock_plate: Rect2 = board._control_plate_rect(&"LockLeft")
	var mid_x := lock_plate.merge(board._control_plate_rect(&"LockRight")).get_center().x
	check(board._cabin_intro_layout().tail_dir == "none" and is_equal_approx(p25_box.get_center().x, mid_x),
		"P25 no-tail introduction is centered between the two locks")
	check(board._cabin_intro_phase == 1 and p25_box.has_area()
		and p25_box.position.y >= board._goal.end.y and p25_box.end.y <= lock_plate.position.y
		and p25_box.position.x >= board._goal.position.x and p25_box.end.x <= board._goal.end.x,
		"Opt-4 intro bubble sits cleanly above both locks")
	if reduced:
		check(not board.wechat_has_motion(), "Reduced Opt-4 intro settles back to 0 Hz idle")
	_button(&"TurnLeft")
	check(board._rule_tip_copy == "转过去没有空位" and state.history.is_empty(),
		"P25 missing cells do not suggest moving a fixed partner")
	_check_control_tip()
	_button(&"LockLeft")
	_finish_feedback()
	var lock_box: Rect2 = board._rule_tip_bubble_rect()
	check(not board._show_cabin_intro and state.held_cabin == 0 and board._notice.is_empty()
		and board._rule_tip_control == &"LockLeft" and board._rule_tip_copy == board.LOCK_ON_LEFT_COPY
		and lock_box.has_area() and lock_box.position.y >= board._goal.end.y and lock_box.end.y <= lock_plate.position.y,
		"Opt-4 locking dismisses intro and shows near-lock 1.8s bubble instead of a middle banner")
	board._advance_rule_tip(2.0)
	check(board._rule_tip_control == &"" and not board.wechat_has_motion(),
		"Opt-4 lock bubble expires after 1.8s and settles to 0 Hz idle")
	_button(&"LockLeft")
	_finish_feedback()
	check(state.held_cabin < 0 and board._notice.is_empty()
		and board._rule_tip_control == &"LockLeft" and board._rule_tip_copy == board.LOCK_OFF_COPY,
		"Opt-4 unlocking shows the unlock bubble above the clicked lock plate")
	_button(&"Undo")
	_finish_feedback()
	check(not board._show_cabin_intro, "Opt-4 undo does not replay the P25 clutch intro")
	_check_undo_tip(&"LockLeft", "已撤销 · 恢复锁定左舱")
	_button(&"Undo")
	_finish_feedback()
	_check_undo_tip(&"LockLeft", "已撤销 · 恢复两舱联动")
	_button(&"LockRight")
	_button(&"LockLeft")
	_button(&"Undo")
	_finish_feedback()
	_check_undo_tip(&"LockRight", "已撤销 · 恢复锁定右舱")
	_check_free_guidance()
	state = _begin(26, reduced)
	check(not board._show_cabin_intro, "P26 never inherits P25 clutch intro")

	_button(&"LockRight")
	_drag_to(4, Vector2i(4, 1))
	_finish_feedback()
	_tap(_grab(4))
	board._advance_rule_tip(0.7)
	check(state.held_cabin == 1 and state.poses[4].x == 4 and board._rule_tip_copy == "这边已锁住，伙伴还能挪动",
		"P26 a heavy partner in the locked bay can move but cannot turn with it")
	check(not board._rule_tip_bubble_rect().intersects(board.piece_bounds(4)), "P26 keeps the heavy partner badge clear")
	check(board._partner_face_area(4).get_center().is_equal_approx(board.cell_center(Vector2i(4, 1))),
		"P26 nonzero initial rotation keeps the face in the top cell, opposite the badge")
	_button(&"LockRight")
	check(board._heavy_tip_copy(4) == board.HEAVY_IN_BAY_TIP_COPY, "Unlocking restores the in-bay explanation")

	# Opt-5: P28 pre-locked right cabin disabled turn tap shows near-button bubble + 0.45s LockRight flash.
	_check_free_guidance()
	state = _begin(28, reduced)
	check(state.held_cabin == 1 and board._notice.is_empty(), "P28 opens with right cabin pre-locked and no middle banner")
	var p28_right := board.get_node("TurnRight") as Button
	var p28_before: Array = state.poses.duplicate()
	var clicks := []
	board.set_sound_enabled(true)
	var on_click := func(): clicks.append(true)
	board.ui_click_requested.connect(on_click)
	InputTest.mouse(view, p28_right.get_global_rect().get_center(), true)
	check(board._rule_tip_flash_control == &"LockRight", "Locked press highlights the corresponding lock")
	_motion_to(board._grid.get_center())
	InputTest.mouse(view, board._grid.get_center(), false)
	check(board._rule_tip_control == &"" and board._rule_tip_flash_control == &"" and not board.wechat_has_motion(),
		"Sliding off a locked turn cancels both the bubble and flash")
	_tap(p28_right.get_global_rect().get_center())
	board.ui_click_requested.disconnect(on_click)
	board.set_sound_enabled(false)
	check(clicks.is_empty(), "Locked turn stays silent on slide-out and tap")
	var opt5_box: Rect2 = board._rule_tip_bubble_rect()
	check(state.history.is_empty() and state.poses == p28_before and board._notice.is_empty()
		and board._rule_tip_control == &"TurnRight" and board._rule_tip_copy == board.LOCKED_TURN_RIGHT_COPY
		and board._rule_tip_flash_control == &"LockRight" and board._rule_tip_flash_left > 0.0
		and opt5_box.has_area() and opt5_box.position.y >= board._goal.end.y
		and opt5_box.end.y <= p28_right.visual_bounds.position.y
		and opt5_box.position.x >= board._goal.position.x and opt5_box.end.x <= board._goal.end.x,
		"Opt-5 tapping disabled TurnRight keeps zero moves, shows bubble above TurnRight, and flashes LockRight")
	board._advance_rule_tip(0.50)
	check(board._rule_tip_flash_left == 0.0 and board._rule_tip_left > 0.0,
		"Opt-5 LockRight highlight completes at 0.45s while bubble remains visible")
	board._advance_rule_tip(1.50)
	check(board._rule_tip_control == &"" and board._rule_tip_flash_control == &"" and not board.wechat_has_motion(),
		"Opt-5 expires after 1.8s and returns to 0 Hz idle")
	_check_free_guidance()


func _compact_turn_feedback(reduced: bool, unit := 1.0) -> void:
	var state := _begin(30, reduced)
	if unit != 1.0:
		board.fit(Rect2(Vector2.ZERO, Vector2(view.size)), unit)
	var cell: float = board._cell()
	_button(&"TurnRight")
	_finish_feedback()
	_tap(_grab(1))
	_button(&"Rotate")
	_finish_feedback()
	_drag_to(1, Vector2i(1, 0))
	_finish_feedback()
	_tap(_grab(1))
	check(view.size.x != 320 or board._compact_cabin_controls, "P30 top-row selection forces compact controls on 320")
	var min_hit := 44.0 if unit == 1.0 else 43.9999 # Fractional Control offsets round to float32.
	for key in ["TurnLeft", "LockLeft", "LockRight", "TurnRight", "Rotate"]:
		var button := board.get_node(key) as Button
		check(button.visible and button.size.x >= min_hit and button.size.y >= min_hit and board._cell() == cell,
			"P30 keeps the cell and full touch area for " + key)
	_button(&"LockLeft")
	_check_control_tip()
	_button(&"TurnLeft")
	_check_control_tip()
	check(state.history.size() == 4 and board._rule_tip_flash_control == &"LockLeft", "Disabled turn points to the lock")
	_button(&"TurnRight")
	_check_control_tip()
	var layout: Dictionary = board._rule_tip_layout()
	check(layout.tail_dir == ("none" if view.size.x == 320 else "bottom") and layout.box.size.y >= 15.0,
		"Compact turn uses a real tail only where headroom permits")
	check(not state.cabin_turn_status(1).allowed and not board._notice_edges.is_empty(),
		"P30 fixture blocks the right turn")
	_button(&"Rotate")
	_finish_feedback()
	check(state.cabin_turn_status(1).allowed and state.history.size() == 5 and board._rule_tip_copy.is_empty()
		and board._notice_edges.is_empty() and not board.wechat_has_motion(), "Rotating B removes both obsolete crossing cues")
	_check_free_guidance()


func _scaled_turn_feedback(reduced: bool) -> void:
	var unit := 320.0 / 390.0
	_compact_turn_feedback(reduced, unit)
	for id in [8, 28]:
		_begin(id, reduced)
		board.fit(Rect2(Vector2.ZERO, Vector2(view.size)), unit)
		if id == 8:
			_drag_to(1, Vector2i(1, 0))
			_finish_feedback()
		_button(&"TurnLeft" if id == 8 else &"TurnRight")
		_check_control_tip()
		check(not board._compact_cabin_controls and board._rule_tip_layout().tail_dir == "bottom",
			"P%02d non-compact controls retain a forward tail at phone scale" % id)
		_check_free_guidance()


func _check_tip_target(layout: Dictionary, target: int, label: String) -> void:
	var pose: Vector3i = board.attempt.poses[target]
	var side: float = board._cell()
	for cell in board.attempt.shape(target, pose.z):
		var origin: Vector2 = board.piece_bounds(target).position + Vector2(cell) * side
		if Rect2(origin, Vector2.ONE * side).grow(5.0 * board._unit).has_point(layout.tip):
			return
	check(false, label + " tail must point to an occupied cell")


func _crowded_rail_tip(reduced: bool, id: int, piece: int, cell: Vector2i, unit: float) -> void:
	var state := _begin(id, reduced)
	board.fit(Rect2(Vector2.ZERO, Vector2(view.size)), unit)
	var target := 1 if id == 4 else 0
	var label := "P%02d %s at %s scale %.3f" % [id, _piece_id(piece), cell, unit]
	_drag_to(piece, cell)
	_finish_feedback()
	# Tap the upper cell, clear of the selected partner's rotate knob.
	_tap(board.cell_center(Vector2i(2, 0)) if id == 6 else _grab(target))
	board._advance_rule_tip(0.75)
	var layout: Dictionary = board._rule_tip_layout()
	check(state.history.size() == 1 and board._rule_tip_piece == target and not layout.is_empty(),
		label + " fixed partner still explains its constraint")
	if layout.is_empty():
		return
	var box: Rect2 = layout.box
	_check_tip_target(layout, target, label)
	check(box.position.y >= board._goal.end.y and box.end.y <= board._pocket.position.y,
		label + " stays inside the play area")
	for index in state.poses.size():
		if state.poses[index].x >= 0:
			check(not box.intersects(board._partner_face_area(index)), label + " clears face " + _piece_id(index))
	if state.level.pieces[piece].get("heavy", false):
		# The initial P06 badge is at the elbow, P26's is in the lower cell.
		var center: Vector2 = board.cell_center(cell + (Vector2i.DOWN if id == 26 else Vector2i.ZERO))
		var radius: float = board._cell() * 0.30
		check(not box.intersects(Rect2(center, Vector2.ZERO).grow(radius)), label + " clears the whole badge")
	_check_free_guidance()


func _guidance_priority(reduced: bool) -> void:
	_begin(25, reduced)
	board._advance_cabin_intro(0.7)
	_check_free_guidance()
	_button(&"Hint")
	board._stop_gesture()
	check(board._hint_note_visible() and board._cabin_intro_suppressed(), "P25 lantern text retains priority after the hand")
	_button(&"Collapse")
	check(not board._cabin_intro_suppressed(), "P25 chapter cue resumes when the note closes")

	_begin(3, reduced)
	board._advance_cabin_intro(6.1)
	_tap(_grab(0))
	var upper: Rect2 = board.piece_bounds(1)
	var face := Rect2(upper.position + Vector2.ONE * board._cell() * 0.25, Vector2.ONE * board._cell() * 0.5)
	var bubble: Rect2 = board._rule_tip_bubble_rect()
	check(bubble.has_area() and not bubble.intersects(face),
		"P03 lower rail explanation leaves the upper partner face visible")
	board.set_direct_dock(true, false, false)
	for i in 3:
		_drag_to(2, Vector2i.ZERO)
		_finish_feedback()
	board._advance_dock_cue(8.1)
	await process_frame
	RenderingServer.force_draw(false)
	check(board._dock_cue_left > 0.0 and board._cabin_intro_suppressed(), "Dock cue has priority over P03 invitation")
	board._advance_dock_cue(2.6)
	check(not board._cabin_intro_suppressed(), "P03 invitation resumes after dock cue")
	_check_free_guidance()

	for id in [4, 6]:
		_begin(id, reduced)
		var target := 0 if id == 4 else 1
		if id == 6:
			_drag_to(target, Vector2i(1, 2))
			_finish_feedback()
		_tap(_grab(target))
		board._advance_rule_tip(0.7)
		var tip: Rect2 = board._rule_tip_bubble_rect()
		check(tip.has_area() and not tip.intersects(board._partner_face_area(target)),
			"P%02d a crowded bottom row cannot push the tip across its own face" % id)
		_check_free_guidance()

	for id in [1, 3]:
		_begin(id, reduced)
		if id == 1:
			_drag_to(0, Vector2i(1, 0))
			_finish_feedback()
		var index := 1 if id == 1 else 2
		_drag_to(index, Vector2i.ZERO)
		check(not board._blocked_after_release.is_empty() and board._cabin_intro_suppressed(), "Error takes priority over teaching")
		if reduced:
			board._process(0.45)
			check(not board._blocked_after_release.is_empty() and board.wechat_has_motion(), "Static error remains visible for 450 ms")
			board._process(0.1)
			check(board._blocked_after_release.is_empty() and not board.wechat_has_motion() and not board.is_processing(), "Static error clears by 550 ms and idles")
		else:
			_finish_feedback()
		_drag_to(index, Vector2i.ZERO)
		_tap(_grab(index))
		check(board._blocked_after_release.is_empty(), "New press clears the old error")
		_drag_to(index, Vector2i.ZERO)
		_check_free_guidance()
		_button(&"Hint")
		check(board._blocked_after_release.is_empty() and board._gesture_paint.visible,
			"Lantern starts without stale error cells")


func _shot(key: String) -> void:
	if capture.is_empty():
		return
	await process_frame
	RenderingServer.force_draw(false)
	RenderingServer.force_sync()
	var image := view.get_texture().get_image()
	check(image != null and image.get_size() == view.size, "Capture preserves exact phone dimensions for " + key)
	if image != null:
		var directory := capture.path_join(key.get_base_dir())
		DirAccess.make_dir_recursive_absolute(directory)
		check(image.save_png(directory.path_join("%s-%d.png" % [key.get_file(), view.size.x])) == OK, "Save capture " + key)


func _capture_states() -> void:
	_begin(1)
	await _shot("01-p01-idle")
	_tap(_grab(0))
	await _shot("02-p01-tap-no-knob")
	InputTest.mouse(view, _grab(0), true)
	await _pickup_interval(0.14)
	await _shot("03-p01-press-and-contact")
	InputTest.mouse(view, _grab(0), false)
	await _pickup_interval(0.05)
	await _shot("05-p01-release-return")
	await _pickup_interval(0.10)
	InputTest.mouse(view, _grab(0), true)
	await _pickup_interval(0.14)
	var destination: Vector2 = board.cell_center(Vector2i(0, 0)) + Vector2(board.attempt.shape(0, 0).front()) * board._cell()
	_motion_to(destination)
	await _shot("04-p01-drag-preview")
	InputTest.mouse(view, destination, false)
	await _pickup_interval(0.16)
	await _shot("06-p01-legal-placement")
	_drag_to(1, Vector2i(0, 0))
	await _shot("07-p01-blocked-release")
	await _pickup_interval(0.20)
	await _shot("07-p01-recovered")

	_begin(2)
	var target := 0
	for index in board.attempt.poses.size():
		if _piece_id(index) == Support.cases()[1].witness[0].get("id", ""):
			target = index
			break
	_tap(_grab(target))
	await _shot("08-p02-rotation-visible")

	_begin(3)
	await _shot("08-p03-intro")
	var turn := board.get_node("TurnLeft") as Button
	var center := turn.get_global_rect().get_center()
	InputTest.mouse(view, center, true)
	await _shot("08-p03-preview")
	InputTest.mouse(view, center, false)
	_finish_feedback()
	await _shot("08-p03-after")
	_begin(4)
	await _shot("08-p04-entry")

	_begin(5)
	InputTest.mouse(view, _grab(0), true)
	check(board._drag < 0 and _pickup_piece() == -1, "Fixed partner produces no pickup before capture")
	await _shot("09-p05-fixed-press")
	InputTest.mouse(view, _grab(0), false)
	InputTest.mouse(view, _grab(1), true)
	check(board._drag == 1 and _pickup_piece() == 1 and board.attempt.level.pieces[1].get("heavy", false),
		"Captured press hits the movable heavy partner")
	await _pickup_interval(0.14)
	check(is_equal_approx(_pickup_progress(), 1.0), "Heavy partner reaches the held pose before capture")
	await _shot("09-p05-heavy-press")
	InputTest.mouse(view, _grab(1), false)

	_begin(1, true)
	InputTest.mouse(view, _grab(0), true)
	await _pickup_interval(0.03)
	await _shot("10-p01-reduced-press")
	InputTest.mouse(view, _grab(0), false)
	await _capture_sequences()


func _capture_sequences() -> void:
	_begin(1)
	await _shot("sequence-pickup/000-idle")
	var start := _grab(0)
	InputTest.mouse(view, start, true)
	for frame in range(1, 9):
		await _shot("sequence-pickup/%03d-press" % frame)
	for frame in range(9, 13):
		await _shot("sequence-pickup/%03d-hold" % frame)
	var destination: Vector2 = board.cell_center(Vector2i(0, 0)) + Vector2(board.attempt.shape(0, 0).front()) * board._cell()
	for step in range(1, 11):
		_motion_to(start.lerp(destination, float(step) / 10.0))
		await _shot("sequence-pickup/%03d-drag" % (12 + step))
	InputTest.mouse(view, destination, false)
	for frame in range(23, 31):
		await _shot("sequence-pickup/%03d-place" % frame)

	_begin(1)
	await _shot("sequence-tap/000-idle")
	InputTest.mouse(view, _grab(0), true)
	for frame in range(1, 5):
		await _shot("sequence-tap/%03d-press" % frame)
	InputTest.mouse(view, _grab(0), false)
	for frame in range(5, 13):
		await _shot("sequence-tap/%03d-release" % frame)


func _run() -> void:
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--capture="):
			capture = arg.trim_prefix("--capture=")
	if not capture.is_empty():
		DirAccess.make_dir_recursive_absolute(capture)
	DirAccess.make_dir_recursive_absolute(fixture_root)
	for dimensions in [Vector2i(320, 568), Vector2i(390, 844)]:
		view = SubViewport.new()
		view.size = dimensions
		view.render_target_update_mode = SubViewport.UPDATE_ALWAYS if not capture.is_empty() else SubViewport.UPDATE_DISABLED
		root.add_child(view)
		var monitor := FocusMonitor.new()
		monitor.changed.connect(_application_focus_changed)
		view.add_child(monitor)
		board = Board.instantiate()
		view.add_child(board)
		board.set_sound_enabled(false)
		_p01_rotation_exception()
		_p01_play_recovery_and_hint()
		_p01_reachable_hint_layouts()
		_pickup_near_zero()
		await _pickup_press_and_drag()
		await _pickup_cancel_reduced_and_paging()
		await _pickup_fixed_heavy_and_rebound()
		_p02_and_p03_preserved()
		_p03_cabin_intro(false)
		_p03_cabin_intro(true)
		for reduced in [false, true]:
			_later_chapter_guidance(reduced)
			_compact_turn_feedback(reduced)
			if dimensions.x == 320:
				_scaled_turn_feedback(reduced)
			for unit in ([1.0, 320.0 / 390.0] if dimensions.x == 320 else [1.0]):
				_crowded_rail_tip(reduced, 4, 3, Vector2i(3, 0), unit)
				_crowded_rail_tip(reduced, 6, 2, Vector2i(1, 2), unit)
				_crowded_rail_tip(reduced, 6, 1, Vector2i(2, 2), unit)
				for x in [3, 4]:
					_crowded_rail_tip(reduced, 26, 4, Vector2i(x, 1), unit)
				for id in [18, 27, 29]:
					_begin(id, reduced)
					board.fit(Rect2(Vector2.ZERO, Vector2(view.size)), unit)
					var heavy := 3 if id == 29 else 2
					_drag_to(heavy, Vector2i(2, 2) if id == 29 else Vector2i(0, 1))
					_finish_feedback()
					_tap(_grab(heavy))
					board._advance_rule_tip(0.75)
					var layout: Dictionary = board._rule_tip_layout()
					check(board._rule_tip_piece == heavy and not layout.is_empty(), "L-shaped heavy tip visible")
					if not layout.is_empty():
						_check_tip_target(layout, heavy, "P%02d heavy" % id)
					_check_free_guidance()
			await _guidance_priority(reduced)
		if not capture.is_empty():
			await _capture_states()
		_begin(1)
		InputTest.mouse(view, _grab(0), true)
		var released_board: WeakRef = weakref(board)
		monitor.queue_free()
		board.queue_free()
		await process_frame
		check(released_board.get_ref() == null, "Node release drops the board and its bound pickup tween")
		view.queue_free()
		await process_frame
	_cleanup_fixtures()
	for failure in failures:
		printerr("FAIL ", failure)
	print("Packing onboarding stage one: ", failures.size(), " failures")
	quit(0 if failures.is_empty() else 1)
