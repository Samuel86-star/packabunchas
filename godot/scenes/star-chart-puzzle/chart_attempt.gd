extends RefCounted

# Emitted only for durable non-replay geometry edits or a first-clear receipt.
signal verified_play_saved
## Deterministic chart session. Screen owns gestures/overlays; this model owns
## committed placements, complete undo snapshots and isolated local persistence.

const SECTION := "chart"
const HISTORY_LIMIT := 100
var puzzle: Dictionary = {}
var level_id := ""
var placed: Array[String] = []
var turns: Dictionary = {}
var page := 1
var selected := ""
var hint: Dictionary = {}
var history: Array = []
var completed := false
var cleared := false
var first_clear := false
var assisted := false
var hint_reveal_count := 0
var receipt_consumed := false
var completion_id := ""
var save_ok := true
var recovered := false
var started := false
var drag_active := false
var obscured := false
var confirmed: Dictionary = {}
var _path := ""
var _signature := ""
var _disk_bytes := PackedByteArray()
var _revision := 0
var _revealed_keys: Array = []


func _init(path: String = "", catalog: Dictionary = {}, id: String = "") -> void:
	if not catalog.is_empty():
		configure(catalog, id if not id.is_empty() else str(catalog.id), path)


func configure(catalog: Dictionary, id: String, save_path: String = "") -> void:
	puzzle = catalog.duplicate(true)
	level_id = id
	_path = save_path
	_signature = var_to_str([puzzle.get("version", ""), puzzle.id, puzzle.rows, puzzle.cols, puzzle.preset, puzzle.trayOrder, puzzle.pieces]).sha256_text()
	cleared = false
	first_clear = false
	assisted = false
	hint_reveal_count = 0
	receipt_consumed = false
	completion_id = ""
	save_ok = true
	recovered = false
	started = false
	_revision = 0
	_revealed_keys.clear()
	history.clear()
	confirmed.clear()
	_reset_board()
	if _path.is_empty():
		return
	if not FileAccess.file_exists(_path):
		_disk_bytes = PackedByteArray()
		return
	if _load_path(_path):
		_disk_bytes = FileAccess.get_file_as_bytes(_path)
		return
	# Never overwrite the damaged bytes. Resume a valid independent branch,
	# otherwise recover the last confirmed snapshot and start a new branch.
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
			_disk_bytes = PackedByteArray()
			return
	_path = ""
	save_ok = false


func _reset_board() -> void:
	placed.assign(puzzle.preset)
	turns.clear()
	for value in puzzle.pieces:
		turns[value.id] = 0 if value.id in placed else posmod(int(value.initialTurn), 4)
	page = 1
	selected = ""
	hint.clear()
	completed = placed.size() == puzzle.pieces.size()
	drag_active = false
	obscured = false


func piece(id: String) -> Dictionary:
	for value in puzzle.pieces:
		if value.id == id:
			return value
	return {}


func candidates() -> Array[String]:
	var result: Array[String] = []
	for id in puzzle.trayOrder:
		if id not in placed:
			result.append(id)
	return result


func page_count() -> int:
	return maxi(1, ceili(candidates().size() / 3.0))


func page_pieces(page_number: int = 0) -> Array[String]:
	var actual := page if page_number == 0 else page_number
	if actual < 1 or actual > page_count():
		return []
	return candidates().slice((actual - 1) * 3, actual * 3)


func _editable() -> bool:
	return not completed and not drag_active and not obscured


func select(id: String) -> bool:
	if not _editable() or id not in page_pieces():
		return false
	if hint.get("target", "") != id:
		hint.clear()
	selected = id
	save()
	return true


func clear_selection() -> void:
	if not _editable():
		return
	selected = ""
	hint.clear()
	save()


func rotate() -> bool:
	if not _editable() or selected not in page_pieces():
		return false
	var keep: bool = hint_visible() and hint.get("target", "") == selected
	turns[selected] = (int(turns[selected]) + 1) % 4
	if not keep:
		hint.clear()
	elif _hint_key() not in _revealed_keys:
		_revealed_keys.append(_hint_key())
	save()
	return true


func change_page(page_number: int) -> bool:
	if not _editable() or page_number == page or page_number < 1 or page_number > page_count():
		return false
	page = page_number
	selected = ""
	save()
	return true


func release_piece(id: String, row: int = -1, col: int = -1) -> Dictionary:
	var result := {"ok": false, "reason": "unavailable", "firstClear": false, "completionId": completion_id}
	if completed or obscured or id not in page_pieces():
		return result
	# The screen may release its active drag. No other action can mutate while held.
	drag_active = false
	if hint.get("target", "") != id:
		hint.clear()
	selected = id
	if row < 0 or col < 0 or row >= int(puzzle.rows) or col >= int(puzzle.cols):
		result.reason = "outside"
		return result
	for fixed in placed:
		var occupant := piece(fixed)
		if int(occupant.row) == row and int(occupant.col) == col:
			result.reason = "occupied"
			return result
	var target := piece(id)
	if int(target.row) != row or int(target.col) != col:
		result.reason = "wrong-slot"
		return result
	if turns[id] != 0:
		result.reason = "wrong-turn"
		return result
	_push_history("place")
	placed.append(id)
	selected = ""
	hint.clear()
	page = mini(page, page_count())
	completed = placed.size() == puzzle.pieces.size()
	started = true
	if completed:
		first_clear = not cleared
		cleared = true
		completion_id = level_id + ":" + Crypto.new().generate_random_bytes(16).hex_encode()
		receipt_consumed = false
		result.firstClear = first_clear
		result.completionId = completion_id
	save()
	result.ok = true
	result.reason = "valid"
	return result


