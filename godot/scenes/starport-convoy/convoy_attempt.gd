extends RefCounted

# Emitted only for durable mainline geometry edits or a first-clear receipt.
signal verified_play_saved

## Offline attempt. Only accepted edits enter history. A trial freezes the layout,
## and its last legal frame is acknowledged separately by playback.
const Model := preload("res://scenes/starport-convoy/convoy_model.gd")
const HISTORY_LIMIT := 200
const PLAYTEST_HINT_LIMIT := 3
# Earlier records tracked concrete help only. Silence about the first two layers is not zero.
const LEGACY_HINT_UNKNOWN := -1
const SECTION := "convoy_track_1"
# Retain the old rules solely to validate earned route progress. The edited tracks
# and receipt of this retired puzzle never become state of the replacement board.
const C33_REVISION_TWO := {
	"id": 33, "number": 33, "levelVersion": 1, "rulesVersion": "godot/source/starport-convoy/model.js@d7a53219",
	"revision": 2, "w": 7, "h": 6, "budget": 18,
	"ships": [{"id":"a","x":2,"y":2},{"id":"b","x":0,"y":1},{"id":"c","x":5,"y":1}],
	"order": ["b","a","c"], "blocks": [], "fixed": {"2,4":3}, "initial": {},
	"junctions": {"3,1":{"inputs":["N","W"],"output":"S"}, "3,4":{"inputs":["N","W"],"output":"E"}},
	"exit": {"x":6,"y":4},
}
var level: Dictionary
var tracks: Dictionary
var history: Array = []
var assisted := false
var hint_seen := 0
# Persisted coverage survives a normal cold resume; missing legacy coverage is unknown.
var hint_trusted := true
var ever_assisted := false
# Per-level playtest credits never belong to undo/restart history.
var playtest_hint_reveals: Array = []
var playtest_hint_blocked := false
var completed := false
var cleared := false
var persisted_clear: bool:
	get:
		return confirmed.get("cleared", false)
var route_cleared: bool:
	get:
		return persisted_clear or _previous_clear
var save_damaged: bool:
	get:
		return recovered and not _verified_revision_change
var _previous_clear := false
var _verified_revision_change := false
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
var _ownership_lost := false
var _simulation_ready := false
var _simulation_source: Dictionary = {}
var _simulation_cache: Dictionary = {}
var _witness_goal_known := false
var _witness_goal_ok := false


static func levels() -> Array:
	return preload("res://assets/convoy-play/levels.tres").data.levels.duplicate(true)


static func open(base_path: String, level_number: int = 1):
	return load("res://scenes/starport-convoy/convoy_attempt.gd").new(base_path, level_number)


static func read_progress(base_path: String) -> Dictionary:
	var result := {"cleared": PackedInt32Array(), "available": PackedInt32Array([1]), "resume_id": 0}
	var count: int = preload("res://assets/convoy-play/levels.tres").data.levels.size()
	for number in range(1, count + 1):
		var a = open(base_path, number)
		if a.route_cleared:
			result.cleared.append(number)
			if number < count:
				result.available.append(number + 1)
		elif a.started and result.resume_id == 0:
			result.resume_id = number
	return result


static func open_fixture(definition: Dictionary, base_path: String = ""):
	return load("res://scenes/starport-convoy/convoy_attempt.gd").new(base_path, int(definition.get("number", definition.id if definition.id is int else str(definition.id).get_slice(":", 1).to_int())), definition)


