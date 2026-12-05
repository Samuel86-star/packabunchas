extends RefCounted

const BridgeProjection := preload("res://scenes/bridge-workshop/bridge_projection.gd")
const BridgeLayout := preload("res://scenes/bridge-workshop/bridge_layout.gd")
const PaperDialog := preload("res://shared/paper_dialog.gd")
const ChartArt := preload("res://scenes/star-chart-puzzle/chart_art.gd")
const Text := preload("res://shared/canvas_text.gd")
const Nav := preload("res://shared/route_nav_keys.gd")
const Backdrop := preload("res://shared/workshop_backdrop.gd")
const NinePatch := preload("res://shared/nine_patch.gd")
const PLAY := "res://assets/bridge-play/"
const CHART := "res://assets/chart-play/"
const SIGNAL := "res://assets/signal-play/"
const INK := Color("#39271b")
const IVORY := Color("#f4e6cb")
const TRAY_LETTER_GAP := 3.0
# Source pixels from the shipped cuts. The pin pairs use their inward-facing
# edges rather than the PNG extent or the lamps' individual shadow pixels.
const FEEDBACK_CUT := Rect2(20,0,558,120)
const FEEDBACK_CAP := 56.0
const FEEDBACK_EDGE := 24.0
const PLAQUE_CUT := Rect2(0,0,268,40)
const PLAQUE_BETWEEN_PINS := Rect2(15,15,238,10)
const ALIGN_CUTS := {
	"goal_paper_card":Rect2(1,0,698,120),
	"leather-base":Rect2(1,0,510,160),
	"feedback_paper":FEEDBACK_CUT,
}
const MATERIAL := {
	"A": [Color("#e2a263"), Color("#c67f44"), Color("#9e5d2d")],
	"B": [Color("#86b39a"), Color("#629078"), Color("#466d5a")],
	"C": [Color("#a895c4"), Color("#8470a3"), Color("#635180")],
}
const CHART_KEYS := ["goal_paper_card", "tray_box_frame", "tray_linen_inlay", "tray_plaque_brass",
	"paper_small_button", "return_teal_idle", "return_teal_pressed",
	"chart_star_glow", "chart_sparkle", "chart_sheen_sweep"]
const SIGNAL_KEYS := ["leather-base", "leather-tool", "leather-tool-pressed", "leather-tool-disabled", "tool-undo", "tool-hint"]

var _textures: Dictionary = {}
var _text_bounds: Dictionary = {}
var _icon_bounds: Dictionary = {}
var _tray_pitches: Dictionary = {}
var _orbit_badge_centers: Dictionary = {}
var _orbit_badge_fades: Dictionary = {}
var _shared_art := ChartArt.new()
var _font: FontVariation
var _display: FontFile


func _init() -> void:
	var body := preload("res://assets/star-journal.ttf").duplicate() as FontFile
	body.generate_mipmaps = false
	body.oversampling = 1.0
	_display = preload("res://assets/storybook-display.ttf").duplicate() as FontFile
	_display.generate_mipmaps = false
	_display.oversampling = 1.0
	body.fallbacks = [_display, ThemeDB.fallback_font]
	_font = FontVariation.new()
	_font.base_font = body
	_font.variation_embolden = 0.32


func _tex(key: String) -> Texture2D:
	if not _textures.has(key):
		var directory := CHART if key in CHART_KEYS else (SIGNAL if key in SIGNAL_KEYS else PLAY)
		var path := directory + key + ".png"
		_textures[key] = load(path) if ResourceLoader.exists(path) else null
	return _textures[key]


func _image(c: CanvasItem, key: String, box: Rect2, alpha := 1.0, tint := Color.WHITE) -> void:
	var t := _tex(key)
	if t != null and alpha > 0.0:
		tint.a *= alpha
		if key in ["goal_paper_card", "return_teal_idle", "return_teal_pressed"]:
			NinePatch.scaled(c, t, box, NinePatch.chart_margins(key), 0.5, tint, ALIGN_CUTS.get(key, Rect2()))
		elif key == "feedback_paper":
			var trim := t.get_size() - FEEDBACK_CUT.end
			var margins := Vector4(FEEDBACK_CAP + FEEDBACK_CUT.position.x, FEEDBACK_EDGE,
				FEEDBACK_CAP + trim.x, FEEDBACK_EDGE + trim.y)
			NinePatch.scaled(c, t, box, margins, feedback_scale(box), tint, FEEDBACK_CUT)
		elif key == "leather-base":
			var region: Rect2 = ALIGN_CUTS[key]
			var cap := minf(box.size.x / region.size.x, box.size.y / region.size.y)
			NinePatch.scaled(c, t, box, Vector4.ONE * 28.0, cap, tint, region)
		elif ALIGN_CUTS.has(key):
			c.draw_texture_rect_region(t,box,ALIGN_CUTS[key],tint)
		else:
			c.draw_texture_rect(t,box,false,tint)


func _ink_bounds(copy: String, point_size: float, density: float, display := false) -> Rect2:
	var px := roundi(point_size*density)
	var key := "%s|%d|%s" % [str(display),px,copy]
	if not _text_bounds.has(key):
		_text_bounds[key] = Text.ink_bounds(_display if display else _font,copy,px)
	return _text_bounds[key]


static func _source_into(box: Rect2, cut: Rect2, target: Rect2) -> Rect2:
	var factor := box.size/cut.size
	return Rect2(box.position+(target.position-cut.position)*factor,target.size*factor)


static func feedback_scale(box: Rect2) -> float:
	return minf(box.size.y / FEEDBACK_CUT.size.y, 0.5)


static func feedback_net(box: Rect2) -> Rect2:
	var scale := feedback_scale(box)
	var cap := FEEDBACK_CAP * scale + 6.0
	var edge := 8.0 * scale + 3.0
	return box.grow_individual(-cap, -edge, -cap, -edge)


static func plaque_net(box: Rect2) -> Rect2:
	return _source_into(box,PLAQUE_CUT,PLAQUE_BETWEEN_PINS)


func _text(c: CanvasItem, copy: String, center: Vector2, point_size: float, color: Color,
		display := false, alignment := HORIZONTAL_ALIGNMENT_CENTER) -> void:
	var font: Font = _display if display else _font
	var physical := Text.physical_transform(c)
	var density := maxf(physical.get_scale().x, physical.get_scale().y)
	var px := roundi(point_size * density)
	var ink := _ink_bounds(copy,point_size,density,display)
	var origin := center - ink.get_center() / density
	if alignment == HORIZONTAL_ALIGNMENT_LEFT:
		origin.x = center.x - ink.position.x / density
	elif alignment == HORIZONTAL_ALIGNMENT_RIGHT:
		origin.x = center.x - ink.end.x / density
	Text.draw_pixel_aligned(c, font, copy, origin, px, color, physical)


func background(c: CanvasItem, b: Control) -> void:
	if b.layout.is_empty():
		return
	var view: Vector2 = b.layout.view
	var tex := _tex("bridge_canyon_workshop")
	var source := Rect2(0, 352, 1440, 2556) if b.layout.compact else Rect2(0, 0, 1440, 3116)
	var screen := Rect2(Vector2.ZERO, view)
	c.draw_rect(screen, Color("#152d2d"))
	if tex != null:
		c.draw_texture_rect_region(tex, screen, Backdrop.region(source, tex))
	var energy: float = b.motion.lamp_energy
	var pulse := 0.88 + 0.08 * sin(b.ambient * TAU / 6.4)
	var drift := sin(b.ambient * TAU / 4.8) * 2.3
	var water := _tex("canal_water_shimmer")
	var lanterns := _tex("bridge_lantern_glow")
	c.draw_texture_rect_region(water, Rect2(Vector2(drift, 0), view), Backdrop.region(source, water), Color(1,1,1,0.42+0.4*energy))
	c.draw_texture_rect_region(lanterns, screen, Backdrop.region(source, lanterns), Color(1,1,1,pulse*energy))
	if b.motion.tier == "B" and b.motion.playing and b.motion.time > 2.15 and b.motion.time < 2.9:
		var strength := sin((b.motion.time - 2.15) / 0.75 * PI)
		_image(c, "chart_star_glow", Rect2(view * Vector2(0.819, 0.225) - Vector2(25,25), Vector2(50,50)),
			strength * 0.9, Color("#82c7a4"))


func _well(c: CanvasItem, b: Control) -> void:
	var well := BridgeLayout.well_rail(b.layout)
	var ear_height := 37.0 if b.layout.compact else 55.0
	var top_width := BridgeLayout.instrument_width(b.layout)
	var crown := well.position.y - (2.0 if b.layout.compact else 0.0)
	var ear_x := well.get_center().x - top_width / 2.0
	var y := well.position.y + ear_height
	var outer := PackedVector2Array([Vector2(well.position.x+8,y),Vector2(ear_x-9,y),
		Vector2(ear_x,y-8),Vector2(ear_x,crown+5),Vector2(ear_x+6,crown),
		Vector2(ear_x+top_width-6,crown),Vector2(ear_x+top_width,crown+5),
		Vector2(ear_x+top_width,y-8),Vector2(ear_x+top_width+9,y),Vector2(well.end.x-8,y),
		Vector2(well.end.x,y+8),Vector2(well.end.x,well.end.y-8),well.end-Vector2(8,0),
		Vector2(well.position.x+8,well.end.y),Vector2(well.position.x,well.end.y-8),Vector2(well.position.x,y+8)])
	var darkness: float = 1.0 - 0.16 * b.motion.dusk
	var colors := PackedColorArray()
	for at in outer:
		var t := (at.y - well.position.y) / well.size.y
		colors.append(Color("#29534c").lerp(Color("#183936"),t).darkened(1.0-darkness))
	c.draw_polygon(outer, colors)
	var outline := outer.duplicate()
	outline.append(outer[0])
	c.draw_polyline(outline, Color("#463422"), BridgeLayout.well_rim(b.layout), true)
	c.draw_polyline(outline, Color("#9d7950"), 5.5 if b.layout.compact else 7.5, true)
	c.draw_polyline(outline, Color("#d3ad75"), 1.15, true)
	for edge in outer.size():
		var a := outer[edge]
		var d := outer[(edge + 1) % outer.size()] - a
		var normal := d.normalized().orthogonal()
		for i in range(1, floori(d.length() / 5.0)):
			var at := a + d.normalized() * (i * 5.0)
			c.draw_line(at, at + normal * (2.4 if i % 4 == 0 else 1.3), Color("#604f38"), 0.7, true)
	for p: Vector2 in [outer[0],outer[4],outer[5],outer[9],outer[12],outer[13]]:
		c.draw_circle(p, 3.1, Color("#65492c"), true, -1, true)
		c.draw_circle(p - Vector2(0.5,0.6), 1.65, Color("#eac38c"), true, -1, true)


