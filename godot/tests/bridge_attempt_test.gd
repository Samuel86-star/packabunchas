extends SceneTree

const Fixtures := preload("res://tests/ch1_fixtures.gd")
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
	_live_hints()
	_first_clear_failure()
	_geometry()
	_history()
	_held_rotation()
	_progress()
	_corruption()
	_exhausted()
	for failure in failures:
		print("FAIL: ", failure)
	if failures.is_empty():
		print("PASS: bridge 30/30 witnesses/counterexamples/recoveries and production B22, 3D rotation/collision/routes, undo/restart, isolated progress, receipts, cold recovery and corrupt/stale/failed saves")
	quit(0 if failures.is_empty() else 1)


func apply(a, actions: Array) -> void:
	for action in actions:
		match action.type:
			"place": check(a.place(action.id, Vector3i(action.x, action.y, action.z)), "Authored placement: %s %s" % [a.level.id, action])
			"rotate": check(a.rotate(action.id, action.axis), "Authored rotation: %s" % a.level.id)
			"return": check(a.return_piece(action.id), "Authored return: %s" % a.level.id)
			"trial": a.trial()


func _authored() -> void:
	check(Attempt.levels().size() == 30, "Thirty released levels are offered")
	for number in range(1, 31):
		var a = Attempt.open("", number)
		var audit := Fixtures.audit("bridge", number)
		apply(a, audit.witness)
		check(a.completed and a.persisted_clear and a.diagnose().ok, "Authored witness succeeds %d" % number)
		var bad = Attempt.open("", number)
		apply(bad, audit.counterexample.actions)
		check(not bad.diagnose().ok and not bad.cleared and not bad.completed, "Counterexample cannot clear %d" % number)
		# Resume the actual failed local board before applying its authored repair.
		var resumed = Attempt.open("", number)
		check(resumed._restore(bad._record()), "Failed board restores %d" % number)
		apply(resumed, audit.counterexample.recovery)
		check(resumed.completed, "Counterexample recovery succeeds %d" % number)
		if audit.counterexample.has("rejectedAction"):
			var rejected = Attempt.open("", number)
			var action: Dictionary = audit.counterexample.rejectedAction
			var before: Dictionary = rejected._board()
			check(not rejected.place(action.id, Vector3i(action.x,action.y,action.z))
				and rejected._board() == before and rejected.history.is_empty(),
				"Authored illegal placement is atomic %d" % number)
		for id: String in a.level.initial.turns:
			if int(a.level.initial.turns[id]) == 0:
				continue
			var turned = Attempt.open("", number)
			if turned.poses.has(id):
				turned.return_piece(id)
			var changed := false
			for axis in ["X", "Y", "Z"]:
				if turned.rotate(id,axis):
					changed = true
					break
			check(changed and turned.straighten(id)
				and turned.turns[id] == turned.level.initial.turns[id],
				"Straighten preserves authored initial turn %d/%s" % [number,id])

	var tall = Attempt.open("",22)
	for x in 3:
		for y in 3:
			for z in 2:
				var before: Dictionary = tall._board()
				check(tall.candidate("B", Vector3i(x,y,z)).reason == "thick" and not tall.place("B",Vector3i(x,y,z)) and tall._board() == before and tall.history.is_empty(), "B22 rejects all 18 upright anchors atomically")
	apply(tall, Fixtures.audit("bridge",22).witness)
	check(tall.completed, "B22 flipped rod succeeds")
	var turned = Attempt.open("", 5)
	var initial: Dictionary = turned.turns.duplicate()
	check(turned.rotate("B", "X") and turned.straighten("B") and turned.turns == initial, "Straighten returns nonzero authored initial turn")

	var changed_copy: Dictionary = Attempt.levels()[0].duplicate(true)
	changed_copy.title = "仅改标题"
	changed_copy.hints.stepText = "仅改提示"
	check(Attempt.open_fixture(changed_copy)._signature == Attempt.open("", 1)._signature, "Copy excluded from signature")
	changed_copy.initial.turns.B = 1
	check(Attempt.open_fixture(changed_copy)._signature != Attempt.open("", 1)._signature, "Initial orientation included in signature")


