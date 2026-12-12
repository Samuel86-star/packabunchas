extends RefCounted

const BoardArt := preload("res://scenes/star-letter-weaving/signal_board_art.gd")
const GOLD := Color("#efba66")
const BLOOM := 35.0 / 30.0
const LETTER_READY := 1.85
const DISC_SEGMENTS := 64
const PARTICLE_TEXTURE_GROUP_LIMIT := 2

var _art: BoardArt
var _cards: Dictionary = {}
var _edges: Array = []
var _bounds := Rect2()
var _disc_directions := PackedVector2Array()
var _particle_vertices := PackedVector2Array()
var _particle_colors := PackedColorArray()
var _particle_indices := PackedInt32Array()
var _particle_lines: Dictionary = {}
var _particle_line_pool: Array[Dictionary] = []
var _particle_batch_active := false
var _particle_textures: Dictionary = {}
var _particle_texture_pool: Array[Dictionary] = []


func _init(art: BoardArt) -> void:
	_art = art
	for i in range(DISC_SEGMENTS + 1):
		var angle := i * TAU / float(DISC_SEGMENTS)
		_disc_directions.append(Vector2(cos(angle), sin(angle)))


func begin(attempt, report: Dictionary, last_placed: String) -> void:
	_cards.clear()
	for id in attempt.state.poses:
		var pose: Dictionary = attempt.state.poses[id]
		var turn := int(pose.r)
		var dims := Vector2(2, 3) if turn % 2 == 0 else Vector2(3, 2)
		var box := Rect2(Vector2(pose.x, pose.y), dims)
		_cards[id] = {"box": box, "cells": attempt.shape(id, turn)}
		_bounds = box if _cards.size() == 1 else _bounds.merge(box)
	_edges.clear()
	if _cards.is_empty():
		return
	var start := last_placed if _cards.has(last_placed) else str(_cards.keys().min())
	var levels := {start: 0}
	var frontier := [start]
	while not frontier.is_empty():
		var id: String = frontier.pop_front()
		for edge in report.edges:
			if id not in [edge.a, edge.b] or not edge.ok:
				continue
			var other: String = edge.b if edge.a == id else edge.a
			if not levels.has(other):
				levels[other] = int(levels[id]) + 1
				frontier.append(other)
	var depth := int(levels.values().max())
	for edge in report.edges:
		if edge.ok and levels.has(edge.a) and levels.has(edge.b):
			var phase := mini(levels[edge.a], levels[edge.b]) / maxf(1.0, depth - 1.0)
			_edges.append({"contacts": edge.contacts, "phase": phase, "a": edge.a, "b": edge.b})


static func _phase(time: float, start: float, end: float) -> float:
	return smoothstep(start, end, time)


func _layout(area: Rect2, limit: float) -> Vector3:
	var cell := minf(limit, minf(area.size.x / _bounds.size.x, area.size.y / _bounds.size.y))
	var origin := area.get_center() - _bounds.get_center() * cell
	return Vector3(origin.x, origin.y, cell)


func _miniature_number_overlap(miniatures: Array, numbers: Array) -> bool:
	for index in range(miniatures.size()):
		var label := Rect2(numbers[index].at - Vector2(5, 6), Vector2(10, 12))
		for later in range(index + 1, miniatures.size()):
			var descriptor: Dictionary = miniatures[later]
			var box := Rect2(descriptor.center - descriptor.extent * 0.5, descriptor.extent)
			if label.intersects(box):
				return true
	return false


