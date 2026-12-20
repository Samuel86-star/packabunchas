extends SceneTree

const Scene := preload("res://scenes/starport-convoy/convoy_board.tscn")
const Attempt := preload("res://scenes/starport-convoy/convoy_attempt.gd")
const Fixtures := preload("res://tests/ch1_fixtures.gd")
var failures: Array[String] = []
var fixture := "/tmp/convoy-gesture-board-%d" % OS.get_process_id()
var capture := ""
var view: SubViewport
var board: Control
var safe := Rect2()

class FakeChannel extends RefCounted:
	func enabled() -> bool:
		return true
	func configured(channel: String) -> bool:
		return channel in ["share", "video"]
	func available(channel: String) -> bool:
		return configured(channel)
	func start(_channel: String, _id: String) -> String:
		return "waiting"
	func result(_channel: String, _id: String) -> String:
		return "waiting"
	func ack(_channel: String, _id: String) -> void:
		pass


func _initialize() -> void:
	_run.call_deferred()


func check(ok: bool, message: String) -> void:
	if not ok:
		failures.append(message)
		printerr("FAIL: ", message)


func _run() -> void:
	DirAccess.make_dir_recursive_absolute(fixture)
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--capture="):
			capture = arg.trim_prefix("--capture=")
			DirAccess.make_dir_recursive_absolute(capture)
	view = SubViewport.new()
	view.size = Vector2i(390, 844)
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(view)
	board = Scene.instantiate()
	view.add_child(board)
	board.set_sound_enabled(false)
	board._hint_channel = FakeChannel.new()
	board.begin(Attempt.open("", 1), false)
	board.fit(Rect2(0, 0, 390, 810))
	await process_frame
	check(board.get("_gesture_paint") != null, "Convoy owns a read-only gesture paint layer")
	if failures.is_empty():
		await _all_sizes()
		await _gesture_timing_and_input()
		await _failure_scene()
		await _foreground_lifecycle()
	view.queue_free()
	await process_frame
	if failures.is_empty():
		print("PASS: convoy six-state lantern, 44px gestures, first-touch continuity and preserved failure scenes")
	quit(0 if failures.is_empty() else 1)


func _begin(number: int, label: String):
	var a = Attempt.open(fixture.path_join(label), number)
	a.share_hints_enabled = true
	a.video_hints_enabled = true
	board.begin(a, false)
	board.fit(safe)
	return a


func _all_sizes() -> void:
	for pixels in [Vector2i(320, 568), Vector2i(390, 844)]:
		for bottom in [0, 34]:
			view.size = pixels
			board.size = Vector2(pixels)
			safe = Rect2(0, 0, pixels.x, pixels.y - bottom)
			await process_frame
			_begin(5, "six-%d-%d" % [pixels.x, bottom])
			_lamp_layout("free1")
			await _shot("free1-%d-safe%d" % [pixels.x, bottom])
			board._open_hint()
			_lamp_layout("replay")
			await _shot("replay-%d-safe%d" % [pixels.x, bottom])
			board.attempt.gesture_mark_presented(board.attempt.gesture.authorization.get("id", ""))
			board.attempt.apply_stroke(board._hint_step.cells, board._hint_step.erase)
			board._on_edit()
			_lamp_layout("share")
			await _shot("share-%d-safe%d" % [pixels.x, bottom])
			var order: Dictionary = board.attempt.confirm_gesture("share")
			board.attempt.resolve_gesture_request(order.request_id, "share_return")
			_lamp_layout("claim")
			await _shot("claim-%d-safe%d" % [pixels.x, bottom])
			board.attempt.claim_gesture()
			board.attempt.gesture_mark_presented(board.attempt.gesture.authorization.get("id", ""))
			board.attempt.apply_stroke(board.attempt.gesture.authorization.action.cells, board.attempt.gesture.authorization.action.erase)
			board._on_edit()
			_lamp_layout("video")
			await _shot("video-%d-safe%d" % [pixels.x, bottom])
			order = board.attempt.confirm_gesture("video")
			check(order.get("state") == "waiting", "Video order persists: %s" % order)
			if order.get("state") != "waiting":
				continue
			board.attempt.resolve_gesture_request(order.request_id, "video_complete")
			board.attempt.claim_gesture()
			board.attempt.gesture_mark_presented(board.attempt.gesture.authorization.get("id", ""))
			board.attempt.apply_stroke(board.attempt.gesture.authorization.action.cells, board.attempt.gesture.authorization.action.erase)
			board._on_edit()
			_lamp_layout("empty")
			await _shot("empty-%d-safe%d" % [pixels.x, bottom])


