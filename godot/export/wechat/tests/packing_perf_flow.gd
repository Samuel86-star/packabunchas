extends Node

var _boot: Control


func _ready() -> void:
	_run.call_deferred()


func _fail(detail: String) -> void:
	WechatPlatform.report("qa_failed", {"detail": detail})
	if DisplayServer.get_name() == "headless":
		get_tree().quit(1)


func _run() -> void:
	await get_tree().process_frame
	_boot = get_tree().current_scene
	while not is_instance_valid(_boot._home) or not is_instance_valid(_boot._home.motion):
		await get_tree().process_frame
	_boot._open_station(&"packing")
	while _boot._wechat_is_travelling():
		await get_tree().process_frame
	var sampled_levels := range(1, _boot._packing_route._levels.size() + 1)
	var route_texture_samples := {}
	for id: int in sampled_levels:
		_boot._packing_cleared = PackedInt32Array(range(1, id))
		_boot._packing_route.set_progress(_boot._packing_cleared, 0)
		_boot._packing_route.focus_current()
		_begin("entry", id)
		_boot._show_packing_level(id)
		while _boot._wechat_is_travelling():
			await get_tree().process_frame
		_end("entry", id)
		var board: Control = _boot._packing_board
		if not is_instance_valid(board):
			_fail("missing packing board")
			return
		if id in [1, 2]:
			await _drag(board, id)
			if board._drag >= 0:
				_fail("packing gesture did not release")
				return
			await _rotate(board, id)
		_record_memory("board", id)
		if not _solve(board.attempt):
			_fail("packing solution failed")
			return
		_boot._update_packing_progress()
		var route: Control = _boot._packing_route
		var arrival: AnimationPlayer = route._return_motion
		arrival.animation_started.connect(func(_clip: StringName): _begin("return", id), CONNECT_ONE_SHOT)
		arrival.animation_finished.connect(func(_clip: StringName): _end("return", id), CONNECT_ONE_SHOT)
		board._start_takeoff(true)
		if id == 2 and DisplayServer.get_name() != "headless":
			await RenderingServer.frame_post_draw
			WechatPlatform.report("qa_snapshot", {"name": "packing-all-aboard"})
		# This benchmark measures explicit route-return animation and memory release.
		# Return during takeoff so automatic next-level handoff cannot replace the sample.
		board.request_back()
		while is_instance_valid(_boot._packing_board) or _boot._wechat_is_travelling() or arrival.is_playing():
			await get_tree().process_frame
		route_texture_samples[id] = _record_memory("route", id)
		if id in [1, 2, sampled_levels[-1]]:
			WechatPlatform.report("qa_snapshot", {"name": "packing-return-%02d" % id})
		await get_tree().create_timer(0.3).timeout
	# Replay P02 after all available levels. Compare the same content and
	# layout, so different boards' atlas sizes do not look like a leak.
	var play_paths: Array = _boot._wechat_packing_textures.keys()
	var original_texture: int = _boot._wechat_packing_textures["res://assets/packing-play/hangar-hull.png"].get_instance_id()
	_boot._show_packing_level(2)
	while _boot._wechat_is_travelling():
		await get_tree().process_frame
	if original_texture != _boot._wechat_packing_textures["res://assets/packing-play/hangar-hull.png"].get_instance_id():
		_fail("same station reloaded the hull texture")
		return
	await _boot._return_to_packing_route()
	await get_tree().create_timer(0.3).timeout
	var same_level := _record_memory("replayed_route", 2)
	# Includes GL counters for small transition targets. At most one 512²
	# RGBA texture of variation is allowed on the identical board/route pair.
	if absi(same_level - route_texture_samples[2]) > 1_048_576:
		_fail("route still retains texture allocations after replay")
		return
	_boot._leave_packing()
	while _boot._on_packing or _boot._route_transition != null or _boot._wechat_is_travelling():
		await get_tree().process_frame
	await get_tree().process_frame
	for path: String in play_paths:
		# The common paper dialog independently uses the leather texture.
		if path == "res://assets/packing-play/leather.png":
			continue
		if ResourceLoader.has_cached(path):
			_fail("texture retained outside the packing station: " + path)
			return
	if ResourceLoader.has_cached("res://wechat/packing-route-rails.png"):
		_fail("rail atlas retained outside the packing station")
		return
	WechatPlatform.report("qa_packing_session_check", {"releasedTextures": play_paths.size(), "replayTextureDeltaBytes": same_level - route_texture_samples[2]})
	_boot._open_station(&"packing")
	while _boot._wechat_is_travelling():
		await get_tree().process_frame
	var reopened: Control = _boot._packing_route
	if not is_instance_valid(reopened) or is_instance_valid(_boot._packing_board):
		_fail("re-entry should restore the route with no board attached")
		return
	for cleared: int in sampled_levels:
		if reopened.level_state(cleared) != &"complete":
			_fail("re-entry lost cleared level %d" % cleared)
			return
	_boot._leave_packing()
	while _boot._wechat_is_travelling():
		await get_tree().process_frame
	WechatPlatform.report("qa_packing_perf_complete")
	if DisplayServer.get_name() == "headless":
		get_tree().quit()