func board(c: CanvasItem, b: Control) -> void:
	if b.layout.is_empty() or b.attempt == null:
		return
	_well(c, b)
	var camera: BridgeProjection = b.camera()
	var floor := camera.faces(_floor_cells(), "floor", 1.0, Vector3(0,0,-1))
	_ground_shadow(c, camera.quad([Vector3(-0.03,-0.03,-0.26), Vector3(3.03,-0.03,-0.26),
		Vector3(3.03,3.03,-0.26), Vector3(-0.03,3.03,-0.26)]), 0.31, 1.14)
	for face: Dictionary in floor:
		for i in face.points.size():
			if face.world[i].z < 0.0:
				face.points[i].y -= camera.rise - (6.0 if b.layout.compact else 8.5)
	BridgeProjection.order(floor)
	for face: Dictionary in floor:
		_face(c, face, [Color("#d6b183"),Color("#a97c52"),Color("#865b3f")], 1.0)
	var observer: float = b.observation()
	var lower := _layer_alpha(observer, -1)
	var upper := _layer_alpha(observer, 1)
	var report: Dictionary = b.attempt.diagnose()
	_routes(c, camera, b, report, lower, upper)
	_entrance_routes(c, camera, b, report, lower, upper, false)
	_entrance_routes(c, camera, b, report, lower, upper, true)
	_route_endpoints(c,camera,b,lower,upper)
	_board_contact(c,camera,b,lower)
	if b.motion.lower_phase:
		_water_entry(c,camera,b)
	var faces := board_faces(b, camera)
	var badge_opacity := _spatial_opacity(b)
	var badges: Array[Dictionary] = []
	if badge_opacity > 0.0:
		badges = route_badges(b,camera,faces)
	var upper_path := _upper_path(report)
	var marked := {}
	if not b.motion.playing and not b.attempt.completed:
		for face: Dictionary in faces:
			if face.side != 0 or absf(face.world[0].z-2.0) > 0.0001 or absf(face.world[2].z-2.0) > 0.0001:
				continue
			var center: Vector3 = (face.world[0]+face.world[2])*0.5
			var tile := Vector2i(floori(center.x),floori(center.y))
			if tile in upper_path:
				face.guide_tile = tile
				marked[tile] = true
	for vehicle: Dictionary in b.motion.vehicles():
		faces.append({"vehicle":vehicle, "depth":camera.depth(vehicle.position) + 0.021})
	if report.upper.ok:
		for tile: Vector2i in report.upper.route:
			var at := Vector3(tile.x+0.5,tile.y+0.5,2.0)
			faces.append({"lit_tile":tile,"depth":camera.depth(at)+0.011})
	BridgeProjection.order(faces)
	for face: Dictionary in faces:
		if face.has("vehicle"):
			_vehicle(c, camera, face.vehicle, b)
		elif face.has("lit_tile"):
			var at: Vector2i = face.lit_tile
			var sweep: float = b.motion.sweep_progress
			var warm := 0.27 if b.motion.upper_phase else 0.14
			var distance := absf(float(at.x)-2.0*sweep + 0.3*at.y)
			warm += 0.42 * (1.0 - smoothstep(0,1.1,distance)) if sweep >= 0 else 0.0
			var tile := _plane(camera,at.x,at.y,2.008,0.045)
			c.draw_colored_polygon(tile,Color(0.97,0.73,0.35,warm*upper))
			_border(c,tile,Color(0.97,0.78,0.47,warm*1.6*upper),0.9,false)
		else:
			_face(c, face, _palette(face.id), face.alpha)
			if b.assembly_time >= 0.0 and face.side == 0:
				# Follow the projected surface, including its settling offset.
				var across: float = face.cell.x + 0.25 * face.cell.y
				var head: float = lerpf(-0.7, 3.3, clampf(b.assembly_time / 0.39, 0.0, 1.0))
				var glint := 0.19 if b.motion.reduced_motion else 0.54 * (1.0 - smoothstep(0.0, 1.1, absf(across - head)))
				c.draw_colored_polygon(face.points, Color("#ffdc90", glint * face.alpha))
			if face.has("guide_tile"):
				if b.motion.entrance_upper > 0.0:
					c.draw_colored_polygon(face.points,Color("#f5cd84",0.20*b.motion.entrance_upper*upper))
				_top_arrow(c,camera,face.guide_tile,upper_path,marked,upper)
	_paint_route_badges(c,badges,observer,badge_opacity,b)
	_hint_board(c, camera, b, report)
	if b.motion.playing and b.motion.failed:
		for cell: Vector3i in report.blocked:
			var z := 2.012 if cell.z else 0.03
			if (observer >= 0.5 and cell.z == 1) or (observer <= -0.5 and cell.z == 0):
				var amount: float = 0.5 + 0.35 * sin(b.motion.time*17.0)
				_border(c,_plane(camera,cell.x,cell.y,z,0.09),Color(0.80,0.31,0.22,amount),1.4,true)
	_spatial_controls(c, b, observer)
	var center := camera.project(Vector3(1.5,1.5,1.15))
	var sweep: float = b.motion.sweep_progress
	if sweep >= 0:
		var point := camera.project(Vector3(0.25+sweep*2.5,1.5,2.0))
		var extent := Vector2(60,97) if b.layout.compact else Vector2(76,122)
		c.draw_set_transform(point, deg_to_rad(30))
		_image(c,"chart_sheen_sweep",Rect2(-extent*0.5,extent),0.44*sin(PI*sweep))
		c.draw_set_transform(Vector2.ZERO)
	var stage := Rect2(Vector2.ZERO, b.layout.view)
	stage.size.y -= b.layout.safe_bottom
	b.motion.paint_particles(c, stage, center)


func hint_ghost_faces(b: Control, camera: BridgeProjection) -> Array[Dictionary]:
	if b.hint != 2 or b.hint_data.get("kind") != "place":
		return []
	var step: Dictionary = b.hint_data
	var cells: Array[Vector3i] = b.attempt.rotated_cells(step.id,int(step.turn))
	var faces := camera.faces(cells,step.id,0.42,Vector3(step.pose))
	BridgeProjection.order(faces)
	return faces


func _hint_board(c: CanvasItem, camera: BridgeProjection, b: Control, report: Dictionary) -> void:
	if b.hint == 0 or b.motion.playing:
		return
	var kind: String = b.hint_data.get("kind", "unknown")
	var pulse: float = b.hint_focus_strength()
	if kind == "place" and b.hint == 1:
		# Show the unfinished relationship, without disclosing the destination cell.
		for upper in [true,false]:
			var route: Dictionary = report.upper if upper else report.lower
			if route.ok:
				continue
			var path: Array = _upper_path(report) if upper else [Vector2i(1,0),Vector2i(1,1),Vector2i(1,2)]
			_arrow(c,camera,path,2.025 if upper else 0.035,Color("#efc16d" if upper else "#9ed6c4",pulse*0.8),false)
	elif kind == "place":
		var contours: Array[PackedVector2Array] = []
		for face: Dictionary in hint_ghost_faces(b,camera):
			_face(c,face,[Color("#f8d58a"),Color("#d6a04c"),Color("#b77e34")],0.34+0.10*pulse)
			_merge_shape(contours,face.points)
		for contour in contours:
			_border(c,contour,Color("#ffdc91",pulse),2.2,true)
	elif kind == "adjust":
		var id: String = b.hint_piece_id()
		var contours: Array[PackedVector2Array] = []
		for face: Dictionary in camera.faces(b.attempt.cells(id),id):
			c.draw_colored_polygon(face.points,Color("#dda356",0.18*pulse))
			_merge_shape(contours,face.points)
		for contour in contours:
			_border(c,contour,Color("#f4bc70",pulse),2.3,false)
		for cell: Vector3i in b.hint_data.get("blocked_cells",[]):
			_border(c,_plane(camera,cell.x,cell.y,float(cell.z)+0.025,0.06),Color("#d98059",pulse),2.0,true)


static func _floor_cells() -> Array[Vector3i]:
	var cells: Array[Vector3i] = []
	for x in 3:
		for y in 3:
			cells.append(Vector3i(x,y,0))
	return cells


func board_faces(b: Control, camera: BridgeProjection) -> Array[Dictionary]:
	var faces: Array[Dictionary] = []
	var observer: float = b.observation()
	for id: String in b.attempt.poses:
		if id == b.held_id:
			continue
		var part := camera.faces(b.attempt.cells(id),id)
		if b.spin_id == id and b.spin_t < 1.0:
			var twist: Basis = b.spin_rotation()
			var local: Array[Vector3i] = b.spin_cells
			var shift := Vector3(b.attempt.poses[id]) + BridgeProjection.normalized_shift(local,twist)
			part = camera.faces(local,id,1.0,shift,twist)
		for face: Dictionary in part:
			var lift: float = (b.settle_height if b.settle_id == id else 0.0) + b.motion.entrance_preset_lift
			lift += 3.0 * sin(PI*b.spin_t) if b.spin_id == id and b.spin_t < 1.0 else 0.0
			for i in face.points.size():
				face.points[i].y -= lift
			var layer_z: float = (face.world[0].z + face.world[2].z) * 0.5
			face.alpha = _layer_alpha(observer,1 if layer_z > 1.01 else -1)
			faces.append(face)
	BridgeProjection.order(faces)
	return faces


func _palette(id: String) -> Array:
	return MATERIAL.get(id, MATERIAL[["A","B","C"][posmod(id.unicode_at(0), 3)]])


func _face(c: CanvasItem, face: Dictionary, palette: Array, opacity: float) -> void:
	var points: PackedVector2Array = face.points
	var tint: Color = palette[face.side]
	var colors := PackedColorArray([Color(tint.lightened(0.055),opacity), Color(tint.lightened(0.016),opacity),
		Color(tint.darkened(0.076),opacity), Color(tint.darkened(0.043),opacity)])
	c.draw_polygon(points, colors)
	var border := PackedVector2Array(points)
	border.append(points[0])
	c.draw_polyline(border, Color("#422a1c") * Color(1,1,1,opacity * 0.84), 0.92, true)
	var edge := points[1] - points[0]
	var depth := points[3] - points[0]
	if absf(edge.cross(depth)) < 28:
		return
	var bevel := clampf(1.0 / maxf(1.0,depth.length()),0.018,0.15)
	c.draw_line(points[0].lerp(points[3],bevel),points[1].lerp(points[2],bevel),
		Color(tint.lightened(0.27),0.52*opacity),1.0,true)
	c.draw_line(points[0].lerp(points[1],0.035),points[3].lerp(points[2],0.035),
		Color(tint.lightened(0.18),0.28*opacity),0.65,true)
	var seed: int = int(face.cell.x * 17 + face.cell.y * 7 + face.cell.z * 23 + face.side * 11)
	for i in (6 if face.id == "B" else 10):
		var u := 0.13 + fposmod(i * 0.381 + seed * 0.181,0.69)
		var v := 0.13 + fposmod(i * 0.639 + seed * 0.217,0.72)
		var point := points[0] + edge*u + depth*v
		if face.id == "B":
			c.draw_line(point,point+edge*(0.07 + 0.025*cos(i))+depth*0.018,Color("#334d40",0.18*opacity),0.43,true)
		elif face.id == "C":
			c.draw_circle(point,0.26 + fposmod(i*0.17,0.24),Color("#e8bd8d" if i%4==0 else "#bfd5cd",0.22*opacity),true,-1,true)
		else:
			c.draw_line(point,point+edge*(0.03 + 0.01*cos(i))+depth*0.011,
				Color(tint.darkened(0.27) if i%3 else tint.lightened(0.33),0.18*opacity),0.46,true)


