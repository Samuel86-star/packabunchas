extends RefCounted
## Versioned first-visit facts. Session truth is monotonic even when persistence
## fails; disk truth changes only after an atomic replace and exact readback.

const SECTION := "onboarding"
const RECORD := "record"
const VERSION := 1
const EMPTY_RECORD := {"version": VERSION, "direct_p01_shown": false, "station_entered": false}
const ROOT_HISTORY := [
	"packing-v2.cfg", "packing-p01.cfg", "signal-s01.cfg", "home-journey.cfg",
]

var direct_p01_shown := false
var station_entered := false
var persisted_direct_p01_shown := false
var persisted_station_entered := false
var onboarding_valid := true
var last_error := ""
var write_hook := Callable()
var replace_hook := Callable()
var _path := ""
var _temp_serial := 0
var _replace_unconfirmed := false


func _init(path: String = "user://onboarding.cfg") -> void:
	_path = path
	var loaded := _read_record(path)
	if not loaded.ok:
		onboarding_valid = false
		return
	_adopt(loaded.record)


static func inspect_root(root: String) -> Dictionary:
	var result := {"decision": "home", "status": "ok", "history": [], "onboarding_valid": true,
		"direct_p01_shown": false, "station_entered": false, "error": ""}
	var listing := _list_directory(root)
	if not listing.ok:
		result.decision = "blocked"
		result.status = listing.status + "_root"
		result.error = "save root " + listing.error
		return result
	var files: PackedStringArray = listing.files
	var directories: PackedStringArray = listing.directories
	if "preferences.cfg" in files and not _preferences_valid(root.path_join("preferences.cfg")):
		result.history.append("preferences.cfg")
	if "star-chart-puzzle" in files:
		result.history.append("star-chart-puzzle")
	for filename: String in files:
		var base := _history_base(filename)
		if base in ["onboarding.cfg", "preferences.cfg"] and filename != base:
			result.history.append(filename)
		elif _is_root_history(filename):
			result.history.append(filename)
	for dirname: String in directories:
		if dirname == "onboarding.cfg":
			result.onboarding_valid = false
		elif dirname == "preferences.cfg" or _is_root_history(dirname):
			result.history.append(dirname)
	var loaded := _read_record(root.path_join("onboarding.cfg"))
	if not loaded.ok:
		result.onboarding_valid = false
	else:
		result.direct_p01_shown = loaded.record.direct_p01_shown
		result.station_entered = loaded.record.station_entered
	if "star-chart-puzzle" in directories:
		var chart_listing := _list_directory(root.path_join("star-chart-puzzle"))
		if not chart_listing.ok:
			result.decision = "blocked"
			result.status = chart_listing.status + "_subdir"
			result.error = "chart save directory " + chart_listing.error
			return result
		for filename: String in chart_listing.files:
			if _is_chart_history(filename):
				result.history.append("star-chart-puzzle/" + filename)
	if not result.history.is_empty():
		result.status = "history"
		return result
	if not result.onboarding_valid:
		result.status = "invalid_onboarding"
		return result
	if not result.direct_p01_shown and not result.station_entered:
		result.decision = "direct"
		result.status = "empty" if files.is_empty() and directories.is_empty() else "clean"
	else:
		result.status = "recorded"
	return result


static func _list_directory(path: String) -> Dictionary:
	if not DirAccess.dir_exists_absolute(path):
		return {"ok": false, "status": "missing", "error": "does not exist",
			"files": PackedStringArray(), "directories": PackedStringArray()}
	var directory := DirAccess.open(path)
	if directory == null:
		return {"ok": false, "status": "unreadable",
			"error": "cannot open: %s" % error_string(DirAccess.get_open_error()),
			"files": PackedStringArray(), "directories": PackedStringArray()}
	directory.include_hidden = false
	directory.include_navigational = false
	var list_error := directory.list_dir_begin()
	if list_error != OK:
		return {"ok": false, "status": "unlistable",
			"error": "cannot list: %s" % error_string(list_error),
			"files": PackedStringArray(), "directories": PackedStringArray()}
	var files := PackedStringArray()
	var directories := PackedStringArray()
	while true:
		var entry := directory.get_next()
		if entry.is_empty():
			break
		if directory.current_is_dir():
			directories.append(entry)
		else:
			files.append(entry)
	directory.list_dir_end()
	return {"ok": true, "status": "ok", "error": "", "files": files, "directories": directories}


static func _preferences_valid(path: String) -> bool:
	var file := ConfigFile.new()
	if file.load(path) != OK:
		return false
	for key in [&"sound", &"music", &"reduced_motion"]:
		if file.has_section_key("preferences", key) and not file.get_value("preferences", key) is bool:
			return false
	return true


static func _is_root_history(filename: String) -> bool:
	var base := _history_base(filename)
	if base in ROOT_HISTORY:
		return true
	return _matches(base, "^signal-weaving\\.s\\d{2}\\.cfg$") \
		or _matches(base, "^starport-convoy\\.c\\d{2}\\.cfg$") \
		or _matches(base, "^bridge-workshop\\.b\\d{2}\\.cfg$")


static func _is_chart_history(filename: String) -> bool:
	return _matches(_history_base(filename), "^j\\d{1,2}\\.cfg$")


