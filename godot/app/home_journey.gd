extends RefCounted
## Per-station evidence preserves continuation after Undo restores the initial
## board. Scans are read-only and may run one station per frame after Home.
const STATIONS := [&"packing", &"chart", &"bridge", &"convoy", &"signal"]
const SECTION := "journey"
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
	var identity: int = load("res://scenes/packing/packing_attempt.gd").save_id(level) if station == &"packing" else level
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
		var identity: int = load("res://scenes/packing/packing_attempt.gd").save_id(level) if station == &"packing" else level
		resumed = entries.get(station, {}).get("level", 0) == identity
	if not resumed and cleared == 0:
		return {}
	return {"station": station, "level": level, "kind": "resume" if resumed else "next", "label": "续玩第 %d 关" % level}

func scan_current(station: StringName, path: String) -> Dictionary:
	var details := {}
	var result := scan_station(station, path, details)
	_scan_details[station] = details
	return result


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
			var script = load("res://scenes/packing/packing_attempt.gd")
			var initial = script.new("", int(a.level.id))
			return {"cleared": a.persisted_clear,
				"active": a.poses != initial.poses or a._cabin_turns != initial._cabin_turns or a.held_cabin != initial.held_cabin or not a.history.is_empty(),
				"pending": false}
		&"chart":
			var script = load("res://scenes/star-chart-puzzle/chart_attempt.gd")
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
	var result := {"active": 0, "pending": 0, "next": 0, "saved": 0, "cleared_count": 0, "damaged": false}
	if station not in STATIONS:
		return result
	if station == &"packing":
		result.available_count = (load("res://assets/packing-route/catalog.tres") as JSON).data.boards.size()
	var records := {}
	var ids: Array = []
	var damaged_ids := {}
	var base_damaged := false
	if not _has_save(station, path):
		result.next = 1
		_store_details(details, _station_ids(station), records, false, damaged_ids)
		return result
	match station:
		&"packing":
			var script = load("res://scenes/packing/packing_attempt.gd")
			# Keep the resource alive while each attempt borrows its rule data.
			var rules := load("res://assets/packing-route/catalog.tres") as JSON
			var catalog: Dictionary = rules.data
			var file := ConfigFile.new()
			var status := ERR_FILE_NOT_FOUND if path.is_empty() else file.load(path)
			result.damaged = status != OK and status != ERR_FILE_NOT_FOUND
			base_damaged = result.damaged
			var found := false
			for board in catalog.get("boards", [catalog.p01]):
				var id := int(board.id)
				ids.append(id)
				if status != OK or not file.has_section(script._section(id)):
					continue
				found = true
				var a = script.new("", id)
				var initial: Array = a.poses.duplicate()
				var initial_turns: Array = a._cabin_turns.duplicate()
				var initial_held: int = a.held_cabin
				if not a._restore(file):
					result.damaged = true
					damaged_ids[id] = true
					continue
				records[id] = {"cleared": a.persisted_clear, "active": a.poses != initial or a._cabin_turns != initial_turns or a.held_cabin != initial_held or not a.history.is_empty(), "pending": false}
			base_damaged = base_damaged or (status == OK and not found)
			result.damaged = result.damaged or base_damaged
		&"chart":
			var script = load("res://scenes/star-chart-puzzle/chart_attempt.gd")
			var catalog: Dictionary = load("res://assets/chart-play/catalog.tres").data
			for puzzle: Dictionary in catalog.puzzles.values():
				var id := str(puzzle.id).trim_prefix("J").to_int()
				ids.append(id)
				var save_path := path.path_join("j%02d.cfg" % id)
				if path.is_empty() or not FileAccess.file_exists(save_path):
					continue
				var a = script.new(save_path, puzzle, "jigsaw:%02d" % id)
				result.damaged = result.damaged or a.recovered
				if a.recovered:
					damaged_ids[id] = true
				if not a.started:
					continue
				var initial = script.new("", puzzle, "jigsaw:%02d" % id)
				var played: bool = a.placed != initial.placed or a.turns != initial.turns
				for entry: Dictionary in a.history:
					played = played or entry.board.placed != initial.placed or entry.board.turns != initial.turns
				records[id] = {"cleared": a.persisted_clear, "active": played, "pending": a.completed and a.persisted_clear and not a.receipt_consumed}
		&"bridge", &"convoy":
			var script = load("res://scenes/bridge-workshop/bridge_attempt.gd" if station == &"bridge" else "res://scenes/starport-convoy/convoy_attempt.gd")
			for id in range(1, script.levels().size() + 1):
				ids.append(id)
				if path.is_empty() or not FileAccess.file_exists(path + (".b%02d.cfg" if station == &"bridge" else ".c%02d.cfg") % id):
					continue
				var a = script.open(path, id)
				var cleared: bool = a.route_cleared if station == &"convoy" else a.persisted_clear
				var damaged: bool = a.save_damaged if station == &"convoy" else a.recovered
				result.damaged = result.damaged or damaged
				if damaged:
					damaged_ids[id] = true
				if not a.started and not cleared:
					continue
				var played := false
				if station == &"bridge":
					var initial: Dictionary = a._initial()
					played = a.poses != initial.poses or a.turns != initial.turns
					for entry: Dictionary in a.history:
						played = played or entry.board.poses != initial.poses or entry.board.turns != initial.turns
				else:
					played = a.tracks != a.level.initial
					for entry: Dictionary in a.history:
						played = played or entry.tracks != a.level.initial
				records[id] = {"cleared": cleared, "active": played, "pending": a.completed and a.first_clear and not a.receipt_consumed}
		&"signal":
			var script = load("res://scenes/star-letter-weaving/signal_attempt.gd")
			for id in range(1, script.levels().size() + 1):
				ids.append(id)
				if not FileAccess.file_exists(path + ".s%02d.cfg" % id):
					continue
				var a = script.open(path, id)
				result.damaged = result.damaged or a._read_only
				if a._read_only:
					damaged_ids[id] = true
				if a.started:
					records[id] = {"cleared": a.persisted_clear, "active": not a._same_board(a.state, a._initial()) or not a.history.is_empty(), "pending": a.persisted_clear and not a.receipt_consumed}
	ids.sort()
	_store_details(details, ids, records, base_damaged, damaged_ids)
	return _summarize(ids, records, base_damaged, damaged_ids)


static func _store_details(details: Dictionary, ids: Array, records: Dictionary, base_damaged: bool, damaged_ids: Dictionary) -> void:
	details.ids = ids.duplicate()
	details.records = records.duplicate(true)
	details.base_damaged = base_damaged
	details.damaged_ids = damaged_ids.duplicate()


static func _station_ids(station: StringName) -> Array:
	var ids: Array = []
	match station:
		&"packing":
			var catalog: Dictionary = (load("res://assets/packing-route/catalog.tres") as JSON).data
			for board in catalog.get("boards", [catalog.p01]):
				ids.append(int(board.id))
		&"chart":
			var catalog: Dictionary = load("res://assets/chart-play/catalog.tres").data
			for puzzle: Dictionary in catalog.puzzles.values():
				ids.append(str(puzzle.id).trim_prefix("J").to_int())
		&"bridge", &"convoy":
			var script = load("res://scenes/bridge-workshop/bridge_attempt.gd" if station == &"bridge" else "res://scenes/starport-convoy/convoy_attempt.gd")
			ids.assign(range(1, script.levels().size() + 1))
		&"signal":
			var script = load("res://scenes/star-letter-weaving/signal_attempt.gd")
			ids.assign(range(1, script.levels().size() + 1))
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
