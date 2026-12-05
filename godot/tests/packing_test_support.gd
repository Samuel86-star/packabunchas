extends RefCounted

const Attempt := preload("res://scenes/packing/packing_attempt.gd")

static func cases() -> Array:
	return JSON.parse_string(FileAccess.get_file_as_string("res://tests/fixtures/stage1-packing.json")).levels


static func apply(state: RefCounted, step: Dictionary, board: Control = null) -> bool:
	var index := -1
	for i in state.level.pieces.size():
		if state.level.pieces[i].id == step.get("id", ""):
			index = i
	match str(step.type):
		"undo": return state.undo()
		"return":
			var pose := Vector3i(-1, -1, state.poses[index].z)
			return state.move(index, pose) if board == null else board._commit(index, pose)
		"turnCabin", "turn":
			if board != null:
				var before: int = state.history.size()
				board._turn(int(step.index))
				return state.history.size() > before
			return state.turn_cabin(int(step.index))
		"holdCabin", "hold":
			if board == null:
				return state.hold_cabin(int(step.index))
			var before: int = state.held_cabin
			board._toggle_lock(int(step.index))
			return before != state.held_cabin
		"rotate":
			var pose: Vector3i = state.poses[index]
			pose.z = (pose.z + 1) % 4
			return state.move(index, pose) if board == null else board._commit(index, pose)
		"place":
			var pose := Vector3i(int(step.x), int(step.y), state.poses[index].z)
			return state.move(index, pose) if board == null else board._commit(index, pose)
	return false


static func from_level(raw: Dictionary) -> RefCounted:
	var state := Attempt.new("")
	state.level = raw.duplicate(true)
	state._cells.clear()
	state._cell_set.clear()
	state._shape_cache.clear()
	state.cabins.clear()
	for cell in raw.board:
		var point := Vector2i(cell[0], cell[1])
		state._cells.append(point)
		state._cell_set[point] = true
	for cabin in raw.get("cabins", [raw.cabin] if raw.has("cabin") else []):
		state.cabins.append(Rect2i(cabin.x, cabin.y, cabin.size, cabin.size))
	state._reset()
	return state


static func legacy(id: int) -> RefCounted:
	var source: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://tests/packing_legacy_mechanics.json"))
	for raw: Dictionary in source.levels:
		if int(raw.id) == id:
			return from_level(raw)
	assert(false, "Missing isolated mechanic fixture")
	return null
