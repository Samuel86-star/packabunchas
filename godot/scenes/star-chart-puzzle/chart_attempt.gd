extends RefCounted

# Emitted only for durable mainline geometry edits or a first-clear receipt.
signal verified_play_saved

## Deterministic chart session. Screen owns gestures/overlays; this model owns
## committed placements, complete undo snapshots and isolated local persistence.

const SECTION := "chart"
const HISTORY_LIMIT := 100
# Frozen rule projections of the five shipped pictures map to their exact v1
# signatures. Text-only clue edits retain these identities; new geometry or an
# explicit image/cut identity never inherits a legacy coordinate record.
const LEGACY_SIGNATURES := {
	"f95bdc8c706f6b82b8b02fc9afbcfd61d65ab58d02e2cbf9f6572597180acf6e": "0c53f124e058bb3a2e052b59a0ebc12efb3609ae4a5f85e08f3b992ecc663668",
	"4ebcbc8cdc6f4eaac30510d78da5f764bceeece42e7613de8c080bade47ae6d5": "664c85d5c258bd8ac65a4e7c7b8622dfe842c356bbbb541723a1219249929dac",
	"0d6ae317ad13208195d59564e5b0dc5238f171a8d0f5a231f8d1f07c5007d475": "abe0483f3d83e74a8c10fe75cb191ecbb5b345102e5a45bb93bc154669e321b0",
	"0d1c5254e4d0049a4ac84f9b4a9a8a505d82f7272c4a7beaeebca2d45ca8e085": "36975b6447afb87239ff338c3154fe357dde8de3884cd61a48382a4825498db4",
	"5706916b622177360aa45497851eb2864daddc71cba829ea9d439ed4dab38ab2": "3506a8206b587bc81b10b5b0612deba76a6e51316ea6ae794d41064bd3f9ae77",
}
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
var persisted_clear: bool:
	get:
		return confirmed.get("cleared", false)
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
var _candidates_cache: Array[String] = []
var _candidates_valid := false
var _page_cache: Dictionary = {}


func _init(path: String = "", catalog: Dictionary = {}, id: String = "") -> void:
	if not catalog.is_empty():
		configure(catalog, id if not id.is_empty() else str(catalog.id), path)


func configure(catalog: Dictionary, id: String, save_path: String = "") -> void:
	puzzle = catalog.duplicate(true)
	level_id = id
	_path = save_path
	assert(puzzle.get("pageSize", 3) == 3, "Chart requires three tray slots")
	_signature = rules_signature(puzzle)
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


static func rules_signature(definition: Dictionary) -> String:
	var pieces: Array = []
	for value: Dictionary in definition.pieces:
		pieces.append([value.id, value.row, value.col, value.initialTurn, value.edges, value.get("sourceCell", {})])
	var rules := [definition.get("version", ""), definition.id, definition.rows, definition.cols,
		definition.get("pageSize", 3), definition.preset, definition.trayOrder, pieces]
	if definition.has("imageSha256") or definition.has("cutSha256"):
		rules.append([definition.get("imageSha256", ""), definition.get("cutSha256", "")])
		return var_to_str(rules).sha256_text()
	var signature := var_to_str(rules).sha256_text()
	return LEGACY_SIGNATURES.get(signature, signature)


func _reset_board() -> void:
	_invalidate_piece_cache()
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


func _invalidate_piece_cache() -> void:
	_candidates_valid = false
	_page_cache.clear()


func candidates() -> Array[String]:
	if not _candidates_valid:
		_candidates_cache.clear()
		for id in puzzle.trayOrder:
			if id not in placed:
				_candidates_cache.append(id)
		_candidates_valid = true
	return _candidates_cache


func page_count() -> int:
	return maxi(1, ceili(candidates().size() / 3.0))


func page_pieces(page_number: int = 0) -> Array[String]:
	var actual := page if page_number == 0 else page_number
	if actual < 1 or actual > page_count():
		return []
	if not _page_cache.has(actual):
		_page_cache[actual] = candidates().slice((actual - 1) * 3, actual * 3)
	return _page_cache[actual]


