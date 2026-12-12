extends RefCounted
## A disposable presentation clock. Never changes simulation, rails or persistence.
const Model := preload("res://scenes/starport-convoy/convoy_model.gd")

var active := false
var generation := 0
var returning := false
var reduced := false
var elapsed := 0.0
var code := ""
var kind := ""
var ids: Array = []
var expected := ""
var attempts: Array = []
var directions: Dictionary = {}
var cycle_paths: Dictionary = {}
var contacts: Array = []
var blocked_cells: Array = []
var return_from: Dictionary = {}


func clear() -> void:
	generation += 1
	active = false
	returning = false
	elapsed = 0.0
	code = ""
	kind = ""
	ids.clear()
	expected = ""
	attempts.clear()
	directions.clear()
	cycle_paths.clear()
	contacts.clear()
	blocked_cells.clear()
	return_from.clear()


func start(level: Dictionary, run: Dictionary, reduce: bool) -> void:
	clear()
	active = true
	reduced = reduce
	var error: Dictionary = run.error
	code = error.get("code", "broken")
	kind = error.get("kind", code)
	ids = error.get("boats", []).duplicate()
	attempts = error.get("attempts", []).duplicate(true)
	if code == "order":
		# The model reports [next required boat, boat attempting the exit].
		# Only the second boat owns the blocked pose on the board.
		expected = ids.pop_front()
	for step in attempts:
		if step.id in ids:
			directions[step.id] = Vector2(step.to[0] - step.from[0], step.to[1] - step.from[1])
	if code == "broken" and not run.frames.is_empty():
		# A dead end has no outgoing attempt. Brake in the incoming direction.
		for boat in run.frames.back().boats:
			if boat.id in ids and not directions.has(boat.id):
				var heading := Model.NAMES.find(boat.get("dir", ""))
				if heading >= 0:
					directions[boat.id] = Vector2(Model.STEPS[heading])
	if code == "collision":
		for i in attempts.size():
			for j in range(i + 1, attempts.size()):
				var a: Dictionary = attempts[i]
				var b: Dictionary = attempts[j]
				if a.id not in ids or b.id not in ids:
					continue
				if a.to == b.to:
					contacts.append(Vector2(a.to[0], a.to[1]))
				elif a.to == b.from and b.to == a.from:
					contacts.append((Vector2(a.from[0], a.from[1]) + Vector2(a.to[0], a.to[1])) * .5)
	for pair in error.get("cells", []):
		var point := Vector2i(pair[0], pair[1])
		if Rect2i(0, 0, level.w, level.h).has_point(point) and pair not in level.blocks:
			blocked_cells.append(point)
	# A broken move can target a crate or the outer edge. Its visible marker stays
	# on the last legal rail, never permanently on a crate or outside the board.
	if code == "broken" and blocked_cells.is_empty() and not run.frames.is_empty():
		for boat in run.frames.back().boats:
			if boat.id in ids:
				blocked_cells.append(Vector2i(boat.x, boat.y))
	if code == "cycle":
		for id in ids:
			var states: Array = []
			for frame in run.frames:
				for boat in frame.boats:
					if boat.id == id:
						states.append(boat)
			if states.size() < 2:
				continue
			var last: Dictionary = states.back()
			for i in range(states.size() - 2, -1, -1):
				var prior: Dictionary = states[i]
				if prior.x == last.x and prior.y == last.y and prior.get("dir", "") == last.get("dir", "") and prior.get("wait", 0) == last.get("wait", 0):
					var loop: Array = []
					for state in states.slice(i):
						loop.append(Vector2i(state.x, state.y))
					cycle_paths[id] = loop
					break


func begin_return(boats: Array, reduce: bool) -> void:
	clear()
	reduced = reduce
	returning = not reduced
	if returning:
		for boat in boats:
			return_from[boat.id] = boat.at


func advance(delta: float) -> void:
	if not is_animating():
		return
	elapsed += maxf(0.0, delta)
	if returning and elapsed >= .25:
		returning = false
		return_from.clear()


func settle() -> void:
	if active:
		elapsed = .74
	if returning:
		returning = false
		return_from.clear()


