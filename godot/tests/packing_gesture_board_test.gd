extends SceneTree

const Attempt := preload("res://scenes/packing/packing_attempt.gd")
const Board := preload("res://scenes/packing/packing_board.tscn")
const Support := preload("res://tests/packing_test_support.gd")

class CountAttempt extends "res://tests/packing_budget_attempt.gd":
	var write_attempts := 0
	var blocked_calls := 0

	func _save(checkpoint := false) -> bool:
		write_attempts += 1
		return super._save(checkpoint)

	func blocked_cells(index: int, pose: Vector3i) -> Array[Vector2i]:
		blocked_calls += 1
		return super.blocked_cells(index, pose)


var failures: Array[String] = []
var capture := ""
var fixture_root := "/private/tmp/packing-gesture-board-%d" % OS.get_process_id()
var fixture_serial := 0
var safe_bottom := 0


func _initialize() -> void:
	call_deferred("_run")


func check(value: bool, message: String) -> void:
	if not value:
		failures.append(message)
		print("FAIL: ", message)


func _run() -> void:
	var args := OS.get_cmdline_user_args()
	var capture_arg := args.find("--capture")
	if capture_arg >= 0 and capture_arg + 1 < args.size():
		capture = args[capture_arg + 1]
		DirAccess.make_dir_recursive_absolute(capture)
	DirAccess.make_dir_recursive_absolute(fixture_root)
	var p07_only := "--p07" in args
	for dimensions in [Vector2i(320, 568), Vector2i(390, 844)]:
		for bottom in [0, 34]:
			safe_bottom = bottom
			var view := SubViewport.new()
			view.size = dimensions
			view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
			root.add_child(view)
			var board := Board.instantiate()
			view.add_child(board)
			board.set_sound_enabled(false)
			board._touch_paging = true
			await _p07_blocked_rotation(view, board)
			await _p07_recovery(view, board)
			if p07_only:
				view.queue_free()
				await process_frame
				continue
			_coalesced_drag(view, board)
			await _heavy_rule(view, board)
			await _all_prefixes(view, board)
			await _cross_page_interruptions(view, board)
			await _lock_semantics(view, board)
			await _p03_finish(view, board)
			await _p01(view, board)
			await _p02(view, board)
			await _p08(view, board)
			await _p08_return_boundaries(view, board)
			await _off_route(view, board)
			await _refused_save(view, board)
			await _before_first_frame(view, board)
			await _foreground(view, board)
			view.queue_free()
			await process_frame
	for name in DirAccess.get_files_at(fixture_root):
		DirAccess.remove_absolute(fixture_root.path_join(name))
	DirAccess.remove_absolute(fixture_root)
	if failures.is_empty() and p07_only:
		print("PASS: P07 blocked rotation, three early turns, truncated history and replay at 320/390 × 0/34")
	elif failures.is_empty():
		print("PASS: gesture P01–P30 authorized prefixes and real actions, cross-page interruptions, read-only replay, native free-only ladder, pocket boundaries and 320/390 × 0/34 layout")
	quit(0 if failures.is_empty() else 1)


func _begin(view: SubViewport, board: Control, id: int) -> RefCounted:
	fixture_serial += 1
	var state := CountAttempt.new(fixture_root.path_join("%d.cfg" % fixture_serial), id)
	board.begin(state)
	board.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
	board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	board.fit(Rect2(Vector2.ZERO, Vector2(view.size) - Vector2(0, safe_bottom)), 1.0)
	board.set_active(true)
	board.set_reduced_motion(false)
	return state


func _touch(view: Viewport, at: Vector2, pressed: bool) -> void:
	var event := InputEventScreenTouch.new()
	event.position = at
	event.pressed = pressed
	view.push_input(event, true)


func _tap(view: Viewport, at: Vector2) -> void:
	_touch(view, at, true)
	_touch(view, at, false)


func _button(view: Viewport, board: Control, key: String) -> void:
	var button := board.get_node(key) as Button
	check(button.visible and not button.disabled, "%s is a real enabled control" % key)
	_tap(view, button.get_global_rect().get_center())


func _drag(view: Viewport, from: Vector2, to: Vector2, board: Control = null) -> void:
	_touch(view, from, true)
	if board != null:
		check(not board._gesture_paint.visible and board._drag >= 0, "The original first touch dismisses the gesture and immediately grabs the real piece")
	var motion := InputEventScreenDrag.new()
	motion.position = to
	motion.relative = to - from
	view.push_input(motion, true)
	_touch(view, to, false)


func _grab(board: Control, piece: int) -> Vector2:
	var body: Rect2 = board.piece_bounds(piece)
	var shape: Array = board.attempt.shape(piece, board.attempt.poses[piece].z)
	var cell: float = body.size.x / board._piece_extent(piece).x
	return body.position + (Vector2(shape.front()) + Vector2.ONE * 0.5) * cell


func _place(view: Viewport, board: Control, piece: int, cell: Vector2i) -> void:
	var shape: Array = board.attempt.shape(piece, board.attempt.poses[piece].z)
	var point: Vector2 = board.cell_center(cell) + Vector2(shape.front()) * board._cell()
	_drag(view, _grab(board, piece), point, board)
	_finish_feedback(board)


func _finish_feedback(board: Control) -> void:
	var motion := board.get_node("FeedbackMotion") as AnimationPlayer
	if motion.is_playing():
		motion.advance(1.0)


func _geometry(state: RefCounted) -> Array:
	return [state.poses.duplicate(), state.history.duplicate(true), state._cabin_turns.duplicate(), state.held_cabin, state.placed_count(), state.completion_id, state.persisted_clear]