func _lamp_layout(expected: String) -> void:
	board._refresh()
	RenderingServer.force_draw(false)
	RenderingServer.force_sync()
	var actual := str(board._gesture_lamp)
	var aliases := {"free1": "free"}
	check(actual == aliases.get(expected, expected), "Lantern state %s: actual=%s status=%s" % [expected, actual, board.attempt.gesture_status()])
	check(board.hint_label() == "提示", "Hint keeps one persistent label")
	var core: Rect2 = board.target("Hint")._core
	check(core.is_equal_approx(board.layout.actions[1]), "Hint core remains the original toolbar rectangle")
	var lamp: Rect2 = board._hint_lamp_rect()
	var ink: Rect2 = board.art.hint_label_rect(board)
	if expected in ["free1", "video", "claim"]:
		var at: Vector2 = board.GestureMark.toolbar_badge_center(lamp.get_center(), 1.0, ink)
		var badge := Rect2(at - Vector2.ONE * 10, Vector2.ONE * 20)
		check(not badge.intersects(board.layout.guide) and not badge.intersects(board.layout.actions[2]), expected + " badge clears paper and Trial")
		check(core.encloses(badge) and not badge.intersects(lamp) and not badge.intersects(ink)
			and badge.position.x >= ink.end.x and at.y < ink.position.y,
			expected + " badge sits just above and to the right of the final Hint glyph")
	if expected in ["replay", "share", "empty"]:
		var bubble: Rect2 = board._gesture_bubble_rect()
		check(bubble.has_area() and not bubble.intersects(board.layout.guide) and not bubble.intersects(board.layout.actions[2]), expected + " bubble clears paper and Trial")
		check(not bubble.intersects(board._hint_lamp_rect()), expected + " bubble clears lamp")
		var tip: Vector2 = board.GestureMark.bubble_tip(lamp.get_center(), bubble, 1.0, ink)
		check(tip.x > ink.end.x and tip.distance_to(Vector2(ink.end.x, ink.position.y)) <= 4
			and tip.y > bubble.end.y and core.has_point(tip), expected + " paper points to the last Hint glyph")
		var hint: Button = board.target("Hint")
		check(hint._paper == bubble and hint._has_point(bubble.position + Vector2(4, 1) - hint.position),
			expected + " paper edge belongs to Hint")
		check(board.target("Hint").get_rect().encloses(bubble) and not bubble.intersects(board.layout.actions[0]),
			expected + " only Hint owns the paper")
		check(not bubble.intersects(ink), expected + " bubble clears current Hint glyphs")


func _gesture_timing_and_input() -> void:
	safe = Rect2(0, 0, 320, 534)
	view.size = Vector2i(320, 568)
	board.size = Vector2(320, 568)
	_begin(44, "timing")
	board._open_hint()
	var paint: Control = board._gesture_paint
	check(paint.mouse_filter == Control.MOUSE_FILTER_IGNORE and paint.visible, "Gesture layer ignores input and plays")
	check(board._hint_step.cells.size() == 3 and paint.duration() >= 2.0, "Two-edge draw has readable start/end dwell")
	paint.seek(0.0)
	var start: Dictionary = paint.snapshot()
	await _shot("c44-draw-start")
	paint.seek(0.25)
	check(paint.snapshot().hand_tip == start.hand_tip, "Draw holds its starting contact for 250ms")
	paint.seek(1.65)
	check(board.wechat_has_motion(), "Real draw outlasts the host touch window")
	check(paint.snapshot().hand_tip == board.cell_center(board.cell_of(board._hint_step.cells.back())), "Draw ends at the third real cell")
	await _shot("c44-draw-end")
	paint.seek(paint.duration() - 0.001)
	paint._process(0.002)
	check(not paint.visible and not paint.is_processing(), "Finished gesture stops processing")
	board._sync_process()
	check(not board.is_processing() and not board.wechat_has_motion(), "Finished gesture releases native and host activity")

	_begin(15, "erase-timing")
	board._open_hint()
	check(board._hint_step.erase and board._hint_step.cells.size() == 2, "C15 demonstrates two connected erase cells")
	paint.seek(0.20)
	check(paint.snapshot().selection_alpha > 0.0 and paint.snapshot().hand_tip == board.cell_center(board.cell_of(board._hint_step.cells[0])), "Erase first shows a selected ring")
	await _shot("c15-erase-select")
	paint.seek(0.24)
	check(paint.snapshot().selection_alpha > 0.0, "Selection dwell lasts at least 250ms")
	paint.seek(1.4)
	check(paint.snapshot().hand_tip == board.cell_center(board.cell_of(board._hint_step.cells[1])), "Continuous erase reaches the connected second cell")
	await _shot("c15-erase-connected")

	var c22 = _begin(22, "c22-capture")
	var seeded: Dictionary = c22._gesture_authorize({"cells": [[0, 0]], "erase": true}, "free")
	check(seeded.get("state") == "authorized", "C22 capture seeds a verified erase")
	board._open_hint()
	paint.seek(0.20)
	await _shot("c22-erase-selected")

	var fused = _begin(22, "fuse-capture")
	var fallback: Dictionary = fused.gesture_preflight()
	fused.apply_stroke(fallback.action.cells, fallback.action.erase)
	board._on_edit()
	board._open_hint()
	check(board._gesture_copy == "当前路线分叉较大，可撤销或局部清空后重排", "Fuse capture uses its exact short note")
	await _shot("bulldozer-fuse")

	_begin(44, "first-touch")
	board._open_hint()
	var before: Dictionary = board.attempt._record()
	var cells: Array = board._hint_step.cells.duplicate(true)
	var touch := InputEventScreenTouch.new()
	touch.index = 71
	touch.pressed = true
	touch.position = board.canvas_point(board.cell_center(board.cell_of(cells[0])))
	view.push_input(touch, true)
	check(not paint.visible and board._pointer == 71, "First real press interrupts and owns the same stroke")
	var previous := touch.position
	for value in cells.slice(1):
		var drag := InputEventScreenDrag.new()
		drag.index = 71
		drag.position = board.canvas_point(board.cell_center(board.cell_of(value)))
		drag.relative = drag.position - previous
		view.push_input(drag, true)
		previous = drag.position
	touch.position = previous
	touch.pressed = false
	view.push_input(touch, true)
	check(board.attempt.tracks != before.tracks and board.attempt.history.size() == 1, "The interrupting first touch completes the real draw: cells=%s tracks=%s history=%d" % [cells, board.attempt.tracks, board.attempt.history.size()])

	board.set_reduced_motion(true)
	_begin(44, "reduced")
	board._open_hint()
	check(paint.visible and not paint.is_processing() and paint.snapshot().reduced, "Reduced motion presents a static readable gesture")
	check(not board.is_processing() and not board.wechat_has_motion(), "Reduced static gesture leaves the board and host idle")
	await _shot("reduced-draw")


