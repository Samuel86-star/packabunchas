extends RefCounted
## Per-station evidence preserves continuation after Undo restores the initial
## board. Scans are read-only; the Home caller can yield between records.
const STATIONS := [&"packing", &"chart", &"bridge", &"convoy", &"signal"]
const ATTEMPT_PATHS := {
	&"packing": "res://scenes/packing/packing_attempt.gd",
	&"chart": "res://scenes/star-chart-puzzle/chart_attempt.gd",
	&"bridge": "res://scenes/bridge-workshop/bridge_attempt.gd",
	&"convoy": "res://scenes/starport-convoy/convoy_attempt.gd",
	&"signal": "res://scenes/star-letter-weaving/signal_attempt.gd",
}
const SECTION := "journey"
# Cold loads on the single-threaded host. Keep these leaves alive just until
# their attempt script takes ownership. Empty slots never load either script.
const SCAN_DEPENDENCIES := {
	&"packing": ["res://scenes/packing/packing_hint_solver.gd"],
	&"convoy": ["res://scenes/starport-convoy/convoy_model.gd", "res://scenes/starport-convoy/convoy_hint_solver.gd"],
	&"signal": ["res://scenes/star-letter-weaving/signal_hint_solver.gd"],
}
var entries: Dictionary = {}
var damaged := false
var _path := ""
var _disk_bytes := PackedByteArray()
var _scan_details: Dictionary = {}

func _init(path: String = "user://home-journey.cfg") -> void:
	_path = path
	if path.is_empty() or not FileAccess.file_exists(path):
		return
	_disk_bytes = FileAccess.get_file_as_bytes(path)
	var file := ConfigFile.new()
	if file.load(path) != OK or not file.has_section_key(SECTION, "record") or not _valid(file.get_value(SECTION, "record")):
		damaged = true
		return
	var record: Dictionary = file.get_value(SECTION, "record")
	for station in record.entries:
		entries[station] = {"level": record.entries[station].level}

func _valid(value: Variant) -> bool:
	if not value is Dictionary or not value.get("entries") is Dictionary:
		return false
	var legacy: bool = value.get("version") == 1
	if not legacy and value.get("version") != 2:
		return false
	if value.size() != (3 if legacy else 2):
		return false
	if legacy and (not value.get("sequence") is int or value.sequence < 0):
		return false
	var seen := {}
	var latest := 0
	for station in value.entries:
		var entry: Variant = value.entries[station]
		if station not in STATIONS or not entry is Dictionary or entry.size() != (2 if legacy else 1) or not entry.get("level") is int or entry.level < 1:
			return false
		if legacy:
			if not entry.get("sequence") is int or entry.sequence < 1 or entry.sequence > value.sequence or seen.has(entry.sequence):
				return false
			seen[entry.sequence] = true
			latest = maxi(latest, entry.sequence)
	return not legacy or latest == value.sequence

func record_play(station: StringName, level: int) -> bool:
	if _path.is_empty() or damaged or station not in STATIONS or level < 1:
		return false
	var current := FileAccess.get_file_as_bytes(_path) if FileAccess.file_exists(_path) else PackedByteArray()
	if current != _disk_bytes:
		return false
	var identity: int = load(ATTEMPT_PATHS[station]).save_id(level) if station == &"packing" else level
	if entries.get(station, {}).get("level", 0) == identity:
		return true
	var next := entries.duplicate(true)
	next[station] = {"level": identity}
	var record := {"version": 2, "entries": next}
	var file := ConfigFile.new()
	file.set_value(SECTION, "record", record)
	var temp := _path + ".tmp"
	if file.save(temp) != OK or WechatPlatform.rename(temp, _path, false) != OK:
		if FileAccess.file_exists(temp):
			DirAccess.remove_absolute(temp)
		return false
	var readback := ConfigFile.new()
	if readback.load(_path) != OK or readback.get_value(SECTION, "record", null) != record:
		return false
	_disk_bytes = FileAccess.get_file_as_bytes(_path)
	entries = next
	return true

func resolve(summaries: Dictionary) -> Dictionary:
	var stations := {}
	for station: StringName in STATIONS:
		var choice := _candidate(station, summaries.get(station, {}))
		if not choice.is_empty():
			stations[station] = choice
	var packing: Dictionary = summaries.get(&"packing", {})
	var known_packing: bool = int(packing.get("available_count", 0)) > 0 and not packing.get("damaged", false)
	var recommended: bool = known_packing and stations.get(&"packing", {}).get("kind", "") != "complete"
	return {"stations": stations, "recommended": recommended}

