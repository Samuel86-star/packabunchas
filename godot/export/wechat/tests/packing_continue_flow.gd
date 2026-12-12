extends Node
## Staged acceptance autoload only: copy over wechat/qa_flow.gd after prepare.mjs.
## Uses the actual WeChat export, atlas cache and Boot; no production save files.
var boot: Control
var failures: Array[String] = []
var watched := 0
var first_draws := {}
var frames := 0
const NATURAL := [1, 3, 5, 6, 7, 8, 9, 10, 11, 12, 13, 29]

func _ready() -> void:
	_run.call_deferred()

func check(ok: bool, detail: String) -> bool:
	if not ok:
		failures.append(detail)
		WechatPlatform.report("qa_failed", {"detail": detail})
	return ok

func _next_frame() -> void:
	# A completed, still board has no production clock to advance a QA timer.
	WechatPlatform.host().wakeQA()
	await get_tree().process_frame

func wait_idle() -> void:
	var deadline := Time.get_ticks_msec() + 20000
	while boot._wechat_is_travelling() or boot._packing_continuing:
		if not check(Time.get_ticks_msec() < deadline, "Packing navigation timed out"):
			return
		await _next_frame()

func _run() -> void:
	await get_tree().process_frame
	boot = get_tree().current_scene
	if boot == null:
		return # A headless --script unit check does not instantiate Boot.
	while not is_instance_valid(boot._home) or not is_instance_valid(boot._home.motion):
		await get_tree().process_frame
	check(ProjectSettings.get_setting("playtest/three_free_hints", false), "Three free playtest hints remain enabled")
	boot._open_station(&"packing")
	await wait_idle()
	boot._show_packing_level(1)
	await wait_idle()
	var board: Control = boot._packing_board
	board.draw.connect(_drawn.bind(board))
	var actions: Array = (load("res://wechat/ch1-qa.tres") as JSON).data.packing
	for id in range(1, 31):
		check(int(board.attempt.level.id) == id and board._active, "Expected active P%02d" % id)
		check(board.attempt.gesture_status().free_remaining == 3, "Three free hints on P%02d" % id)
		var source = board.attempt
		var reduced := id in [3, 13, 29]
		board.set_reduced_motion(reduced)
		for step_index in actions[id - 1].witness.size():
			var step: Dictionary = actions[id - 1].witness[step_index]
			if id == 5 and step_index == actions[id - 1].witness.size() - 1:
				JavaScriptBridge.eval("WechatQAFiles.rejectNext('packing-v2.cfg')")
			check(_apply(board, step), "Legal P%02d witness %s" % [id, str(step)])
		if id == 5:
			check(source.is_full() and not source.persisted_clear and not board._taking_off, "Failed clear remains on solved board")
			board._retry_save()
		check(source.persisted_clear and source.is_full() and board._taking_off, "Durable solve starts takeoff")
		watched = id + 1 if id < 30 else 0
		WechatPlatform.report("qa_continue_start", {"from": id, "reduced": reduced,
			"mode": "natural" if id in NATURAL else "skip"})
		if id == 4:
			var current_poses: Array = board.Art._fabrics.keys()
			board._takeoff_motion.advance(0.8)
			check(board._takeoff_warmed == 1, "Partial preparation before flush failure")
			JavaScriptBridge.eval("globalThis.qaOriginalFlush = WechatSmoke.flushSaves; WechatSmoke.flushSaves = () => false")
			board._completion_action()
			check(board.attempt == source and board._active and not board._completion_handoff and not board._taking_off,
				"Failed flush restores an actionable saved-result fallback")
			check(board.Art._fabrics.size() == current_poses.size() and board.Art._fabrics.has_all(current_poses)
				and board.Art._partner_queue.is_empty(), "Failed flush releases speculative poses")
			JavaScriptBridge.eval("WechatSmoke.flushSaves = globalThis.qaOriginalFlush")
		if id not in NATURAL:
			board._completion_action()
		else:
			while board.attempt == source and not board._completion_handoff:
				await get_tree().process_frame
		if id < 30:
			check(not boot._wechat_is_travelling() and not boot._wechat_transition.visible, "No loading page during same-station continuation")
			# Repeated old controls and host back cannot take the new board elsewhere.
			if boot._packing_continuing:
				board._completion_action()
				boot._continue_packing_level()
				boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
				boot._open_packing_menu()
			if id in [2, 13] and boot._packing_continuing and board.attempt == source:
				boot.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
				for frame in 3:
					await _next_frame()
				check(board.attempt == source and boot._packing_attempt == source and not board._active,
					"Paused warm keeps old board and attempt together")
				boot.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
			await wait_idle()
			check(int(board.attempt.level.id) == id + 1 and board._active and not boot._modal_open,
				"Continue commits exactly the next board and restores input")
			check(first_draws.has(id + 1), "Next board has drawn before input unlocks")
			check(not boot._packing_route.visible and not boot._shade.visible, "No route or black fade between boards")
		else:
			await wait_idle()
			check(boot._packing_route.visible and boot._packing_board == null, "P30 returns to route without P31")
		if id in [1, 2, 12, 30]:
			await _next_frame()
			WechatPlatform.report("qa_snapshot", {"name": "after-p%02d" % id})
			var until := Time.get_ticks_msec() + 300
			while Time.get_ticks_msec() < until:
				await _next_frame()
	WechatPlatform.report("qa_continue_done", {"firstDraws": first_draws.size(), "failures": failures.size()})
	WechatPlatform.report("qa_preview_done")

func _drawn(board: Control) -> void:
	frames += 1
	if watched == 0 or int(board.attempt.level.id) != watched or first_draws.has(watched):
		return
	var complete: bool = board._grid.has_area() and board._pocket.has_area() and board.visible \
		and board.attempt == boot._packing_attempt and not board._taking_off
	for index in board.attempt.level.pieces.size():
		for turn in 4:
			var key: String = board.Art._fabric_path(board.attempt.shape(index, turn),
				board.Art._pigment(board.attempt.level.pieces[index], watched == 1))
			complete = complete and board.Art._fabrics.has(key) and board.Art._fabrics[key].size() == 4
	check(complete, "Next level first draw has its complete layout and all partner poses")
	first_draws[watched] = frames
	WechatPlatform.report("qa_next_first_draw", {"level": watched, "ready": complete,
		"loadingVisible": boot._wechat_transition.visible, "handoffLocked": boot._packing_continuing})

func _apply(board: Control, step: Dictionary) -> bool:
	var state = board.attempt
	var index := -1
	for i in state.level.pieces.size():
		if state.level.pieces[i].id == step.get("id", ""):
			index = i
	match str(step.type):
		"undo": return state.undo()
		"return": return board._commit(index, Vector3i(-1, -1, state.poses[index].z))
		"turnCabin", "turn":
			var before: int = state.history.size()
			board._turn(int(step.index))
			return state.history.size() > before
		"holdCabin", "hold":
			var before: int = state.held_cabin
			board._toggle_lock(int(step.index))
			return before != state.held_cabin
		"rotate":
			var pose: Vector3i = state.poses[index]
			pose.z = (pose.z + 1) % 4
			return board._commit(index, pose)
		"place": return board._commit(index, Vector3i(int(step.x), int(step.y), state.poses[index].z))
	return false