func _ground_shadow(c: CanvasItem, shape: PackedVector2Array, strength: float, spread: float) -> void:
	var center := (shape[0] + shape[2]) * 0.5
	var inner := Color("#39271e",strength)
	var air := Color(inner,0.0)
	c.draw_colored_polygon(shape,inner)
	for i in shape.size():
		var j := (i+1)%shape.size()
		c.draw_polygon(PackedVector2Array([shape[i],shape[j],center.lerp(shape[j],spread),center.lerp(shape[i],spread)]),
			PackedColorArray([inner,inner,air,air]))


func _board_contact(c: CanvasItem, camera: BridgeProjection, b: Control, opacity: float) -> void:
	var occupied := {}
	for id: String in b.attempt.poses:
		if id != b.held_id:
			for cell: Vector3i in b.attempt.cells(id):
				occupied[cell] = true
	for cell: Vector3i in occupied:
		if cell.z == 0:
			_ground_shadow(c,_plane(camera,cell.x,cell.y,0.008,0.055),0.23*opacity,1.21)
		elif cell.z == 1 and not occupied.has(cell-Vector3i(0,0,1)):
			# An open underface casts a broader, softer footprint on the
			# empty lower cell. Let the neighbouring bay grid show through.
			var x := minf(cell.x+0.07,2.08)
			var y := minf(cell.y+0.09,2.10)
			_ground_shadow(c,_plane(camera,x,y,0.012,0.135),0.20*opacity,1.40)


func _water_entry(c: CanvasItem, camera: BridgeProjection, b: Control) -> void:
	# These two leads lie on the very same plane as the playable water
	# channel. The north inlet grounds the skiff before the first grid cell.
	for ends: Vector2 in [Vector2(-1.04,0),Vector2(3,4.04)]:
		var shape := camera.quad([Vector3(1.06,ends.x,0),Vector3(1.94,ends.x,0),
			Vector3(1.94,ends.y,0),Vector3(1.06,ends.y,0)])
		var near := Color("#5b9b89",0.32)
		var far := Color(near,0.0)
		var entering := ends.x < 0.0
		c.draw_polygon(shape,PackedColorArray([far,far,near,near] if entering else [near,near,far,far]))
		var tide := fposmod(b.motion.time * 1.65,1.0)
		for i in 3:
			var phase := fposmod(tide + float(i)/3,1.0)
			var y := lerpf(ends.x,ends.y,phase)
			var left := camera.project(Vector3(1.25+0.13*sin(phase*8),y,0))
			var right := camera.project(Vector3(1.73+0.08*cos(phase*7),y,0))
			c.draw_line(left,right,Color("#8ac4ab",sin(phase*PI)*0.25),1.05,true)


func _layer_alpha(value: float, side: int) -> float:
	return lerpf(1.0, 0.18, clampf(value * -side, 0.0, 1.0))


static func route_badge_alpha(observer: float, upper: bool) -> float:
	var toward := observer if upper else -observer
	return lerpf(0.85,0.98,toward) if toward >= 0.0 else lerpf(0.85,0.32,-toward)


func _plane(camera: BridgeProjection, x: float, y: float, z: float, inset := 0.0) -> PackedVector2Array:
	return camera.quad([Vector3(x+inset,y+inset,z),Vector3(x+1-inset,y+inset,z),
		Vector3(x+1-inset,y+1-inset,z),Vector3(x+inset,y+1-inset,z)])


func _border(c: CanvasItem, points: PackedVector2Array, tint: Color, width: float, dashed: bool) -> void:
	for i in points.size():
		var a := points[i]
		var b := points[(i+1) % points.size()]
		if dashed:
			c.draw_dashed_line(a, b, tint, width, 3, true, true)
		else:
			c.draw_line(a,b,tint,width,true)


func _routes(c: CanvasItem, camera: BridgeProjection, b: Control, report: Dictionary, lower: float, upper: float) -> void:
	var lower_path: Array = report.lower.route if report.lower.ok else [Vector2i(1,0),Vector2i(1,1),Vector2i(1,2)]
	var upper_path := _upper_path(report)
	for cell: Vector2i in lower_path:
		var tile := _plane(camera, cell.x, cell.y, 0.012, 0.10)
		c.draw_colored_polygon(tile, Color(0.24,0.46,0.45,0.18 * lower))
		_border(c, tile, Color(0.11,0.34,0.35,0.94 * lower), 1.0, true)
	var lower_ink := Color(0.16,0.42,0.45,0.99 * lower)
	_arrow(c, camera, lower_path, 0.022, lower_ink, false)
	for cell: Vector2i in upper_path:
		var tiles := _plane(camera, cell.x, cell.y, 2.0, 0.0)
		var opacity := (0.27 if report.upper.ok else 0.11) * upper
		c.draw_colored_polygon(tiles, Color(0.95,0.85,0.59,opacity))
		_border(c, tiles, Color(0.94,0.89,0.70,0.68 * upper), 1.0, not report.upper.ok)
		for at in tiles:
			var down := at + Vector2(0,camera.rise * 0.95)
			c.draw_dashed_line(at,down,Color(0.9,0.82,0.61,0.29 * upper),0.8,3,true,true)
	_arrow(c, camera, upper_path, 2.025, Color(0.95,0.90,0.70,upper), true)
	if (b.motion.upper_phase or b.motion.lower_phase) and b.motion.playing:
		if b.motion.upper_phase and report.upper.ok:
			_arrow(c, camera, upper_path, 2.035, Color("#f1bd6d"), true)
		if b.motion.lower_phase and report.lower.ok:
			_arrow(c, camera, lower_path, 0.03, Color("#8ecdb8"), false)


func _entrance_routes(c: CanvasItem, camera: BridgeProjection, b: Control, report: Dictionary, lower: float, upper: float, is_upper: bool) -> void:
	# Upper light rests on the bridge top; lower light stays behind solid pieces.
	var glow: float = b.motion.entrance_upper if is_upper else b.motion.entrance_lower
	if glow <= .001:
		return
	var path: Array = _upper_path(report) if is_upper else (report.lower.route if report.lower.ok else [Vector2i(1,0),Vector2i(1,1),Vector2i(1,2)])
	var tint := Color("#f5cd84" if is_upper else "#86cfc6", glow * (upper if is_upper else lower))
	var phase := clampf((b.motion.entrance_time - (0.10 if is_upper else 0.18)) / 0.20, 0, 1)
	var head := lerpf(-0.5, path.size()-0.5, phase)
	for i in path.size():
		var tile: Vector2i = path[i]
		var wave := 1.0 - smoothstep(0.0, 1.15, absf(i-head))
		var edge := Color(tint, tint.a * (0.22 + 0.78 * wave))
		var face := _plane(camera, tile.x, tile.y, 2.018 if is_upper else .024, .04)
		_border(c, face, edge, 1.7, not is_upper)
		c.draw_colored_polygon(face, Color(edge, edge.a * .18))
	_arrow(c, camera, path, 2.03 if is_upper else .03, tint, is_upper)

static func _upper_path(report: Dictionary) -> Array:
	return report.upper.route if report.upper.ok else [Vector2i(0,1),Vector2i(1,1),Vector2i(2,1)]


func _top_arrow(c: CanvasItem, camera: BridgeProjection, tile: Vector2i, path: Array, marked: Dictionary, opacity: float) -> void:
	var index := path.find(tile)
	var ahead: Vector2i = path[index+1] if index+1 < path.size() else tile
	var behind: Vector2i = path[index-1] if index > 0 else tile
	var from_dir := Vector2(tile-behind) if index > 0 else Vector2(ahead-tile)
	var to_dir := Vector2(ahead-tile) if index+1 < path.size() else from_dir
	var center := Vector2(tile)+Vector2.ONE*0.5
	var joined: bool = marked.has(ahead) and ahead != tile
	var origin := center-from_dir*(0.50 if index > 0 and marked.has(behind) else 0.34)
	var target := center+to_dir*(0.50 if joined else 0.37)
	var parts := PackedVector2Array()
	for p in [origin,center,target]:
		parts.append(camera.project(Vector3(p.x,p.y,2.014)))
	var ink := Color("#fff1cb",0.65*opacity)
	c.draw_polyline(parts,ink,1.55,true)
	if not joined:
		var tip := parts[-1]
		var heading := (tip-parts[-2]).normalized()
		var tail := tip-heading*6.5
		var wing := heading.orthogonal()*3.5
		c.draw_colored_polygon(PackedVector2Array([tip,tail+wing,tail-wing]),ink)


func _route_endpoints(c: CanvasItem, camera: BridgeProjection, b: Control, lower: float, upper: float) -> void:
	if str(b.attempt.level.id).get_slice(":",1).to_int() < 9:
		return
	for route: Dictionary in b.attempt.level.routes:
		var opacity := upper if route.z == 1 else lower
		for point: Array in [route.start, route.end]:
			var world := Vector3(point[0]+0.5,point[1]+0.5,2.0 if route.z else 0.05)
			var at := camera.project(world)
			c.draw_line(at,at-Vector2(0,7),Color(0.54,0.32,0.17,opacity),2.2,true)
			c.draw_circle(at-Vector2(0,7),2.8,Color(0.82,0.57,0.29,opacity),true,-1,true)
			c.draw_circle(at-Vector2(0,7),1.4,Color(0.95,0.77,0.47,opacity),true,-1,true)


