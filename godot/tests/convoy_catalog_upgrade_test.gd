extends SceneTree

const Attempt := preload("res://scenes/starport-convoy/convoy_attempt.gd")
const Journey := preload("res://app/home_journey.gd")
const Fixtures := preload("res://tests/ch1_fixtures.gd")
var failures: Array[String] = []

func check(value: bool, message: String) -> void:
	if not value:
		failures.append(message)
		printerr("FAIL: ", message)

func _solve(base: String, number: int) -> void:
	var a = Attempt.open(base, number)
	for operation in Fixtures.audit("convoy", number).routes:
		check(a.apply_stroke(operation.cells, operation.get("erase", false)).ok, "Legal authored edit C%02d" % number)
	check(a.trial().status == "success" and a.finish_trial(), "Durable finish C%02d" % number)
	check(a.consume_receipt(a.completion_id), "Signed receipt C%02d" % number)

# Captured from the 36-level native client. Replaying the new map must leave
# both copies of the genuine old signed record available to that version.
func _check_revised_c33(directory: String) -> void:
	var legacy: Dictionary = Fixtures.normalize(JSON.parse_string(FileAccess.get_file_as_string("res://tests/fixtures/legacy/convoy-c33-revision2.json")))
	var base := directory.path_join("revision-test")
	var path := base + ".c33.cfg"
	for copy in [path, path + ".confirmed"]:
		var file := FileAccess.open(copy, FileAccess.WRITE)
		file.store_string(legacy.save)
		file.close()
	var old = Attempt.open_fixture(legacy.level, base)
	check(old.persisted_clear and old.receipt_consumed and old._path == path, "Frozen v2 definition reads the real v2 signed clear")
	var revised = Attempt.open(base, 33)
	check(revised.recovered and revised._signature != old._signature and revised._path == path + ".recovery" and not revised.persisted_clear, "New C33 starts on its own revision branch")
	check(revised.route_cleared and not revised.save_damaged and revised.hint_trusted and revised.hint_seen == 0, "Old clear counts only on the route; the new puzzle starts without assistance")
	_solve(base, 33)
	var cold = Attempt.open(base, 33)
	check(cold.persisted_clear and cold.receipt_consumed and cold._path == revised._path, "New C33 reloads its separate signed result")
	for copy in [path, path + ".confirmed"]:
		check(FileAccess.get_file_as_string(copy) == legacy.save, "Revision three preserves old signed bytes")


	# A copied signature alone cannot award route credit.
	var invalid := ConfigFile.new()
	check(invalid.load(path) == OK, "Read isolated legacy sample")
	var record: Dictionary = invalid.get_value(Attempt.SECTION, "attempt")
	record.victory = {}
	invalid.set_value(Attempt.SECTION, "attempt", record)
	var forged_base := directory.path_join("invalid-legacy")
	check(invalid.save(forged_base + ".c33.cfg") == OK, "Write isolated invalid-control sample")
	var refused = Attempt.open(forged_base, 33)
	check(refused.save_damaged and not refused.route_cleared and not refused.persisted_clear, "An unplayable legacy victory cannot unlock C34")


func _check_old_36(directory: String, previous: String) -> void:
	var base := directory.path_join("from36")
	var originals := {}
	for id in range(1, 37):
		var name := "convoy.c%02d.cfg" % id
		for suffix: String in ["", ".confirmed"]:
			var source := previous.path_join(name + suffix)
			if suffix == ".confirmed" and not FileAccess.file_exists(source):
				continue
			var target := base + ".c%02d.cfg" % id + suffix
			check(DirAccess.copy_absolute(source, target) == OK, "Copy captured native record " + name + suffix)
			originals[target] = FileAccess.get_file_as_bytes(target)
		var a = Attempt.open(base, id)
		check(a.route_cleared and not a.save_damaged and a.persisted_clear == (id != 33), "Keep genuine released progress C%02d" % id)
	var scan := Journey.scan_station(&"convoy", base)
	check(not scan.damaged and scan.cleared_count == 36 and scan.next == 37, "Real 36-level all-clear directly continues C37")
	check(Attempt.read_progress(base).available.has(37), "New chapter opens before the revised puzzle is replayed")
	for id in range(37, Attempt.levels().size() + 1):
		_solve(base, id)
	scan = Journey.scan_station(&"convoy", base)
	check(Journey.new("").resolve({&"convoy":scan}).stations.convoy.kind == "complete", "Real signed 36 plus all new clears restores the full route badge")
	for target in originals:
		check(FileAccess.get_file_as_bytes(target) == originals[target], "Expansion preserves every previous primary and backup byte")

