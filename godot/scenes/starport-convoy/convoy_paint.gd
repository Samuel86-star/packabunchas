extends RefCounted

const Text := preload("res://shared/canvas_text.gd")
const Nav := preload("res://shared/route_nav_keys.gd")
const INK := Color("#422819")
const CREAM := Color("#f5e0b7")
const ERROR := Color("#d8795b")
const GREEN := Color("#547952")
const PLAY := "res://assets/convoy-play/"
const CHART := "res://assets/chart-play/"
const SIGNAL := "res://assets/signal-play/"
const SHARED := {
	"paper": CHART + "goal_paper_card.png", "plaque": CHART + "tray_plaque_brass.png",
	"small_paper": CHART + "paper_small_button.png", "return": CHART + "return_teal_idle.png",
	"return_pressed": CHART + "return_teal_pressed.png",
	"glow": CHART + "chart_star_glow.png", "sparkle": CHART + "chart_sparkle.png",
	"leather": SIGNAL + "leather-base.png", "key": SIGNAL + "leather-tool.png",
	"pressed": SIGNAL + "leather-tool-pressed.png", "disabled": SIGNAL + "leather-tool-disabled.png",
	"undo": SIGNAL + "tool-undo.png", "hint": SIGNAL + "tool-hint.png",
	"play": "res://assets/bridge-play/trial_triangle.png",
}
const SIDES := [Vector2.UP, Vector2.RIGHT, Vector2.DOWN, Vector2.LEFT]
const PORTS := {"N": Vector2.UP, "E": Vector2.RIGHT, "S": Vector2.DOWN, "W": Vector2.LEFT}
const CARTS := {"a": "mint", "b": "coral", "c": "nebula"}

var _textures: Dictionary = {}
var _bounds: Dictionary = {}
var _marks: Dictionary = {}
var _font: FontVariation
var _placement := Transform2D.IDENTITY


func _init() -> void:
	var body := preload("res://assets/star-journal.ttf").duplicate() as FontFile
	var journal := preload("res://assets/convoy-play/starport-journal.ttf").duplicate() as FontFile
	var display := preload("res://assets/storybook-display.ttf").duplicate() as FontFile
	for face in [body, journal, display]:
		face.generate_mipmaps = false
		face.oversampling = 1.0
	body.fallbacks = [journal, display, ThemeDB.fallback_font]
	_font = FontVariation.new()
	_font.base_font = body
	_font.variation_embolden = 0.28


func texture(key: String) -> Texture2D:
	if not _textures.has(key):
		var path: String = SHARED.get(key, PLAY + key + "@2x.png")
		_textures[key] = load(path) if ResourceLoader.exists(path) else null
	return _textures[key]


func image(c: CanvasItem, key: String, box: Rect2, alpha := 1.0, color := Color.WHITE) -> void:
	var tex := texture(key)
	if tex != null and alpha > 0.0:
		color.a *= alpha
		var region := Rect2(Vector2.ZERO, tex.get_size())
		if key in ["paper", "leather"]:
			region = region.grow_individual(-1, 0, -1, 0)
		c.draw_texture_rect_region(tex, box, region, color)


func measure(c: CanvasItem, copy: String, point_size: float, center: Vector2) -> Dictionary:
	var physical := Text.physical_transform(c) * _placement
	var scale := physical.get_scale().abs()
	var pixels := maxi(1, roundi(point_size * scale.x))
	var key := "%s|%d" % [copy, pixels]
	if not _bounds.has(key):
		_bounds[key] = Text.ink_bounds(_font, copy, pixels)
	var ink: Rect2 = _bounds[key]
	var requested := physical * center
	var origin := (requested - ink.get_center()).round()
	return {"pixels": pixels, "center": center, "physical": physical, "ink": ink,
		"baseline": physical.affine_inverse() * origin,
		"delta": (origin + ink.get_center() - requested) / scale}


func words(c: CanvasItem, copy: String, center: Vector2, point_size: float,
		color: Color, alpha := 1.0, mark := "") -> void:
	if copy.is_empty() or alpha <= 0.0:
		return
	var run := measure(c, copy, point_size, center)
	color.a *= alpha
	Text.draw_pixel_aligned(c, _font, copy, _placement * run.baseline, run.pixels, color, Text.physical_transform(c))
	c.draw_set_transform_matrix(_placement)
	if not mark.is_empty():
		_marks[mark] = {"copy":copy, "target": center, "delta":run.delta, "ink":run.ink.size}


func measurements() -> Dictionary:
	return _marks.duplicate(true)


func _tone(color: Color, alpha: float) -> Color:
	color.a *= alpha
	return color


func _pill(c: CanvasItem, rect: Rect2, fill: Color, edge: Color, radius: int, width := 1) -> void:
	var skin := StyleBoxFlat.new()
	skin.bg_color = fill
	skin.border_color = edge
	skin.set_border_width_all(width)
	skin.set_corner_radius_all(radius)
	c.draw_style_box(skin, rect)


