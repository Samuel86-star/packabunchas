extends SceneTree

const Attempt := preload("res://scenes/bridge-workshop/bridge_attempt.gd")
var failures: Array[String] = []
var fixture := "/tmp/bridge-attempt-%d" % OS.get_process_id()


func _initialize() -> void:
	call_deferred("_run")


func check(value: bool, message: String) -> void:
	if not value:
		failures.append(message)


func _run() -> void:
	DirAccess.make_dir_recursive_absolute(fixture)
	_authored()
	_geometry()
	_history()
	_held_rotation()
	_progress()
	_corruption()
	for failure in failures:
		print("FAIL: ", failure)
	if failures.is_empty():
		print("PASS: bridge four witnesses/counterexamples, 3D rotation/collision/routes, undo/restart, isolated progress, receipts, cold recovery and corrupt/stale/failed saves")
	quit(0 if failures.is_empty() else 1)


func apply(a, actions: Array) -> void:
	for action in actions:
		match action.type:
			"place": check(a.place(action.id, Vector3i(action.x, action.y, action.z)), "Authored placement: %s %s" % [a.level.id, action])
			"rotate": check(a.rotate(action.id, action.axis), "Authored rotation: %s" % a.level.id)
			"return": check(a.return_piece(action.id), "Authored return: %s" % a.level.id)
			"trial": a.trial()


func _authored() -> void:
	check(Attempt.levels().size() == 4, "Only authored four levels are offered")
	for number in range(1, 5):
		var a = Attempt.open("", number)
		apply(a, a.level.witness)
		check(a.completed and a.cleared and a.diagnose().ok, "Authored witness succeeds %d" % number)
		var bad = Attempt.open("", number)
		apply(bad, bad.level.counterexample.actions)
		var report: Dictionary = bad.diagnose()
		check(not report.ok and not bad.cleared and not bad.completed, "Counterexample cannot clear %d" % number)
		if number == 1:
			check(not report.lower.ok, "B01 occupied lower entrance blocks route")
		if number == 3:
			check(report.geometry and report.count == 2 and report.upper.ok and not report.lower.ok, "B03 upper bridge cannot substitute lower passage")
			apply(bad, bad.level.counterexample.recovery)
			check(bad.completed, "B03 returning and turning obstruction recovers")
		if number == 4:
			check(report.upper.ok and report.lower.ok and report.count == 2, "B04 both routes still require every rigid piece")
			var fits := 0
			for rotation in bad.orientations.B.size():
				for x in 3:
					for y in 3:
						for z in 2:
							if bad.candidate("B", Vector3i(x, y, z), rotation).ok:
								fits += 1
			check(fits == 0, "B04 remaining piece has no legal pose in any orientation")


func _geometry() -> void:
	var a = Attempt.open("", 1)
	check(a.orientations.A.size() == 12 and a.orientations.B.size() == 3, "Rigid rotations deduplicate symmetry")
	var before: Dictionary = a._board()
	check(a.candidate("B", Vector3i(0, 1, 0)).reason == "overlap", "Overlap has explicit cause")
	check(a.candidate("B", Vector3i(0, 1, 0)).with == "A" and a.candidate("B", Vector3i(0, 1, 0)).conflicts == [Vector3i(0, 1, 0), Vector3i(0, 1, 1)], "Overlap names owner and exact conflict voxels")
	check(a.candidate("B", Vector3i(2, 1, 1)).reason == "layer", "Tall piece cannot start upstairs")
	check(a.candidate("B", Vector3i(3, 1, 0)).reason == "bounds", "Horizontal outside differs from vertical layer")
	check(not a.place("B", Vector3i(0, 1, 0)) and not a.place("missing", Vector3i.ZERO), "Illegal placements are rejected")
	check(a._board() == before and a.history.is_empty(), "Rejected drops preserve committed board and history")
	check(a.candidate("A", a.poses.A).ok, "Moving piece excludes its own existing occupancy")
	check(not a.place("A", a.poses.A), "Unchanged placement adds no history")
	check(not a.rotate("B", "W") and not a.rotate("B", "Z", 0), "Invalid rotation requests rejected")
	check(a.rotate("B", "X") and a.rotate("B", "X", -1) and a._board() == before, "Inverse quarter turns restore canonical orientation")
	check(a.rotate("B", "X") and a.straighten("B") and not a.straighten("B"), "Straighten is explicit and no-op at canonical orientation")
	var c = Attempt.open("", 4)
	var thick := false
	for rotation in c.orientations.C.size():
		if c.candidate("C", Vector3i.ZERO, rotation).reason == "thick":
			thick = true
	check(thick, "Three-high rigid orientation reports thick")
	# Route topology is orthogonal BFS, not a hard-coded center row/column.
	var used := {}
	for point in [Vector3i(0, 1, 1), Vector3i(0, 0, 1), Vector3i(1, 0, 1), Vector3i(2, 0, 1), Vector3i(2, 1, 1)]:
		used[point] = true
	var route: Dictionary = a._route(used, a.level.routes[1])
	check(route.ok and route.route.size() == 5 and Vector2i(1, 1) not in route.route, "Valid upper detour is accepted")
	used.erase(Vector3i(1, 0, 1))
	check(not a._route(used, a.level.routes[1]).ok, "Diagonal contact cannot bridge a missing voxel")


