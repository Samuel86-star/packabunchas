extends RefCounted
## Pure grid rules. Direction names describe ports; a boat's dir is its last move.
## Positions in published frames and diagnostics are [x,y], matching the web model.

const NAMES := ["N", "E", "S", "W"]
const STEPS := [Vector2i.UP, Vector2i.RIGHT, Vector2i.DOWN, Vector2i.LEFT]


static func _key(p: Vector2i) -> String:
	return "%d,%d" % [p.x, p.y]


static func _pair(p: Vector2i) -> Array:
	return [p.x, p.y]


static func _point(value: Variant) -> Vector2i:
	if value is Vector2i:
		return value
	if value is Array and value.size() == 2 and value[0] is int and value[1] is int:
		return Vector2i(value[0], value[1])
	return Vector2i(-1, -1)


static func _inside(level: Dictionary, p: Vector2i) -> bool:
	return Rect2i(0, 0, level.w, level.h).has_point(p)


static func _terminal(level: Dictionary, p: Vector2i) -> bool:
	if p == Vector2i(level.exit.x, level.exit.y):
		return true
	for ship in level.ships:
		if p == Vector2i(ship.x, ship.y):
			return true
	return false


static func _fixed_mask(level: Dictionary, key: String) -> int:
	if level.junctions.has(key):
		var j: Dictionary = level.junctions[key]
		return (1 << NAMES.find(j.inputs[0])) | (1 << NAMES.find(j.inputs[1])) | (1 << NAMES.find(j.output))
	return level.fixed.get(key, 0)


static func _mask(level: Dictionary, tracks: Dictionary, p: Vector2i) -> int:
	var key := _key(p)
	return _fixed_mask(level, key) | int(tracks.get(key, 0))


static func _degree(mask: int) -> int:
	return (mask & 1) + ((mask >> 1) & 1) + ((mask >> 2) & 1) + ((mask >> 3) & 1)


static func _reject(tracks: Dictionary, code: String, reason: String, cell: Array = [], projected: int = -1) -> Dictionary:
	return {"ok": false, "tracks": tracks, "changed": false, "code": code, "reason": reason, "cell": cell, "projected": tracks.size() if projected < 0 else projected}


static func validate_tracks(level: Dictionary, tracks: Dictionary) -> Dictionary:
	for key in tracks:
		if not key is String:
			return _reject(tracks, "invalid", "轨道坐标无效")
		var parts: PackedStringArray = key.split(",")
		if parts.size() != 2 or not parts[0].is_valid_int() or not parts[1].is_valid_int():
			return _reject(tracks, "invalid", "轨道坐标无效")
		var p := Vector2i(int(parts[0]), int(parts[1]))
		var mask: Variant = tracks[key]
		if _key(p) != key or not _inside(level, p) or _pair(p) in level.blocks or _fixed_mask(level, key) != 0 or not mask is int or mask < 1 or mask > 15:
			return _reject(tracks, "invalid", "轨道位置或端口无效", _pair(p))
		if _degree(mask) > (1 if _terminal(level, p) else 2):
			return _reject(tracks, "degree", "这个格子的接口已满", _pair(p))
	if level.budget != null and tracks.size() > level.budget:
		return _reject(tracks, "budget", "轨道格数超过预算")
	return {"ok": true}


