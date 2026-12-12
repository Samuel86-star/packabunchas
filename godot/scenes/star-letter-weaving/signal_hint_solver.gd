extends RefCounted
## Click-scoped, read-only route search over a detached signal attempt.

const SEARCH_USEC := 35_000
const SEARCH_NODES := 6000

var _attempt: RefCounted
var _probe: RefCounted
var _proof: RefCounted
var _start: Dictionary
var _atomic: Array
var _goal: Dictionary = {}
var _preferred: Dictionary = {}
var _alternate: Array = []
var _deadline := 0
var _node_limit := 0
var _nodes := 0
var _limited := false
var _seen: Dictionary = {}


func _init(attempt: RefCounted) -> void:
	_attempt = attempt
	_probe = attempt._gesture_clone()
	_proof = attempt._gesture_clone()
	_start = attempt.state.duplicate(true)
	_atomic = attempt.level.get("hintActions", [])


func solve(preferred: Dictionary = {}, search_usec := SEARCH_USEC, search_nodes := SEARCH_NODES) -> Dictionary:
	_preferred = preferred
	_alternate = []
	_nodes = 0
	_limited = false
	_seen = {}
	var started := Time.get_ticks_usec()
	var authored := _author_route()
	if not authored.is_empty():
		if preferred.is_empty() or _same_action(authored[0], preferred):
			return _result(authored, 0)
		_alternate = authored
	if _start.poses.size() > 7 or not _attempt.inspect(_start).bad.is_empty():
		return _result([], -1)
	var missing: int = 7 - _start.poses.size()
	if missing < 1 or missing > 4:
		return _result([], -1)
	_deadline = started + mini(search_usec, SEARCH_USEC)
	_node_limit = mini(search_nodes, SEARCH_NODES)
	var path := _search(_start, [])
	if not path.is_empty():
		return _result(path, 1, _limited)
	if not _alternate.is_empty():
		return _result(_alternate, 0, _limited)
	return _result([], -1, _limited)


func _result(path: Array, stage: int, budget_hit := false) -> Dictionary:
	return {"path": path, "stage": stage, "budget_hit": budget_hit, "nodes": _nodes}


func _author_route() -> Array:
	var probe = _attempt.get_script().new("", _attempt.level)
	probe._rules_only = true
	var anchors: Array = [probe.state.duplicate(true)]
	for raw in _atomic:
		if not probe.act(probe._native_action(raw)):
			return []
		anchors.append(probe.state.duplicate(true))
	if not probe.inspect().ok:
		return []
	_goal = probe.state.duplicate(true)
	if _start.poses.is_empty():
		var opening := _opening_route()
		if not opening.is_empty():
			return opening
	var matches: Array = []
	for index in range(_atomic.size()):
		var offset: Dictionary = probe._prefix_translation(anchors[index], _start)
		if not offset.is_empty():
			matches.append({"index": index, "offset": offset})
	matches.reverse()
	for info in matches:
		var suffix: Array = _attempt.merged_actions(_atomic.slice(info.index), info.offset)
		var verified := _verify(suffix)
		if not verified.is_empty():
			return verified
	return []


func _opening_route() -> Array:
	var places := 0
	var second := -1
	for index in _atomic.size():
		if _atomic[index].get("type") == "place":
			places += 1
			if places == 2:
				second = index
				break
	if second < 0:
		return []
	var turns: Dictionary = _attempt._initial().turns.duplicate()
	var pending: Dictionary = {}
	var placements: Array = []
	for action in _attempt.merged_actions(_atomic.slice(0, second + 1)):
		if action.type == "rotate":
			turns[action.id] = posmod(int(turns[action.id]) + int(action.turns), 4)
			pending[action.id] = int(pending.get(action.id, 0)) + int(action.turns)
		elif action.type == "place":
			placements.append({"type": "place", "id": action.id, "x": action.x, "y": action.y,
				"r": int(turns[action.id]), "turns": int(pending.get(action.id, 0))})
			pending.erase(action.id)
	if placements.size() != 2:
		return []
	var pair := {"type": "opening_pair", "placements": placements}
	var remainder: Array = _attempt.merged_actions(_atomic.slice(second + 1))
	return _verify([pair] + remainder)


func _verify(path: Array) -> Array:
	_proof._gesture_set_geometry(_start)
	var result: Array = []
	for raw in path:
		var action: Dictionary = raw.duplicate(true)
		if action.get("type") == "rotate":
			action.target_turn = posmod(int(_proof.state.turns[action.id]) + int(action.get("turns", 1)), 4)
		if not _proof._apply_gesture_action(action):
			return []
		result.append(action)
	return result if _proof.inspect().ok else []


func _over_budget() -> bool:
	_limited = _limited or _nodes >= _node_limit or Time.get_ticks_usec() >= _deadline
	return _limited


