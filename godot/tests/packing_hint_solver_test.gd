extends SceneTree

const Attempt := preload("res://scenes/packing/packing_attempt.gd")
const Board := preload("res://scenes/packing/packing_board.tscn")
const BudgetAttempt := preload("res://tests/packing_budget_attempt.gd")
const KINDS := ["place", "rotate", "return", "turnCabin", "holdCabin"]
const FOCUS_LEVELS := [1, 2, 7, 8, 15, 24, 25, 27, 29]
const RANDOM_CASES := 32
var failures: Array[String] = []
var root_path := "/tmp/packing-hint-solver-%d" % OS.get_process_id()


func _initialize() -> void:
	call_deferred("_run")


func check(ok: bool, message: String) -> void:
	if not ok:
		failures.append(message)
		print("FAIL: ", message)


func _run() -> void:
	DirAccess.make_dir_recursive_absolute(root_path)
	if "--benchmark" in OS.get_cmdline_user_args():
		_benchmark()
	else:
		_borrow_after_early_turn()
		_short_endings()
		_replay_recovery()
		_paid_recovery()
		_forced_repair()
		await _visible_paths()
	for file: String in DirAccess.get_files_at(root_path):
		DirAccess.remove_absolute(root_path.path_join(file))
	DirAccess.remove_absolute(root_path)
	if failures.is_empty():
		print("PASS: packing click solver, full path replay, shallow safety, assisted ledger and bounded recovery")
	quit(0 if failures.is_empty() else 1)


func _fresh(id: int, name: String) -> Attempt:
	return BudgetAttempt.new(root_path.path_join(name + ".cfg"), id)


func _place(id: String, x: int, y: int) -> Dictionary:
	return {"type": "place", "id": id, "x": x, "y": y}


func _turn(index := 0) -> Dictionary:
	return {"type": "turnCabin", "index": index}


func _prepare(state: Attempt, actions: Array) -> void:
	for action: Dictionary in actions:
		check(state._apply_hint_action(action), "P%02d fixture applies %s" % [state.level.id, action])


func _borrow_after_early_turn() -> void:
	var state := _fresh(5, "early-turn") as BudgetAttempt
	state.force_timeout = true
	var opening: Dictionary = state._gesture_solver().solve()
	check(opening.stage == 0 and opening.path == state.level.hintActions and opening.path.size() == 6,
		"P05 shared opening retains its primary route")
	check(state.gesture.steps == 6 and state.gesture.limit == 3, "The alternative does not increase quota")
	_prepare(state, [_turn()])
	var route := [_place("H", 1, 0), _turn(), _turn(), _place("C", 1, 0),
		{"type": "rotate", "id": "D"}, {"type": "rotate", "id": "D"}, _place("D", 3, 0)]
	var grant := state.request_gesture()
	check(grant.get("action") == route[0] and state.gesture_mark_presented(grant.get("request_id", "")),
		"P05 a real first request after one empty turn puts H aboard")
	check(state.request_gesture().get("state") == "replay" and state.gesture.total_used == 1,
		"Replaying an alternate hint is free")
	for i in route.size():
		var result: Dictionary = state._gesture_solver().solve()
		check(result.stage == 0 and result.nodes == 0 and result.path == route.slice(i),
			"P05 exact alternate suffix %d works with zero search and repair budgets" % i)
		if route.size() - i == 1:
			check(state.gesture_preflight().get("reason") == "finish", "Alternate path keeps the protected ending")
		_prepare(state, [route[i]])
	check(state.is_full(), "Early turn route reaches a real full cabin")
	# Both other terminal phases are legal too. No action-history gate may
	# require the player to copy one of the two hint routes.
	var fill_right := [{"type": "rotate", "id": "C"}, _place("C", 4, 0),
		{"type": "rotate", "id": "D"}, {"type": "rotate", "id": "D"}, _place("D", 2, 0)]
	var fresh := Attempt.new("", 5)
	_check_path(fresh, [_place("H", 1, 0), _turn(), _turn()] + fill_right, "P05 second phase")
	_check_path(fresh, [_turn(), _place("H", 1, 0), _turn(), _turn(), _turn()] + fill_right, "P05 zero phase")
	var invalid := Attempt.new("", 5)
	invalid.level.hintAlternatives = [[_turn(), route[0]], [_turn(), _place("H", 0, 1)]]
	_prepare(invalid, [_turn()])
	check(invalid._gesture_solver().solve({}, 0, 0, 0).path.is_empty(),
		"Neither incomplete nor rejected alternate routes register a partial prefix")


