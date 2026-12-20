extends RefCounted
## A click-scoped search over observable packing state. The only transition
## function is the detached attempt's _apply_hint_action().

const SEARCH_USEC := 36_000
const SEARCH_NODES := 5000
const REPAIR_USEC := 8_000
const REPAIR_NODES := 384
const TOTAL_USEC := 54_000

var _probe: RefCounted
var _proof: RefCounted
var _start: Dictionary
var _authored: Array
var _anchors: Array[Dictionary] = []
var _prefixes: Dictionary = {}
var _placements: Array[Array] = []
var _identical: Array[Array] = []
var _rotations: Array[Array] = []
var _width: int
var _height: int
var _deadline: int
var _node_limit: int
var _nodes := 0
var _limited := false
var _seen: Dictionary
var _preferred: Dictionary
var _alternate: Array
var _repair_best: Array


func _init(attempt: RefCounted) -> void:
	_probe = attempt._gesture_clone()
	_proof = attempt._gesture_clone()
	_start = attempt._gesture_geometry()
	_authored = attempt.level.get("hintActions", [])
	_width = int(attempt.level.width)
	_height = int(attempt.level.height)


# Both budget overrides are for deterministic headless checks. The runtime uses
# the defaults. Only path[0] and its length leave the attempt's preflight.
func solve(preferred: Dictionary = {}, search_usec := SEARCH_USEC, repair_usec := REPAIR_USEC,
		search_nodes := SEARCH_NODES) -> Dictionary:
	var start_tick := Time.get_ticks_usec()
	_preferred = preferred
	# Build and verify the author witness once. Exact matching uses actual IDs,
	# orientations, and phases, independently of search-state symmetry.
	_author_anchors()
	var suffix: Array = _prefixes.get(_key(_start, false), [])
	if not suffix.is_empty():
		var ending := 1 if _authored.size() == 2 else 2
		if preferred.is_empty() or suffix[0] == preferred or suffix.size() <= ending:
			return _result(suffix, 0)
		_alternate = suffix
	if _missing(_start) == 0:
		return _result([], -1)

	_deadline = start_tick + mini(search_usec, SEARCH_USEC)
	_node_limit = mini(search_nodes, SEARCH_NODES)
	_prepare_placements()
	var ending := 1 if _authored.size() == 2 else 2
	var missing := _missing(_start)
	# A placement can board only one piece. Rotating, locking and moving an
	# already aboard piece cannot reduce the count. This bound is exact enough
	# to perform the complete shallow guard before any guided branch or repair.
	for depth in range(missing, ending + 1):
		_seen = {}
		var ending_path := _search(_start, depth, true)
		if not ending_path.is_empty():
			return _result(ending_path, 1)
		if _limited:
			return _result([], -1, true)
	if _over_budget():
		if missing <= ending:
			return _result([], -1, true)
	else:
		var depth := maxi(missing, ending + 1)
		while not _over_budget():
			_seen = {}
			var path := _search(_start, depth)
			if not path.is_empty():
				return _result(path, 1)
			depth += 1
	if not _alternate.is_empty() and _verify(_alternate):
		return _result(_alternate, 1, _limited)
	if not _limited:
		return _result([], -1)

	# Never repair after an incomplete shallow guard. In the normal catalog,
	# shallow search is small; this also fails closed under an injected budget.
	_deadline = mini(Time.get_ticks_usec() + mini(repair_usec, REPAIR_USEC), start_tick + TOTAL_USEC)
	_node_limit = _nodes + REPAIR_NODES
	_limited = false
	var repair := _repair()
	if not repair.is_empty():
		return _result(repair, 2, true)
	return _result([], -1, true)


func _result(path: Array, stage: int, budget_hit := false) -> Dictionary:
	return {"path": path, "stage": stage, "budget_hit": budget_hit, "nodes": _nodes}


func _over_budget() -> bool:
	_limited = _limited or _nodes >= _node_limit or Time.get_ticks_usec() >= _deadline
	return _limited


func _author_anchors() -> void:
	_anchors = _register_witness(_authored)
	if _anchors.is_empty():
		return
	# Alternate routes supply exact suffixes only. Quotas, primary destinations
	# and phase repair continue to use the original witness.
	for path: Array in _probe.level.get("hintAlternatives", []):
		_probe._gesture_set_geometry(_anchors[0])
		_register_witness(path)


func _register_witness(path: Array) -> Array[Dictionary]:
	var states: Array[Dictionary] = []
	for action: Dictionary in path:
		states.append(_probe._gesture_geometry())
		if _probe.is_full() or not _probe._apply_hint_action(action):
			return []
	if not _probe.is_full():
		return []
	states.append(_probe._gesture_geometry())
	# Publish only after the entire path validates. Prefer the primary route
	# on shared states, and the last occurrence within a single path.
	for i in range(path.size() - 1, -1, -1):
		var key := _key(states[i], false)
		if not _prefixes.has(key):
			_prefixes[key] = path.slice(i)
	return states


