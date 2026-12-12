extends RefCounted
## Presentation of the approved art, independent of input and save mutations.

const Art := preload("res://scenes/star-chart-puzzle/chart_art.gd")
const Layout := preload("res://scenes/star-chart-puzzle/chart_layout.gd")
const Mount := preload("res://scenes/star-chart-puzzle/chart_wallpaper_mount.gd")
const NinePatch := preload("res://shared/nine_patch.gd")
const Paper := preload("res://shared/paper_dialog.gd")
const NavKeys := preload("res://shared/route_nav_keys.gd")
const EDGE := Color("#655847")
const RUST := Color("#b85642")

# Each groove segment has a solid quad, four fading sides and four corners.
# Keep the original stroke order and diagonal at each antialiased end cap.
const GROOVE_VERTICES := 16
const GROOVE_INDICES := [
	0, 1, 2, 0, 2, 3,
	0, 4, 5, 0, 5, 3,  1, 6, 7, 1, 7, 2,
	0, 8, 9, 0, 9, 1,  3, 10, 11, 3, 11, 2,
	0, 8, 12, 0, 12, 4,  1, 9, 13, 1, 13, 6,
	3, 10, 14, 3, 14, 5,  2, 11, 15, 2, 15, 7,
]

var _screen: Control
var _a: Art
var _hint_wash := StyleBoxFlat.new()
var _hint_rim := StyleBoxFlat.new()
var _entry_glow := StyleBoxFlat.new()


func _init(screen: Control) -> void:
	_screen = screen
	_a = _screen.art
	for style in [_hint_wash, _hint_rim]:
		style.corner_radius_top_left = 6
		style.corner_radius_top_right = 6
		style.corner_radius_bottom_left = 6
		style.corner_radius_bottom_right = 6
	_hint_rim.draw_center = false
	_hint_rim.set_border_width_all(2)
	_entry_glow.corner_radius_top_left = 4
	_entry_glow.corner_radius_top_right = 4
	_entry_glow.corner_radius_bottom_left = 4
	_entry_glow.corner_radius_bottom_right = 4
	_entry_glow.set_border_width_all(1)


func lamp(canvas: CanvasItem) -> void:
	if _screen.layout.is_empty():
		return
	if _screen.attempt != null and _screen.attempt.completed and _screen.motion.settled:
		var shelf := Rect2(Vector2.ZERO, _screen.layout.view)
		var capsule: Rect2 = _screen.local_capsule()
		if capsule.has_area():
			shelf.size.x = capsule.position.x - 8
		Mount.desk_lamp(canvas, _a, shelf, 0.0 if _screen._reduced else _screen.motion.lamp_phase,
			1 if _screen.layout.compact else 0)
		return
	var boxes := _lamp_boxes()
	var body: Rect2 = boxes[0]
	var glow: Rect2 = boxes[1]
	var capsule: Rect2 = boxes[2]
	var opacity: float = _screen.motion.lamp_alpha() + 0.04
	if capsule.has_area() and capsule.intersects(glow):
		var overlap := glow.intersection(capsule)
		_light_region(canvas, glow, Rect2(glow.position, Vector2(glow.size.x, overlap.position.y - glow.position.y)), opacity)
		_light_region(canvas, glow, Rect2(glow.position.x, overlap.end.y, glow.size.x, glow.end.y - overlap.end.y), opacity)
		_light_region(canvas, glow, Rect2(glow.position.x, overlap.position.y, overlap.position.x - glow.position.x, overlap.size.y), opacity)
		_light_region(canvas, glow, Rect2(overlap.end.x, overlap.position.y, glow.end.x - overlap.end.x, overlap.size.y), opacity)
	else:
		_light_region(canvas, glow, glow, opacity)
	_a.plate(canvas, "lamp_body", body)
	# Park at the approved static lamp brightness, with the wick following the same curve.
	_a.plate(canvas, "lamp_wick", body, 1.0, Color(1, 1, 1, opacity))


func _lamp_boxes() -> Array[Rect2]:
	var pos: Dictionary = _a.background.lamp.placementLogical[
		"320x568" if _screen.layout.compact else "390x844"]
	var capsule: Rect2 = _screen.local_capsule()
	var width := float(pos.visibleWidthLogical)
	var k := width / float(_a.background.lamp.bodyAndWickTexelSize[0])
	var end := float(_screen.layout.view.x) - float(pos.rightInsetLogical)
	var body := Rect2(end - width, float(pos.topLogical), width, float(_a.background.lamp.bodyAndWickTexelSize[1]) * k)
	if _screen.layout.compact:
		body.position.y -= 2.0
	if capsule.has_area() and body.intersects(capsule):
		body.position.x = capsule.position.x - float(pos.capsuleClearanceLogical) - width
	var socket := Vector2(_a.background.lamp.socketNormalized[0], _a.background.lamp.socketNormalized[1])
	var attach := Vector2(_a.background.lamp.woodLightSocketPx[0], _a.background.lamp.woodLightSocketPx[1])
	var light := _a.texture("desk_lamp_glow")
	var spread := Vector2(1.18, 1.10) * k
	var glow := Rect2(body.position + body.size * socket - attach * spread, Vector2(light.get_size()) * spread)
	return [body, glow, capsule]


func _light_region(canvas: CanvasItem, glow: Rect2, region: Rect2, alpha: float) -> void:
	var dst := glow.intersection(region)
	if not dst.has_area():
		return
	var light := _a.texture("desk_lamp_glow")
	var ratio := Vector2(light.get_size()) / glow.size
	var source := Rect2((dst.position - glow.position) * ratio, dst.size * ratio)
	canvas.draw_texture_rect_region(light, dst, source, Color(1,1,1,alpha), false, true)


func edit_tray(canvas: CanvasItem) -> void:
	if _screen.attempt == null or _screen.layout.is_empty():
		return
	var attempt = _screen.attempt
	var opacity: float = _screen.motion.edit_alpha() if attempt.completed else 1.0
	if opacity > 0.001:
		_tray(canvas, opacity, 36 * (1 - opacity))


func edit_tools(canvas: CanvasItem) -> void:
	if _screen.attempt == null or _screen.layout.is_empty():
		return
	var opacity: float = _screen.motion.edit_alpha() if _screen.attempt.completed else 1.0
	if opacity > 0.001:
		_tools(canvas, opacity, 36 * (1 - opacity))


func draw(canvas: CanvasItem) -> void:
	if _screen.attempt == null or _screen.layout.is_empty():
		return
	if _screen.attempt.completed:
		_result(canvas)


func drag(canvas: CanvasItem) -> void:
	if _screen.attempt == null or _screen.layout.is_empty():
		return
	_selection_controls(canvas)
	var attempt = _screen.attempt
	if _screen.overlays == 0.0 and not _screen.travel.is_empty() and _screen.travel.kind != "settle":
		var f: Dictionary = _screen.travel
		_a.piece(canvas, f.id, f.center, f.unit, f.angle, 1.0, EDGE, 1.1, Rect2(), true)
	if not _screen.drag_id.is_empty():
		var id: String = _screen.drag_id
		var at: Vector2 = _screen.drag_center
		var angle := PI * 0.5 * float(attempt.turns[id])
		var top: float = _screen.layout.goal.end.y + 1
		var tray: Rect2 = _screen.layout.tray
		if tray.has_point(at):
			var clip := Rect2(tray.position + Vector2(12, 8), tray.size - Vector2(24, 16))
			_held_piece(canvas, id, at, _screen.drag_unit, angle, clip)
		else:
			var clip := Rect2(0, top, _screen.layout.view.x, _screen.layout.view.y - top)
			var crosses: bool = at.y - _screen.drag_unit * 0.72 < top
			_held_piece(canvas, id, at, _screen.drag_unit, angle, clip if crosses else Rect2())