func route_badges(b: Control, camera: BridgeProjection, faces: Array[Dictionary]) -> Array[Dictionary]:
	var size := Vector2(42,15) if b.layout.compact else Vector2(46,16)
	var half := size/2
	var area := BridgeLayout.route_badge_area(b.layout)
	var centers := area.grow_individual(-half.x,-half.y,-half.x,-half.y)
	var gap := half+Vector2(4,4)
	# Expand the projected board by the badge's half-size and clear space.
	# Using the hull leaves room along sloping edges while keeping all pick faces clear.
	var corners := PackedVector2Array()
	for x in [0.0,3.0]:
		for y in [0.0,3.0]:
			corners.append(camera.project(Vector3(x,y,2)))
			corners.append(camera.project(Vector3(x,y,0))+Vector2(0,6.0 if b.layout.compact else 8.5))
	if b.spin_t < 1.0 or b.settle_height > 0.0:
		for face in faces:
			corners.append_array(face.points)
	var expanded := PackedVector2Array()
	var padding := _rect_points(Rect2(-gap,2*gap))
	for corner in Geometry2D.convex_hull(corners):
		for delta in padding:
			expanded.append(corner+delta)
	var blocked: Array[PackedVector2Array] = [Geometry2D.convex_hull(expanded)]
	if not b.attempt.completed:
		var down: Rect2 = b.layout.down
		var up: Rect2 = b.layout.up
		var landing := down.merge(up).grow_individual(38,0,0,0)
		blocked.append(_rect_points(landing.grow_individual(gap.x,gap.y,gap.x,gap.y)))
	var result: Array[Dictionary] = []
	for route: Dictionary in b.attempt.level.routes:
		var upper: bool = route.key == "upper"
		var endpoint: Array = route.start if upper else route.end
		var direction := Vector3(-1,0,0) if upper else Vector3(0,1,0)
		var world := Vector3(endpoint[0]+0.5,endpoint[1]+0.5,2.0 if upper else 0.0)
		var edge := camera.project(world+direction*0.5)
		var outward := (edge-camera.project(world)).normalized()
		var extent := outward.abs().dot(half)
		var desired := edge+outward*(extent+7.0)
		var center := _badge_center(desired,centers,blocked)
		if not center.is_finite():
			continue
		var box := Rect2(center-half,size)
		result.append({"upper":upper,"box":box,"anchor":edge})
		blocked.append(_rect_points(box.grow_individual(gap.x,gap.y,gap.x,gap.y)))
	return result


static func _rect_points(box: Rect2) -> PackedVector2Array:
	return PackedVector2Array([box.position,Vector2(box.end.x,box.position.y),box.end,
		Vector2(box.position.x,box.end.y)])


static func _badge_center(desired: Vector2, area: Rect2, contours: Array[PackedVector2Array]) -> Vector2:
	# Find the closest free center. Each horizontal slice of a convex obstacle
	# is an interval, so the nearest free x is the preferred x or an interval edge.
	var goal := desired.clamp(area.position,area.end)
	var best := Vector2.INF
	var distance := INF
	for step in ceili(area.size.y)+1:
		if step*step > distance:
			break
		var rows := [goal.y] if step == 0 else [goal.y-step,goal.y+step]
		for y: float in rows:
			if y < area.position.y or y > area.end.y:
				continue
			var occupied: Array[Vector2] = []
			var xs: Array[float] = [goal.x]
			for contour in contours:
				var band := _row_span(contour,y)
				if band.x < band.y:
					occupied.append(band)
					xs.append(band.x)
					xs.append(band.y)
			for x in xs:
				var cost := Vector2(x,y).distance_squared_to(goal)
				if x < area.position.x or x > area.end.x or cost >= distance:
					continue
				var free := true
				for band in occupied:
					if x > band.x+0.001 and x < band.y-0.001:
						free = false
						break
				if free:
					best = Vector2(x,y)
					distance = cost
	return best


static func _row_span(contour: PackedVector2Array, y: float) -> Vector2:
	var span := Vector2(INF,-INF)
	for i in contour.size():
		var a := contour[i]
		var b := contour[(i+1)%contour.size()]
		if y < minf(a.y,b.y) or y > maxf(a.y,b.y):
			continue
		if is_equal_approx(a.y,b.y):
			span.x = minf(span.x,minf(a.x,b.x))
			span.y = maxf(span.y,maxf(a.x,b.x))
		else:
			var x := lerpf(a.x,b.x,inverse_lerp(a.y,b.y,y))
			span.x = minf(span.x,x)
			span.y = maxf(span.y,x)
	return span


func _paint_route_badges(c: CanvasItem, badges: Array, observer: float, opacity: float, b: Control) -> void:
	var orbit: bool = b.orbiting_with_motion()
	var now := Time.get_ticks_msec()
	if not orbit:
		_orbit_badge_centers.clear()
		_orbit_badge_fades.clear()
	for badge: Dictionary in badges:
		var box: Rect2 = badge.box
		var upper: bool = badge.upper
		var alpha := opacity*route_badge_alpha(observer,upper)
		if orbit:
			var center := box.get_center()
			var previous: Vector2 = _orbit_badge_centers.get(upper,center)
			# Adjacent safe areas can be separated by the bridge or the keys.
			# Fade into the new area rather than sweeping a mark across them.
			if center.distance_to(previous) > box.size.x*0.6:
				_orbit_badge_fades[upper] = now
			_orbit_badge_centers[upper] = center
			var elapsed: int = now-int(_orbit_badge_fades.get(upper,now-100))
			alpha *= lerpf(0.4,1.0,smoothstep(0.0,100.0,elapsed))
		var mid := box.get_center().y
		var icon := Vector2(box.position.x+9,mid)
		var ink := Color("#e6ba76" if upper else "#80c7cd",alpha)
		c.draw_set_transform(icon)
		if upper:
			c.draw_colored_polygon(PackedVector2Array([Vector2(-7,-4),Vector2(1,-4),Vector2(1,-2),
				Vector2(4,-2),Vector2(7,1),Vector2(7,2.5),Vector2(-7,2.5)]),ink)
			for wheel in [-4,4]:
				c.draw_circle(Vector2(wheel,3.4),1.55,ink,true,-1,true)
		else:
			c.draw_colored_polygon(PackedVector2Array([Vector2(-7,0),Vector2(7,0),
				Vector2(4,3.4),Vector2(-3.5,3.4)]),ink)
			c.draw_colored_polygon(PackedVector2Array([Vector2(-3.5,-1),Vector2(-2,-3.8),
				Vector2(2,-3.8),Vector2(3.5,-1)]),ink)
			c.draw_line(Vector2(-4.4,5),Vector2(3.5,5),Color(ink,alpha*0.6),0.7,true)
		c.draw_set_transform(Vector2.ZERO)
		_text(c,"实桥" if upper else "空路",Vector2(box.position.x+20,mid),
			10.5 if b.layout.compact else 12.0,Color("#efe2c2" if upper else "#a8dce2",alpha),
			false,HORIZONTAL_ALIGNMENT_LEFT)


func _arrow(c: CanvasItem, camera: BridgeProjection, path: Array, z: float, tint: Color, solid: bool) -> void:
	if path.size() < 2:
		return
	var line := PackedVector2Array()
	for p: Vector2i in path:
		line.append(camera.project(Vector3(p.x+0.5,p.y+0.5,z)))
	c.draw_polyline(line, tint, 1.55, true)
	var end := line[-1]
	var dir := (end - line[-2]).normalized()
	var a := end - dir * 7 + dir.orthogonal() * 3.6
	var d := end - dir * 7 - dir.orthogonal() * 3.6
	if solid:
		c.draw_colored_polygon(PackedVector2Array([end,a,d]), tint)
	else:
		c.draw_polyline(PackedVector2Array([a,end,d]),tint,1.55,true)


func _mark(c: CanvasItem, camera: BridgeProjection, well: Rect2, ghost: Array, cells: Array, tint: Color,
		opacity: float, legal: bool) -> void:
	tint.a = opacity
	var bounds := Rect2()
	for face: Dictionary in ghost:
		for pt: Vector2 in face.points:
			bounds = bounds.expand(pt) if bounds.has_area() else Rect2(pt,Vector2.ONE)
	for face: Dictionary in camera.faces(cells, ""):
		if legal:
			_border(c,face.points,tint,1.55,true)
		else:
			# An out-of-bounds cell can project onto the tray even with the finger in the well.
			var outline: PackedVector2Array = face.points.duplicate()
			outline.append(outline[0])
			for segment in Geometry2D.intersect_polyline_with_polygon(outline,_rect_points(well)):
				c.draw_polyline(segment,tint,1.55,true)
	if not bounds.has_area():
		return
	var center := Vector2(clampf(bounds.end.x + 12, well.position.x + 12, well.end.x - 13),
		clampf(bounds.get_center().y, well.position.y + 48, well.end.y - 19))
	c.draw_circle(center, 8.2, tint.darkened(0.30), true, -1, true)
	c.draw_circle(center, 8.2, IVORY * Color(1,1,1,opacity), false, 0.8, true)
	var ink := IVORY * Color(1,1,1,opacity)
	if legal:
		c.draw_polyline(PackedVector2Array([center+Vector2(-4,0),center+Vector2(-1,3),center+Vector2(5,-4)]),ink,1.25,true)
	else:
		c.draw_line(center-Vector2(3.2,3.2),center+Vector2(3.2,3.2),ink,1.3,true)
		c.draw_line(center-Vector2(-3.2,3.2),center+Vector2(-3.2,3.2),ink,1.3,true)


func _held_piece(c: CanvasItem, b: Control) -> void:
	var camera: BridgeProjection = b.camera()
	var cells: Array[Vector3i] = b.attempt.rotated_cells(b.held_id,b.held_turn)
	var twist := Basis(Vector3(b.held_axis),float(b.held_angle))
	var shift := Vector3(b.held_pose)+BridgeProjection.normalized_shift(cells,twist)
	var ghost := camera.faces(cells,b.held_id,0.62,shift,twist)
	var drag: Vector2 = b.drag_offset(camera)
	var center := camera.project(Vector3(b.held_pose)+Vector3.ONE*0.5)+drag
	for face: Dictionary in ghost:
		for i in face.points.size():
			face.points[i] = center.lerp(face.points[i]+drag,b.lift_scale)
	BridgeProjection.order(ghost)
	for face: Dictionary in ghost:
		_face(c,face,[Color("#f2dfb6"),Color("#c3c5ac"),Color("#abb6a3")],0.62)
	if b.drag_over_workbench():
		var legal: bool = b.candidate.get("ok",false)
		var marked: Array = []
		if legal:
			for cell in cells:
				marked.append(cell+b.held_pose)
		else:
			marked = b.candidate.get("conflicts",[])
		_mark(c,camera,b.layout.well,ghost,marked,Color("#77c49b") if legal else Color("#c24d3a"),1.0,legal)


func _rejection(c: CanvasItem, camera: BridgeProjection, b: Control) -> void:
	var check: Dictionary = b.reject
	var held: Array[Vector3i] = []
	for cell: Vector3i in b.attempt.rotated_cells(check.id,check.turn):
		held.append(cell + check.pose)
	var ghost := camera.faces(held,check.id)
	var delta: Vector2 = check.to - check.from
	var rebound: float = b.rebound_progress
	c.draw_set_transform(delta * rebound,0,Vector2.ONE)
	for face: Dictionary in ghost:
		_face(c,face,_palette(check.id),0.50 * (1.0 - rebound))
	c.draw_set_transform(Vector2.ZERO)
	if b.layout.well.has_point(check.from):
		_mark(c,camera,b.layout.well,ghost,check.get("conflicts",[]),Color("#c24d3a"),b.reject_alpha,false)