func _bytes(state: RefCounted) -> PackedByteArray:
	return FileAccess.get_file_as_bytes(state._path) if FileAccess.file_exists(state._path) else PackedByteArray()


func _layout(board: Control, expected: String) -> void:
	check(board._gesture_state() == expected, "P%d lantern expected %s, got %s (history %d)" % [board.attempt.level.id, expected, board._gesture_state(), board.attempt.history.size()])
	var hint := board.get_node("Hint") as Button
	var undo := board.get_node("Undo") as Button
	check(hint.visible and hint.accessibility_name.begins_with("提示"), "The original Hint has one combined accessible name")
	check(hint.size.x >= 44 and hint.size.y >= 44, "Hint keeps a 44px minimum touch surface")
	check(hint.position.y >= board._edit_tools.position.y and hint.get_rect().end.y <= board._edit_tools.end.y, "Bubble extends horizontally without raising the Hint touch surface into the pocket")
	check(not hint.get_rect().intersects(undo.get_rect()), "Hint and Undo do not overlap")
	var unit: float = board._unit
	var lamp: Vector2 = hint.visual_bounds.get_center() - Vector2(0, 9) * unit
	if expected == "free":
		var badge: Vector2 = board.GesturePaint.toolbar_badge_center(lamp, unit)
		check(badge.is_equal_approx(lamp + Vector2(13, -7) * unit), "Stacked Hint keeps the badge on the lantern")
	var bubble: Rect2 = board._gesture_bubble_rect()
	if bubble.has_area():
		var tip: Vector2 = board.GesturePaint.bubble_tip(lamp, bubble, unit)
		check(tip.is_equal_approx(lamp + Vector2(6, 9) * unit), "Stacked Hint keeps its original lantern pointer")
		check(board._safe.encloses(bubble), "Lantern bubble remains inside the safe screen")
		check(not bubble.intersects(board._pocket), "Lantern bubble clears the pocket")
		var rotate := board.get_node("Rotate") as Button
		check(not rotate.visible or not bubble.intersects(rotate.get_rect()), "Lantern bubble clears the real rotation control")


func _shot(view: SubViewport, key: String) -> void:
	if capture.is_empty():
		return
	await process_frame
	RenderingServer.force_draw(false)
	var bitmap := view.get_texture().get_image()
	check(bitmap.get_size() == view.size, "Capture preserves phone dimensions")
	check(bitmap.save_png(capture.path_join("%s-%d-safe%d.png" % [key, view.size.x, safe_bottom])) == OK, "Save " + key)


func _replay(view: SubViewport, board: Control, state: RefCounted) -> void:
	var geometry := _geometry(state)
	var saved := _bytes(state)
	var help := [state.hint_seen, state.assistance, state.ever_assisted]
	await process_frame
	RenderingServer.force_draw(false)
	var target: int = board._hint_target()
	var writes: int = state.write_attempts
	var quota: Dictionary = state.gesture_status().duplicate(true)
	var close := board.get_node("Collapse") as Button
	if board._hint_message().is_empty():
		check(not close.visible, "Pure gestures have no orphan Collapse control")
		_tap(view, Vector2(4, board._safe.end.y - 6))
		check(not board._gesture_paint.visible, "A real blank-board touch stops pure gesture ink")
	else:
		_button(view, board, "Collapse")
		check(not board._hint, "Collapse only hides the explanatory note")
	_layout(board, "replay")
	for repetition in 3:
		_button(view, board, "Hint")
		check(board._hint and board._hint_target() == target, "Hint replays the same authorized target")
	var bubble: Rect2 = board._gesture_bubble_rect()
	if bubble.has_area():
		_tap(view, Vector2(bubble.end.x - 1.0, bubble.get_center().y))
		check(board._hint and board._hint_target() == target, "The bubble's far right edge dispatches to the same Hint")
	check(_geometry(state) == geometry and _bytes(state) == saved and [state.hint_seen, state.assistance, state.ever_assisted] == help, "Collapse and repeated Hint do not mutate geometry, assistance or saved bytes")
	check(state.write_attempts == writes and state.gesture_status() == quota, "Replay makes zero save attempts and changes no ledger field")
	if not board._hint_message().is_empty():
		check(close.visible and close.size.x >= 44 and close.size.y >= 44 and not close.get_rect().intersects(board._grid), "Explanatory Collapse is reachable without covering board cells")


func _coalesced_drag(view: SubViewport, board: Control) -> void:
	var state := _begin(view, board, 7)
	var piece := 1
	var shape: Array = board.attempt.shape(piece, board.attempt.poses[piece].z)
	var from := _grab(board, piece)
	var to: Vector2 = board.cell_center(Vector2i.ZERO) + Vector2(shape.front()) * board._cell()
	_touch(view, from, true)
	for point in [from.lerp(to, 0.4), to]:
		var motion := InputEventScreenDrag.new()
		motion.position = point
		view.push_input(motion, true)
	_touch(view, to, false)
	check(state.poses[piece] == Vector3i(0, 0, 3), "Coalesced drag commits the latest witnessed cell")
	check(state.blocked_calls == 1, "Multiple same-frame cabin moves and release share one blocked-cell computation")