func paint_paper(canvas: CanvasItem, paper: Rect2, original: Vector2, cell: float, t: float,
		lighting := false) -> void:
	if _cards.is_empty() or t >= 35.0 / 30.0:
		return
	if lighting:
		_begin_particle_batch()
	var target := Vector3(original.x, original.y, cell)
	if not paper.encloses(Rect2(original + _bounds.position * cell, _bounds.size * cell).grow(8)):
		target = _layout(paper.grow(-12), cell)
	var resolved := Vector3(original.x, original.y, cell).lerp(target, _phase(t, 0, 0.25))
	var origin := Vector2(resolved.x, resolved.y)
	var pitch := resolved.z
	var fade := 1.0 - _phase(t, 0.78, 1.12)
	var fill := Color(1, 0.96, 0.86, fade)
	var rim := sin(PI * _phase(t, 0.60, 0.79)) * fade
	if not lighting:
		var miniatures: Array = []
		var numbers: Array = []
		for id in _cards:
			var box: Rect2 = _cards[id].box
			box = Rect2(origin + box.position * pitch, box.size * pitch)
			if rim > 0:
				canvas.draw_rect(box.grow(1), Color(GOLD, rim * 0.8), false, 1.4)
				_art.card(canvas, box.get_center(), box.size, int(_cards[id].box.size.x), _cards[id].cells, fill)
				_art.card_number(canvas, id, box.position + Vector2(-6, 6), 9, Color(Color("#765337"), fade))
			else:
				miniatures.append({"center": box.get_center(), "extent": box.size,
					"cols": int(_cards[id].box.size.x), "cells": _cards[id].cells, "tint": fill})
				numbers.append({"id": id, "at": box.position + Vector2(-6, 6)})
		if rim <= 0:
			if _miniature_number_overlap(miniatures, numbers):
				for index in range(miniatures.size()):
					var descriptor: Dictionary = miniatures[index]
					_art.card(canvas, descriptor.center, descriptor.extent, int(descriptor.cols),
						descriptor.cells, descriptor.tint)
					var number: Dictionary = numbers[index]
					_art.card_number(canvas, number.id, number.at, 9, Color(Color("#765337"), fade))
			else:
				_art.card_group(canvas, miniatures)
				for number: Dictionary in numbers:
					_art.card_number(canvas, number.id, number.at, 9, Color(Color("#765337"), fade))
	var gather := _phase(t, 0.66, 1.05)
	var dust_index := 0
	var clips: Array = []
	for edge in _edges:
		var launch: float = 0.25 + edge.phase * 0.25
		var pulse := _phase(t, launch, launch + 0.045) * (1.0 - _phase(t, launch + 0.064, launch + 0.207))
		var stored := _phase(t, launch, launch + 0.11) * (1.0 - gather) * fade
		for contact in edge.contacts:
			var a := Vector2(contact.a.x, contact.a.y) + Vector2.ONE * 0.5
			var b := Vector2(contact.b.x, contact.b.y) + Vector2.ONE * 0.5
			var at := origin + (a + b) * pitch * 0.5
			if not lighting:
				if fade > 0:
					clips.append({"center": at, "cell": pitch, "vertical": a.x != b.x,
						"transform": Vector2.ZERO, "progress": 1.0 - pulse * 0.18,
						"opacity": fade, "miniature": false})
				continue
			var intensity := maxf(stored * 0.34, pulse)
			if intensity > 0.01:
				_glow(canvas, at, 12.0, GOLD, intensity * 0.95)
				_append_particle_disc(at, 1.5, Color("#ffd798", intensity * 0.92))
			if pulse > 0.025:
				_queue_particle_line(origin + a * pitch, origin + b * pitch, Color(GOLD, pulse * 0.57), 1.6, true)
				_light_symbol(canvas, edge.a, contact.a, origin, pitch, pulse)
				_light_symbol(canvas, edge.b, contact.b, origin, pitch, pulse)
			if gather > 0.0 and gather < 1.0:
				_strand(canvas, at, paper.get_center(), gather, dust_index)
			dust_index += 1
	if lighting:
		_flush_particle_batch(canvas)
	else:
		_art.clip_group(canvas, clips)

func _light_symbol(canvas: CanvasItem, id: String, point: Dictionary, origin: Vector2, cell: float, strength: float) -> void:
	var box: Rect2 = _cards[id].box
	var plate := _art.symbol_area(Rect2(origin + box.position * cell, box.size * cell), 0)
	var unit := plate.size / box.size
	var local := Vector2(point.x, point.y) - box.position + Vector2.ONE * 0.5
	var at := plate.position + local * unit
	var symbol := int(point.v)
	var sprite := _art.symbol_texture(symbol)
	var side := _art.symbol_size(unit) * (1.0 + 0.09 * strength)
	_glow(canvas, at, side * 1.9, GOLD, strength * 0.58)
	if sprite != null:
		var source := _art.symbol_source(symbol, Vector2(48, 48))
		var rect := Rect2(at - Vector2.ONE * side * 0.5, Vector2.ONE * side)
		var color := Color(1.0, 0.80, 0.39, strength * 0.75)
		if not _queue_particle_texture(sprite, rect, color, source, true):
			canvas.draw_texture_rect_region(sprite, rect, source, color)


