extends SceneTree

const Attempt := preload("res://scenes/star-letter-weaving/signal_attempt.gd")
const EXPECTED := [3, 7, 6, 2, 5, 11, 5, 8, 7, 2, 6, 9, 4, 2, 6, 5, 8, 11, 5, 5, 3, 5, 12, 3, 8, 4, 8, 3, 9, 10]
var failures: Array[String] = []
var fixture_dir := "/tmp/signal-hint-solver-%d" % OS.get_process_id()


func _initialize() -> void:
	call_deferred("_run")


func check(value: bool, message: String) -> void:
	if not value:
		failures.append(message)
		print("FAIL: ", message)


func _run() -> void:
	DirAccess.make_dir_recursive_absolute(fixture_dir)
	var probe = Attempt.open("", 1)
	for method in ["merged_actions", "gesture_preflight", "_gesture_solver"]:
		check(probe.has_method(method), "Attempt exposes " + method)
	if not failures.is_empty():
		_finish()
		return
	_merged_counts()
	_merged_rotations()
	_finish_gate_uses_merged_remaining()
	_non_prefix_search()
	_rotated_tray_author_route()
	_budget_timeout_not_off_route()
	_s11_dead_end()
	_finish()


func _finish() -> void:
	if failures.is_empty():
		print("PASS: signal merged actions, read-only preflight, bounded residual solver and S11 retreat")
	for file in DirAccess.get_files_at(fixture_dir):
		DirAccess.remove_absolute(fixture_dir.path_join(file))
	DirAccess.remove_absolute(fixture_dir)
	quit(0 if failures.is_empty() else 1)


func _merged_counts() -> void:
	var total := 0
	for id in range(1, 31):
		var a = Attempt.open("", id)
		var merged: Array = a.merged_actions(a.level.hintActions)
		total += merged.size()
		check(merged.size() == EXPECTED[id - 1], "S%02d merged T=%d, got %d" % [id, EXPECTED[id - 1], merged.size()])
	check(total == 182, "All thirty levels total T=182")


func _merged_rotations() -> void:
	for id in [8, 18, 29, 30]:
		var a = Attempt.open("", id)
		if id == 18:
			for index in 2:
				check(a.act(a._native_action(a.level.hintActions[index])), "S18 opening placement")
		var ready: Dictionary = a.gesture_preflight()
		var expected_turns := 2 if id == 8 else 3
		check(ready.get("ok", false) and ready.action.get("type") == "rotate", "S%02d starts with a rotation after its anchor setup" % id)
		check(ready.action.get("turns") == expected_turns, "S%02d merges its consecutive clockwise turns" % id)
		check(ready.action.get("target_turn") == expected_turns, "S%02d targets the real merged orientation" % id)
		check(ready.get("remaining") == EXPECTED[id - 1] - (2 if id == 18 else 0), "S%02d reports merged remaining steps" % id)
	var s12 = Attempt.open("", 12)
	for index in 2:
		check(s12.act(s12._native_action(s12.level.hintActions[index])), "S12 reaches the E rotation")
	var ready: Dictionary = s12.gesture_preflight()
	check(ready.get("ok", false) and ready.action.get("turns") == 3 and ready.action.get("target_turn") == 3, "S12 merges E's three rotations")


func _finish_gate_uses_merged_remaining() -> void:
	var a = Attempt.open("", 30)
	for index in 17:
		check(a.act(a._native_action(a.level.hintActions[index])), "S30 authored prefix %d" % index)
	var ready: Dictionary = a.gesture_preflight()
	check(ready.get("ok", false) and ready.action.type == "rotate", "S30 shows the penultimate merged rotation")
	check(ready.get("remaining") == 2, "S30 three rotations plus placement count as R=2, never R=4")
	check(a._apply_gesture_action(ready.action), "Player executes the penultimate rotation")
	ready = a.gesture_preflight()
	check(ready.get("reason") == "finish" and ready.remaining == 1, "S30 protects only the last placement")
	check(ready.suspects.is_empty() and ready.conflicts.is_empty(), "A verified ending does not accuse its outer cards")