func _candidate(station: StringName, summary: Dictionary) -> Dictionary:
	# The route marks its first uncleared authored level as current.
	var level := int(summary.get("next", 0))
	var cleared := int(summary.get("cleared_count", 0))
	if level == 0:
		var available := int(summary.get("available_count", 0))
		if available > 0 and cleared == available and not summary.get("damaged", false):
			return {"station": station, "level": 0, "kind": "complete", "label": "已通关"}
		return {}
	var resumed := int(summary.get("active", 0)) == level
	if not resumed and int(summary.get("saved", 0)) == level:
		# A verified edit can be undone back to the initial board.
		var identity: int = load(ATTEMPT_PATHS[station]).save_id(level) if station == &"packing" else level
		resumed = entries.get(station, {}).get("level", 0) == identity
	if not resumed and cleared == 0:
		return {}
	return {"station": station, "level": level, "kind": "resume" if resumed else "next", "label": "续玩第 %d 关" % level}

func scan_current(station: StringName, path: String) -> Dictionary:
	var details := {}
	var result := scan_station(station, path, details)
	_scan_details[station] = details
	return result


func scan_current_sliced(station: StringName, path: String, checkpoint: Callable, timing: Dictionary = {}) -> Dictionary:
	var started := Time.get_ticks_usec()
	var scan := _begin_scan(station, path)
	timing.catalogMs = (Time.get_ticks_usec() - started) / 1000.0
	timing.reads = {}
	timing.recordsMs = 0.0
	timing.maxRecordMs = 0.0
	if not scan.has("result"):
		var retained: Array[Resource] = []
		for dependency: String in SCAN_DEPENDENCIES.get(station, []):
			if not await checkpoint.call():
				return {}
			started = Time.get_ticks_usec()
			retained.append(load(dependency))
			timing.reads[dependency.get_file()] = (Time.get_ticks_usec() - started) / 1000.0
		if not await checkpoint.call():
			return {}
		started = Time.get_ticks_usec()
		_open_scan(scan)
		timing.reads[ATTEMPT_PATHS[station].get_file()] = (Time.get_ticks_usec() - started) / 1000.0
		scan.map_records = {}
	while not scan.has("result") and scan.index < scan.ids.size():
		if not await checkpoint.call():
			return {}
		started = Time.get_ticks_usec()
		_scan_record(scan)
		var elapsed := (Time.get_ticks_usec() - started) / 1000.0
		timing.recordsMs += elapsed
		timing.maxRecordMs = maxf(timing.maxRecordMs, elapsed)
	if not await checkpoint.call():
		return {}
	var details := {}
	var result := _finish_scan(scan, details)
	details.map_records = scan.get("map_records", {})
	_scan_details[station] = details
	return result


func map_progress(station: StringName, level: int, path: String) -> Dictionary:
	# No persistent trust or shared attempt. Verify against the bytes the
	# validator saw, including same-size edits and changes of save directory.
	var entry: Dictionary = _scan_details.get(station, {}).get("map_records", {}).get(level, {})
	if entry.is_empty() or entry.path != path or not FileAccess.file_exists(path):
		return {}
	return entry.duplicate() if FileAccess.get_sha256(path) == entry.sha256 else {}


static func map_snapshot(a: RefCounted, cleared: bool) -> Dictionary:
	# Hash the exact input the validator accepted, never a second file read.
	var hash := HashingContext.new()
	if a._disk_bytes.is_empty() or hash.start(HashingContext.HASH_SHA256) != OK or hash.update(a._disk_bytes) != OK:
		return {}
	return {"path": a._path, "sha256": hash.finish().hex_encode(), "started": a.started, "cleared": cleared}


func apply_attempt(station: StringName, level: int, attempt: RefCounted) -> Dictionary:
	if attempt == null or not attempt.save_ok:
		return {}
	# Merge only the exact state confirmed by the current save. A later failed
	# write or external byte change falls back to the existing read-only scan.
	var path: String = attempt._path
	if path.is_empty() or FileAccess.get_file_as_bytes(path) != attempt._disk_bytes:
		return {}
	if not _scan_details.has(station):
		return {}
	var details: Dictionary = _scan_details[station]
	if not details.has("ids") or not details.has("records"):
		return {}
	var records: Dictionary = details.records
	details.get("map_records", {}).erase(level)
	records[level] = _attempt_record(station, attempt)
	var damaged_ids: Dictionary = details.damaged_ids
	damaged_ids.erase(level) # A verified successful save revalidates this level only.
	return _summarize(details.ids, records, details.get("base_damaged", false), damaged_ids)