func _short_endings() -> void:
	# The first square in both layouts has a different ID from the witness.
	for remaining in [1, 2]:
		var state := _fresh(1, "end-%d" % remaining)
		_prepare(state, [_place("B", 0, 0)] if remaining == 2 else [_place("B", 0, 0), _place("A", 2, 0)])
		check(state.verified_hint().is_empty(), "The short finish fixture is off the author route")
		var bytes := FileAccess.get_file_as_bytes(state._path)
		var answer := state.request_gesture()
		if remaining == 1:
			check(answer.get("reason") == "finish" and answer.get("remaining") == 1, "Hide the last non-author step")
			check(state.gesture_write_count == 0 and state.gesture.total_used == 0 and FileAccess.get_file_as_bytes(state._path) == bytes,
				"Short finish leaves bytes, entitlement and assistance untouched")
		else:
			check(answer.state == "authorized" and state.gesture.total_used == 1 and state.placed_count() == 1,
				"A two-step non-author finish still allows a hint without moving a piece")
		var timed: Dictionary = state._gesture_solver().solve({}, 0)
		check(timed.path.is_empty() and timed.budget_hit, "An unfinished shallow scan may not enter repair")
	var rotate := Attempt.new("", 1)
	_prepare(rotate, [_place("B", 0, 0), _place("A", 2, 0)])
	for i in 3:
		_prepare(rotate, [{"type": "rotate", "id": "C"}])
	check(_short_distance(rotate, 2) == 2 and rotate.gesture_preflight().get("remaining") == 2,
		"Complete two-ply guard includes a pocket rotation followed by the final placement")
	var short := Attempt.new("", 3)
	_prepare(short, [_turn()])
	check(short.gesture_preflight().get("remaining") == 1, "Two-step P03 keeps only the last step")
	var alternate := Attempt.new("", 6)
	_prepare(alternate, alternate.level.hintActions.slice(0, 3))
	check(_short_distance(alternate, 2) == 2 and alternate.gesture_preflight().get("remaining") == 3,
		"Exact P06 prefix preserves the authored teaching witness")
	for i in 2:
		_prepare(alternate, [{"type": "rotate", "id": "C"}])
	var finish := alternate.gesture_preflight()
	check(alternate.verified_hint().is_empty() and finish.ok and finish.get("remaining") == 2,
		"The reversible P06 deviation is a non-author two-step finish")