func _held_piece(canvas: CanvasItem, id: String, at: Vector2, unit: float, angle: float, crop: Rect2) -> void:
	var points := _a.trace(id, at, unit, angle)
	var polygons: Array[PackedVector2Array] = []
	var flat_vertices := PackedVector2Array()
	var flat_indices := PackedInt32Array()
	var flat_colors := PackedColorArray()
	if crop.has_area():
		var fully_inside := true
		for point in points:
			if not crop.has_point(point):
				fully_inside = false
				break
		if fully_inside:
			polygons.append(points)
		else:
			var mask := PackedVector2Array([crop.position, Vector2(crop.end.x, crop.position.y), crop.end, Vector2(crop.position.x, crop.end.y)])
			for polygon in Geometry2D.intersect_polygons(points, mask):
				polygons.append(polygon)
	else:
		polygons.append(points)
		var silhouette := points.duplicate()
		for i in silhouette.size():
			silhouette[i] += Vector2(0.8, _screen.drag_shadow_drop())
		var flat_base := flat_vertices.size()
		flat_vertices.append_array(silhouette)
		for point in silhouette:
			flat_colors.append(Color(0.18, 0.09, 0.044, 0.24))
		for index: int in Geometry2D.triangulate_polygon(silhouette):
			flat_indices.append(flat_base + index)
		var lines: Array = []
		if _screen.drag_shadow_drop() > 2.2:
			lines.append([silhouette, Color(0.18, 0.09, 0.044, 0.10), 3.0])
		lines.append([points, Color(EDGE, EDGE.a), 1.0])
		for spec in lines:
			var line_points: PackedVector2Array = spec[0]
			for i in line_points.size():
				var a := line_points[i]
				var b := line_points[(i + 1) % line_points.size()]
				var direction := (b - a).normalized()
				if direction == Vector2.ZERO:
					continue
				var normal := direction.orthogonal() * float(spec[2]) * 0.5
				flat_base = flat_vertices.size()
				flat_vertices.append_array(PackedVector2Array([a + normal, b + normal, b - normal, a - normal]))
				for corner in 4:
					flat_colors.append(spec[1])
				flat_indices.append_array(PackedInt32Array([flat_base, flat_base + 1, flat_base + 2,
					flat_base, flat_base + 2, flat_base + 3]))
	if not flat_indices.is_empty():
		RenderingServer.canvas_item_add_triangle_array(canvas.get_canvas_item(), flat_indices, flat_vertices, flat_colors)
	var source: PackedVector2Array = _a._outlines[id]
	var uv: PackedVector2Array = _a._uv[id]
	var origin := uv[0] - source[0] * _a._step
	var vertices := PackedVector2Array()
	var indices := PackedInt32Array()
	var colors := PackedColorArray()
	var uvs := PackedVector2Array()
	for polygon in polygons:
		var triangles := Geometry2D.triangulate_polygon(polygon)
		if polygon.size() < 3 or triangles.is_empty():
			continue
		var base := vertices.size()
		vertices.append_array(polygon)
		for point in polygon:
			uvs.append(origin + (point - at).rotated(-angle) / unit * _a._step)
			colors.append(Color.WHITE)
		for index: int in triangles:
			indices.append(base + index)
	if not indices.is_empty():
		RenderingServer.canvas_item_add_triangle_array(canvas.get_canvas_item(), indices, vertices, colors, uvs,
			PackedInt32Array(), PackedFloat32Array(), _a.picture.get_rid())


func ceremony_goal(canvas: CanvasItem) -> void:
	if _screen.attempt != null and _screen.attempt.completed and not _screen.layout.is_empty():
		var alpha: float = _screen.motion.goal_alpha()
		if alpha > 0.0 and alpha < 1.0:
			_goal(canvas)


func goal_cache(canvas: CanvasItem) -> void:
	if _screen.attempt != null and not _screen.layout.is_empty():
		_goal(canvas, false)


func goal_dynamic(canvas: CanvasItem) -> void:
	if _screen.attempt == null or _screen.layout.is_empty():
		return
	if _screen._goal_full_dynamic():
		_goal(canvas)
		_goal_progress(canvas)
	else:
		_goal_progress(canvas)
		_entry_reference_cue(canvas, _screen.layout.thumb)


func ceremony_nav(canvas: CanvasItem) -> void:
	if _screen.attempt != null and _screen.attempt.completed and not _screen.layout.is_empty():
		_navigation(canvas)


func navigation_cache(canvas: CanvasItem) -> void:
	if _screen.attempt != null and not _screen.layout.is_empty():
		_navigation(canvas)


func navigation_dynamic(canvas: CanvasItem) -> void:
	if _screen.attempt != null and not _screen.layout.is_empty() and _screen._nav_full_dynamic():
		_navigation(canvas)


func _navigation(canvas: CanvasItem) -> void:
	if _screen.attempt.completed and _screen.motion.settled and not _screen.target("Back").has_meta(&"wechat_icon_center"):
		for item in [["Back", "back", NavKeys.BACK_ART], ["Settings", "menu", NavKeys.SETTINGS_ART]]:
			var box: Rect2 = NavKeys.visual_rect(_screen.target(item[0]))
			var depth: float = _screen.pressed_depth.get(item[0], 0.0)
			box.position.y += 0.0 if _screen._reduced else 1.7 * depth
			canvas.draw_texture_rect(item[2], box, false, Color.WHITE.darkened(.12 * depth))
		return
	NavKeys.paint(canvas, _screen.target("Back"), _screen.target("Settings"))