func background(c: CanvasItem, b: Control) -> void:
	var rect := Rect2(Vector2.ZERO, b.layout.view)
	var tex := texture("convoy_yard_workshop")
	c.draw_rect(rect, Color("#3b383a"))
	if tex == null:
		return
	var source := Rect2(0, 352, 1440, 2560) if b.layout.compact else Rect2(0, 0, 1440, 3116)
	c.draw_texture_rect_region(tex, rect, source)
	var energy: float = b.motion.electrify()
	var water := texture("convoy_water_shimmer")
	var lamp := texture("convoy_lantern_glow")
	if water != null:
		var drift := sin(b.ambient * TAU / 5.0) * 2.2
		c.draw_texture_rect_region(water, Rect2(Vector2(drift, 0), rect.size), source, Color(1,1,1,0.45 + 0.3 * energy))
	if lamp != null:
		var strength := 0.89 + 0.07 * sin(b.ambient * TAU / 6.6) + 0.1 * energy
		c.draw_texture_rect_region(lamp, rect, source, Color(1,1,1,strength))


func _rivets(c: CanvasItem, at: Vector2, radius: float, alpha := 1.0) -> void:
	c.draw_circle(at + Vector2(0, 0.6), radius + 0.55, _tone(Color("#634321"), alpha), true, -1, true)
	c.draw_circle(at, radius, _tone(Color("#b48144"), alpha), true, -1, true)
	c.draw_circle(at - Vector2(0.6,0.6), radius * 0.51, _tone(Color("#e5bf79"), alpha), true, -1, true)


func _well(c: CanvasItem, b: Control) -> void:
	var well: Rect2 = b.layout.well
	_pill(c, Rect2(well.position + Vector2(0, 2), well.size), Color("#1a211fc7"), Color.TRANSPARENT, 9, 0)
	_pill(c, well, Color("#9a693e"), Color("#52391f"), 8, 1)
	_pill(c, well.grow(-1.4), Color("#c39859"), Color("#e6c082"), 7, 1)
	_pill(c, well.grow(-b.layout.rim + 0.6), Color("#1c4240"), Color("#624629"), 4, 1)
	var stone := texture("convoy_board_stone")
	var inside: Rect2 = b.layout.grid
	if stone != null:
		c.draw_texture_rect(stone, inside, false)
	for x in range(1, int(well.size.x / 5) - 1):
		for y in [well.position.y + 3.1, well.end.y - 3.1]:
			var at := Vector2(well.position.x + x * 5, y)
			c.draw_line(at - Vector2(0, 0.65), at + Vector2(0, 0.65), Color("#8d663f91"), 0.7, true)
	var pin := (float(b.layout.rim) + 1.0) / 2.0
	for x in [well.position.x + pin, well.end.x - pin]:
		for y in [well.position.y + pin, well.end.y - pin]:
			_rivets(c, Vector2(x, y), 1.7 if b.layout.compact else 2.0)
	var step: float = b.layout.cell
	for x in range(int(b.attempt.level.w) + 1):
		var px := inside.position.x + x * step
		c.draw_line(Vector2(px, inside.position.y), Vector2(px, inside.end.y), Color("#9bb9a05c"), 0.75, true)
	for y in range(int(b.attempt.level.h) + 1):
		var py := inside.position.y + y * step
		c.draw_line(Vector2(inside.position.x, py), Vector2(inside.end.x, py), Color("#9bb9a05c"), 0.75, true)


func _screen_point(b: Control, key: String) -> Vector2:
	var pair := key.split(",")
	return b.cell_center(Vector2i(pair[0].to_int(), pair[1].to_int()))


func _rail_path(center: Vector2, dirs: Array[Vector2], extent: float, offset: float) -> PackedVector2Array:
	var a := dirs[0]
	if dirs.size() == 1:
		return PackedVector2Array([center + a.orthogonal() * offset, center + a * extent + a.orthogonal() * offset])
	var z := dirs[1]
	if z == -a:
		return PackedVector2Array([center + a * extent + a.orthogonal() * offset, center + z * extent + a.orthogonal() * offset])
	# Adjacent ports share an exact quarter-circle with the corner as its center.
	var corner := center + (a + z) * extent
	var arc := PackedVector2Array()
	for i in 17:
		var angle := i * PI / 32.0
		arc.append(corner - (z * cos(angle) + a * sin(angle)) * (extent + offset))
	return arc


