extends SceneTree

# Integration boundary: public Home taps, internal hidden-route fixtures and completion/return
# handlers, using converter witnesses. Unit tests own geometric permutations.
const Boot := preload("res://app/boot.tscn")
const Fixture := preload("res://tests/ch1_fixtures.gd")
const Packing := preload("res://tests/packing_test_support.gd")
const Journey := preload("res://tests/home_journey_boot_test.gd")
const HomeJourney := preload("res://app/home_journey.gd")
const Convoy := preload("res://scenes/starport-convoy/convoy_attempt.gd")
const BOARDS := {"packing": "PackingBoard", "convoy": "ConvoyBoard", "signal": "SignalBoard", "bridge": "BridgeBoard"}
var failures: Array[String] = []
var view: SubViewport
var completed_stations := 0
var capture := ""


func _initialize() -> void:
	call_deferred("_run")


func check(value: bool, message: String) -> void:
	if not value:
		failures.append(message)


func until(condition: Callable, timeout: int = 8000) -> bool:
	var end := Time.get_ticks_msec() + timeout
	while not condition.call() and Time.get_ticks_msec() < end:
		await process_frame
	return condition.call()


func open_boot(folder: String, host: Viewport = null) -> Control:
	var boot := Boot.instantiate()
	if not boot.has_method("phase_name"):
		check(false, "Boot script compiles")
		boot.free()
		return null
	Journey.use_fixture(boot, folder)
	boot.bridge_save_path = folder.path_join("bridge-workshop")
	boot.convoy_save_path = folder.path_join("starport-convoy")
	boot.reduced_motion = true
	(host if host != null else view).add_child(boot)
	var started := Time.get_ticks_msec()
	var ready := await until(func():
		# Like chart_board_test, keep simulated time from outrunning threaded
		# loading under --fixed-fps. Preserve the real deadline and readiness check.
		if not boot._in_flight.is_empty():
			var ahead := roundi(boot._elapsed * 1000.0) - (Time.get_ticks_msec() - started)
			if ahead > 0:
				OS.delay_msec(ahead)
		return boot.phase_name() == "home" and boot._journey_summaries.size() == 5)
	check(ready, "Cold Boot reaches real Home with save summaries (phase=%s, pending=%s)" % [boot.phase_name(), boot._in_flight.keys()])
	boot.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	return boot if ready else null


func enter_station(boot: Control, station: String) -> Control:
	Journey.enter_station_fixture(boot, boot.get_viewport(), StringName(station))
	var ready := await until(func(): return boot._route_transition == null and (boot._on_packing if station == "packing" else boot._station_route != null))
	check(ready, station + " public tap or hidden fixture opens the real route")
	return boot._packing_route if station == "packing" else boot._station_route


func enter_level(boot: Control, route: Control, station: String, number: int) -> Control:
	check(route.level_state(number) == &"current" or route.level_state(number) == &"complete", "%s %d is genuinely reachable" % [station, number])
	# A player can tap a node below the viewport center. The return must choose
	# the actual last-node focus, rather than silently retaining this old offset.
	route._scroll_to(route._world_y(number) - route._safe.size.y * 0.72)
	route.level_requested.emit(number)
	var board := boot.get_node_or_null(BOARDS[station]) as Control
	check(board != null and board.visible and not route.visible, "%s %d route signal opens board" % [station, number])
	return board


