extends RefCounted
## Stateless drawing of the production pieces. All positions remain in the
## caller's local canvas so a cabin can rotate the complete fabric and face.

static var HULL: Texture2D
static var WIDE: Texture2D
static var POCKET: Texture2D
static var CLOTH: Texture2D
const FONT := preload("res://assets/star-journal.ttf")
const CanvasText := preload("res://shared/canvas_text.gd")
const GesturePaint := preload("res://shared/gesture_paint.gd")
const PIGMENTS := {"A": "#a1d28d", "B": "#f4cc66", "C": "#c8a2d7", "D": "#ed9984",
	"E": "#92bbdf", "F": "#d99bbb", "G": "#a4be78"}
const STITCH_INSET := 0.087
const HULL_SOURCE := Vector2(1337.0, 1176.0)
const DOOR_PLATE := Rect2(432, 189, 124, 51)
const PARTNER_DENSITY := 80.0
const PARTNER_PAD := 13.0
const RETURN_CACHE_BYTES := 4 * 1024 * 1024
static var _geometry: Dictionary = {}
static var _cloth_image: Image
static var _fabrics: Dictionary[String, Array] = {}
static var _partner_manifest: Dictionary = {}
static var _partner_queue: Array[String] = []
static var _partner_faces: Array[Texture2D] = []
static var _partner_cursor := 0


static func load_wechat_textures() -> void:
	if HULL == null:
		HULL = load("res://assets/packing-play/hangar-hull.png") as Texture2D
	if WIDE == null:
		WIDE = load("res://assets/packing-play/wide-shell.png") as Texture2D
	if POCKET == null:
		POCKET = load("res://assets/packing-play/pocket.png") as Texture2D
	if CLOTH == null and not WechatPlatform.is_wechat():
		CLOTH = load("res://assets/packing-play/cloth.png") as Texture2D


static func release_wechat_textures() -> void:
	HULL = null
	WIDE = null
	POCKET = null
	CLOTH = null
	_geometry.clear()
	_cloth_image = null


static func _fabric_path(cells: Array[Vector2i], pigment: Color) -> String:
	var ordered := cells.duplicate()
	ordered.sort()
	var parts := PackedStringArray()
	for point in ordered:
		parts.append("%d-%d" % [point.x, point.y])
	return "_".join(parts) + "_" + pigment.to_html(false) + ".png"


static func _pigment(piece: Dictionary, first_level: bool) -> Color:
	var pigments: Array = piece.get("color", ["#a1d28d"])
	if first_level:
		return Color(pigments[0]).lerp(Color("#cabba0"), 0.12)
	return Color(PIGMENTS.get(str(piece.get("id", "")), pigments[0]))


static func begin_wechat_fabric_warm(attempt: RefCounted, keep_current := false, extra_byte_limit := -1) -> int:
	_partner_queue.clear()
	_partner_cursor = 0
	if not ResourceLoader.exists("res://assets/packing-play/partners/manifest.tres"):
		return 0
	if _partner_manifest.is_empty():
		_partner_manifest = (load("res://assets/packing-play/partners/manifest.tres") as JSON).data
	var required := {}
	for index in attempt.level.pieces.size():
		var pigment := _pigment(attempt.level.pieces[index], int(attempt.level.id) == 1)
		for turn in 4:
			var name := _fabric_path(attempt.shape(index, turn), pigment)
			assert(_partner_manifest.has(name), "Packing pose missing from export atlas: " + name)
			required[name] = true
	for name: String in _fabrics.keys():
		if not keep_current and not required.has(name):
			_fabrics.erase(name)
	var reused := 0
	var queued_bytes := 0
	for name: String in required:
		if _fabrics.has(name):
			reused += 1
		else:
			var bytes := _atlas_bytes(name)
			if extra_byte_limit >= 0 and queued_bytes + bytes > extra_byte_limit:
				continue
			_partner_queue.append(name)
			queued_bytes += bytes
	if _partner_faces.is_empty():
		_partner_queue.append("face-0.png")
		_partner_queue.append("face-1.png")
	return reused + _partner_faces.size()


static func begin_wechat_takeoff_warm(next_id: int) -> int:
	# The export already enumerates every pose. Do not construct a speculative
	# attempt, consume an attempt ID or read a save before the handoff.
	_partner_queue.clear()
	_partner_cursor = 0
	for name: String in _partner_manifest:
		if not _fabrics.has(name) and float(next_id) in _partner_manifest[name].levels:
			_partner_queue.append(name)
	# A slow decode lengthens every subsequent ignition interval. Start small.
	_partner_queue.sort_custom(func(a: String, b: String) -> bool:
		return _atlas_bytes(a) < _atlas_bytes(b))
	return _partner_queue.size()