func _rails(c: CanvasItem, at: Vector2, dirs: Array[Vector2], cell: float, fixed: bool,
		ghost: bool, power: float, alpha := 1.0) -> void:
	if dirs.is_empty():
		return
	var half := cell / 2.0
	var gauge := cell * 0.106
	var path := _rail_path(at, dirs, half, 0.0)
	var wood := Color("#906140") if fixed else Color("#c39565")
	var wood_edge := Color("#573d30") if fixed else Color("#815c43")
	var metal := Color("#dba064") if fixed else Color("#deebe7")
	var flank := Color("#7b4d2c") if fixed else Color("#5e817f")
	if not ghost:
		var length := (path[0].distance_to(path[-1]) if path.size() == 2 else PI * half / 2.0)
		var count := maxi(1, roundi(length / (cell * 0.25)))
		for i in count:
			var fraction := (float(i) + 0.5) / count
			var p: Vector2
			var tangent: Vector2
			if dirs.size() == 2 and dirs[0] != -dirs[1]:
				var angle := fraction * PI / 2.0
				var radial := dirs[1] * cos(angle) + dirs[0] * sin(angle)
				p = at + (dirs[0] + dirs[1] - radial) * half
				tangent = dirs[1] * sin(angle) - dirs[0] * cos(angle)
			else:
				p = path[0].lerp(path[-1], fraction)
				tangent = (path[-1] - path[0]).normalized()
			var normal := tangent.orthogonal()
			var left := p - normal * gauge * 1.28
			var right := p + normal * gauge * 1.28
			c.draw_line(left + tangent * 0.55, right + tangent * 0.55, _tone(wood_edge, alpha), 3.5, true)
			c.draw_line(left, right, _tone(wood, alpha), 2.6, true)
			c.draw_line(left - tangent * 0.63, right - tangent * 0.63, _tone(wood.lightened(0.22), alpha), 0.58, true)
			if fixed:
				for dot in [p + normal * gauge * 1.17, p - normal * gauge * 1.17]:
					c.draw_circle(dot, 0.55, _tone(metal, alpha), true, -1, true)
	for side in [-1.0, 1.0]:
		var rail := _rail_path(at, dirs, half, gauge * side)
		if ghost:
			_dashed_rail(c, rail, _tone(Color("#c8edf1"), alpha * 0.88))
		else:
			c.draw_polyline(rail, _tone(flank.darkened(0.3), alpha), 3.8, true)
			c.draw_polyline(rail, _tone(flank, alpha), 2.65, true)
			c.draw_polyline(rail, _tone(metal.lerp(Color("#f2c578"), power), alpha), 1.25, true)
	if ghost:
		for dir in dirs:
			c.draw_circle(at + dir * (half - 1.0), 1.35, _tone(CREAM, alpha), true, -1, true)


func _dashed_rail(c: CanvasItem, points: PackedVector2Array, color: Color) -> void:
	const INK_LENGTH := 3.3
	const PERIOD := 5.8
	var distance := 0.0
	for i in range(points.size() - 1):
		var length := points[i].distance_to(points[i+1])
		var consumed := 0.0
		while consumed < length - 0.001:
			var cycle := fposmod(distance + consumed, PERIOD)
			var visible := cycle < INK_LENGTH - 0.001
			var step := minf(length - consumed, (INK_LENGTH if visible else PERIOD) - cycle)
			if step < .001:
				step = minf(.001, length - consumed)
			if visible:
				c.draw_line(points[i].lerp(points[i+1], consumed / length),
					points[i].lerp(points[i+1], (consumed + step) / length), color, 1.5, true)
			consumed += step
		distance += length


func _sides(mask: int) -> Array[Vector2]:
	var result: Array[Vector2] = []
	for i in 4:
		if mask & (1 << i):
			result.append(SIDES[i])
	return result


func cart_on_rail(at: Vector2, cell: float, mask: int, edge := Vector2.ZERO, toward := 0.0) -> Vector2:
	var directions := _sides(mask)
	if directions.size() < 2:
		return at + edge * cell * 0.5 * toward
	var rail := _rail_path(at, directions, cell * 0.5, 0.0)
	var timeline := 0.5
	if edge != Vector2.ZERO:
		timeline = lerpf(0.5, 0.0 if directions[0] == edge else 1.0, toward)
	var sample := (rail.size() - 1) * timeline
	var index := mini(floori(sample), rail.size() - 2)
	return rail[index].lerp(rail[index+1], sample - index)


func _arrow(c: CanvasItem, from: Vector2, to: Vector2, color: Color, width := 1.7) -> void:
	var basis := (to - from).normalized()
	var side := basis.orthogonal()
	c.draw_line(from, to - basis * 2.2, color, width, true)
	c.draw_colored_polygon(PackedVector2Array([to, to - basis * 4 + side * 2.7, to - basis * 4 - side * 2.7]), color)


func _junction(c: CanvasItem, at: Vector2, fixture: Dictionary, cell: float, power: float) -> void:
	for port in fixture.inputs + [fixture.output]:
		var dirs: Array[Vector2] = [PORTS[port]]
		_rails(c, at, dirs, cell, true, false, power)
	for layer in [[0.313, "#202c27"], [0.294, "#c09759"], [0.251, "#66442d"], [0.227, "#815933"]]:
		c.draw_circle(at, cell * layer[0], Color(layer[1]), true, -1, true)
	for port in fixture.inputs:
		var dir: Vector2 = PORTS[port]
		_arrow(c, at + dir * cell * 0.21, at + dir * cell * 0.052, CREAM, 2.5)
	var out: Vector2 = PORTS[fixture.output]
	_arrow(c, at, at + out * cell * 0.252, CREAM, 2.9)