func _initialize() -> void:
	var directory := "/tmp/convoy-catalog-upgrade-%d" % OS.get_process_id()
	DirAccess.make_dir_recursive_absolute(directory)
	_check_revised_c33(directory)
	var base := directory.path_join("convoy")
	var previous := ""
	for argument in OS.get_cmdline_user_args():
		if argument.begins_with("--previous-36-dir="):
			_check_old_36(directory, argument.trim_prefix("--previous-36-dir="))
		if argument.begins_with("--previous-save-dir="):
			previous = argument.trim_prefix("--previous-save-dir=")
	check(Attempt.levels().size() == 60, "Expanded production catalog has 60 levels")
	var levels := Attempt.levels()
	var prior_signatures: Array = JSON.parse_string(FileAccess.get_file_as_string("res://tests/fixtures/legacy/convoy-36-signatures.json"))
	check(prior_signatures.size() == 36, "Old native client signed all 36 levels")
	for index in prior_signatures.size():
		var signature: String = Attempt.open("", index + 1)._signature
		check((signature != prior_signatures[index]) == (index + 1 == 33), "Only C33 changes its released signature: C%02d" % (index + 1))
	var nodes: Array = preload("res://assets/stations/convoy.tres").data.levels
	check(nodes.size() == levels.size(), "Native route and board catalogs have identical lengths")
	for index in mini(nodes.size(), levels.size()):
		var level: Dictionary = levels[index]
		var checkpoint: bool = index == levels.size() - 1 or level.chapterId != levels[index + 1].chapterId
		check(nodes[index] == {"id":level.id, "chapter":level.chapterId, "title":level.title, "key":level.key, "checkpoint":checkpoint},
			"Native route uses the authoritative identity, title and chapter boundary C%02d" % level.id)
		check(level.ceremony_tier == ("grand" if checkpoint else "standard"), "Completion ceremony follows the same chapter boundary")

	# A caller can supply saves created by the actual 30-level client. Always
	# copy into this process's fixture directory before completing new levels.
	for id in range(1, 31):
		if previous.is_empty():
			_solve(base, id)
		else:
			var name := "convoy.c%02d.cfg" % id
			check(DirAccess.copy_absolute(previous.path_join(name), directory.path_join(name)) == OK, "Copy prior-client signed record " + name)
	var bytes := {}
	for id in range(1, 31):
		var path := base + ".c%02d.cfg" % id
		bytes[path] = FileAccess.get_file_as_bytes(path)
		var restored = Attempt.open(base, id)
		check(restored.persisted_clear and restored.receipt_consumed and not restored.recovered and restored._path == path,
			"Existing C%02d restores its signature and signed result directly" % id)
	var progress := Attempt.read_progress(base)
	check(progress.cleared == PackedInt32Array(range(1, 31)) and progress.available == PackedInt32Array(range(1, 32)), "Thirty clears unlock exactly C31")
	var scan := Journey.scan_station(&"convoy", base)
	check(not scan.damaged and scan.available_count == levels.size() and scan.cleared_count == 30 and scan.next == 31 and scan.pending == 0,
		"Old all-clear is now a clean continuation to C31")
	var choice: Dictionary = Journey.new("").resolve({&"convoy": scan}).stations.convoy
	check(choice.kind == "next" and choice.level == 31 and choice.label == "续玩第 31 关", "Home advertises the newly released chapter")
	for id in range(31, levels.size() + 1):
		_solve(base, id)
		scan = Journey.scan_station(&"convoy", base)
		check(scan.cleared_count == id and scan.next == (id + 1 if id < levels.size() else 0), "New chapter advances exactly once per signed clear")
	progress = Attempt.read_progress(base)
	check(progress.cleared == PackedInt32Array(range(1, levels.size()+1)) and not 61 in progress.available, "C60 is the last playable level")
	check(Journey.new("").resolve({&"convoy": scan}).stations.convoy.kind == "complete", "Only the 60-level complete catalog restores the all-clear badge")
	for path in bytes:
		check(FileAccess.get_file_as_bytes(path) == bytes[path] and not FileAccess.file_exists(path + ".recovery"),
			"Chapter expansion leaves each prior signed save byte-for-byte unchanged")
	if failures.is_empty():
		print("PASS convoy 30→60: signed clears, C31/C37 continuation, C33 revision isolation and C60 final node")
	quit(0 if failures.is_empty() else 1)