func _strand(canvas: CanvasItem, at: Vector2, center: Vector2, gather: float, dust_index: int) -> void:
	var fan := (0.18 + 0.065 * float(dust_index % 4)) * (1.0 if dust_index % 2 == 0 else -1.0)
	var bend := (at + center) * 0.5 + (at - center).orthogonal() * fan
	var points := PackedVector2Array()
	var brightness := sin(PI * gather)
	for step in 9:
		var u := lerpf(maxf(0.0, gather - 0.43), gather, step / 8.0)
		points.append(at.lerp(bend, u).lerp(bend.lerp(center, u), u))
	_queue_particle_polyline(points, Color(GOLD, 0.28 * brightness), 5.0)
	_queue_particle_polyline(points, Color("#ffd797", 0.72 * brightness), 2.0)
	if dust_index < 12:
		var spark := points[3 + dust_index % 6] + Vector2(sin(float(dust_index)) * 4.0, cos(float(dust_index)) * 5.0)
		_spark(canvas, spark, 1.0 + 0.55 * float(dust_index % 3), brightness * 0.82)


func paint_release(canvas: CanvasItem, center: Vector2, width: float, t: float) -> void:
	if t < 0.66 or t >= 2.0:
		return
	var compass := _phase(t, 0.69, 0.96)
	var breath := _phase(t, 1.05, BLOOM)
	var crossfade := 1.0 - _phase(t, BLOOM, BLOOM + 0.15)
	if crossfade > 0.0:
		var side := width * 0.53 * lerpf(0.40, 1.08, compass) * lerpf(1.0, 0.815, breath)
		var density := compass * crossfade
		_glow(canvas, center, lerpf(35.0, 76.0, breath), GOLD, density * lerpf(0.45, 1.0, breath))
		canvas.draw_set_transform(center, lerpf(-0.33, 0.2, compass))
		_texture(canvas, "read_star_compass", Rect2(-Vector2.ONE * side * 0.5, Vector2.ONE * side), density)
		canvas.draw_set_transform(Vector2.ZERO)
	if t >= BLOOM:
		var ring := clampf((t - BLOOM) / 0.54, 0, 1)
		var ring_side := width * lerpf(0.65, 1.58, 1.0 - pow(1.0 - ring, 2.0))
		_texture(canvas, "read_star_ring", Rect2(center - Vector2.ONE * ring_side * 0.5, Vector2.ONE * ring_side),
			(1.0 - ring) * 0.96)


func paint_burst(canvas: CanvasItem, center: Vector2, width: float, t: float) -> void:
	if t < BLOOM or t >= 2.0:
		return
	var elapsed := t - BLOOM
	var disperse := 1.0 - pow(1.0 - clampf(elapsed / 0.18, 0, 1), 2.0)
	_glow(canvas, center, lerpf(36.0, width * 1.18, disperse), Color("#f8b65e"), (1.0 - disperse) * 0.87)
	_release_dust(canvas, center, width, elapsed)
	_paint_opening_dust(canvas, center, width, t)


func _release_dust(canvas: CanvasItem, center: Vector2, width: float, elapsed: float) -> void:
	_begin_particle_batch()
	for i in 18:
		var life := 0.35 + 0.038 * float(i % 7)
		var at := clampf(elapsed / life, 0.0, 1.0)
		if at >= 1.0:
			continue
		var direction := Vector2.from_angle(TAU * float(i) / 18.0 + 0.08 * sin(4.0 * i))
		var distance := width * (0.24 + 0.022 * float(i % 6))
		var point := center + direction * (4.0 + distance * (1.0 - pow(1.0 - at, 2.0))) - Vector2(0, 10.0 * at)
		var birth := lerpf(0.23, 0.87, smoothstep(0, 0.037, elapsed))
		_spark(canvas, point, 1.2 + 0.46 * float(i % 4), birth * pow(1.0 - at, 1.6))
	_flush_particle_batch(canvas)