func _box(at: Vector2, width: float, height: float) -> Rect2:
	return Rect2(at - Vector2(width, height) / 2.0, Vector2(width, height))


func _cart(c: CanvasItem, id: String, at: Vector2, diameter: float, happy := false, opacity := 1.0) -> void:
	var identity: String = CARTS.get(id, "mint")
	var sprite := "convoy_cart_" + identity + ("_happy" if happy else "")
	image(c, sprite, _box(at, diameter, diameter), opacity)
	var number := str("abc".find(id) + 1)
	words(c, number, at + Vector2(0, diameter * 0.176), maxf(6.0, diameter * 0.21), INK, opacity)


func board(c: CanvasItem, b: Control) -> void:
	var scale: float = b.motion.board_scale()
	var center: Vector2 = b.layout.well.get_center()
	_placement = Transform2D(0.0, Vector2.ONE * scale, 0.0, center * (1.0 - scale) + Vector2(0, b.motion.board_lift()) + b.motion.shake_offset())
	c.draw_set_transform_matrix(_placement)
	_well(c, b)
	var cell: float = b.layout.cell
	var tracks: Dictionary = b.view_tracks()
	var energy: float = b.motion.electrify()
	var power: float = energy
	if b.motion.playing and b.motion.time < 0.65:
		power = 0.0
	for k in b.attempt.level.fixed:
		_rails(c, _screen_point(b, k), _sides(int(b.attempt.level.fixed[k])), cell, true, false, power)
	var transition: float = (1.0 - b.track_feedback) * 0.18
	for k in tracks:
		var changed: bool = b.track_feedback > 0.0 and not b.get("_show_previous") and int(tracks[k]) != int(b.track_before.get(k, 0))
		var solid := 1.0
		if changed:
			solid = 1.0 - pow(1.0 - clampf(transition / 0.13, 0.0, 1.0), 3)
			_rails(c, _screen_point(b, k), _sides(int(tracks[k])), cell, false, true, 0.0, (1.0-solid)*0.55)
		_rails(c, _screen_point(b, k), _sides(int(tracks[k])), cell, false, false,
			maxf(power, 0.36 * b.track_feedback if changed else 0.0), solid)
	if b.track_feedback > 0.0 and not b.get("_show_previous"):
		for k in b.track_before:
			if not tracks.has(k):
				_rails(c, _screen_point(b, k), _sides(int(b.track_before[k])), cell, false, false,
					0.0, 1.0 - smoothstep(0.0, 0.12, transition))
	for k in b.attempt.level.junctions:
		_junction(c, _screen_point(b, k), b.attempt.level.junctions[k], cell, power)
	_join_rail_ends(c, b, tracks, cell)
	if b.motion.playing:
		_route_light(c, b, cell)
	for v in b.attempt.level.blocks:
		var at: Vector2 = b.cell_center(Vector2i(int(v[0]), int(v[1])))
		image(c, "convoy_crate", _box(at, cell * 0.87, cell * 0.87))
	for k in b.preview_tracks():
		if not tracks.has(k) or int(tracks[k]) != int(b.preview[k]):
			_rails(c, _screen_point(b, k), _sides(int(b.preview[k])), cell, false, true, 0.0, 0.86)
	for position in b.erase_preview():
		_pill(c, _box(b.cell_center(position), cell - 4, cell - 4), Color("#cc925047"), Color("#ead5a6a0"), 4, 1)
	for position in b.hint_cells:
		_pill(c, _box(b.cell_center(b.cell_of(position)), cell - 4, cell - 4), Color("#e6b25a28"), Color("#f0c77e"), 4, 1)
	for boat in b.visible_boats():
		_cart(c, boat.id, boat.at, cell * 0.92, boat.happy, boat.alpha)
	var exit: Vector2 = b.cell_center(Vector2i(int(b.attempt.level.exit.x), int(b.attempt.level.exit.y)))
	_gate(c, exit, cell, b.attempt.completed, b.arrive_glow, energy)
	_diagnosis(c, b)
	_placement = Transform2D.IDENTITY
	c.draw_set_transform_matrix(_placement)


