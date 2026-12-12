extends SceneTree

const Attempt := preload("res://scenes/star-letter-weaving/signal_attempt.gd")
var failures: Array[String] = []
var root_path := "/tmp/signal-gesture-quota-%d" % OS.get_process_id()
var paths: Array[String] = []


func _initialize() -> void:
	call_deferred("_run")


func check(value: bool, message: String) -> void:
	if not value:
		failures.append(message)
		print("FAIL: ", message)


func fresh(id: int, label: String):
	var path := "%s-%s-s%02d.cfg" % [root_path, label, id]
	paths.append(path)
	DirAccess.remove_absolute(path)
	var a = Attempt.open(path.left(path.length() - 8), id)
	a.share_hints_enabled = true
	a.video_hints_enabled = true
	return a


func _run() -> void:
	DirAccess.make_dir_recursive_absolute(root_path)
	var probe = Attempt.open("", 1)
	for method in ["request_gesture", "confirm_gesture", "resolve_gesture_request", "claim_gesture", "gesture_status", "gesture_mark_presented"]:
		check(probe.has_method(method), "Attempt exposes " + method)
	if not failures.is_empty():
		_finish()
		return
	_ladders()
	_replay_is_read_only()
	_partial_rotation_replay()
	_opening_pairs()
	_refusal_retry_and_ownership()
	_legacy_and_corruption()
	_finish()


func _finish() -> void:
	for path in paths:
		DirAccess.remove_absolute(path)
		DirAccess.remove_absolute(path + ".tmp")
	DirAccess.remove_absolute(root_path)
	if failures.is_empty():
		print("PASS: signal quota ladders, durable authorization, read-only replay, partial turns, refusal, migration and ownership")
	quit(0 if failures.is_empty() else 1)


func _authorize(a, channel: String) -> Dictionary:
	var result: Dictionary = a.request_gesture()
	if channel != "free":
		check(result.get("state") == "confirm" and result.get("channel") == channel, "Commercial preflight returns " + channel)
		result = a.confirm_gesture(channel)
		check(result.get("state") == "waiting", "Request persists before channel " + channel)
		var id := str(result.get("request_id", ""))
		a.resolve_gesture_request(id, "share_return" if channel == "share" else "video_complete", true)
		result = a.claim_gesture()
	check(result.get("state") == "authorized", "Authorize " + channel)
	if result.get("state") == "authorized":
		check(a.gesture_mark_presented(result.request_id), "Confirm first frame " + channel)
	return result


func _ladders() -> void:
	for id in range(1, 31):
		var a = fresh(id, "ladder")
		var total: int = a.merged_actions(a.level.hintActions).size()
		var cap := mini(3, total - 2) if total >= 4 else 1
		check(a.gesture.steps == total and a.gesture.limit == cap, "S%02d persisted quota formula" % id)
		var channels := ["free", "share", "video"]
		for index in cap:
			var geometry: Dictionary = a.state.duplicate(true)
			var history: Array = a.history.duplicate(true)
			var grant := _authorize(a, channels[index])
			check(a.state == geometry and a.history == history, "S%02d grant never edits play" % id)
			check(a.gesture.total_used == index + 1 and a.assistance == "assisted", "S%02d counts one assisted grant" % id)
			check(a.gesture_status().state == "replay", "S%02d replay takes priority" % id)
			check(a._apply_gesture_action(grant.get("action", {})), "S%02d player executes granted merged action" % id)
		check(a.gesture_status().state == "exhausted", "S%02d reaches its cap" % id)
		var remaining_steps := 0
		while not a.inspect().ok and remaining_steps < 20:
			var continuation: Dictionary = a._gesture_solver().solve()
			check(not continuation.path.is_empty(), "S%02d retains a verified independent suffix" % id)
			if continuation.path.is_empty():
				break
			check(a._apply_gesture_action(continuation.path[0]), "S%02d finishes independently" % id)
			remaining_steps += 1
		check(remaining_steps < 20, "S%02d independent suffix stays bounded" % id)
		check(a.inspect().ok, "S%02d still has a legal ending" % id)
		check(a.restart() and a.gesture.total_used == cap, "S%02d restart retains quota" % id)
		var cold = Attempt.new(a._path, a.level)
		check(cold.gesture.total_used == cap and cold.gesture.free_used == 1, "S%02d cold quota" % id)
		if cap >= 2:
			check(cold.gesture.share_used == 1, "S%02d share slot" % id)
		if cap >= 3:
			check(cold.gesture.video_used == 1, "S%02d video slot" % id)