func _spark(canvas: CanvasItem, point: Vector2, size: float, strength: float) -> void:
	_glow(canvas, point, size * 5.0, GOLD, strength * 0.58)
	var tint := Color("#ffdf95", strength)
	_append_particle_disc(point, size * 0.48, tint)
	if size > 2.0:
		_queue_particle_line(point - Vector2(size * 0.85, 0), point + Vector2(size * 0.85, 0), tint, 1.0, true)


func _clear_particle_texture_batch() -> void:
	_particle_textures.clear()
	for group: Dictionary in _particle_texture_pool:
		group.texture = null
		group.rid = RID()
		var rects: Array = group.rects
		rects.clear()
		group.rects = rects
		var colors: Array = group.colors
		colors.clear()
		group.colors = colors
		var sources: Array = group.sources
		sources.clear()
		group.sources = sources
		var regions: Array = group.regions
		regions.clear()
		group.regions = regions


func _queue_particle_texture(texture: Texture2D, rect: Rect2, color: Color, source: Rect2, region: bool) -> bool:
	if not _particle_batch_active or texture == null:
		return false
	var rid := texture.get_rid()
	if not _particle_textures.has(rid):
		if _particle_textures.size() >= PARTICLE_TEXTURE_GROUP_LIMIT:
			return false
		var index := _particle_textures.size()
		var group: Dictionary
		if index < _particle_texture_pool.size():
			group = _particle_texture_pool[index]
		else:
			group = {"texture": null, "rid": RID(), "rects": [], "colors": [], "sources": [], "regions": []}
			_particle_texture_pool.append(group)
		group.texture = texture
		group.rid = rid
		_particle_textures[rid] = group
	var group: Dictionary = _particle_textures[rid]
	var rects: Array = group.rects
	rects.append(rect)
	group.rects = rects
	var colors: Array = group.colors
	colors.append(color)
	group.colors = colors
	var sources: Array = group.sources
	sources.append(source)
	group.sources = sources
	var regions: Array = group.regions
	regions.append(region)
	group.regions = regions
	return true


func _begin_particle_batch() -> void:
	_particle_batch_active = true
	_clear_particle_texture_batch()
	_particle_vertices.clear()
	_particle_colors.clear()
	_particle_indices.clear()
	_particle_lines.clear()
	for group: Dictionary in _particle_line_pool:
		var points: PackedVector2Array = group.points
		points.clear()
		group.points = points


func _append_particle_disc(point: Vector2, radius: float, ink: Color) -> void:
	var base := _particle_vertices.size()
	# Keep draw_circle's original footprint: its solid core is compensated inward,
	# then a separate center-to-feather ring supplies the original antialiasing.
	var inner_radius := maxf(0.0, radius - 1.25 * 0.25)
	var feather := 1.25
	var diameter := inner_radius * 2.0
	if 0.0 <= diameter and diameter < 1.0:
		feather *= diameter * 0.5
	var clear := Color(ink, 0.0)
	_particle_vertices.append(point)
	_particle_colors.append(ink)
	for direction in _disc_directions:
		_particle_vertices.append(point + direction * inner_radius)
		_particle_colors.append(ink)
	for direction in _disc_directions:
		_particle_vertices.append(point + direction * (inner_radius + feather))
		_particle_colors.append(clear)
	var outer_offset := DISC_SEGMENTS + 2
	for i in DISC_SEGMENTS:
		var inner := base + 1 + i
		var outer := base + outer_offset + i
		_particle_indices.append(base)
		_particle_indices.append(inner)
		_particle_indices.append(inner + 1)
		# Convert Godot's inner/outer feather strip using its original diagonal.
		_particle_indices.append(inner)
		_particle_indices.append(outer)
		_particle_indices.append(inner + 1)
		_particle_indices.append(outer)
		_particle_indices.append(outer + 1)
		_particle_indices.append(inner + 1)