func _join_rail_ends(c: CanvasItem, b: Control, tracks: Dictionary, cell: float) -> void:
	var level: Dictionary = b.attempt.level
	var masks: Dictionary = tracks.duplicate()
	masks.merge(level.fixed)
	for key: String in level.junctions:
		var fixture: Dictionary = level.junctions[key]
		var mask := 0
		for port in fixture.inputs + [fixture.output]:
			mask |= 1 << SIDES.find(PORTS[port])
		masks[key] = mask
	for key: String in masks:
		var coords := key.split(",")
		var here := Vector2i(int(coords[0]), int(coords[1]))
		for index: int in [1, 2]:
			var dir: Vector2 = SIDES[index]
			var neighbor := here + Vector2i(dir)
			var neighbor_key := "%d,%d" % [neighbor.x, neighbor.y]
			if not (int(masks[key]) & (1 << index)) or not (int(masks.get(neighbor_key, 0)) & (1 << ((index + 2) % 4))):
				continue
			var at: Vector2 = b.cell_center(here) + dir * cell * 0.5
			for signum: float in [-1.0, 1.0]:
				var join := at + dir.orthogonal() * cell * 0.106 * signum
				var tint := Color("#dba064") if not tracks.has(key) else Color("#deebe7")
				c.draw_line(join - dir * 1.1, join + dir * 1.1, tint, 1.25, true)


func _route_light(c: CanvasItem, b: Control, cell: float) -> void:
	var duration := 0.34 if b.motion.tier == "C" else 0.80
	var time: float = b.motion.time
	if time > duration + 0.25:
		return
	var fade := 1.0 - smoothstep(duration, duration + 0.25, time)
	var progress := clampf(time / duration, 0, 1)
	for cells: Array in b.dispatch_paths().values():
		var path := PackedVector2Array()
		for i in cells.size():
			var at: Vector2 = b.cell_center(cells[i])
			var dirs: Array[Vector2] = []
			if i > 0:
				dirs.append(Vector2(cells[i-1] - cells[i]))
			if i + 1 < cells.size():
				dirs.append(Vector2(cells[i+1] - cells[i]))
			if dirs.is_empty():
				continue
			var key := "%d,%d" % [cells[i].x, cells[i].y]
			var portion := _rail_path(at, dirs, cell * 0.5, 0)
			if dirs.size() == 2 and b.attempt.level.junctions.has(key):
				portion = PackedVector2Array([at + dirs[0] * cell * 0.5, at, at + dirs[1] * cell * 0.5])
			elif i == cells.size() - 1:
				portion.reverse()
			for point in portion:
				if path.is_empty() or path[-1].distance_squared_to(point) > 0.0001:
					path.append(point)
		var curve := Curve2D.new()
		curve.bake_interval = 3.0
		for point in path:
			curve.add_point(point)
		var length := curve.get_baked_length()
		if length < 1.0:
			continue
		var head := progress * length
		var tail := maxf(0.0, head - cell * 1.35)
		var pulse := PackedVector2Array()
		var spine := PackedVector2Array()
		for d in range(0, ceili(head), 3):
			var point := curve.sample_baked(d)
			spine.append(point)
			if d >= tail:
				pulse.append(point)
		var lead := curve.sample_baked(head)
		spine.append(lead)
		pulse.append(lead)
		if spine.size() > 1:
			c.draw_polyline(spine, _tone(Color("#dfa44f"), 0.48 * fade), 2.5, true)
		if pulse.size() > 1:
			c.draw_polyline(pulse, _tone(Color("#f8a94e"), 0.32 * fade), 9.5, true)
			c.draw_polyline(pulse, _tone(Color("#fbc361"), 0.82 * fade), 4.4, true)
			c.draw_polyline(pulse, _tone(Color("#ffe1a0"), fade), 2.0, true)
		image(c, "glow", _box(lead, 24, 24), 0.85 * fade, Color("#faca75"))
		c.draw_circle(lead, 2.6, _tone(Color("#ffe3a0"), fade), true, -1, true)


func _gate(c: CanvasItem, at: Vector2, cell: float, dispatched := false, arrived := 0.0, energy := 0.0) -> void:
	var box := _box(at - Vector2(0, cell * 0.045), cell * 0.90, cell * 0.86)
	image(c, "convoy_exit_gate", box)
	var lamp := box.get_center() - Vector2(0, box.size.y * 0.085)
	if dispatched:
		var radius := cell * (0.22 + 0.045 * energy)
		for ring in range(9, 0, -1):
			c.draw_circle(lamp, radius * ring / 9.0, Color(0.34, 0.92, 0.57, 0.066 + energy * 0.013), true, -1, true)
		c.draw_circle(lamp, cell * 0.085, Color("#5eba83"), true, -1, true)
		c.draw_circle(lamp - Vector2(0.4,0.7), cell * 0.049, Color("#beefb1"), true, -1, true)
		image(c, "convoy_signal_post", _box(at + Vector2(cell * 0.32, -cell * 0.19), cell * 0.38, cell * 0.38))
	elif arrived > 0.0:
		image(c, "glow", _box(lamp, cell * 0.65, cell * 0.65), arrived, Color("#f3bd69"))
		for i in 4:
			var star := lamp + Vector2.from_angle(i * TAU / 4.0 + 0.3) * (1 - arrived) * cell * 0.42
			image(c, "sparkle", _box(star, 7, 7), arrived, Color("#ffd28a"))
	var plate := _box(at + Vector2(0, cell * 0.268), maxf(31.0, cell * .68), maxf(16.0, cell * .31))
	var plate_tex := texture("convoy_exit_gate")
	if plate_tex:
		# Use the gate's own blank, riveted brass sign. Its authored net writing
		# area is narrower than two legible glyphs at mobile board scale.
		var source := Rect2(45, 116, 71, 33)
		c.draw_texture_rect_region(plate_tex, plate, source)
	words(c, "出口", plate.get_center(), maxf(10.5, cell * .21), Color("#412913"), 1.0, "exit")