func _verify(path: Array) -> bool:
	_proof._gesture_set_geometry(_start)
	for action: Dictionary in path:
		if not _proof._apply_hint_action(action):
			return false
	return _proof.is_full()


func _missing(state: Dictionary) -> int:
	var count := 0
	for pose: Vector3i in state.poses:
		if pose.x < 0:
			count += 1
	return count


# The mask only shortlists candidates. Rules validate every edge, including
# the occupied cells, fixed buddies, carried poses and heavy orientations.
func _prepare_placements() -> void:
	var board_mask := 0
	for cell: Vector2i in _probe._cells:
		board_mask |= 1 << (cell.y * _width + cell.x)
	var attributes: Array[Dictionary] = []
	for i in _start.poses.size():
		var variants: Array[Dictionary] = []
		var shapes: Array[Array] = []
		var canonical: Array[int] = []
		var piece: Dictionary = _probe.level.pieces[i]
		for r in 4:
			var shape: Array[Vector2i] = _probe.shape(i, r).duplicate()
			shape.sort()
			var match_shape := shapes.find(shape)
			canonical.append(r if match_shape < 0 else match_shape)
			shapes.append(shape)
			var placements := {}
			var extent := Vector2i.ZERO
			for cell in shape:
				extent = extent.max(cell)
			for y in maxi(0, _height - extent.y):
				for x in maxi(0, _width - extent.x):
					var mask := 0
					for cell in shape:
						mask |= 1 << ((y + cell.y) * _width + x + cell.x)
					if mask & board_mask == mask:
						placements[Vector2i(x, y)] = mask
			variants.append(placements)
		_placements.append(variants)
		var ordinary: bool = not piece.get("locked", false) and not piece.get("heavy", false)
		_rotations.append(canonical if ordinary else [0, 1, 2, 3])
		if ordinary:
			var comparable := piece.duplicate()
			comparable.erase("id")
			comparable.cells = shapes[0]
			var group := attributes.find(comparable)
			if group < 0:
				attributes.append(comparable)
				_identical.append([i])
			else:
				_identical[group].append(i)


func _key(state: Dictionary, canonical := true) -> PackedInt32Array:
	var key := PackedInt32Array()
	key.append(state.held)
	key.append_array(PackedInt32Array(state.turns))
	var offset := key.size()
	for i in state.poses.size():
		var pose: Vector3i = state.poses[i]
		var r: int = _rotations[i][pose.z] if canonical else pose.z
		key.append((pose.x + 1) + (pose.y + 1 + r * (_height + 1)) * (_width + 1))
	if canonical:
		for group in _identical:
			if group.size() < 2:
				continue
			var sorted: Array[int] = []
			for i: int in group:
				sorted.append(key[offset + i])
			sorted.sort()
			for i in group.size():
				key[offset + group[i]] = sorted[i]
	return key


func _piece_action(kind: String, index: int) -> Dictionary:
	return {"type": kind, "id": _probe.level.pieces[index].id}


func _placements_for(state: Dictionary, index: int, occupied: int, actions: Array[Dictionary]) -> void:
	var pose: Vector3i = state.poses[index]
	var templates: Dictionary = _placements[index][pose.z]
	var preferred_pose := Vector3i(-1, -1, -1) if _anchors.is_empty() else _anchors.back().poses[index] as Vector3i
	for cell: Vector2i in templates:
		if cell == Vector2i(pose.x, pose.y) or templates[cell] & occupied:
			continue
		var action := {"type": "place", "id": _probe.level.pieces[index].id, "x": cell.x, "y": cell.y}
		if cell == Vector2i(preferred_pose.x, preferred_pose.y):
			actions.push_front(action)
		else:
			actions.append(action)


func _cabin_actions() -> Array[Dictionary]:
	var actions: Array[Dictionary] = []
	for i in _probe.cabins.size():
		actions.append({"type": "turnCabin", "index": i})
		if _probe.level.get("clutch", false):
			actions.append({"type": "holdCabin", "index": i})
	return actions