static func _atlas_bytes(name: String) -> int:
	var tile: Array = _partner_manifest[name].tile
	return int(tile[0]) * int(tile[1]) * 16 # Four RGBA8 states, no mipmaps.


static func commit_wechat_fabric(id: int, next_id: int) -> int:
	# At commit both boards are resident. Reuse only already decoded poses
	# needed again immediately after this board. Never load a future texture here.
	_partner_queue.clear()
	_partner_cursor = 0
	var kept := 0
	for name: String in _fabrics.keys():
		var levels: Array = _partner_manifest[name].levels
		if float(id) in levels:
			continue
		var bytes := _atlas_bytes(name)
		if next_id > 0 and float(next_id) in levels and kept + bytes <= RETURN_CACHE_BYTES:
			kept += bytes
		else:
			_fabrics.erase(name)
	return kept


static func step_wechat_fabric_warm(max_textures: int = 1) -> bool:
	for unused in maxi(1, max_textures):
		if _partner_cursor >= _partner_queue.size():
			return true
		var name := _partner_queue[_partner_cursor]
		var texture := load("res://assets/packing-play/partners/" + name) as Texture2D
		assert(texture != null, "Packing partner texture failed to load: " + name)
		if name.begins_with("face-"):
			_partner_faces.append(texture)
		else:
			var entry: Dictionary = _partner_manifest[name]
			var tile := Vector2(entry.tile[0], entry.tile[1])
			var states: Array = []
			for state in 4:
				var frame := AtlasTexture.new()
				frame.atlas = texture
				frame.region = Rect2(Vector2(state % 2, state / 2) * tile, tile)
				frame.filter_clip = true
				states.append(frame)
			_fabrics[name] = states
		_partner_cursor += 1
	return _partner_cursor >= _partner_queue.size()


static func park_wechat_fabric() -> int:
	var used := 0
	for face in _partner_faces:
		used += face.get_width() * face.get_height() * 4
	var entries: Array[Dictionary] = []
	for name: String in _fabrics:
		var atlas: Texture2D = _fabrics[name][0].atlas
		entries.append({"name": name, "bytes": atlas.get_width() * atlas.get_height() * 4})
	entries.sort_custom(func(a: Dictionary, b: Dictionary) -> bool:
		return a.name < b.name if a.bytes == b.bytes else a.bytes < b.bytes)
	for entry in entries:
		if used + entry.bytes <= RETURN_CACHE_BYTES:
			used += entry.bytes
		else:
			_fabrics.erase(entry.name)
	return used


static func release_wechat_fabric_cache() -> void:
	_fabrics.clear()
	_partner_manifest = {}
	_partner_queue.clear()
	_partner_faces.clear()
	_partner_cursor = 0