func _init(base_path: String = "", level_number: int = 1, definition: Dictionary = {}) -> void:
	var catalog: Array = preload("res://assets/convoy-play/levels.tres").data.levels
	assert(not definition.is_empty() or (level_number >= 1 and level_number <= catalog.size()))
	level = (catalog[level_number - 1] if definition.is_empty() else definition).duplicate(true)
	tracks = level.initial.duplicate()
	var signature_fields := [level.get("levelVersion", 1), level.rulesVersion, level.revision, level.id, level.w, level.h, level.ships, level.order, level.blocks, level.fixed, level.junctions, level.exit, level.initial, level.budget]
	if not level.get("stops", {}).is_empty():
		signature_fields.append(level.stops)
	_signature = var_to_str(signature_fields).sha256_text()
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
	if level.get("key") == "convoy:33" and level.revision == 3:
		var prior = open_fixture(C33_REVISION_TWO)
		_verified_revision_change = prior._load_path(original)
		if _verified_revision_change:
			_previous_clear = prior.persisted_clear
	for index in 16:
		var recovery := original + ".recovery" + (".%d" % index if index else "")
		if FileAccess.file_exists(recovery):
			if _load_path(recovery):
				_path = recovery
				_disk_bytes = FileAccess.get_file_as_bytes(_path)
				return
			_verified_revision_change = false # A malformed recovery file is separate damage.
		else:
			var restored := _load_path(original + ".confirmed")
			# A backup may predate a paid reveal. Never mint credits from lost evidence.
			playtest_hint_blocked = true
			# A backup write can fail independently after the main save succeeded.
			# An unfinished fallback cannot prove what the damaged newer file knew.
			if not completed and not _verified_revision_change:
				hint_trusted = false
				if not restored:
					hint_seen = LEGACY_HINT_UNKNOWN
				for entry in history:
					entry.hint_trusted = false
			_path = recovery
			return
	_path = ""
	save_ok = false
	_ownership_lost = true


func preview_stroke(cells: Array, erase: bool = false) -> Dictionary:
	if completed:
		return Model._reject(tracks, "complete", "伙伴们已经出发啦。")
	return Model.apply_stroke(level, tracks, cells, erase)


func _remember(action: Dictionary) -> void:
	history.append({"tracks": tracks.duplicate(), "action": action, "completed": completed, "assisted": assisted, "hint_seen": hint_seen, "hint_trusted": hint_trusted})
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
		hint_seen = int(entry.get("hint_seen", 3 if assisted else LEGACY_HINT_UNKNOWN))
		hint_trusted = bool(entry.get("hint_trusted", false))
		completed = entry.completed
	if completed:
		trial()
	save()
	return true


func restart() -> bool:
	if not restart_available():
		return false
	_remember({"restart": true})
	tracks = level.initial.duplicate()
	assisted = false
	hint_seen = 0
	hint_trusted = true
	completed = false
	last_trial = {}
	trial_tracks = {}
	started = true
	save()
	return true


func restart_available() -> bool:
	return can_restart() and (completed or tracks != level.initial or assisted or hint_seen != 0 or not hint_trusted or not last_trial.is_empty())


func can_restart() -> bool:
	# Keep every completed route intact until its receipt is durably consumed.
	return not completed or receipt_consumed


func _simulate_current() -> Dictionary:
	if not _simulation_ready or _simulation_source != tracks:
		_simulation_source = tracks.duplicate()
		_simulation_cache = Model.simulate(level, tracks)
		_simulation_ready = true
	return _simulation_cache


func trial() -> Dictionary:
	trial_tracks = tracks.duplicate()
	last_trial = _simulate_current().duplicate(true)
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
		first_outcome = {"completionId": completion_id, "tracks": tracks.duplicate(), "assisted": assisted, "hint_seen": hint_seen, "hint_trusted": hint_trusted}
	save()
	return true


func completion_receipt() -> Dictionary:
	if not completed or not persisted_clear or confirmed.get("id", "") != completion_id:
		return {}
	return {"station": "convoy", "levelId": "convoy:%02d" % level.id, "firstClear": first_clear and not receipt_consumed, "completionId": completion_id}