func _replay_recovery() -> void:
	var state := _fresh(7, "replay")
	_prepare(state, [_turn(), _turn(), _turn()])
	state._history_truncated = true
	var history := state.history.duplicate(true)
	var geometry := state._gesture_geometry()
	var original := state.request_gesture()
	check(original.get("state") == "authorized" and original.get("action") == _turn(), "P07 three early turns authorize the turn control")
	check(state.history == history and state._gesture_geometry() == geometry and not state.undo_reaches_opening(), "Search never changes the input or undo history")
	check(state.gesture_mark_presented(original.get("request_id", "")), "Mark the actual first frame")
	# The solver can replay within this session. Cold launch starts from scratch.
	var cold := Attempt.new(state._path, 7)
	check(cold._gesture_geometry() == Attempt.new("", 7)._gesture_geometry() and cold.gesture.total_used == 1 and cold.gesture.authorization.is_empty(), "A shown step spends quota without saving the layout")
	var initial_writes := state.gesture_write_count
	var bytes := FileAccess.get_file_as_bytes(state._path)
	var round_trip := state.request_gesture()
	check(round_trip.get("state") == "replay" and round_trip.get("request_id") == original.get("request_id"), "Live replay preserves original order")
	check(state.gesture_write_count == initial_writes and state.gesture.total_used == 1 and FileAccess.get_file_as_bytes(state._path) == bytes, "Live replay is read-only")
	# The square can be rotated in the pocket without taking the authorized
	# cabin turn. The exact author prefix remains unavailable.
	_prepare(state, [{"type": "rotate", "id": "D"}])
	bytes = FileAccess.get_file_as_bytes(state._path)
	var edited := state.request_gesture()
	check(edited.get("state") == "replay" and edited.get("action") == _turn() and edited.get("request_id") == original.get("request_id"),
		"Revalidate the original solver action after an unrelated edit")
	check(state.gesture_write_count == initial_writes and state.gesture.total_used == 1 and FileAccess.get_file_as_bytes(state._path) == bytes, "Changed-state replay neither saves nor charges")
	var interrupted := _fresh(7, "interrupted")
	_prepare(interrupted, [_turn(), _turn(), _turn()])
	var unshown := interrupted.request_gesture()
	_prepare(interrupted, [{"type": "rotate", "id": "D"}])
	interrupted.force_timeout = true
	bytes = FileAccess.get_file_as_bytes(interrupted._path)
	check(interrupted.request_gesture().get("reason") == "off_route"
		and interrupted.gesture.authorization.id == unshown.get("request_id") and interrupted.gesture.total_used == 1
		and FileAccess.get_file_as_bytes(interrupted._path) == bytes,
		"Replay timeout after a first-frame interruption retains the original grant and saved bytes")


func _paid_recovery() -> void:
	var state := _fresh(8, "receipt")
	state.share_hints_enabled = true
	var first := state.request_gesture()
	check(state.gesture_mark_presented(first.get("request_id", "")), "Present free action")
	_prepare(state, [first.get("action", {}), _turn(), _turn(), _turn()])
	check(state.verified_hint().is_empty(), "Paid test uses a non-author board")
	var bytes := FileAccess.get_file_as_bytes(state._path)
	state.force_timeout = true
	var refusal := state.confirm_gesture("share")
	check(refusal.get("reason") == "off_route" and not refusal.has("request_id") and state.gesture.pending.is_empty(),
		"Budget exhaustion gives only the free retreat")
	check(state.gesture.total_used == 1 and FileAccess.get_file_as_bytes(state._path) == bytes, "Budget exhaustion never modifies an existing grant")
	state.force_timeout = false
	var order := state.confirm_gesture("share")
	var receipt_id: String = order.get("request_id", "")
	check(order.get("state") == "waiting" and not receipt_id.is_empty(), "Verified route creates one order")
	check(state.resolve_gesture_request(receipt_id, "share_return").get("phase") == "earned", "Earn one share entitlement")
	_prepare(state, [{"type": "rotate", "id": "D"}])
	state = Attempt.new(state._path, 8)
	check(state.request_gesture().state == "replay" and state.gesture.pending.id == receipt_id, "The known opening cannot use the paid order")
	_prepare(state, [first.action])
	var grant := state.claim_gesture()
	check(grant.get("state") == "authorized" and grant.get("request_id") == receipt_id and state.gesture.total_used == 2,
		"Cold claim on the fresh opening keeps the same earned ID")
	check(state.gesture_mark_presented(receipt_id), "Record first rendered frame")
	bytes = FileAccess.get_file_as_bytes(state._path)
	var writes := state.gesture_write_count
	check(state.request_gesture().get("request_id") == receipt_id and state.resolve_gesture_request(receipt_id, "share_return").get("reason") == "old_request",
		"Replay uses the original receipt and rejects duplicate receipt")
	check(state.gesture_write_count == writes and state.gesture.total_used == 2 and FileAccess.get_file_as_bytes(state._path) == bytes, "Repeat viewing writes and charges zero")