func complete(board: Control, station: String, number: int, reject_save: bool) -> void:
	var a = board.attempt
	var audit := Fixture.audit(station, number)
	var actions: Array = audit.get("witness", [])
	if station == "convoy":
		for stroke in audit.routes:
			check(a.apply_stroke(stroke.cells, stroke.get("erase", false)).ok, "Convoy converted stroke accepted")
		board.progress_changed.emit()
		if reject_save:
			check(DirAccess.make_dir_absolute(a._path + ".tmp") == OK, "Block convoy first-clear write")
		board.trial()
		board.advance_trial(100.0)
		check(board.phase == ("pending_save" if reject_save else "result"), "Convoy distinguishes an unconfirmed solve from a recorded outcome")
		if not reject_save:
			board.motion.skip()
		return
	for index in actions.size():
		var step: Dictionary = actions[index]
		if reject_save and index == actions.size() - 1:
			check(DirAccess.make_dir_absolute(a._path + ".tmp") == OK, "Block %s first-clear write" % station)
		match station:
			"packing": check(Packing.apply(a, step, board), "Packing controller applies converted witness")
			"signal":
				if step.type == "read":
					board._read()
				else:
					check(a.act(step), "Signal converted action accepted")
					board._update_after_move(str(step.get("id", "")))
			"bridge":
				match step.type:
					"place": check(a.place(step.id, Vector3i(step.x, step.y, step.z)), "Bridge converted placement accepted")
					"rotate": check(a.rotate(step.id, step.axis), "Bridge converted rotation accepted")
					"return": check(a.return_piece(step.id), "Bridge converted return accepted")
					"trial": board.trial()
	if station == "bridge" and not reject_save:
		board.motion.skip()


func return_board(board: Control, station: String) -> void:
	match station:
		"packing":
			board._takeoff_motion.advance(20.0)
			board.request_back()
		"signal": board._exit_board()
		_: board.request_return()


func check_bridge_restart_guard(boot: Control, board: Control, identity: String) -> void:
	var menu: Button = board.target("Settings")
	check(menu.is_visible_in_tree() and not menu.disabled, "The pending bridge result keeps the settings entrance")
	menu.pressed.emit()
	var restart: Button = boot._settings._actions[&"restart"]
	check(boot._settings.visible and not restart.is_visible_in_tree(), "A pending receipt has no destructive restart in its real menu")
	# A delayed action from an older menu must also respect the domain guard.
	var cue: AudioStreamPlayer = boot.get_node("HomeClick")
	cue.stop()
	boot._game_menu_action(&"restart")
	check(boot._modal_open and not cue.playing, "A stale restart is silent and leaves the active menu intact")
	boot._settings._actions[&"resume"].pressed.emit()
	check(not boot._modal_open and cue.playing, "The real Resume action reactivates the preserved result")
	check(board.visible and board.attempt.completed and board.attempt.completion_id == identity and not board.attempt.receipt_consumed,
		"Neither a real menu nor a late restart replaces the pending bridge outcome")


func check_convoy_menu_restart(boot: Control, board: Control) -> void:
	var attempt = board.attempt
	var cells: Array = Fixture.audit("convoy", 1).routes[0].cells.slice(0, 3)
	check(attempt.apply_stroke(cells).changed, "A partial route can be restarted from the shared menu")
	var edited: Dictionary = attempt.tracks.duplicate()
	var depth: int = attempt.history.size()
	board.trial()
	board.advance_trial(100.0)
	check(board.phase == "failure", "The partial route reaches a genuine obstruction")
	board.target("Settings").pressed.emit()
	var restart: Button = boot._settings._actions[&"restart"]
	check(boot._modal_open and restart.is_visible_in_tree(), "Failure exposes Restart in the shared game menu")
	restart.pressed.emit()
	check(not boot._modal_open and board.phase == "edit" and attempt.tracks == attempt.level.initial and attempt.history.size() == depth + 1,
		"Menu restart clears the route in one undoable edit")
	board.target("Undo").pressed.emit()
	check(attempt.tracks == edited, "One undo recovers the whole route after menu restart")


func check_pending_restart(board: Control, station: String, identity: String) -> void:
	var a = board.attempt
	var before := FileAccess.get_file_as_bytes(a._path)
	if not a.persisted_clear:
		check(not a.consume_receipt(identity), station + " cannot sign an unconfirmed first clear")
	check(not a.restart(), station + " rejects a domain restart while the result is pending")
	if station == "convoy":
		board.restart()
	check(board.visible and a.cleared and not a.receipt_consumed and a.completion_id == identity
		and FileAccess.get_file_as_bytes(a._path) == before, station + " restart leaves the board, receipt and save intact")


