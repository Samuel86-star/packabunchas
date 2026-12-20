extends SceneTree

const BOOT := preload("res://app/boot.tscn")
const SignalAttempt := preload("res://scenes/star-letter-weaving/signal_attempt.gd")
const JourneyTest := preload("res://tests/home_journey_test.gd")
const Fixtures := preload("res://tests/ch1_fixtures.gd")
const PackingSupport := preload("res://tests/packing_test_support.gd")
const STATIONS := [&"packing", &"chart", &"bridge", &"convoy", &"signal"]
const BOARDS := {&"packing": "PackingBoard", &"chart": "ChartBoard", &"bridge": "BridgeBoard",
	&"convoy": "ConvoyBoard", &"signal": "SignalBoard"}
var _failures: Array[String] = []


static func use_fixture(boot: Control, folder: String) -> void:
	DirAccess.make_dir_recursive_absolute(folder)
	boot.preferences_path = folder.path_join("prefs.cfg")
	boot.journey_save_path = folder.path_join("home-journey.cfg")
	boot.packing_save_path = folder.path_join("packing-v2.cfg")
	boot.chart_save_dir = folder.path_join("chart")
	boot.bridge_save_path = folder.path_join("bridge")
	boot.convoy_save_path = folder.path_join("convoy")
	boot.signal_save_path = folder.path_join("signal-weaving")


# Hidden content remains covered through the existing internal route entry.
# Public stations still exercise their actual Home pointer targets.
static func enter_station_fixture(boot: Control, view: Viewport, station: StringName) -> void:
	if station == &"bridge":
		boot._enter_station(station)
		return
	var points := {&"packing": Vector2(245, 850), &"chart": Vector2(556, 345),
		&"convoy": Vector2(606, 952), &"signal": Vector2(201, 348)}
	var home: Control = boot.get_node("Stage/Home")
	var at: Vector2 = home.get_global_transform() * points[station]
	preload("res://tests/home_interaction_test.gd").mouse(view, at, true)
	preload("res://tests/home_interaction_test.gd").mouse(view, at, false)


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
			return a.apply_stroke(preload("res://tests/ch1_fixtures.gd").audit("convoy", 1).routes[0].cells).ok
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
	for station: StringName in [&"packing", &"signal"]:
		await _verify_two_level_return(view, folder.path_join("two-level-" + str(station)), station)
	await _verify_legacy_bridge_index(view, folder.path_join("legacy-bridge-index"))
	await _verify_retired_saves(view, folder.path_join("retired"))
	await _verify_pending_signal(view, folder.path_join("pending"))
	await _verify_packing_legacy(view, folder.path_join("legacy-packing"))
	for dimensions in [Vector2i(320, 568), Vector2i(390, 844), Vector2i(660, 1428)]:
		view.size = dimensions
		await _verify_final_packing_return(view, folder.path_join("final-%d" % dimensions.x))
	view.queue_free()
	await process_frame
	await create_timer(1.0).timeout
	for failure in _failures:
		print("FAIL: ", failure)
	if _failures.is_empty():
		print("PASS: five board saves, independent relaunch, damaged recovery and pending first-clear continuation")
	quit(0 if _failures.is_empty() else 1)


