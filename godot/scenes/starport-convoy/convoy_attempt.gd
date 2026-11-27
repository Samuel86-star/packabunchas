extends RefCounted

# Emitted only for durable non-replay geometry edits or a first-clear receipt.
signal verified_play_saved
## Offline attempt. Only accepted edits enter history. A trial freezes the layout,
## and its last legal frame is acknowledged separately by playback.
const Model := preload("res://scenes/starport-convoy/convoy_model.gd")
const HISTORY_LIMIT := 200
const SECTION := "convoy_track_1"
var level: Dictionary
var tracks: Dictionary
var history: Array = []
var assisted := false
var ever_assisted := false
var completed := false
var cleared := false
var started := false
var first_clear := false
var first_outcome := {}
var receipt_consumed := false
var completion_id := ""
var last_trial := {}
var trial_tracks := {}
var save_ok := true
var recovered := false
var confirmed := {}
var _path := ""
var _signature := ""
var _disk_bytes := PackedByteArray()
var _victory := {}
var _truncated := false
var _revision := 0


static func levels() -> Array:
	return preload("res://assets/convoy-play/levels.tres").data.levels.duplicate(true)


static func open(base_path: String, level_number: int = 1):
	return load("res://scenes/starport-convoy/convoy_attempt.gd").new(base_path, level_number)


static func read_progress(base_path: String) -> Dictionary:
	var result := {"cleared": PackedInt32Array(), "available": PackedInt32Array([1]), "resume_id": 0}
	var count: int = preload("res://assets/convoy-play/levels.tres").data.levels.size()
	for number in range(1, count + 1):
		var a = open(base_path, number)
		if a.cleared:
			result.cleared.append(number)
			if number < count:
				result.available.append(number + 1)
		elif a.started and result.resume_id == 0:
			result.resume_id = number
	return result


func _init(base_path: String = "", level_number: int = 1) -> void:
	var catalog: Array = preload("res://assets/convoy-play/levels.tres").data.levels
	assert(level_number >= 1 and level_number <= catalog.size())
	level = catalog[level_number - 1].duplicate(true)
	tracks = level.initial.duplicate()
	_signature = var_to_str([level.rulesVersion, level.revision, level.id, level.w, level.h, level.ships, level.order, level.blocks, level.fixed, level.junctions, level.exit, level.initial, level.budget]).sha256_text()
	if base_path.is_empty():
		return
	_path = base_path + ".c%02d.cfg" % level_number
	if not FileAccess.file_exists(_path):
		return
	if _load_path(_path):
		_disk_bytes = FileAccess.get_file_as_bytes(_path)
		return
	recovered = true
	var original := _path
	for index in 16:
		var recovery := original + ".recovery" + (".%d" % index if index else "")
		if FileAccess.file_exists(recovery):
			if _load_path(recovery):
				_path = recovery
				_disk_bytes = FileAccess.get_file_as_bytes(_path)
				return
		else:
			_load_path(original + ".confirmed")
			_path = recovery
			return
	_path = ""
	save_ok = false


func preview_stroke(cells: Array, erase: bool = false) -> Dictionary:
	if completed:
		return Model._reject(tracks, "complete", "本次编队已启航")
	return Model.apply_stroke(level, tracks, cells, erase)


func _remember(action: Dictionary) -> void:
	history.append({"tracks": tracks.duplicate(), "action": action, "completed": completed, "assisted": assisted})
	if history.size() > HISTORY_LIMIT:
		history.pop_front()
		_truncated = true


func apply_stroke(cells: Array, erase: bool = false) -> Dictionary:
	var change := preview_stroke(cells, erase)
	if change.ok and change.changed:
		_remember({"cells": cells.duplicate(true), "erase": erase})
		tracks = change.tracks.duplicate()
		started = true
		save()
	return change


func undo() -> bool:
	if completed or history.is_empty():
		return false
	var entry: Dictionary = history.pop_back()
	tracks = entry.tracks.duplicate()
	if entry.action.has("restart"):
		assisted = entry.assisted
		completed = entry.completed
	if completed:
		trial()
	save()
	return true


func restart() -> bool:
	if not completed and tracks == level.initial and not assisted and last_trial.is_empty():
		return false
	_remember({"restart": true})
	tracks = level.initial.duplicate()
	assisted = false
	completed = false
	last_trial = {}
	trial_tracks = {}
	started = true
	save()
	return true


func trial() -> Dictionary:
	trial_tracks = tracks.duplicate()
	last_trial = Model.simulate(level, trial_tracks)
	return last_trial.duplicate(true)


func finish_trial() -> bool:
	if completed:
		if not save_ok:
			save()
		return true
	if last_trial.get("status") != "success" or trial_tracks != tracks:
		return false
	completed = true
	first_clear = not cleared
	cleared = true
	started = true
	completion_id = "convoy:%02d:%s" % [level.id, Crypto.new().generate_random_bytes(16).hex_encode()]
	receipt_consumed = false
	_victory = tracks.duplicate()
	if first_clear:
		first_outcome = {"completionId": completion_id, "tracks": tracks.duplicate(), "assisted": assisted}
	save()
	return true