func _p01(view: SubViewport, board: Control) -> void:
	var state := _begin(view, board, 1)
	_layout(board, "free")
	await _shot(view, "p01-free")
	var before := _geometry(state)
	_button(view, board, "Hint")
	_layout(board, "replay")
	check(_geometry(state) == before and not board._hint_step.is_empty(), "One P01 tap directly authorizes a gesture without moving a partner")
	await _gesture_frames(view, board, state, "p01", [0.0, 0.72, 1.24])
	await _replay(view, board, state)
	var step: Dictionary = Support.cases()[0].witness[0]
	_place(view, board, board._hint_target(), Vector2i(step.x, step.y))
	check(state.placed_count() == 1 and state.history.size() == 1, "The first real drag during playback reaches the board")
	_layout(board, "empty")
	await _shot(view, "p01-empty")
	var saved := _bytes(state)
	_button(view, board, "Hint")
	check(_bytes(state) == saved, "P01 empty lantern never opens a paid panel or records another hint")


func _p02(view: SubViewport, board: Control) -> void:
	var state := _begin(view, board, 2)
	var before := _geometry(state)
	_button(view, board, "Hint")
	_layout(board, "replay")
	var target: int = board._hint_target()
	var rotation: int = state.poses[target].z
	var rotate := board.get_node("Rotate") as Button
	check(rotate.visible and board.selected == target, "P02 directly exposes the selected target's real rotation button")
	check(_geometry(state) == before, "P02 demonstration leaves real orientation unchanged")
	await _gesture_frames(view, board, state, "p02", [0.0, 0.36, 0.44, 0.52, 0.60])
	await _replay(view, board, state)
	_button(view, board, "Rotate")
	_finish_feedback(board)
	check(state.poses[target].z == (rotation + 1) % 4 and state.history.size() == 1, "The very first real Rotate touch rotates exactly once")
	_layout(board, "empty")
	await _shot(view, "p02-local-empty")
	var saved := _bytes(state)
	_button(view, board, "Hint")
	check(board._hint_message() == "本局提示已用完" and saved == _bytes(state), "Native P02 has only its free hint")
	check(board.GesturePaint.bubble_text(board._gesture_lamp, board.EXHAUSTED_COPY) == board._hint_message(),
		"The exhausted lantern and the header use the same copy")


func _p08(view: SubViewport, board: Control) -> void:
	var state := _begin(view, board, 8)
	_button(view, board, "Hint")
	_layout(board, "replay")
	var target: int = board._hint_target()
	var neighbor: Vector3i = state.poses[0]
	var spec: Dictionary = board._gesture_paint._spec
	check(spec.pocket_rect == board._slot_area, "P08 outlines the whole actual slot receiver, not the sample landing")
	check(board._slot_area.encloses(spec.target_rect), "P08 sample paper ends inside the real receiving slots")
	var refilled: Array[int] = board._pocket_layout(target)
	for slot in refilled.size():
		var waiting: int = refilled[slot]
		if waiting < 0 or waiting == target or slot / board.POCKET_PAGE_SIZE != board._page:
			continue
		var settled: Rect2 = board.piece_bounds(waiting)
		settled.position.x = board._pocket_slot_x(refilled, slot) - settled.size.x * 0.5
		check(not spec.target_rect.intersects(settled), "P08 sample landing clears every waiting partner's settled slot")
	await _gesture_frames(view, board, state, "p08", [0.0, 0.72, 1.24])
	await _replay(view, board, state)
	_drag(view, _grab(board, target), board._slot_area.get_center(), board)
	_finish_feedback(board)
	check(state.poses[target].x < 0 and state.poses[0] == neighbor, "P08 first touch returns only yellow to the pocket")
	_layout(board, "empty")
	await _shot(view, "p08-empty")
	var saved := _bytes(state)
	_button(view, board, "Hint")
	check(board._hint_message() == "本局提示已用完" and _bytes(state) == saved, "Native P08 cannot gain a second hint")
	var cold := CountAttempt.new(state._path, 8)
	board.begin(cold)
	_layout(board, "empty")
	cold.restart()
	check(cold.gesture_status().state == "exhausted", "Reopening or restarting native P08 preserves its spent free hint")


func _p08_return_boundaries(view: SubViewport, board: Control) -> void:
	for region in ["left", "right", "outside"]:
		var state := _begin(view, board, 8)
		_button(view, board, "Hint")
		var target: int = board._hint_target()
		var before := _geometry(state)
		var area: Rect2 = board._slot_area
		var to := Vector2(area.position.x + 2 if region == "left" else area.end.x - 2, area.get_center().y)
		if region == "outside":
			to = Vector2(area.get_center().x, board._pocket.position.y + 2)
		_drag(view, _grab(board, target), to)
		_finish_feedback(board)
		check(state.poses[target].x < 0 if region != "outside" else _geometry(state) == before, "P08 accepts full slot " + region + " with the first real drag; title is not a return zone")


func _off_route(view: SubViewport, board: Control) -> void:
	var state := _begin(view, board, 8)
	_button(view, board, "Hint")
	await process_frame
	RenderingServer.force_draw(false)
	_drag(view, _grab(board, board._hint_target()), board._slot_area.get_center())
	_finish_feedback(board)
	_layout(board, "empty")
	var preflight: int = state.gesture_preflight_count
	# Rotate a waiting partner instead of the witnessed next action.
	var waiting: int = board._pocket_slots.back()
	_tap(view, _grab(board, waiting))
	_button(view, board, "Rotate")
	_finish_feedback(board)
	_layout(board, "empty")
	check(state.gesture_preflight_count == preflight, "Legal off-prefix editing and lantern refresh never run a route probe")
	var saved := _bytes(state)
	var geometry := _geometry(state)
	state.force_timeout = true
	_button(view, board, "Hint")
	check(board._hint_step.is_empty(), "Native exhausted hint still gives a free way back off-route")
	check(_bytes(state) == saved and _geometry(state) == geometry, "Off-prefix request neither charges nor edits the puzzle")
	_layout(board, "empty")