func _vehicle(c: CanvasItem, camera: BridgeProjection, vehicle: Dictionary, b: Control) -> void:
	var contact := camera.project(vehicle.position)
	var kind: String = vehicle.kind
	var boat := kind == "skiff"
	var size := Vector2(38,30) if b.layout.compact else Vector2(51,40)
	if boat:
		size *= 0.93
	var path := Vector3(0,1,0) if boat else Vector3(1,0,0)
	var back := camera.project(vehicle.position - path * 0.72)
	var direction := (contact-back).normalized()
	var stage := Rect2(Vector2.ZERO, Vector2(b.layout.view.x,b.layout.view.y-b.layout.safe_bottom))
	var shadow := camera.quad([
		vehicle.position+Vector3(-0.27,-0.30,0), vehicle.position+Vector3(0.27,-0.30,0),
		vehicle.position+Vector3(0.27,0.30,0), vehicle.position+Vector3(-0.27,0.30,0),
	])
	_ground_shadow(c,shadow,0.20 if boat else 0.28,1.24)
	b.motion.paint_vehicle_trail(c,contact,direction,kind,stage)
	var tint := Color("#8dc1aa") if boat else Color("#e5b267")
	_image(c,"chart_star_glow",Rect2(contact-Vector2(8,8),Vector2(16,16)),0.34,tint)
	_image(c,"chart_sparkle",Rect2(contact-direction*7-Vector2(3,3),Vector2(6,6)),0.46,tint)
	var flipped := direction.x > 0 if boat else direction.x < 0
	var anchor := contact - Vector2(0,1.0)
	c.draw_set_transform(anchor,vehicle.brake_angle,Vector2(-1,1) if flipped else Vector2.ONE)
	_image(c,"bridge_skiff_iso" if boat else "bridge_truck_iso", Rect2(Vector2(-size.x/2,-size.y),size))
	c.draw_set_transform(Vector2.ZERO)
	if kind == "escort":
		var mast := anchor + Vector2(-0.27*size.x,-0.66*size.y)
		c.draw_line(mast,mast+Vector2(-2,-13),Color("#e6c489"),0.85,true)
		c.draw_colored_polygon(PackedVector2Array([mast+Vector2(-2,-13),mast+Vector2(9,-11),mast+Vector2(0,-6)]),Color("#b76a48"))
	if not boat and vehicle.steam_count > 0:
		var phase := fposmod(b.motion.time*8.0, 1.0)
		var chimney := anchor + Vector2(size.x*(0.14 if not flipped else -0.14),-size.y*0.68)
		for i in int(vehicle.steam_count):
			var t := fposmod(phase+i/3.0,1.0)
			var air := chimney-direction*(2+t*11.0)-Vector2(0,2+t*7.5)
			var side := 3.7+t*3.4
			_image(c,"bridge_steam_puff",Rect2(air-Vector2.ONE*side/2,Vector2.ONE*side),0.40*(1.0-t),Color("#f5dbc0"))


static func _spatial_opacity(b: Control) -> float:
	return b.motion.goal_alpha if b.motion.playing and not b.motion.failed else 1.0


func _spatial_controls(c: CanvasItem, b: Control, observer: float) -> void:
	var opacity := _spatial_opacity(b)
	if opacity <= 0.0:
		return
	var track: Rect2 = b.layout.track
	var track_center := track.get_center()
	var rail_y := track_center.y - BridgeLayout.TRACK_RISE
	var label_y := track_center.y + BridgeLayout.TRACK_LABEL_OFFSET
	var thumb_size := 13.0 if b.layout.compact else 14.0
	_text(c,"观察",Vector2(track_center.x,track_center.y-14),11.0 if b.layout.compact else 12.0,Color("#ead9b0",opacity))
	_image(c,"observation_rail",Rect2(track.position.x,rail_y-3,track.size.x,6),opacity)
	var thumb: float = b.slider_position(observer)
	for i in 3:
		var x := track.position.x+track.size.x*i/2
		c.draw_circle(Vector2(x,rail_y),2.7,Color("#d8b477",opacity),true,-1,true)
		_text(c,["整体","上层","下层"][i],Vector2(x,label_y),10.5,
			Color(Color("#f7e4bd") if absf(thumb-i)<0.5 else Color("#b7c4bc"),opacity))
	if b.hint > 0 and b.hint_data.get("kind") == "adjust" and b.hint_target_layer() == 0:
		_text(c,"下层",Vector2(track.end.x,label_y),10.5,Color("#f4c572",opacity*b.hint_focus_strength()))
	var thumb_center := Vector2(track.position.x+track.size.x*thumb/2,rail_y)
	_image(c,"observation_thumb",Rect2(thumb_center-Vector2.ONE*thumb_size/2,Vector2.ONE*thumb_size),opacity)
	if b.attempt.completed:
		return
	var down: Rect2 = b.layout.down
	_text(c,"落层",down.get_center()-Vector2(45,0),13.0,Color(IVORY,opacity))
	var tile := Vector2(40,31) if b.layout.compact else Vector2(43,34)
	for i in 2:
		var hit: Rect2 = b.layout.down if i == 0 else b.layout.up
		_landing_button(c,Rect2(hit.get_center()-tile/2,tile),"下" if i == 0 else "上",
			b.drop_layer == i,opacity,14.0 if b.layout.compact else 16.0)
		if b.hint == 2 and b.hint_data.get("kind") == "place" and b.hint_target_layer() == i and b.drop_layer != i:
			PaperDialog.rounded(c,Rect2(hit.get_center()-tile/2,tile).grow(2),Color.TRANSPARENT,
				Color("#f4c572",opacity*b.hint_focus_strength()),7,false)


func _landing_button(c: CanvasItem, box: Rect2, copy: String, active: bool, opacity: float, size: float) -> void:
	var rim := Color("#ad8050") if active else Color("#927353")
	var face := Color("#2e5954") if active else Color("#e5c596")
	var shape := StyleBoxFlat.new()
	shape.set_corner_radius_all(6)
	shape.corner_detail = 8
	shape.bg_color = Color(rim,opacity)
	c.draw_style_box(shape,box)
	var pad := box.grow(-1.2)
	shape = StyleBoxFlat.new()
	shape.set_corner_radius_all(5)
	shape.corner_detail = 8
	shape.bg_color = Color(face,opacity)
	c.draw_style_box(shape,pad)
	if not active:
		PaperDialog.textured_round(c,pad,PaperDialog.PAPER,4.8,Color("#ecd4ae",0.33*opacity))
	_text(c,copy,box.get_center(),size,Color(IVORY if active else INK,opacity))


func tray_faces(b: Control, page: int) -> Array[Dictionary]:
	var faces: Array[Dictionary] = []
	var ids: Array = b.tray_ids(page)
	for index in ids.size():
		var id: String = ids[index]
		if id == b.held_id:
			continue
		var cells: Array[Vector3i] = b.attempt.rotated_cells(id)
		var slot: Rect2 = b.tray_slot(index, ids.size())
		var span := Vector3.ZERO
		for cell in cells:
			span = span.max(Vector3(cell) + Vector3.ONE)
		var center := slot.get_center()
		var entrance: Dictionary = b.motion.entrance_tray(index)
		var factor := minf(1.0, 3.6 / maxf(1.0, span.x+span.y+span.z))
		# Compact tray uses the approved 1 : .48 : 1 isometric view. Its
		# narrower horizontal projection preserves room between neighbours.
		var unit := (Vector2(16.5*sqrt(2.0),16.5*0.48*sqrt(2.0)/0.55) if b.layout.compact else Vector2(36.0,29.0)) * factor
		var rise := (16.5 if b.layout.compact else 22.5) * factor
		var elevation := _tray_pitch(cells,slot.size.x-4.0) if b.layout.compact else 0.55
		if b.layout.compact and b.spin_id == id and b.spin_t < 1.0:
			elevation = lerpf(_tray_pitch(b.spin_cells,slot.size.x-4.0),elevation,smoothstep(0,1,b.spin_t))
		var camera := BridgeProjection.new(center,PI/4,elevation,unit,rise,span*0.5)
		var body := camera.faces(cells,id)
		if b.spin_id == id and b.spin_t < 1.0:
			var twist: Basis = b.spin_rotation()
			var source: Array[Vector3i] = b.spin_cells
			body = camera.faces(source,id,1.0,BridgeProjection.normalized_shift(source,twist),twist)
			for face: Dictionary in body:
				for i in face.points.size():
					face.points[i].y -= 3.0 * sin(PI * b.spin_t)
		var footprint := _face_bounds(body)
		var paper := BridgeLayout.tray_paper(b.layout)
		var anchor := Vector2(slot.get_center().x,b.layout.tray_body_y)
		var letter_height := _ink_bounds(id,_tray_letter_size(b),2.0,true).size.y/2.0
		var max_y := tray_caption_rect(b).position.y-2.5-letter_height-TRAY_LETTER_GAP
		var half_height := minf(max_y-anchor.y,anchor.y-maxf(paper.position.y,b.layout.plaque.end.y)-4.0)
		var fit := minf(1.0,2.0*half_height/maxf(1.0,footprint.size.y))
		if b.layout.compact:
			# Preserve each rigid body's proportions in the space above the
			# control boundary. Selection never moves or rescales the piece.
			fit = minf(35.0/maxf(1.0,footprint.size.y),(slot.size.x-4.0)/maxf(1.0,footprint.size.x))
		for face: Dictionary in body:
			for i in face.points.size():
				face.points[i] = anchor+(face.points[i]-footprint.get_center())*fit+Vector2(0,entrance.shift)
			face.alpha = entrance.alpha
		BridgeProjection.order(body)
		faces.append_array(body)
	return faces


func _tray_pitch(cells: Array[Vector3i],width: float) -> float:
	var key := var_to_str([cells,width])
	if _tray_pitches.has(key):
		return _tray_pitches[key]
	# A shallow view can make a flat, broad piece too short when fitted to
	# its slot. Raise the camera instead of squashing or shrinking the body.
	# All four planar turns share one angle, so a Z turn retains its reference.
	var camera := BridgeProjection.new(Vector2.ZERO,PI/4,0.55,
		Vector2(sqrt(2.0),0.48*sqrt(2.0)/0.55),1.0)
	var elevation := 0.55
	for quarter in 4:
		var twist := Basis(Vector3.BACK,quarter*PI/2)
		camera.pitch = elevation
		var body := _face_bounds(camera.faces(cells,"",1.0,Vector3.ZERO,twist))
		if body.size.x*35.0 <= body.size.y*width:
			continue
		var low := elevation
		var high := 1.0
		for step in 16:
			camera.pitch = (low+high)/2.0
			body = _face_bounds(camera.faces(cells,"",1.0,Vector3.ZERO,twist))
			if body.size.x*35.0 <= body.size.y*width:
				high = camera.pitch
			else:
				low = camera.pitch
		elevation = high
	_tray_pitches[key] = elevation
	return elevation


static func _face_bounds(faces: Array[Dictionary]) -> Rect2:
	if faces.is_empty():
		return Rect2()
	var bounds := Rect2(faces[0].points[0],Vector2.ZERO)
	for face in faces:
		for point: Vector2 in face.points:
			bounds = bounds.expand(point)
	return bounds