func completion_receipt() -> Dictionary:
	if not completed:
		return {}
	return {"station": "convoy", "levelId": "convoy:%02d" % level.id, "firstClear": first_clear and not receipt_consumed, "completionId": completion_id}


func consume_receipt(id: String) -> bool:
	if not completed or id != completion_id or receipt_consumed:
		return false
	receipt_consumed = true
	if not save():
		receipt_consumed = false
		return false
	return true


# Build a constructive repair from the current board to a known valid witness.
# Share only its first local edit, and only after the resulting route has been
# verified all the way to an actual legal finish.
func _witness_step() -> Dictionary:
	var goal: Dictionary = level.initial.duplicate()
	for path in level.solution:
		var stroke := Model.apply_stroke(level, goal, path)
		if not stroke.ok:
			return {}
		goal = stroke.tracks
	var board := tracks.duplicate()
	var first := {}
	for key in tracks:
		if (int(board.get(key, 0)) & ~int(goal.get(key, 0))) == 0:
			continue
		var parts: PackedStringArray = key.split(",")
		var p := Vector2i(int(parts[0]), int(parts[1]))
		var targets: Array = [p]
		if Model._terminal(level, p):
			targets.clear()
			for d in 4:
				if int(board[key]) & (1 << d):
					targets.append(p + Model.STEPS[d])
		for cell: Vector2i in targets:
			var remove := Model.apply_stroke(level, board, [cell], true)
			if not remove.ok or not remove.changed:
				return {}
			if first.is_empty():
				first = {"cells": [[cell.x, cell.y]], "erase": true}
			board = remove.tracks
	for path in level.solution:
		for index in range(1, path.size()):
			var pair: Array = [path[index - 1], path[index]]
			var draw := Model.apply_stroke(level, board, pair)
			if not draw.ok:
				return {}
			if draw.changed:
				if first.is_empty():
					first = {"cells": pair.duplicate(true), "erase": false}
				board = draw.tracks
	return first if not first.is_empty() and Model.simulate(level, board).status == "success" else {}


func hint(layer: int) -> Dictionary:
	layer = clampi(layer, 1, 3)
	var sim := Model.simulate(level, tracks)
	if sim.status == "success":
		return {"layer": mini(layer, 2), "cells": [[level.exit.x, level.exit.y]], "erase": false, "text": "所有艇的归队顺序已经吻合，可以试运行。"}
	var error: Dictionary = sim.error
	var issue: Array = error.cells.duplicate(true)
	if layer == 3:
		var step := _witness_step()
		if not step.is_empty():
			assisted = true
			ever_assisted = true
			started = true
			save()
			var from: Array = step.cells[0]
			var to: Array = step.cells.back()
			step.layer = 3
			step.text = "试试拆掉第%d列第%d行的一格轨。" % [from[0] + 1, from[1] + 1] if step.erase else "试着把第%d列%d行接到第%d列%d行。" % [from[0] + 1, from[1] + 1, to[0] + 1, to[1] + 1]
			return step
		layer = 2
	var focus: Array = issue[0] if not issue.is_empty() else [level.exit.x, level.exit.y]
	var label := "第%d列第%d行" % [focus[0] + 1, focus[1] + 1]
	var detail := "看看%s的端口和来路。" % label
	if layer == 2:
		match error.kind:
			"reverse": detail = "%s是单向汇口，须从两支入口驶入。" % label
			"order": detail = "第%d拍有艇抢先进%s的出口，比比各艇到汇口前的路程。" % [error.tick, label]
			"collision", "swap": detail = "第%d拍两艇在%s相遇，比比两段来路的长度。" % [error.tick, label]
			"cycle": detail = "%s的来路重复出现，车会沿轨绕回。" % label
			_: detail = "第%d拍在%s断开，留意轨道两格相对的接口。" % [error.tick, label]
	return {"layer": layer, "text": detail, "cells": issue, "erase": false}


func _record() -> Dictionary:
	return {"version": 1, "signature": _signature, "revision": _revision + 1, "tracks": tracks.duplicate(), "history": history.duplicate(true), "truncated": _truncated, "completed": completed, "cleared": cleared, "assisted": assisted, "ever_assisted": ever_assisted, "first_clear": first_clear, "first_outcome": first_outcome.duplicate(true), "id": completion_id, "consumed": receipt_consumed, "victory": _victory.duplicate()}


func _valid_tracks(value: Variant) -> bool:
	return value is Dictionary and Model.validate_tracks(level, value).ok


func _valid_id(id: Variant) -> bool:
	var prefix := "convoy:%02d:" % level.id
	return id is String and id.begins_with(prefix) and id.length() == prefix.length() + 32 and id.substr(prefix.length()).is_valid_hex_number(false)