func refuse_result_return(boot: Control, board: Control, station: String, identity: String) -> void:
	var blocked_path: String = board.attempt._path + ".tmp"
	if station == "signal":
		# Close durably before refusing only the signature. The result primary
		# now continues; this suite exercises the separate explicit route exit.
		check(board.attempt.close_letter().get("completionId") == identity, "Letter close retains its durable identity")
	check(DirAccess.make_dir_absolute(blocked_path) == OK, station + " block only receipt consumption")
	return_board(board, station)


func check_empty_file_ownership() -> void:
	var base := OS.get_temp_dir().path_join("ch1-owner-%d-%d" % [OS.get_process_id(), Time.get_ticks_usec()])
	var chart: Dictionary = preload("res://assets/chart-play/catalog.tres").data.puzzles.J04
	var openers := {
		"chart": func(): return preload("res://scenes/star-chart-puzzle/chart_attempt.gd").new(base + ".cfg", chart, chart.key),
		"bridge": func(): return preload("res://scenes/bridge-workshop/bridge_attempt.gd").open(base, 1),
		"convoy": func(): return Convoy.open(base, 1),
	}
	for station in openers:
		var main: String = openers[station].call()._path
		for path: String in [main, main + ".recovery"]:
			var session = openers[station].call()
			check(session._path == path, station + " selects the first unused branch")
			var external := FileAccess.open(path, FileAccess.WRITE)
			external.close()
			if station != "bridge":
				check(not session._gesture_owner_ok(), station + " refuses hint credit after an external empty write")
			check(not session.save() and not session.save_ok, station + " refuses a newly created zero-byte file")
			check(FileAccess.file_exists(path) and FileAccess.get_file_as_bytes(path).is_empty(),
				station + " keeps the external file present and empty")
		var fresh = openers[station].call()
		check(fresh._path == main + ".recovery.1" and fresh.save() and fresh.save(),
			station + " can save twice on its own recovery branch")
		check(openers[station].call()._path == fresh._path, station + " reopens its verified recovery")
		for path: String in [main, main + ".recovery", fresh._path, fresh._path + ".confirmed"]:
			if FileAccess.file_exists(path):
				DirAccess.remove_absolute(path)


func _run() -> void:
	check_empty_file_ownership()
	for argument in OS.get_cmdline_user_args():
		if argument.begins_with("--capture-dir="):
			capture = argument.trim_prefix("--capture-dir=")
			DirAccess.make_dir_recursive_absolute(capture)
	view = SubViewport.new()
	root.add_child(view)
	for dimensions in [Vector2i(320, 568), Vector2i(390, 844), Vector2i(430, 932)]:
		view.size = dimensions
		if dimensions.x in [320, 390]:
			await check_convoy_42_upgrade()
		if dimensions.x == 390:
			await check_chapter_upgrade()
		for station in ["packing", "convoy", "signal", "bridge"]:
			await exercise_station(station)
	check(completed_stations == 12, "Every station reaches the end of its integration scenario")
	view.queue_free()
	await process_frame
	# Allow short feedback timers owned by freed boards to release their captures.
	await create_timer(1.0).timeout
	for failure in failures:
		print("FAIL: ", failure)
	if failures.is_empty():
		print("PASS: four real Boot routes × actual catalog clears, refused first-clear writes, cold receipt retry, final-node focus and no phantom successor")
	quit(int(not failures.is_empty()))


