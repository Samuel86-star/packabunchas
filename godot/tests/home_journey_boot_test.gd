extends SceneTree

const BOOT := preload("res://app/boot.tscn")
const SignalAttempt := preload("res://scenes/star-letter-weaving/signal_attempt.gd")
const STATIONS := [&"packing", &"chart", &"bridge", &"convoy", &"signal"]
const BOARDS := {&"packing": "PackingBoard", &"chart": "ChartBoard", &"bridge": "BridgeBoard",
	&"convoy": "ConvoyBoard", &"signal": "SignalBoard"}
var _failures: Array[String] = []


static func use_fixture(boot: Control, folder: String) -> void:
	DirAccess.make_dir_recursive_absolute(folder)
	boot.preferences_path = folder.path_join("prefs.cfg")
	boot.journey_save_path = folder.path_join("home-journey.cfg")
	boot.packing_save_path = folder.path_join("packing.cfg")
	boot.chart_save_dir = folder.path_join("chart")
	boot.bridge_save_path = folder.path_join("bridge")
	boot.convoy_save_path = folder.path_join("convoy")
	boot.signal_save_path = folder.path_join("signal.cfg")


static func make_valid_edit(boot: Control, station: StringName) -> bool:
	var a = boot.get_node(BOARDS[station]).attempt
	match station:
		&"packing":
			return a.move(0, Vector3i.ZERO)
		&"chart":
			return a.select(a.page_pieces()[0]) and a.rotate()
		&"bridge":
			return a.return_piece("A")
		&"convoy":
			return a.apply_stroke(a.level.solution[0]).ok
		&"signal":
			return a.act({"type": "place", "id": "E", "x": 20, "y": 20})
	return false


func _initialize() -> void:
	call_deferred("_run")


func _check(value: bool, message: String) -> void:
	if not value:
		_failures.append(message)


func _until(condition: Callable) -> bool:
	var deadline := Time.get_ticks_msec() + 6000
	while not condition.call():
		if Time.get_ticks_msec() >= deadline:
			return false
		await process_frame
	return true


func _open(view: Viewport, path: String) -> Control:
	var boot := BOOT.instantiate()
	boot.reduced_motion = true
	use_fixture(boot, path)
	view.add_child(boot)
	var ready := await _until(func(): return boot.phase_name() == "home" and boot.get("_journey_summaries").size() == 5)
	_check(ready, "Boot must resolve the five isolated saves after reaching Home")
	return boot if ready else null


func _run() -> void:
	var folder := "/tmp/packabunchas-journey-boot-%d" % OS.get_process_id()
	var view := SubViewport.new()
	view.size = Vector2i(390, 844)
	root.add_child(view)
	var boot := await _open(view, folder)
	if boot != null:
		await _verify_journey(view, boot, folder)
	await _verify_pending_signal(view, folder.path_join("pending"))
	view.queue_free()
	await process_frame
	for failure in _failures:
		print("FAIL: ", failure)
	if _failures.is_empty():
		print("PASS: five board saves, relaunch order, damaged recovery and pending first-clear continuation")
	quit(0 if _failures.is_empty() else 1)


func _verify_journey(view: Viewport, boot: Control, folder: String) -> void:
	var home := boot.get_node("Stage/Home") as Control
	var save: String = boot.journey_save_path
	_check(home.focus_station == &"packing" and home.focus_tag_text() == "推荐", "A clean Home recommends Packing")
	boot._open_station(&"signal")
	boot._show_station_level(1)
	boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
	boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
	_check(not FileAccess.file_exists(save) and home.focus_tag_text() == "推荐", "A board visit without a change never advances the journey")
	for i in STATIONS.size():
		var station: StringName = STATIONS[i]
		boot._open_station(station)
		if station == &"packing":
			boot._show_packing_level(1)
		else:
			boot._show_station_level(1)
		_check(make_valid_edit(boot, station), "The fixtures must perform genuine board edits for " + String(station))
		var file := ConfigFile.new()
		var loaded := file.load(save) == OK
		var record: Dictionary = file.get_value("journey", "record", {}) if loaded else {}
		_check(loaded and record.get("sequence", 0) == i + 1, "Only the new verified board edit increments the monotonic order")
		boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
		boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
		_check(home.focus_station == station and home.focus_tag_text() == "续玩第 1 关",
			"Returning Home moves the only continuation to " + String(station))
	var confirmed := FileAccess.get_file_as_bytes(save)
	boot.queue_free()
	await process_frame
	boot = await _open(view, folder)
	if boot == null:
		return
	home = boot.get_node("Stage/Home")
	_check(home.focus_station == &"signal" and confirmed == FileAccess.get_file_as_bytes(save),
		"Relaunch selects the latest station without rewriting order")
	boot.queue_free()
	await process_frame

	var broken := FileAccess.open(save, FileAccess.WRITE)
	broken.store_string("[journey]\nrecord=\"invalid\"\n")
	broken.close()
	var damage := FileAccess.get_file_as_bytes(save)
	boot = await _open(view, folder)
	if boot == null:
		return
	home = boot.get_node("Stage/Home")
	_check(home.focus_station == &"packing" and home.focus_tag_text() == "续玩第 1 关",
		"A broken index selects the verified legacy active board in the signed fallback order")
	boot._open_station(&"packing")
	boot._show_packing_level(1)
	var packing = boot.get_node("PackingBoard").attempt
	packing.move(0, Vector3i.DOWN)
	_check(damage == FileAccess.get_file_as_bytes(save), "Editing after a damaged order leaves the original metadata intact")


func _verify_pending_signal(view: Viewport, folder: String) -> void:
	DirAccess.make_dir_recursive_absolute(folder)
	var catalog: Dictionary = load("res://assets/signal-play/s01.tres").data
	var setup := SignalAttempt.new(folder.path_join("signal.cfg"), catalog)
	for action: Dictionary in catalog.witness:
		if action.type != "read":
			_check(setup.act(action), "The pending fixture must use the official S01 witness")
	_check(setup.read().firstClear and setup.close_letter().firstClear and not setup.receipt_consumed,
		"Fixture is interrupted during first-clear return")
	var boot := await _open(view, folder)
	if boot == null:
		return
	var home := boot.get_node("Stage/Home") as Control
	_check(home.focus_station == &"signal" and home.focus_tag_text() == "续玩第 1 关",
		"Home uses the reachable pending first-clear receipt")
	boot._open_station(&"signal")
	boot._show_station_level(1)
	var a = boot.get_node("SignalBoard").attempt
	_check(a.letter_pending and a.completion_id == setup.completion_id,
		"The first-clear letter reopens without restarting the solved board")
	_check(not FileAccess.file_exists(boot.journey_save_path), "Presenting a pending result is not a newly confirmed clear")