func _key(layout: Dictionary) -> String:
	return JSON.stringify([layout.poses, layout.turns])


func _same_action(a: Dictionary, b: Dictionary) -> bool:
	if a.get("type") != b.get("type") or a.get("id") != b.get("id"):
		return false
	if a.get("type") == "place":
		return int(a.get("x", 0)) == int(b.get("x", 0)) and int(a.get("y", 0)) == int(b.get("y", 0))
	if a.get("type") == "rotate":
		return int(a.get("target_turn", -1)) == int(b.get("target_turn", -2))
	return true


func _search(layout: Dictionary, trail: Array) -> Array:
	if _over_budget():
		return []
	var report: Dictionary = _attempt.inspect(layout)
	if layout.poses.size() == 7:
		return trail if report.ok else []
	var key := _key(layout)
	if _seen.has(key):
		return []
	_seen[key] = true
	_nodes += 1
	for branch in _branches(layout):
		if _over_budget():
			break
		var next: Dictionary = branch.pop_back()
		var actions: Array = branch
		if not _preferred.is_empty() and trail.is_empty() and not _same_action(actions[0], _preferred):
			continue
		var path := _search(next, trail + actions)
		if not path.is_empty():
			return path
	return []


func _branches(layout: Dictionary) -> Array:
	var result: Array = []
	var ids: Array = _attempt.level.deck.keys()
	ids.sort()
	for id in ids:
		if layout.poses.has(id):
			continue
		for rotation in 4:
			var turns := posmod(rotation - int(layout.turns[id]), 4)
			for pose in _placements(layout, id, rotation):
				var actions: Array = []
				if turns > 0:
					actions.append({"type": "rotate", "id": id, "turns": turns, "target_turn": rotation})
				actions.append({"type": "place", "id": id, "x": pose.x, "y": pose.y})
				result.append(actions + [pose.state])
	result.sort_custom(func(a: Array, b: Array):
		var pa: Dictionary = a[a.size() - 2]
		var pb: Dictionary = b[b.size() - 2]
		var sa := _placement_score(pa)
		var sb := _placement_score(pb)
		if sa != sb:
			return sa < sb
		return JSON.stringify(pa) < JSON.stringify(pb))
	return result


func _placement_score(action: Dictionary) -> int:
	if _goal.is_empty():
		return 0
	var target: Dictionary = _goal.poses.get(action.id, {})
	return 0 if not target.is_empty() and int(target.x) == int(action.x) and int(target.y) == int(action.y) and int(target.r) == int(_goal.turns[action.id]) else 1


func _placements(layout: Dictionary, id: String, rotation: int) -> Array:
	var cells_by_point: Dictionary = {}
	for other in layout.poses:
		for cell in _attempt.cells(other, layout):
			cells_by_point[Vector2i(cell.x, cell.y)] = {"id": other, "v": int(cell.v)}
	var shape: Array = _attempt.shape(id, rotation)
	var candidates: Dictionary = {}
	if cells_by_point.is_empty():
		candidates[Vector2i.ZERO] = true
	else:
		for cell in cells_by_point:
			for local in shape:
				for direction in [Vector2i.LEFT, Vector2i.RIGHT, Vector2i.UP, Vector2i.DOWN]:
					var point: Vector2i = cell + direction - Vector2i(local.x, local.y)
					candidates[point] = true
	var result: Array = []
	for point in candidates:
		var contacts: Dictionary = {}
		var overlap := false
		for local in shape:
			var at: Vector2i = point + Vector2i(local.x, local.y)
			if cells_by_point.has(at):
				overlap = true
				break
			for direction in [Vector2i.LEFT, Vector2i.RIGHT, Vector2i.UP, Vector2i.DOWN]:
				var neighbor: Vector2i = at + direction
				if not cells_by_point.has(neighbor):
					continue
				var other: Dictionary = cells_by_point[neighbor]
				var contact: Dictionary = contacts.get(other.id, {"count": 0, "matches": 0})
				contact.count += 1
				contact.matches += int(other.v == int(local.v))
				contacts[other.id] = contact
		if overlap:
			continue
		var valid := true
		var connected := false
		for other_id in contacts:
			var contact: Dictionary = contacts[other_id]
			if contact.count != 2 or contact.matches != 2:
				valid = false
				break
			connected = true
		if not valid or not connected:
			continue
		var next := layout.duplicate(true)
		next.turns[id] = rotation
		next.poses[id] = {"x": point.x, "y": point.y, "r": rotation}
		next.report = null
		var report: Dictionary = _attempt.inspect(next)
		if not report.bad.is_empty():
			continue
		var joined: bool = report.edges.any(func(edge: Dictionary): return edge.ok and id in [edge.a, edge.b])
		if joined:
			result.append({"x": point.x, "y": point.y, "state": next})
	return result