func _heavy_rule(view: SubViewport, board: Control) -> void:
	for id in [5, 6]:
		var state := _begin(view, board, id)
		var label := "p%02d" % id
		var opening: String = board._pocket_instruction()
		check(opening == "- 拖伙伴登船 -",
			label + " keeps the unified default pocket footer")
		check(board._slot_area.grow(-6).encloses(board._pocket_footer()), label + " opening fits the pocket")
		await _shot(view, label + "-heavy-opening")
		var before := _geometry(state)
		_tap(view, _grab(board, 0))
		check(board.selected < 0 and board._rule_tip_piece == 0 and board._rule_tip_copy == board.RAIL_TIP_COPY
			and board._rule_tip_bubble_rect().has_area(),
			label + " fixed partner remains unselectable and shows the causal rail bubble")
		_tap(view, _grab(board, 1))
		var rule: String = board._pocket_instruction()
		check(board.selected == 1 and not board.get_node("Rotate").visible and rule == "- 拖伙伴登船 -"
			and board._rule_tip_piece == 1 and board._rule_tip_copy == board.HEAVY_TIP_COPY
			and board._rule_tip_bubble_rect().has_area(),
			label + " heavy selection keeps the clean footer and shows the near-partner causal bubble")
		var rotate := {"type": "rotate", "id": state.level.pieces[1].id}
		check(board._constraint_piece == 1 and board.get_node("Rotate").disabled and board._rotate_layout(1).is_empty()
			and not board._gesture_spec(rotate).has("control_rect") and not board._gesture_can_present(rotate),
			label + " tapping a waiting heavy piece produces ink only, never a knob or gesture target")
		check(board._slot_area.grow(-6).encloses(board._pocket_footer()), label + " selection fits the pocket")
		check(_geometry(state) == before and state.write_attempts == 0 and state.gesture.total_used == 0
			and state.assistance == Attempt.HELP_INDEPENDENT, label + " reading the rule costs no move, save or assistance")
		await _shot(view, label + "-heavy-selected")
		_button(view, board, "Hint")
		await process_frame
		RenderingServer.force_draw(false)
		var placement: Dictionary = Support.cases()[id - 1].witness[0]
		_place(view, board, 1, Vector2i(placement.x, placement.y))
		_button(view, board, "Hint")
		_layout(board, "empty")
		var saved := _bytes(state)
		var writes: int = state.write_attempts
		_tap(view, _grab(board, 2))
		check(board.get_node("Rotate").visible and board._pocket_instruction() == "- 拖伙伴登船 -", label + " ordinary selection restores the knob and standard text")
		_tap(view, _grab(board, 1))
		check(board._constraint_piece == 1 and not board._gesture_spec(rotate).has("control_rect")
			and not board.get_node("Rotate").visible, label + " tapping a boarded heavy piece does not expose the former knob")
		check(board._rule_tip_piece == 1 and board._rule_tip_copy == board.HEAVY_IN_BAY_TIP_COPY
			and board._hint_message() == "本局提示已用完" and board._hint_note_visible(),
			label + " board reselection explains the in-bay rule via bubble alongside exhausted credit")
		check(state.gesture.total_used == 1 and state.write_attempts == writes and _bytes(state) == saved,
			label + " reselecting a heavy partner preserves the spent grant")
		await _shot(view, label + "-heavy-empty")
		var turn: int = state.poses[1].z
		_button(view, board, "TurnLeft")
		_finish_feedback(board)
		check(state.poses[1].z == (turn + 1) % 4, label + " the real cabin button still turns a fully enclosed heavy partner")
		var control := board.get_node("TurnLeft") as Button
		var initial := control.get_rect()
		_tap(view, _grab(board, 1))
		var disk: Rect2 = board._refusal_disk(board.piece_bounds(1))
		check(board._constraint_piece == 1 and not disk.grow(2.0).intersects(initial)
			and initial == control.get_rect() and not board._gesture_spec(rotate).has("control_rect"),
			label + " top-row refusal clears the cabin key without moving it or adding a gesture target")
	var paired := _begin(view, board, 26)
	_button(view, board, "LockRight")
	_finish_feedback(board)
	_place(view, board, 4, Vector2i(1, 0))
	var snapshot := _geometry(paired)
	check(paired.held_cabin == 1 and paired.poses[4].x == 1, "P26 left heavy beside the right cabin lock")
	for edge in [0.0, 1.0]:
		_tap(view, _grab(board, 4))
		var bubble: Rect2 = board._refusal_disk(board.piece_bounds(4))
		check(board._constraint_piece == 4 and not bubble.intersects(board.get_node("LockLeft").get_rect()),
			"P26 top-row feedback stays clear of the lock hit area")
		_tap(view, bubble.get_center() + Vector2.UP * (bubble.size.y * 0.5 - 0.5) * edge)
		check(_geometry(paired) == snapshot and not board.get_node("Rotate").visible,
			"Touching the bubble center or rim never turns, changes a lock or records a move")
	_begin(view, board, 29)
	_tap(view, _grab(board, 3))
	var paged: String = board._pocket_instruction()
	check(paged == "- 拖伙伴登船，横滑翻页 -" and board._rule_tip_piece == 3 and board._rule_tip_copy == board.HEAVY_TIP_COPY
		and board._slot_area.grow(-6).encloses(board._pocket_footer()),
		"P29 second heavy partner J keeps the swipe footer and shows the causal heavy bubble")
	await _shot(view, "p29-heavy-paged")