func _forced_repair() -> void:
	for turns in [2, 3]:
		var state := Attempt.new("", 29)
		_prepare(state, [state.level.hintActions[0]])
		for i in turns:
			_prepare(state, [_turn(1)])
		_prepare(state, [{"type": "return", "id": "J"}])
		var geometry := state._gesture_geometry()
		check(state.poses[3].x < 0 and state.poses[3].z != int(state.level.pieces[3].initialRotation),
			"P29 heavy retains borrowed orientation in the pocket")
		var result: Dictionary = state._gesture_solver().solve({}, 0)
		check(result.stage == 2 and result.budget_hit and not result.path.is_empty(),
			"P29 validates the Stage 2 repair after %d early heavy turns" % turns)
		_check_path(state, result.path, "P29 heavy repair")
		check(state._gesture_geometry() == geometry, "Repair leaves live state and heavy direction intact")
		var expired: Dictionary = state._gesture_solver().solve({}, 0, 0, 0)
		check(expired.path.is_empty() and expired.budget_hit, "Both expired budgets yield no claimed solution")


func _check_path(state: Attempt, path: Array, label: String) -> void:
	var probe := state._gesture_clone() as Attempt
	probe._gesture_set_geometry(state._gesture_geometry())
	for action: Dictionary in path:
		check(action.get("type") in KINDS and probe._apply_hint_action(action), label + " has a legal atomic step")
	check(probe.is_full(), label + " ends at real is_full()")


# Independent, deliberately unoptimized candidate generator for the oracle
# and reproducible chaos. It enumerates screen-reachable coordinates directly,
# then asks the live rule methods rather than copying the solver's mask logic.
func _candidate_actions(state: Attempt, only_fill := false) -> Array[Dictionary]:
	var actions: Array[Dictionary] = []
	for i in state.poses.size():
		var piece: Dictionary = state.level.pieces[i]
		var pose := state.poses[i]
		if piece.get("locked", false) or (only_fill and pose.x >= 0):
			continue
		for y in int(state.level.height):
			for x in int(state.level.width):
				var target := Vector3i(x, y, pose.z)
				if target != pose and state.can_move(i, target):
					actions.append(_place(piece.id, x, y))
		if only_fill:
			continue
		if pose.x >= 0:
			actions.append({"type": "return", "id": piece.id})
		if state.can_move(i, Vector3i(pose.x, pose.y, (pose.z + 1) % 4)):
			actions.append({"type": "rotate", "id": piece.id})
	if not only_fill:
		for side in state.cabins.size():
			if state.cabin_turn_status(side).allowed:
				actions.append(_turn(side))
			if state.level.get("clutch", false):
				actions.append({"type": "holdCabin", "index": side})
	return actions


func _short_distance(state: Attempt, limit: int) -> int:
	var missing: int = state.poses.size() - state.placed_count()
	if missing == 0 or missing > limit:
		return missing if missing == 0 else -1
	if missing == 1 and not _candidate_actions(state, true).is_empty():
		return 1
	if limit == 1:
		return -1
	var probe := state._gesture_clone() as Attempt
	var geometry := state._gesture_geometry()
	for action in _candidate_actions(state, missing == 2):
		probe._gesture_set_geometry(geometry)
		if probe._apply_hint_action(action) and _short_distance(probe, 1) == 1:
			return 2
	return -1


func _scramble(id: int, seed_value: int, formal_ui := false) -> Attempt:
	var rng := RandomNumberGenerator.new()
	rng.seed = 125_603 + 10_009 * id + seed_value
	var state := Attempt.new("", id)
	var author: Array = state.level.hintActions
	if seed_value % 3 == 0:
		for i in rng.randi_range(0, author.size() - 1):
			state._apply_hint_action(author[i])
	var probe := state._gesture_clone() as Attempt
	var previous: Dictionary = {}
	for _i in 1 + seed_value % 15:
		var geometry := state._gesture_geometry()
		var actions := _candidate_actions(state)
		if formal_ui and id == 1:
			# Signed P01 hides only the UI control. Keep the model-level rotation
			# oracle above, but scramble this render audit through real drag paths.
			actions = actions.filter(func(action): return action.get("type") != "rotate")
		while not actions.is_empty():
			var action: Dictionary = actions.pop_at(rng.randi_range(0, actions.size() - 1))
			probe._gesture_set_geometry(geometry)
			if probe._apply_hint_action(action) and not probe.is_full() and probe._gesture_geometry() != previous:
				state._apply_hint_action(action)
				previous = geometry
				break
	return state