func _non_prefix_search() -> void:
	var level: Dictionary = Attempt.levels()[1]
	var path := fixture_dir.path_join("reordered.cfg")
	var a = Attempt.new(path, level)
	# G may legally precede F even though the author witness places F first.
	check(a.act({"type": "place", "id": "G", "x": 5, "y": 6}), "Build a legal non-author order")
	check(a.verified_hint().is_empty(), "Fixture is outside the author prefix")
	var geometry: Dictionary = a.state.duplicate(true)
	var history: Array = a.history.duplicate(true)
	check(not FileAccess.file_exists(path), "Off-route edits do not create a save")
	var started := Time.get_ticks_usec()
	var solved: Dictionary = a._gesture_solver().solve()
	var elapsed := Time.get_ticks_usec() - started
	check(elapsed <= 35_000, "Residual solve stays within 35ms, got %dµs" % elapsed)
	check(not solved.path.is_empty(), "Residual solver finds a legal non-prefix continuation")
	check(a.state == geometry and a.history == history, "Solver leaves live geometry and undo untouched")
	check(not FileAccess.file_exists(path), "Solver writes no save bytes")
	if not solved.path.is_empty():
		var proof = Attempt.new("", level)
		proof.state = geometry.duplicate(true)
		for action in solved.path:
			check(proof.act(action), "Solver path applies a real merged action")
		check(proof.inspect().ok, "Solver path reaches a legal connected seven-card ending")
	var expired: Dictionary = a._gesture_solver().solve({}, 0, 0)
	check(expired.path.is_empty() and expired.get("budget_hit", false), "Expired budget cannot claim a solution")
	var ready: Dictionary = a.gesture_preflight()
	check(ready.get("ok", false) and ready.get("remaining", 0) > 0, "Public preflight exposes the verified residual route")


func _s11_dead_end() -> void:
	var fixtures: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://tests/fixtures/stage1-signal.json"))
	var checked := false
	for example in fixtures.levels[10].counterexamples:
		var a = Attempt.open("", 11)
		for step in example.actions:
			if step.type != "read":
				a.act(a._native_action(step))
		var report: Dictionary = a.inspect()
		if report.count != 6 or not report.connected or not report.bad.is_empty():
			continue
		checked = true
		var solved: Dictionary = a._gesture_solver().solve()
		check(solved.path.is_empty(), "S11 six-card dead end has no fabricated continuation")
		var ready: Dictionary = a.gesture_preflight()
		check(not ready.get("ok", true) and ready.get("reason") == "off_route", "S11 returns the free retreat")
		check(not ready.get("suspects", []).is_empty(), "S11 identifies outer cards for recovery")
	check(checked, "S11 connected-six fixture was exercised")


class ZeroBudgetAttempt extends "res://scenes/star-letter-weaving/signal_attempt.gd":
	class ZeroBudgetSolver extends "res://scenes/star-letter-weaving/signal_hint_solver.gd":
		func solve(preferred: Dictionary = {}, _search_usec := SEARCH_USEC, _search_nodes := SEARCH_NODES) -> Dictionary:
			return super.solve(preferred, 0, 0)

	func _gesture_solver() -> RefCounted:
		return ZeroBudgetSolver.new(self)