static func layout(safe: Rect2, unit: float, level: Dictionary, goal: Rect2, tools: Rect2,
		compact: bool) -> Dictionary:
	# Boot's unit is based on 390. The approved 320 sheet is a distinct layout,
	# not the 390 layout multiplied by that unit a second time.
	var scale := safe.size.x / (320.0 if compact else 390.0)
	var ref_goal := 60.0 if compact else 74.0
	var top := goal.position.y - ref_goal * scale
	var widths := float(level.width)
	var heights := float(level.height)
	var dual: bool = level.has("cabin") or not level.get("cabins", []).is_empty()
	var settings: Array = []
	var grid_y: float
	var cell: float
	var hull_w: float
	var upper: float
	var lower: float
	if not settings.is_empty():
		grid_y = top + float(settings[0]) * scale
		cell = float(settings[1]) * scale
		hull_w = float(settings[2]) * scale
		upper = float(settings[3]) * scale
		lower = float(settings[4]) * scale
	else:
		hull_w = (308.0 if compact else 376.0) * scale
		upper = (37.0 if compact else 55.0) * scale if dual else (68.0 if compact else 110.0) * scale
		lower = (20.0 if compact else 45.0) * scale
		grid_y = top + (166.0 if compact else 224.0) * scale if dual else goal.end.y + upper + 6 * scale
		cell = minf((hull_w * (0.82 if dual else 0.636) - 4 * scale) / widths,
			(60.0 if not compact else 48.0) * scale)
	var movable: int = level.pieces.filter(func(piece): return not piece.get("locked", false)).size()
	var pocket_h := ((112.0 if movable > 3 else 100.0) if compact else 172.0) * scale
	var pocket := Rect2(goal.position.x, tools.position.y - pocket_h - (8.0 if compact else 13.0) * scale,
		goal.size.x, pocket_h)
	var controls_y := top + (119.0 if compact else 169.0) * scale
	if settings.is_empty():
		var note_room := 55.0 * scale
		cell = minf(cell, maxf(scale, (pocket.position.y - note_room - lower - grid_y) / heights))
	# Safe-area insets can remove part of the free floor or ramp approach
	# without changing which of the two approved compositions is active.
	var overflow := maxf(0.0, grid_y + heights * cell + lower + 6.0 * scale - pocket.position.y)
	if overflow > 0.0:
		var min_y := goal.end.y + upper
		if dual:
			min_y = maxf(min_y, controls_y + 44.0 * unit + 3.0 * scale)
		var shift := minf(overflow, maxf(0.0, grid_y - min_y))
		grid_y -= shift
		var ramp_reduction := minf(overflow - shift, maxf(0.0, lower - 20.0 * scale))
		lower -= ramp_reduction
		var excess := overflow - shift - ramp_reduction
		cell = maxf(scale, cell - excess / heights)
	var grid := Rect2(safe.get_center().x - widths * cell / 2, grid_y, widths * cell, heights * cell)
	var shell := Rect2(safe.get_center().x - hull_w / 2, grid_y - upper,
		hull_w, upper + grid.size.y + lower)
	var opening := Rect2(grid.position - Vector2(0, 2 * scale), grid.size + Vector2(0, 4 * scale))
	var note_width := minf(goal.size.x, 338.0 * unit)
	var note_y := shell.end.y + 7 * scale
	var note_height := minf(44 * scale, maxf(0, pocket.position.y - note_y - 5 * scale))
	return {"shell": shell, "opening": opening, "grid": grid, "pocket": pocket,
		"note": Rect2(safe.get_center().x - note_width / 2, note_y, note_width, note_height),
		"controls_y": controls_y}


# The shell art contains a dark well wider than some boards. Fit stowed door leaves
# inside its rounded brass rim, cropping each leaf at the actual grid on resize.
static func side_panels(shell: Rect2, opening: Rect2, grid: Rect2, wide: bool) -> Array[Dictionary]:
	var panels: Array[Dictionary] = []
	var source_width := 896.0 if wide else HULL_SOURCE.x
	var scale := shell.size.x / source_width
	var left := shell.position.x + (101.0 if wide else 244.0) * scale
	var right := shell.position.x + (792.0 if wide else 1088.0) * scale
	var top := opening.position.y + (opening.size.y * 0.009 if wide else 8.0 * scale)
	var bottom := opening.end.y - (opening.size.y * 0.009 if wide else 8.0 * scale)
	if bottom <= top or (grid.position.x <= left and grid.end.x >= right):
		return panels
	var radius := Vector2((22.0 if wide else 28.0) * scale,
		minf((bottom - top) * 0.5, opening.size.y * 0.085 if wide else 28.0 * scale))
	var rim := PackedVector2Array()
	var centers := [Vector2(left, top) + radius, Vector2(right - radius.x, top + radius.y),
		Vector2(right, bottom) - radius, Vector2(left + radius.x, bottom - radius.y)]
	for corner in 4:
		for part in 5:
			rim.append(centers[corner] + Vector2.from_angle(PI + (corner + part / 4.0) * PI * 0.5) * radius)
	for side in 2:
		var outer := left if side == 0 else right
		var edge := clampf(grid.position.x if side == 0 else grid.end.x, left, right)
		if absf(edge - outer) <= scale:
			continue
		var strip := PackedVector2Array([Vector2(outer, top), Vector2(edge, top), Vector2(edge, bottom), Vector2(outer, bottom)])
		var clipped := Geometry2D.intersect_polygons(rim, strip)
		if clipped.is_empty():
			continue
		var uv := PackedVector2Array()
		var colors := PackedColorArray()
		for p: Vector2 in clipped[0]:
			var across := inverse_lerp(outer, edge, p.x)
			var down := inverse_lerp(top, bottom, p.y)
			uv.append((DOOR_PLATE.position + Vector2(down, across) * DOOR_PLATE.size) / HULL_SOURCE)
			colors.append(Color("#947253").lerp(Color("#c6a481"), across))
		panels.append({"points": clipped[0], "colors": colors, "uv": uv})
	return panels


