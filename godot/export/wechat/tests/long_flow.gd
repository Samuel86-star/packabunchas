extends Node

var _boot: Control


func _ready() -> void:
	_run.call_deferred()


func _check(ok: bool, detail: String) -> bool:
	if not ok:
		WechatPlatform.report("qa_failed", {"detail": detail})
	return ok


func _run() -> void:
	await get_tree().process_frame
	_boot = get_tree().current_scene
	while not is_instance_valid(_boot._home.motion):
		await get_tree().process_frame
	WechatPlatform.report("qa_bench_start", {"phase": "home"})
	await get_tree().create_timer(10.5).timeout
	_boot._open_station(&"packing")
	while _boot._wechat_is_travelling():
		await get_tree().process_frame
	for level in range(1, _boot._packing_route._levels.size() + 1):
		_boot._show_packing_level(level)
		while _boot._wechat_is_travelling():
			await get_tree().process_frame
		var board: Control = _boot._packing_board
		if not _check(is_instance_valid(board), "packing locked or missing " + str(level)):
			return
		await get_tree().create_timer(0.25).timeout
		_record("board", level)
		if level == 3:
			var turn: Button = board._targets.TurnLeft
			if not _check(turn.is_visible_in_tree() and turn.accessibility_name == "转船舱", "missing named cabin control"):
				return
			WechatPlatform.report("qa_snapshot", {"name": "packing-first-cabin"})
			await get_tree().create_timer(0.35).timeout
		if level == 1:
			WechatPlatform.report("qa_bench_start", {"phase": "packing-idle"})
			await get_tree().create_timer(10.5).timeout
			var attempt: RefCounted = board.attempt
			var cell: Vector2i = attempt.shape(0, attempt.poses[0].z)[0]
			var box: Rect2 = board.piece_bounds(0)
			var pitch: float = box.size.x / board._piece_extent(0).x
			var view := _boot.get_viewport_rect().size
			var target := box.position + (Vector2(cell) + Vector2(0.5, 0.5)) * pitch
			var destination: Vector2 = board._grid.get_center()
			var scale := WechatPlatform.logical_scale(view)
			WechatPlatform.report("qa_bench_start", {"phase": "packing-drag",
				"x": target.x / scale.x, "y": target.y / scale.y,
				"dx": destination.x / scale.x, "dy": destination.y / scale.y})
			await get_tree().create_timer(11.2).timeout
			if not _check(board._drag < 0, "drag did not release"):
				return
		if not _solve(board.attempt, level):
			return
		_boot._update_packing_progress()
		board._start_takeoff(true)
		# Keep the route memory sample by using the player's explicit return during takeoff.
		board.request_back()
		while is_instance_valid(_boot._packing_board) or _boot._wechat_is_travelling():
			await get_tree().process_frame
		await get_tree().create_timer(1.7).timeout
		_record("route", level)
	_boot._leave_packing()
	while _boot._on_packing or _boot._wechat_is_travelling():
		await get_tree().process_frame
	if not _check(not _boot._home.packing_recommended
			and _boot._home.station_tag_text(&"packing") == "已通关",
			"30 packing clears must return to the completed Home tag"):
		return
	WechatPlatform.report("qa_snapshot", {"name": "home-packing-complete"})
	await get_tree().create_timer(0.35).timeout
	WechatPlatform.report("qa_long_complete")


func _solve(attempt: RefCounted, level: int) -> bool:
	# QA-only fixture is copied into the isolated export by prepare.mjs.
	var source: Dictionary = (load("res://wechat/ch1-qa.tres") as JSON).data
	attempt.restart()
	for step: Dictionary in source.packing[int(attempt.level.id) - 1].witness:
		var index := -1
		for i in attempt.level.pieces.size():
			if attempt.level.pieces[i].id == step.get("id", ""):
				index = i
		var accepted := false
		match str(step.type):
			"return": accepted = attempt.move(index, Vector3i(-1, -1, attempt.poses[index].z))
			"holdCabin": accepted = attempt.hold_cabin(int(step.index))
			"turnCabin": accepted = attempt.turn_cabin(int(step.index))
			"place": accepted = attempt.move(index, Vector3i(step.x, step.y, attempt.poses[index].z))
			"rotate":
				var pose: Vector3i = attempt.poses[index]
				pose.z = (pose.z + 1) % 4
				accepted = attempt.move(index, pose)
		if not _check(accepted, "invalid witness action %d: %s" % [level, step]):
			return false
	return _check(attempt.is_full() and attempt.persisted_clear and attempt.save_ok, "finish/save failed " + str(level))


func _record(stage: String, level: int) -> void:
	WechatPlatform.report("qa_long_level", {"stage": stage, "level": level,
		"videoBytes": Performance.get_monitor(Performance.RENDER_VIDEO_MEM_USED),
		"textureBytes": Performance.get_monitor(Performance.RENDER_TEXTURE_MEM_USED),
		"nodes": Performance.get_monitor(Performance.OBJECT_NODE_COUNT),
		"orphanNodes": Performance.get_monitor(Performance.OBJECT_ORPHAN_NODE_COUNT)})