func _history() -> void:
	var a = Attempt.open("", 3)
	a.place("A", Vector3i(0, 1, 0))
	var first: Dictionary = a._board()
	a.rotate("B", "Z")
	check(a.undo() and a._board() == first, "Undo restores tray orientation")
	a.rotate("B", "Z")
	a.place("B", Vector3i(2, 0, 0))
	var complete_geometry: Dictionary = a._board()
	check(a.diagnose().ok and not a.completed and not a.cleared, "Assembly awaits explicit trial")
	check(a.restart() and a.poses.is_empty() and a.undo() and a._board() == complete_geometry, "Restart is one undoable action")
	a.mark_assisted()
	a.return_piece("B")
	check(a.undo() and a.assisted and a._board() == complete_geometry, "Undo restores returned piece without erasing assistance")
	a.trial()
	check(a.completed and not a.undo() and not a.return_piece("A") and not a.rotate("B"), "Successful trial locks construction")
	var receipt: Dictionary = a.completion_receipt()
	check(a.trial().completionId == receipt.completionId, "Repeated trial does not create another completion")
	check(a.restart() and a.undo() and a.completion_receipt() == receipt, "Undo restart restores pending completion identity")
	var failed = Attempt.open("", 1)
	failed.place("B", Vector3i(1, 0, 0))
	var layout: Dictionary = failed._board()
	failed.trial()
	check(failed.undo() and failed._board() == layout, "Failed trial is undoable without moving construction")


func _held_rotation() -> void:
	var path := fixture + "/held"
	var a = Attempt.open(path, 2)
	a.place("A", Vector3i.ZERO)
	a.place("B", Vector3i(1, 1, 0))
	var before: Dictionary = a._board()
	var history: Array = a.history.duplicate(true)
	var preview: int = a.rotated_turn("B", "Z")
	check(preview != 0 and a._board() == before and a.history == history, "Held rotation preview never commits turn or history")
	check(a.rotated_turn("B", "Z", -1, preview) == 0, "Held inverse preview uses supplied orientation")
	check(a.rotated_turn("missing", "X") == -1 and a.rotated_turn("B", "W") == -1 and a.rotated_turn("B", "Z", 0) == -1 and a.rotated_turn("B", "X", 1, 999) == -1, "Invalid preview returns no orientation")
	check(not a.place("B", Vector3i(0, 1, 0), preview) and a._board() == before and a.history == history, "Rejected held drop preserves original piece position, orientation and history")
	check(not a.place("B", Vector3i(1, 1, 0), 999) and a._board() == before, "Invalid held orientation cannot commit")
	check(a.place("B", Vector3i(1, 1, 0), preview) and a.turns.B == preview and a.history.size() == history.size() + 1, "Held rotation and placement commit as one transaction")
	var cold = Attempt.open(path, 2)
	check(cold._board() == a._board() and cold.undo() and cold._board() == before and cold.history == history, "Cold undo restores position and turn together")
	cold.return_piece("B")
	var tray: Dictionary = cold._board()
	check(cold.place("B", Vector3i(1, 1, 0), preview) and cold.undo() and cold._board() == tray, "Tray rotation and drop undo returns original tray orientation")