func _p07_blocked_rotation(view: SubViewport, board: Control) -> void:
	var state := _begin(view, board, 7)
	var turn := board.get_node("TurnLeft") as Button
	var rotate := board.get_node("Rotate") as Button
	for i in 3:
		_button(view, board, "TurnLeft")
		_finish_feedback(board)
	for piece in [1, 2]:
		_tap(view, _grab(board, piece))
		for i in (3 if piece == 1 else 1):
			_button(view, board, "Rotate")
			_finish_feedback(board)
	_place(view, board, 2, Vector2i.ZERO)
	check(state.poses == [Vector3i(1, 1, 2), Vector3i(-1, -1, 2), Vector3i(0, 0, 1), Vector3i(-1, -1, 0)]
		and state.blocked_cells(2, Vector3i(0, 0, 2)) == [Vector2i(2, 1)], "P07 purple C would overlap fixed green A")
	var before := _geometry(state)
	_tap(view, Vector2(4, board._safe.end.y - 6))
	_tap(view, _grab(board, 2))
	check(board.selected == 2 and rotate.visible and not rotate.disabled and not board._rotate_layout(2).enabled,
		"Blocked C keeps a tappable gray knob")
	check(board._rule_tip_piece < 0 and board._constraint_piece < 0, "A blocked ordinary partner is not marked heavy")
	check(not board._gesture_can_present({"type": "rotate", "id": "C"}), "No gesture can point at the gray knob")
	await _shot(view, "p07-blocked-rotation")
	var reserved := turn.get_rect()
	check(not reserved.intersects(rotate.get_rect()), "The cabin and gray knob have distinct targets")
	_touch(view, reserved.get_center(), true)
	check(board._turn_press == 0 and turn.get_rect() == reserved, "The cabin receives the touch without jumping")
	_touch(view, Vector2.ZERO, false)
	check(_geometry(state) == before and board._blocked_after_release.is_empty(), "Cancelled preview does not attempt a blocked rotation")
	_drag(view, _grab(board, 2), board._slot_area.get_center(), board)
	_finish_feedback(board)
	check(state.poses[2] == Vector3i(-1, -1, 1) and rotate.visible and not rotate.disabled, "Returning C restores its pocket knob")
	_button(view, board, "Rotate")
	_finish_feedback(board)
	check(state.poses[2] == Vector3i(-1, -1, 2), "The restored knob rotates C once")
	for i in 2:
		_button(view, board, "Undo")
		_finish_feedback(board)
	check(state.poses == before[0] and board.selected == 2 and rotate.visible and not rotate.disabled
		and not board._rotate_layout(2).enabled, "Undoing the return restores the tappable gray knob")


func _p07_recovery(view: SubViewport, board: Control) -> void:
	var state := _begin(view, board, 7)
	for i in 3:
		_button(view, board, "TurnLeft")
		_finish_feedback(board)
	check(state._cabin_turns == [3], "P07 player turned the empty cabin three times")
	state._history_truncated = true
	var geometry := _geometry(state)
	_button(view, board, "Hint")
	check(board._hint_step == {"type": "turnCabin", "index": 0} and board._gesture_paint.visible,
		"P07 solves the live phase and demonstrates the real turn control after undo truncation")
	check(_geometry(state) == geometry and state.gesture.total_used == 1, "P07 Hint observes geometry and records one reveal")
	check("转船舱" in board.get_node("Hint").accessibility_description, "P07 turn button is named in the audible hint")
	board._gesture_paint.seek(0.18)
	await _shot(view, "p07-recovered-turn")
	await process_frame
	RenderingServer.force_draw(false)
	var writes: int = state.write_attempts
	var used: int = state.gesture.total_used
	board.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	board.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
	board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	check(not board._gesture_paint.visible, "Resume never auto-plays P07")
	_button(view, board, "Hint")
	check(board._gesture_paint.visible and state.write_attempts == writes and state.gesture.total_used == used,
		"P07 can replay after resume without another write or charge")
	await _replay(view, board, state)


func _gesture_frames(view: SubViewport, board: Control, state: RefCounted, key: String, times: Array) -> void:
	await process_frame
	RenderingServer.force_draw(false)
	var geometry := _geometry(state)
	var writes: int = state.write_attempts
	var ink: Control = board._gesture_paint
	check(ink.visible and ink.mouse_filter == Control.MOUSE_FILTER_IGNORE, "Gesture and paper are visible but never consume input")
	for tick in times:
		ink.seek(tick)
		await _shot(view, "%s-gesture-%03d" % [key, int(tick * 100)])
		check(_geometry(state) == geometry and state.write_attempts == writes, "Every sampled gesture frame is read-only")
	ink.seek(ink.duration() + 0.1)
	check(not ink.visible, "Demonstration ends once, without looping")
	_button(view, board, "Hint")
	check(ink.visible and ink.elapsed < 0.1, "Explicit replay restarts the gesture clock")
	check(board.wechat_has_motion(), "A playing hint stays on the active WeChat frame rate after touch ends")
	board.set_reduced_motion(true)
	_button(view, board, "Hint")
	check(ink.visible and ink.reduced and not ink.is_processing(), "Reduced motion is a readable stationary gesture")
	check(not board.wechat_has_motion(), "A stationary reduced-motion hint can use the idle frame rate")
	await _shot(view, key + "-reduced")
	board.set_reduced_motion(false)
	_button(view, board, "Hint")
	check(_geometry(state) == geometry and state.write_attempts == writes, "Reduced motion and explicit replay are also read-only")