static func _tray_letter_size(b: Control) -> float:
	return 11.0 if b.layout.compact else 13.0


func hud(c: CanvasItem, b: Control) -> void:
	if b.layout.is_empty() or b.attempt == null:
		return
	var motion: Node = b.motion
	if motion.navigation_alpha > 0.05:
		Nav.paint(c,b.target("Back"),b.target("Settings"),1.0,38.0)
	var goal: Rect2 = b.layout.goal
	goal.position.y += motion.goal_shift + motion.entrance_goal_shift
	if motion.goal_alpha > 0.0:
		_goal(c, b, goal, motion.goal_alpha * motion.entrance_alpha)
		_entrance_goal_sweep(c, b, goal)
	var show_editor: bool = not b.attempt.completed or motion.playing and motion.editor_alpha > 0.0
	if show_editor:
		var offset := Vector2(0,motion.editor_shift)
		var opacity: float = motion.editor_alpha * motion.entrance_alpha
		_feedback(c, b, offset, opacity)
		_tray(c, b, offset, opacity)
		_tools(c, b, offset, opacity)
		# Composite the in-hand piece over the editor chrome, under modal and result UI.
		if not b.held_id.is_empty():
			_held_piece(c,b)
		elif b.reject_alpha > 0.0 and not b.reject.is_empty():
			_rejection(c,b.camera(),b)
	if motion.skip_visible:
		var skip: Rect2 = b.layout.skip
		_skip_button(c,skip,motion.skip_alpha,b.target("Skip").is_pressed())
	if motion.receipt_visible:
		_receipt(c,b)
	elif b.completion_pending_save():
		_pending_save(c,b)
	if motion.entrance_receipt_alpha > 0.0 and not b.departing_receipt.is_empty():
		_departing_receipt(c,b)


func _entrance_goal_sweep(c: CanvasItem, b: Control, box: Rect2) -> void:
	var progress: float = b.motion.entrance_sweep
	if progress < 0.0:
		return
	# Constrain every strip to the paper interior; no glowing outer frame.
	var net := box.grow_individual(-13, -7, -13, -7)
	var head := lerpf(net.position.x - 18.0, net.end.x + 18.0, progress)
	for index in 12:
		var strip := Rect2(head - 18.0 + index * 3, net.position.y, 3, net.size.y).intersection(net)
		if strip.has_area():
			var light: float = sin(PI * (index + .5) / 12) * sin(PI * progress) * .24 * b.motion.entrance_alpha
			c.draw_rect(strip, Color("#efbd6b", light))


func _departing_receipt(c: CanvasItem, b: Control) -> void:
	var alpha: float = b.motion.entrance_receipt_alpha
	var card: Rect2 = b.layout.receipt
	var shift := Vector2(0, b.motion.entrance_receipt_shift)
	card.position += shift
	PaperDialog.surface(c, card, alpha)
	var center := card.get_center() + Vector2(-12 if b.layout.compact else -15, 0)
	_text(c, "立交已通行", center - Vector2(0, 14 if b.layout.compact else 16), 22 if b.layout.compact else 27, Color(INK, alpha))
	_text(c, "✓ 上层通 · ✓ 下层通 · ✓ 构件齐" if b.departing_receipt.save_ok else "保存未成功，请再点按钮重试", center + Vector2(0, 17 if b.layout.compact else 20), 11.6 if b.layout.compact else 13.5, Color("#365e4f", alpha))
	var seal := card.position + Vector2(card.size.x - 39, 29 if b.layout.compact else 35)
	var side := 46.0 if b.layout.compact else 56.0
	c.draw_set_transform(seal, deg_to_rad(-6.0))
	_image(c, "bridge_pass_seal", Rect2(-Vector2.ONE * side / 2, Vector2.ONE * side), alpha)
	c.draw_set_transform(Vector2.ZERO)
	var button: Rect2 = b.layout.return
	button.position += shift
	_image(c, "return_teal_idle", button, alpha)
	_text(c, b.departing_receipt.label, button.get_center(), 16 if b.layout.compact else 19, Color(IVORY, alpha))


func goal_layout(b: Control, box: Rect2) -> Dictionary:
	var small: bool = b.layout.compact
	var badge := 36.0 if small else 48.0
	var separator := box.end.x - (74.0 if small else 88.0)
	var left := box.position.x + 14.0 + badge
	var copy := "第%d关 · %s" % [str(b.attempt.level.id).get_slice(":",1).to_int(),str(b.attempt.level.title)]
	var heading_size := 15.0 if small else 17.0
	var available := separator-left-8.0
	while heading_size > 9.0 and Text.width(_font,copy,heading_size,2.0) > available:
		heading_size -= 0.5
	return {"copy":copy,"heading_size":heading_size,"left":left,"separator":separator,
		"available":available,"badge":badge}


func _goal(c: CanvasItem,b: Control,box: Rect2,alpha: float) -> void:
	var small: bool = b.layout.compact
	var goal := goal_layout(b,box)
	_image(c,"goal_paper_card",box,alpha)
	var mid := box.get_center().y
	_image(c,"bridge_emblem",Rect2(Vector2(box.position.x+9,mid-goal.badge/2),Vector2.ONE*goal.badge),alpha)
	var ink := INK * Color(1,1,1,alpha)
	c.draw_line(Vector2(goal.separator,box.position.y+8),Vector2(goal.separator,box.end.y-8),Color("#936e3d")*Color(1,1,1,alpha*0.55),1,true)
	_goal_pair(c,goal.copy,"上层铺桥 · 下层留空",Vector2(goal.left,mid),Vector2(goal.heading_size,11.5 if small else 13.0),
		ink,HORIZONTAL_ALIGNMENT_LEFT)
	var right: float = (goal.separator+box.end.x)/2
	_goal_pair(c,"已安装","%d/%d" % [b.attempt.poses.size(),b.attempt.level.pieces.size()],Vector2(right,mid),
		Vector2(10.5,20) if small else Vector2(12,24),ink,HORIZONTAL_ALIGNMENT_CENTER,true)


func _goal_pair(c: CanvasItem, first: String, last: String, center: Vector2, sizes: Vector2,
		ink: Color, alignment: HorizontalAlignment, display_last := false) -> void:
	var density := Text.physical_transform(c).get_scale().y
	var top := Text.ink_bounds(_font,first,roundi(sizes.x*density)).size.y / density
	var bottom := Text.ink_bounds(_display if display_last else _font,last,roundi(sizes.y*density)).size.y / density
	var gap := 3.0
	_text(c,first,center-Vector2(0,(bottom+gap)*0.5),sizes.x,ink,false,alignment)
	_text(c,last,center+Vector2(0,(top+gap)*0.5),sizes.y,ink,display_last,alignment)


func _skip_button(c: CanvasItem, box: Rect2, alpha: float, pressed: bool) -> void:
	var center := box.get_center()+Vector2(0,1 if pressed else 0)
	var plate := Rect2(center-Vector2(box.size.x-8.0,32.0)/2,Vector2(box.size.x-8.0,32.0))
	var warm := Color("#d9b480") if pressed else Color("#ead1a4")
	PaperDialog.rounded(c,plate,warm,Color("#946a44"),16,true,alpha)
	PaperDialog.textured_round(c,plate.grow(-2),PaperDialog.PAPER,14,Color("#eee1c0",0.81*alpha))
	PaperDialog.rounded(c,plate.grow(-3),Color.TRANSPARENT,Color("#be925f",0.75),13,false,alpha)
	_text(c,"跳过",center,12.4,Color(INK,alpha))


func _paper_button(c: CanvasItem, box: Rect2, copy: String, pressed: bool, alpha: float) -> void:
	var shade := 0.87 if pressed else 1.0
	box.position.y += 1.0 if pressed else 0.0
	_shared_art.plate(c,"paper_small_button",box,0.4,Color(shade,shade,shade,alpha))
	if not copy.is_empty():
		_text(c,copy,box.get_center(),12,Color(INK,alpha))


func _hint_copy(b: Control) -> String:
	var step: Dictionary = b.hint_data
	var id: String = b.hint_piece_id()
	var layer := "下" if b.hint_target_layer() == 0 else "上"
	match str(step.get("kind", "unknown")):
		"ready_trial": return "两路已通 · 点试跑即可过关"
		"adjust":
			if b.hint == 2:
				return "先移开 %s，再看下一步" % id
			return "%s 挡住空路 · 切下层查看" % id if step.get("reason") == "blocked_lower" else "%s 占了关键格 · 先挪开它" % id
		"place":
			if b.hint == 1:
				return "先放 %s · 留意%s层空间" % [id,layer]
			if int(b.attempt.turns.get(id,-1)) == int(step.turn):
				return "把 %s 放到%s层金影处" % [id,layer]
			return "把 %s 转成金影朝向，放到%s层" % [id,layer]
	return "暂未找到下一步 · 可试跑查堵点"


func _wrap_hint(copy: String, size: float, max_width: float) -> PackedStringArray:
	var lines := PackedStringArray()
	var part := ""
	for character in copy:
		var combined := part + character
		if not part.is_empty() and Text.width(_font,combined,size,2.0) > max_width:
			# Leave punctuation with the word before it if the line has room.
			var prior := part.length()-1
			if character in "，、。；：！？" and prior > 0:
				lines.append(part.left(prior).strip_edges())
				part = part.substr(prior) + character
			else:
				lines.append(part.strip_edges())
				part = character.strip_edges()
		else:
			part = combined
	if not part.strip_edges().is_empty():
		lines.append(part.strip_edges())
	return lines


func hint_layout(b: Control) -> Dictionary:
	var box: Rect2 = b.layout.feedback
	var max_height: float = b.layout.plaque.position.y - BridgeLayout.HINT_PLAQUE_GAP - box.position.y
	var safe_box := Rect2(box.position, Vector2(box.size.x,max_height))
	var net := feedback_net(safe_box)
	var width := 60.0 if b.layout.compact else 66.0
	var left := maxf(box.position.x+28.0,net.position.x+11.0)
	var right := minf(box.end.x-28.0,net.end.x-11.0)-width
	var usable := right-left-8.0
	var point_size := 11.6 if b.layout.compact else 13.3
	var copy := _hint_copy(b)
	if not b.layout.compact and b.hint == 2 and Text.width(_font,copy,point_size,2.0) > usable:
		point_size -= 0.9
	var lines := _wrap_hint(copy,point_size,usable)
	var leading := 2.0 if b.layout.compact else 3.6
	var row_gap := point_size + leading
	while lines.size()*row_gap+12.0 > max_height and point_size > 9.5:
		point_size -= 0.5
		row_gap = point_size+leading
		lines = _wrap_hint(copy,point_size,usable)
	box.size.y = minf(max_height,maxf(box.size.y,lines.size()*row_gap+12.0))
	var center := Vector2(right+width/2,feedback_net(box).get_center().y)
	return {"box":box,"lines":lines,"text_width":usable,"text_left":left,"point_size":point_size,"row_gap":row_gap,
		"action":Rect2(center-Vector2(width,44.0)/2,Vector2(width,44.0)),
		"action_plate":Rect2(center-Vector2(width,24.0)/2,Vector2(width,24.0))}