func _goal(canvas: CanvasItem, entry_cue := true) -> void:
	if _a.picture == null:
		return
	var l: Dictionary = _screen.layout
	var attempt = _screen.attempt
	if attempt.completed and _screen.motion.settled:
		var title: Rect2 = _screen.result_layout().title
		Mount.title_plaque(canvas, _a, title, level_title(attempt.puzzle),
			(14.5 if l.compact else 17.5) * float(_screen.result_layout().scale))
		return
	var box: Rect2 = l.goal
	var thumb: Rect2 = l.thumb
	_a.shadow(canvas,box,8,.56,2)
	_a.plate(canvas,"goal_paper_card",box,0.5)
	var glow: Rect2 = _lamp_boxes()[1]
	_light_region(canvas,glow,Rect2(box.position,Vector2(box.size.x,2)),.40)
	_light_region(canvas,glow,Rect2(box.end.x-2,box.position.y+2,2,box.size.y-2),.32)
	var referencing: bool = _screen.overlays > 0
	var teaching: bool = _screen.teaching and not attempt.completed and not referencing
	var src := Vector2(_a.picture.get_size())
	var square := minf(src.x, src.y)
	var area := Rect2((src-Vector2.ONE*square)*Vector2(.62,.30),Vector2.ONE*square)
	canvas.draw_texture_rect_region(_a.picture, thumb.grow(-2), area, Color.WHITE, false, true)
	_frame(canvas,thumb,2)
	var badge_height := 15.0 if l.compact else 16.0
	var plaque := Rect2(thumb.position.x+1,thumb.end.y-badge_height-1,thumb.size.x-2,badge_height)
	if referencing:
		var radius := floori(plaque.size.y * .5)
		Paper.rounded(canvas,plaque,Color("#bf873f"),Color("#88552b"),radius)
		Paper.textured_round(canvas,plaque.grow(-1),Paper.PAPER,radius-1,Color("#ffd084"))
		_a.ink(canvas,"返回",plaque,11,Art.INK,false,false,true)
	else:
		_a.plate(canvas,"return_teal_idle",plaque,.135)
		_a.ink(canvas,"查看",plaque,11,Color("#fff1d6"),false,false,true)
	if entry_cue:
		_entry_reference_cue(canvas, thumb)
	if not _screen._gesture_copy.is_empty():
		var left := thumb.end.x + 8
		var right: float = l.teach_hide.position.x - 5
		_a.ink_stack(canvas, Rect2(left, box.position.y, right - left, box.size.y), [
			{"copy": level_title(attempt.puzzle), "size": 15 if l.compact else 17, "color": Art.INK, "strong": true},
			{"copy": _screen._gesture_copy, "size": 11 if l.compact else 12, "color": Art.MUTED},
		], 5.0, true)
		_paper_button(canvas, l.teach_hide, "收起", "HideNote")
		return
	var left := thumb.end.x + 8
	var restore: bool = _screen.replay_restore_visible()
	var count_w := (46.0 if l.compact else 56.0) if teaching else (56.0 if l.compact else 68.0)
	var count_x := box.end.x - count_w - 7
	if teaching:
		count_x = l.teach_skip.position.x-count_w-5
	elif restore:
		count_x = l.replay_restore.position.x
	canvas.draw_line(Vector2(count_x-2,box.position.y+8),Vector2(count_x-2,box.end.y-8),Color("#c3a77d"),0.6,true)
	var room := count_x - left - 7
	var copy_box := Rect2(left, box.position.y, room, box.size.y)
	if restore:
		_paper_button(canvas, l.replay_restore, "回上局", "CancelRestart")
	if teaching:
		var body_size := 9.5 if l.compact else 12.0
		_a.ink_stack(canvas, copy_box, [
			{"copy": "拼合星图", "size": 14 if l.compact else 17, "color": Art.INK, "strong": true},
			{"copy": "拖一片进图框", "size": body_size, "color": Art.MUTED},
			{"copy": feedback_copy() if not _screen.note.is_empty() else "放错回原位", "size": body_size, "color": Art.MUTED},
		], 2.0, true)
		_paper_button(canvas,l.teach_skip,"跳过","SkipTeaching")
		_paper_button(canvas,l.teach_hide,"收起","HideNote")
	else:
		var title := level_title(attempt.puzzle)
		var subtitle := "已拼合 %d/%d" % [attempt.placed.size(), attempt.puzzle.pieces.size()] if restore else "拼合星图"
		if not _screen.note.is_empty():
			subtitle = feedback_copy()
		_a.ink_stack(canvas, copy_box, [
			{"copy": title, "size": 15 if l.compact else 17, "color": Art.INK, "strong": true},
			{"copy": subtitle, "size": 11 if l.compact else 12, "color": Art.MUTED},
		], 5.0, true)


func _goal_progress(canvas: CanvasItem) -> void:
	var attempt = _screen.attempt
	if _a.picture == null or (attempt.completed and _screen.motion.settled) or not _screen._gesture_copy.is_empty():
		return
	var l: Dictionary = _screen.layout
	var restore: bool = _screen.replay_restore_visible()
	if restore:
		return
	var box: Rect2 = l.goal
	var teaching: bool = _screen.teaching and not attempt.completed and _screen.overlays <= 0
	var count_w := (46.0 if l.compact else 56.0) if teaching else (56.0 if l.compact else 68.0)
	var count_x := box.end.x - count_w - 7
	if teaching:
		count_x = l.teach_skip.position.x - count_w - 5
	var count_box := Rect2(count_x, box.position.y, count_w, box.size.y)
	_a.ink_stack(canvas, count_box, [
		{"copy": "已拼合", "size": 9 if l.compact else 10, "color": Art.MUTED, "count": true},
		{"copy": "%d/%d" % [attempt.placed.size(), attempt.puzzle.pieces.size()],
			"size": 20 if l.compact else 25, "color": Art.INK, "count": true},
	], 3.0)


func feedback_copy() -> String:
	return "按住原图核对" if _screen.note == "先按住左下角核对原图" else _screen.note


static func level_title(puzzle: Dictionary) -> String:
	return "第%d关 · %s" % [int(puzzle.get("number", puzzle.get("globalNo", 0))), puzzle.title]


func _paper_button(canvas: CanvasItem, box: Rect2, label: String, key: String, alpha := 1.0) -> void:
	var down: bool = _screen.target(key).is_pressed()
	var shade := .90 if down else 1.0
	var moved := Rect2(box.position+Vector2(0,1 if down else 0),box.size)
	_a.plate(canvas,"paper_small_button",moved,.4,Color(shade,shade,shade,alpha))
	_a.ink(canvas,label,moved,12,Color(Art.INK,alpha))


func _frame(canvas: CanvasItem, box: Rect2, rim: float) -> void:
	_a.frame(canvas,box,rim)


func curtain(canvas: CanvasItem) -> void:
	if _screen.motion.settled:
		return
	var amount: float = _screen.motion.stage_alpha()
	if amount <= 0.0 or _screen.layout.is_empty():
		return
	var view: Vector2 = _screen.layout.view
	canvas.draw_rect(Rect2(-view, view * 3.0), Color(1, 1, 1, amount))


func _stage() -> Rect2:
	var l: Dictionary = _screen.layout
	var top: float = l.menu.end.y + 2.0
	return Rect2(0, top, l.view.x, l.view.y - l.safe_bottom - top)


func instruments(canvas: CanvasItem) -> void:
	if not _screen.layout.is_empty() and _screen.motion.playing:
		_screen.motion.paint_instruments(canvas, _posed(_screen.layout.board_outer), _stage())


func burst_light(canvas: CanvasItem) -> void:
	if not _screen.layout.is_empty() and _screen.motion.playing:
		_screen.motion.paint_burst_light(canvas, _posed(_screen.layout.board_outer).get_center(), _stage())


func dust(canvas: CanvasItem) -> void:
	if not _screen.layout.is_empty() and not _screen.motion.settled and _screen.motion.theatre_active():
		var l: Dictionary = _screen.layout
		_screen.motion.paint_front(canvas, _posed(l.board_outer), _posed(l.board), _stage(), _screen.finish_marks)


func _posed(box: Rect2) -> Rect2:
	var frame: Rect2 = _screen.layout.board_outer
	var pivot := frame.get_center()
	var focus: float = _screen.motion.frame_focus()
	var stage := _stage()
	var optical_center := Vector2(stage.get_center().x, stage.position.y + stage.size.y * 0.45)
	var center := pivot.lerp(optical_center, focus) + Vector2(_screen.motion.frame_offset())
	var scale: float = _screen.motion.frame_scale()
	return Rect2(center + (box.position - pivot) * scale, box.size * scale)


func frame_shadow(canvas: CanvasItem) -> void:
	if _screen.motion.settled:
		return
	if not _screen.layout.is_empty():
		var lift: float = _screen.motion.frame_focus()
		_a.shadow(canvas, _posed(_screen.layout.board_outer), 7, 0.82 - lift * 0.24, 3 + roundi(6.0 * lift))


func board(canvas: CanvasItem) -> void:
	board_static(canvas)
	board_dynamic(canvas)