func consume_receipt(id: String) -> bool:
	if receipt_consumed or id != completion_id or completion_receipt().is_empty():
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
	var goal: Dictionary = level.get("hintTracks", {}).duplicate()
	if not _witness_goal_known:
		_witness_goal_known = true
		_witness_goal_ok = not goal.is_empty() and Model.simulate(level, goal).status == "success"
	if not _witness_goal_ok:
		return {}
	var board := tracks.duplicate()
	var first := {}
	for key in tracks:
		if (int(board.get(key, 0)) & ~int(goal.get(key, 0))) == 0:
			continue
		var cell := Vector2i(int(key.get_slice(",",0)), int(key.get_slice(",",1)))
		var remove := Model.apply_stroke(level, board, [cell], true)
		if not remove.ok:
			return {}
		if remove.changed and first.is_empty():
			first = {"cells": [[cell.x, cell.y]], "erase": true}
		board = remove.tracks
	for key in goal:
		var cell := Vector2i(int(key.get_slice(",",0)), int(key.get_slice(",",1)))
		for direction in 4:
			if not (int(goal[key]) & (1 << direction)):
				continue
			var neighbor: Vector2i = cell + Model.STEPS[direction]
			var pair := [[cell.x, cell.y], [neighbor.x, neighbor.y]]
			var draw := Model.apply_stroke(level, board, pair)
			if not draw.ok:
				return {}
			if draw.changed:
				if first.is_empty():
					first = {"cells": pair, "erase": false}
				board = draw.tracks
	return first if not first.is_empty() and Model.simulate(level, board).status == "success" else {}


func hint(layer: int) -> Dictionary:
	if not _has_save_ownership():
		return _hint_ownership_refusal()
	var facts := [hint_seen, assisted, ever_assisted, started]
	var info := _hint_info(layer)
	var shown := int(info.get("layer", 0))
	var charged := false
	if shown == 3 and playtest_hints_enabled():
		var key := var_to_str([info.cells, info.erase]).sha256_text()
		if not playtest_hint_reveals.has(key):
			if playtest_hints_remaining() == 0:
				return {"layer": 0, "cells": [], "erase": false, "text": "提示记录待确认，请先自己试试。" if playtest_hint_blocked else "本关免费提示已用完，接着试试吧。"}
			playtest_hint_reveals.append(key)
			charged = true
	var changed := shown > hint_seen or (shown == 3 and not assisted)
	hint_seen = maxi(hint_seen, shown)
	if shown == 3:
		assisted = true
		ever_assisted = true
	# Every concrete reveal needs a fresh successful save, even at the same depth.
	# Light clues stay usable through ordinary I/O refusal; their pending facts
	# remain in memory and are included in the next successful save.
	if changed or not save_ok or shown == 3:
		started = true
		if not save(true):
			var owned := _has_save_ownership()
			if shown == 3 or not owned:
				if charged:
					playtest_hint_reveals.pop_back()
				hint_seen = facts[0]
				assisted = facts[1]
				ever_assisted = facts[2]
				started = facts[3]
				if not owned:
					return _hint_ownership_refusal()
				return {"layer": 0, "cells": [], "erase": false, "retry_layer": 3, "text": "这一步还没存好。\n点「重试」，也可以继续铺轨。"}
	return info


func playtest_hints_enabled() -> bool:
	return bool(ProjectSettings.get_setting("playtest/three_free_hints", false))


func playtest_hints_remaining() -> int:
	return 0 if playtest_hint_blocked else maxi(0, PLAYTEST_HINT_LIMIT - playtest_hint_reveals.size())


func _hint_ownership_refusal() -> Dictionary:
	return {"layer": 0, "cells": [], "erase": false, "text": "这趟记录已变化，返回航线再进来查看提示。"}


func _has_save_ownership() -> bool:
	if _ownership_lost:
		save_ok = false
		return false
	if not _path.is_empty():
		var bytes := FileAccess.get_file_as_bytes(_path) if FileAccess.file_exists(_path) else PackedByteArray()
		if bytes != _disk_bytes:
			_ownership_lost = true
			save_ok = false
			return false
	return true