func _feedback(c: CanvasItem,b: Control,offset: Vector2,alpha: float) -> void:
	var box: Rect2 = b.layout.feedback
	var ink := Color(INK,alpha)
	if b.hint > 0:
		var adjusted := hint_layout(b)
		box = adjusted.box
		box.position += offset
		_image(c,"feedback_paper",box,alpha)
		var lines: PackedStringArray = adjusted.lines
		var start: float = feedback_net(box).get_center().y - (lines.size()-1)*adjusted.row_gap*0.5
		for row in lines.size():
			var center_x: float = adjusted.text_left+offset.x+adjusted.text_width*0.5
			var point := Vector2(center_x,start+row*adjusted.row_gap)
			_text(c,lines[row],point,adjusted.point_size,ink)
		var action: Rect2 = adjusted.action_plate
		action.position += offset
		_paper_button(c,action,"收起" if b.hint == 2 else "看下一步",b.target("HintMore").is_pressed(),alpha)
		return
	box.position += offset
	_image(c,"feedback_paper",box,alpha)
	var center := feedback_net(box).get_center()
	if not b.feedback.is_empty():
		_text(c,b.feedback,center,12.0 if b.layout.compact else 14,ink)
	elif b.trial_guided:
		_text(c,"构件已齐 · 点试跑查看堵点",center,12.0 if b.layout.compact else 14,ink)
	elif b.teaching:
		_text(c,"点侧面或双指翻面 · 留意构件高度" if int(b.attempt.level.get("number", 1)) >= 19 else "先看两条路 · 拖入下方构件",center,12.0 if b.layout.compact else 14,ink)
	elif b.layout.compact:
		_text(c,"轻点构件表面转向",center,12,ink)
	else:
		_text(c,"轻点构件表面转向",center-Vector2(0,8),13,ink)
		_text(c,"双指翻转 · 拖空白转视角" if int(b.attempt.level.get("number", 1)) >= 19 else "拖工作台空白处转动视角",center+Vector2(0,8),11.5,ink)


func _tray(c: CanvasItem,b: Control,offset: Vector2,alpha: float) -> void:
	var tray: Rect2 = b.layout.tray
	var plaque: Rect2 = b.layout.plaque
	tray.position += offset
	plaque.position += offset
	# Keep the approved frame art and let the linen reach its opening,
	# removing the dark gutter that made the stitched rim look heavy.
	_image(c,"tray_linen_inlay",tray,alpha)
	_image(c,"tray_box_frame",tray,alpha)
	_image(c,"tray_plaque_brass",plaque,alpha)
	var copy := "待装构件 · %d 件" % b.pending().size()
	var clear := plaque_net(plaque)
	var size := 10.5 if b.layout.compact else 12.3
	_text(c,copy,clear.get_center(),size,Color(INK,alpha))
	if b.pending().is_empty():
		var empty_copy := "拖回台上构件可暂存此处" if b.trial_guided else "构件已全部上台 · 可点击试跑"
		_text(c,empty_copy,tray.get_center()+Vector2(0,4),13,Color(INK,alpha))
		if b.trial_guided and not b.motion.playing:
			var center := Vector2(b.layout.tools[2].get_center().x + offset.x, tray.end.y - 16)
			var pulse := 0.85 if b.motion.reduced_motion else 0.7 + 0.24 * sin(b.ambient * TAU / 1.8)
			c.draw_colored_polygon(PackedVector2Array([center+Vector2(-4,-2),center+Vector2(4,-2),
				center+Vector2(0,3)]), Color("#75512b", alpha * pulse))
		return
	var clip := tray_clip(b.layout)
	clip.position += offset
	var clip_points := PackedVector2Array([clip.position,Vector2(clip.end.x,clip.position.y),
		clip.end,Vector2(clip.position.x,clip.end.y)])
	var t: float = b.tray_shift
	var ids: Array = b.tray_ids(b.page)
	var silhouettes := {}
	for page_index in range(maxi(0,b.page-1),mini(b.page_count(),b.page+2)):
		var sides := tray_faces(b,page_index)
		var shift := t
		var current: bool = page_index == b.page
		if not current and not sides.is_empty():
			var next: bool = page_index > b.page
			var edge := INF if next else -INF
			for face: Dictionary in sides:
				for point: Vector2 in face.points:
					edge = minf(edge,point.x) if next else maxf(edge,point.x)
			shift += (clip.end.x-offset.x-12 if next else clip.position.x-offset.x+12)-edge
		var selected_shape: Array[PackedVector2Array] = []
		var hint_shape: Array[PackedVector2Array] = []
		for face: Dictionary in sides:
			var moved := PackedVector2Array()
			for point: Vector2 in face.points:
				moved.append(point+offset+Vector2(shift,0))
			face.points = moved
			if current and face.id == b.hint_piece_id():
				_merge_shape(hint_shape,moved)
			if current and face.id == b.selected:
				_merge_shape(selected_shape,moved)
		if not b.layout.compact:
			for edge in selected_shape:
				_selected_rim(c,edge,clip_points,alpha,false)
		for face: Dictionary in sides:
			var inside := true
			for point: Vector2 in face.points:
				inside = inside and clip.has_point(point)
			var shade: float = alpha * (1.0 if current else 0.51) * face.alpha
			if inside:
				_face(c,face,_palette(face.id),shade)
				if current:
					_expand_tray_bounds(silhouettes,face.id,face.points)
			else:
				for piece: PackedVector2Array in Geometry2D.intersect_polygons(face.points,clip_points):
					if piece.size() > 2:
						c.draw_colored_polygon(piece,Color(_palette(face.id)[face.side],shade))
						if current:
							_expand_tray_bounds(silhouettes,face.id,piece)
		for edge in selected_shape:
			# On the 35 px compact silhouette a 1 px rim leaves 3 px to the touch band.
			_selected_rim(c,edge,clip_points,alpha,true,1.0 if b.layout.compact else 2.0)
		for edge in hint_shape:
			_border(c,edge,Color("#f2c66f",alpha*b.hint_focus_strength()),2.2,false)
	for index in ids.size():
		var id: String = ids[index]
		var slot: Rect2 = b.tray_slot(index, ids.size())
		var bounds: Rect2 = silhouettes.get(id,Rect2())
		if id == b.held_id:
			var empty := slot.grow(-4)
			empty.position += offset+Vector2(t,0)
			empty = empty.intersection(clip)
			if empty.has_area():
				_border(c,PackedVector2Array([empty.position,Vector2(empty.end.x,empty.position.y),empty.end,
					Vector2(empty.position.x,empty.end.y)]),Color("#96724c",alpha),1,true)
		if bounds.has_area() and id != b.held_id:
			var font_size := _tray_letter_size(b)
			var density := Text.raster(c)
			var ink := _ink_bounds(id,font_size,density,true).size/density
			var label_at := Vector2(bounds.get_center().x,bounds.end.y+TRAY_LETTER_GAP+ink.y/2)
			var label_box := Rect2(label_at-ink/2,ink)
			var paper := clip.grow_individual(-1,0,-1,5 if b.layout.compact else 0)
			if paper.encloses(label_box):
				_text(c,id,label_at,font_size,Color(INK,alpha*b.tray_letter_alpha(id)*b.motion.entrance_tray(index).alpha),true)
	_text(c,tray_caption(b),tray_caption_rect(b).get_center()+offset,_caption_size(b),Color(Color("#664633"),alpha*b.tray_caption_alpha()))
	_page_dots(c,b,offset,alpha)
	_tray_rotation(c,b,offset,alpha)


static func _expand_tray_bounds(bounds: Dictionary,id: String,polygon: PackedVector2Array) -> void:
	var box: Rect2 = bounds.get(id,Rect2(polygon[0],Vector2.ZERO))
	for point in polygon:
		box = box.expand(point)
	bounds[id] = box


static func tray_clip(layout: Dictionary) -> Rect2:
	return BridgeLayout.tray_paper(layout).grow_individual(-5,0,-5,0)


static func tray_caption(b: Control) -> String:
	if b.pending().is_empty():
		return ""
	return "- 把构件拖到工作台上，横滑翻页 -" if b.page_count() > 1 else "- 把构件拖到工作台上 -"


static func _caption_size(b: Control) -> float:
	return 11.0 if b.layout.compact else 12.0


func tray_caption_rect(b: Control) -> Rect2:
	var paper := BridgeLayout.tray_paper(b.layout)
	var size := _ink_bounds(tray_caption(b),_caption_size(b),2.0).size/2.0
	return Rect2(Vector2(paper.get_center().x-size.x/2,paper.end.y-3.0-size.y),size)


func _merge_shape(parts: Array[PackedVector2Array], polygon: PackedVector2Array) -> void:
	var shape := polygon
	for i in range(parts.size()-1,-1,-1):
		var merged := Geometry2D.merge_polygons(parts[i],shape)
		if merged.size() == 1:
			shape = merged[0]
			parts.remove_at(i)
	parts.append(shape)


func _selected_rim(c: CanvasItem, shape: PackedVector2Array, clip: PackedVector2Array, alpha: float, copper: bool, width := 2.0) -> void:
	var edge := shape.duplicate()
	edge.append(shape[0])
	for segment in Geometry2D.intersect_polyline_with_polygon(edge,clip):
		if copper:
			c.draw_polyline(segment,Color("#df9f52",0.99*alpha),width,true)
		else:
			c.draw_polyline(segment,Color("#ebae61",0.12*alpha),6.0,true)
			c.draw_polyline(segment,Color("#f1bf79",0.22*alpha),4.0,true)


func _page_dots(c: CanvasItem,b: Control,offset: Vector2,alpha: float) -> void:
	var count: int = b.page_count()
	if count <= 1:
		return
	var paper := BridgeLayout.tray_paper(b.layout)
	var radius := 2.9 if b.layout.compact else 3.15
	for i in count:
		var at := Vector2(paper.end.x-16-(count-1-i)*10,paper.position.y+9)+offset
		var current: bool = i == b.page
		c.draw_circle(at+Vector2(0,1),radius,Color("#583b25",0.42*alpha),true,-1,true)
		c.draw_circle(at,radius,Color("#9c6637",alpha),true,-1,true)
		c.draw_circle(at,radius-0.72,Color("#28534e" if current else "#edca93",alpha),true,-1,true)
		c.draw_circle(at+Vector2(-0.7,-0.8),0.66,Color("#f7d39c",alpha),true,-1,true)