func _polyline_segment_dir(points: PackedVector2Array, index: int, previous: Vector2) -> Vector2:
	if index == points.size() - 1:
		return previous
	var direction := (points[index + 1] - points[index]).normalized()
	return previous if direction.is_zero_approx() else direction


func _polyline_edge_offset(segment: Vector2, previous: Vector2) -> Vector2:
	var bisector := (previous * segment.length() - segment * previous.length()).normalized()
	var angle := atan2(bisector.cross(previous), bisector.dot(previous))
	var length := 1.0
	if not is_zero_approx(sin(angle)) and not segment.is_equal_approx(previous):
		length = clampf(1.0 / sin(angle), -3.0, 3.0)
	else:
		bisector = segment.orthogonal()
	if bisector.is_zero_approx():
		bisector = segment.orthogonal()
	return bisector * length


func _append_particle_strip(points: PackedVector2Array, colors: PackedColorArray) -> void:
	var base := _particle_vertices.size()
	_particle_vertices.append_array(points)
	_particle_colors.append_array(colors)
	for i in range(points.size() - 2):
		if i % 2 == 0:
			_particle_indices.append(base + i)
			_particle_indices.append(base + i + 1)
		else:
			_particle_indices.append(base + i + 1)
			_particle_indices.append(base + i)
		_particle_indices.append(base + i + 2)


func _queue_particle_polyline(points: PackedVector2Array, ink: Color, width: float) -> void:
	var count := points.size()
	if count < 2:
		return
	# Match Godot 4.7.2's antialiased polyline compensation and joined strips.
	# Keeping the miters avoids the visible joints produced by disconnected multilines.
	var resolved_width := width
	if width <= 2.5 + 0.00001:
		resolved_width = width * 0.5
	elif width <= 5.0 + 0.00001:
		resolved_width = lerpf(width * 0.5, width - 1.25 * 0.5, (width - 2.5) / 2.5)
	else:
		resolved_width = width - 1.25 * 0.5
	var border_size := 1.25 * (resolved_width if resolved_width < 1.0 else 1.0)
	var first_direction := Vector2.ZERO
	var last_direction := Vector2.ZERO
	for i in range(1, count):
		first_direction = (points[i] - points[i - 1]).normalized()
		if not first_direction.is_zero_approx():
			break
	for i in range(count - 1, 0, -1):
		last_direction = (points[i] - points[i - 1]).normalized()
		if not last_direction.is_zero_approx():
			break
	var strip_count := count * 2
	var main_points := PackedVector2Array()
	var main_colors := PackedColorArray()
	var left_points := PackedVector2Array()
	var left_colors := PackedColorArray()
	var right_points := PackedVector2Array()
	var right_colors := PackedColorArray()
	main_points.resize(strip_count + 4)
	main_colors.resize(strip_count + 4)
	left_points.resize(strip_count + 5)
	left_colors.resize(strip_count + 5)
	right_points.resize(strip_count + 5)
	right_colors.resize(strip_count + 5)
	var clear := Color(ink, 0.0)
	var previous := Vector2.ZERO
	for i in count:
		var segment := _polyline_segment_dir(points, i, previous)
		var base_edge: Vector2
		if i == 0:
			base_edge = first_direction.orthogonal()
		elif i == count - 1:
			base_edge = last_direction.orthogonal()
		else:
			base_edge = _polyline_edge_offset(segment, previous)
		var edge := base_edge * (resolved_width * 0.5)
		var border := base_edge * border_size
		var at := points[i]
		var j := i * 2 + 2
		main_points[j] = at + edge
		main_points[j + 1] = at - edge
		main_colors[j] = ink
		main_colors[j + 1] = ink
		left_points[j] = at + edge
		left_points[j + 1] = at + edge + border
		left_colors[j] = ink
		left_colors[j + 1] = clear
		right_points[j] = at - edge
		right_points[j + 1] = at - edge - border
		right_colors[j] = ink
		right_colors[j + 1] = clear
		if i == 0:
			var begin_border := -segment * border_size
			main_points[0] = at + edge + begin_border
			main_points[1] = at - edge + begin_border
			main_colors[0] = clear
			main_colors[1] = clear
			left_points[0] = at + edge + begin_border
			left_points[1] = at + edge + begin_border + border
			left_colors[0] = clear
			left_colors[1] = clear
			right_points[0] = at - edge + begin_border
			right_points[1] = at - edge + begin_border - border
			right_colors[0] = clear
			right_colors[1] = clear
		if i == count - 1:
			var end_border := segment * border_size
			var end_index := strip_count + 2
			main_points[end_index] = at + edge + end_border
			main_points[end_index + 1] = at - edge + end_border
			main_colors[end_index] = clear
			main_colors[end_index + 1] = clear
			left_points[end_index] = at + edge
			left_points[end_index + 1] = at + edge + end_border + border
			left_points[end_index + 2] = at + edge + end_border
			left_colors[end_index] = ink
			left_colors[end_index + 1] = clear
			left_colors[end_index + 2] = clear
			right_points[end_index] = at - edge
			right_points[end_index + 1] = at - edge + end_border - border
			right_points[end_index + 2] = at - edge + end_border
			right_colors[end_index] = ink
			right_colors[end_index + 1] = clear
			right_colors[end_index + 2] = clear
		previous = segment
	_append_particle_strip(main_points, main_colors)
	_append_particle_strip(left_points, left_colors)
	_append_particle_strip(right_points, right_colors)