static func draw_hull(canvas: CanvasItem, shell: Rect2, opening: Rect2, dual: bool) -> void:
	load_wechat_textures()
	var texture: Texture2D = WIDE if dual else HULL
	if dual:
		# The wide source has one continuous opening; no fixed middle wall.
		var cuts := [0.0, 119.0, 366.0, float(texture.get_height())]
		var targets := [shell.position.y, opening.position.y, opening.end.y, shell.end.y]
		for i in 3:
			_band(canvas, texture, shell, cuts[i], cuts[i + 1], targets[i], targets[i + 1] - targets[i])
		return
	var scale := shell.size.x / HULL_SOURCE.x
	var tex_y := float(texture.get_height()) / HULL_SOURCE.y
	# Only blank metal extends. Finial, round star, windows, lamps and latches
	# retain the source aspect ratio, including the short P04/P12 bodies.
	var bands := [[0.0, 112.0, 112 * scale],
		[112.0, 195.0, opening.position.y - shell.position.y - 294 * scale],
		[195.0, 377.0, 182 * scale], [377.0, 420.0, 43 * scale]]
	var plain := [[420.0, 501.0], [698.0, 744.0], [906.0, 974.0]]
	var body_change := opening.size.y - 597 * scale
	for i in plain.size():
		var a: float = plain[i][0]
		var b: float = plain[i][1]
		bands.append([a, b, (b - a) * (scale + body_change / 195.0)])
		if i < plain.size() - 1:
			var next: float = plain[i + 1][0]
			bands.append([b, next, (next - b) * scale])
	bands.append([974.0, 1008.0, 34 * scale])
	bands.append([1008.0, HULL_SOURCE.y, shell.end.y - opening.end.y - 34 * scale])
	var y := shell.position.y
	for band in bands:
		var height: float = band[2]
		# Layout reserves the original decoration height before allocating cells.
		if height <= 0:
			continue
		_band(canvas, texture, shell, band[0] * tex_y, band[1] * tex_y, y, height)
		y += height


static func _band(canvas: CanvasItem, texture: Texture2D, shell: Rect2,
		from: float, to: float, y: float, height: float) -> void:
	canvas.draw_texture_rect_region(texture, Rect2(shell.position.x, y, shell.size.x, height),
		Rect2(0, from, texture.get_width(), to - from))


# The straight paper edges in pocket-panel.png are x=21..619, y=36..279.
# The centre band stretches; the two rim bands retain the source proportions.
static func pocket_paper_bounds(box: Rect2) -> Rect2:
	var scale := box.size.x / 640.0
	return Rect2(box.position + Vector2(21, 36) * scale,
		box.size - Vector2(42, 68) * scale)


static func pocket_plaque_bounds(box: Rect2) -> Rect2:
	var scale := box.size.x / 640.0
	return Rect2(box.position + Vector2(179, 7) * scale, Vector2(282, 49) * scale)


static func draw_pocket(canvas: CanvasItem, box: Rect2, tint := Color.WHITE) -> float:
	load_wechat_textures()
	var scale := box.size.x / float(POCKET.get_width())
	var cuts := [0.0, 58.0, float(POCKET.get_height()) - 30.0, float(POCKET.get_height())]
	var targets := [box.position.y, box.position.y + 58 * scale, box.end.y - 30 * scale, box.end.y]
	for i in 3:
		canvas.draw_texture_rect_region(POCKET, Rect2(box.position.x, targets[i], box.size.x, targets[i + 1] - targets[i]),
			Rect2(0, cuts[i], POCKET.get_width(), cuts[i + 1] - cuts[i]), tint)
	return box.position.y + POCKET.get_height() * 0.095 * scale