func _diagnosis(c: CanvasItem, b: Control) -> void:
	var cell: float = b.layout.cell
	for trace in b.diagnosis_paths():
		for i in range(1, trace.size()):
			var a: Vector2 = b.cell_center(b.cell_of(trace[i - 1]))
			var z: Vector2 = b.cell_center(b.cell_of(trace[i]))
			c.draw_dashed_line(a,z,Color("#f4c080b1"),2.1,4.0,true,true)
	for entry in b.diagnosis_attempts():
		var a: Vector2 = b.cell_center(b.cell_of(entry.from))
		var z: Vector2 = b.cell_center(b.cell_of(entry.to))
		if not b.layout.grid.has_point(z):
			z = a.lerp(z, 0.43)
		c.draw_dashed_line(a, z, ERROR, 2.0, 4.0, true, true)
		_arrow(c, a.lerp(z, 0.73), z, ERROR, 2.0)
	for item in b.diagnosis_marks():
		var at: Vector2 = b.cell_center(b.cell_of(item))
		if not b.layout.grid.has_point(at):
			continue
		var box := _box(at, cell - 4.0, cell - 4.0)
		_pill(c, box, Color("#a7472b29"), ERROR, 5, 1)
		var x := at + Vector2(cell * 0.32, -cell * 0.32)
		c.draw_circle(x, 4.4, Color("#694238"), true, -1, true)
		c.draw_line(x - Vector2(2,2), x + Vector2(2,2), ERROR, 1.3, true)
		c.draw_line(x + Vector2(-2,2), x + Vector2(2,-2), ERROR, 1.3, true)


func _goal(c: CanvasItem, b: Control, alpha: float) -> void:
	var rect: Rect2 = b.layout.goal
	var loft := Vector2(0, -36 * (1 - alpha))
	rect.position += loft
	image(c, "paper", rect, alpha)
	var compact: bool = b.layout.compact
	var divider := rect.end.x - (83 if compact else 96)
	_rivets(c, Vector2(rect.position.x + 7, rect.get_center().y), 1.2, alpha)
	_rivets(c, Vector2(rect.end.x - 7, rect.get_center().y), 1.2, alpha)
	c.draw_line(Vector2(divider,rect.position.y+9), Vector2(divider,rect.end.y-9), _tone(Color("#97683b78"), alpha), 0.8, true)
	var left := (rect.position.x + 13 + divider) / 2.0
	var right := (divider + rect.end.x - 13) / 2.0
	var title := "第%d关 · %s" % [int(b.attempt.level.id), b.attempt.level.title]
	words(c, title, Vector2(left, rect.position.y + (14 if compact else 18)), 13.6 if compact else 17, INK, alpha, "title")
	var order: Array = b.attempt.level.order
	var row_y := rect.end.y - (16 if compact else 20)
	var step := 34.0 if compact else 39.0
	var label_x := left - order.size() * step / 2.0 + 5.0
	words(c, "归队顺序", Vector2(label_x - 16, row_y), 9.2 if compact else 11, INK, alpha)
	var arrivals: Array = b.arrivals()
	for i in order.size():
		var at := Vector2(label_x + 19.0 + step * i, row_y - 1.3)
		var landed: bool = order[i] in arrivals
		var pop := 1.0 + 0.14 * sin(b.arrive_glow * PI) if landed and arrivals.back() == order[i] else 1.0
		_cart(c, order[i], at, (26 if compact else 31) * pop, landed, alpha)
		if landed:
			c.draw_circle(at + Vector2(8,-7), 4.35, _tone(Color("#497554"), alpha), true, -1, true)
			words(c, "✓", at + Vector2(8,-7), 6.7, CREAM, alpha)
		if i + 1 < order.size():
			var arrow := _tone(Color("#9c743f"), alpha)
			_arrow(c, at + Vector2(13, 0), at + Vector2(step - 12, 0), arrow, 0.85)
	if b.attempt.level.budget == null:
		words(c, "已归队 %d/%d" % [arrivals.size(), order.size()], Vector2(right, rect.get_center().y),
			11.3 if compact else 13.5, INK, alpha, "progress")
	else:
		words(c, "已归队 %d/%d" % [arrivals.size(), order.size()], Vector2(right, rect.get_center().y - 8.5),
			11.0 if compact else 13.0, INK, alpha, "progress")
		words(c, "轨道 %d/%d" % [b.attempt.tracks.size(), int(b.attempt.level.budget)],
			Vector2(right, rect.get_center().y + 8.5), 11.0 if compact else 13.0, INK, alpha, "budget")