func board_static(canvas: CanvasItem) -> void:
	# Shrinking the cache on return can queue one last draw after release.
	if _a.picture == null or _screen.attempt == null or _screen.layout.is_empty() or _screen.motion.settled \
			or (_screen.attempt.completed and _screen.motion.clean_picture_visible()):
		return
	var a = _screen.attempt
	var l: Dictionary = _screen.layout
	var box: Rect2 = l.board
	var unit: float = l.cell
	var segments := PackedVector2Array()
	for p in a.puzzle.pieces:
		var at: Vector2 = box.position + Vector2(float(p.col) + 0.5, float(p.row) + 0.5) * unit
		Art.append_closed_segments(segments, _a.trace(p.id, at, unit))
	if segments.is_empty():
		return
	# Large antialiased multiline batches grew the GL instance buffers on every
	# few visits. Submit one indexed surface per layer, only on a cache bake.
	var count := segments.size() >> 1
	var indices := PackedInt32Array()
	indices.resize(count * GROOVE_INDICES.size())
	var cursor := 0
	for i in count:
		var base := i * GROOVE_VERTICES
		for index: int in GROOVE_INDICES:
			indices[cursor] = base + index
			cursor += 1
	_draw_grooves(canvas, segments, indices, Vector2(.65, .85), Color(.32, .14, .055, .21), 1.1, 1.25)
	_draw_grooves(canvas, segments, indices, Vector2(.70, 1.10), Color(1, .78, .47, .58), .275, .6875)
	_draw_grooves(canvas, segments, indices, Vector2.ZERO, Color(.30, .13, .055, .72), .3625, .90625)


static func _draw_grooves(canvas: CanvasItem, segments: PackedVector2Array, indices: PackedInt32Array,
		offset: Vector2, ink: Color, half_width: float, feather: float) -> void:
	var vertices := PackedVector2Array()
	var colors := PackedColorArray()
	var stroke := PackedColorArray()
	stroke.resize(GROOVE_VERTICES)
	stroke.fill(Color(ink, 0))
	for i in 4:
		stroke[i] = ink
	for i in range(0, segments.size(), 2):
		var a := segments[i] + offset
		var b := segments[i + 1] + offset
		var axis := (b - a).normalized()
		var side := -axis.orthogonal()
		var edge := side * half_width
		var rim := side * feather
		var cap := axis * feather
		var p := a + edge
		var q := a - edge
		var r := b - edge
		var s := b + edge
		vertices.append_array(PackedVector2Array([
			p, q, r, s, p + rim, s + rim, q - rim, r - rim,
			p - cap, q - cap, s + cap, r + cap,
			p - cap + rim, q - cap - rim, s + cap + rim, r + cap - rim,
		]))
		colors.append_array(stroke)
	RenderingServer.canvas_item_add_triangle_array(canvas.get_canvas_item(), indices, vertices, colors)


func _placed_pieces(canvas: CanvasItem, a, box: Rect2, unit: float) -> void:
	if a.completed and _screen.motion.clean_picture_visible():
		return
	var vertices := PackedVector2Array()
	var indices := PackedInt32Array()
	var colors := PackedColorArray()
	var uvs := PackedVector2Array()
	var seam_ink := PackedVector2Array()
	var settling: String = _screen.travel.get("id", "") if _screen.travel.get("kind", "") == "settle" else ""
	for p in a.puzzle.pieces:
		var id: String = p.id
		if id not in a.placed or id == settling:
			continue
		if a.completed and Vector2i(int(p.col), int(p.row)) == _screen.last_cell:
			continue
		var at := box.position + Vector2(float(p.col) + 0.5, float(p.row) + 0.5) * unit
		var outline := _a.trace(id, at, unit)
		var base := vertices.size()
		vertices.append_array(outline)
		uvs.append_array(_a._uv[id])
		colors.resize(vertices.size())
		for color_index in range(base, vertices.size()):
			colors[color_index] = Color.WHITE
		for index: int in _a._triangles[id]:
			indices.append(base + index)
		Art.append_closed_segments(seam_ink, outline)
	if not indices.is_empty():
		RenderingServer.canvas_item_add_triangle_array(canvas.get_canvas_item(), indices, vertices, colors, uvs,
			PackedInt32Array(), PackedFloat32Array(), _a.picture.get_rid())
	if not seam_ink.is_empty():
		canvas.draw_multiline(seam_ink, Color(.33, .18, .09, .60), .65, false)


func _board_frame(canvas: CanvasItem, outer: Rect2, box: Rect2) -> void:
	_frame(canvas, outer, box.position.x - outer.position.x)
	var rim: float = box.position.x - outer.position.x
	var gleam := Rect2(outer.end.x - minf(118, outer.size.x * .55), outer.position.y,
		minf(118, outer.size.x * .55), rim)
	canvas.draw_texture_rect(_a.texture("chart_route_ribbon"), gleam, false, Color(1, .88, .61, .27))


func board_dynamic(canvas: CanvasItem) -> void:
	if _screen.attempt == null or _screen.layout.is_empty():
		return
	var a = _screen.attempt
	var l: Dictionary = _screen.layout
	if a.completed and _screen.motion.settled:
		var result: Dictionary = _screen.result_layout()
		_a.shadow(canvas, result.frame, 3, .73, 3)
		canvas.draw_texture_rect(_a.picture, result.picture, false)
		_frame(canvas, result.frame, result.picture.position.x - result.frame.position.x)
		return
	var box := _posed(l.board)
	var outer := _posed(l.board_outer)
	var unit: float = float(l.cell) * _screen.motion.frame_scale()
	var last: Vector2i = _screen.last_cell
	_placed_pieces(canvas, a, box, unit)
	if a.completed:
		if _screen.motion.clean_picture_visible():
			var light: float = _screen.motion.picture_light()
			canvas.draw_texture_rect(_a.picture, box, false, Color(light, light, light))
			if _screen.motion.playing and last.x >= 0:
				_seams(canvas, box, unit, last, false)
		elif last.x >= 0:
			for p in a.puzzle.pieces:
				if Vector2i(int(p.col), int(p.row)) == last:
					var at := box.position + (Vector2(p.col, p.row) + Vector2.ONE * 0.5) * unit
					var side: float = unit * _screen.motion.last_piece_scale()
					_a.piece(canvas, p.id, at, side, 0.0, 1.0, EDGE, .65, box if side > unit else Rect2())
					break
		_screen.motion.paint_picture(canvas, box, _screen.finish_marks)
	elif _screen.travel.get("kind", "") == "settle" and not _screen.travel.is_empty():
		var id: String = _screen.travel.id
		_a.piece(canvas, id, _screen.cell_center(_screen.piece_cell(id)), _screen.travel.unit,
			0.0, 1.0, EDGE, .65, box if _screen.travel.unit > unit else Rect2())
	if not a.completed and last.x >= 0 and _screen.snap_alpha > 0:
		_shared_seam_glow(canvas, last, unit, _screen.snap_alpha)
	if not _screen.fixed_flash.is_empty() and _screen.fixed_alpha > 0:
		var id: String = _screen.fixed_flash
		Art.line(canvas, _a.trace(id, _screen.cell_center(_screen.piece_cell(id)), unit), Color(Art.GOLD, .18 * _screen.fixed_alpha), 2)
	var region := Rect2()
	if region.has_area():
		# One broad pool of warm light: no cell outlines or piece-shaped answer.
		_hint_wash.bg_color = Color(Color("#ffe09a"), .055 * _screen.hint_phase)
		for inset in 8:
			canvas.draw_style_box(_hint_wash, region.grow(-1.0 - inset * .7))
		_hint_rim.border_color = Color(Color("#ffe4a0"), .64 * _screen.hint_phase)
		canvas.draw_style_box(_hint_rim, region.grow(-2))
	if not _screen.drag_id.is_empty() and _screen.preview.x >= 0:
		var hint := Color(.40, .35, .28, .74 * _screen.preview_alpha)
		var placed_at: Vector2 = _screen.cell_center(_screen.preview)
		# One neutral outline for any candidate cell, including occupied and wrong turns.
		for p in a.puzzle.pieces:
			if Vector2i(int(p.col), int(p.row)) == _screen.preview:
				_neutral_dash(canvas, _a.trace(p.id, placed_at, unit), hint)
				break
	if _screen.rejected_alpha > 0 and _screen.rejected_cell.x >= 0:
		var id: String = a.selected
		if not id.is_empty():
			Art.dash(canvas, _a.trace(id, _screen.cell_center(_screen.rejected_cell), unit), Color(RUST, .65 * _screen.rejected_alpha))
	if not a.completed and _screen.overlays <= 0.0:
		_entry(canvas, box, unit)
	if _screen.overlays > 0.0:
		_reference(canvas, box, _screen.overlays)
	_board_frame(canvas, outer, box)
	if a.completed and _screen.motion.playing:
		_screen.motion.paint_trim(canvas, outer, _stage())


