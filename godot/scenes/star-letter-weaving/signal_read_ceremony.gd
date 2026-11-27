extends RefCounted

const BoardArt := preload("res://scenes/star-letter-weaving/signal_board_art.gd")
const GOLD := Color("#efba66")
const BLOOM := 35.0 / 30.0
const LETTER_READY := 1.85

var _art: BoardArt
var _cards: Dictionary = {}
var _edges: Array = []
var _bounds := Rect2()


func _init(art: BoardArt) -> void:
	_art = art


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


func paint_paper(canvas: CanvasItem, paper: Rect2, original: Vector2, cell: float, t: float,
		lighting := false) -> void:
	if _cards.is_empty() or t >= 35.0 / 30.0:
		return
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
		for id in _cards:
			var box: Rect2 = _cards[id].box
			box = Rect2(origin + box.position * pitch, box.size * pitch)
			if rim > 0:
				canvas.draw_rect(box.grow(1), Color(GOLD, rim * 0.8), false, 1.4)
			_art.card(canvas, box.get_center(), box.size, int(_cards[id].box.size.x), _cards[id].cells, fill)
			_art.card_number(canvas, id, box.position + Vector2(-6, 6), 9, Color(Color("#765337"), fade))
	var gather := _phase(t, 0.66, 1.05)
	var dust_index := 0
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
					_art.clip(canvas, at, pitch, a.x != b.x, Vector2.ZERO, 1.0 - pulse * 0.18, fade)
				continue
			var intensity := maxf(stored * 0.34, pulse)
			if intensity > 0.01:
				_glow(canvas, at, 12.0, GOLD, intensity * 0.95)
				canvas.draw_circle(at, 1.5, Color("#ffd798", intensity * 0.92), true, -1, true)
			if pulse > 0.025:
				canvas.draw_line(origin + a * pitch, origin + b * pitch, Color(GOLD, pulse * 0.57), 1.6, true)
				_light_symbol(canvas, edge.a, contact.a, origin, pitch, pulse)
				_light_symbol(canvas, edge.b, contact.b, origin, pitch, pulse)
			if gather > 0.0 and gather < 1.0:
				_strand(canvas, at, paper.get_center(), gather, dust_index)
			dust_index += 1

func _light_symbol(canvas: CanvasItem, id: String, point: Dictionary, origin: Vector2, cell: float, strength: float) -> void:
	var box: Rect2 = _cards[id].box
	var plate := _art.symbol_area(Rect2(origin + box.position * cell, box.size * cell), 0)
	var unit := plate.size / box.size
	var local := Vector2(point.x, point.y) - box.position + Vector2.ONE * 0.5
	var at := plate.position + local * unit
	var sprite := _art.image(BoardArt.SYMBOL_FILES[int(point.v)])
	var side := _art.symbol_size(unit) * (1.0 + 0.09 * strength)
	_glow(canvas, at, side * 1.9, GOLD, strength * 0.58)
	if sprite != null:
		canvas.draw_texture_rect(sprite, Rect2(at - Vector2.ONE * side * 0.5, Vector2.ONE * side),
			false, Color(1.0, 0.80, 0.39, strength * 0.75))


func _strand(canvas: CanvasItem, at: Vector2, center: Vector2, gather: float, dust_index: int) -> void:
	var fan := (0.18 + 0.065 * float(dust_index % 4)) * (1.0 if dust_index % 2 == 0 else -1.0)
	var bend := (at + center) * 0.5 + (at - center).orthogonal() * fan
	var points := PackedVector2Array()
	var brightness := sin(PI * gather)
	for step in 9:
		var u := lerpf(maxf(0.0, gather - 0.43), gather, step / 8.0)
		points.append(at.lerp(bend, u).lerp(bend.lerp(center, u), u))
	canvas.draw_polyline(points, Color(GOLD, 0.28 * brightness), 5.0, true)
	canvas.draw_polyline(points, Color("#ffd797", 0.72 * brightness), 2.0, true)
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


func _spark(canvas: CanvasItem, point: Vector2, size: float, strength: float) -> void:
	_glow(canvas, point, size * 5.0, GOLD, strength * 0.58)
	var tint := Color("#ffdf95", strength)
	canvas.draw_circle(point, size * 0.48, tint, true, -1, true)
	if size > 2.0:
		canvas.draw_line(point - Vector2(size * 0.85, 0), point + Vector2(size * 0.85, 0), tint, 1.0, true)


func _glow(canvas: CanvasItem, center: Vector2, size: float, tint: Color, strength: float) -> void:
	var texture := _art.image("read_glow")
	if texture != null and strength > 0:
		canvas.draw_texture_rect(texture, Rect2(center - Vector2.ONE * size * 0.5, Vector2.ONE * size),
			false, Color(tint, strength))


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


func _flap(canvas: CanvasItem, hinge: Vector2, width: float, height: float, open: float, alpha: float) -> void:
	var angle := cos(PI * open)
	canvas.draw_set_transform(hinge, 0, Vector2(1.0, angle if absf(angle) > 0.025 else 0.025))
	_texture(canvas, "star_envelope_flap", Rect2(-width * 0.5, 0, width, height), alpha)
	canvas.draw_set_transform(Vector2.ZERO)


func _texture(canvas: CanvasItem, key: String, box: Rect2, alpha: float) -> void:
	var texture := _art.image(key)
	if texture != null and alpha > 0:
		canvas.draw_texture_rect(texture, box, false, Color(1, 1, 1, alpha))