func _hint_info(layer: int) -> Dictionary:
	layer = clampi(layer, 1, 3)
	var sim := _simulate_current()
	if sim.status == "success":
		return {"layer": mini(layer, 2), "cells": [[level.exit.x, level.exit.y]], "erase": false, "text": "路线已经排好啦，点「试运行」看看吧。"}
	var opening: Array = level.get("hints", []) if tracks == level.initial and last_trial.is_empty() else []
	if opening.size() == 3 and layer < 3:
		return {"layer": layer, "cells": [], "erase": false, "text": opening[layer - 1]}
	var error: Dictionary = sim.error
	var issue: Array = error.cells.duplicate(true)
	if layer == 3:
		var step := _witness_step()
		if not step.is_empty():
			step.layer = 3
			step.text = "把标出的这格轨道拆掉试试。" if step.erase else "把标出的这两格连起来试试。"
			return step
		layer = 2
	var ids: Array = error.get("boats", [])
	var first := _boat_number(str(ids[0])) if not ids.is_empty() else "小车"
	var second := _boat_number(str(ids[1])) if ids.size() > 1 else "伙伴"
	var detail := "看看轨道在哪里断了。" if layer == 1 else "从断开的地方接着铺。"
	match error.kind:
		"collision":
			if error.get("attempts", []).any(func(step): return step.get("wait", false) and step.id in ids):
				detail = "前车停一拍，后车追上啦。" if layer == 1 else "让后车晚一拍到这里试试。"
				return {"layer": layer, "text": detail, "cells": issue, "erase": false}
			detail = "%s和%s都想走这格。" % [first, second] if layer == 1 else "让其中一辆多绕个弯试试。"
		"swap":
			detail = "%s和%s在这段路上面对面。" % [first, second] if layer == 1 else "给其中一辆换条路，别对着走。"
		"order":
			detail = "该%s进站，%s先到了。" % [first, second] if layer == 1 else "比较谁该提前，或让抢先的小车多绕一段。"
		"reverse":
			detail = "小车从箭头指着的那边进来了。" if layer == 1 else "这边只能出，换个入口接上。"
		"cycle":
			detail = "小车又绕回这里啦。" if layer == 1 else "拆开一处，把路拐向出口。"
	return {"layer": layer, "text": detail, "cells": issue, "erase": false}


static func _boat_number(id: String) -> String:
	var index := "abc".find(id)
	return ["①", "②", "③"][index] if index >= 0 else id


func _record() -> Dictionary:
	return {"version": 1, "signature": _signature, "revision": _revision + 1, "tracks": tracks.duplicate(), "history": history.duplicate(true), "truncated": _truncated, "completed": completed, "cleared": cleared, "assisted": assisted, "hint_seen": hint_seen, "hint_trusted": hint_trusted, "ever_assisted": ever_assisted, "playtest_hint_reveals": playtest_hint_reveals.duplicate(), "playtest_hint_blocked": playtest_hint_blocked, "first_clear": first_clear, "first_outcome": first_outcome.duplicate(true), "id": completion_id, "consumed": receipt_consumed, "victory": _victory.duplicate()}


func _valid_tracks(value: Variant) -> bool:
	return value is Dictionary and Model.validate_tracks(level, value).ok


func _valid_id(id: Variant) -> bool:
	var prefix := "convoy:%02d:" % level.id
	return id is String and id.begins_with(prefix) and id.length() == prefix.length() + 32 and id.substr(prefix.length()).is_valid_hex_number(false)