func _first_clear_failure() -> void:
	var path := fixture + "/blocked/first"
	var a = Attempt.open(path, 1)
	apply(a, Fixtures.audit("bridge", 1).witness)
	var identity: String = a.completion_id
	check(a.completed and not a.persisted_clear and a.completion_receipt().is_empty(), "Failed first clear has no durable unlock or receipt")
	var before: Dictionary = a._record()
	check(not a.restart() and a.last_reason == "completion-pending" and a._record() == before,
		"Failed first clear rejects restart without changing the pending record")
	check(not a.trial().firstClear, "Unconfirmed success cannot select first-clear presentation")
	a.trial()
	check(a.completion_id == identity and not a.persisted_clear, "Failed retry retains completion identity")
	DirAccess.make_dir_recursive_absolute(fixture + "/blocked")
	a.trial()
	check(a.persisted_clear and a.completion_receipt().completionId == identity, "Successful retry confirms original completion")
	var cold = Attempt.open(path, 1)
	check(cold.persisted_clear and cold.completion_id == identity, "Confirmed retry survives cold open")
	DirAccess.make_dir_absolute(cold._path+".tmp")
	check(not cold.consume_receipt(identity), "First-clear consumption can fail")
	before = cold._record()
	check(not cold.restart() and cold._record() == before and cold.first_clear,
		"Failed first-clear consumption cannot be replaced by a replay")
	var pending = Attempt.open(path, 1)
	check(not pending.can_restart() and pending.completion_id == identity and pending.first_clear,
		"Cold pending first-clear retains replay guard and original identity")
	DirAccess.remove_absolute(cold._path+".tmp")
	check(cold.consume_receipt(identity) and cold.restart(), "Confirmed consumption permits replay")
	apply(cold, Fixtures.audit("bridge", 1).witness)
	check(not cold.completion_receipt().firstClear and cold.completion_id != identity,
		"Replay after consumption has its own non-first-clear receipt")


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
	apply(a, Fixtures.audit("bridge", 3).witness.slice(0,-1))
	var complete_geometry: Dictionary = a._board()
	check(a.diagnose().ok and not a.completed and not a.cleared, "Assembly awaits explicit trial")
	check(a.restart() and a.undo() and a._board() == complete_geometry, "Restart is one undoable action")
	a.mark_assisted()
	a.return_piece("B")
	check(a.undo() and a.assisted and a._board() == complete_geometry, "Undo restores piece and assistance")
	a.trial()
	check(a.completed and not a.undo() and not a.return_piece("A") and not a.rotate("B"), "Success locks construction")
	var receipt: Dictionary = a.completion_receipt()
	check(a.trial().completionId == receipt.completionId, "Repeat trial keeps identity")
	check(not a.restart() and a.completion_receipt() == receipt, "Pending result cannot be restarted")
	check(a.consume_receipt(receipt.completionId) and a.restart() and a.undo()
		and a.completion_id == receipt.completionId and a.receipt_consumed, "Consumed result can be restarted and undone")
	var failed = Attempt.open("", 1)
	failed.place("B", Vector3i(1,0,0))
	var before: Dictionary = failed._board()
	failed.trial()
	check(failed.undo() and failed._board() == before, "Failed trial undo preserves geometry")


func _held_rotation() -> void:
	var path := fixture + "/held"
	var a = Attempt.open(path,1)
	a.place("B",Vector3i(2,1,0))
	check(not FileAccess.file_exists(a._path + ".confirmed"), "Ordinary bridge placement skips the confirmed backup")
	var before: Dictionary = a._board()
	var history: Array = a.history.duplicate(true)
	var preview: int = a.rotated_turn("B","X")
	check(preview != a.turns.B and a._board() == before and a.history == history, "Held preview never commits")
	check(a.rotated_turn("B","X",-1,preview) == a.turns.B, "Inverse held preview")
	check(a.rotated_turn("missing","X") == -1 and a.rotated_turn("B","W") == -1 and a.rotated_turn("B","Z",0) == -1 and a.rotated_turn("B","X",1,999) == -1, "Invalid preview rejected")
	check(not a.place("B",Vector3i(0,1,0),preview) and a._board() == before and a.history == history, "Rejected held drop retains position/turn/history")
	check(not a.place("B",Vector3i(2,1,0),999) and a._board() == before, "Invalid held orientation rejected")
	var target := Vector3i(2,0,0)
	check(a.place("B",target,preview) and a.turns.B == preview and a.history.size() == history.size()+1, "Held rotation and drop one transaction")
	var cold = Attempt.open(path,1)
	check(cold._board() == a._board() and cold.undo() and cold._board() == before, "Cold undo restores both pose and turn")
	cold.return_piece("B")
	var tray: Dictionary = cold._board()
	check(cold.place("B",target,preview) and cold.undo() and cold._board() == tray, "Tray drop undo restores tray orientation")