static func _neutral_dash(canvas: CanvasItem, points: PackedVector2Array, color: Color) -> void:
	var distance := 0.0
	var segments := PackedVector2Array()
	for i in points.size():
		var from := points[i]
		var to := points[(i + 1) % points.size()]
		var length := from.distance_to(to)
		var step := 0.0
		while step < length:
			var phase := fposmod(distance + step, 8)
			var end := minf(length, step + (5.0 - phase if phase < 5 else 8.0 - phase))
			if end <= step + 0.0001:
				end = minf(length, step + 0.001)
			if phase < 5:
				segments.append(from.lerp(to, step / length))
				segments.append(from.lerp(to, end / length))
			step = end
		distance += length
	if not segments.is_empty():
		canvas.draw_multiline(segments, color, 0.825, false)


func _entry(canvas: CanvasItem, box: Rect2, unit: float) -> void:
	var picture_alpha: float = _screen.entry_picture_alpha
	var seam_alpha: float = _screen.entry_seam_alpha
	var anchor_alpha: float = _screen.entry_anchor_alpha
	if picture_alpha <= 0.0 and seam_alpha <= 0.0 and anchor_alpha <= 0.0:
		return
	if picture_alpha > 0:
		# Opaque at rest: 88% is the image's light level, never transparent seams.
		canvas.draw_texture_rect(_a.picture, box, false, Color(.88, .88, .88, picture_alpha))
	seam_alpha = _screen.entry_seam_alpha
	if seam_alpha > 0:
		var puzzle: Dictionary = _screen.attempt.puzzle
		var outer := PackedVector2Array()
		var core := PackedVector2Array()
		for piece: Dictionary in puzzle.pieces:
			var at := box.position + (Vector2(piece.col, piece.row) + Vector2.ONE * .5) * unit
			for edge in [1, 2]:
				if (edge == 1 and int(piece.col) + 1 >= int(puzzle.cols)) or (edge == 2 and int(piece.row) + 1 >= int(puzzle.rows)):
					continue
				var points := _a.seam(piece.id, edge, at, unit)
				for i in points.size() - 1:
					outer.append_array(PackedVector2Array([points[i], points[i + 1]]))
					core.append_array(PackedVector2Array([points[i], points[i + 1]]))
		if not outer.is_empty():
			canvas.draw_multiline(outer, Color(Art.GOLD, .18 * seam_alpha), 3.0, true)
			canvas.draw_multiline(core, Color("#ffe2a1", .54 * seam_alpha), .9, true)
	anchor_alpha = _screen.entry_anchor_alpha
	if anchor_alpha > 0:
		for id: String in _screen.attempt.puzzle.preset:
			var at: Vector2 = _screen.cell_center(_screen.piece_cell(id))
			var side := unit * (1.0 + .014 * anchor_alpha)
			_a.piece(canvas, id, at, side, 0, 1.0, Color(Art.COPPER, .60 * anchor_alpha), .9, box, true)
			Art.line(canvas, _a.trace(id, at, side), Color(Art.GOLD, .22 * anchor_alpha), 2.0)


func _entry_reference_cue(canvas: CanvasItem, box: Rect2) -> void:
	if _screen.attempt.completed or _screen.overlays > 0.0:
		return
	var alpha: float = _screen.entry_reference_glow
	if alpha <= 0:
		return
	_entry_glow.bg_color = Color(Art.GOLD, .14 * alpha)
	_entry_glow.border_color = Color("#ffdfa0", .50 * alpha)
	canvas.draw_style_box(_entry_glow, box.grow(-1))


func hint_region_box() -> Rect2:
	return Rect2()


func weld(canvas: CanvasItem) -> void:
	if _screen.layout.is_empty() or not _screen.motion.playing or not _screen.motion.clean_picture_visible():
		return
	var last: Vector2i = _screen.last_cell
	if last.x < 0:
		return
	_seams(canvas, _posed(_screen.layout.board), _screen.layout.cell * _screen.motion.frame_scale(), last, true)


func _seams(canvas: CanvasItem, box: Rect2, unit: float, last: Vector2i, light: bool) -> void:
	if not _screen.motion.playing:
		return
	var puzzle: Dictionary = _screen.attempt.puzzle
	var groups: Dictionary = {}
	for piece in puzzle.pieces:
		var cell := Vector2i(int(piece.col), int(piece.row))
		for edge in [1, 2]:
			var next := cell + (Vector2i.RIGHT if edge == 1 else Vector2i.DOWN)
			if next.x >= int(puzzle.cols) or next.y >= int(puzzle.rows):
				continue
			var a := absi(cell.x - last.x) + absi(cell.y - last.y)
			var b := absi(next.x - last.x) + absi(next.y - last.y)
			var t: float = _screen.motion.weld_phase(mini(a, b))
			if t >= 1.0 or (light and t < 0.0):
				continue
			var at := box.position + (Vector2(cell) + Vector2.ONE * 0.5) * unit
			var points := _a.seam(piece.id, edge, at, unit)
			if not light:
				_queue_seam(groups, points, Color(.24, .11, .046, .39 * (1.0 - smoothstep(0.25, 1.0, t))), 1.2)
				continue
			var heat := smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(0.29, 0.92, t))
			var clip := box.grow(-9)
			for i in points.size():
				points[i] = points[i].clamp(clip.position, clip.end)
			_queue_seam(groups, points, Color(1.0, .43, .09, .34 * heat), 16.0)
			_queue_seam(groups, points, Color(1.0, .57, .19, .26 * heat), 8.0)
			var from := clampi(floori((t * 1.32 - 0.42) * points.size()), 0, points.size() - 2)
			var to := clampi(ceili((t * 1.32 + 0.35) * points.size()), from + 2, points.size())
			_queue_seam(groups, points.slice(from, to), Color(1.0, .87, .56, .87 * heat), 3.5)
	for group: Dictionary in groups.values():
		canvas.draw_multiline(group.points, group.color, group.width, true)


func _queue_seam(groups: Dictionary, points: PackedVector2Array, color: Color, width: float) -> void:
	var key := [color, width]
	if not groups.has(key):
		groups[key] = {"points": PackedVector2Array(), "color": color, "width": width}
	var segments: PackedVector2Array = groups[key].points
	for i in points.size() - 1:
		segments.append(points[i])
		segments.append(points[i + 1])
	groups[key].points = segments


