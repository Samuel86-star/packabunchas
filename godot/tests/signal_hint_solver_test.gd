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
	check(not ready.get("ok", true) and ready.get("reason") == "finish", "S30 final rotation+place is protected")
	check(ready.get("remaining") == 2, "S30 three rotations plus placement count as R=2, never R=4")


func _non_prefix_search() -> void:
	var level: Dictionary = Attempt.levels()[1]
	var path := fixture_dir.path_join("reordered.cfg")
	var a = Attempt.new(path, level)
	# G may legally precede F even though the author witness places F first.
	check(a.act({"type": "place", "id": "G", "x": 5, "y": 6}), "Build a legal non-author order")
	check(a.verified_hint().is_empty(), "Fixture is outside the author prefix")
	var geometry: Dictionary = a.state.duplicate(true)
	var history: Array = a.history.duplicate(true)
	var bytes := FileAccess.get_file_as_bytes(path)
	var started := Time.get_ticks_usec()
	var solved: Dictionary = a._gesture_solver().solve()
	var elapsed := Time.get_ticks_usec() - started
	check(elapsed <= 35_000, "Residual solve stays within 35ms, got %dµs" % elapsed)
	check(not solved.path.is_empty(), "Residual solver finds a legal non-prefix continuation")
	check(a.state == geometry and a.history == history, "Solver leaves live geometry and undo untouched")
	check(FileAccess.get_file_as_bytes(path) == bytes, "Solver writes no save bytes")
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
