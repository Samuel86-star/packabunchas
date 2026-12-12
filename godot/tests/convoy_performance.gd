extends SceneTree
## Real-GL convoy measurements. Saves are disabled; screenshots are not written.
const Scene := preload("res://scenes/starport-convoy/convoy_board.tscn")
const Attempt := preload("res://scenes/starport-convoy/convoy_attempt.gd")
const Boot := preload("res://app/boot.tscn")

var output := "/tmp/convoy-review-fixes/performance.json"
var capture_dir := ""
var logical := Vector2i(390, 844)
var rows: Array = []
var summary: Dictionary = {}
var previous := 0


func _initialize() -> void:
	_run.call_deferred()


func _args() -> Dictionary:
	var result := {"mode": "micro"}
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--output="):
			output = arg.trim_prefix("--output=")
		elif arg.begins_with("--mode="):
			result.mode = arg.trim_prefix("--mode=")
		elif arg.begins_with("--capture-dir="):
			capture_dir = arg.trim_prefix("--capture-dir=")
		elif arg == "--width=320":
			logical = Vector2i(320, 568)
	return result


func _run() -> void:
	if DisplayServer.get_name() == "headless":
		printerr("convoy_performance.gd requires real GL")
		quit(1)
		return
	var args := _args()
	if args.mode == "hot":
		await _hot_entry()
	else:
		await _micro()
	_write()
	quit(0 if summary.get("ok", false) else 1)


func _view() -> SubViewport:
	var view := SubViewport.new()
	view.size = logical
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(view)
	return view


func _row(label: String, index: int, board: Control, interval_ms: float, extra: Dictionary = {}) -> void:
	var row := {"label": label, "index": index, "frameIntervalMs": interval_ms,
		"drawCalls": int(Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME)),
		"primitives": int(Performance.get_monitor(Performance.RENDER_TOTAL_PRIMITIVES_IN_FRAME)),
		"textureBytes": int(Performance.get_monitor(Performance.RENDER_TEXTURE_MEM_USED)),
		"videoBytes": int(Performance.get_monitor(Performance.RENDER_VIDEO_MEM_USED)),
		"staticSerial": board._board_static_bake_serial,
		"goalSerial": board._local_cache_serials.goal,
		"footerSerial": board._local_cache_serials.footer}
	row.merge(extra)
	rows.append(row)
	print("CONVOY_PERF_FRAME ", JSON.stringify(row))


func _capture(label: String, index: int, view: SubViewport) -> void:
	if capture_dir.is_empty():
		return
	var wanted := (label == "cold_entry" and index == 39) or (label == "long_preview" and index == 2) \
		or (label == "track_feedback" and index in [0, 2, 4])
	if not wanted:
		return
	DirAccess.make_dir_recursive_absolute(capture_dir)
	var image := view.get_texture().get_image()
	if image != null:
		image.save_png(capture_dir.path_join("%d-%s-%02d.png" % [logical.x, label, index]))


func _micro() -> void:
	var view := _view()
	previous = Time.get_ticks_usec()
	var board = Scene.instantiate() as Control
	view.add_child(board)
	board.set_sound_enabled(false)
	board.begin(Attempt.open("", 15))
	board.fit(Rect2(0, 0, logical.x, logical.y - 34))
	for index in 40:
		await RenderingServer.frame_post_draw
		var now := Time.get_ticks_usec()
		_row("cold_entry", index, board, (now - previous) / 1000.0)
		_capture("cold_entry", index, view)
		previous = now
	board.set_process(false)
	var cold_atlas := {"size": str(board._dynamic_atlas_vp.size), "tiles": board.art._dynamic_atlas_tiles.size()}
	var level: Dictionary = Attempt.levels()[14].duplicate(true)
	level.id = 99
	level.w = 7
	level.h = 7
	level.blocks = []
	level.fixed = {}
	level.stops = {}
	level.junctions = {}
	level.initial = {}
	level.ships = [{"id": "a", "x": 0, "y": 0}]
	level.exit = {"x": 6, "y": 6}
	level.order = ["a"]
	level.budget = null
	level.hintTracks = {}
	board.begin(Attempt.open_fixture(level), false)
	board.set_reduced_motion(false)
	board.fit(Rect2(0, 0, logical.x, logical.y - 34))
	board.set_process(false)
	for index in 4:
		await RenderingServer.frame_post_draw
		previous = Time.get_ticks_usec()
	var cells: Array = []
	for x in 7:
		cells.append(Vector2i(x, 3))
	board._start_stroke(100, board.cell_center(cells[0]))
	for cell in cells.slice(1):
		board._trace_to(board.cell_center(cell))
	board.set_process(false)
	if board.preview.size() < 6:
		summary = {"ok": false, "error": "long preview contains fewer than six cells", "preview": board.preview.size()}
		return
	for index in 24:
		board._process(1.0 / 60.0)
		board.set_process(false)
		await RenderingServer.frame_post_draw
		var now := Time.get_ticks_usec()
		_row("long_preview", index, board, (now - previous) / 1000.0, {"previewCells": board.preview.size()})
		_capture("long_preview", index, view)
		previous = now
	board._release_stroke(board.cell_center(cells.back()))
	board.set_process(false)
	for index in 8:
		board._process(.03)
		board.set_process(false)
		await RenderingServer.frame_post_draw
		var now := Time.get_ticks_usec()
		_row("track_feedback", index, board, (now - previous) / 1000.0, {"feedback": board.track_feedback})
		_capture("track_feedback", index, view)
		previous = now
	summary = {"ok": true, "mode": "micro", "previewCells": 7,
		"coldFirstFrameMs": rows[0].frameIntervalMs,
		"coldEntryAtlas": cold_atlas}
	for label in ["long_preview", "track_feedback"]:
		summary[label] = _stats(label)
	board.queue_free()
	view.queue_free()