static func _summarize(ids: Array, records: Dictionary, base_damaged: bool, damaged_ids: Dictionary) -> Dictionary:
	var result := {"active": 0, "pending": 0, "next": 0, "saved": 0, "cleared_count": 0,
		"damaged": base_damaged or not damaged_ids.is_empty(), "available_count": ids.size()}
	for id: int in ids:
		var record: Dictionary = records.get(id, {})
		if record.get("cleared", false):
			result.cleared_count += 1
		elif result.next == 0:
			result.next = id
			result.saved = id if records.has(id) else 0
			if record.get("active", false):
				result.active = id
		if record.get("pending", false) and result.pending == 0:
			result.pending = id
	return result


static func _attempt_record(station: StringName, a: RefCounted) -> Dictionary:
	match station:
		&"packing":
			var script = load(ATTEMPT_PATHS[station])
			var initial = script.new("", int(a.level.id))
			return {"cleared": a.persisted_clear,
				"active": a.poses != initial.poses or a._cabin_turns != initial._cabin_turns or a.held_cabin != initial.held_cabin or not a.history.is_empty(),
				"pending": false}
		&"chart":
			var script = load(ATTEMPT_PATHS[station])
			var initial = script.new("", a.puzzle, "jigsaw:%02d" % int(str(a.puzzle.id).trim_prefix("J").to_int()))
			var played: bool = a.placed != initial.placed or a.turns != initial.turns
			for entry: Dictionary in a.history:
				played = played or entry.board.placed != initial.placed or entry.board.turns != initial.turns
			return {"cleared": a.persisted_clear, "active": played, "pending": a.completed and a.persisted_clear and not a.receipt_consumed}
		&"bridge":
			var initial: Dictionary = a._initial()
			var played: bool = a.poses != initial.poses or a.turns != initial.turns
			for entry: Dictionary in a.history:
				played = played or entry.board.poses != initial.poses or entry.board.turns != initial.turns
			return {"cleared": a.persisted_clear, "active": played, "pending": a.completed and a.first_clear and not a.receipt_consumed}
		&"convoy":
			var played: bool = a.tracks != a.level.initial
			for entry: Dictionary in a.history:
				played = played or entry.tracks != a.level.initial
			return {"cleared": a.route_cleared, "active": played, "pending": a.completed and a.first_clear and not a.receipt_consumed}
		&"signal":
			return {"cleared": a.persisted_clear, "active": not a._same_board(a.state, a._initial()) or not a.history.is_empty(),
				"pending": a.persisted_clear and not a.receipt_consumed}
	return {}


static func scan_station(station: StringName, path: String, details: Dictionary = {}) -> Dictionary:
	var scan := _begin_scan(station, path)
	if not scan.has("result"):
		_open_scan(scan)
	while not scan.has("result") and scan.index < scan.ids.size():
		_scan_record(scan)
	return _finish_scan(scan, details)


static func _begin_scan(station: StringName, path: String) -> Dictionary:
	var result := {"active": 0, "pending": 0, "next": 0, "saved": 0, "cleared_count": 0, "damaged": false}
	var scan := {"station": station, "path": path, "ids": [], "index": 0,
		"records": {}, "damaged_ids": {}, "base_damaged": false}
	if station not in STATIONS:
		scan.result = result
		return scan
	if station == &"packing":
		scan.rules = load("res://assets/packing-route/catalog.tres")
		result.available_count = scan.rules.data.boards.size()
	elif station == &"chart":
		scan.rules = load("res://assets/chart-play/catalog.tres")
	else:
		# Keep the catalog resident across open() calls during this scan only.
		scan.rules = load("res://assets/%s-play/levels.tres" % station)
	scan.ids = _station_ids(station, scan.rules)
	if not _has_save(station, path):
		result.next = 1
		scan.result = result
	return scan


