extends SceneTree

const StateScriptPath := "res://app/onboarding_state.gd"
var failures: Array[String] = []
var test_root := ""


func check(value: bool, message: String) -> bool:
	if not value:
		failures.append(message)
		printerr("FAIL: " + message)
	return value


func _initialize() -> void:
	call_deferred("_run")


func _run() -> void:
	test_root = "/tmp/packabunchas-onboarding-state-%d" % OS.get_process_id()
	DirAccess.make_dir_recursive_absolute(test_root)
	var script = load(StateScriptPath)
	if not check(script != null, "onboarding state script exists"):
		_finish()
		return
	_history_matrix(script)
	_fact_persistence(script)
	_finish()


func _history_matrix(script: Script) -> void:
	_clean()
	DirAccess.make_dir_recursive_absolute(test_root)
	var clean: Dictionary = script.inspect_root(test_root)
	check(clean.get("decision", "") == "direct", "readable empty directory directs to P01")
	_write("preferences.cfg", "[preferences]\nmusic=true\nsound=true\nreduced_motion=false\n")
	clean = script.inspect_root(test_root)
	check(clean.get("decision", "") == "direct", "valid preferences alone do not create play history")
	_write("preferences.cfg", "[preferences]\nmusic=\"not-a-bool\"\n")
	check(script.inspect_root(test_root).get("decision", "") == "home", "invalid preferences are not proof of a clean first visit")

	var samples := [
		"packing-v2.cfg", "packing-p01.cfg", "signal-weaving.s01.cfg", "signal-weaving.s30.cfg", "signal-s01.cfg",
		"star-chart-puzzle/j1.cfg", "star-chart-puzzle/j01.cfg", "star-chart-puzzle/j30.cfg",
		"starport-convoy.c01.cfg", "starport-convoy.c60.cfg", "bridge-workshop.b01.cfg", "home-journey.cfg",
		"packing-v2.cfg.recovery", "packing-v2.cfg.recovery.3", "packing-v2.cfg.confirmed",
		"packing-v2.cfg.recovery.confirmed", "packing-v2.cfg.recovery.15.confirmed",
		"star-chart-puzzle/j01.cfg.recovery.2.confirmed", "onboarding.cfg.tmp", "onboarding.cfg.recovery",
		"onboarding.cfg.confirmed", "onboarding.cfg.recovery.1.confirmed", "packing-v2.cfg.tmp", "preferences.cfg.tmp",
		"star-chart-puzzle/j01.cfg.confirmed.tmp", "onboarding.cfg.confirmed.tmp", "onboarding.cfg.commit-1.tmp",
	]
	for sample: String in samples:
		_clean()
		var path := test_root.path_join(sample)
		DirAccess.make_dir_recursive_absolute(path.get_base_dir())
		var original := PackedByteArray([0, 1, 2, 255])
		var file := FileAccess.open(path, FileAccess.WRITE)
		file.store_buffer(original)
		file.close()
		var inspected: Dictionary = script.inspect_root(test_root)
		check(inspected.get("decision", "") == "home", "history or uncertain copy forces Home: " + sample)
		check(sample in inspected.get("history", []), "history evidence identifies exact path: " + sample)
		check(FileAccess.get_file_as_bytes(path) == original, "inspection preserves bytes: " + sample)

	for record: Dictionary in [
		{"version": 1, "direct_p01_shown": true, "station_entered": false},
		{"version": 1, "direct_p01_shown": false, "station_entered": true},
		{"version": 1, "direct_p01_shown": true, "station_entered": true},
		{"version": 1, "direct_p01_shown": false, "station_entered": false},
	]:
		_clean()
		DirAccess.make_dir_recursive_absolute(test_root)
		_write_record(record)
		var inspected: Dictionary = script.inspect_root(test_root)
		var expected := "home" if record.direct_p01_shown or record.station_entered else "direct"
		check(inspected.get("decision", "") == expected, "valid fact combination routes correctly: %s" % record)
	_clean()
	DirAccess.make_dir_recursive_absolute(test_root)
	_write("onboarding.cfg", "not a config file")
	var damaged: Dictionary = script.inspect_root(test_root)
	check(damaged.get("decision", "") == "home", "damaged onboarding file never counts as new")
	check(not damaged.get("onboarding_valid", true), "damaged onboarding file is reported invalid")
	for invalid: Variant in [
		{"version": 1.0, "direct_p01_shown": false, "station_entered": false},
		{"version": true, "direct_p01_shown": false, "station_entered": false},
		{"version": 1, "direct_p01_shown": 0, "station_entered": false},
		{"version": 1, "direct_p01_shown": false, "station_entered": false, "extra": true},
	]:
		_clean()
		DirAccess.make_dir_recursive_absolute(test_root)
		_write_record(invalid)
		check(script.inspect_root(test_root).get("decision", "") == "home", "invalid record type or schema forces Home: %s" % invalid)
	_clean()
	DirAccess.make_dir_recursive_absolute(test_root.path_join("onboarding.cfg"))
	check(script.inspect_root(test_root).get("decision", "") == "home", "onboarding path as directory is not a clean file")
	_clean()
	check(script.inspect_root(test_root).get("decision", "") == "blocked", "missing or unreadable root blocks direct entry and writes")
	if OS.get_name() in ["macOS", "Linux"]:
		DirAccess.make_dir_recursive_absolute(test_root)
		check(OS.execute("chmod", ["000", test_root]) == 0, "make root unreadable fixture")
		var denied: Dictionary = script.inspect_root(test_root)
		check(OS.execute("chmod", ["755", test_root]) == 0, "restore root permissions")
		check(denied.get("decision", "") == "blocked", "actual unreadable root blocks routing")
		_clean()
		DirAccess.make_dir_recursive_absolute(test_root.path_join("star-chart-puzzle"))
		check(OS.execute("chmod", ["000", test_root.path_join("star-chart-puzzle")]) == 0, "make chart directory unreadable fixture")
		denied = script.inspect_root(test_root)
		check(OS.execute("chmod", ["755", test_root.path_join("star-chart-puzzle")]) == 0, "restore chart permissions")
		check(denied.get("decision", "") == "blocked", "actual unreadable chart directory blocks routing")

		# R2-03: Directory can be opened (execute bit set) but cannot be listed (no read bit).
		_clean()
		DirAccess.make_dir_recursive_absolute(test_root)
		_write("packing-v2.cfg", "[progress]\ncleared=[1]\n")
		var root_bytes := FileAccess.get_file_as_bytes(test_root.path_join("packing-v2.cfg"))
		check(OS.execute("chmod", ["333", test_root]) == 0, "make root openable-but-unlistable (0333)")
		var unlistable_root: Dictionary = script.inspect_root(test_root)
		check(OS.execute("chmod", ["755", test_root]) == 0, "restore root permissions from 0333")
		check(unlistable_root.get("decision", "") == "blocked" and unlistable_root.get("status", "") == "unlistable_root",
			"openable but unlistable root (0333) blocks direct entry: %s" % unlistable_root)
		var recovered_root: Dictionary = script.inspect_root(test_root)
		check(recovered_root.get("decision", "") == "home" and "packing-v2.cfg" in recovered_root.get("history", []),
			"restored root permissions reveal existing packing history")
		check(FileAccess.get_file_as_bytes(test_root.path_join("packing-v2.cfg")) == root_bytes,
			"unlistable root inspection preserves original packing bytes")

		_clean()
		DirAccess.make_dir_recursive_absolute(test_root.path_join("star-chart-puzzle"))
		_write("star-chart-puzzle/j1.cfg", "[chart]\ncleared=true\n")
		var chart_bytes := FileAccess.get_file_as_bytes(test_root.path_join("star-chart-puzzle/j1.cfg"))
		check(OS.execute("chmod", ["111", test_root.path_join("star-chart-puzzle")]) == 0, "make chart subdir execute-only (0111)")
		var unlistable_chart: Dictionary = script.inspect_root(test_root)
		check(OS.execute("chmod", ["755", test_root.path_join("star-chart-puzzle")]) == 0, "restore chart subdir permissions from 0111")
		check(unlistable_chart.get("decision", "") == "blocked" and unlistable_chart.get("status", "") == "unlistable_subdir",
			"openable but unlistable chart subdir (0111) blocks direct entry: %s" % unlistable_chart)
		var recovered_chart: Dictionary = script.inspect_root(test_root)
		check(recovered_chart.get("decision", "") == "home" and "star-chart-puzzle/j1.cfg" in recovered_chart.get("history", []),
			"restored chart subdir permissions reveal existing chart history")
		check(FileAccess.get_file_as_bytes(test_root.path_join("star-chart-puzzle/j1.cfg")) == chart_bytes,
			"unlistable chart subdir inspection preserves original chart bytes")