func _shared_seam_glow(canvas: CanvasItem, cell: Vector2i, unit: float, alpha: float) -> void:
	var a = _screen.attempt
	var id := ""
	for known in a.placed:
		if _screen.piece_cell(known)==cell:
			id=known
			break
	if id.is_empty():
		return
	var at: Vector2 = _screen.cell_center(cell)
	var pts := _a.trace(id,at,unit)
	var segments := PackedVector2Array()
	for i in pts.size():
		var p := pts[i]
		var q := pts[(i+1)%pts.size()]
		var direction := (p+q)*.5-at
		var neighbor := Vector2i(signi(roundi(direction.x)),0) if absf(direction.x)>absf(direction.y) else Vector2i(0,signi(roundi(direction.y)))
		for known in a.placed:
			if _screen.piece_cell(known)==cell+neighbor:
				segments.append_array(PackedVector2Array([p, q]))
				break
	if not segments.is_empty():
		canvas.draw_multiline(segments, Color(Art.GOLD,.38*alpha),2,true)


func tray_cache(canvas: CanvasItem) -> void:
	if _screen.attempt != null and not _screen.layout.is_empty():
		_tray(canvas, 1.0, 0.0, "cache")


func tray_chrome_cache(canvas: CanvasItem) -> void:
	if _screen.attempt != null and not _screen.layout.is_empty():
		_tray(canvas, 1.0, 0.0, "chrome")


func tray_dynamic(canvas: CanvasItem) -> void:
	if _screen.attempt == null or _screen.layout.is_empty():
		return
	_tray(canvas, 1.0, 0.0, "all" if _screen._tray_full_dynamic() else "dynamic")


func tray_chrome_dynamic(canvas: CanvasItem) -> void:
	if _screen.attempt == null or _screen.layout.is_empty():
		return
	var opacity: float = _screen.motion.edit_alpha() if _screen.attempt.completed else 1.0
	if opacity > 0.001:
		_tray_chrome_dynamic(canvas, 1.0, 0.0)


func _tray(canvas: CanvasItem, opacity: float, down: float, mode := "all") -> void:
	var l: Dictionary = _screen.layout
	var a = _screen.attempt
	var shift := Vector2(0,down)
	var box := _move(l.tray,shift)
	var color := Color(1,1,1,opacity)
	var clip := Rect2(box.position+Vector2(12,8),box.size-Vector2(24,16))
	if mode in ["all", "cache"]:
		_a.shadow(canvas,box,11,.66*opacity,2)
		_a.plate(canvas,"tray_linen_inlay",box,.5,color)
	var answer: Dictionary = a.hint_answer()
	var recommended: String = a.hint_recommended()
	if mode == "chrome":
		_tray_chrome(canvas, opacity, down)
		return
	var slide: float = _screen.tray_shift
	if absf(slide)>.05:
		for page in range(maxi(1,_screen._display_page()-1),mini(a.page_count(),_screen._display_page()+1)+1):
			var ids: Array[String] = _screen._page_pieces(page)
			for i in ids.size():
				var at: Vector2 = _screen.slot_point(ids[i], page)+shift+Vector2(slide+(page-_screen._display_page())*box.size.x,0)
				if at.x>clip.position.x-l.piece_unit and at.x<clip.end.x+l.piece_unit:
					_a.piece(canvas,ids[i],at,l.piece_unit,PI*.5*float(a.turns[ids[i]]),opacity,
						EDGE,.65,clip)
	else:
		if mode != "dynamic":
			for peek in _screen.peeks():
				var band := _move(peek.rect,shift).intersection(clip)
				var x := band.end.x-.56*float(l.piece_unit) if peek.direction<0 else band.position.x+.56*float(l.piece_unit)
				_a.piece(canvas,peek.id,_screen.tray_origin(peek.id,x,l.piece_unit,PI*.5*float(a.turns[peek.id]))+shift,l.piece_unit,PI*.5*float(a.turns[peek.id]),
					.53*opacity,EDGE,.6,band)
		var ids: Array[String] = _screen._page_pieces()
		for i in ids.size():
			var id := ids[i]
			var at: Vector2 = _screen.slot_point(id)+shift
			var returning: bool = _screen.travel.get("id","")==id and _screen.travel.get("kind","")!="settle"
			if _screen.drag_id==id or returning:
				if mode != "cache":
					canvas.draw_colored_polygon(_a.trace(id,at,l.piece_unit,PI*.5*float(a.turns[id])),Color(.42,.31,.22,.18*opacity))
				continue
			var rotating: bool = _screen.spin_id==id
			var angle: float = _screen.spin_angle if rotating else PI*.5*float(a.turns[id])
			var side: float = float(l.piece_unit)*(_screen.spin_scale if rotating else 1.0)
			at = _screen.tray_origin(id, at.x, side, angle) + shift
			var is_moving: bool = _screen.moved_tray.has(id)
			if is_moving:
				var motion: Dictionary = _screen.moved_tray[id]
				at=motion.start.lerp(at,motion.t)
			var selected: bool = id==_screen._display_selected()
			var hinted: bool = answer.get("id","")==id
			if mode == "cache" and (id == recommended or hinted):
				continue
			if mode == "dynamic" and not (id == recommended or hinted):
				continue
			var edge := Art.COPPER if selected and not hinted else EDGE
			if selected and not hinted:
				Art.line(canvas,_a.trace(id,at,side,angle),Color(Art.GOLD,.45*opacity),4.0)
			if id == _screen.hint_selected and not _screen._gesture_page_pause.is_stopped():
				var pulse := sin(PI * clampf((0.35 - _screen._gesture_page_pause.time_left) / 0.35, 0.0, 1.0))
				Art.line(canvas, _a.trace(id, at, side, angle), Color(Art.GOLD, 0.85 * pulse * opacity), 2.2)
			if id == recommended:
				var breath: float = lerpf(.65, 1.0, _screen.hint_breath) * opacity * _screen.hint_phase
				Art.line(canvas,_a.trace(id,at,side,angle),Color(Art.HINT,.24*breath),10.0)
				Art.line(canvas,_a.trace(id,at,side,angle),Color(Art.HINT,.65*breath),5.0)
			_a.piece(canvas,id,at,side,angle,opacity,edge,2.0 if selected and not hinted else .75,
				clip if is_moving else Rect2(),true)
			if hinted:
				Art.dash(canvas,_a.trace(id,at,side,angle),Art.HINT,true)
	if mode in ["cache", "dynamic"]:
		return
	_tray_chrome(canvas, opacity, down)


func _tray_chrome(canvas: CanvasItem, opacity: float, down: float) -> void:
	var l: Dictionary = _screen.layout
	var a = _screen.attempt
	var shift := Vector2(0, down)
	var box := _move(l.tray, shift)
	var color := Color(1, 1, 1, opacity)
	_a.plate(canvas,"tray_box_frame",box,.5,color)
	var plaque := _move(l.plaque,shift)
	_a.shadow(canvas,plaque,4,.43*opacity,1)
	_a.plate(canvas,"tray_plaque_brass",plaque,.4 if l.compact else .5,color)
	if not a.completed:
		var copy: String = _screen.tray_action_copy()
		if not copy.is_empty():
			_a.ink(canvas, copy, _move(l.note, shift), 11, Color(Art.MUTED, opacity))


func _tray_chrome_dynamic(canvas: CanvasItem, opacity: float, down: float) -> void:
	var l: Dictionary = _screen.layout
	var shift := Vector2(0, down)
	_dots(canvas, shift, opacity)
	var plaque := _move(l.plaque, shift)
	_a.ink(canvas, "待拼 %d 片" % _screen.attempt.candidates().size(), plaque,
		11 if l.compact else 13, Color(Art.INK, opacity))