func exercise_station(station: String) -> void:
	var folder := "/tmp/ch1-durability-%d/%d-%s" % [OS.get_process_id(), view.size.x, station]
	var boot := await open_boot(folder)
	if boot == null:
		return
	var route := await enter_station(boot, station)
	var last := Convoy.levels().size() if station == "convoy" else 30
	check(route._levels.size() == last, station + " route has exactly its released public nodes")
	route.level_requested.emit(2)
	check(route.level_state(2) == &"locked" and route.visible and not boot._modal_open
		and not boot._board_visible(boot.get_node_or_null(BOARDS[station])), station + " locked request stays on the fresh map")
	for number in range(1, last + 1):
		var board := await enter_level(boot, route, station, number)
		if board == null:
			boot.queue_free()
			await process_frame
			return
		var a = board.attempt
		if number == 1 and station == "convoy":
			check_convoy_menu_restart(boot, board)
		complete(board, station, number, number == 1)
		if number == 1:
			check(not a.persisted_clear and not a.save_ok, station + " solved first result is not a durable clear")
			check(route.level_state(1) != &"complete" and route.level_state(2) not in [&"current", &"complete"], station + " same-session route refuses an unsaved unlock")
			# Boot pauses its background scan while the board covers Home. Verify
			# both the persisted view and the published summary before retrying.
			var saved := HomeJourney.scan_station(StringName(station), boot.get(station + "_save_path"))
			check(saved.cleared_count == 0 and boot._journey_summaries[station].cleared_count == 0,
				station + " Home scan excludes unsaved completion")
			var identity: String = a.completion_id
			if station == "bridge":
				check_bridge_restart_guard(boot, board, identity)
			if station == "packing":
				board._retry_save()
			else:
				return_board(board, station)
			check(not a.persisted_clear and board.visible, station + " blocked retry stays on the local result")
			DirAccess.remove_absolute(a._path + ".tmp")
			if station in ["signal", "convoy"]:
				check_pending_restart(board, station, identity)
			if station == "packing":
				board._retry_save()
			else:
				if station == "signal":
					a.read()
				else:
					var retry: Button = board.target("RetrySave" if station == "bridge" else "Return")
					check(retry.is_visible_in_tree() and not retry.disabled, station + " exposes a real retry action")
					retry.pressed.emit()
					check(board.visible and not a.receipt_consumed, station + " save retry presents the result before return")
					board.motion.skip()
			check(a.persisted_clear and a.completion_id == identity, station + " recovered write confirms original completion ID")
			if station != "packing":
				refuse_result_return(boot, board, station, identity)
				check(not a.save_ok and not a.receipt_consumed and a.completion_id == identity, station + " Boot preserves a refused receipt")
				check(board.visible and not route.visible, station + " failed receipt remains actionable on its result")
				if station == "bridge":
					check_bridge_restart_guard(boot, board, identity)
				DirAccess.remove_absolute(a._path + ".tmp")
				if station in ["convoy", "signal"]:
					check_pending_restart(board, station, identity)
				if view.size.x == 390 or station == "bridge":
					boot.queue_free()
					await process_frame
					boot = await open_boot(folder)
					if boot == null:
						return
					check(boot._journey_summaries[station].cleared_count == 1, station + " cold Home sees saved clear while receipt remains pending")
					route = await enter_station(boot, station)
					check(boot._home.station_tag_text(station) == ("" if station == "bridge" else "续玩第 2 关") and route.level_state(1) == &"complete" and route.level_state(2) == &"current"
						and is_equal_approx(route._offset, clampf(route._world_y(2) - route._focus_y(), route._min_offset, route._max_offset)),
						station + " Home and map focus on the next playable level before collection")
					board = await enter_level(boot, route, station, 1)
					a = board.attempt
					check(a.persisted_clear and not a.receipt_consumed and a.completion_id == identity, station + " cold resume preserves pending identity")
					if station in ["convoy", "bridge"]:
						board.motion.skip()
		check(a.persisted_clear, "%s %d clear is durable before return" % [station, number])
		return_board(board, station)
		check(route.visible and not board.visible, "%s %d actual result handler returns to route" % [station, number])
		check(route.level_state(number) == &"complete", "%s %d route consumes confirmed progress" % [station, number])
		if station != "packing":
			check(a.receipt_consumed, station + " Boot durably consumes receipt")
		if number == 1 and station != "packing":
			var duplicate: Dictionary = a._receipt.duplicate(true) if station == "signal" else a.completion_receipt()
			duplicate.firstClear = true
			var before := FileAccess.get_file_as_bytes(a._path)
			var offset: float = route._offset
			board.back_requested.emit(duplicate)
			check(a.receipt_consumed and is_equal_approx(route._offset, offset) and FileAccess.get_file_as_bytes(a._path) == before,
				station + " duplicate return cannot refocus or write another receipt")
		if number < last:
			check(route.level_state(number + 1) == &"current", station + " unlocks exactly next authored level")
		boot._refresh_journey_station(StringName(station))
		check(boot._journey_summaries[station].cleared_count == number, "%s Home confirms %d clears" % [station, number])
		if station == "convoy" and number in [30, 36, 42, 48, 54]:
			var previous := {}
			for id in range(1, number + 1):
				var path := folder.path_join("starport-convoy.c%02d.cfg" % id)
				previous[path] = FileAccess.get_file_as_bytes(path)
			boot.queue_free()
			await process_frame
			boot = await open_boot(folder)
			if boot == null:
				return
			check(boot._journey_summaries.convoy.cleared_count == number and boot._journey_summaries.convoy.next == number + 1
				and boot._home.station_tag_text(&"convoy") == "续玩第 %d 关" % (number + 1), "Signed clears cold-resume the next chapter")
			route = await enter_station(boot, station)
			check(route._current == number + 1 and route.level_state(number) == &"complete" and route.level_state(number + 1) == &"current"
				and route.level_state(number + 6) == &"locked_checkpoint", "Cold convoy map unlocks the next chapter with its final checkpoint locked")
			for path in previous:
				check(FileAccess.get_file_as_bytes(path) == previous[path], "Cold chapter expansion preserves all prior signed saves byte-for-byte")
	var wanted: float = clampf(route._world_y(last) - route._focus_y(), route._min_offset, route._max_offset)
	check(is_equal_approx(route._offset, wanted), "%s final return focuses the real last level: actual=%s expected=%s" % [station, route._offset, wanted])
	check(route.level_state(last + 1) == &"unavailable" and route._current == 0, station + " no false successor node")
	route.level_requested.emit(last + 1)
	check(route.visible and not boot.get_node(BOARDS[station]).visible and not boot._modal_open, station + " forged successor request cannot open a board or notice")
	boot.queue_free()
	await process_frame
	boot = await open_boot(folder)
	if boot == null:
		return
	check(boot._journey_summaries[station].cleared_count == last, station + " cold Home retains all confirmed clears")
	route = await enter_station(boot, station)
	check(route._current == 0 and is_equal_approx(route._offset, clampf(route._world_y(last) - route._focus_y(), route._min_offset, route._max_offset)), station + " cold route has the same final focus")
	boot.queue_free()
	await process_frame
	completed_stations += 1