func _verify_two_level_return(view: Viewport, folder: String, station: StringName) -> void:
	DirAccess.make_dir_recursive_absolute(folder)
	var boot := await _open(view, folder)
	if boot == null:
		return
	var home := boot.get_node("Stage/Home") as Control
	enter_station_fixture(boot, view, station)
	if station == &"packing":
		boot._show_packing_level(1)
	else:
		boot._show_station_level(1)
	var board := boot.get_node(BOARDS[station]) as Control
	_check(board.visible, str(station) + " opens its real first board")
	if station == &"packing":
		for step: Dictionary in Fixtures.audit(station, 1).witness:
			_check(PackingSupport.apply(board.attempt, step, board), "P01 witness applies during two-level navigation")
		_check(board.attempt.persisted_clear, "P01 first clear is durable")
		board._takeoff_motion.advance(20.0)
		_check(await _until(func(): return int(board.attempt.level.id) == 2 and not boot._packing_continuing),
			"P01 takeoff continues directly to P02")
	else:
		for step: Dictionary in JourneyTest.signal_witness():
			if step.type == "read":
				board._read()
			else:
				_check(board.attempt.act(step), "S01 witness applies during two-level navigation")
				board._update_after_move(str(step.get("id", "")))
		_check(board.attempt.persisted_clear and board._letter.is_visible_in_tree() and not board._letter.disabled,
			"S01 first clear presents its real result control")
		var first = board.attempt
		board._letter.pressed.emit()
		_check(await _until(func(): return board.attempt != first and int(board.attempt.level.number) == 2 and not board.is_level_handoff_active()),
			"S01 result continues directly to S02")
		_check(first.receipt_consumed, "S01 continuation consumes its first-clear receipt")
	var second_step: Dictionary = {}
	for step: Dictionary in Fixtures.audit(station, 2).witness:
		if step.type != "read":
			second_step = step
			break
	_check(not second_step.is_empty(), str(station) + " has an authored second-level edit")
	var apply_second := func() -> bool:
		if station == &"packing":
			return PackingSupport.apply(board.attempt, second_step, board)
		var changed: bool = board.attempt.act(second_step)
		if changed:
			board._update_after_move(str(second_step.get("id", "")))
		return changed
	_check(apply_second.call(), str(station) + " accepts a genuine second-level edit")
	_check(not boot._journey_dirty.get(station, false),
		str(station) + " ordinary play does not invalidate the clear summary")
	_check(board.attempt.undo(), str(station) + " second-level Undo remains available")
	_check(apply_second.call(), str(station) + " reapplies the second-level edit after Undo")
	_check(not boot._journey_dirty.get(station, false), str(station) + " undo and replay do not invalidate the clear summary")
	var watched_paths: Array = [boot.packing_save_path] if station == &"packing" else [
		boot.signal_save_path + ".s01.cfg"]
	if station == &"signal":
		_check(not FileAccess.file_exists(boot.signal_save_path + ".s02.cfg"), "S02 ordinary moves create no save")
	var original_bytes := {}
	for path: String in watched_paths:
		original_bytes[path] = FileAccess.get_file_as_bytes(path)
	boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
	var route: Control = boot.get_node("PackingRoute") if station == &"packing" else boot.get("_station_route")
	var route_states := [route.level_state(1), route.level_state(2)]
	_check(route.is_visible_in_tree() and route_states == [&"complete", &"current"],
		str(station) + " route records one clear and the second current level")
	boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
	_check(home.is_visible_in_tree(), str(station) + " returns through the real route to Home")
	_check(await _until(func(): return boot._journey_summaries[station].cleared_count == 1 and boot._journey_summaries[station].next == 2), str(station) + " sliced return scan finishes")
	var actual: Dictionary = boot._journey_summaries[station].duplicate(true)
	var actual_tag: String = home.station_tag_text(station)
	_check(home.station_subtitle_text(station).is_empty(), "Publishing progress also removes the station subtitle")
	var actual_recommended: bool = home.packing_recommended
	for path: String in watched_paths:
		_check(FileAccess.get_file_as_bytes(path) == original_bytes[path], str(station) + " Home rescan preserves save bytes")
	boot.queue_free()
	await process_frame

	boot = await _open(view, folder)
	if boot == null:
		return
	home = boot.get_node("Stage/Home") as Control
	var expected: Dictionary = boot._journey_summaries[station]
	_check(actual == expected, str(station) + " warm return matches cold-start next level, first-clear count and damage state")
	_check(actual_tag == home.station_tag_text(station) and actual_tag == "续玩第 2 关",
		str(station) + " warm return matches the cold-start continuation badge")
	_check(actual_recommended == home.packing_recommended and expected.cleared_count == 1,
		str(station) + " warm and cold Home retain one first clear and the same recommendation")
	for path: String in watched_paths:
		_check(FileAccess.get_file_as_bytes(path) == original_bytes[path], str(station) + " cold scan preserves save bytes")
	enter_station_fixture(boot, view, station)
	route = boot.get_node("PackingRoute") if station == &"packing" else boot.get("_station_route")
	_check([route.level_state(1), route.level_state(2)] == route_states,
		str(station) + " cold route matches warm completion states")
	boot.queue_free()
	await process_frame