func _editable() -> bool:
	return not completed and not drag_active and not obscured


func enter_for_first_time() -> bool:
	if started or completed or recovered or not confirmed.is_empty() or placed != puzzle.preset:
		return false
	# A confirmed initial board is enough to recognise a cold revisit. Saving it
	# changes no geometry and emits no verified_play_saved journey event.
	started = true
	return save()


func select(id: String) -> bool:
	if not _editable() or id not in page_pieces():
		return false
	if hint.get("target", "") != id:
		hint.clear()
	elif not hint.get("revealed", false):
		hint.mode = "region"
		if not hint.has("region"):
			hint.region = _free_region(id)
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
	var keep: bool = hint.get("target", "") == selected
	turns[selected] = (int(turns[selected]) + 1) % 4
	if not keep:
		hint.clear()
	elif hint.get("revealed", false) and _hint_key() not in _revealed_keys:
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
	elif not hint.get("revealed", false):
		hint.mode = "region"
		if not hint.has("region"):
			hint.region = _free_region(id)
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
	_invalidate_piece_cache()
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
	_invalidate_piece_cache()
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


func can_restart() -> bool:
	return not completed or (persisted_clear and receipt_consumed and confirmed.get("receipt_consumed", false)
		and confirmed.get("completion_id", "") == completion_id)


func restart() -> bool:
	if drag_active or obscured or not can_restart():
		return false
	_push_history("restart")
	_reset_board()
	first_clear = false
	started = true
	save()
	return true


func advance_hint() -> Dictionary:
	if not _editable():
		return hint.duplicate(true)
	var mode := "region" if not selected.is_empty() else "recommend"
	if hint.is_empty() or hint_page() != page or (not hint.get("revealed", false) and hint.get("mode", "") != mode):
		var target := selected
		if target.is_empty():
			target = _recommended_piece()
		if target.is_empty():
			return {}
		var target_page := floori(candidates().find(target) / 3.0) + 1
		if target_page != page:
			change_page(target_page)
		hint = {"target": target, "expanded": true, "revealed": false, "mode": mode}
		if mode == "region":
			hint.region = _free_region(target)
	# Reopening the paper never escalates to an answer. Only reveal_hint may do so.
	hint.expanded = true
	return hint.duplicate(true)


func _recommended_piece() -> String:
	var loose := candidates()
	var fallback := ""
	for id: String in puzzle.hintOrder:
		if id not in loose:
			continue
		if fallback.is_empty():
			fallback = id
		var target := piece(id)
		for anchor_id: String in placed:
			var anchor := piece(anchor_id)
			if absi(int(target.row) - int(anchor.row)) + absi(int(target.col) - int(anchor.col)) == 1:
				return id
	return fallback


func hint_region() -> Rect2i:
	if not hint_available() or not hint.expanded or hint.get("revealed", false) or hint.get("mode", "") != "region" or selected != hint.target:
		return Rect2i()
	return hint.get("region", Rect2i())


func _free_region(id: String) -> Rect2i:
	var target := piece(id)
	var cell := Vector2i(target.col, target.row)
	var bounds := Rect2i(0, 0, puzzle.cols, puzzle.rows)
	var size := Vector2i(2, 2)
	if bounds.size.x < size.x or bounds.size.y < size.y:
		return Rect2i()
	var usual := Rect2i((cell - cell % 2).min(bounds.size - size), size)
	var windows: Array[Rect2i] = [usual]
	for y in range(cell.y - 1, cell.y + 1):
		for x in range(cell.x - 1, cell.x + 1):
			var other := Rect2i(Vector2i(x, y), size)
			if other != usual and bounds.encloses(other):
				windows.append(other)
	for window in windows:
		for loose: Dictionary in puzzle.pieces:
			if loose.id != id and loose.id not in placed and window.has_point(Vector2i(loose.col, loose.row)):
				return window
	return Rect2i()