func _selection_controls(canvas: CanvasItem) -> void:
	var a = _screen.attempt
	if a.completed or absf(_screen.tray_shift) >= .05 or not _screen.drag_id.is_empty():
		return
	var selection: int = _screen.slot(_screen._display_selected())
	if _screen.rotate_departure >= 0 and _screen.rotate_departure != selection and _screen.rotate_departure_alpha > 0:
		_rotate_knob(canvas, _screen.rotate_departure, 0, 0, _screen.rotate_departure_alpha)
	if selection >= 0 and _screen.travel.get("id","") != _screen._display_selected():
		_rotate_knob(canvas, selection, _screen.motion.rotation_offset(),
			_screen.pressed_depth.get("Rotate", 0.0), _screen.motion.rotation_alpha())


func _rotate_knob(canvas: CanvasItem, slot: int, offset: float, pressed: float, alpha: float) -> void:
	var l: Dictionary = _screen.layout
	var center: Vector2 = _screen.rotate_center(slot) + Vector2(0, offset + pressed)
	var extent := Vector2.ONE * float(l.rotate_d)
	var box := Rect2(center - extent * 0.5, extent)
	var shade := 1.0 - pressed * 0.10
	_a.plate(canvas, "rotate_enamel_idle", box, 1, Color(shade, shade, shade, alpha))
	if pressed > 0:
		_a.plate(canvas, "rotate_enamel_pressed", box, 1, Color(shade, shade, shade, alpha * pressed))


func _dots(canvas: CanvasItem, shift: Vector2, opacity: float) -> void:
	var a = _screen.attempt
	var l: Dictionary = _screen.layout
	var dots := Layout.dots(l,a.page_count())
	var radius := 2.25 if l.compact else 2.65
	var vertices := PackedVector2Array()
	var indices := PackedInt32Array()
	var colors := PackedColorArray()
	for i in dots.size():
		var at := dots[i]+shift
		var current: bool = i==_screen._display_page()-1
		for ring in [[radius, Color(Color("#8c7657"), opacity)],
				[radius - .5, Color(Color("#594429" if current else "#b09a77"), opacity)]]:
			var base := vertices.size()
			vertices.append(at)
			colors.append(ring[1])
			for step in 16:
				vertices.append(at + Vector2.from_angle(TAU * step / 16.0) * float(ring[0]))
				colors.append(ring[1])
			for step in 16:
				indices.append(base)
				indices.append(base + 1 + step)
				indices.append(base + 1 + ((step + 1) % 16))
	if not indices.is_empty():
		RenderingServer.canvas_item_add_triangle_array(canvas.get_canvas_item(), indices, vertices, colors)


func tools_cache(canvas: CanvasItem) -> void:
	if _screen.attempt != null and not _screen.layout.is_empty():
		_tools(canvas, 1.0, 0.0, false)


func tools_dynamic(canvas: CanvasItem) -> void:
	if _screen.attempt == null or _screen.layout.is_empty():
		return
	if _screen._tools_full_dynamic():
		_tools(canvas, 1.0, 0.0)
	else:
		_entry_reference_cue(canvas, _screen.layout.reference_tool)


func _tools(canvas: CanvasItem, opacity: float, down: float, entry_cue := true) -> void:
	var l: Dictionary = _screen.layout
	var shift := Vector2(0,down)
	var box := _move(l.bar,shift)
	var tint := Color(1,1,1,opacity)
	_a.shadow(canvas,box,10,.7*opacity,2)
	_a.plate(canvas,"leather-base",box,.4,tint,Art.SIGNAL,[28,28,28,28])
	for key in ["ToolReference","Hint"]:
		var reference: bool = key == "ToolReference"
		var rect: Rect2 = _screen._footer_button_rect(_screen.target(key))
		rect.position.y += down
		var active: bool = reference and _screen.overlays > 0.0
		var brightness: float = 1.0 if reference else lerpf(1.0, 0.55, _screen.overlays)
		var pressed: float = _screen.pressed_depth.get(key, 0.0)
		rect.position.y += pressed
		var shade := .85 * (1.0 - pressed * .10) * brightness
		var leather := Color(shade,shade,shade,opacity)
		if active:
			# The leather texture supplies the red base. Lift its mid-tones toward aged amber.
			leather = Color(1.16 * shade, 1.50 * shade, 1.66 * shade, opacity)
		_a.plate(canvas,"leather-tool",rect,.30,leather,Art.SIGNAL,[30,30,30,30])
		if pressed > 0:
			_a.plate(canvas,"leather-tool-pressed",rect,.30,Color(shade,shade,shade,opacity * pressed),Art.SIGNAL,[30,30,30,30])
		var font_size: int = _screen._hint_font_size() if not reference else (14 if l.compact else 16)
		if reference:
			if entry_cue:
				_entry_reference_cue(canvas, rect)
			_reference_label(canvas, "返回拼图" if active else "原图", rect, font_size,
				Color(Art.IVORY, opacity))
		else:
			var ink := Color(Art.IVORY.r * brightness, Art.IVORY.g * brightness, Art.IVORY.b * brightness, opacity)
			_a.ink(canvas, "提示", _screen._hint_label_rect(), font_size, ink)


func _reference_label(canvas: CanvasItem, label: String, box: Rect2, size: float, color: Color) -> void:
	# A small brass picture frame, authored in-place without adding a texture.
	var width := _a.ink_width(canvas, label, size)
	var left := box.get_center().x - (14.0 + 6.0 + width) * .5
	var frame := Rect2(left, box.get_center().y - 6, 14, 12)
	canvas.draw_rect(frame, color, false, 1.2)
	canvas.draw_circle(frame.position + Vector2(10, 3), 1.0, color, true, -1, true)
	canvas.draw_polyline(PackedVector2Array([
		frame.position + Vector2(2, 9), frame.position + Vector2(5, 5),
		frame.position + Vector2(8, 8), frame.position + Vector2(11, 6),
	]), color, 1.0, true)
	_a.ink(canvas, label, Rect2(left + 20, box.position.y, width + 1, box.size.y), size, color, true)


func _reference(canvas: CanvasItem, box: Rect2, alpha: float) -> void:
	canvas.draw_texture_rect(_a.picture, box, false, Color(1,1,1,alpha))
	var compact: bool = _screen.layout.compact
	var copy := "原图参照 · 轻点画面返回"
	var font_size := 10 if compact else 12
	var extent := Vector2(minf(box.size.x-8, _a.ink_width(canvas,copy,font_size)+18),17 if compact else 20)
	var slip := Rect2(Vector2(box.get_center().x-extent.x*.5,box.end.y-extent.y-3),extent)
	_a.plate(canvas,"paper_small_button",slip,.28,Color(.27,.20,.16,.82*alpha))
	_a.ink(canvas,copy,slip,font_size,Color(Art.IVORY,alpha))