static func _history_base(filename: String) -> String:
	var base := filename
	if base.ends_with(".tmp"):
		base = base.get_slice(".cfg", 0) + ".cfg" if ".cfg" in base else base.trim_suffix(".tmp")
	if base.ends_with(".confirmed"):
		base = base.trim_suffix(".confirmed")
	var at := base.find(".recovery")
	if at >= 0:
		var suffix := base.substr(at)
		if suffix == ".recovery" or _matches(suffix, "^\\.recovery\\.\\d+$"):
			base = base.left(at)
	return base


static func _matches(value: String, pattern: String) -> bool:
	var regex := RegEx.new()
	return regex.compile(pattern) == OK and regex.search(value) != null


static func _read_record(path: String) -> Dictionary:
	if not FileAccess.file_exists(path):
		return {"ok": true, "record": EMPTY_RECORD.duplicate()}
	var file := ConfigFile.new()
	if file.load(path) != OK or not file.has_section_key(SECTION, RECORD):
		return {"ok": false, "record": {}}
	var value: Variant = file.get_value(SECTION, RECORD)
	if not _valid_record(value):
		return {"ok": false, "record": {}}
	return {"ok": true, "record": value}


static func _valid_record(value: Variant) -> bool:
	return value is Dictionary and value.size() == 3 and value.get("version") is int \
		and value.get("version") == VERSION and value.get("direct_p01_shown") is bool \
		and value.get("station_entered") is bool


func mark_direct_shown() -> bool:
	direct_p01_shown = true
	return _persist()


func mark_station_entered() -> bool:
	station_entered = true
	return _persist()


func retry_write() -> bool:
	return _persist()


func _adopt(record: Dictionary) -> void:
	direct_p01_shown = direct_p01_shown or record.direct_p01_shown
	station_entered = station_entered or record.station_entered
	persisted_direct_p01_shown = record.direct_p01_shown
	persisted_station_entered = record.station_entered


func _persist() -> bool:
	if persisted_direct_p01_shown == direct_p01_shown and persisted_station_entered == station_entered:
		return true
	if _path.is_empty() or not onboarding_valid:
		return _fail("onboarding record is read-only")
	var latest := _read_record(_path)
	if not latest.ok:
		return _fail("onboarding record changed or is invalid")
	# A failed host rollback can leave the proposed bytes at the live path.
	# Merge facts, but require a successful replacement before acknowledging them.
	if _replace_unconfirmed:
		direct_p01_shown = direct_p01_shown or latest.record.direct_p01_shown
		station_entered = station_entered or latest.record.station_entered
	else:
		_adopt(latest.record)
		if persisted_direct_p01_shown == direct_p01_shown and persisted_station_entered == station_entered:
			last_error = ""
			return true
	var record := {"version": VERSION, "direct_p01_shown": direct_p01_shown,
		"station_entered": station_entered}
	var file := ConfigFile.new()
	file.set_value(SECTION, RECORD, record)
	var expected_bytes := file.encode_to_text().to_utf8_buffer()
	_temp_serial += 1
	var temporary := "%s.write-%d-%d.tmp" % [_path, OS.get_process_id(), _temp_serial]
	while FileAccess.file_exists(temporary):
		_temp_serial += 1
		temporary = "%s.write-%d-%d.tmp" % [_path, OS.get_process_id(), _temp_serial]
	var error := _write_staged(temporary, expected_bytes)
	var owns_temp := FileAccess.file_exists(temporary)
	if error != OK:
		if owns_temp:
			DirAccess.remove_absolute(temporary)
		return _fail("onboarding write failed: %s" % error_string(error))
	if not _verify_written(temporary, expected_bytes, record):
		if owns_temp:
			DirAccess.remove_absolute(temporary)
		return _fail("onboarding staged file failed verification")
	_replace_unconfirmed = true
	error = _replace(temporary, _path)
	if error != OK:
		if owns_temp and FileAccess.file_exists(temporary):
			DirAccess.remove_absolute(temporary)
		return _fail("onboarding replace failed: %s" % error_string(error))
	if not _verify_written(_path, expected_bytes, record):
		return _fail("onboarding readback did not match")
	_replace_unconfirmed = false
	persisted_direct_p01_shown = record.direct_p01_shown
	persisted_station_entered = record.station_entered
	last_error = ""
	WechatPlatform.report("onboarding_facts_saved", record)
	return true


func _write_staged(path: String, bytes: PackedByteArray) -> Error:
	if write_hook.is_valid():
		return write_hook.call(path, bytes)
	var writer := FileAccess.open(path, FileAccess.WRITE)
	if writer == null:
		return FileAccess.get_open_error()
	writer.store_buffer(bytes)
	writer.flush()
	var error := writer.get_error()
	writer.close()
	return error


static func _verify_written(path: String, expected_bytes: PackedByteArray, expected_record: Dictionary) -> bool:
	if not FileAccess.file_exists(path):
		return false
	var actual_bytes := FileAccess.get_file_as_bytes(path)
	if FileAccess.get_open_error() != OK or actual_bytes != expected_bytes:
		return false
	var parsed := _read_record(path)
	return parsed.ok and parsed.record == expected_record


func _replace(source: String, destination: String) -> Error:
	if replace_hook.is_valid():
		return replace_hook.call(source, destination)
	return WechatPlatform.rename(source, destination, true)


func _fail(message: String) -> bool:
	last_error = message
	WechatPlatform.report("onboarding_save_failed", {"message": message})
	return false
