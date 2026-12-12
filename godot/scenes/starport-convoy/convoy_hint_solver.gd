extends RefCounted

## Read-only repair construction on detached track dictionaries. No Attempt,
## history, save, quota or input state is touched by this helper.
const Model := preload("res://scenes/starport-convoy/convoy_model.gd")


static func _cell(key: String) -> Vector2i:
	return Vector2i(int(key.get_slice(",", 0)), int(key.get_slice(",", 1)))


static func _pair(cell: Vector2i) -> Array:
	return [cell.x, cell.y]


static func _failure(tracks: Dictionary) -> Dictionary:
	return {"ok": false, "actions": [], "tracks": tracks.duplicate(), "erase_count": 0}


static func repair(level: Dictionary, tracks: Dictionary) -> Dictionary:
	var goal: Dictionary = level.get("hintTracks", {}).duplicate()
	if goal.is_empty() or Model.simulate(level, goal).status != "success":
		return _failure(tracks)
	var board := tracks.duplicate()
	var actions: Array = []
	var erase_count := 0
	for key in tracks:
		if (int(board.get(key, 0)) & ~int(goal.get(key, 0))) == 0:
			continue
		var cell := _cell(key)
		var removed := Model.apply_stroke(level, board, [_pair(cell)], true)
		if not removed.ok:
			return _failure(tracks)
		if removed.changed:
			actions.append({"cells": [_pair(cell)], "erase": true})
			erase_count += 1
		board = removed.tracks
	for key in goal:
		var cell := _cell(key)
		for direction in 4:
			if not (int(goal[key]) & (1 << direction)):
				continue
			var neighbor: Vector2i = cell + Model.STEPS[direction]
			var pair := [_pair(cell), _pair(neighbor)]
			var drawn := Model.apply_stroke(level, board, pair)
			if not drawn.ok:
				return _failure(tracks)
			if drawn.changed:
				actions.append({"cells": pair, "erase": false})
				board = drawn.tracks
	var ok: bool = Model.simulate(level, board).status == "success"
	return {"ok": ok, "actions": actions if ok else [], "tracks": board if ok else tracks.duplicate(), "erase_count": erase_count}


static func total(level: Dictionary) -> int:
	return int(repair(level, level.get("initial", {})).get("actions", []).size())


static func _apply_all(level: Dictionary, tracks: Dictionary, actions: Array) -> Dictionary:
	var board := tracks.duplicate()
	for action: Dictionary in actions:
		var change := Model.apply_stroke(level, board, action.cells, action.get("erase", false))
		if not change.ok or not change.changed:
			return {}
		board = change.tracks
	return board if Model.simulate(level, board).status == "success" else {}


static func _connected(level: Dictionary, tracks: Dictionary, a: Vector2i, b: Vector2i) -> bool:
	var direction := Model.STEPS.find(b - a)
	if direction < 0:
		return false
	var ak := Model._key(a)
	var bk := Model._key(b)
	return tracks.has(ak) and tracks.has(bk) and (int(tracks[ak]) & (1 << direction)) != 0 and (int(tracks[bk]) & (1 << ((direction + 2) % 4))) != 0


static func _sequential(level: Dictionary, tracks: Dictionary, actions: Array) -> Dictionary:
	var board := tracks.duplicate()
	for action: Dictionary in actions:
		var change := Model.apply_stroke(level, board, action.cells, action.erase)
		if not change.ok:
			return {}
		board = change.tracks
	return board


static func action(level: Dictionary, tracks: Dictionary, path: Dictionary) -> Dictionary:
	var actions: Array = path.get("actions", [])
	if actions.is_empty():
		return {"ok": false, "reason": "off_route"}
	var first: Dictionary = actions[0].duplicate(true)
	var span := mini(2, maxi(1, actions.size() - 1))
	if span == 2:
		var second: Dictionary = actions[1]
		var cells: Array = []
		if not first.erase and not second.erase:
			var first_cells: Array = first.cells.duplicate(true)
			var second_cells: Array = second.cells.duplicate(true)
			if first_cells.back() == second_cells.front():
				cells = first_cells + second_cells.slice(1)
			elif first_cells.back() == second_cells.back():
				second_cells.reverse()
				cells = first_cells + second_cells.slice(1)
		elif first.erase and second.erase:
			var a := _cell(str(first.cells[0][0]) + "," + str(first.cells[0][1]))
			var b := _cell(str(second.cells[0][0]) + "," + str(second.cells[0][1]))
			if _connected(level, tracks, a, b):
				cells = [first.cells[0], second.cells[0]]
		if not cells.is_empty():
			var combined := Model.apply_stroke(level, tracks, cells, first.erase)
			var sequential := _sequential(level, tracks, actions.slice(0, 2))
			if combined.ok and combined.changed and not sequential.is_empty() and combined.tracks == sequential:
				var after := _apply_all(level, combined.tracks, actions.slice(2))
				if not after.is_empty():
					return {"ok": true, "action": {"cells": cells, "erase": first.erase, "after": combined.tracks}, "remaining_after": actions.size() - 2}
	var change := Model.apply_stroke(level, tracks, first.cells, first.erase)
	if not change.ok or not change.changed:
		return {"ok": false, "reason": "off_route"}
	var finished := _apply_all(level, change.tracks, actions.slice(1))
	if finished.is_empty():
		return {"ok": false, "reason": "off_route"}
	first.after = change.tracks
	return {"ok": true, "action": first, "remaining_after": actions.size() - 1}


static func draw_without_erase(level: Dictionary, tracks: Dictionary) -> Dictionary:
	var goal: Dictionary = level.get("hintTracks", {})
	for key in goal:
		var cell := _cell(key)
		for direction in 4:
			if not (int(goal[key]) & (1 << direction)):
				continue
			var neighbor: Vector2i = cell + Model.STEPS[direction]
			var cells := [_pair(cell), _pair(neighbor)]
			var drawn := Model.apply_stroke(level, tracks, cells)
			if not drawn.ok or not drawn.changed:
				continue
			var remaining := repair(level, drawn.tracks)
			if not remaining.ok:
				continue
			return {"ok": true, "action": {"cells": cells, "erase": false, "after": drawn.tracks}, "remaining_after": remaining.actions.size()}
	return {"ok": false, "reason": "diverged"}
