extends RefCounted
## Cross-station order contains only confirmed play, never map visits. Scans are
## read-only and may be scheduled one station per frame after Home is visible.
const STATIONS := [&"packing", &"chart", &"bridge", &"convoy", &"signal"]
const SECTION := "journey"
var sequence := 0
var entries: Dictionary = {}
var damaged := false
var _path := ""
var _disk_bytes := PackedByteArray()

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
	sequence = record.sequence
	entries = record.entries.duplicate(true)

func _valid(value: Variant) -> bool:
	if not value is Dictionary or value.size() != 3 or value.get("version") != 1 or not value.get("sequence") is int or value.sequence < 0 or not value.get("entries") is Dictionary:
		return false
	var seen := {}
	var latest := 0
	for station in value.entries:
		var entry: Variant = value.entries[station]
		if station not in STATIONS or not entry is Dictionary or entry.size() != 2 or not entry.get("level") is int or entry.level < 1 or not entry.get("sequence") is int or entry.sequence < 1 or entry.sequence > value.sequence or seen.has(entry.sequence):
			return false
		seen[entry.sequence] = true
		latest = maxi(latest, entry.sequence)
	return latest == value.sequence

func record_play(station: StringName, level: int) -> bool:
	if _path.is_empty() or damaged or station not in STATIONS or level < 1 or sequence == 9223372036854775807:
		return false
	var current := FileAccess.get_file_as_bytes(_path) if FileAccess.file_exists(_path) else PackedByteArray()
	if current != _disk_bytes:
		return false
	var next := entries.duplicate(true)
	next[station] = {"sequence": sequence + 1, "level": level}
	var record := {"version": 1, "sequence": sequence + 1, "entries": next}
	var file := ConfigFile.new()
	file.set_value(SECTION, "record", record)
	var temp := _path + ".tmp"
	if file.save(temp) != OK or DirAccess.rename_absolute(temp, _path) != OK:
		if FileAccess.file_exists(temp):
			DirAccess.remove_absolute(temp)
		return false
	var readback := ConfigFile.new()
	if readback.load(_path) != OK or readback.get_value(SECTION, "record", null) != record:
		return false
	_disk_bytes = FileAccess.get_file_as_bytes(_path)
	sequence += 1
	entries = next
	return true

func resolve(summaries: Dictionary) -> Dictionary:
	var recent := STATIONS.duplicate()
	recent.sort_custom(func(a, b): return int(entries.get(a, {}).get("sequence", 0)) > int(entries.get(b, {}).get("sequence", 0)))
	for station in recent:
		if not entries.has(station):
			continue
		var choice := _candidate(station, summaries.get(station, {}))
		if not choice.is_empty():
			return choice
	# Stable legacy fallback: a recoverable result is as actionable as a board.
	for station in STATIONS:
		var summary: Dictionary = summaries.get(station, {})
		if summary.get("active", 0) > 0 or summary.get("pending", 0) > 0:
			return _candidate(station, summary)
	for station in STATIONS:
		var choice := _candidate(station, summaries.get(station, {}))
		if not choice.is_empty():
			return choice
	var clean := not damaged and entries.is_empty() and summaries.size() == STATIONS.size()
	for summary: Dictionary in summaries.values():
		clean = clean and not summary.get("damaged", false) and summary.get("cleared_count", 0) == 0
	return {"station": &"packing", "level": 1, "kind": "recommend", "label": "推荐"} if clean else {"station": &"", "level": 0, "kind": "none", "label": ""}

func _candidate(station: StringName, summary: Dictionary) -> Dictionary:
	var level := int(summary.get("pending", 0))
	var kind := "pending"
	if level == 0:
		level = int(summary.get("active", 0))
		kind = "resume"
	# Undo may legitimately return to the initial board. Only a confirmed order
	# entry distinguishes that save from selection/camera-only legacy records.
	var saved := int(summary.get("saved", 0))
	if level == 0 and saved > 0 and entries.get(station, {}).get("level", 0) == saved:
		level = saved
		kind = "resume"
	if level == 0 and summary.get("cleared_count", 0) > 0:
		level = int(summary.get("next", 0))
		kind = "next"
	return {} if level == 0 else {"station": station, "level": level, "kind": kind, "label": "续玩第 %d 关" % level}

static func scan_station(station: StringName, path: String) -> Dictionary:
	var result := {"active": 0, "pending": 0, "next": 0, "saved": 0, "cleared_count": 0, "damaged": false}
	if station not in STATIONS:
		return result
	if not _has_save(station, path):
		result.next = 1
		return result
	var records := {}
	var ids: Array = []
	match station:
		&"packing":
			var script = load("res://scenes/packing/packing_attempt.gd")
			var catalog: Dictionary = load("res://assets/packing-route/catalog.tres").data
			var file := ConfigFile.new()
			var status := ERR_FILE_NOT_FOUND if path.is_empty() else file.load(path)
			result.damaged = status != OK and status != ERR_FILE_NOT_FOUND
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
					continue
				records[id] = {"cleared": a.cleared, "active": a.poses != initial or a._cabin_turns != initial_turns or a.held_cabin != initial_held or not a.history.is_empty(), "pending": false}
			result.damaged = result.damaged or (status == OK and not found)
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
				if not a.started:
					continue
				var initial = script.new("", puzzle, "jigsaw:%02d" % id)
				var played: bool = a.placed != initial.placed or a.turns != initial.turns
				for entry: Dictionary in a.history:
					played = played or entry.board.placed != initial.placed or entry.board.turns != initial.turns
				records[id] = {"cleared": a.cleared, "active": played, "pending": a.completed and a.first_clear and not a.receipt_consumed}
		&"bridge", &"convoy":
			var script = load("res://scenes/bridge-workshop/bridge_attempt.gd" if station == &"bridge" else "res://scenes/starport-convoy/convoy_attempt.gd")
			for id in range(1, script.levels().size() + 1):
				ids.append(id)
				if path.is_empty() or not FileAccess.file_exists(path + (".b%02d.cfg" if station == &"bridge" else ".c%02d.cfg") % id):
					continue
				var a = script.open(path, id)
				result.damaged = result.damaged or a.recovered
				if not a.started:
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
				records[id] = {"cleared": a.cleared, "active": played, "pending": a.completed and a.first_clear and not a.receipt_consumed}
		&"signal":
			var script = load("res://scenes/star-letter-weaving/signal_attempt.gd")
			ids.append(1)
			if not path.is_empty() and FileAccess.file_exists(path):
				var file := ConfigFile.new()
				if file.load(path) != OK or not file.has_section_key(script.SECTION, "attempt"):
					result.damaged = true
					result.next = 1
					return result
				var a = script.new(path, load("res://assets/signal-play/s01.tres").data)
				result.damaged = a._read_only
				if a.started:
					records[1] = {"cleared": a.cleared, "active": not a._same_board(a.state, a._initial()) or not a.history.is_empty(), "pending": a.cleared and not a.receipt_consumed}
	ids.sort()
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


static func _has_save(station: StringName, path: String) -> bool:
	if path.is_empty():
		return false
	if station in [&"packing", &"signal"]:
		return FileAccess.file_exists(path)
	var directory := path if station == &"chart" else path.get_base_dir()
	var folder := DirAccess.open(directory)
	if folder == null:
		return false
	var prefix := "j" if station == &"chart" else path.get_file() + (".b" if station == &"bridge" else ".c")
	for file in folder.get_files():
		if file.begins_with(prefix) and file.ends_with(".cfg"):
			return true
	return false