static func draw_partner(canvas: CanvasItem, origin: Vector2, cells: Array[Vector2i], cell: float,
		piece: Dictionary, selected: bool, alpha: float = 1.0, first_level: bool = false,
		placement := Transform2D.IDENTITY, happy := false) -> void:
	if cells.is_empty() or cell <= 0:
		return
	if not _fabrics.is_empty():
		var name := _fabric_path(cells, _pigment(piece, first_level))
		assert(_fabrics.has(name) and _partner_faces.size() == 2, "Packing partner was not prewarmed")
		var metadata: Dictionary = _partner_manifest[name]
		var tile := Vector2(metadata.tile[0], metadata.tile[1]) / PARTNER_DENSITY * cell
		var state := int(selected) + (2 if alpha < 0.99 else 0)
		canvas.draw_texture_rect(_fabrics[name][state], Rect2(origin - Vector2.ONE * PARTNER_PAD / PARTNER_DENSITY * cell, tile),
			false, Color(1, 1, 1, alpha))
		var face := Vector2(metadata.face[0], metadata.face[1])
		var face_size := minf(minf(cell, 43.0), float(metadata.face_width) * cell)
		canvas.draw_texture_rect(_partner_faces[int(happy)], Rect2(origin + face * cell - Vector2.ONE * face_size * 0.5,
			Vector2.ONE * face_size), false, Color(1, 1, 1, alpha))
		_draw_marker(canvas, origin, cells, cell, face, piece, alpha, placement)
		return
	load_wechat_textures()
	var id := str(piece.get("id", ""))
	var geometry := _shape_geometry(cells)
	var pigments: Array = piece.get("color", ["#a1d28d"])
	var pigment := Color(PIGMENTS.get(id, pigments[0]))
	if first_level:
		pigment = Color(pigments[0]).lerp(Color("#cabba0"), 0.12)
	var face_size := minf(minf(cell, 43.0), float(geometry.face_width) * cell)
	_draw_fabric(canvas, origin, cell, geometry, pigment, alpha)
	_draw_face(canvas, origin + Vector2(geometry.face) * cell, face_size, alpha, happy)
	_draw_marker(canvas, origin, cells, cell, geometry.face, piece, alpha, placement)
	if selected:
		var width := maxf(1.0, cell * 0.035)
		var dash := maxf(2.0, cell * 0.10)
		var gap := maxf(1.5, cell * 0.065)
		if first_level:
			width = minf(width, 1.8)
			dash = minf(dash, 5.0)
			gap = minf(gap, 3.25)
		for outline in geometry.outlines:
			GesturePaint.draw_dashes(canvas, _positioned(outline, origin, cell), Color("#ffe1a0", alpha), width, dash, gap)


static func draw_hint_contour(canvas: CanvasItem, origin: Vector2, cells: Array[Vector2i], cell: float, unit: float) -> void:
	# Offset the sewn edge normally at each corner so adjacent pieces stay distinct.
	var inset := -1.25 * unit / cell
	for corners: PackedVector2Array in _shape_geometry(cells).corners:
		var path := _positioned(_rounded(corners, inset), origin, cell)
		path.append(path[0])
		canvas.draw_polyline(path, Color("#275e58"), 4.2 * unit, true)
		GesturePaint.draw_dashes(canvas, path, Color("#ffedb3"), 1.8 * unit, 4.8 * unit, 3.0 * unit)



static func _draw_fabric(canvas: CanvasItem, origin: Vector2, cell: float, geometry: Dictionary,
		pigment: Color, alpha: float) -> void:
	for corners in geometry.corners:
		if alpha >= 0.99:
			for i in range(3, 0, -1):
				var shadow := _positioned(_rounded(corners, -i * 0.016), origin + Vector2(0.024, 0.065) * cell, cell)
				canvas.draw_colored_polygon(shadow, Color("#4b2c14", 0.11))
	# One composited body keeps the same translucency across the whole preview.
	var body := _fabric_texture(geometry, pigment)
	canvas.draw_texture_rect(body, Rect2(origin, Vector2(geometry.extent) * cell), false, Color(1, 1, 1, alpha))
	for corners in geometry.corners:
		var seam := _positioned(_rounded(corners, STITCH_INSET), origin, cell)
		var offset := Vector2(0, maxf(0.4, cell * 0.014))
		var dash := maxf(1.0, cell * 0.081)
		var gap := maxf(0.8, cell * 0.061)
		GesturePaint.draw_dashes(canvas, _positioned(seam, offset, 1.0), Color("#413325", 0.42 * alpha),
			maxf(0.9, cell * 0.040), dash, gap)
		GesturePaint.draw_dashes(canvas, seam, Color("#fff2cf", 0.64 * alpha), maxf(0.55, cell * 0.021), dash, gap)
	canvas.draw_multiline(_positioned(geometry.fibers_dark, origin, cell), Color("#483c23", 0.10 * alpha), 0.35, true)
	canvas.draw_multiline(_positioned(geometry.fibers_light, origin, cell), Color("#fffadb", 0.19 * alpha), 0.45, true)