func _queue_particle_line(from: Vector2, to: Vector2, color: Color, width: float, antialiased: bool) -> void:
	var key: Array = [color, width, antialiased]
	if not _particle_lines.has(key):
		var index := _particle_lines.size()
		var group: Dictionary
		if index < _particle_line_pool.size():
			group = _particle_line_pool[index]
		else:
			group = {"points": PackedVector2Array()}
			_particle_line_pool.append(group)
		group.color = color
		group.width = width
		group.antialiased = antialiased
		_particle_lines[key] = group
	var group: Dictionary = _particle_lines[key]
	var points: PackedVector2Array = group.points
	points.append(from)
	points.append(to)
	group.points = points


func _flush_particle_batch(canvas: CanvasItem) -> void:
	for group: Dictionary in _particle_textures.values():
		var texture: Texture2D = group.texture
		var rects: Array = group.rects
		for index in range(rects.size()):
			if bool(group.regions[index]):
				canvas.draw_texture_rect_region(texture, rects[index], group.sources[index], group.colors[index])
			else:
				canvas.draw_texture_rect(texture, rects[index], false, group.colors[index])
	if not _particle_indices.is_empty():
		RenderingServer.canvas_item_add_triangle_array(canvas.get_canvas_item(), _particle_indices,
			_particle_vertices, _particle_colors)
	for group: Dictionary in _particle_lines.values():
		var points: PackedVector2Array = group.points
		if not points.is_empty():
			canvas.draw_multiline(points, group.color, float(group.width), bool(group.antialiased))
	_clear_particle_texture_batch()
	_particle_batch_active = false


func _glow(canvas: CanvasItem, center: Vector2, size: float, tint: Color, strength: float) -> void:
	var texture := _art.image("read_glow")
	if texture != null and strength > 0:
		var rect := Rect2(center - Vector2.ONE * size * 0.5, Vector2.ONE * size)
		var color := Color(tint, strength)
		if not _queue_particle_texture(texture, rect, color, Rect2(), false):
			canvas.draw_texture_rect(texture, rect, false, color)