func _refused_save(view: SubViewport, board: Control) -> void:
	var state := _begin(view, board, 2)
	var geometry := _geometry(state)
	check(DirAccess.make_dir_absolute(state._path + ".tmp") == OK, "Create isolated first authorization write refusal")
	_button(view, board, "Hint")
	check(not board._gesture_paint.visible and board._hint_step.is_empty() and board.selected < 0, "Refused authorization reveals no target, knob or paper")
	check(_geometry(state) == geometry and state.gesture_status().total_used == 0 and not state.ever_assisted, "Refused authorization does not spend quota or fabricate assistance")
	DirAccess.remove_absolute(state._path + ".tmp")
	_button(view, board, "Hint")
	_layout(board, "replay")
	check(board._gesture_paint.visible, "A new explicit request retries after storage recovers")
	await process_frame
	var replacement := Attempt.new(state._path, 2)
	check(replacement.record_hint(3), "Newer hint takes ownership")
	var saved := _bytes(state)
	_button(view, board, "Hint")
	check(not board._gesture_paint.visible and _bytes(state) == saved, "Stale board cannot replay over a newer attempt or overwrite its bytes")


func _before_first_frame(view: SubViewport, board: Control) -> void:
	var state := _begin(view, board, 1)
	_button(view, board, "Hint")
	var order: String = state.gesture_status().request_id
	check(not state.gesture.authorization.presented, "Same-frame interruption fixture precedes the first actual draw")
	_place(view, board, board._hint_target(), Vector2i(0, 0))
	_layout(board, "claim")
	await _shot(view, "p01-claim")
	check(state.gesture_status().request_id == order and state.gesture_status().total_used == 1, "A step completed before its first visible frame preserves the original counted request")
	var writes: int = state.write_attempts
	_button(view, board, "Hint")
	check(board._gesture_paint.visible and state.write_attempts == writes + 1 and state.gesture.total_used == 1
		and state.gesture.authorization.id == order, "Two steps remaining can reuse the interrupted entitlement without another charge")


func _foreground(view: SubViewport, board: Control) -> void:
	var state := _begin(view, board, 2)
	board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
	var writes: int = state.write_attempts
	_button(view, board, "Hint")
	check(not board._gesture_paint.visible and state.gesture_status().total_used == 0 and state.write_attempts == writes, "An unfocused board cannot authorize or reveal through Hint")
	board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	check(not board._gesture_paint.visible, "Returning focus does not automatically start a gesture")
	_button(view, board, "Hint")
	await process_frame
	RenderingServer.force_draw(false)
	check(board._gesture_paint.visible and state.gesture.authorization.presented, "Explicit foreground request shows and records its first frame")
	writes = state.write_attempts
	board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
	check(not board._gesture_paint.visible, "Focus loss immediately removes hand and paper")
	board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	check(not board._gesture_paint.visible, "Focus recovery never automatically resumes the stopped gesture")
	board.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	_button(view, board, "Hint")
	check(not board._gesture_paint.visible and state.write_attempts == writes, "Suspended replay cannot show or write")
	board.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
	check(not board._gesture_paint.visible, "Resume also leaves the gesture stopped")
	_button(view, board, "Hint")
	check(board._gesture_paint.visible and state.write_attempts == writes, "Only explicit Hint replays after resume, without another write")