func _key(c: CanvasItem, b: Control, id: String, box: Rect2, copy: String, icon: String,
		alpha: float, active := false, subdued := false) -> void:
	var button: Button = b.target(id)
	var pressed := button != null and button.is_pressed()
	var disabled := button != null and button.disabled
	var small: bool = b.layout.compact
	if active:
		image(c, "small_paper", box, alpha, Color("#ffecd0"))
	else:
		image(c, "disabled" if disabled and not subdued else ("pressed" if pressed else "key"), box, alpha)
	var tint := INK if active else (Color("#c4b7a6") if disabled and not subdued else CREAM)
	var center := box.get_center()
	if icon.is_empty():
		words(c, copy, center, 11.3 if small else 13.6, tint, alpha)
		return
	var extent := 15.0 if small else 17.0
	image(c, icon, _box(Vector2(center.x, center.y - 7), extent, extent), alpha,
		Color("#c4b7a6") if disabled else Color.WHITE)
	words(c, copy, center + Vector2(0, 10), 11.3 if small else 13.1, tint, alpha, "key-" + id)


func _main(c: CanvasItem, b: Control, box: Rect2, alpha: float) -> void:
	var button: Button = b.target("Trial")
	var copy: String = b.main_label()
	image(c, "pressed" if button.is_pressed() else "key", box, alpha, Color("#ffd1a3"))
	if b.inviting and b.phase == "edit":
		var pulse := 0.69 if b.reduced else 0.59 + 0.18 * sin(b.ambient * TAU / 2.4)
		_pill(c, box.grow(-3), Color.TRANSPARENT, _tone(Color("#e7a95b"), alpha * pulse), 13, 1)
	var at := box.get_center()
	if copy == "试运行" or copy == "重跑":
		image(c, "play", _box(at - Vector2(30,0), 13, 13), alpha)
		at.x += 7.0
	words(c, copy, at, 15 if b.layout.compact else 18, CREAM, alpha, "main")


func _fit_words(c: CanvasItem, copy: String, box: Rect2, size: float, ink: Color, alpha: float, mark := "") -> void:
	var factor := Text.physical_transform(c).get_scale().x
	var width := Text.width(_font, copy, size, factor)
	var point_size := minf(size, (box.size.x - 12.0) / maxf(1.0, width) * size)
	words(c, copy, box.get_center(), point_size, ink, alpha, mark)


func _guide(c: CanvasItem, b: Control, rect: Rect2, alpha: float) -> void:
	var compact: bool = b.layout.compact
	var line: String = b.status_line()
	if compact:
		var strip := rect.grow_individual(-8, -2, -8, 0)
		image(c, "small_paper", strip, alpha)
		_fit_words(c, line, strip, 10.5, INK, alpha, "guide")
		return
	image(c, "paper", rect, alpha)
	var plaque: Rect2 = b.layout.plaque
	plaque.position.y += rect.position.y - b.layout.guide.position.y
	image(c, "plaque", plaque, alpha)
	var between_pins := plaque.grow_individual(-8, 0, -8, 0)
	words(c, b.guide_title(), between_pins.get_center(), 14, INK, alpha, "guide")
	var tutorial: bool = b.phase == "edit" and b.hint_layer == 0 and not b.get("_show_previous")
	var text_rect := _box(rect.get_center() + Vector2(0, 6), rect.size.x - 32, 26)
	if tutorial:
		var origin := rect.position + Vector2(25, 73)
		var arrow_ink := _tone(Color("#946137"), alpha)
		c.draw_circle(origin, 4.2, arrow_ink, false, 1.7, true)
		c.draw_dashed_line(origin + Vector2(6,0), origin + Vector2(25,0), arrow_ink, 2.1, 4, true, true)
		c.draw_dashed_line(origin + Vector2(25,0), origin + Vector2(25,-26), arrow_ink, 2.1, 4, true, true)
		_arrow(c, origin + Vector2(26,-26), origin + Vector2(46,-26), arrow_ink, 2.1)
		var curve: Array[Vector2] = [Vector2.LEFT, Vector2.UP]
		var vertical: Array[Vector2] = [Vector2.DOWN]
		var track_at := origin + Vector2(68, -12)
		_rails(c, track_at, curve, 35, false, false, 0.0, alpha)
		_rails(c, track_at - Vector2(0,35), vertical, 35, false, false, 0.0, alpha)
		text_rect = Rect2(rect.position + Vector2(116,37), Vector2(rect.size.x - 132, 23))
	_fit_words(c, line, text_rect, 13.5, INK, alpha)
	if tutorial:
		_fit_words(c, b.teaching_line(), _box(text_rect.get_center() + Vector2(0,25), text_rect.size.x, 19),
			12.0, Color("#725136"), alpha)