func _progress() -> void:
	var path := fixture + "/progress"
	var a = Attempt.open(path,2)
	apply(a,Fixtures.audit("bridge", 2).witness.slice(0,-1))
	var loaded = Attempt.open(path,2)
	check(loaded.started and loaded._board() == a._board() and loaded.history == a.history, "Cold resume restores geometry and history")
	loaded.restart()
	loaded = Attempt.open(path,2)
	check(loaded.undo() and loaded._board() == a._board(), "Restart undo survives cold open")
	loaded.trial()
	var receipt: Dictionary = loaded.completion_receipt()
	check(receipt.station == "bridge" and receipt.levelId == "bridge:02" and receipt.firstClear, "Qualified durable receipt")
	var cold = Attempt.open(path,2)
	check(cold.completion_receipt() == receipt and cold.consume_receipt(receipt.completionId), "Cold receipt consumed")
	check(not cold.consume_receipt(receipt.completionId) and not Attempt.open(path,2).consume_receipt(receipt.completionId), "Exactly once consumption")
	cold.restart()
	apply(cold,Fixtures.audit("bridge", 2).witness)
	var replay: Dictionary = cold.completion_receipt()
	check(not replay.firstClear and replay.completionId != receipt.completionId, "Replay new identity without first clear")
	check(not cold.consume_receipt(receipt.completionId) and cold.consume_receipt(replay.completionId), "Old ID cannot consume replay")
	cold.restart()
	check(cold.undo() and cold.receipt_consumed and cold.completion_id == replay.completionId, "Undo restart retains consumed replay")
	var other = Attempt.open(path,1)
	other.return_piece("A")
	var progress: Dictionary = Attempt.read_progress(path)
	check(progress.cleared == PackedInt32Array([2]) and progress.resume_id == 1 and progress.available == PackedInt32Array([1,3]), "Independent station progress")
	var stale = Attempt.open(path,1)
	other.rotate("B","X")
	var bytes := FileAccess.get_file_as_bytes(other._path)
	stale.rotate("B","Y")
	check(not stale.save_ok and FileAccess.get_file_as_bytes(other._path) == bytes, "Stale writer preserves newer bytes")
	DirAccess.make_dir_absolute(other._path+".tmp")
	var confirmed: Dictionary = other.confirmed.duplicate(true)
	other.rotate("B","Z")
	check(not other.save_ok and other.confirmed == confirmed and FileAccess.get_file_as_bytes(other._path) == bytes, "Write failure retains confirmed state")
	DirAccess.remove_absolute(other._path+".tmp")
	check(other.save(), "Explicit save retry")
	cold.restart()
	apply(cold,Fixtures.audit("bridge", 2).witness)
	DirAccess.make_dir_absolute(cold._path+".tmp")
	check(not cold.consume_receipt(cold.completion_id) and not cold.receipt_consumed, "Failed consume stays pending")
	DirAccess.remove_absolute(cold._path+".tmp")
	check(cold.consume_receipt(cold.completion_id), "Consume retry uses same ID")


func _corruption() -> void:
	var path := fixture + "/corrupt"
	var a = Attempt.open(path, 1)
	apply(a, Fixtures.audit("bridge", int(a.level.id.get_slice(":", 1))).witness)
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


func _exhausted() -> void:
	var base := fixture + "/exhausted"
	for suffix in [""] + range(16).map(func(index): return ".recovery" + (".%d" % index if index else "")):
		var file := FileAccess.open(base+".b01.cfg"+str(suffix),FileAccess.WRITE)
		file.store_string("damaged original")
	var a = Attempt.open(base,1)
	check(a.recovered and not a.save_ok and a._path.is_empty() and not a.save(), "Exhausted recovery branches prohibit saving")


