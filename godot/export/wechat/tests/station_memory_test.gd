extends SceneTree
## Requires a real GL renderer and a prepared, hostless WeChat project.
## All save paths are disabled; no player data is read or written.
## Pass -- --chart-returns to repeat J01–J04 and check the settled Home buffers.

const Boot := preload("res://app/boot.tscn")
const ConvoySolver := preload("res://scenes/starport-convoy/convoy_hint_solver.gd")
const MEMORY_TOLERANCE := 4 * 1024 * 1024
# This 390x844 hostless GL fixture settles at 18.31 MiB even with the grooves
# omitted. The driver can fill those buffers after the first several returns.
const CHART_HOME_BUFFER_LIMIT := 24 * 1024 * 1024
const STATION_TEXTURES := {
	&"convoy": [
		"res://assets/stations/convoy-tile.png", "res://assets/stations/convoy-badges.png",
		"res://assets/bridge-play/bridge_steam_puff.png", "res://assets/chart-play/chart_sparkle.png",
		"res://assets/chart-play/chart_star_glow.png",
	],
	&"chart": ["res://assets/stations/chart-tile.png", "res://assets/stations/chart-badges.png"],
	&"signal": [
		"res://assets/stations/signal-tile.png", "res://assets/stations/signal-badges.png",
		"res://assets/signal-play/envelope-emblem.jpg", "res://assets/signal-play/read-night-stars.jpg",
	],
}

var failures: Array[String] = []
var initial_home := 0
var first_cycle: Dictionary = {}
var chart_previous_texture_bytes := 0
var chart_returns := "--chart-returns" in OS.get_cmdline_user_args()
var first_chart_home: Dictionary = {}


func _initialize() -> void:
	_run.call_deferred()


func _check(ok: bool, message: String) -> void:
	if not ok:
		failures.append(message)
		push_error(message)


func _until(condition: Callable, label: String) -> bool:
	var deadline := Time.get_ticks_msec() + 10000
	while not condition.call():
		if Time.get_ticks_msec() >= deadline:
			_check(false, label)
			return false
		await process_frame
	return true


func _sample(label: String) -> Dictionary:
	for frame in 10:
		await process_frame
	var row := {"label": label, "textureBytes": int(Performance.get_monitor(Performance.RENDER_TEXTURE_MEM_USED)),
		"bufferBytes": int(Performance.get_monitor(Performance.RENDER_BUFFER_MEM_USED)),
		"nodes": get_node_count(), "orphans": int(Performance.get_monitor(Performance.OBJECT_ORPHAN_NODE_COUNT)),
		"videoBytes": int(Performance.get_monitor(Performance.RENDER_VIDEO_MEM_USED))}
	print("STATION_MEMORY ", JSON.stringify(row))
	return row


func _home_ready(boot: Control) -> bool:
	return boot.phase_name() == "home" and not boot._wechat_is_travelling() and not boot._wechat_motion_loading \
		and is_instance_valid(boot._home.motion)


func _route_ready(boot: Control) -> bool:
	return is_instance_valid(boot._station_route) and boot._station_route.visible and not boot._wechat_is_travelling()


func _board(boot: Control, station: StringName) -> Control:
	return boot.get("_" + station + "_board") as Control


func _open_level(boot: Control, station: StringName, id: int, cycle: int) -> bool:
	boot._show_station_level(id)
	if not await _until(func(): return not boot._wechat_is_travelling(), "Level travel timed out"):
		return false
	var board := _board(boot, station)
	if board == null or not board.visible:
		_check(false, "Board did not open: %s %d" % [station, id])
		return false
	_check(not boot._station_route._berth_motion.is_playing() and not boot._station_route._focus_motion.is_playing(),
		"Hidden route releases its lighting tracks: " + station)
	var row := await _sample("cycle%d:%s:%d" % [cycle, station, id])
	if station == &"chart":
		if chart_previous_texture_bytes > 0:
			_check(int(row.textureBytes) <= chart_previous_texture_bytes + MEMORY_TOLERANCE,
				"Adjacent chart retains more than 4 MiB above the prior level: J%02d" % id)
		chart_previous_texture_bytes = int(row.textureBytes)
	var key := station + ":" + str(id)
	if cycle == 1:
		first_cycle[key] = row.textureBytes
	else:
		_check(int(row.textureBytes) <= int(first_cycle.get(key, 0)) + MEMORY_TOLERANCE,
			"Repeated level accumulated texture memory: " + key)
	return true