func hint_recommended() -> String:
	if not hint_available() or not hint.expanded or hint.get("revealed", false):
		return ""
	if hint.mode == "recommend" and selected.is_empty():
		return hint.target
	if hint.mode == "region" and selected == hint.target and not hint_region().has_area():
		return selected
	return ""


func hint_available() -> bool:
	return not hint.is_empty() and hint_page() == page and _editable()


func hint_clue() -> String:
	if not hint_available():
		return ""
	var clues: Array = piece(hint.target).get("clues", [])
	return str(clues[1]) if clues.size() >= 2 else ""


func collapse_hint() -> void:
	if not hint.is_empty():
		hint.expanded = false


func hint_page() -> int:
	var index := candidates().find(hint.get("target", ""))
	return 0 if index < 0 else floori(index / 3.0) + 1


func reveal_hint() -> bool:
	if not hint_available() or not hint.expanded:
		return false
	var playtest := three_free_hints()
	var known := _hint_key() in _revealed_keys or (playtest and _playtest_hint_key() in _revealed_keys)
	if playtest and not known and free_hints_remaining() == 0:
		return false
	var previous_assisted := assisted
	var previous_keys := _revealed_keys.duplicate()
	var previous_count := hint_reveal_count
	var previous_selection := selected
	var was_revealed: bool = hint.get("revealed", false)
	assisted = true
	if not known:
		_revealed_keys.append(_hint_key())
		hint_reveal_count += 1
	# The concrete answer is the same piece/slot/orientation after a restart,
	# undo or another placement. Preserve a stable alias in the existing v1 list.
	if playtest and _playtest_hint_key() not in _revealed_keys:
		_revealed_keys.append(_playtest_hint_key())
	# Facts must be durable before answer marks become readable. A failed save
	# never auto-reveals on recovery; the player explicitly requests it again.
	var needs_save := not playtest or not save_ok or previous_keys != _revealed_keys
	if needs_save and not save():
		assisted = previous_assisted
		_revealed_keys = previous_keys
		hint_reveal_count = previous_count
		hint.revealed = false
		selected = "" if was_revealed else previous_selection
		return false
	hint.revealed = true
	hint.expanded = true
	selected = hint.target
	return true


func three_free_hints() -> bool:
	return bool(ProjectSettings.get_setting("playtest/three_free_hints", false))


func free_hints_remaining() -> int:
	return maxi(0, 3 - hint_reveal_count)


func hint_quota_exhausted() -> bool:
	return three_free_hints() and free_hints_remaining() == 0 and not hint.is_empty() \
		and _hint_key() not in _revealed_keys and _playtest_hint_key() not in _revealed_keys


func _playtest_hint_key() -> String:
	return var_to_str(["three-free-hints", _signature, hint.get("target", "")]).sha256_text()


func hint_visible() -> bool:
	return hint_available() and hint.get("revealed", false) and save_ok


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
	if not completed or not persisted_clear or confirmed.get("completion_id", "") != completion_id:
		return {}
	return {"station": "chart", "levelId": level_id, "firstClear": first_clear and not receipt_consumed, "completionId": completion_id}


func consume_receipt(id: String) -> bool:
	if id.is_empty() or id != completion_id or receipt_consumed or completion_receipt().is_empty():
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
		if save_ok:
			confirmed = _record().duplicate(true)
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
	save_ok = file.save(temporary) == OK and WechatPlatform.rename(temporary, _path, completed or receipt_consumed) == OK
	if save_ok:
		var readback := ConfigFile.new()
		save_ok = readback.load(_path) == OK and readback.has_section_key(SECTION, "attempt") and readback.get_value(SECTION, "attempt") == record
	if save_ok:
		_revision += 1
		_disk_bytes = FileAccess.get_file_as_bytes(_path)
		confirmed = record.duplicate(true)
		# Only completion/receipt checkpoints refresh the independent recovery copy.
		var backup := _path + ".confirmed"
		if completed:
			if file.save(backup + ".tmp") == OK:
				WechatPlatform.rename(backup + ".tmp", backup, true)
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