# Byte-for-byte saves produced by the six-level client before the expansion.
func check_chapter_upgrade() -> void:
	var folder := "/tmp/ch1-upgrade-%d" % OS.get_process_id()
	DirAccess.make_dir_recursive_absolute(folder)
	var old: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://tests/fixtures/legacy/ch1-clears.json"))
	for name: String in old:
		var writer := FileAccess.open(folder.path_join(name), FileAccess.WRITE)
		writer.store_string(old[name])
		writer.close()
	var boot := await open_boot(folder)
	if boot == null:
		return
	for station: String in BOARDS:
		var summary: Dictionary = boot._journey_summaries[station]
		if station == "convoy":
			# Old geometries have different signatures. Merely viewing the map must
			# neither unlock revision two nor write recovery files.
			check(summary.damaged and summary.cleared_count == 0 and summary.next == 1, "Old convoy geometry is isolated from the new chapter")
			var revised_route := await enter_station(boot, station)
			check(revised_route.level_state(1) == &"current" and revised_route.level_state(7) == &"locked", "New convoy chapter starts at the first node")
			boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
			await until(func(): return boot.get_node("Stage/Home").is_visible_in_tree())
			continue
		check(not summary.damaged and summary.cleared_count == 6 and summary.next == 7, station + " reads all six previous rule signatures")
		var route := await enter_station(boot, station)
		for number in range(1, 7):
			check(route.level_state(number) == &"complete", "%s old clear %d" % [station, number])
		check(route._current == 7 and route.level_state(7) == &"current", station + " old clear opens chapter two")
		# Opening the map is a read-only upgrade. Entering a cleared board
		# subsequently starts a legitimate replay on bridge and convoy.
		var prefix: String = {"bridge": "bridge-workshop.", "convoy": "starport-convoy.", "signal": "signal-", "packing": "packing-"}[station]
		for name: String in old:
			if name.begins_with(prefix):
				check(FileAccess.get_file_as_string(folder.path_join(name)) == old[name], "Map preserves old clear bytes: " + name)
		for number in range(1, 7):
			var board := await enter_level(boot, route, station, number)
			if board == null:
				break
			check(board.attempt.persisted_clear and old.has(str(board.attempt._path).get_file()) and not str(board.attempt._path).ends_with(".confirmed"), station + " opens old primary save directly")
			boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
		boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
		await until(func(): return boot.get_node("Stage/Home").is_visible_in_tree())
	for name in DirAccess.get_files_at(folder):
		check(".recovery" not in name, "Upgrade did not fork recovery: " + name)
	boot.queue_free()
	await process_frame
	check_revised_convoy(folder, old)
	boot = await open_boot(folder)
	if boot != null:
		check(boot._journey_summaries.convoy.cleared_count == 6 and boot._journey_summaries.convoy.next == 7, "Cold Home counts only the six confirmed revised clears")
		var revised_route := await enter_station(boot, "convoy")
		check(revised_route._current == 7 and revised_route.level_state(7) == &"current", "Cold revised campaign unlocks chapter two")
		boot.queue_free()
		await process_frame