func _verify_legacy_bridge_index(view: Viewport, folder: String) -> void:
	for version in [1, 2]:
		var path := folder.path_join(str(version))
		DirAccess.make_dir_recursive_absolute(path)
		var save := path.path_join("home-journey.cfg")
		_check(JourneyTest.make_legacy_journey_save(save, version) == OK, "Seed legacy five-station Home index")
		var index_bytes := FileAccess.get_file_as_bytes(save)
		_check(JourneyTest.make_packing_save(path.path_join("packing-v2.cfg"), 1) == OK, "Seed a public station beside hidden legacy evidence")
		var bridge = preload("res://scenes/bridge-workshop/bridge_attempt.gd").open(path.path_join("bridge"), 1)
		_check(bridge.return_piece("A"), "Seed genuine bridge progress before hiding its entrance")
		var bridge_bytes := FileAccess.get_file_as_bytes(bridge._path)
		var boot := await _open(view, path)
		if boot == null:
			continue
		var home: Control = boot.get_node("Stage/Home")
		_check(not boot._journey.damaged and boot._journey.entries.size() == 5
			and boot._journey.entries.bridge.level == 1, "Real Boot accepts legacy bridge entries in version %d" % version)
		_check(not boot._journey_summaries.bridge.damaged and boot._journey_summaries.bridge.active == 1
			and home.station_tag_text(&"bridge").is_empty() and home.station_tag_text(&"packing") == "续玩第 2 关",
			"Hidden bridge save is valid and public continuation remains visible")
		enter_station_fixture(boot, view, &"bridge")
		_check(boot._station_route.level_count() == 30 and boot._station_route.level_state(1) == &"current",
			"Internal fixture preserves all thirty bridge map nodes")
		boot._show_station_level(1)
		_check(boot.get_node("BridgeBoard").attempt.poses == bridge.poses,
			"Internal entry restores the genuine legacy bridge board")
		boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
		boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
		_check(home.is_visible_in_tree() and home.station_tag_text(&"bridge").is_empty()
			and FileAccess.get_file_as_bytes(save) == index_bytes
			and FileAccess.get_file_as_bytes(bridge._path) == bridge_bytes,
			"Legacy read and return preserve index and bridge bytes without revealing a badge")
		boot.queue_free()
		await process_frame


func _verify_retired_saves(view: Viewport, folder: String) -> void:
	DirAccess.make_dir_recursive_absolute(folder)
	var originals := {}
	for name in ["packing-p01.cfg", "signal-s01.cfg"]:
		var bytes := FileAccess.get_file_as_bytes("res://tests/fixtures/legacy/" + name)
		originals[name] = bytes
		var file := FileAccess.open(folder.path_join(name), FileAccess.WRITE)
		file.store_buffer(bytes)
		file.close()
	var index := preload("res://app/home_journey.gd").new(folder.path_join("home-journey.cfg"))
	_check(index.record_play(&"packing", 60), "Seed retired P60 journey index")
	var boot := await _open(view, folder)
	if boot == null:
		return
	var home: Control = boot.get_node("Stage/Home")
	_check(home.packing_recommended and home.station_tag_text(&"packing").is_empty(), "Legacy-only Home recommends P01")
	for station in [&"packing", &"signal"]:
		enter_station_fixture(boot, view, station)
		if station == &"packing":
			boot._show_packing_level(1)
		else:
			boot._show_station_level(1)
		var a = boot.get_node(BOARDS[station]).attempt
		_check(not a.started and not a.persisted_clear if station == &"packing" else not a.persisted_clear,
			"New first level starts fresh after a real legacy clear: " + str(station))
		_check(make_valid_edit(boot, station), "New board accepts an edit alongside old save")
		boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
		boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
	for name: String in originals:
		_check(FileAccess.get_file_as_bytes(folder.path_join(name)) == originals[name], "Original legacy bytes survive new writes: " + name)
	boot.queue_free()
	await process_frame