func _progress() -> void:
	var path := fixture + "/progress"
	var a = Attempt.open(path, 2)
	a.place("A", Vector3i.ZERO)
	a.rotate("B", "Z")
	var loaded = Attempt.open(path, 2)
	check(loaded.started and loaded._board() == a._board() and loaded.history == a.history, "Cold resume restores orientation, placement and full undo history")
	loaded.restart()
	loaded = Attempt.open(path, 2)
	check(loaded.undo() and loaded._board() == a._board(), "Restart undo survives cold resume")
	loaded.place("B", Vector3i(1, 1, 0))
	loaded.trial()
	var receipt: Dictionary = loaded.completion_receipt()
	check(receipt.station == "bridge" and receipt.levelId == "bridge:02" and receipt.firstClear, "Route receipt is station-qualified")
	var cold = Attempt.open(path, 2)
	check(cold.completion_receipt() == receipt and cold.consume_receipt(receipt.completionId), "Cold completion can be consumed")
	check(not cold.consume_receipt(receipt.completionId) and not Attempt.open(path, 2).consume_receipt(receipt.completionId), "Consumption is exactly once across restart")
	cold.restart()
	apply(cold, cold.level.witness)
	var replay: Dictionary = cold.completion_receipt()
	check(not replay.firstClear and replay.completionId != receipt.completionId, "Replay creates new identity without first-clear reward")
	check(not cold.consume_receipt(receipt.completionId) and cold.consume_receipt(replay.completionId), "Old identity cannot consume replay")
	cold.restart()
	check(cold.undo() and cold.receipt_consumed and cold.completion_id == replay.completionId, "Undo restart retains consumed replay receipt")
	var other = Attempt.open(path, 1)
	other.return_piece("A")
	var progress: Dictionary = Attempt.read_progress(path)
	check(progress.cleared == PackedInt32Array([2]) and progress.resume_id == 1 and progress.available == PackedInt32Array([1, 3]), "Independent level progress and unlocks")
	check(Attempt.open(path, 2).completion_id == replay.completionId, "Neighbouring level writes cannot replace completion")
	var stale = Attempt.open(path, 1)
	other.rotate("B", "X")
	var bytes := FileAccess.get_file_as_bytes(other._path)
	stale.rotate("B", "Y")
	check(not stale.save_ok and FileAccess.get_file_as_bytes(other._path) == bytes, "Stale scene preserves newer bytes")
	DirAccess.make_dir_absolute(other._path + ".tmp")
	var confirmed: Dictionary = other.confirmed.duplicate(true)
	other.rotate("B", "Z")
	check(not other.save_ok and other.confirmed == confirmed and FileAccess.get_file_as_bytes(other._path) == bytes, "Failed write preserves confirmed progress")
	DirAccess.remove_absolute(other._path + ".tmp")
	check(other.save(), "Explicit save retry persists latest memory board")
	# A failed receipt consumption must remain retryable, including cold restore.
	DirAccess.make_dir_absolute(cold._path + ".tmp")
	cold.restart()
	apply(cold, cold.level.witness)
	check(not cold.consume_receipt(cold.completion_id) and not cold.receipt_consumed, "Failed consume does not lose receipt")
	DirAccess.remove_absolute(cold._path + ".tmp")
	check(cold.save() and cold.consume_receipt(cold.completion_id), "Failed consumption can be retried once")


func _corruption() -> void:
	var path := fixture + "/corrupt"
	var a = Attempt.open(path, 1)
	apply(a, a.level.witness)
	a.consume_receipt(a.completion_id)
	var file := FileAccess.open(a._path, FileAccess.WRITE)
	file.store_string("broken original record")
	file.close()
	var original := FileAccess.get_file_as_bytes(a._path)
	var recovered = Attempt.open(path, 1)
	check(recovered.recovered and recovered.completed and recovered.receipt_consumed and recovered.completion_id == a.completion_id, "Confirmed backup recovers completed consumed state")
	recovered.restart()
	check(recovered.save_ok and FileAccess.get_file_as_bytes(a._path) == original and FileAccess.file_exists(a._path + ".recovery"), "Recovery branch protects damaged original")
	var cold = Attempt.open(path, 1)
	check(cold.recovered and cold.cleared and not cold.completed and cold.receipt_consumed, "Cold load follows independent recovery branch")
	for kind in ["revision", "rules", "turn", "overlap", "history", "action-type", "action-id", "receipt", "victory", "report"]:
		var bad: Dictionary = a._record()
		match kind:
			"revision": bad.level_revision = 99
			"rules": bad.rules_version = "other"
			"turn": bad.board.turns.B = 999
			"overlap": bad.board.poses.B = bad.board.poses.A
			"history": bad.history[0].action.pose = Vector3i(-2, 0, 0)
			"action-type": bad.history[0].action.type = 7
			"action-id": bad.history[0].action.id = []
			"receipt": bad.completion.id = "bridge:02:" + "a".repeat(32)
			"victory": bad.victory.report = null
			"report": bad.board.report.lower.ok = false
		check(not Attempt.open("", 1)._restore(bad), "Reject invalid saved " + kind)
	var bare := fixture + "/bare"
	var raw_path := bare + ".b01.cfg"
	var damaged := FileAccess.open(raw_path, FileAccess.WRITE)
	damaged.store_string("no backup")
	damaged.close()
	var raw := FileAccess.get_file_as_bytes(raw_path)
	var fresh = Attempt.open(bare, 1)
	fresh.return_piece("A")
	check(fresh.recovered and fresh.save_ok and FileAccess.get_file_as_bytes(raw_path) == raw, "Corrupt save without backup permits independent new attempt")