func _drag(board: Control, id: int) -> void:
	var attempt: RefCounted = board.attempt
	var chosen := 0
	for i in attempt.poses.size():
		if board._piece_visible(i) and not attempt.level.pieces[i].get("locked", false) and attempt.poses[i].x < 0:
			chosen = i
			break
	var cell: Vector2i = attempt.shape(chosen, attempt.poses[chosen].z)[0]
	var box: Rect2 = board.piece_bounds(chosen)
	var pitch: float = box.size.x / board._piece_extent(chosen).x
	var target := box.position + (Vector2(cell) + Vector2(0.5, 0.5)) * pitch
	var destination: Vector2 = board._grid.get_center()
	if WechatPlatform.host() == null:
		# The web harness injects this gesture through the host. In a hostless
		# run, deliver it to the same viewport and verify the touch was claimed.
		var viewport := board.get_viewport()
		var touch := InputEventScreenTouch.new()
		touch.position = target
		touch.pressed = true
		viewport.push_input(touch, true)
		if board._drag != chosen:
			_fail("hostless touch did not select the test piece")
			return
		var motion := InputEventScreenDrag.new()
		motion.position = destination
		motion.relative = destination - target
		viewport.push_input(motion, true)
		var release := InputEventScreenTouch.new()
		release.position = destination
		viewport.push_input(release, true)
		return
	var scale := WechatPlatform.logical_scale(_boot.get_viewport_rect().size)
	WechatPlatform.report("qa_snapshot", {"name": "packing-board-%02d" % id})
	WechatPlatform.report("qa_bench_start", {"phase": "packing-drag",
		"x": target.x / scale.x, "y": target.y / scale.y,
		"dx": destination.x / scale.x, "dy": destination.y / scale.y, "duration": 6300})
	await get_tree().create_timer(0.35).timeout
	_begin("drag", id)
	await get_tree().create_timer(5.6).timeout
	_end("drag", id)
	await get_tree().create_timer(0.7).timeout


func _rotate(board: Control, id: int) -> void:
	var angle: Array[float] = []
	_begin("rotate", id)
	for i in 4:
		await get_tree().process_frame
		var selected := -1
		for index in board.attempt.poses.size():
			if board._piece_visible(index) and board.attempt.poses[index].x < 0 and board._rotatable(index):
				selected = index
				break
		if selected < 0:
			_fail("no visible rotatable pocket partner")
			return
		board.selected = selected
		board._update_tools()
		if not board._targets.Rotate.visible or board._targets.Rotate.disabled:
			_fail("selected pocket partner has no enabled rotation control")
			return
		var previous: int = board.attempt.poses[selected].z
		var start := Time.get_ticks_usec()
		board._rotate()
		if board.attempt.poses[selected].z != (previous + 1) % 4:
			_fail("rotation was not applied")
			return
		angle.append((Time.get_ticks_usec() - start) / 1000.0)
		await get_tree().create_timer(0.35).timeout
	_end("rotate", id)
	WechatPlatform.report("qa_rotation_inputs", {"level": id, "ms": angle})


func _solve(attempt: RefCounted) -> bool:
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
			"turnCabin": accepted = attempt.turn_cabin(int(step.index))
			"place": accepted = attempt.move(index, Vector3i(step.x, step.y, attempt.poses[index].z))
			"rotate":
				var pose: Vector3i = attempt.poses[index]
				pose.z = (pose.z + 1) % 4
				accepted = attempt.move(index, pose)
		if not accepted:
			return false
	return attempt.is_full() and attempt.persisted_clear


func _begin(phase: String, id: int) -> void:
	WechatPlatform.report("qa_perf_start", {"name": "%s:P%02d" % [phase, id]})


func _end(phase: String, id: int) -> void:
	WechatPlatform.report("qa_perf_end", {"name": "%s:P%02d" % [phase, id]})


func _record_memory(stage: String, id: int) -> int:
	var texture := int(Performance.get_monitor(Performance.RENDER_TEXTURE_MEM_USED))
	WechatPlatform.report("qa_packing_session_memory", {"stage": stage, "level": id, "textureBytes": texture,
		"videoBytes": int(Performance.get_monitor(Performance.RENDER_VIDEO_MEM_USED))})
	return texture