func _tray_rotation(c: CanvasItem,b: Control,offset: Vector2,alpha: float) -> void:
	if b.selected.is_empty() or not b.rotate_rect().has_area() or b.rotate_alpha <= 0 or not b.held_id.is_empty():
		return
	var d: float = b.layout.rotate_d
	var center := Vector2(b.rotate_rect().get_center().x,b.layout.rotate_y)+offset
	var a: float = alpha*b.rotate_alpha
	var split: float = clampf(b.split_alpha,0.0,1.0)
	var main_width := lerpf(d,44.0,split)
	var extra_width := (38.0 if b.layout.compact else 42.0)*split
	var leftward: bool = center.x > b.layout.tray.get_center().x+offset.x
	var box := Rect2(center-Vector2(main_width/2,d/2),Vector2(main_width+extra_width,d))
	if leftward:
		box.position.x -= extra_width
	var shape := _rotation_shape(box,center.x)
	var shadow := shape.duplicate()
	for i in shadow.size():
		shadow[i].y += 1.1
	c.draw_colored_polygon(shadow,Color("#39271b",0.12*a))
	c.draw_colored_polygon(shape,Color("#2e5954",a))
	var divider := center.x+(-main_width/2 if leftward else main_width/2)
	var secondary := Rect2(box.position,Vector2(extra_width,d)) if leftward else Rect2(Vector2(divider,box.position.y),Vector2(extra_width,d))
	var main := Rect2(center-Vector2(main_width/2,d/2+3.0),Vector2(main_width,d+3.0))
	if split > 0.0:
		_rotation_fill(c,shape,secondary,Color("#244b47",a*split))
	if b.target("Rotate").is_pressed():
		_rotation_fill(c,shape,main,Color("#102f2d",0.40*a))
	if b.target("Straighten").is_pressed():
		_rotation_fill(c,shape,secondary,Color("#102f2d",0.40*a*split))
	var edge := shape.duplicate()
	edge.append(shape[0])
	c.draw_polyline(edge,Color("#b39160",a),1.0,true)
	if split > 0.0:
		var seam := PackedVector2Array([Vector2(divider,box.position.y+3),Vector2(divider,box.end.y-3)])
		for part in Geometry2D.intersect_polyline_with_polygon(seam,shape):
			c.draw_polyline(part,Color("#b39160",0.65*a*split),0.8,true)
	_rotation_mark(c,center+Vector2(0,1 if b.target("Rotate").is_pressed() else 0),b.layout.compact,a)
	if split > 0.0:
		var at := secondary.get_center()+Vector2(0,1 if b.target("Straighten").is_pressed() else 0)
		# The label enters only once the growing secondary face can contain it.
		_text(c,"转正",at,11.0 if b.layout.compact else 12.0,Color(IVORY,a*smoothstep(0.75,1.0,split)))


static func _rotation_shape(box: Rect2,notch_x: float) -> PackedVector2Array:
	var radius := box.size.y/2.0
	var points := PackedVector2Array()
	for side in 2:
		var at := Vector2(box.end.x-radius if side == 0 else box.position.x+radius,box.get_center().y)
		for step in 25:
			var angle := -PI/2+PI*side+PI*step/24.0
			points.append(at+Vector2.from_angle(angle)*radius)
	var notch := PackedVector2Array([Vector2(notch_x-3,box.position.y+2),
		Vector2(notch_x,box.position.y-3),Vector2(notch_x+3,box.position.y+2)])
	return Geometry2D.merge_polygons(points,notch)[0]


static func _rotation_fill(c: CanvasItem,shape: PackedVector2Array,box: Rect2,tint: Color) -> void:
	for part in Geometry2D.intersect_polygons(shape,_rect_points(box)):
		c.draw_colored_polygon(part,tint)


func _rotation_mark(c: CanvasItem,center: Vector2,compact: bool,alpha: float) -> void:
	var radius := 5.1 if compact else 5.8
	var front := 0.23
	var tip := Vector2.from_angle(front)*radius
	var tangent := Vector2.from_angle(front+PI/2)
	var base := tip-tangent*3.4
	var arrow := PackedVector2Array([tip+tangent,base+tangent.orthogonal()*2.2,base-tangent.orthogonal()*2.2])
	var arc := PackedVector2Array()
	for step in 26:
		arc.append(Vector2.from_angle(lerpf(-PI*1.13,front,step/25.0))*radius)
	var bounds := Rect2(arc[0],Vector2.ZERO)
	for point in arc:
		bounds = bounds.expand(point)
	for point in arrow:
		bounds = bounds.expand(point)
	var size := 7.7 if compact else 8.6
	var density := Text.physical_transform(c).get_scale().y
	var letter_height := _ink_bounds("90°",size,density).size.y/density
	var gap := 1.8
	var total := bounds.size.y+gap+letter_height
	var icon_at := center-Vector2(bounds.get_center().x,total/2+bounds.position.y)
	for i in arc.size():
		arc[i] += icon_at
	for i in arrow.size():
		arrow[i] += icon_at
	var ink := Color(IVORY,alpha)
	c.draw_polyline(arc,ink,1.35,true)
	c.draw_colored_polygon(arrow,ink)
	var outline := arrow.duplicate()
	outline.append(arrow[0])
	c.draw_polyline(outline,ink,0.5,true)
	_text(c,"90°",center+Vector2(0,(total-letter_height)/2),size,ink)


func _tools(c: CanvasItem,b: Control,offset: Vector2,alpha: float) -> void:
	var bar: Rect2 = b.layout.bar
	bar.position += offset
	_image(c,"leather-base",bar,alpha)
	var labels := ["撤销","提示","试跑"]
	var keys := ["Undo","Hint","Trial"]
	var icons := ["tool-undo","tool-hint","trial_triangle"]
	for i in 3:
		var region: Rect2 = b.layout.tools[i]
		region.position += offset
		# Fit the visible button above the bottom seam, within the existing
		# touch target that keeps clearance from the tray rotation controls.
		var center := Vector2(region.get_center().x,bar.get_center().y)
		var face_size := Vector2(region.size.x,40.0)
		var face := Rect2(center-face_size/2,face_size)
		var key := "leather-tool"
		var focus: bool = i == 2 and (b.trial_guided or b.trial_hint_focus()) and not b.motion.playing and not b.attempt.completed
		if focus:
			key = "return_teal_idle"
			if b.assembly_time >= 0.0 and not b.motion.reduced_motion:
				var scale := 1.0 + 0.07 * sin(PI * clampf(b.assembly_time / 0.36, 0.0, 1.0))
				face = Rect2(center - face_size * scale / 2.0, face_size * scale)
		if focus and b.target(keys[i]).is_pressed():
			key = "return_teal_pressed"
		elif b.target(keys[i]).is_pressed():
			key += "-pressed"
		elif i == 0 and b.attempt.history.is_empty():
			key += "-disabled"
		_image(c,key,face,alpha)
		if focus:
			var pulse := 0.74 if b.motion.reduced_motion else 0.63 + 0.28 * sin(b.ambient * TAU / 1.8)
			var rim := StyleBoxFlat.new()
			rim.draw_center = false
			rim.border_color = Color("#ffc76d", pulse * alpha)
			rim.set_corner_radius_all(roundi(face.size.y * 0.5))
			rim.set_border_width_all(1)
			rim.corner_detail = 12
			c.draw_style_box(rim,face.grow(-1))
		var disabled: bool = i == 0 and b.attempt.history.is_empty()
		_tool_label(c,icons[i],labels[i],center,14.0 if b.layout.compact else 16.0,
			[13.5,16.5,14.0][i]*(1.0 if b.layout.compact else 1.07),alpha,disabled)


func _tool_label(c: CanvasItem, icon: String, copy: String, center: Vector2, size: float,
		height: float, opacity: float, disabled: bool) -> void:
	var texture := _tex(icon)
	if not _icon_bounds.has(icon):
		var image := texture.get_image()
		var measured := Rect2i()
		for y in image.get_height():
			for x in image.get_width():
				if image.get_pixel(x,y).a >= 0.5:
					var pixel := Rect2i(x,y,1,1)
					measured = measured.merge(pixel) if measured.has_area() else pixel
		_icon_bounds[icon] = Rect2(measured)
	var cut: Rect2 = _icon_bounds[icon]
	var density := Text.raster(c)
	var ink := _ink_bounds(copy,size,density)
	var icon_size := cut.size*(height/cut.size.y)
	var gap := 6.0
	var start := center.x-(icon_size.x+gap+ink.size.x/density)*0.5
	var image_box := Rect2(Vector2(start,center.y-icon_size.y/2),icon_size)
	c.draw_texture_rect_region(texture,image_box,cut,Color(1,1,1,opacity*(0.5 if disabled else 1.0)))
	var text_left := Vector2(image_box.end.x+gap,center.y)
	_text(c,copy,text_left,size,Color(Color("#c4b7a6") if disabled else IVORY,opacity),
		false,HORIZONTAL_ALIGNMENT_LEFT)


func _receipt(c: CanvasItem,b: Control) -> void:
	var card: Rect2 = b.layout.receipt
	var motion: Node = b.motion
	card = Rect2(card.get_center()-card.size*motion.receipt_scale/2,card.size*motion.receipt_scale)
	card.position.y += motion.receipt_bounce
	var alpha: float = motion.receipt_alpha
	if alpha > 0.0:
		PaperDialog.surface(c,card,alpha)
		var text_center := card.get_center()+Vector2(-12 if b.layout.compact else -15,0)
		_text(c,"立交已通行",text_center-Vector2(0,14 if b.layout.compact else 16),22 if b.layout.compact else 27,Color(INK,alpha))
		_text(c,"保存未成功，请再点按钮重试" if not b.attempt.save_ok else "✓ 上层通 · ✓ 下层通 · ✓ 构件齐",text_center+Vector2(0,17 if b.layout.compact else 20),
			11.6 if b.layout.compact else 13.5,Color("#365e4f",alpha))
		motion.paint_seal(c,card.position+Vector2(card.size.x-39.0,29.0 if b.layout.compact else 35.0),
			46.0 if b.layout.compact else 56.0)
	var button: Rect2 = b.layout.return
	var a: float = motion.return_alpha
	_image(c,"return_teal_pressed" if b.target("Return").is_pressed() else "return_teal_idle",button,a)
	_text(c,b.return_label(),button.get_center(),16 if b.layout.compact else 19,IVORY*Color(1,1,1,a))


func _pending_save(c: CanvasItem,b: Control) -> void:
	var card: Rect2 = b.layout.receipt
	PaperDialog.surface(c,card,1.0)
	_text(c,"通关待保存",card.get_center()-Vector2(0,14 if b.layout.compact else 16),
		22 if b.layout.compact else 27,INK)
	_text(c,"保存未成功，请重试",card.get_center()+Vector2(0,17 if b.layout.compact else 20),
		11.6 if b.layout.compact else 13.5,Color("#365e4f"))
	var button: Rect2 = b.layout.return
	_image(c,"return_teal_pressed" if b.target("RetrySave").is_pressed() else "return_teal_idle",button,1.0)
	_text(c,"重试保存",button.get_center(),16 if b.layout.compact else 19,IVORY)