func _fact_persistence(script: Script) -> void:
	_clean()
	DirAccess.make_dir_recursive_absolute(test_root)
	var path := test_root.path_join("onboarding.cfg")
	_write("onboarding.cfg.tmp", "historical-interrupted-write")
	_write("onboarding.cfg.write-%d-1.tmp" % OS.get_process_id(), "historical-pid-write")
	var historical := FileAccess.get_file_as_bytes(path + ".tmp")
	var historical_pid := FileAccess.get_file_as_bytes(path + ".write-%d-1.tmp" % OS.get_process_id())
	var state = script.new(path)
	check(state.mark_direct_shown(), "first direct-shown fact saves")
	check(FileAccess.get_file_as_bytes(path + ".tmp") == historical,
		"successful fact write preserves the historical temporary copy")
	check(FileAccess.get_file_as_bytes(path + ".write-%d-1.tmp" % OS.get_process_id()) == historical_pid,
		"serial restart cannot overwrite a historical writer temporary")
	check(state.direct_p01_shown and state.station_entered == false, "facts remain independent")
	var reloaded = script.new(path)
	check(reloaded.direct_p01_shown and not reloaded.station_entered, "direct fact survives cold reload")
	var before := FileAccess.get_file_as_bytes(path)
	check(reloaded.mark_direct_shown(), "duplicate direct callback is idempotent")
	check(FileAccess.get_file_as_bytes(path) == before, "duplicate callback does not rewrite")
	var other = script.new(path)
	check(other.mark_station_entered(), "second fact merges into existing file")
	reloaded = script.new(path)
	check(reloaded.direct_p01_shown and reloaded.station_entered, "merge preserves both true facts")

	# A failed replacement changes only session truth. Retry persists that truth.
	_clean()
	DirAccess.make_dir_recursive_absolute(test_root)
	var base = script.new(path)
	check(base.mark_station_entered(), "failure fixture preserves one existing fact")
	var flaky = script.new(path)
	flaky.replace_hook = func(_source: String, _destination: String) -> Error: return ERR_CANT_CREATE
	before = FileAccess.get_file_as_bytes(path)
	check(not flaky.mark_direct_shown(), "injected replacement failure is observable")
	check(flaky.direct_p01_shown and flaky.station_entered, "session facts stay monotonic after failure")
	check(not flaky.persisted_direct_p01_shown and flaky.persisted_station_entered,
		"disk and session truth remain distinct after failure")
	check(FileAccess.get_file_as_bytes(path) == before, "failed replace preserves previous bytes")
	check(not flaky.last_error.is_empty(), "failed write exposes an error")
	flaky.replace_hook = Callable()
	check(flaky.retry_write(), "bounded explicit retry succeeds")
	check(FileAccess.get_file_as_bytes(path) != before, "successful retry changes disk")
	check(script.new(path).station_entered and script.new(path).direct_p01_shown, "retry preserves both facts")

	# External valid truth merges instead of being overwritten by a stale writer.
	_clean()
	DirAccess.make_dir_recursive_absolute(test_root)
	var first = script.new(path)
	var second = script.new(path)
	check(first.mark_direct_shown(), "stale merge fixture writes first fact")
	check(second.mark_station_entered(), "stale writer merges valid external fact")
	var merged = script.new(path)
	check(merged.direct_p01_shown and merged.station_entered, "stale writer cannot erase external truth")

	_clean()
	DirAccess.make_dir_recursive_absolute(test_root)
	_write("onboarding.cfg", "[onboarding]\nrecord={\"version\":99,\"direct_p01_shown\":false,\"station_entered\":false}\n")
	var unknown = script.new(path)
	check(not unknown.mark_direct_shown(), "unknown version is read-only")
	check(unknown.direct_p01_shown, "session still respects the attempted choice without claiming persistence")
	check(not unknown.last_error.is_empty(), "unknown version has observable error")

	# R2-02: Silent short write, truncated temp, wrong-content temp, and write errors
	# must never replace or corrupt the existing valid onboarding.cfg.
	_clean()
	DirAccess.make_dir_recursive_absolute(test_root)
	_write("onboarding.cfg.tmp", "historical-do-not-delete")
	var seed = script.new(path)
	check(seed.mark_direct_shown(), "R2-02 seed writes initial 90-byte valid record")
	var original_bytes := FileAccess.get_file_as_bytes(path)
	var historical_bytes := FileAccess.get_file_as_bytes(path + ".tmp")

	# 1) Silent short write (55 bytes, returns OK without OS error)
	var short_writer = script.new(path)
	short_writer.write_hook = func(tmp: String, bytes: PackedByteArray) -> Error:
		var w := FileAccess.open(tmp, FileAccess.WRITE)
		w.store_buffer(bytes.slice(0, mini(55, bytes.size())))
		w.close()
		return OK
	check(not short_writer.mark_station_entered(), "silent 55-byte short write is rejected before replace")
	check(FileAccess.get_file_as_bytes(path) == original_bytes, "silent short write preserves original valid bytes")
	check(short_writer.direct_p01_shown and short_writer.station_entered, "session keeps both facts after short write")
	check(short_writer.persisted_direct_p01_shown and not short_writer.persisted_station_entered,
		"persisted flags do not falsely claim short write succeeded")
	check(DirAccess.open(test_root).get_files().size() == 2, "short write cleans up only its own temporary file")
	check(FileAccess.get_file_as_bytes(path + ".tmp") == historical_bytes, "short write cleanup preserves historical temp")

	# 2) Valid-length but wrong-content staged file (returns OK)
	short_writer.write_hook = func(tmp: String, _bytes: PackedByteArray) -> Error:
		var bad := ConfigFile.new()
		bad.set_value("onboarding", "record", {"version": 1, "direct_p01_shown": false, "station_entered": true})
		return bad.save(tmp)
	check(not short_writer.retry_write(), "staged file with mismatched facts is rejected before replace")
	check(FileAccess.get_file_as_bytes(path) == original_bytes, "mismatched staged file preserves original valid bytes")

	# 3) Explicit write error
	short_writer.write_hook = func(_tmp: String, _bytes: PackedByteArray) -> Error:
		return ERR_FILE_CANT_WRITE
	check(not short_writer.retry_write(), "explicit temp write error fails cleanly")
	check(FileAccess.get_file_as_bytes(path) == original_bytes, "temp write error preserves original valid bytes")

	# 4) Recovery retry merges both facts cleanly
	short_writer.write_hook = Callable()
	check(short_writer.retry_write(), "retry succeeds once normal write resumes")
	var after_retry = script.new(path)
	check(after_retry.onboarding_valid and after_retry.direct_p01_shown and after_retry.station_entered,
		"recovery retry persists merged monotonic facts")
	check(FileAccess.get_file_as_bytes(path + ".tmp") == historical_bytes, "recovery retry still preserves historical temp")


func _write(relative: String, text: String) -> void:
	var path := test_root.path_join(relative)
	DirAccess.make_dir_recursive_absolute(path.get_base_dir())
	var file := FileAccess.open(path, FileAccess.WRITE)
	file.store_string(text)
	file.close()


func _write_record(record: Dictionary) -> void:
	var file := ConfigFile.new()
	file.set_value("onboarding", "record", record)
	file.save(test_root.path_join("onboarding.cfg"))


func _clean() -> void:
	if test_root.is_empty() or not DirAccess.dir_exists_absolute(test_root):
		return
	_remove(test_root)


func _remove(path: String) -> void:
	var directory := DirAccess.open(path)
	if directory == null:
		return
	for file in directory.get_files():
		DirAccess.remove_absolute(path.path_join(file))
	for child in directory.get_directories():
		_remove(path.path_join(child))
	DirAccess.remove_absolute(path)


func _finish() -> void:
	_clean()
	if failures.is_empty():
		print("ONBOARDING_STATE_TEST PASS")
	else:
		printerr("ONBOARDING_STATE_TEST FAILURES=%d" % failures.size())
	quit(0 if failures.is_empty() else 1)