func _moves(state: Dictionary, only_fill: bool) -> Array[Dictionary]:
	var actions: Array[Dictionary] = []
	var adjustments: Array[Dictionary] = []
	var occupied := 0
	var masks: Array[int] = []
	for i in state.poses.size():
		var pose: Vector3i = state.poses[i]
		var mask: int = _placements[i][pose.z].get(Vector2i(pose.x, pose.y), 0)
		masks.append(mask)
		occupied |= mask
	for i in state.poses.size():
		var pose: Vector3i = state.poses[i]
		var piece: Dictionary = _probe.level.pieces[i]
		if piece.get("locked", false) or (only_fill and pose.x >= 0):
			continue
		_placements_for(state, i, occupied ^ masks[i], actions if pose.x < 0 else adjustments)
		if only_fill:
			continue
		if not piece.get("heavy", false) and _rotations[i][pose.z] != _rotations[i][(pose.z + 1) % 4]:
			adjustments.append(_piece_action("rotate", i))
		if pose.x >= 0:
			adjustments.append(_piece_action("return", i))
	if not only_fill:
		# Cabin alignment is useful before filling the newly exposed spaces.
		actions = _cabin_actions() + actions
		actions.append_array(adjustments)
	return actions


func _next(state: Dictionary, action: Dictionary) -> Dictionary:
	_probe._gesture_set_geometry(state)
	return _probe._gesture_geometry() if _probe._apply_hint_action(action) else {}


# Iterative deepening gives the shortest new witness reached within the budget.
# At equal depth, use the author destination as an ordering hint. The local
# graph still includes every observable atomic action that can affect a solve.
func _search(state: Dictionary, depth: int, shallow := false, trail: Array = []) -> Array:
	if _over_budget():
		return []
	var missing := _missing(state)
	if missing == 0:
		if _verify(trail):
			if shallow or _preferred.is_empty() or trail[0] == _preferred:
				return trail
			if _alternate.is_empty() or trail.size() < _alternate.size():
				_alternate = trail
		return []
	if missing > depth:
		return []
	# Keep branches with the original authorization distinct from substitutes.
	var use_preferred: bool = _preferred.is_empty() or trail.is_empty() or trail[0] == _preferred
	var key := _key(state)
	key.append(int(use_preferred))
	if int(_seen.get(key, -1)) >= depth:
		return []
	_seen[key] = depth
	if trail.is_empty() and not _preferred.is_empty():
		var other := key.duplicate()
		other[other.size() - 1] = 0
		_seen[other] = depth
	_nodes += 1
	if not shallow and not trail.is_empty():
		var suffix: Array = _prefixes.get(_key(state, false), [])
		if not suffix.is_empty() and suffix.size() <= depth:
			var path := trail + suffix
			if _verify(path):
				if _preferred.is_empty() or use_preferred:
					return path
				if _alternate.is_empty() or path.size() < _alternate.size():
					_alternate = path
	var actions := _moves(state, depth == missing)
	if trail.is_empty() and actions.has(_preferred):
		actions.erase(_preferred)
		actions.push_front(_preferred)
	for action in actions:
		if _over_budget():
			break
		var next := _next(state, action)
		if next.is_empty():
			continue
		var path := _search(next, depth - 1, shallow, trail + [action])
		if not path.is_empty():
			return path
	return []


# Construct a recovery via actual pocket actions, the small phase/lock graph
# of a cleared cabin, then a compatible author anchor. Returning a heavy
# buddy never changes z; anchors requiring a different z are skipped.
func _repair() -> Array:
	if _anchors.is_empty() or _over_budget():
		return []
	var cleared := _start
	var removed: Array = []
	var removal_order := range(_start.poses.size())
	if _preferred.get("type") == "return":
		for i in removal_order:
			if _probe.level.pieces[i].id == _preferred.id:
				removal_order.erase(i)
				removal_order.push_front(i)
				break
	for i in removal_order:
		if _start.poses[i].x >= 0 and not _probe.level.pieces[i].get("locked", false):
			var action := _piece_action("return", i)
			cleared = _next(cleared, action)
			if cleared.is_empty():
				return []
			removed.append(action)
	_repair_phases(cleared, removed)
	if not _repair_best.is_empty() or _over_budget():
		return _repair_best
	# If no compatible phase-only anchor exists, try borrowing a real cabin
	# turn with one heavy buddy aboard. Prioritize the anchor requiring the
	# fewest heavy changes, then restore its phase and finish the witness.
	var targets := _anchors.slice(0, -1)
	targets.sort_custom(func(a: Dictionary, b: Dictionary):
		return _heavy_difference(cleared, a) < _heavy_difference(cleared, b))
	for anchor: Dictionary in targets:
		var aligned := cleared
		var path := removed.duplicate()
		for i in cleared.poses.size():
			if not _probe.level.pieces[i].get("heavy", false) or aligned.poses[i].z == anchor.poses[i].z:
				continue
			var carry := _repair_heavy(aligned, i, int(anchor.poses[i].z))
			if carry.is_empty():
				path = []
				break
			aligned = carry.state
			path.append_array(carry.path)
		if not path.is_empty():
			_repair_phases(aligned, path)
		if not _repair_best.is_empty() or _over_budget():
			break
	return _repair_best