func _controls(c: CanvasItem, b: Control, alpha: float) -> void:
	var shift := Vector2(0, 36 * (1 - alpha))
	var tray: Rect2 = b.action_tray()
	tray.position += shift
	image(c, "leather", tray, alpha)
	var guide: Rect2 = b.layout.guide
	guide.position += shift
	_guide(c, b, guide, alpha)
	var compact: bool = b.layout.compact
	if b.phase == "edit" and b.hint_layer == 0:
		var ids := ["Rail","Erase","Undo","Hint"]
		var copies := ["铺轨","拆除","撤销","提示"]
		var icons := ["tool_rail","tool_erase","undo","hint"]
		for i in 4:
			var box: Rect2 = b.layout.tools[i]
			box.position += shift
			_key(c, b, ids[i], box, copies[i], icons[i], alpha,
				(i == 0 and not b.erasing) or (i == 1 and b.erasing))
	else:
		var actions: Array = b.review_actions()
		for i in actions.size():
			var box: Rect2 = b.action_box(i, actions.size())
			box.position += shift
			_key(c, b, "Review%d" % i, box, actions[i], "", alpha, b.review_selected(i))
	if b.target("Trial").visible:
		var main: Rect2 = b.layout.main
		main.position += shift
		_main(c, b, main, alpha)


func _result(c: CanvasItem, b: Control) -> void:
	var card: Rect2 = b.layout.receipt
	card.position.y += b.motion.receipt_offset()
	var compact: bool = b.layout.compact
	image(c, "convoy_receipt_paper", card)
	if texture("convoy_receipt_paper") == null:
		image(c, "paper", card)
	for x in [card.position.x + 8, card.end.x - 8]:
		_rivets(c, Vector2(x, card.get_center().y), 1.45)
	var body_x := card.get_center().x - (13 if compact else 19)
	words(c, "编队已启航", Vector2(body_x, card.position.y + (20 if compact else 29)),
		19 if compact else 24, INK, 1.0, "receipt")
	var order: Array = b.arrivals()
	var diameter := 26.0 if compact else 31.0
	var pitch := diameter + 5.0
	var facts := "%d拍 · 用轨%d格" % [b.trial_tick, b.attempt.tracks.size()]
	var fact_size := 11.5 if compact else 13.5
	var fact_width := Text.width(_font, facts, fact_size, Text.physical_transform(c).get_scale().x)
	var train_w := (order.size() - 1) * pitch + diameter
	var left := body_x - (train_w + 8.0 + fact_width) / 2.0
	var row_y := card.position.y + (41.5 if compact else 62.0)
	for i in order.size():
		var at := Vector2(left + diameter * 0.5 + i * pitch, row_y)
		_cart(c, order[i], at, diameter, true)
		if i + 1 < order.size():
			_arrow(c, at + Vector2(diameter * .46, 0), at + Vector2(pitch - diameter * .43, 0), Color("#936a3e"), 1.0)
	words(c, facts, Vector2(left + train_w + 8 + fact_width / 2.0, row_y), fact_size, INK)
	words(c, "本次已查看具体一步" if b.attempt.assisted else "本次未查看具体一步",
		Vector2(body_x, card.position.y + (65 if compact else 91)), 10.4 if compact else 12, Color("#795134"))
	var alpha: float = b.motion.return_alpha()
	var button: Button = b.target("Return")
	var box: Rect2 = b.layout.return
	box.position.y += (1.0 - alpha) * 8.0
	image(c, "return_pressed" if button.is_pressed() else "return", box, alpha)
	b.motion.paint_return_sheen(c, box)
	words(c, "返回航线", box.get_center(), 15 if compact else 17, CREAM, alpha)
	b.motion.paint_stamp(c, card, 46 if compact else 56)


func hud(c: CanvasItem, b: Control) -> void:
	var alpha: float = b.motion.hud_alpha()
	if alpha > 0.0:
		_goal(c,b,alpha)
		if not b.attempt.completed or (b.motion.playing and b.motion.time < 0.24):
			_controls(c,b,alpha)
	if b.motion.result_visible:
		_result(c,b)
	var skip: float = b.motion.skip_alpha()
	if skip > 0.0:
		image(c, "small_paper", b.layout.skip, skip)
		words(c, "跳过", b.layout.skip.get_center(), 14, INK, skip)
	var previous: Button = b.target("Previous")
	if previous.visible:
		var box := previous.get_rect()
		image(c, "small_paper", box, 1.0)
		words(c, "上次试运行", box.get_center(), 12, INK)
	Nav.paint(c, b.target("Back"), b.target("Settings"), 1.0, 37 if b.layout.compact else 40)