static func _fabric_texture(geometry: Dictionary, pigment: Color) -> ImageTexture:
	var key := "fabric_" + pigment.to_html()
	if geometry.has(key):
		return geometry[key]
	if _cloth_image == null:
		_cloth_image = CLOTH.get_image()
	# A fixed local raster avoids reallocating while a piece moves or scales.
	# Scan conversion and two distance sweeps are linear in its small bitmap.
	const DENSITY := 80.0
	var width := ceili(float(geometry.extent.x) * DENSITY)
	var height := ceili(float(geometry.extent.y) * DENSITY)
	var depth := PackedFloat32Array()
	depth.resize(width * height)
	for outline in geometry.outlines:
		for y in height:
			var scan := (y + 0.5) / DENSITY
			var crossings: Array[float] = []
			for i in outline.size():
				var a: Vector2 = outline[i]
				var b: Vector2 = outline[(i + 1) % outline.size()]
				if (a.y <= scan and b.y > scan) or (b.y <= scan and a.y > scan):
					crossings.append((a.x + (scan - a.y) * (b.x - a.x) / (b.y - a.y)) * DENSITY)
			crossings.sort()
			for i in range(0, crossings.size() - 1, 2):
				for x in range(maxi(0, ceili(crossings[i] - 0.5)), mini(width, ceili(crossings[i + 1] - 0.5))):
					depth[y * width + x] = 10000.0
	for y in height:
		for x in width:
			var at := y * width + x
			if depth[at] <= 0:
				continue
			depth[at] = minf(depth[at], minf(depth[at - 1] + 1 if x > 0 else 0.5,
				depth[at - width] + 1 if y > 0 else 0.5))
			if x > 0 and y > 0:
				depth[at] = minf(depth[at], depth[at - width - 1] + 1.4142)
			if x < width - 1 and y > 0:
				depth[at] = minf(depth[at], depth[at - width + 1] + 1.4142)
	for y in range(height - 1, -1, -1):
		for x in range(width - 1, -1, -1):
			var at := y * width + x
			if depth[at] <= 0:
				continue
			depth[at] = minf(depth[at], minf(depth[at + 1] + 1 if x < width - 1 else 0.5,
				depth[at + width] + 1 if y < height - 1 else 0.5))
			if x < width - 1 and y < height - 1:
				depth[at] = minf(depth[at], depth[at + width + 1] + 1.4142)
			if x > 0 and y < height - 1:
				depth[at] = minf(depth[at], depth[at + width - 1] + 1.4142)
	var pixels := PackedByteArray()
	pixels.resize(width * height * 4)
	var warm_thread := Color("#fff0cf")
	var shadow_thread := Color("#594332")
	var weave_width := _cloth_image.get_width()
	var weave_height := _cloth_image.get_height()
	for y in height:
		var vertical := (y + 0.5) / height
		var top_light := 0.21 * (1.0 - smoothstep(0.0, 0.77, vertical))
		var low_shadow := 0.11 * smoothstep(0.38, 1.0, vertical)
		for x in width:
			var at := y * width + x
			var distance := depth[at]
			if distance <= 0:
				continue
			var dx := (depth[at + 1] if x < width - 1 else 0.0) - (depth[at - 1] if x > 0 else 0.0)
			var dy := (depth[at + width] if y < height - 1 else 0.0) - (depth[at - width] if y > 0 else 0.0)
			var rim := exp(-distance / (DENSITY * 0.13))
			var facing_light := clampf(0.45 * dy + 0.17 * dx, -1.0, 1.0)
			var light := top_light + rim * maxf(0.0, facing_light) * 0.14
			var shade := low_shadow + rim * (0.16 - facing_light * 0.13)
			var fiber := _cloth_image.get_pixel(x % weave_width, y % weave_height).r - 0.5
			var tint := pigment.lerp(warm_thread, light).lerp(shadow_thread, shade)
			tint = tint.lightened(maxf(0.0, fiber) * 0.15).darkened(maxf(0.0, -fiber) * 0.18)
			pixels[at * 4] = roundi(tint.r * 255)
			pixels[at * 4 + 1] = roundi(tint.g * 255)
			pixels[at * 4 + 2] = roundi(tint.b * 255)
			pixels[at * 4 + 3] = roundi(smoothstep(0.0, 2.0, distance) * 255)
	var image := Image.create_from_data(width, height, false, Image.FORMAT_RGBA8, pixels)
	image.generate_mipmaps()
	var texture := ImageTexture.create_from_image(image)
	geometry[key] = texture
	return texture