func _live_hints() -> void:
	var samples := 0
	var worst_usec := 0
	var worst_nodes := 0
	var worst_label := ""
	for number in range(1, 31):
		var audit := Fixtures.audit("bridge", number)
		var scenarios := {"initial": Attempt.open("", number),
			"partial": Attempt.open("", number), "counterexample": Attempt.open("", number),
			"ready": Attempt.open("", number)}
		apply(scenarios.partial, audit.witness.slice(0, 1))
		apply(scenarios.counterexample, audit.counterexample.actions)
		apply(scenarios.ready, audit.witness.slice(0, -1))
		for label: String in scenarios:
			var a = scenarios[label]
			var before: Dictionary = a._record()
			var hint: Dictionary = a.live_hint()
			samples += 1
			if hint.elapsed_usec > worst_usec:
				worst_usec = hint.elapsed_usec
				worst_label = "B%02d/%s" % [number, label]
			worst_nodes = maxi(worst_nodes, hint.nodes)
			check(a._record() == before, "Live hint does not mutate board/history/report/assistance %d/%s" % [number,label])
			check(hint.nodes <= 2500, "One shared search budget %d/%s" % [number,label])
			check(not hint.exhausted or hint.kind == "unknown", "Exhaustion never accuses a blocker %d/%s" % [number,label])
			if label == "ready":
				check(hint.kind == "ready_trial", "Complete assembly offers trial %d" % number)
				check(a.live_hint(0).kind == "ready_trial", "Ready board requires no search budget %d" % number)
			elif label == "initial":
				check(hint.kind in ["place", "adjust"], "Initial board gets actionable live hint %d" % number)
			if hint.kind == "place":
				check(not a.poses.has(hint.id) and hint.layer == hint.pose.z and a.candidate(hint.id,hint.pose,hint.turn).ok,
					"Live placement names pending piece and legal exact orientation %d/%s" % [number,label])
				check(a.place(hint.id,hint.pose,hint.turn), "Live hint action commits %d/%s" % [number,label])
			elif hint.kind == "adjust":
				check(a.poses.has(hint.id) and not hint.blocked_cells.is_empty(), "Repair names placed piece and highlights %d/%s" % [number,label])
				check(a.return_piece(hint.id), "Diagnosed piece can be lifted %d/%s" % [number,label])
			# A reported repair or placement must admit a full continuation
			# with the untouched placed pieces fixed, never another adjustment.
			if hint.kind in ["place", "adjust"]:
				for step in a.level.pieces.size():
					var next: Dictionary = a.live_hint()
					if next.kind == "ready_trial":
						break
					check(next.kind == "place", "Hint has verified continuation %d/%s" % [number,label])
					if next.kind != "place":
						break
					a.place(next.id,next.pose,next.turn)
				check(a.diagnose().ok, "Live guidance reaches both routes with all pieces %d/%s" % [number,label])
	var blocked = Attempt.open("",3)
	check(blocked.place("A",Vector3i.ZERO), "B03 one-piece blocked fixture")
	var repair: Dictionary = blocked.live_hint()
	check(repair.kind == "adjust" and repair.id == "A" and repair.reason == "no_completion"
		and Vector3i(1,1,0) in repair.blocked_cells, "B03 partial blocker is identified without reset")
	var lower_blocked = Attempt.open("",3)
	check(lower_blocked.place("B",Vector3i(0,1,0)), "B03 green piece blocks lower exit")
	var lower_repair: Dictionary = lower_blocked.live_hint()
	check(lower_repair.kind == "adjust" and lower_repair.id == "B" and lower_repair.reason == "blocked_lower"
		and Vector3i(1,2,0) in lower_repair.blocked_cells and lower_repair.layer == 0,
		"Disconnected lower route names its proven recoverable owner and conflict cell")
	for limit in [1,2]:
		var exhausted_repair: Dictionary = lower_blocked.live_hint(limit)
		check(exhausted_repair.kind == "unknown" and exhausted_repair.exhausted and exhausted_repair.nodes == limit,
			"Completion and repair share the same %d-node budget" % limit)
	var no_script: Dictionary = blocked.level.duplicate(true)
	no_script.erase("hints")
	no_script.erase("hintScope")
	var independent: Dictionary = Attempt.open_fixture(no_script).live_hint()
	check(independent.kind == "place", "Live solving works without authored hints or test witnesses")
	var budget = Attempt.open("",3)
	for limit in [0,1]:
		var uncertain: Dictionary = budget.live_hint(limit)
		check(uncertain.kind == "unknown" and uncertain.exhausted and uncertain.nodes <= limit, "Budget %d gives uncertainty, not deadlock" % limit)
	var hard_definition: Dictionary = budget.level.duplicate(true)
	hard_definition.pieces = {"A": [[0,0,0]], "B": [[0,0,0]], "C": [[0,0,0]]}
	hard_definition.initial = {"poses": {}, "turns": {"A": 0, "B": 0, "C": 0}}
	hard_definition.routes[1].start = [0,0]
	hard_definition.routes[1].end = [2,2]
	var hard = Attempt.open_fixture(hard_definition)
	var bounded: Dictionary = hard.live_hint()
	check(bounded.kind == "unknown" and bounded.exhausted and bounded.nodes == 2500,
		"Infeasible sparse bridge stops exactly at the global ceiling without a false adjustment")
	print("BENCH bridge ceiling fixture: %d us; nodes=%d/2500; result=%s" % [bounded.elapsed_usec,bounded.nodes,bounded.kind])
	var capped: Dictionary = budget.live_hint(100000)
	check(capped.nodes <= 2500, "Caller cannot exceed production node ceiling")
	# Cross-check the bit route kernel against the production BFS for every
	# possible occupancy on either layer, including winding detours.
	for mask in 512:
		for route: Dictionary in budget.level.routes:
			var used := {}
			for y in 3:
				for x in 3:
					if mask & (1 << (x + y * 3)):
						used[Vector3i(x,y,route.z)] = true
			check(budget._hint_route(mask << (9 * int(route.z)),route) == budget._route(used,route).ok,
				"Search route matches rule BFS %s/%d" % [route.key,mask])
	print("BENCH bridge live_hint: %d boards; worst=%d us (%s); max_nodes=%d/2500" % [samples,worst_usec,worst_label,worst_nodes])