func _heavy_difference(state: Dictionary, target: Dictionary) -> int:
	var count := 0
	for i in state.poses.size():
		if _probe.level.pieces[i].get("heavy", false) and state.poses[i].z != target.poses[i].z:
			count += 1
	return count


func _repair_phases(cleared: Dictionary, removed: Array) -> void:
	var compatible: Array[int] = []
	for prefix in _authored.size():
		if _heavy_difference(cleared, _anchors[prefix]) == 0:
			compatible.append(prefix)
	if compatible.is_empty():
		return
	var queue: Array[Dictionary] = [{"state": cleared, "path": removed}]
	var seen := {}
	var cursor := 0
	var cabin_actions := _cabin_actions()
	while cursor < queue.size() and not _over_budget():
		var node := queue[cursor]
		cursor += 1
		var key := _key(node.state, false)
		if seen.has(key):
			continue
		seen[key] = true
		_nodes += 1
		for prefix in compatible:
			if _over_budget():
				break
			var anchor := _anchors[prefix]
			if node.state.turns != anchor.turns or node.state.held != anchor.held:
				continue
			var suffix := _repair_to_anchor(node.state, anchor)
			if not suffix.ok:
				continue
			var path: Array = node.path + suffix.path + _authored.slice(prefix)
			if _repair_best.is_empty() or path.size() < _repair_best.size() or path[0] == _preferred:
				var verified := _verify_repair(path)
				if not verified.is_empty():
					_repair_best = verified
					if verified[0] == _preferred:
						return
		for action in cabin_actions:
			if _over_budget():
				break
			var next := _next(node.state, action)
			if not next.is_empty() and not seen.has(_key(next, false)):
				queue.append({"state": next, "path": node.path + [action]})


func _repair_heavy(start: Dictionary, index: int, rotation: int) -> Dictionary:
	var queue: Array[Dictionary] = [{"state": start, "path": []}]
	var seen := {_key(start, false): true}
	var cursor := 0
	var cabin_actions := _cabin_actions()
	while cursor < queue.size() and not _over_budget():
		var node := queue[cursor]
		cursor += 1
		_nodes += 1
		var pose: Vector3i = node.state.poses[index]
		if pose.z == rotation:
			var action := _piece_action("return", index)
			var pocket := _next(node.state, action)
			if not pocket.is_empty():
				return {"state": pocket, "path": node.path + [action]}
		var actions := cabin_actions.duplicate()
		if pose.x < 0:
			# Only pieces wholly in one cabin will be carried. The probe
			# still checks crossing, occupancy, gearing and lock legality.
			for cell: Vector2i in _placements[index][pose.z]:
				var onboard := Rect2i(cell, Vector2i.ONE)
				for offset: Vector2i in _probe.shape(index, pose.z):
					onboard = onboard.expand(cell + offset + Vector2i.ONE)
				if _probe.cabins.any(func(cabin: Rect2i): return cabin.encloses(onboard)):
					var place := _piece_action("place", index)
					place.merge({"x": cell.x, "y": cell.y})
					actions.push_front(place)
		for action in actions:
			if _over_budget():
				break
			var next := _next(node.state, action)
			if next.is_empty():
				continue
			var key := _key(next, false)
			if not seen.has(key):
				seen[key] = true
				queue.append({"state": next, "path": node.path + [action]})
	return {}


func _repair_to_anchor(state: Dictionary, anchor: Dictionary) -> Dictionary:
	var path: Array = []
	var current := state
	for i in state.poses.size():
		var target: Vector3i = anchor.poses[i]
		if current.poses[i] == target:
			continue
		var piece: Dictionary = _probe.level.pieces[i]
		if piece.get("locked", false) or (piece.get("heavy", false) and current.poses[i].z != target.z):
			return {"ok": false}
		while current.poses[i].z != target.z:
			var rotate := _piece_action("rotate", i)
			current = _next(current, rotate)
			if current.is_empty():
				return {"ok": false}
			path.append(rotate)
		if target.x >= 0:
			var place := _piece_action("place", i)
			place.merge({"x": target.x, "y": target.y})
			current = _next(current, place)
			if current.is_empty():
				return {"ok": false}
			path.append(place)
	return {"ok": current == anchor, "path": path}


# Removing a closed loop preserves the exact pieces and phase seen at the
# splice. Recheck the shortened route on the independent proof afterwards.
func _verify_repair(path: Array) -> Array:
	_probe._gesture_set_geometry(_start)
	var shortened: Array = []
	var states := [_key(_start, false)]
	for action: Dictionary in path:
		if _over_budget() or not _probe._apply_hint_action(action):
			return []
		var key := _key(_probe._gesture_geometry(), false)
		var earlier := states.find(key)
		if earlier >= 0:
			shortened.resize(earlier)
			states.resize(earlier + 1)
		else:
			shortened.append(action)
			states.append(key)
	return shortened if _verify(shortened) else []