func check_revised_convoy(folder: String, old: Dictionary) -> void:
	var frozen: Array = Fixture.normalize(JSON.parse_string(FileAccess.get_file_as_string("res://tests/fixtures/legacy/convoy-ch1-levels.json")))
	var base := folder.path_join("starport-convoy")
	check(frozen.size() == 6, "Six original released definitions remain frozen")
	for definition: Dictionary in frozen:
		var number: int = definition.id
		var primary := base + ".c%02d.cfg" % number
		var legacy := Convoy.open_fixture(definition, base) as Convoy
		check(not legacy.recovered and legacy._path == primary and legacy.persisted_clear and legacy.receipt_consumed,
			"Original rules restore the authentic signed clear %d directly" % number)
		var current := Convoy.open(base, number) as Convoy
		check(current._signature != legacy._signature and current.recovered and current._path == primary + ".recovery" and not current.started and not current.persisted_clear,
			"Revised C%02d rejects both old primary and confirmed signatures" % number)
		for stroke in Fixture.audit("convoy", number).routes:
			check(current.apply_stroke(stroke.cells, stroke.get("erase", false)).ok, "Revised route accepts genuine edits")
		check(current.trial().status == "success" and current.finish_trial() and current.consume_receipt(current.completion_id), "Revised clear and receipt written to separate branch")
		var cold := Convoy.open(base, number) as Convoy
		check(cold._path == current._path and cold.persisted_clear and cold.receipt_consumed and cold.completion_id == current.completion_id, "Revised clear survives cold load")
		for path in [primary, primary + ".confirmed"]:
			check(FileAccess.get_file_as_string(path) == old[path.get_file()], "Revised play preserves original save bytes: " + path.get_file())