func _verify_packing_legacy(view: Viewport, folder: String) -> void:
	for count in [0, 1, 3, 5, 6, 30]:
		var path := folder.path_join(str(count))
		DirAccess.make_dir_recursive_absolute(path)
		var save := path.path_join("packing-v2.cfg")
		_check(JourneyTest.make_packing_save(save, count) == OK, "Create boot legacy packing fixture")
		if count == 5:
			var file := ConfigFile.new()
			_check(file.load(save) == OK, "Load the five-clear fixture")
			file.set_value("p05", "signature", "fe9c5b54411039293c0ae08005357f4350fd95b51ad21fcfb873a4d6a4d10b6c")
			file.set_value("p05", "poses", [Vector3i(1, 0, 0), Vector3i(-1, -1, 3), Vector3i(-1, -1, 0), Vector3i(-1, -1, 0)])
			_check(file.save(save) == OK, "Use the pre-Alt1 P05 clear without a gesture ledger")
		var bytes := FileAccess.get_file_as_bytes(save) if count > 0 else PackedByteArray()
		var boot := await _open(view, path)
		if boot == null:
			continue
		var home := boot.get_node("Stage/Home") as Control
		_check(boot.get("_journey_summaries").packing.cleared_count == count, "Boot scans all %d legacy packing records" % count)
		_check(home.packing_recommended == (count < 30), "Legacy progress independently determines recommendation")
		if count == 5:
			enter_station_fixture(boot, view, &"packing")
			var route := boot.get_node("PackingRoute")
			_check(not boot._journey_summaries.packing.damaged and route.level_state(5) == &"complete"
				and route.level_state(6) == &"current", "The pre-Alt1 receipt unlocks P06 on the real map")
			boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
		if count == 30:
			_check(home.station_tag_text(&"packing") == "已通关" and not home.packing_recommended, "P01–P06 through P30 survive cold boot without inventing P31")
			enter_station_fixture(boot, view, &"packing")
			_check(boot.get_node("PackingRoute").visible, "Completed station still opens its replay map")
			boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
			_check(home.station_tag_text(&"packing") == "已通关", "Returning from a completed map retains the badge")
		if count > 0 and count < 30:
			_check(home.station_tag_text(&"packing") == "续玩第 %d 关" % (count + 1), "Boot resumes the next authored packing level")
		_check(FileAccess.get_file_as_bytes(save) == bytes if count > 0 else not FileAccess.file_exists(save), "Boot leaves legacy packing bytes untouched")
		boot.queue_free()
		await process_frame
	for broken in [false, true]:
		var path := folder.path_join("long-%s" % broken)
		DirAccess.make_dir_recursive_absolute(path)
		var save := path.path_join("packing-v2.cfg")
		_check(JourneyTest.make_packing_save(save, 6, true, broken) == OK, "Create boot long-history packing fixture")
		var bytes := FileAccess.get_file_as_bytes(save)
		var boot := await _open(view, path)
		if boot == null:
			continue
		var summary: Dictionary = boot.get("_journey_summaries").packing
		var home := boot.get_node("Stage/Home") as Control
		_check(summary.active == 0 and summary.damaged == broken and summary.cleared_count == (4 if broken else 5),
			"Boot validates but ignores the long history and reports the damaged neighbour independently")
		_check(home.station_tag_text(&"packing") == "续玩第 1 关" and FileAccess.get_file_as_bytes(save) == bytes,
			"Boot offers the valid continuation without repairing or rewriting adjacent records")
		boot.queue_free()
		await process_frame


