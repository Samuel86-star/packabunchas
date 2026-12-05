extends RefCounted

# Polyline tessellation adapted from Godot renderer_canvas_cull.cpp:
# https://github.com/godotengine/godot/blob/master/servers/rendering/renderer_canvas_cull.cpp
# Copyright (c) 2014-present Godot Engine contributors (see AUTHORS.md).
# Copyright (c) 2007-2014 Juan Linietsky, Ariel Manzur.
# Permission is hereby granted, free of charge, to any person obtaining a copy
# of this software and associated documentation files (the "Software"), to deal
# in the Software without restriction, including without limitation the rights
# to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies
# of the Software, and to permit persons to whom the Software is furnished to do
# so, subject to the following conditions:
# The above copyright notice and this permission notice shall be included in
# all copies or substantial portions of the Software.
# THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
# IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
# FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
# AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
# LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
# OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
# THE SOFTWARE.

# Open polylines used by the dock rails. Keep the original center strip and
# 1.25 px alpha feathers, but submit all eight paint passes as one triangle list.
var points := PackedVector2Array()
var colors := PackedColorArray()
var fade_y := PackedFloat32Array()
var indices := PackedInt32Array()
var uvs := PackedVector2Array()


func append(batch: RefCounted, origin: Vector2) -> void:
	var base := points.size()
	points.append_array(Transform2D(0.0, origin) * batch.points)
	colors.append_array(batch.colors)
	for y: float in batch.fade_y:
		fade_y.append(y + origin.y)
	for index: int in batch.indices:
		indices.append(index + base)


func stroke(line: PackedVector2Array, ink: Color, width: float) -> void:
	# Godot's antialiased line width includes its feather.
	if width <= 2.50001:
		width *= 0.5
	elif width <= 5.00001:
		width = lerpf(width * 0.5, width - 0.625, (width - 2.5) / 2.5)
	else:
		width -= 0.625
	var feather := 1.25 * minf(1.0, width)
	var strips: Array[PackedVector2Array] = [PackedVector2Array(), PackedVector2Array(), PackedVector2Array()]
	var inks: Array[PackedColorArray] = [PackedColorArray(), PackedColorArray(), PackedColorArray()]
	var heights: Array[PackedFloat32Array] = [PackedFloat32Array(), PackedFloat32Array(), PackedFloat32Array()]
	var clear := Color(ink, 0.0)
	var previous := (line[1] - line[0]).normalized()
	for i in line.size():
		var direction := (line[i + 1] - line[i]).normalized() if i + 1 < line.size() else previous
		var normal := direction.orthogonal()
		if i > 0 and i < line.size() - 1:
			var bisector := (previous * direction.length() - direction * previous.length()).normalized()
			var sine := sin(atan2(bisector.cross(previous), bisector.dot(previous)))
			if not is_zero_approx(sine) and not direction.is_equal_approx(previous):
				normal = bisector * clampf(1.0 / sine, -3.0, 3.0)
		var edge := normal * width * 0.5
		var border := normal * feather
		var p := line[i]
		var pairs: Array[PackedVector2Array] = [
			PackedVector2Array([p + edge, p - edge]),
			PackedVector2Array([p + edge, p + edge + border]),
			PackedVector2Array([p - edge, p - edge - border]),
		]
		for strip in 3:
			if i == 0:
				for v in pairs[strip]:
					strips[strip].append(v - direction * feather)
					inks[strip].append(clear)
					heights[strip].append(p.y)
			strips[strip].append_array(pairs[strip])
			inks[strip].append_array(PackedColorArray([ink, ink if strip == 0 else clear]))
			heights[strip].append_array(PackedFloat32Array([p.y, p.y]))
			if i == line.size() - 1:
				if strip == 0:
					strips[strip].append_array(PackedVector2Array([p + edge + direction * feather, p - edge + direction * feather]))
					inks[strip].append_array(PackedColorArray([clear, clear]))
					heights[strip].append_array(PackedFloat32Array([p.y, p.y]))
				else:
					strips[strip].append_array(PackedVector2Array([pairs[strip][0], pairs[strip][1] + direction * feather, pairs[strip][0] + direction * feather]))
					inks[strip].append_array(PackedColorArray([ink, clear, clear]))
					heights[strip].append_array(PackedFloat32Array([p.y, p.y, p.y]))
		previous = direction
	for strip in 3:
		var base := points.size()
		points.append_array(strips[strip])
		colors.append_array(inks[strip])
		fade_y.append_array(heights[strip])
		for i in range(strips[strip].size() - 2):
			indices.append_array(PackedInt32Array([base + i, base + i + 1, base + i + 2]))



func paint(canvas: CanvasItem, origin: Vector2, fade_start: float, fade_end: float, texture: Texture2D = null) -> void:
	if indices.is_empty():
		return
	var ink := colors
	if origin.y < fade_end:
		ink = colors.duplicate()
		for i in ink.size():
			ink[i].a *= smoothstep(fade_start, fade_end, origin.y + fade_y[i])
	canvas.draw_set_transform(origin)
	RenderingServer.canvas_item_add_triangle_array(canvas.get_canvas_item(), indices, points, ink, uvs, PackedInt32Array(), PackedFloat32Array(), texture.get_rid() if texture != null else RID())
	canvas.draw_set_transform(Vector2.ZERO)


func polygon(outline: PackedVector2Array, ink: Color) -> void:
	if ink.a <= 0.0:
		return
	var base := points.size()
	var triangles := Geometry2D.triangulate_polygon(outline)
	points.append_array(outline)
	for point in outline:
		colors.append(ink)
		fade_y.append(point.y)
	for index in triangles:
		indices.append(base + index)


func disc(center: Vector2, radius: float, ink: Color) -> void:
	if ink.a <= 0.0:
		return
	var base := points.size()
	var segments := 12
	points.append(center)
	colors.append(ink)
	fade_y.append(center.y)
	for i in segments:
		var normal := Vector2.from_angle(TAU * i / segments)
		points.append(center + normal * radius)
		points.append(center + normal * (radius + 1.25 * minf(1.0, radius)))
		colors.append(ink)
		colors.append(Color(ink, 0.0))
		fade_y.append_array(PackedFloat32Array([center.y, center.y]))
	for i in segments:
		var at := base + 1 + 2 * i
		var next := base + 1 + 2 * ((i + 1) % segments)
		indices.append_array(PackedInt32Array([base, at, next, at, at + 1, next, at + 1, next + 1, next]))


func ring(center: Vector2, radius: float, ink: Color, width: float) -> void:
	var line := PackedVector2Array()
	for i in range(33):
		line.append(center + Vector2.from_angle(TAU * i / 32.0) * radius)
	stroke(line, ink, width)


func quad(box: Rect2, uv: Rect2, tint: Color, flip: bool = false) -> void:
	var base := points.size()
	points.append_array(PackedVector2Array([box.position, Vector2(box.end.x, box.position.y), box.end, Vector2(box.position.x, box.end.y)]))
	var left := uv.end.x if flip else uv.position.x
	var right := uv.position.x if flip else uv.end.x
	uvs.append_array(PackedVector2Array([Vector2(left, uv.position.y), Vector2(right, uv.position.y), Vector2(right, uv.end.y), Vector2(left, uv.end.y)]))
	for i in 4:
		colors.append(tint)
		fade_y.append(points[base + i].y)
	indices.append_array(PackedInt32Array([base, base + 1, base + 2, base, base + 2, base + 3]))
