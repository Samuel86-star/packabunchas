extends SceneTree
## Run against a prepared WeChat project, without a host or player save.
const Boot := preload("res://app/boot.tscn")
var failures: Array[String] = []


func _initialize() -> void:
	_run.call_deferred()


func _check(ok: bool, message: String) -> void:
	if not ok:
		failures.append(message)
		push_error(message)


func _until(condition: Callable) -> bool:
	var deadline := Time.get_ticks_msec() + 8000
	while not condition.call():
		if Time.get_ticks_msec() >= deadline:
			return false
		await process_frame
	return true


func _check_rejected_request(boot: Control, route: Control, id: int) -> void:
	var cover: Control = boot._wechat_transition
	var changes: Array[bool] = []
	var record_visibility := func(): changes.append(cover.visible)
	cover.visibility_changed.connect(record_visibility)
	route.level_requested.emit(id)
	for frame in 3:
		_check(not boot._wechat_is_travelling() and not cover.visible, "Rejected level %d started travel" % id)
		await process_frame
	cover.visibility_changed.disconnect(record_visibility)
	_check(changes.is_empty() and route.is_visible_in_tree() and not boot._modal_open,
		"Rejected level %d changed the route or displayed a loading screen" % id)


func _run() -> void:
	if not WechatPlatform.is_wechat() or WechatPlatform.host() != null:
		push_error("Run the station recovery test on a hostless WeChat staging project")
		quit(1)
		return
	var boot := Boot.instantiate()
	for key in ["preferences_path", "journey_save_path", "packing_save_path", "signal_save_path", "chart_save_dir", "bridge_save_path", "convoy_save_path"]:
		boot.set(key, "")
	boot.packing_save_path = "/tmp/wechat-packing-reentry-%d.cfg" % OS.get_process_id()
	var packing_path: String = boot.packing_save_path
	boot.tree_exiting.connect(func(): DirAccess.remove_absolute(packing_path), CONNECT_ONE_SHOT)
	if "--packing-perf" in OS.get_cmdline_user_args():
		# Match a real phone canvas. The default headless window is too small
		# for the rotate target to fit beside the selected partner.
		root.content_scale_mode = Window.CONTENT_SCALE_MODE_DISABLED
		root.size = Vector2i(390, 844)
		root.add_child(boot)
		current_scene = boot
		var flow_path: String = get_script().resource_path.get_base_dir().path_join("packing_perf_flow.gd")
		var flow: Node = load(flow_path).new()
		root.add_child(flow)
		return
	boot.reduced_motion = true
	boot.journey_save_path = packing_path + ".journey"
	boot.tree_exiting.connect(func(): DirAccess.remove_absolute(packing_path + ".journey"), CONNECT_ONE_SHOT)
	root.add_child(boot)
	var home := func(): return is_instance_valid(boot._home.motion) and not boot._wechat_is_travelling()
	var finished := func(): return not boot._wechat_is_travelling()
	if not await _until(func(): return boot.phase_name() == "home"):
		quit(1)
		return
	for path in boot.HomeJourney.ATTEMPT_PATHS.values():
		_check(not ResourceLoader.has_cached(path), "Fresh Home loaded gameplay rules for " + path)
	boot._open_station(&"packing")
	var cover: Control = boot._wechat_transition
	var cancels: Array[bool] = []
	cover.cancel_accepted.connect(func(): cancels.append(true))
	cover.settings_requested.emit()
	boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
	_check(not cover.cancelled and cancels.is_empty(), "Closing travel settings must leave the journey active")
	boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
	boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
	_check(cancels.size() == 1, "Only the first accepted cancel requests audio")
	_check(await _until(home), "cold entry cancellation did not restore Home motion")
	_check(await _until(func(): return boot._journey_summaries.size() == boot.HomeJourney.STATIONS.size()), "Empty journey scan timed out")
	for path in boot.HomeJourney.ATTEMPT_PATHS.values():
		_check(not ResourceLoader.has_cached(path), "Fresh journey loaded gameplay rules for " + path)
	_check(boot._stage.visible and not boot._modal_open and not boot._on_packing, "cancellation retained a route or displayed a notice")

	for station: StringName in [&"packing", &"bridge", &"signal", &"convoy"]:
		boot._open_station(station)
		_check(await _until(finished), "Initial route timed out: " + station)
		var route: Control = boot._packing_route if station == &"packing" else boot._station_route
		_check(route.level_state(1) == &"current" and route.level_state(2) == &"locked", "Expected new route: " + station)
		await _check_rejected_request(boot, route, 2)
		var level_count: int = route.get("_levels").size()
		route.set_progress(PackedInt32Array(range(1, level_count + 1)), 0)
		_check(route.level_state(level_count) == &"complete" and route.level_state(level_count + 1) == &"unavailable",
			"Expected completed route with its actual level count: " + station)
		await _check_rejected_request(boot, route, level_count + 1)
		route.back_requested.emit()
		_check(await _until(home), "Route failed to return Home: " + station)

	boot._open_station(&"chart")
	_check(await _until(finished), "Chart route timed out")
	var chart: Control = boot._station_route
	for frame in 12:
		await process_frame
	_check(boot._chart_album == null and chart.visible, "Map idle and wake frames do not create a hidden album")
	chart.album_requested.emit()
	chart.album_requested.emit()
	cover.request_cancel()
	_check(await _until(finished) and chart.visible and boot._chart_album == null,
		"Double tap and cold cancellation keep the map interactive")
	chart.album_requested.emit()
	_check(await _until(finished) and not chart.visible and boot._chart_album.visible,
		"Opening the album explicitly completes the covered preparation")
	var album: Control = boot._chart_album
	album.request_back()
	chart.album_requested.emit()
	_check(album == boot._chart_album and album.visible and not cover.visible, "Warm entry reuses the same album immediately")
	album.request_back()
	chart.back_requested.emit()
	_check(await _until(home) and boot._chart_album == null, "Leaving Chart releases the album")

	# A completed puzzle can be the first route to the collection, too.
	boot._open_station(&"chart")
	_check(await _until(finished), "Chart re-entry timed out")
	boot._show_station_level(1)
	_check(await _until(finished), "J01 did not open")
	var board: Control = boot._chart_board
	var puzzle: RefCounted = board.attempt
	while not puzzle.candidates().is_empty():
		var id: String = puzzle.page_pieces()[0]
		puzzle.select(id)
		while puzzle.turns[id] != 0:
			puzzle.rotate()
		var piece: Dictionary = puzzle.piece(id)
		if not puzzle.release_piece(id, piece.row, piece.col).ok:
			break
	board.progress_changed.emit()
	board.motion.settle()
	_check(board.result_export_ready() and boot._chart_album == null, "Result is ready before any album is built")
	board.request_wallpaper()
	cover.request_cancel()
	_check(await _until(finished) and board.result_export_ready() and board.art.picture != null,
		"Cancelling a cold preview restores the result and its painting")
	board.request_wallpaper()
	_check(await _until(finished) and is_instance_valid(boot._chart_album) and boot._chart_album.visible
		and boot._chart_album.page == &"preview" and board.art.picture == null,
		"Cold preview opens from the result and releases the covered painting")
	if is_instance_valid(boot._chart_album):
		boot._chart_album.request_back()
	_check(board.result_export_ready() and board.art.picture != null, "Preview returns to the same usable result")
	boot._return_to_chart_route(puzzle.completion_receipt())
	boot._station_route.back_requested.emit()
	_check(await _until(home), "Chart result did not return Home")

	# Replace the mounted resource in memory. The staging directory stays intact,
	# and restoring the original resource exercises retry in the same process.
	for station: StringName in [&"packing", &"chart"]:
		var path := "res://assets/packing-route/map.tres" if station == &"packing" else "res://assets/stations/chart.tres"
		var original := load(path)
		var invalid := Resource.new()
		invalid.take_over_path(path)
		boot._open_station(station)
		_check(await _until(finished), "failed entry left cover visible: " + station)
		_check(boot._modal_open and boot._stage.visible and boot._station_route == null and boot._packing_route == null, "failed entry left an empty route or lost its notice: " + station)
		original.take_over_path(path)
		if boot._modal_open:
			boot._close_panel()
		_check(await _until(home), "Home did not restore after dismissing failure: " + station)
		_check(not boot._modal_open, "failure notice reopened: " + station)
		boot._open_station(station)
		_check(await _until(finished), "retry timed out: " + station)
		if station == &"packing" and boot._on_packing:
			boot._show_packing_level(1)
			boot._close_packing()
		elif station == &"chart" and is_instance_valid(boot._station_route):
			boot._show_station_level(1)
			boot._close_station_route()
		else:
			_check(false, "retry did not reopen the repaired station: " + station)
		_check(await _until(finished), "stale level entry retained the cover: " + station)
		_check(not is_instance_valid(boot._chart_board) and not is_instance_valid(boot._packing_board), "stale route mounted a board: " + station)
	# Confirm the persisted P01 twice, including its replay, across a full unload.
	for replay in [false, true]:
		boot._open_station(&"packing")
		_check(await _until(finished), "packing route did not reopen")
		boot._show_packing_level(1)
		_check(await _until(finished), "P01 did not open")
		var attempt = boot._packing_attempt
		_check(attempt.move(0, Vector3i.ZERO) and attempt.move(1, Vector3i(2, 0, 0)) and attempt.move(2, Vector3i(0, 2, 0)), "P01 solution failed")
		boot._update_packing_progress()
		await boot._return_to_packing_route()
		boot._leave_packing()
		_check(await _until(home), "P01 return did not restore Home")
		boot._open_station(&"packing")
		_check(await _until(finished), "completed P01 did not reopen")
		_check(not is_instance_valid(boot._packing_board) and boot._packing_route.level_state(1) == &"complete"
			and boot._packing_route.level_state(2) == &"current", "P01 return lost P02 (replay=%s)" % replay)
		boot._leave_packing()
		_check(await _until(home), "reopened route did not return Home")
	# Keep the object alive after detaching it in the middle of a suspended wait.
	boot._drop_wechat_home_motion()
	boot._load_wechat_motion(false)
	boot._open_station(&"chart")
	boot.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	for frame in 3:
		await process_frame
	root.remove_child(boot)
	for frame in 5:
		await process_frame
	_check(not boot._wechat_is_travelling() and not boot._wechat_motion_loading and boot._station_route == null, "detached Boot continued travel or retained the motion loader")
	boot.free()
	if failures.is_empty():
		print("PASS: cold cancel, failed mounted resource, retry, stale route, P01 first clear/replay and detach")
	quit(0 if failures.is_empty() else 1)