func _failure_scene() -> void:
	for pixels in [Vector2i(320, 568), Vector2i(390, 844)]:
		for bottom in [0, 34]:
			view.size = pixels
			board.size = Vector2(pixels)
			safe = Rect2(0, 0, pixels.x, pixels.y - bottom)
			await process_frame
			for item in [[3, "direct-order"], [49, "stop-rear-end"]]:
				var number: int = item[0]
				var sample: Dictionary = {}
				for candidate in Fixtures.audit("convoy", number).counterexamples:
					if number == 3 and candidate.id == item[1]:
						sample = candidate
					elif number == 49 and candidate.get("result", {}).get("code", "") == "collision":
						var probe = Attempt.open("", number)
						for operation in candidate.routes:
							probe.apply_stroke(operation.cells, operation.get("erase", false))
						var sim: Dictionary = probe.trial()
						if sim.get("status") == "failure" and sim.error.get("attempts", []).any(func(step): return step.get("wait", false)):
							sample = candidate
				if sample.is_empty():
					continue
				var a = _begin(number, "failure-%d-%d-%d" % [number, pixels.x, bottom])
				for operation in sample.routes:
					a.apply_stroke(operation.cells, operation.get("erase", false))
				board.trial()
				board.advance_trial(100)
				board.fail_fx.settle()
				var replay: Dictionary = board.replay_data.duplicate(true)
				var trial: Dictionary = board._trial.duplicate(true)
				var tick: int = board.trial_tick
				var boats: Array = board.visible_boats()
				if number == 49:
					check(board.note_lines()[1] == "前车停一拍，后车错开", "Stop rear-end uses the short causal note")
				board._open_hint()
				check(board.replay_data == replay and board._trial == trial and board.trial_tick == tick and board.visible_boats() == boats, "C%02d hint preserves its exact failure scene" % number)
				await _shot("failure-c%02d-%d-safe%d" % [number, pixels.x, bottom])
				board._close_hint()
				check(board.replay_data == replay and board.visible_boats() == boats, "C%02d close restores the same failure scene" % number)


func _click_hint() -> void:
	var point: Vector2 = board.canvas_point(board.target("Hint")._core.get_center())
	for pressed in [true, false]:
		var event := InputEventMouseButton.new()
		event.button_index = MOUSE_BUTTON_LEFT
		event.position = point
		event.pressed = pressed
		view.push_input(event, true)


func _foreground_lifecycle() -> void:
	safe = Rect2(0, 0, 320, 534)
	var a = _begin(44, "foreground")
	board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
	var writes: int = a.gesture_write_count
	_click_hint()
	check(not board._gesture_paint.visible and a.gesture.total_used == 0 and a.gesture_write_count == writes, "Unfocused Hint cannot authorize")
	board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	check(not board._gesture_paint.visible, "Focus recovery never autoplays")
	_click_hint()
	await process_frame
	RenderingServer.force_draw(false)
	check(board._gesture_paint.visible and a.gesture.authorization.get("presented", false), "Actual first draw confirms presentation")
	writes = a.gesture_write_count
	board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
	check(not board._gesture_paint.visible and not board.is_processing(), "Focus loss immediately removes hand, paper and processing")
	board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	check(not board._gesture_paint.visible, "Focus return stays stopped")
	_click_hint()
	check(board._gesture_paint.visible and a.gesture_write_count == writes, "Explicit replay is zero-write")
	board.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	_click_hint()
	check(not board._gesture_paint.visible and a.gesture_write_count == writes, "Suspended replay cannot show or write")
	board.notification(Node.NOTIFICATION_APPLICATION_RESUMED)


func _shot(label: String) -> void:
	if capture.is_empty():
		return
	await process_frame
	RenderingServer.force_draw(false)
	RenderingServer.force_sync()
	var image := view.get_texture().get_image()
	check(image != null and image.save_png(capture.path_join(label + ".png")) == OK, "Capture " + label)