func is_animating() -> bool:
	return returning or (active and elapsed < (.12 if reduced else .74))


func effect_alpha() -> float:
	return clampf(elapsed / (.12 if reduced else .16), 0.0, 1.0) if active else 0.0


func evidence_alpha() -> float:
	if not active:
		return 0.0
	var progress := clampf(elapsed / .12 if reduced else (elapsed - .34) / .11, 0.0, 1.0)
	return progress if reduced else 1.0 - pow(1.0 - progress, 3)


func button_alpha() -> float:
	return clampf(elapsed / .12 if reduced else (elapsed - .38) / .18, 0.0, 1.0) if active else 0.0


func edge_glow() -> float:
	return sin(clampf((elapsed - .34) / .40, 0.0, 1.0) * PI) if active and not reduced else 0.0


func order_mark_alpha() -> float:
	if not active or code != "order":
		return 0.0
	return 1.0 if reduced else smoothstep(.16, .24, elapsed)


func expected_hop() -> float:
	if reduced or code != "order" or not active or elapsed <= .16 or elapsed >= .45:
		return 0.0
	return 4.0 * sin(PI * inverse_lerp(.16, .45, elapsed))


func barrier_shake() -> float:
	if reduced or not active or kind != "order" or elapsed >= .22:
		return 0.0
	var p := elapsed / .22
	return 2.0 * (1.0 - p) * sin(TAU * p)


func has_dizzy_stars() -> bool:
	# The model uses collision for both a shared destination and a head-on swap.
	return active and code in ["order", "collision"]


func dizzy_alpha() -> float:
	if not has_dizzy_stars():
		return 0.0
	return 1.0 if reduced else evidence_alpha()


func dizzy_angle(ambient: float) -> float:
	if reduced or not has_dizzy_stars():
		return 0.0
	# The stars start after recoil. At .74 s the idle clock takes over continuously.
	return TAU * (clampf(elapsed - .34, 0.0, .40) + ambient) / 1.65


func sheen_progress(ambient: float) -> float:
	if reduced or not active or kind != "order" or is_animating():
		return -1.0
	var t := fposmod(ambient, 1.85)
	return smoothstep(0.0, .65, t) if t < .65 else -1.0


func cycle_progress() -> float:
	return clampf(elapsed / .16, 0.0, 1.0)


func pose(id: String, cell_size: float, ambient := 0.0) -> Dictionary:
	var result := {"offset": Vector2.ZERO, "tilt": 0.0, "oops": 0.0}
	if not active or id not in ids:
		return result
	result.oops = clampf(elapsed / .12 if reduced else (elapsed - .16) / .18, 0.0, 1.0)
	if reduced:
		return result
	if elapsed >= .34:
		if kind == "order":
			result.tilt = .035 * sin(dizzy_angle(ambient))
		return result
	var amount := .28 if code == "order" else .26 if code == "collision" else .22
	var progress := 1.0 - pow(1.0 - clampf(elapsed / .16, 0.0, 1.0), 3)
	var shake := 0.0
	if elapsed > .16:
		var p := clampf((elapsed - .16) / .18, 0.0, 1.0)
		var back := 1.0 + 2.70158 * pow(p - 1.0, 3) + 1.70158 * pow(p - 1.0, 2)
		progress = 1.0 - back
		shake = sin(p * TAU * 2) * (1.0 - p) * 2.0
	var direction: Vector2 = directions.get(id, Vector2.ZERO)
	result.offset = direction * cell_size * amount * progress + direction.orthogonal() * shake
	result.tilt = -.045 * progress * direction.x
	if code == "cycle":
		result.offset = Vector2(sin(elapsed / .34 * TAU * 2) * 1.5 * sin(elapsed / .34 * PI), 0)
		result.tilt = result.offset.x * .02
	return result


func return_position(id: String, destination: Vector2) -> Vector2:
	if not returning:
		return destination
	var progress := .5 - cos(clampf(elapsed / .25, 0, 1) * PI) * .5
	return (return_from.get(id, destination) as Vector2).lerp(destination, progress)