func _verify_journey(view: Viewport, boot: Control, folder: String) -> void:
	var home := boot.get_node("Stage/Home") as Control
	var save: String = boot.journey_save_path
	for station: StringName in [&"packing", &"signal", &"chart", &"convoy"]:
		_check(not home.station_subtitle_text(station).is_empty(), "Verified first station shows its subtitle: " + str(station))
	_check(home.packing_recommended and home.station_tag_text(&"packing").is_empty()
		and home._station_hits[home.PACKING].accessibility_description == "推荐",
		"A clean Home identifies the suggested starting station")
	enter_station_fixture(boot, view, &"signal")
	boot._show_station_level(1)
	boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
	boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
	_check(not FileAccess.file_exists(save) and home.packing_recommended, "A board visit without a change never advances the journey")
	for i in STATIONS.size():
		var station: StringName = STATIONS[i]
		enter_station_fixture(boot, view, station)
		if station == &"convoy":
			_check(await _until(func(): return boot._route_transition == null and boot._station_route != null), "Native convoy entry completes before board interaction")
		if station == &"packing":
			boot._show_packing_level(1)
		else:
			boot._show_station_level(1)
		_check(make_valid_edit(boot, station), "The fixtures must perform genuine board edits for " + String(station))
		_check(not boot._journey_dirty.has(station),
			"A successful in-process save updates the existing summary without scheduling a full station rescan: " + String(station))
		var file := ConfigFile.new()
		if i < STATIONS.find(&"bridge"):
			_check(not FileAccess.file_exists(save), "Ordinary moves create no Home index")
		else:
			_check(file.load(save) == OK and file.get_value("journey", "record", {}).get("entries") == {&"bridge": {"level": 1}}, "Only legacy bridge records unfinished play")
		if station != &"bridge":
			var a = boot.get_node(BOARDS[station]).attempt
			var played: Dictionary = a._board() if station == &"chart" else {}
			boot.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
			boot.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
			_check((a._board() == played if station == &"chart" else not a.history.is_empty()), "Backgrounding keeps current moves for " + str(station))
			boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
			if station == &"packing":
				boot._show_packing_level(1)
			else:
				boot._show_station_level(1)
			var fresh = boot.get_node(BOARDS[station]).attempt
			if station == &"chart":
				_check(fresh.turns == fresh._initial_board().turns and fresh.turns != played.turns, "Re-entering discards the old rotation")
			_check(fresh.history.is_empty() and make_valid_edit(boot, station), "Returning starts a fresh board for " + str(station))
		boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
		boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
		_check(home.station_tag_text(station).is_empty() and home.packing_recommended,
			"Returning Home ignores unfinished edits: " + String(station))
	var confirmed := FileAccess.get_file_as_bytes(save)
	for station: StringName in STATIONS:
		_check(home.station_tag_text(station).is_empty(), "Unfinished edits leave no public tag")
		enter_station_fixture(boot, view, station)
		if station == &"convoy":
			_check(await _until(func(): return boot._route_transition == null and boot._station_route != null), "Native convoy entry completes before board interaction")
		var route: Control = boot.get_node("PackingRoute") if station == &"packing" else boot.get("_station_route")
		_check(route.is_visible_in_tree() and route.level_state(1) == &"current", "Each station opens its own playable target")
		boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
	_check(FileAccess.get_file_as_bytes(save) == confirmed, "Browsing maps never rewrites continuation evidence")
	boot.queue_free()
	await process_frame
	boot = await _open(view, folder)
	if boot == null:
		return
	home = boot.get_node("Stage/Home")
	_check(confirmed == FileAccess.get_file_as_bytes(save),
		"Relaunch preserves independent evidence without rewriting it")
	for station: StringName in STATIONS:
		_check(home.station_tag_text(station).is_empty(), "Cold launch has no false continuation")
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
	_check(home.station_tag_text(&"packing").is_empty() and home.station_subtitle_text(&"packing").is_empty(),
		"A broken index cannot fabricate progress or certify an unplayed station")
	enter_station_fixture(boot, view, &"packing")
	boot._show_packing_level(1)
	var packing = boot.get_node("PackingBoard").attempt
	packing.move(0, Vector3i.DOWN)
	for step in Fixtures.audit("packing", 1).witness:
		PackingSupport.apply(packing, step)
	_check(packing.persisted_clear, "First clear survives a broken Home index")
	_check(damage == FileAccess.get_file_as_bytes(save), "Editing after damaged metadata leaves the original metadata intact")
	boot.queue_free()
	await process_frame