func _valid_record(value: Variant) -> bool:
	if not value is Dictionary or value.get("version") != 1 or value.get("signature") != _signature or not value.get("revision") is int or value.revision < 1:
		return false
	var reveals: Variant = value.get("playtest_hint_reveals", [])
	if not reveals is Array or reveals.size() > PLAYTEST_HINT_LIMIT or not value.get("playtest_hint_blocked", false) is bool:
		return false
	var seen := {}
	for key in reveals:
		if not key is String or key.length() != 64 or not key.is_valid_hex_number(false) or seen.has(key):
			return false
		seen[key] = true
	if value.has("hint_trusted") and not value.hint_trusted is bool:
		return false
	if value.has("hint_seen") and (not value.hint_seen is int or value.hint_seen < LEGACY_HINT_UNKNOWN or value.hint_seen > 3):
		return false
	for field in ["truncated", "completed", "cleared", "assisted", "ever_assisted", "first_clear", "consumed"]:
		if not value.get(field) is bool:
			return false
	if not _valid_tracks(value.get("tracks")) or not value.get("id") is String or not value.get("first_outcome") is Dictionary or not value.get("victory") is Dictionary or not value.get("history") is Array or value.history.size() > HISTORY_LIMIT:
		return false
	if value.cleared:
		var first: Dictionary = value.first_outcome
		if first.has("hint_trusted") and not first.hint_trusted is bool:
			return false
		if first.has("hint_seen") and (not first.hint_seen is int or first.hint_seen < LEGACY_HINT_UNKNOWN or first.hint_seen > 3):
			return false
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
		if entry.has("hint_trusted") and not entry.hint_trusted is bool:
			return false
		if entry.has("hint_seen") and (not entry.hint_seen is int or entry.hint_seen < LEGACY_HINT_UNKNOWN or entry.hint_seen > 3):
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
	hint_seen = int(value.get("hint_seen", 3 if assisted else LEGACY_HINT_UNKNOWN))
	# Preserve known new-format coverage across ordinary interrupted play.
	hint_trusted = bool(value.get("hint_trusted", false))
	ever_assisted = value.ever_assisted
	playtest_hint_reveals = value.get("playtest_hint_reveals", []).duplicate()
	playtest_hint_blocked = value.get("playtest_hint_blocked", false)
	first_clear = value.first_clear
	first_outcome = value.first_outcome
	completion_id = value.id
	receipt_consumed = value.consumed
	_victory = value.victory
	_revision = value.revision
	confirmed = value.duplicate(true)
	started = true
	if cleared and first_clear and not receipt_consumed and not completed:
		# Earlier clients allowed restart before signing the first receipt. Restore
		# that verified result and its edit prefix so the original ID can be signed.
		var boundary := -1
		for index in history.size():
			if history[index].completed and history[index].action == {"restart": true}:
				boundary = index
				break
		history = history.slice(0, boundary) if boundary >= 0 else []
		_truncated = _truncated or boundary < 0
		tracks = _victory.duplicate()
		assisted = first_outcome.assisted
		hint_seen = int(first_outcome.get("hint_seen", 3 if assisted else LEGACY_HINT_UNKNOWN))
		hint_trusted = bool(first_outcome.get("hint_trusted", false))
		completed = true
	if completed:
		trial()
	return true


func save(checkpoint := false) -> bool:
	if not _has_save_ownership():
		return false
	if _path.is_empty():
		if save_ok:
			confirmed = _record()
		return save_ok
	var file := ConfigFile.new()
	var record := _record()
	var meaningful := _journey_change(record)
	file.set_value(SECTION, "attempt", record)
	var temporary := _path + ".tmp"
	save_ok = file.save(temporary) == OK and WechatPlatform.rename(temporary, _path, checkpoint or completed or receipt_consumed) == OK
	if save_ok:
		var readback := ConfigFile.new()
		save_ok = readback.load(_path) == OK and readback.has_section_key(SECTION, "attempt") and readback.get_value(SECTION, "attempt") == record
	if save_ok:
		_revision += 1
		_disk_bytes = FileAccess.get_file_as_bytes(_path)
		confirmed = record.duplicate(true)
		var backup := _path + ".confirmed"
		if file.save(backup + ".tmp") == OK:
			WechatPlatform.rename(backup + ".tmp", backup, checkpoint or completed or receipt_consumed)
	elif FileAccess.file_exists(temporary):
		DirAccess.remove_absolute(temporary)
	if save_ok and meaningful:
		verified_play_saved.emit()
	return save_ok


func _journey_change(record: Dictionary) -> bool:
	if confirmed.get("cleared", false):
		return record.first_clear and record.consumed and not confirmed.consumed
	return record.cleared or confirmed.get("tracks", level.initial) != record.tracks