static func _open_scan(scan: Dictionary) -> void:
	var station: StringName = scan.station
	var path: String = scan.path
	scan.script = load(ATTEMPT_PATHS[station])
	match station:
		&"packing":
			var file := ConfigFile.new()
			var status := ERR_FILE_NOT_FOUND if path.is_empty() else file.load(path)
			scan.file = file
			scan.status = status
			scan.found = false
			scan.base_damaged = status != OK and status != ERR_FILE_NOT_FOUND
		&"chart":
			scan.puzzles = {}
			for puzzle: Dictionary in scan.rules.data.puzzles.values():
				scan.puzzles[str(puzzle.id).trim_prefix("J").to_int()] = puzzle


static func _scan_record(scan: Dictionary) -> void:
	var id: int = scan.ids[scan.index]
	scan.index += 1
	var station: StringName = scan.station
	var script: Script = scan.script
	var path: String = scan.path
	var a: RefCounted
	match station:
		&"packing":
			if scan.status != OK or not scan.file.has_section(script._section(id)):
				return
			scan.found = true
			a = script.new("", id)
			if not a._restore(scan.file):
				scan.damaged_ids[id] = true
				return
		&"chart":
			var save_path := path.path_join("j%02d.cfg" % id)
			if path.is_empty() or not FileAccess.file_exists(save_path):
				return
			a = script.new(save_path, scan.puzzles[id], "jigsaw:%02d" % id)
			if a.recovered:
				scan.damaged_ids[id] = true
			if not a.started:
				return
		&"bridge", &"convoy":
			if path.is_empty() or not FileAccess.file_exists(path + (".b%02d.cfg" if station == &"bridge" else ".c%02d.cfg") % id):
				return
			a = script.open(path, id)
			var cleared: bool = a.route_cleared if station == &"convoy" else a.persisted_clear
			var damaged: bool = a.save_damaged if station == &"convoy" else a.recovered
			if damaged:
				scan.damaged_ids[id] = true
			if not a.started and not cleared:
				return
		&"signal":
			if not FileAccess.file_exists(path + ".s%02d.cfg" % id):
				return
			a = script.open(path, id)
			if a._read_only:
				scan.damaged_ids[id] = true
			if not a.started:
				return
	scan.records[id] = _attempt_record(station, a)
	if scan.has("map_records") and station in [&"signal", &"convoy"] and a.save_ok and not scan.records[id].pending:
		if station == &"convoy" and not a.can_release():
			return
		if not a.gesture.get("pending", {}).is_empty() or not a.gesture.get("authorization", {}).is_empty():
			return
		scan.map_records[id] = map_snapshot(a, scan.records[id].cleared)


static func _finish_scan(scan: Dictionary, details: Dictionary) -> Dictionary:
	if scan.has("found"):
		scan.base_damaged = scan.base_damaged or (scan.status == OK and not scan.found)
	_store_details(details, scan.ids, scan.records, scan.base_damaged, scan.damaged_ids)
	if scan.has("result"):
		return scan.result
	return _summarize(scan.ids, scan.records, scan.base_damaged, scan.damaged_ids)


static func _store_details(details: Dictionary, ids: Array, records: Dictionary, base_damaged: bool, damaged_ids: Dictionary) -> void:
	details.ids = ids.duplicate()
	details.records = records.duplicate(true)
	details.base_damaged = base_damaged
	details.damaged_ids = damaged_ids.duplicate()


static func _station_ids(station: StringName, rules: JSON) -> Array:
	var ids: Array = []
	var catalog: Dictionary = rules.data
	match station:
		&"packing":
			for board in catalog.get("boards", [catalog.p01]):
				ids.append(int(board.id))
		&"chart":
			for puzzle: Dictionary in catalog.puzzles.values():
				ids.append(str(puzzle.id).trim_prefix("J").to_int())
		&"bridge", &"convoy", &"signal":
			# These stations use contiguous IDs. No attempt or deep copy is needed to count them.
			ids.assign(range(1, catalog.levels.size() + 1))
	ids.sort()
	return ids


static func _has_save(station: StringName, path: String) -> bool:
	if path.is_empty():
		return false
	if station == &"packing":
		return FileAccess.file_exists(path)
	var directory := path if station == &"chart" else path.get_base_dir()
	var folder := DirAccess.open(directory)
	if folder == null:
		return false
	var prefix := "j" if station == &"chart" else path.get_file() + ({&"bridge": ".b", &"convoy": ".c", &"signal": ".s"}[station] as String)
	for file in folder.get_files():
		if file.begins_with(prefix) and file.ends_with(".cfg"):
			return true
	return false