func _verify_pending_signal(view: Viewport, folder: String) -> void:
	DirAccess.make_dir_recursive_absolute(folder)
	var setup := SignalAttempt.open(folder.path_join("signal-weaving"), 1) as SignalAttempt
	for action: Dictionary in JourneyTest.signal_witness():
		if action.type != "read":
			_check(setup.act(action), "The pending fixture must use the official S01 witness")
	_check(setup.read().firstClear and setup.close_letter().firstClear and not setup.receipt_consumed,
		"Fixture is interrupted during first-clear return")
	var saved_letter := FileAccess.get_file_as_bytes(setup._path)
	var boot := await _open(view, folder)
	if boot == null:
		return
	var home := boot.get_node("Stage/Home") as Control
	_check(home.station_tag_text(&"signal") == "续玩第 2 关",
		"Home points to S02 while the S01 letter is unsigned")
	enter_station_fixture(boot, view, &"signal")
	var route: Control = boot.get("_station_route")
	_check(route.level_state(1) == &"complete" and route.level_state(2) == &"current"
		and is_equal_approx(route.get("_offset"), clampf(route._world_y(2) - route._focus_y(), route.get("_min_offset"), route.get("_max_offset"))),
		"The signal map opens at S02 and keeps S01 marked complete")
	boot._show_station_level(1)
	var board = boot.get_node("SignalBoard")
	var a = board.attempt
	_check(board._letter.is_visible_in_tree() and not a.letter_pending and a.return_receipt() == setup.return_receipt()
		and FileAccess.get_file_as_bytes(a._path) == saved_letter,
		"Cold resume presents the original unsigned letter without rewriting the closed result")
	_check(not FileAccess.file_exists(boot.journey_save_path), "Presenting a pending result is not a newly confirmed clear")
	boot.queue_free()
	await process_frame


func _verify_final_packing_return(view: SubViewport, folder: String) -> void:
	DirAccess.make_dir_recursive_absolute(folder)
	_check(JourneyTest.make_packing_save(folder.path_join("packing-v2.cfg"), 29) == OK, "Seed the first twenty-nine confirmed packing clears")
	var boot := await _open(view, folder)
	if boot == null:
		return
	var home := boot.get_node("Stage/Home") as Control
	_check(home.station_tag_text(&"packing") == "续玩第 30 关"
		and home._station_hits[home.PACKING].accessibility_description == "推荐",
		"On return the recommendation does not suggest starting over")
	enter_station_fixture(boot, view, &"packing")
	boot._show_packing_level(30)
	var board := boot.get_node("PackingBoard") as Control
	for step in preload("res://tests/ch1_fixtures.gd").audit("packing", 30).witness:
		_check(preload("res://tests/packing_test_support.gd").apply(board.attempt, step, board), "Final packing witness accepted by the live controller")
	_check(board.attempt.persisted_clear, "Final clear is durable before returning")
	_check(board.visible and board._taking_off, "The final confirmed clear starts the takeoff")
	board._takeoff_motion.advance(20.0)
	var route = boot.get_node("PackingRoute")
	_check(route.is_visible_in_tree() and not board.visible and route.level_state(30) == &"complete"
		and route.level_state(31) == &"unavailable", "Final takeoff returns to the completed route automatically")
	boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
	_check(home.is_visible_in_tree() and not home.packing_recommended and home.station_tag_text(&"packing") == "已通关"
		and home._station_hits[home.PACKING].accessibility_description.is_empty(),
		"Finishing the station and returning Home displays the all-clear badge")
	var args := OS.get_cmdline_user_args()
	if not args.is_empty():
		DirAccess.make_dir_recursive_absolute(args[0])
		view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
		home.motion.seek(0.0)
		await RenderingServer.frame_post_draw
		var frame := view.get_texture().get_image()
		_check(frame.save_png(args[0].path_join("home-complete-%dx%d.png" % [view.size.x, view.size.y])) == OK, "Capture the real completed Home")
	var at: Vector2 = home.get_global_transform() * home.station_tag_bounds(&"packing").get_center()
	preload("res://tests/home_interaction_test.gd").mouse(view, at, true)
	preload("res://tests/home_interaction_test.gd").mouse(view, at, false)
	_check(boot.get_node("PackingRoute").visible, "Clicking the actual completed badge opens the replay map")
	boot.queue_free()
	await process_frame