static func apply_stroke(level: Dictionary, tracks: Dictionary, cells: Array, erase: bool = false) -> Dictionary:
	var valid := validate_tracks(level, tracks)
	if not valid.ok:
		return valid
	if cells.is_empty():
		return _reject(tracks, "stroke", "请划过相邻格")
	var seen := {}
	var next := tracks.duplicate()
	var previous := Vector2i.ZERO
	for i in cells.size():
		var p := _point(cells[i])
		var key := _key(p)
		if not _inside(level, p) or _pair(p) in level.blocks:
			return _reject(tracks, "blocked", "不能在此处改轨", _pair(p))
		if seen.has(p) or (i > 0 and STEPS.find(p - previous) == -1):
			return _reject(tracks, "stroke", "轨道须相邻且不能自交", _pair(p))
		seen[p] = true
		if erase:
			if _fixed_mask(level, key) or _terminal(level, p):
				return _reject(tracks, "fixed", "固定设施不可拆除", _pair(p))
			next.erase(key)
			for d in 4:
				var neighbor := _key(p + STEPS[d])
				if next.has(neighbor):
					next[neighbor] = int(next[neighbor]) & ~(1 << ((d + 2) % 4))
					if next[neighbor] == 0:
						next.erase(neighbor)
		elif i > 0:
			var d: int = STEPS.find(p - previous)
			for endpoint: Vector2i in [previous, p]:
				var bit := 1 << (d if endpoint == previous else (d + 2) % 4)
				var ek := _key(endpoint)
				var fixed := _fixed_mask(level, ek)
				if fixed:
					if not (fixed & bit):
						return _reject(tracks, "fixed", "固定轨道没有这个接口", _pair(endpoint))
					continue
				var mask := int(next.get(ek, 0)) | bit
				if _degree(mask) > (1 if _terminal(level, endpoint) else 2):
					return _reject(tracks, "degree", "这个格子的接口已满", _pair(endpoint))
				next[ek] = mask
				if level.budget != null and next.size() > level.budget:
					# The pointer may continue past the first over-budget cell.
					# Keep that marker but show the count for the whole gesture.
					var projected := next.duplicate()
					for remaining in cells.slice(i):
						var q := _point(remaining)
						var qk := _key(q)
						if _inside(level, q) and _pair(q) not in level.blocks and not _fixed_mask(level, qk):
							projected[qk] = true
					return _reject(tracks, "budget", "轨道格数超过预算", _pair(endpoint), projected.size())
		previous = p
	return {"ok": true, "tracks": next, "changed": next != tracks, "cell": [], "projected": next.size(), "code": "", "reason": ""}


# Calculate one boat's intention against the common start-of-tick board.
static func _move(level: Dictionary, tracks: Dictionary, b: Dictionary) -> Dictionary:
	var p := Vector2i(b.x, b.y)
	var mask := _mask(level, tracks, p)
	var entered := -1
	if b.has("dir"):
		entered = (NAMES.find(b.dir) + 2) % 4
		if not (mask & (1 << entered)):
			return {"kind": "broken", "cell": _pair(p)}
	var out := -1
	var j: Variant = level.junctions.get(_key(p))
	if j != null and entered >= 0:
		if NAMES[entered] not in j.inputs:
			return {"kind": "reverse", "cell": _pair(p)}
		out = NAMES.find(j.output)
	else:
		for d in 4:
			if d != entered and mask & (1 << d):
				out = d
				break
	if out == -1:
		return {"kind": "broken", "cell": _pair(p)}
	var target: Vector2i = p + STEPS[out]
	var incoming := (out + 2) % 4
	var step := {"id": b.id, "from": _pair(p), "to": _pair(target), "dir": NAMES[out]}
	var check := {"kind": "", "cell": _pair(target), "step": step}
	if not _inside(level, target) or _pair(target) in level.blocks or not (_mask(level, tracks, target) & (1 << incoming)):
		check.kind = "broken"
	elif level.junctions.has(_key(target)) and NAMES[incoming] not in level.junctions[_key(target)].inputs:
		check.kind = "reverse"
	return check


static func _individual_path(level: Dictionary, tracks: Dictionary, ship: Dictionary) -> Array:
	var b := {"id": ship.id, "x": ship.x, "y": ship.y}
	var path := [[b.x, b.y]]
	var seen := {}
	while not seen.has(str(b)):
		seen[str(b)] = true
		var move := _move(level, tracks, b)
		if move.kind != "":
			break
		path.append(move.step.to)
		b = {"id": ship.id, "x": move.step.to[0], "y": move.step.to[1], "dir": move.step.dir}
		if b.x == level.exit.x and b.y == level.exit.y:
			break
	return path


static func all_connected(level: Dictionary, tracks: Dictionary) -> bool:
	for ship in level.ships:
		if _individual_path(level, tracks, ship).back() != [level.exit.x, level.exit.y]:
			return false
	return true


# Only expose branch comparisons when these two independent paths actually
# enter the same junction through different mouths.
static func _approaches(level: Dictionary, tracks: Dictionary, ids: Array) -> Dictionary:
	if ids.size() != 2 or ids[0] == ids[1]:
		return {}
	var paths := {}
	for s in level.ships:
		if s.id in ids:
			paths[s.id] = _individual_path(level, tracks, s)
	var a: Array = paths[ids[0]]
	var b: Array = paths[ids[1]]
	for i in range(1, a.size()):
		var j := b.find(a[i])
		if j <= 0 or a[i - 1] == b[j - 1] or not level.junctions.has(_key(_point(a[i]))):
			continue
		return {ids[0]: a.slice(0, i + 1), ids[1]: b.slice(0, j + 1)}
	return {}