func _valid_record(value: Variant) -> bool:
	if not value is Dictionary or value.get("version") != 1 or value.get("signature") != _signature or not value.get("revision") is int or value.revision < 1:
		return false
	for field in ["truncated", "completed", "cleared", "assisted", "ever_assisted", "first_clear", "consumed"]:
		if not value.get(field) is bool:
			return false
	if not _valid_tracks(value.get("tracks")) or not value.get("id") is String or not value.get("first_outcome") is Dictionary or not value.get("victory") is Dictionary or not value.get("history") is Array or value.history.size() > HISTORY_LIMIT:
		return false
	if value.cleared:
		var first: Dictionary = value.first_outcome
		if not _valid_id(value.id) or not _valid_id(first.get("completionId")) or not first.get("assisted") is bool or not _valid_tracks(first.get("tracks")):
			return false
		if not _valid_tracks(value.victory) or Model.simulate(level, value.victory).status != "success":
			return false
		if (first.assisted and not value.ever_assisted) or (value.first_clear != (first.completionId == value.id)):
			return false
		if value.completed and value.first_clear and first.assisted != value.assisted:
			return false
		if first.tracks != value.victory and (value.first_clear or Model.simulate(level, first.tracks).status != "success"):
			return false
	elif value.completed or value.first_clear or value.consumed or not value.id.is_empty() or not value.victory.is_empty() or not value.first_outcome.is_empty():
		return false
	if (value.completed and value.tracks != value.victory) or (value.assisted and not value.ever_assisted):
		return false
	var previous: Dictionary = level.initial
	for i in value.history.size():
		var entry: Variant = value.history[i]
		if not entry is Dictionary or not _valid_tracks(entry.get("tracks")) or not entry.get("completed") is bool or not entry.get("assisted") is bool or not entry.get("action") is Dictionary:
			return false
		if (entry.assisted and not value.ever_assisted) or ((i > 0 or not value.truncated) and entry.tracks != previous):
			return false
		var action: Dictionary = entry.action
		if action == {"restart": true}:
			if entry.completed and (not value.cleared or Model.simulate(level, entry.tracks).status != "success"):
				return false
			previous = level.initial
		else:
			if entry.completed or not action.get("cells") is Array or not action.get("erase") is bool:
				return false
			var change := Model.apply_stroke(level, entry.tracks, action.cells, action.erase)
			if not change.ok or not change.changed:
				return false
			previous = change.tracks
	return value.tracks == previous or (value.truncated and value.history.is_empty())


func _load_path(path: String) -> bool:
	if not FileAccess.file_exists(path):
		return false
	var file := ConfigFile.new()
	if file.load(path) != OK or not file.has_section_key(SECTION, "attempt"):
		return false
	var value: Variant = file.get_value(SECTION, "attempt")
	if not _valid_record(value):
		return false
	tracks = value.tracks
	history = value.history
	_truncated = value.truncated
	completed = value.completed
	cleared = value.cleared
	assisted = value.assisted
	ever_assisted = value.ever_assisted
	first_clear = value.first_clear
	first_outcome = value.first_outcome
	completion_id = value.id
	receipt_consumed = value.consumed
	_victory = value.victory
	_revision = value.revision
	confirmed = value.duplicate(true)
	started = true
	if completed:
		trial()
	return true


func save() -> bool:
	if _path.is_empty():
		return save_ok
	var bytes := FileAccess.get_file_as_bytes(_path) if FileAccess.file_exists(_path) else PackedByteArray()
	if bytes != _disk_bytes:
		save_ok = false
		return false
	var file := ConfigFile.new()
	var record := _record()
	var meaningful := _journey_change(record)
	file.set_value(SECTION, "attempt", record)
	var temporary := _path + ".tmp"
	save_ok = file.save(temporary) == OK and DirAccess.rename_absolute(temporary, _path) == OK
	if save_ok:
		var readback := ConfigFile.new()
		save_ok = readback.load(_path) == OK and readback.has_section_key(SECTION, "attempt") and readback.get_value(SECTION, "attempt") == record
	if save_ok:
		_revision += 1
		_disk_bytes = FileAccess.get_file_as_bytes(_path)
		confirmed = record.duplicate(true)
		var backup := _path + ".confirmed"
		if file.save(backup + ".tmp") == OK:
			DirAccess.rename_absolute(backup + ".tmp", backup)
	elif FileAccess.file_exists(temporary):
		DirAccess.remove_absolute(temporary)
	if save_ok and meaningful:
		verified_play_saved.emit()
	return save_ok


func _journey_change(record: Dictionary) -> bool:
	if confirmed.get("cleared", false):
		return record.first_clear and record.consumed and not confirmed.consumed
	return record.cleared or confirmed.get("tracks", level.initial) != record.tracks