func _replay_is_read_only() -> void:
	var a = fresh(2, "replay")
	var grant := _authorize(a, "free")
	var writes: int = a.gesture_write_count
	var probes: int = a.gesture_preflight_count
	var bytes := FileAccess.get_file_as_bytes(a._path)
	for index in 3:
		var replay: Dictionary = a.request_gesture()
		check(replay.get("state") == "replay" and replay.request_id == grant.request_id, "Unchanged replay uses original request")
		check(a.gesture_mark_presented(grant.request_id), "Presented guard is idempotent")
	check(a.gesture_write_count == writes and a.gesture_preflight_count == probes, "Unchanged replay performs no write or new route probe")
	check(FileAccess.get_file_as_bytes(a._path) == bytes, "Unchanged replay preserves bytes")


func _partial_rotation_replay() -> void:
	var a = fresh(30, "partial-turns")
	var grant := _authorize(a, "free")
	check(grant.action.get("turns") == 3, "S30 initially authorizes three turns")
	for remaining in [2, 1]:
		check(a.act({"type": "rotate", "id": "G"}), "Player makes one real turn")
		var writes: int = a.gesture_write_count
		var bytes := FileAccess.get_file_as_bytes(a._path)
		var replay: Dictionary = a.request_gesture()
		check(replay.get("state") == "replay" and replay.action.get("turns") == remaining, "Replay dynamically shows remaining turns")
		check(replay.action.get("target_turn") == 3 and replay.request_id == grant.request_id, "Replay retains target and request")
		check(a.gesture_write_count == writes and FileAccess.get_file_as_bytes(a._path) == bytes, "Partial replay is zero-write")
	check(a.act({"type": "rotate", "id": "G"}), "Player reaches target orientation")
	check(a.gesture_status().state == "share", "Target orientation completes the authorized step")


func _opening_pairs() -> void:
	for id in [6, 18, 23]:
		var a = fresh(id, "opening-pair")
		var ready: Dictionary = a.gesture_preflight()
		if not check_opening(ready, id):
			continue
		var expected_remaining := 9 if id == 23 else 10
		check(ready.get("remaining") == expected_remaining, "S%02d opening pair counts as one real remaining step" % id)
		var grant := _authorize(a, "free")
		check(grant.get("action", {}).get("type") == "opening_pair", "S%02d authorizes one opening pair" % id)
		check(a.gesture.total_used == 1, "S%02d opening pair charges only once" % id)
	var translated = fresh(23, "opening-translated")
	var grant := _authorize(translated, "free")
	if not check_opening(grant, 23):
		return
	check(grant.action.placements[0].id == "D" and grant.action.placements[0].turns == 1, "S23 first anchor includes its real rotation")
	check(grant.action.placements[1].id == "B" and grant.action.placements[1].turns == 1, "S23 second anchor includes its real rotation")
	check(translated.act({"type": "rotate", "id": "D"}), "Rotate first anchor")
	check(translated.act({"type": "place", "id": "D", "x": 37, "y": -19}), "Place first anchor at a free coordinate")
	var writes: int = translated.gesture_write_count
	var bytes := FileAccess.get_file_as_bytes(translated._path)
	var replay: Dictionary = translated.request_gesture()
	if not check_opening(replay, 23):
		return
	var second: Dictionary = replay.action.placements[1]
	check(second.x == 34 and second.y == -19, "Second anchor follows actual first-card translation")
	check(second.r == 1 and second.turns == 1, "Translated replay preserves required orientation")
	check(translated.gesture_write_count == writes and FileAccess.get_file_as_bytes(translated._path) == bytes, "Translated replay is zero-write")
	check(translated.act({"type": "rotate", "id": "B"}), "Rotate second anchor")
	check(translated.act({"type": "place", "id": "B", "x": 34, "y": -19}), "Complete legal pair away from the author origin")
	check(translated.gesture_status().state == "share", "Any legally joined pair completes the authorized step")