static func _failure(frames: Array, kind: String, cells: Array, tick: int, attempts: Array, ids: Array, approaches: Dictionary = {}) -> Dictionary:
	var code := "broken" if kind == "reverse" else "collision" if kind == "swap" else kind
	var messages := {"broken": "轨道未接通", "reverse": "小艇从汇口的出口逆向驶入", "collision": "小艇同拍进了同一格", "swap": "小艇在同一条轨道上对向换位", "order": "归队顺序不对", "cycle": "当前路线会一直绕行"}
	var error := {"code": code, "kind": kind, "message": messages[kind], "cells": cells, "tick": tick, "boats": ids, "approaches": approaches}
	if kind != "cycle":
		error.attempts = attempts
	return {"status": "failure", "frames": frames, "error": error, "arrivals": frames.back().arrivals.duplicate(), "ticks": frames.size() - 1}


static func simulate(level: Dictionary, tracks: Dictionary) -> Dictionary:
	var valid := validate_tracks(level, tracks)
	if not valid.ok:
		return {"status": "failure", "frames": [], "error": {"code": valid.code, "kind": valid.code, "message": valid.reason, "cells": [], "tick": 0, "approaches": {}, "boats": []}, "arrivals": [], "ticks": 0}
	var boats := []
	for s in level.ships:
		boats.append({"id": s.id, "x": s.x, "y": s.y, "arrived": false})
	boats.sort_custom(func(a, b): return a.id < b.id)
	var arrivals := []
	var frames := [{"tick": 0, "boats": boats, "arrivals": arrivals}]
	var seen := {}
	while true:
		var tick := frames.size()
		var state := str([boats, arrivals])
		if seen.has(state):
			var cells := []
			var ids := []
			for b in boats:
				if not b.arrived:
					cells.append([b.x, b.y])
					ids.append(b.id)
			return _failure(frames, "cycle", cells, tick, [], ids)
		seen[state] = true
		var steps := []
		var bad := []
		var bad_ids := []
		var kind := ""
		for b in boats:
			if b.arrived:
				continue
			var move := _move(level, tracks, b)
			if move.has("step"):
				steps.append(move.step)
			if move.kind != "":
				if kind.is_empty():
					kind = move.kind
				if move.cell not in bad:
					bad.append(move.cell)
				bad_ids.append(b.id)
		var hits := []
		var hit_ids := []
		var hit_kind := ""
		for i in steps.size():
			var a: Dictionary = steps[i]
			for j in range(i + 1, steps.size()):
				var b: Dictionary = steps[j]
				if a.to == b.to:
					hits.append(a.to)
					if hit_kind == "":
						hit_kind = "collision"
				elif a.to == b.from and b.to == a.from:
					hits.append_array([a.to, b.to])
					if hit_kind == "":
						hit_kind = "swap"
				else:
					continue
				if a.id not in hit_ids:
					hit_ids.append(a.id)
				if b.id not in hit_ids:
					hit_ids.append(b.id)
		if not bad.is_empty():
			for p in hits:
				if p not in bad:
					bad.append(p)
			return _failure(frames, kind, bad, tick, steps, bad_ids)
		if not hits.is_empty():
			return _failure(frames, hit_kind, hits, tick, steps, hit_ids, _approaches(level, tracks, hit_ids))
		var next := boats.duplicate(true)
		var next_arrivals := arrivals.duplicate()
		for step in steps:
			var arrived: bool = step.to == [level.exit.x, level.exit.y]
			if arrived and level.order[next_arrivals.size()] != step.id:
				var ids := [level.order[next_arrivals.size()], step.id]
				return _failure(frames, "order", [step.to], tick, steps, ids, _approaches(level, tracks, ids))
			for b in next:
				if b.id == step.id:
					b.x = step.to[0]
					b.y = step.to[1]
					b.dir = step.dir
					b.arrived = arrived
					break
			if arrived:
				next_arrivals.append(step.id)
		boats = next
		arrivals = next_arrivals
		frames.append({"tick": tick, "boats": boats, "arrivals": arrivals})
		if arrivals.size() == boats.size():
			return {"status": "success", "frames": frames, "error": null, "arrivals": arrivals, "ticks": tick}
	return {}