# Frozen primary and confirmed saves were produced by the genuine 42-level
# native catalog, before any C43–60 data or resource was generated.
func check_convoy_42_upgrade() -> void:
	var folder := "/tmp/convoy42-upgrade-%d/%d" % [OS.get_process_id(), view.size.x]
	DirAccess.make_dir_recursive_absolute(folder)
	var frozen: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://tests/fixtures/legacy/convoy-42-clears.json"))
	check(frozen.signatures.size() == 42 and frozen.saves.size() == 84, "Freeze includes all 42 authentic signed primary and confirmed records")
	for name: String in frozen.saves:
		var writer := FileAccess.open(folder.path_join(name), FileAccess.WRITE)
		writer.store_string(frozen.saves[name])
		writer.close()
	var boot := await open_boot(folder)
	if boot == null:
		return
	check(Convoy.levels().size() == 60, "Upgraded convoy has exactly 60 public boards")
	check(boot._journey_summaries.convoy.cleared_count == 42 and boot._journey_summaries.convoy.next == 43
		and not boot._journey_summaries.convoy.damaged and boot._home.station_tag_text(&"convoy") == "续玩第 43 关", "Old all-clear cold Home resumes directly at C43")
	for number in range(1, 43):
		var old = Convoy.open(folder.path_join("starport-convoy"), number)
		check(old._signature == frozen.signatures[number - 1] and old.persisted_clear and old.receipt_consumed
			and not old.recovered, "C%02d preserves its released signature and signed clear" % number)
	var route := await enter_station(boot, "convoy")
	check(route._levels.size() == 60 and route._current == 43 and route.level_state(42) == &"complete"
		and route.level_state(43) == &"current" and route.level_state(44) == &"locked", "Old map unlocks C43 only and keeps C42 complete")
	await capture_upgrade("old42-opens-c43-route")
	for number in range(43, 61):
		var board := await enter_level(boot, route, "convoy", number)
		if number == 43:
			await capture_upgrade("old42-opens-c43-board")
		complete(board, "convoy", number, false)
		check(board.return_label() == ("返回航线" if number == 60 else "继续第%d关" % (number + 1)), "Upgraded C%02d result has the real successor" % number)
		if number == 60:
			board.target("Return").pressed.emit()
			check(route.visible and not board.visible, "C60 real primary button returns to the native route")
		else:
			return_board(board, "convoy")
		check(board.attempt.persisted_clear and board.attempt.receipt_consumed and route.level_state(number) == &"complete", "Upgraded C%02d is signed and reflected on map" % number)
	check(route._current == 0 and route.level_state(61) == &"unavailable", "C60 finishes the real catalog without C61")
	await capture_upgrade("old42-completed-c60-route")
	boot.queue_free()
	await process_frame
	boot = await open_boot(folder)
	if boot == null:
		return
	check(boot._journey_summaries.convoy.cleared_count == 60 and boot._journey_summaries.convoy.next == 0, "Cold restart after expansion retains all 60 signed clears")
	for name: String in frozen.saves:
		check(FileAccess.get_file_as_string(folder.path_join(name)) == frozen.saves[name], "Upgrade preserves old primary/backup bytes: " + name)
	for name in DirAccess.get_files_at(folder):
		check(".recovery" not in name, "Matching released signatures never create a recovery branch")
	boot.queue_free()
	await process_frame


func capture_upgrade(label: String) -> void:
	if capture.is_empty():
		return
	await process_frame
	RenderingServer.force_draw(false)
	RenderingServer.force_sync()
	check(view.get_texture().get_image().save_png(capture.path_join("%d-%s.png" % [view.size.x,label])) == OK, "Capture upgraded native route/board " + label)