func _result(canvas: CanvasItem) -> void:
	if _screen.motion.settled:
		_settled_result(canvas)
		return
	var l: Dictionary = _screen.layout
	var a = _screen.attempt
	var motion = _screen.motion
	var skip: float = motion.skip_alpha()
	if skip > 0.0:
		_paper_button(canvas, l.skip, "跳过", "Skip", skip * 0.86)
	var alpha: float = motion.card_alpha()
	if alpha<=0:
		return
	var base: Rect2 = l.receipt
	var scale: float = motion.card_scale()
	var card := Rect2(base.get_center() - base.size * scale * 0.5, base.size * scale)
	card.position.y += motion.card_impact()
	_a.shadow(canvas,card,9,.72*alpha,2)
	_a.plate(canvas,"complete_card",card,.5,Color(1,1,1,alpha))
	_a.ink(canvas,"航图已点亮",Rect2(card.position+Vector2(40,12),Vector2(card.size.x-80,29)),
		22 if l.compact else 25,Color(Art.INK,alpha))
	canvas.draw_line(Vector2(card.get_center().x-21,card.position.y+46),
		Vector2(card.get_center().x+21,card.position.y+46),Color(.58,.38,.19,.57*alpha),.65,true)
	var copy := "%s · 已拼合 %d/%d" % [str(a.puzzle.title),a.placed.size(),a.puzzle.pieces.size()]
	if not a.save_ok:
		copy = "保存未成功，请再点按钮重试"
	_a.ink(canvas,copy,Rect2(card.position+Vector2(42,50),Vector2(card.size.x-84,22)),12 if l.compact else 14,
		Color(Art.MUTED,alpha))
	var button_alpha: float = motion.return_alpha()
	var pressed: bool = _screen.target("Return").is_pressed()
	var box: Rect2 = l["return"]
	var seal_size := 48.0 if l.compact else 58.0
	if button_alpha <= 0.0:
		motion.paint_seal(canvas, card, box, _stage(), seal_size)
		return
	box.position.y+=1 if pressed else 0
	_a.shadow(canvas,box,10,.74*button_alpha,2)
	_a.plate(canvas,"return_teal_pressed" if pressed else "return_teal_idle",box,.5,Color(1,1,1,button_alpha))
	motion.paint_seal(canvas, card, box, _stage(), seal_size)
	_a.ink(canvas,_screen.return_label(),box,16 if l.compact else 17,Color(Art.IVORY,button_alpha))


static func _move(box: Rect2, offset: Vector2) -> Rect2:
	return Rect2(box.position+offset,box.size)


func _settled_result(canvas: CanvasItem) -> void:
	var l: Dictionary = _screen.result_layout()
	var compact: bool = _screen.layout.compact
	var k: float = l.scale
	var card: Rect2 = l.receipt
	_a.shadow(canvas, card, 2, .52, 2)
	NinePatch.scaled(canvas, _a.texture("complete_card"), card, Vector4(115, 45, 115, 45), 12.0 / 45.0 * k)
	var paint_width := card.size.x - (40 if compact else 54) * k
	var center := card.position.x + paint_width * .5 + 5 * k
	_a.ink(canvas, "航图已点亮", Rect2(center - paint_width * .5, card.position.y + card.size.y * .37 - 13 * k, paint_width, 26 * k),
		(17 if compact else 23) * k, Color("#39281b"), false, true)
	_a.ink(canvas, _screen.result_subtitle(), Rect2(center - paint_width * .5, card.position.y + card.size.y * .73 - 9 * k, paint_width, 18 * k),
		(11 if compact else 13) * k, Color("#60472f"))
	var seal_size := (35.0 if compact else 52.0) * k
	_a.plate(canvas, "observatory_wax_seal", Rect2(card.end.x - seal_size - 7 * k, card.get_center().y - seal_size * .5, seal_size, seal_size))
	var ready: bool = _screen.result_export_ready()
	var tag_alpha: float = _screen.result_reveal() * (1.0 if ready else .55)
	for spec in [["wallpaper", "保存壁纸", "frame", "Wallpaper"], ["postcard", "分享", "post", "Postcard"]]:
		var face: Rect2 = l[spec[0]]
		face.position.y += _screen.result_offset()
		Mount.paper_tag(canvas, _a, face, spec[1], spec[2], _result_depth(spec[3]), false, false,
			(12 if compact else 14) * k, tag_alpha, _screen._reduced)
	var box: Rect2 = l.next
	box.position.y += _screen.result_offset(true)
	var alpha: float = _screen.result_reveal(true)
	var depth := _result_depth("Return")
	Mount.leather_button(canvas, _a, box, depth, alpha, _screen._reduced)
	box.position.y += 0.0 if _screen._reduced else 1.7 * depth
	var next: Dictionary = _screen.next_picture()
	if next.is_empty() or not _screen._continue_result:
		_a.ink(canvas, _screen.return_label(), box, (16 if compact else 20) * k, Color("#ffead0", alpha), false, true)
	else:
		var side := (31.0 if compact else 41.0) * k
		var thumb := Rect2(box.position + Vector2((11 if compact else 14) * k, (box.size.y - side) * .5), Vector2.ONE * side)
		_next_picture_badge(canvas, thumb, _screen.next_picture_preview(), alpha)
		var text_center := box.get_center().x + 7 * k
		var room := box.size.x - side - 57 * k
		_a.ink(canvas, _screen.return_label(), Rect2(text_center - room * .5, box.position.y + box.size.y * .36 - 12 * k, room, 24 * k),
			(16 if compact else 20) * k, Color("#ffead0", alpha), false, true)
		_a.ink(canvas, "下一幅 · " + str(next.title), Rect2(text_center - room * .5, box.position.y + box.size.y * .74 - 8 * k, room, 16 * k),
			(10.5 if compact else 13) * k, Color("#edd1a7", alpha))
		var arrow := Vector2(box.end.x - (17 if compact else 20) * k + _screen.result_arrow_offset(), box.get_center().y)
		canvas.draw_polyline(PackedVector2Array([arrow + Vector2(-2.4, -4) * k, arrow + Vector2(1.5, 0) * k,
			arrow + Vector2(-2.4, 4) * k]), Color("#d5ae73", alpha), 1.55 * k, true)
	var sheen: float = _screen.result_sheen()
	if sheen > 0.0 and sheen < 1.0:
		var clip := box.grow(-7 * k)
		var sweep := Rect2(lerpf(clip.position.x - 51 * k, clip.end.x, smoothstep(0.0, 1.0, sheen)), clip.position.y, 51 * k, clip.size.y)
		var visible := sweep.intersection(clip)
		if visible.has_area():
			var texture := _a.texture("chart_sheen_sweep")
			var source := Rect2((visible.position - sweep.position) / sweep.size * texture.get_size(), visible.size / sweep.size * texture.get_size())
			canvas.draw_texture_rect_region(texture, visible, source, Color(1, 1, 1, smoothstep(0.0, .2, sheen) * (1.0 - smoothstep(.65, 1.0, sheen)) * .11))
	if _screen.target("RouteReturn").visible:
		Mount.exit_button(canvas, _a, l.exit, _screen.exit_label(), _result_depth("RouteReturn"), 1.0, _screen._reduced)


func _result_depth(key: String) -> float:
	return float(_screen.pressed_depth.get(key, 0.0))


func _next_picture_badge(canvas: CanvasItem, box: Rect2, picture: Texture2D, alpha := 1.0) -> void:
	var center := box.get_center()
	var radius := box.size.x * .5
	canvas.draw_circle(center + Vector2(0, 1), radius + 2, Color("#45301f", alpha), true, -1, true)
	canvas.draw_circle(center, radius + 1, Color("#c29a61", alpha), true, -1, true)
	var points := PackedVector2Array()
	var uvs := PackedVector2Array()
	if picture != null:
		var source := Vector2(picture.get_size())
		var crop := Vector2.ONE * minf(source.x, source.y) / source
		for i in 64:
			var normal := Vector2.from_angle(TAU * i / 64.0)
			points.append(center + normal * radius)
			uvs.append(Vector2.ONE * .5 + normal * .5 * crop)
		canvas.draw_polygon(points, PackedColorArray([Color(1, 1, 1, alpha)]), uvs, picture)
	canvas.draw_arc(center, radius + .5, 0, TAU, 64, Color("#f0c997", alpha), .7, true)