static func _draw_face(canvas: CanvasItem, at: Vector2, size: float, alpha: float, happy: bool) -> void:
	var ink := Color("#352921", alpha)
	for side in [-1, 1]:
		var eye := at + Vector2(side * 0.18, -0.045) * size
		if happy:
			canvas.draw_arc(eye, size * 0.068, PI + 0.1, TAU - 0.1, 10,
				ink, maxf(1.0, size * 0.044), true)
		else:
			_ellipse(canvas, eye - Vector2(0, 0.026 * size), Vector2(0.055, 0.079) * size, ink)
		_ellipse(canvas, at + Vector2(side * 0.29, 0.095) * size,
			Vector2(0.080, 0.047) * size, Color("#e9927f", alpha))
	var mouth := at + Vector2(0, 0.055) * size
	if happy:
		var smile := PackedVector2Array([mouth + Vector2(-0.11, -0.006) * size])
		for step in 11:
			var angle := PI - PI * step / 10.0
			smile.append(mouth + Vector2(cos(angle) * 0.11, sin(angle) * 0.11 + 0.024) * size)
		smile.append(mouth + Vector2(0.11, -0.006) * size)
		canvas.draw_colored_polygon(smile, ink)
		_ellipse(canvas, mouth + Vector2(0, 0.091) * size, Vector2(0.044, 0.020) * size, Color("#d88f80", alpha))
	else:
		canvas.draw_arc(mouth, size * 0.102, 0.13, PI - 0.13, 14, ink, maxf(1, size * 0.047), true)


static func _ellipse(canvas: CanvasItem, at: Vector2, radii: Vector2, color: Color) -> void:
	var points := PackedVector2Array()
	for i in 24:
		points.append(at + Vector2(cos(i * TAU / 24), sin(i * TAU / 24)) * radii)
	canvas.draw_colored_polygon(points, color)


static func _draw_marker(canvas: CanvasItem, origin: Vector2, cells: Array[Vector2i], cell: float,
		face: Vector2, piece: Dictionary, alpha: float, placement: Transform2D) -> void:
	var tag := str(piece.get("tag", ""))
	if tag.is_empty():
		tag = "固" if piece.get("locked", false) else ("重" if piece.get("heavy", false) else "")
	if tag.is_empty():
		return
	var farthest := Vector2(cells[0]) + Vector2(0.35, 0.64)
	for point in cells:
		for x in [0.35, 0.65]:
			var candidate := Vector2(point) + Vector2(x, 0.64)
			if candidate.distance_squared_to(face) > farthest.distance_squared_to(face):
				farthest = candidate
	var at := origin + farthest * cell
	var size := Vector2(minf(21.0, cell * 0.46), minf(16.0, cell * 0.42))
	var box := Rect2(at - size * 0.5, size)
	var tab := StyleBoxFlat.new()
	tab.bg_color = Color("#3e5a56" if tag == "固" else "#7b4e41", alpha)
	tab.border_color = Color("#e7c99a", 0.56 * alpha)
	tab.set_border_width_all(1)
	tab.set_corner_radius_all(roundi(size.y * 0.24))
	tab.shadow_color = Color("#4b3326", 0.22 * alpha)
	tab.shadow_size = 1
	tab.shadow_offset = Vector2(0, 1)
	canvas.draw_style_box(tab, box)
	for x in [box.position.x + 2.5, box.end.x - 2.5]:
		canvas.draw_dashed_line(Vector2(x, box.position.y + 3.0), Vector2(x, box.end.y - 3.0),
			Color("#f4ddbb", 0.63 * alpha), 0.8, 1.2, true, true)
	var font_size := maxi(8, roundi(size.y * 0.72))
	CanvasText.draw(canvas, FONT, tag, at, font_size, Color("#fff1d1", alpha),
		HORIZONTAL_ALIGNMENT_CENTER, placement)