# Each prefix starts a separate real attempt: quota cannot accidentally hide a
# late action type, and the authorization still goes through the actual Hint.
func _all_prefixes(view: SubViewport, board: Control) -> void:
	var coverage: Dictionary = {}
	var cabin_patterns: Dictionary = {}
	var locks := 0
	var unlocks := 0
	var prefixes := 0
	for record: Dictionary in Support.cases():
		for prefix in record.witness.size() - 1:
			var label := "P%02d prefix %d at %d safe%d" % [int(record.id), prefix, view.size.x, safe_bottom]
			var state := _begin(view, board, int(record.id))
			for prior: Dictionary in record.witness.slice(0, prefix):
				check(Support.apply(state, prior, board), label + " accepts its real witness prefix")
				_finish_feedback(board)
			var action: Dictionary = record.witness[prefix]
			var before := _geometry(state)
			_button(view, board, "Hint")
			# Auto-paging is deliberately slower than a frame; let its actual
			# settle callback choose the visible source and start the hand.
			if not board._gesture_paint.visible:
				await create_timer(0.5).timeout
			await process_frame
			RenderingServer.force_draw(false)
			if not board._gesture_paint.visible:
				print("Gesture visibility diagnostic: ", label, " ", {
					"frame": Engine.get_process_frames(), "ticks_ms": Time.get_ticks_msec(),
					"gate": board._gesture_can_present(action), "active": board._active,
					"focused": board._gesture_focused, "paused": board._gesture_paused,
					"tree_visible": board.is_visible_in_tree(), "ink_visible": board._gesture_paint.visible,
					"elapsed": board._gesture_paint.elapsed, "duration": board._gesture_paint.duration(),
					"page": board._page, "play_page": board._gesture_play_page,
					"page_timer": board._gesture_page_pause.time_left, "page_shift": board._page_shift,
					"action": action, "hint_step": board._hint_step, "status": state.gesture_status(),
					"authorization": state.gesture.authorization, "saved_bytes": _bytes(state).size()})
			check(not board._hint_step.is_empty() and _same_action(board._hint_step, action), label + " authorizes the exact witnessed action")
			check(board._gesture_paint.visible, label + " presents a real gesture")
			check(_geometry(state) == before, label + " authorization does not move geometry")
			if board._hint_step.is_empty() or not board._gesture_paint.visible:
				continue
			prefixes += 1
			coverage[action.type] = true
			var spec: Dictionary = board._gesture_paint._spec
			check(board._gesture_paint.can_present(spec), label + " actual layout is presentable")
			_layout(board, "replay")
			_action_buttons(board, label)
			var close := board.get_node("Collapse") as Button
			check(close.visible == not board._hint_message().is_empty(), label + " only text-bearing hints expose Collapse")
			match str(action.type):
				"rotate":
					check(board.selected == board._hint_target() and board.get_node("Rotate").visible, label + " selects the actual rotation target")
				"turnCabin":
					var groups: Array = state.cabin_turn_status(int(action.index)).groups
					var painted: Array = spec.get("cabin_groups", [])
					check(painted.size() == groups.size(), label + " paints every moving cabin")
					var directions: Array = []
					for group_index in mini(groups.size(), painted.size()):
						var group: Dictionary = groups[group_index]
						var ink: Dictionary = painted[group_index]
						var bay: Rect2i = state.cabins[int(group.index)]
						var expected := Rect2(board._grid.position + Vector2(bay.position) * board._cell(), Vector2(bay.size) * board._cell())
						check(ink.rect == expected and int(ink.turns) == (-1 if int(group.turns) == 3 else int(group.turns)) and ink.parts.size() == group.carried.size(), label + " retains cabin geometry, carried pieces and signed direction")
						directions.append(int(ink.turns))
					cabin_patterns[str(action.index) + ":" + str(directions)] = true
				"return":
					check(board._slot_area.encloses(spec.target_rect), label + " return paper lands in the actual receiver")
					# The page re-centres after the drop, so compare against the refilled slots.
					var refilled: Array[int] = board._pocket_layout(board._hint_target())
					for slot in refilled.size():
						var waiting: int = refilled[slot]
						if waiting < 0 or waiting == board._hint_target() or slot / board.POCKET_PAGE_SIZE != board._page:
							continue
						var settled: Rect2 = board.piece_bounds(waiting)
						settled.position.x = board._pocket_slot_x(refilled, slot) - settled.size.x * 0.5
						check(not spec.target_rect.intersects(settled), "%s return paper clears every waiting partner's settled slot: target=%s waiting=%d slot=%d settled=%s refilled=%s" % [label, spec.target_rect, waiting, slot, settled, refilled])
				"holdCabin":
					check(spec.get("kind") == "holdCabin", label + " uses lock ink rather than rotation ink")
					if state.held_cabin == int(action.index):
						unlocks += 1
					else:
						locks += 1
			var writes: int = state.write_attempts
			var saved := _bytes(state)
			board._gesture_paint.seek(0.5)
			await _shot(view, "p%02d-prefix%02d-%s" % [int(record.id), prefix, str(action.type)])
			if action.type == "return":
				board._gesture_paint.seek(1.24)
				await _shot(view, "p%02d-prefix%02d-return-landing" % [int(record.id), prefix])
			check(_geometry(state) == before and state.write_attempts == writes and _bytes(state) == saved, label + " sampled ink is read-only")
			# Clearing ordinary selection must not lose the authorized rotation
			# target: an explicit replay restores its actual knob.
			_tap(view, Vector2(4, board._safe.end.y - 6))
			check(not board._gesture_paint.visible, label + " first board touch stops the hand")
			_button(view, board, "Hint")
			if not board._gesture_paint.visible:
				await create_timer(0.5).timeout
			check(board._gesture_paint.visible and state.write_attempts == writes and _bytes(state) == saved, label + " replay is free of writes")
			if action.type == "rotate":
				check(board.selected == board._hint_target() and board.get_node("Rotate").visible, label + " replay restores its selected rotation knob")
			var expected := Attempt.new("", int(record.id))
			for step: Dictionary in record.witness.slice(0, prefix + 1):
				check(Support.apply(expected, step), label + " expected witness is legal")
			_real_action(view, board, action)
			check(state.poses == expected.poses and state._cabin_turns == expected._cabin_turns and state.held_cabin == expected.held_cabin and state.history.size() == prefix + 1,
				label + " first real action commits exactly the witnessed geometry once")
	for kind in ["place", "rotate", "return", "turnCabin", "holdCabin"]:
		check(coverage.has(kind), "All-level real inputs include " + kind)
	check(cabin_patterns.size() >= 3 and locks > 0, "All-level authorized inputs cover independent/coupled turns and lock/switch")
	print("Gesture scene prefixes: ", prefixes, " at ", view.size, " safe", safe_bottom, "; cabin patterns ", cabin_patterns.keys(), "; lock/unlock ", locks, "/", unlocks)


func _action_buttons(board: Control, label: String) -> void:
	var controls: Array[Control] = []
	for key in ["Back", "Menu", "Undo", "Hint", "Rotate", "TurnLeft", "TurnRight", "LockLeft", "LockRight", "Collapse"]:
		var button := board.get_node(key) as Control
		if not button.visible:
			continue
		var hit := button.get_rect()
		check(hit.size.x >= 43.99 and hit.size.y >= 43.99 and board._safe.encloses(hit), label + " " + key + " has a safe 44px target: " + str(hit) + " safe " + str(board._safe))
		check(not hit.intersects(board._grid), label + " " + key + " clears playable cells")
		for other in controls:
			check(not hit.intersects(other.get_rect()), label + " " + key + " does not overlap " + other.name)
		controls.append(button)