func _board() -> Dictionary:
	return {"placed": placed.duplicate(), "turns": turns.duplicate(), "page": page, "selected": selected}


func _apply_board(board: Dictionary) -> void:
	placed.assign(board.placed)
	turns = board.turns.duplicate()
	page = board.page
	selected = board.selected
	completed = placed.size() == puzzle.pieces.size()
	hint.clear()


func _push_history(kind: String) -> void:
	var entry := {"kind": kind, "board": _board()}
	if kind == "restart":
		entry["completion"] = {"id": completion_id, "consumed": receipt_consumed, "first_clear": first_clear}
	history.append(entry)
	if history.size() > HISTORY_LIMIT:
		history.pop_front()


func undo() -> bool:
	if not _editable() or history.is_empty():
		return false
	var entry: Dictionary = history.pop_back()
	_apply_board(entry.board)
	first_clear = false
	if entry.kind == "restart":
		completion_id = entry.completion.id
		receipt_consumed = entry.completion.consumed
		first_clear = entry.completion.first_clear
	save()
	return true


func restart() -> void:
	if drag_active or obscured:
		return
	_push_history("restart")
	_reset_board()
	first_clear = false
	started = true
	save()


func advance_hint() -> Dictionary:
	if not _editable():
		return hint.duplicate(true)
	if hint.is_empty():
		var target := selected
		if target.is_empty():
			for id in puzzle.hintOrder:
				if id not in placed:
					target = id
					break
		if target.is_empty():
			return {}
		hint = {"target": target, "layer": 1, "expanded": true, "revealed": false}
	elif not hint.expanded:
		hint.expanded = true
	else:
		hint.layer = mini(3, int(hint.layer) + 1)
	return hint.duplicate(true)


func collapse_hint() -> void:
	if not hint.is_empty():
		hint.expanded = false


func hint_page() -> int:
	var index := candidates().find(hint.get("target", ""))
	return 0 if index < 0 else floori(index / 3.0) + 1


func reveal_hint() -> bool:
	if not _editable() or hint.get("layer", 0) != 3 or hint_page() != page:
		return false
	var previous_assisted := assisted
	var previous_keys := _revealed_keys.duplicate()
	var previous_count := hint_reveal_count
	assisted = true
	if _hint_key() not in _revealed_keys:
		_revealed_keys.append(_hint_key())
		hint_reveal_count += 1
	# Facts must be durable before answer marks become readable. A failed save
	# never auto-reveals on recovery; the player explicitly requests it again.
	if not save():
		assisted = previous_assisted
		_revealed_keys = previous_keys
		hint_reveal_count = previous_count
		hint.revealed = false
		selected = ""
		return false
	hint.revealed = true
	hint.expanded = true
	selected = hint.target
	return true


func hint_visible() -> bool:
	return not hint.is_empty() and hint.get("revealed", false) and hint_page() == page and not drag_active and not obscured and save_ok and not completed


func hint_answer() -> Dictionary:
	if not hint_visible():
		return {}
	var target := piece(hint.target)
	return {"id": target.id, "row": int(target.row), "col": int(target.col), "turn": 0, "remainingTurns": posmod(-int(turns[target.id]), 4)}


func _hint_key() -> String:
	var ids := turns.keys()
	ids.sort()
	var orientations: Array = []
	for id in ids:
		orientations.append([id, turns[id]])
	var fixed := placed.duplicate()
	fixed.sort()
	return var_to_str([_signature, fixed, orientations, hint.get("target", "")]).sha256_text()


func completion_receipt() -> Dictionary:
	if not completed or not cleared:
		return {}
	return {"station": "chart", "levelId": level_id, "firstClear": first_clear and not receipt_consumed, "completionId": completion_id}


func consume_receipt(id: String) -> bool:
	if id.is_empty() or id != completion_id or receipt_consumed or not completed:
		return false
	receipt_consumed = true
	if not save():
		receipt_consumed = false
		return false
	return true


func _valid_board(value: Variant) -> bool:
	if not value is Dictionary or value.size() != 4 or not value.get("placed") is Array or not value.get("turns") is Dictionary or not value.get("page") is int or not value.get("selected") is String:
		return false
	var seen := {}
	for id in value.placed:
		if not id is String or piece(id).is_empty() or seen.has(id):
			return false
		seen[id] = true
	for id in puzzle.preset:
		if id not in value.placed:
			return false
	if value.turns.size() != puzzle.pieces.size():
		return false
	for target in puzzle.pieces:
		var turn = value.turns.get(target.id)
		if not turn is int or turn < 0 or turn > 3 or (target.id in value.placed and turn != 0):
			return false
	var available: Array = puzzle.trayOrder.filter(func(id): return id not in value.placed)
	if value.page < 1 or value.page > maxi(1, ceili(available.size() / 3.0)):
		return false
	return value.selected.is_empty() or value.selected in available.slice((value.page - 1) * 3, value.page * 3)