static func _shape_geometry(cells: Array[Vector2i]) -> Dictionary:
	var ordered := cells.duplicate()
	ordered.sort()
	var key := str(ordered)
	if _geometry.has(key):
		return _geometry[key]
	var edges: Array = []
	var occupied := {}
	var extent := Vector2i.ZERO
	for point in cells:
		occupied[point] = true
		extent = extent.max(point + Vector2i.ONE)
	for p in cells:
		if not occupied.has(p + Vector2i.UP):
			edges.append([p, p + Vector2i.RIGHT])
		if not occupied.has(p + Vector2i.RIGHT):
			edges.append([p + Vector2i.RIGHT, p + Vector2i.ONE])
		if not occupied.has(p + Vector2i.DOWN):
			edges.append([p + Vector2i.ONE, p + Vector2i.DOWN])
		if not occupied.has(p + Vector2i.LEFT):
			edges.append([p + Vector2i.DOWN, p])
	var corners: Array[PackedVector2Array] = []
	var outlines: Array[PackedVector2Array] = []
	while not edges.is_empty():
		var first: Array = edges.pop_front()
		var vertices: Array[Vector2i] = [first[0]]
		var end: Vector2i = first[1]
		while end != first[0]:
			vertices.append(end)
			var next := -1
			for i in edges.size():
				if edges[i][0] == end:
					next = i
					break
			assert(next >= 0, "Open partner contour")
			end = edges[next][1]
			edges.remove_at(next)
		var loop := PackedVector2Array()
		for i in vertices.size():
			var incoming := Vector2(vertices[i] - vertices[posmod(i - 1, vertices.size())])
			var outgoing := Vector2(vertices[(i + 1) % vertices.size()] - vertices[i])
			if not is_zero_approx(incoming.cross(outgoing)):
				loop.append(Vector2(vertices[i]))
		corners.append(loop)
		outlines.append(_rounded(loop, 0))
	var dark := PackedVector2Array()
	var light := PackedVector2Array()
	var rng := RandomNumberGenerator.new()
	rng.seed = 1729
	for destination in [dark, light]:
		for i in mini(1800, cells.size() * 150):
			var start := Vector2(rng.randf() * extent.x, rng.randf() * extent.y)
			var finish := start + Vector2((rng.randf() - 0.5) * 0.035, -0.035 * (0.45 + rng.randf() * 0.55))
			for outline in outlines:
				if Geometry2D.is_point_in_polygon(start, outline) and Geometry2D.is_point_in_polygon(finish, outline):
					destination.append(start)
					destination.append(finish)
					break
	var face := _face_position(cells, occupied)
	var result := {"corners": corners, "outlines": outlines, "extent": Vector2(extent),
		"face": face, "face_width": _face_width(face, occupied), "fibers_dark": dark, "fibers_light": light}
	# Rotation creates a few variants, never one cache entry per board position.
	if _geometry.size() >= 64:
		_geometry.erase(_geometry.keys()[0])
	_geometry[key] = result
	return result


static func _face_position(cells: Array[Vector2i], occupied: Dictionary) -> Vector2:
	var center := Vector2.ZERO
	for point in cells:
		center += Vector2(point) + Vector2(0.5, 0.5)
	center /= cells.size()
	var supported := true
	for offset in [Vector2.ZERO, Vector2(-0.47, -0.22), Vector2(0.47, -0.22), Vector2(-0.47, 0.35), Vector2(0.47, 0.35)]:
		if not occupied.has(Vector2i((center + offset).floor())):
			supported = false
	if supported:
		return center
	var nearest := Vector2(cells[0]) + Vector2(0.5, 0.5)
	for point in cells:
		var candidate := Vector2(point) + Vector2(0.5, 0.5)
		if candidate.distance_squared_to(center) < nearest.distance_squared_to(center):
			nearest = candidate
	return nearest


static func _face_width(face: Vector2, occupied: Dictionary) -> float:
	var left := Vector2i(face.floor())
	var right := left
	while occupied.has(left + Vector2i.LEFT):
		left += Vector2i.LEFT
	while occupied.has(right + Vector2i.RIGHT):
		right += Vector2i.RIGHT
	return 2.0 * (minf(face.x - left.x, right.x + 1.0 - face.x) - STITCH_INSET - 0.055)


static func _rounded(corners: PackedVector2Array, inset: float) -> PackedVector2Array:
	var offset := PackedVector2Array()
	var radii := PackedFloat32Array()
	for i in corners.size():
		var incoming := (corners[i] - corners[posmod(i - 1, corners.size())]).sign()
		var outgoing := (corners[(i + 1) % corners.size()] - corners[i]).sign()
		offset.append(corners[i] + Vector2(-incoming.y - outgoing.y, incoming.x + outgoing.x) * inset)
		radii.append(0.30 - incoming.cross(outgoing) * inset)
	var result := PackedVector2Array()
	for i in offset.size():
		var point := offset[i]
		var before := offset[posmod(i - 1, offset.size())]
		var after := offset[(i + 1) % offset.size()]
		var radius := minf(radii[i], minf(point.distance_to(before), point.distance_to(after)) / 3)
		var start := point + (before - point).normalized() * radius
		var end := point + (after - point).normalized() * radius
		for step in 7:
			var t := float(step) / 6.0
			result.append(start * (1 - t) * (1 - t) + point * 2 * (1 - t) * t + end * t * t)
	return result


static func _positioned(points: PackedVector2Array, origin: Vector2, cell: float) -> PackedVector2Array:
	var result := PackedVector2Array()
	for point in points:
		result.append(origin + point * cell)
	return result