func _rotated_tray_author_route() -> void:
	# S02 screenshot state: initial A/C/D poses unchanged, tray cards B/E/F rotated to r=2 and G back to r=0.
	var s02 = Attempt.open("", 2)
	for pair in [["B", 2], ["E", 2], ["F", 2], ["G", 3]]:
		for _i in pair[1]:
			check(s02.act({"type": "rotate", "id": pair[0]}), "S02 tray setup rotates " + pair[0])
	var solved: Dictionary = s02._gesture_solver().solve({}, 0, 0)
	check(solved.stage == 0 and solved.nodes == 0 and not solved.get("budget_hit", false),
		"S02 tray rotations stay on the O(1) authored route without DFS")
	check(not solved.path.is_empty() and solved.path[0].type == "rotate" and solved.path[0].id == "F"
		and int(solved.path[0].turns) == 3 and int(solved.path[0].target_turn) == 1,
		"S02 recomputes F rotation delta from current tray orientation")
	var ready: Dictionary = s02.gesture_preflight()
	check(ready.get("ok", false) and ready.stage == 0 and ready.action.id == "F" and int(ready.action.turns) == 3,
		"S02 preflight returns adapted F rotation instead of off_route")
	# S02 with F already turned to r=1 while G was rotated to r=0.
	var s02_ready_f = Attempt.open("", 2)
	s02_ready_f.act({"type": "rotate", "id": "F"})
	for _i in 3:
		s02_ready_f.act({"type": "rotate", "id": "G"})
	var solved_f: Dictionary = s02_ready_f._gesture_solver().solve({}, 0, 0)
	check(solved_f.stage == 0 and not solved_f.path.is_empty()
		and solved_f.path[0].type == "place" and solved_f.path[0].id == "F"
		and int(solved_f.path[0].x) == 2 and int(solved_f.path[0].y) == 6,
		"S02 skips F rotation when F is already aligned even if G was rotated")
	# Empty-board opening (S23) with pre-rotated tray cards.
	var s23 = Attempt.open("", 23)
	s23.act({"type": "rotate", "id": "D"})
	s23.act({"type": "rotate", "id": "B"})
	s23.act({"type": "rotate", "id": "B"})
	var solved_23: Dictionary = s23._gesture_solver().solve({}, 0, 0)
	check(solved_23.stage == 0 and not solved_23.path.is_empty() and solved_23.path[0].type == "opening_pair",
		"S23 empty opening adapts pre-rotated tray cards at stage 0")
	if not solved_23.path.is_empty():
		var placements: Array = solved_23.path[0].placements
		check(int(placements[0].turns) == 0 and int(placements[1].turns) == 3,
			"S23 opening pair recomputes both card turn deltas")
	# S28 with in-place board rotation after a pre-rotated tray card.
	var s28 = Attempt.open("", 28)
	s28.act({"type": "rotate", "id": "I"})
	s28.act({"type": "rotate", "id": "A"})
	var solved_28: Dictionary = s28._gesture_solver().solve({}, 0, 0)
	check(solved_28.stage == 0 and not solved_28.path.is_empty() and solved_28.path[0].type == "rotate"
		and solved_28.path[0].id == "I" and int(solved_28.path[0].turns) == 3,
		"S28 adapts tray pre-rotation while preserving its in-place rotation")


func _budget_timeout_not_off_route() -> void:
	var a := ZeroBudgetAttempt.new(fixture_dir.path_join("budget.cfg"), Attempt.levels()[1])
	check(a.act({"type": "place", "id": "G", "x": 5, "y": 6}), "Non-prefix S02 placement triggers residual search")
	var ready: Dictionary = a.gesture_preflight()
	check(not ready.get("ok", true) and ready.get("reason") == "budget" and ready.get("budget_hit", false),
		"Expired solver budget reports budget instead of false off_route")
	check(ready.get("suspects", []).is_empty() and ready.get("conflicts", []).is_empty(),
		"Expired solver budget never highlights innocent cards as suspects")
	var before: Dictionary = a.state.duplicate(true)
	var ledger: Dictionary = a.gesture.duplicate(true)
	var request := a.request_gesture()
	check(request.get("reason") == "budget" and request.suspects.is_empty() and request.conflicts.is_empty()
		and a.gesture == ledger and not a.assisted and a.state == before and not FileAccess.file_exists(a._path),
		"Timing out on a playable S02 never spends a hint, writes a save or changes the board")