func _unlock_convoy_second(boot: Control) -> bool:
	# Selection rechecks the attempt. A map-only clear cannot unlock C02.
	var attempt = boot._convoy_board.attempt
	if not attempt.route_cleared:
		for edit in ConvoySolver.repair(attempt.level, attempt.tracks).actions:
			if not attempt.apply_stroke(edit.cells, edit.erase).ok:
				return false
		if attempt.trial().status != "success" or not attempt.finish_trial() or not attempt.consume_receipt(attempt.completion_id):
			return false
	boot._sync_convoy_route()
	return boot._station_route.level_state(2) == &"current"


func _return_route(boot: Control, station: StringName) -> bool:
	_board(boot, station).back_requested.emit({})
	return await _until(func(): return _route_ready(boot), "Route return timed out: " + station)


func _leave(boot: Control, station: StringName, cycle: int) -> bool:
	boot._leave_station_route()
	if not await _until(func(): return _home_ready(boot), "Home return timed out: " + station):
		return false
	var row := await _sample("cycle%d:home:after:%s" % [cycle, station])
	if chart_returns:
		_check(row.bufferBytes > 0 and row.bufferBytes <= CHART_HOME_BUFFER_LIMIT,
			"J01–J04 return %d expected 0 < buffer bytes <= %d, got %d" % [cycle, CHART_HOME_BUFFER_LIMIT, row.bufferBytes])
		if cycle == 1:
			first_chart_home = row
		_check(row.nodes <= first_chart_home.nodes and row.orphans <= first_chart_home.orphans,
			"J01–J04 return %d retained nodes" % cycle)
	_check(int(row.textureBytes) <= initial_home + MEMORY_TOLERANCE,
		"Station retained more than 4 MiB above the initial Home texture baseline: " + station)
	for path: String in STATION_TEXTURES[station]:
		_check(not ResourceLoader.has_cached(path), "Station texture retained after teardown: " + path)
	var key := "home:" + str(station)
	if cycle == 1:
		first_cycle[key] = row.textureBytes
	else:
		_check(int(row.textureBytes) <= int(first_cycle.get(key, 0)) + MEMORY_TOLERANCE,
			"Repeated station return accumulated texture memory: " + station)
	return true


func _run() -> void:
	if DisplayServer.get_name() == "headless":
		push_error("station_memory_test requires real GL; headless memory counters are not evidence")
		quit(1)
		return
	root.content_scale_mode = Window.CONTENT_SCALE_MODE_DISABLED
	root.size = Vector2i(390, 844)
	var boot := Boot.instantiate() as Control
	for key in ["preferences_path", "journey_save_path", "packing_save_path", "signal_save_path", "chart_save_dir", "bridge_save_path", "convoy_save_path"]:
		boot.set(key, "")
	boot.reduced_motion = false
	root.add_child(boot)
	current_scene = boot
	if not await _until(func(): return _home_ready(boot), "Initial Home timed out"):
		quit(1)
		return
	initial_home = int((await _sample("home:initial")).textureBytes)
	var stations := [&"chart"] if chart_returns else [&"convoy", &"chart", &"signal"]
	var cycles := 10 if chart_returns else 2
	for cycle in range(1, cycles + 1):
		for station: StringName in stations:
			chart_previous_texture_bytes = 0
			boot._open_station(station)
			if not await _until(func(): return _route_ready(boot), "Route open timed out: " + station):
				break
			_check(boot._station_route._berth_motion.is_playing() and boot._station_route._focus_motion.is_playing(),
				"Visible WeChat station route plays ambient and focus animations: " + station)
			var phase: float = boot._station_route._bank_phase
			await _sample("cycle%d:%s:route" % [cycle, station])
			_check(boot._station_route._bank_phase != phase and not boot._station_route.wechat_has_motion(),
				"Station ambient animation advances without requesting interaction pacing: " + station)
			if not await _open_level(boot, station, 1, cycle):
				break
			if not await _return_route(boot, station):
				break
			if station == &"convoy":
				if not _unlock_convoy_second(boot):
					_check(false, "In-memory C01 clear did not unlock C02")
					break
			else:
				boot._station_route.set_progress(PackedInt32Array([1]), 0)
			if not await _open_level(boot, station, 2, cycle):
				break
			if not await _return_route(boot, station):
				break
			if station == &"chart":
				for id in [3, 4]:
					boot._station_route.set_progress(PackedInt32Array(range(1, id)), 0)
					if not await _open_level(boot, station, id, cycle):
						break
					if not await _return_route(boot, station):
						break
			if not await _leave(boot, station, cycle):
				break
	boot.queue_free()
	await process_frame
	print("STATION_MEMORY_", "PASS" if failures.is_empty() else "FAIL", " failures=", failures.size())
	quit(0 if failures.is_empty() else 1)