func _record() -> Dictionary:
	return {"version": 1, "signature": _signature, "levelId": level_id, "revision": _revision + 1, "board": _board(), "history": history, "cleared": cleared, "first_clear": first_clear, "assisted": assisted, "completion_id": completion_id, "receipt_consumed": receipt_consumed, "revealed_keys": _revealed_keys, "hint_reveal_count": hint_reveal_count}


func _restore(value: Variant) -> bool:
	if not value is Dictionary or value.get("version") != 1 or value.get("signature") != _signature or value.get("levelId") != level_id or not _valid_board(value.get("board")):
		return false
	if not value.get("revision") is int or value.revision < 1 or not value.get("history") is Array or value.history.size() > HISTORY_LIMIT:
		return false
	for key in ["cleared", "first_clear", "assisted", "receipt_consumed"]:
		if not value.get(key) is bool:
			return false
	if not value.get("completion_id") is String or not value.get("revealed_keys") is Array or not value.get("hint_reveal_count") is int or value.hint_reveal_count < 0 or value.hint_reveal_count > value.revealed_keys.size():
		return false
	if value.cleared:
		if not value.completion_id.begins_with(level_id + ":") or value.completion_id.length() != level_id.length() + 33:
			return false
	elif value.receipt_consumed or value.first_clear or not value.completion_id.is_empty() or value.board.placed.size() == puzzle.pieces.size():
		return false
	for key in value.revealed_keys:
		if not key is String or key.length() != 64:
			return false
	for index in value.history.size():
		var entry = value.history[index]
		if not entry is Dictionary or entry.get("kind") not in ["place", "restart"] or not _valid_board(entry.get("board")):
			return false
		var after: Dictionary = value.history[index + 1].get("board", {}) if index + 1 < value.history.size() and value.history[index + 1] is Dictionary else value.board
		if not _valid_board(after):
			return false
		if entry.kind == "place":
			if after.placed.size() != entry.board.placed.size() + 1:
				return false
			for id in entry.board.placed:
				if id not in after.placed:
					return false
			for id in after.placed:
				if id not in entry.board.placed and entry.board.turns[id] != 0:
					return false
		else:
			if after.placed != puzzle.preset or not entry.get("completion") is Dictionary:
				return false
			var prior: Dictionary = entry.completion
			if not prior.get("id") is String or not prior.get("consumed") is bool or not prior.get("first_clear") is bool:
				return false
			if not prior.id.is_empty() and (not prior.id.begins_with(level_id + ":") or prior.id.length() != level_id.length() + 33):
				return false
			if prior.id.is_empty() and (prior.consumed or prior.first_clear or entry.board.placed.size() == puzzle.pieces.size()):
				return false
	_apply_board(value.board)
	history = value.history.duplicate(true)
	cleared = value.cleared
	first_clear = value.first_clear
	assisted = value.assisted
	completion_id = value.completion_id
	receipt_consumed = value.receipt_consumed
	_revealed_keys = value.revealed_keys.duplicate()
	hint_reveal_count = value.hint_reveal_count
	_revision = value.revision
	confirmed = value.duplicate(true)
	started = true
	return true


func _load_path(path: String) -> bool:
	var file := ConfigFile.new()
	return file.load(path) == OK and file.has_section_key(SECTION, "attempt") and _restore(file.get_value(SECTION, "attempt"))


func save() -> bool:
	if _path.is_empty():
		return save_ok
	# Preserve newer edits and corrupted external writes instead of overwriting.
	var current_bytes := FileAccess.get_file_as_bytes(_path) if FileAccess.file_exists(_path) else PackedByteArray()
	if current_bytes != _disk_bytes:
		save_ok = false
		if hint.get("revealed", false):
			hint.revealed = false
			selected = ""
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
		# Independently atomic backup keeps the last confirmed board available
		# if the primary bytes later become unreadable. Failure cannot erase it.
		var backup := _path + ".confirmed"
		if file.save(backup + ".tmp") == OK:
			DirAccess.rename_absolute(backup + ".tmp", backup)
	else:
		if FileAccess.file_exists(temporary):
			DirAccess.remove_absolute(temporary)
		if hint.get("revealed", false):
			hint.revealed = false
			selected = ""
	if save_ok and meaningful:
		verified_play_saved.emit()
	return save_ok


func _journey_change(record: Dictionary) -> bool:
	if confirmed.get("cleared", false):
		return record.first_clear and record.receipt_consumed and not confirmed.receipt_consumed
	if record.cleared:
		return true
	var before: Dictionary
	if confirmed.is_empty():
		var initial = get_script().new("", puzzle, level_id)
		before = initial._board()
	else:
		before = confirmed.board
	return before.placed != record.board.placed or before.turns != record.board.turns