func _visible_paths() -> void:
	var view := SubViewport.new()
	root.add_child(view)
	var board := Board.instantiate()
	view.add_child(board)
	board.set_sound_enabled(false)
	for dims in [Vector2i(320, 568), Vector2i(390, 844)]:
		view.size = dims
		for id in FOCUS_LEVELS:
			var solutions := 0
			for seed_value in [2, 5, 8, 11, 14, 17]:
				var state := _scramble(id, seed_value, true)
				if not state.verified_hint().is_empty():
					continue
				var result: Dictionary = state._gesture_solver().solve()
				if result.path.is_empty():
					continue
				solutions += 1
				for action: Dictionary in result.path:
					board.begin(state)
					board.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
					board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
					board.fit(Rect2(Vector2.ZERO, Vector2(dims) - Vector2(0, 34)), 1.0)
					board.set_active(true)
					check(board._gesture_can_present(action), "P%02d random seed %d can draw %s at %s" % [id, seed_value, action, dims])
					check(state._apply_hint_action(action), "Execute every candidate path step")
				check(state.is_full(), "The actual rule state reaches a full cabin")
			check(solutions >= 3, "P%02d has multiple verified, renderable off-prefix solutions at %s" % [id, dims])
	view.queue_free()
	await process_frame


func _benchmark() -> void:
	var total: Array[int] = []
	var offsets: Array[int] = []
	for id in range(1, 31):
		var id_times: Array[int] = []
		var stages := [0, 0, 0, 0]
		var budget_hits := 0
		var max_nodes := 0
		for seed_value in range(-4, RANDOM_CASES):
			var state := Attempt.new("", id) if seed_value < 0 else _scramble(id, seed_value)
			if seed_value < 0:
				for i in mini(-seed_value - 1, state.level.hintActions.size() - 1):
					state._apply_hint_action(state.level.hintActions[i])
			var before := state._gesture_geometry()
			var history := state.history.duplicate(true)
			var start := Time.get_ticks_usec()
			var result: Dictionary = state._gesture_solver().solve()
			var elapsed := Time.get_ticks_usec() - start
			id_times.append(elapsed)
			total.append(elapsed)
			stages[result.stage if result.stage >= 0 else 3] += 1
			budget_hits += int(result.budget_hit)
			max_nodes = maxi(max_nodes, result.nodes)
			check(elapsed <= 60_000, "P%02d click solver wall-time %dµs" % [id, elapsed])
			check(before == state._gesture_geometry() and state.history == history, "Benchmark input and undo are unchanged")
			if result.stage == 0:
				offsets.append(elapsed)
			else:
				var distance := _short_distance(state, 1 if state.level.hintActions.size() == 2 else 2)
				if distance > 0:
					check(result.stage == 1 and result.path.size() == distance, "P%02d seed %d matches independent shallow oracle at %d" % [id, seed_value, distance])
			if not result.path.is_empty():
				_check_path(state, result.path, "P%02d seed %d" % [id, seed_value])
		id_times.sort()
		var sum := 0
		for sample in id_times:
			sum += sample
		print("BENCH P%02d n=%d avg=%d max=%d s0=%d s1=%d s2=%d off=%d budget=%d nodes=%d" %
			[id, id_times.size(), sum / id_times.size(), id_times.back(), stages[0], stages[1], stages[2], stages[3], budget_hits, max_nodes])
	total.sort()
	offsets.sort()
	var p99: int = total[ceili(total.size() * 0.99) - 1]
	print("TOTAL n=%d p99=%d max=%d stage0_max=%d" % [total.size(), p99, total.back(), offsets.back()])
	check(p99 < 50_000 and offsets.back() < 1000, "Performance meets P99 and author fast-path thresholds")