func _real_action(view: SubViewport, board: Control, action: Dictionary) -> void:
	match str(action.type):
		"place": _place(view, board, board._hint_target(), Vector2i(action.x, action.y))
		"return": _drag(view, _grab(board, board._hint_target()), board._slot_area.get_center(), board)
		"rotate": _button(view, board, "Rotate")
		"turnCabin": _button(view, board, "TurnLeft" if int(action.index) == 0 else "TurnRight")
		"holdCabin": _button(view, board, "LockLeft" if int(action.index) == 0 else "LockRight")
	_finish_feedback(board)


func _cross_page_interruptions(view: SubViewport, board: Control) -> void:
	for id in [9, 17, 29]:
		for interruption in ["page", "focus", "resize", "touch", "restart"]:
			var state := _begin(view, board, id)
			board._page = board._page_count() - 1
			board._update_tools()
			var before := _geometry(state)
			_button(view, board, "Hint")
			check(not board._hint_step.is_empty() and board._piece_visible(board._hint_target()), "Cross-page authorization exposes only its target page")
			check(not board._gesture_paint.visible and not state.gesture.authorization.presented, "Cross-page hand waits for page settling before its first frame")
			match interruption:
				"page": board._turn_page(1)
				"focus": board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
				"resize": board.fit(board._safe, board._unit)
				"touch": _tap(view, Vector2(4, board._safe.end.y - 6))
				"restart":
					var newer := Attempt.new(state._path, id)
					check(newer.record_hint(3), "Newer hint takes ownership during page motion")
			await create_timer(0.5).timeout
			check(not board._gesture_paint.visible and _geometry(state) == before and not state.gesture.authorization.presented, "Cross-page " + interruption + " invalidates the pending gesture without moving or consuming presentation")
			if interruption == "restart":
				check(Attempt.new(state._path, id).attempt_id != state.attempt_id, "Delayed presentation preserves newer attempt ownership")
				await _shot(view, "p%02d-cross-page-stale" % id)
				continue
			board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
			_button(view, board, "Hint")
			await create_timer(0.5).timeout
			await process_frame
			RenderingServer.force_draw(false)
			check(board._gesture_paint.visible and state.gesture.authorization.presented and state.gesture_status().total_used == 1, "Explicit replay after cross-page " + interruption + " presents the original entitlement")
			await _shot(view, "p%02d-cross-page-%s" % [id, interruption])


func _p03_finish(view: SubViewport, board: Control) -> void:
	var opening := _begin(view, board, 1)
	_place(view, board, 0, Vector2i.ZERO)
	_button(view, board, "Hint")
	check(board._gesture_paint.visible and opening.placed_count() == 1 and opening.gesture.total_used == 1,
		"P01 shows the penultimate placement without moving it")
	await _shot(view, "p01-two-steps")
	var state := _begin(view, board, 3)
	_button(view, board, "TurnLeft")
	_finish_feedback(board)
	_layout(board, "free")
	var saved := _bytes(state)
	_button(view, board, "Hint")
	check(not board._gesture_paint.visible and board._hint_step.is_empty(), "P03 protects its one remaining placement")
	check(board._hint_message() == "还差最后一步", "P03 ending uses exact singular copy")
	check(_bytes(state) == saved, "P03 protected ending does not charge or write")
	await _shot(view, "p03-last-step")
	state = _begin(view, board, 3)
	_button(view, board, "Hint")
	await process_frame
	RenderingServer.force_draw(false)
	_button(view, board, "TurnLeft")
	_finish_feedback(board)
	_layout(board, "empty")
	saved = _bytes(state)
	_button(view, board, "Hint")
	check(board._hint_message() == "本局提示已用完" and _bytes(state) == saved, "P03 already-consumed opening keeps its exhausted entitlement truthful")
	await _shot(view, "p03-used-last-step")


# The authored hint route contains lock/switch actions but no unlock action.
# Verify the existing real unlock and its ink snapshot separately, without
# pretending this synthetic view is a commercially authorized witness step.
func _lock_semantics(view: SubViewport, board: Control) -> void:
	var state := _begin(view, board, 28)
	check(state.held_cabin == 1, "P28 starts with its right lock engaged")
	var spec: Dictionary = board._gesture_spec({"type": "holdCabin", "index": 1})
	check(spec.get("kind") == "holdCabin" and board._gesture_paint.can_present(spec), "Already-held cabin has a valid lock-control ink snapshot")
	var poses: Array = state.poses.duplicate()
	_button(view, board, "LockRight")
	_finish_feedback(board)
	check(state.held_cabin == -1 and state.poses == poses and state.history.size() == 1, "Tapping engaged lock releases exactly once without rotating partners")
	await _shot(view, "p28-real-unlock")
	_button(view, board, "Undo")
	_finish_feedback(board)
	check(state.held_cabin == 1 and state.poses == poses, "Undo restores the original held side")


func _same_action(actual: Dictionary, expected: Dictionary) -> bool:
	# The fixture is parsed JSON (float coordinates), the catalog is a Godot
	# resource (integer coordinates). Fixture-only accepted metadata is not
	# part of an authorized action. Compare semantic fields explicitly.
	for key in ["type", "id", "index", "x", "y"]:
		if actual.get(key) != expected.get(key):
			return false
	return true