func check_opening(result: Dictionary, id: int) -> bool:
	var ok: bool = result.get("action", {}).get("type") == "opening_pair" and result.get("action", {}).get("placements", []).size() == 2
	check(ok, "S%02d exposes two opening placements" % id)
	return ok


func _refusal_retry_and_ownership() -> void:
	var a = fresh(2, "refusal")
	DirAccess.make_dir_absolute(a._path + ".tmp")
	var refused: Dictionary = a.request_gesture()
	check(refused.get("reason") == "save_failed" and refused.get("action", {}).is_empty(), "Refusal reveals no action")
	check(a.gesture.total_used == 0 and not a.assisted and a.assistance == "independent", "Refusal rolls back quota and assistance")
	DirAccess.remove_absolute(a._path + ".tmp")
	check(_authorize(a, "free").get("state") == "authorized", "Explicit retry succeeds")
	var stale = Attempt.new(a._path, a.level)
	check(a.act({"type": "pan", "dx": 1, "dy": 0}), "Advance current instance")
	var bytes := FileAccess.get_file_as_bytes(a._path)
	check(stale.request_gesture().get("reason") == "ownership", "Stale instance cannot reveal or launch")
	check(FileAccess.get_file_as_bytes(a._path) == bytes, "Stale instance preserves newer bytes")


func _legacy_and_corruption() -> void:
	var a = fresh(3, "legacy")
	a.act({"type": "pan", "dx": 1, "dy": 0})
	var file := ConfigFile.new()
	file.load(a._path)
	var record: Dictionary = file.get_value(Attempt.SECTION, "attempt")
	record.assisted = true
	record.assistance = "assisted"
	record.free_hint_steps = [0, 1, 2]
	file.set_value(Attempt.SECTION, "attempt", record)
	file.erase_section_key(Attempt.SECTION, "gesture")
	file.erase_section_key(Attempt.SECTION, "attempt_id")
	file.save(a._path)
	var bytes := FileAccess.get_file_as_bytes(a._path)
	var migrated = Attempt.new(a._path, a.level)
	check(migrated.assisted and migrated.assistance == "assisted", "Migration preserves historical assistance")
	check(migrated.gesture.total_used == 0 and FileAccess.get_file_as_bytes(a._path) == bytes, "Legacy load does not eagerly rewrite")
	var prior = ProjectSettings.get_setting("playtest/three_free_hints", false)
	ProjectSettings.set_setting("playtest/three_free_hints", true)
	check(migrated.gesture_status().free_remaining == 0, "Legacy preview reveals migrate into the three-free allowance")
	ProjectSettings.set_setting("playtest/three_free_hints", prior)
	var corrupt = fresh(2, "corrupt")
	corrupt.act({"type": "pan", "dx": 1, "dy": 0})
	file.load(corrupt._path)
	var ledger: Dictionary = file.get_value(Attempt.SECTION, "gesture")
	ledger.total_used = -1
	file.set_value(Attempt.SECTION, "gesture", ledger)
	file.save(corrupt._path)
	bytes = FileAccess.get_file_as_bytes(corrupt._path)
	check(Attempt.new(corrupt._path, corrupt.level).request_gesture().get("reason") == "ownership", "Corrupt quota blocks reveal")
	check(FileAccess.get_file_as_bytes(corrupt._path) == bytes, "Corrupt quota preserves original bytes")