func _until(condition: Callable, label: String) -> bool:
	var deadline := Time.get_ticks_msec() + 15000
	while not condition.call():
		if Time.get_ticks_msec() >= deadline:
			printerr("TIMEOUT ", label)
			return false
		await process_frame
	return true


func _home_ready(boot: Control) -> bool:
	return boot.phase_name() == "home" and not boot._wechat_is_travelling() and not boot._wechat_motion_loading and is_instance_valid(boot._home.motion)


func _route_ready(boot: Control) -> bool:
	return is_instance_valid(boot._station_route) and boot._station_route.visible and not boot._wechat_is_travelling()


func _hot_entry() -> void:
	root.content_scale_mode = Window.CONTENT_SCALE_MODE_DISABLED
	root.size = logical
	var boot := Boot.instantiate() as Control
	for key in ["preferences_path", "journey_save_path", "packing_save_path", "signal_save_path", "chart_save_dir", "bridge_save_path", "convoy_save_path"]:
		boot.set(key, "")
	boot.reduced_motion = false
	root.add_child(boot)
	current_scene = boot
	if not await _until(func(): return _home_ready(boot), "home"):
		summary = {"ok": false, "error": "home timeout"}
		return
	boot._open_station(&"convoy")
	if not await _until(func(): return _route_ready(boot), "route"):
		summary = {"ok": false, "error": "route timeout"}
		return
	boot._station_route.set_progress(PackedInt32Array(range(1, 15)), 15)
	for index in 4:
		await RenderingServer.frame_post_draw
	var started := Time.get_ticks_usec()
	previous = started
	boot._show_station_level(15)
	var first_board_ms := -1.0
	var first_board_interval := -1.0
	var cover_clear_ms := -1.0
	var active_max := 0.0
	var stable := 0
	for index in 600:
		await RenderingServer.frame_post_draw
		var now := Time.get_ticks_usec()
		var interval := (now - previous) / 1000.0
		previous = now
		var board := boot._convoy_board as Control
		var visible := is_instance_valid(board) and board.visible
		var covered: bool = boot._wechat_is_travelling()
		if visible:
			var first_visible := first_board_ms < 0.0
			if first_visible:
				first_board_ms = (now - started) / 1000.0
				first_board_interval = interval
			if not covered:
				if cover_clear_ms < 0.0:
					cover_clear_ms = (now - started) / 1000.0
				if not first_visible and board.wechat_has_motion():
					active_max = maxf(active_max, interval)
			_row("hot_c15_entry", index, board, interval, {"covered": covered, "active": board.wechat_has_motion()})
		var travel_done := not covered and boot._route_transition == null
		stable = stable + 1 if visible and not covered and travel_done and not board.wechat_has_motion() else 0
		if stable >= 5:
			break
	var board := boot._convoy_board as Control
	summary = {"ok": is_instance_valid(board) and board.visible and int(board.attempt.level.id) == 15,
		"mode": "hot", "level": 15, "hotEnterMs": first_board_ms,
		"firstBoardFrameMs": first_board_interval, "coverClearMs": cover_clear_ms,
		"postCoverActiveMaxFrameMs": active_max, "allFrames": _stats("hot_c15_entry")}
	boot.queue_free()


func _stats(label: String) -> Dictionary:
	var selected := rows.filter(func(row): return row.label == label)
	if selected.is_empty():
		return {}
	var result := {"frames": selected.size(), "maxFrameMs": 0.0, "avgDrawCalls": 0.0,
		"avgPrimitives": 0.0, "maxDrawCalls": 0, "textureBytes": 0, "videoBytes": 0}
	for row in selected:
		result.maxFrameMs = maxf(result.maxFrameMs, row.frameIntervalMs)
		result.avgDrawCalls += row.drawCalls
		result.avgPrimitives += row.primitives
		result.maxDrawCalls = maxi(result.maxDrawCalls, row.drawCalls)
		result.textureBytes = maxi(result.textureBytes, row.textureBytes)
		result.videoBytes = maxi(result.videoBytes, row.videoBytes)
	result.avgDrawCalls /= selected.size()
	result.avgPrimitives /= selected.size()
	return result


func _write() -> void:
	var file := FileAccess.open(output, FileAccess.WRITE)
	if file == null:
		printerr("Cannot write ", output)
		return
	file.store_string(JSON.stringify({"host": "Godot 4.7.2 / Compatibility", "viewport": [logical.x, logical.y],
		"wechatAdapter": WechatPlatform.is_wechat(), "summary": summary, "rows": rows}, "  "))
	file.close()
	print("CONVOY_PERF_SUMMARY ", JSON.stringify(summary))