func paint_envelope(canvas: CanvasItem, center: Vector2, width: float, target: Rect2, t: float) -> void:
	if t < BLOOM:
		return
	if t >= LETTER_READY:
		paint_letter_sheet(canvas, target, target.end.y, 1.0)
		return
	var appear := _phase(t, BLOOM, 1.30)
	var settle := _phase(t, 1.29, 1.40)
	var open := _phase(t, 1.38, 1.60)
	var retreat := _phase(t, 1.66, LETTER_READY)
	var zoom := lerpf(0.86, 1.04, appear) - 0.04 * settle
	var w := width * zoom
	var h := w * (260.0 / 408.0)
	var shiver := 1.5 * sin(PI * 2.0 * settle) * (1.0 - settle)
	var at := center + Vector2(shiver, lerpf(-13, 0, appear) + 36 * retreat)
	var shell := Rect2(at - Vector2(w, h) * 0.5, Vector2(w, h))
	var alpha := (0.48 + 0.52 * appear) * (1.0 - retreat)
	_art.read_shadow(canvas, shell, alpha)
	_texture(canvas, "star_envelope_back", shell, alpha)
	var flap_height := w * (150.0 / 408.0)
	var hinge := shell.position + Vector2(w * 0.5, 4)
	if open > 0.5:
		_flap(canvas, hinge, w, flap_height, open, alpha)
	var unfolds := t > 1.65
	if unfolds:
		_texture(canvas, "star_envelope_front", shell, alpha)
	if t >= 1.49:
		var slip := _phase(t, 1.49, 1.76)
		var unfold := _phase(t, 1.65, LETTER_READY)
		var leaf_size := Vector2(width * 0.73, width * 0.73 * 1.25)
		var leaf_start := Rect2(Vector2(center.x - leaf_size.x * 0.5, hinge.y - 72.0 * slip), leaf_size)
		var leaf := Rect2(leaf_start.position.lerp(target.position, unfold), leaf_size.lerp(target.size, unfold))
		var mask_bottom := lerpf(hinge.y + 1.0, leaf.end.y, unfold)
		paint_letter_sheet(canvas, leaf, mask_bottom, unfold)
	if not unfolds:
		_texture(canvas, "star_envelope_front", shell, alpha)
	if open <= 0.5:
		_flap(canvas, hinge, w, flap_height, open, alpha)
	var seal := w * 0.245
	var lift := _phase(t, 1.38, 1.55)
	_texture(canvas, "star_envelope_seal", Rect2(at + Vector2(0, -2.0 - 14.0 * lift) - Vector2.ONE * seal * 0.5,
		Vector2.ONE * seal), alpha * (1.0 - lift))


func paint_letter_sheet(canvas: CanvasItem, area: Rect2, mask_bottom: float, spread: float) -> void:
	var height := clampf(mask_bottom - area.position.y, 0, area.size.y)
	if height <= 0.0:
		return
	var visible := Rect2(area.position, Vector2(area.size.x, height))
	_art.read_shadow(canvas, visible, spread)
	var texture := _art.image("letter_blank")
	if texture != null:
		var source_size := texture.get_size() * Vector2(1, height / area.size.y)
		canvas.draw_texture_rect_region(texture, visible, Rect2(Vector2.ZERO, source_size))
	else:
		_art.paper(canvas, visible)


func _paint_opening_dust(canvas: CanvasItem, center: Vector2, width: float, t: float) -> void:
	_begin_particle_batch()
	for i in 9:
		var start := 1.51 + 0.015 * float((i * 5) % 9)
		var lifetime := minf(0.33 + 0.015 * float((i * 4) % 5), 2.0 - start)
		var at := clampf((t - start) / lifetime, 0.0, 1.0)
		if at <= 0 or at >= 1:
			continue
		var spread := (float(i) - 4.0) * width * 0.071
		var start_height := float((i * 7) % 9 - 4) * 2.2
		var rise := (25.0 + 4.5 * float((i * 3) % 7)) * (1.0 - pow(1.0 - at, 1.25))
		var point := center + Vector2(spread * (1.0 + 0.21 * at), -width * 0.29 + start_height - rise)
		_spark(canvas, point + Vector2(sin(at * 3.0 + i) * 5.0, 0), 1.3 + 0.3 * float(i % 3), sin(PI * at) * 0.75)
	_flush_particle_batch(canvas)


func _flap(canvas: CanvasItem, hinge: Vector2, width: float, height: float, open: float, alpha: float) -> void:
	var angle := cos(PI * open)
	canvas.draw_set_transform(hinge, 0, Vector2(1.0, angle if absf(angle) > 0.025 else 0.025))
	_texture(canvas, "star_envelope_flap", Rect2(-width * 0.5, 0, width, height), alpha)
	canvas.draw_set_transform(Vector2.ZERO)


func _texture(canvas: CanvasItem, key: String, box: Rect2, alpha: float) -> void:
	var texture := _art.image(key)
	if texture != null and alpha > 0:
		canvas.draw_texture_rect(texture, box, false, Color(1, 1, 1, alpha))
