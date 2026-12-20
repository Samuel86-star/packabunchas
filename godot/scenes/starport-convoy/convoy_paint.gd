extends RefCounted

const Text := preload("res://shared/canvas_text.gd")
const GestureMark := preload("res://shared/gesture_paint.gd")
const Nav := preload("res://shared/route_nav_keys.gd")
const Backdrop := preload("res://shared/workshop_backdrop.gd")
const NinePatch := preload("res://shared/nine_patch.gd")
const INK := Color("#422819")
const CREAM := Color("#f5e0b7")
const PORT_RADIUS := 1.35
const SIGN_WHITE := Color("#f3edda")
const SIGN_TEAL := Color("#294b45")
const PAPER_EDGE := Color("#a98b5c")
const ERROR := Color("#d8795b")
const BRICK_INK := Color("#884432")
const ORDER_GOLD := Color("#f2cf7e")
const ORDER_BRONZE := Color("#8f561c")
const DIZZY_STAR_RADIUS := .085 # Fraction of a cell at the front of the orbit.
const DIZZY_HEAD := {"a": Vector2(-.13, -.60), "b": Vector2(0, -.41), "c": Vector2(.13, -.60)}
const GREEN := Color("#547952")
const PLAY := "res://assets/convoy-play/"
const CHART := "res://assets/chart-play/"
const SIGNAL := "res://assets/signal-play/"
const PATCH_KEYS := {"return": "return_teal_idle", "return_pressed": "return_teal_pressed"}
const SHARED := {
	"paper": CHART + "goal_paper_card.png",
	"return": CHART + "return_teal_idle.png",
	"return_pressed": CHART + "return_teal_pressed.png",
	"glow": CHART + "chart_star_glow.png", "sparkle": CHART + "chart_sparkle.png",
	"leather": SIGNAL + "leather-base.png",
	"key": SIGNAL + "leather-tool-disabled.png",
	"undo": SIGNAL + "tool-undo.png", "hint": SIGNAL + "tool-hint.png",
	"lantern": "res://assets/packing-play/leather.png",
	"steam": "res://assets/bridge-play/bridge_steam_puff.png",
}
const SIDES := [Vector2.UP, Vector2.RIGHT, Vector2.DOWN, Vector2.LEFT]
const PORTS := {"N": Vector2.UP, "E": Vector2.RIGHT, "S": Vector2.DOWN, "W": Vector2.LEFT}
const PARTNER_INK := {"a": Color("#356353"), "b": Color("#924c35"), "c": Color("#735783")}
const CARTS := {"a": "mint", "b": "coral", "c": "nebula"}

var _textures: Dictionary = {}
var _bounds: Dictionary = {}
var _marks: Dictionary = {}
var _headline: Font
var _font: FontVariation
var _placement := Transform2D.IDENTITY
var _physical_override := Transform2D.IDENTITY
var _has_physical_override := false
var _route_light_key: Array = []
var _route_light_cache: Array = []
var _cart_rail_paths: Dictionary = {}
var _rail_geometry_cache: Dictionary = {}
var _ghost_batch_active := false
var _ghost_batch_alpha := 0.0
var _ghost_batch_segments := PackedVector2Array()
var _ghost_batch_ports := PackedVector2Array()
var _disc_geometry: Dictionary = {}
var _solid_batch_active := false
var _solid_batch_alpha := 0.0
var _solid_batch_power := 0.0
var _solid_wood_edge := PackedVector2Array()
var _solid_wood := PackedVector2Array()
var _solid_highlight := PackedVector2Array()
var _solid_dark := PackedVector2Array()
var _solid_flank := PackedVector2Array()
var _solid_metal := PackedVector2Array()
var _cell_point_key: Array = []
var _cell_point_cache: Dictionary = {}
var _failure_geometry_key: Array = []
var _failure_cycles: Array = []
var _failure_barriers: Array = []
var _dynamic_atlas_viewport: SubViewport
var _dynamic_atlas_key: Array = []
var _dynamic_atlas_tiles: Array = []
var _dynamic_atlas_regions: Dictionary = {}
var _dynamic_atlas_tile := 0.0
var _dynamic_atlas_columns := 4
var _dynamic_atlas_scale := Vector2.ONE
var _dynamic_atlas_cart_diameter := 0.0
var _dynamic_atlas_serial := 0
var _dynamic_atlas_ready := false
var _pill_style := StyleBoxFlat.new()
var _foil := GradientTexture1D.new()


func _init() -> void:
	var body_source := preload("res://assets/star-journal.ttf") as FontFile
	var display_source := preload("res://assets/storybook-display.ttf") as FontFile
	var body := body_source if WechatPlatform.is_wechat() else body_source.duplicate() as FontFile
	var display := display_source if WechatPlatform.is_wechat() else display_source.duplicate() as FontFile
	for face in [body, display]:
		face.generate_mipmaps = false
		face.oversampling = 1.0
	display.fallbacks = [body]
	_headline = display
	_font = FontVariation.new()
	_font.base_font = body
	_font.variation_embolden = 0.28
	var feather := Gradient.new()
	feather.offsets = PackedFloat32Array([0, .22, .5, .78, 1])
	feather.colors = PackedColorArray([Color("#fff8df00"), Color("#fff8df19"), Color("#fff8df90"), Color("#fff8df19"), Color("#fff8df00")])
	_foil.gradient = feather
	_foil.width = 64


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
		if key == "leather":
			region = region.grow_individual(-1, 0, -1, 0)
		if PATCH_KEYS.has(key):
			NinePatch.scaled(c, tex, box, NinePatch.chart_margins(PATCH_KEYS[key]), 0.5, color, region)
		elif key == "leather":
			var cap := minf(box.size.x / region.size.x, box.size.y / region.size.y)
			NinePatch.scaled(c, tex, box, Vector4.ONE * 28.0, cap, color, region)
		else:
			c.draw_texture_rect_region(tex, box, region, color)


func _dynamic_atlas_fixture_key(fixture: Dictionary) -> String:
	var inputs: Array = fixture.inputs.duplicate()
	inputs.sort()
	return "+".join(PackedStringArray(inputs)) + ">" + str(fixture.output)


func dynamic_atlas_serial() -> int:
	return _dynamic_atlas_serial


func dynamic_atlas_ready() -> bool:
	return _dynamic_atlas_ready


func complete_dynamic_atlas() -> void:
	if _dynamic_atlas_viewport != null:
		_dynamic_atlas_ready = true


func invalidate_dynamic_atlas() -> void:
	_dynamic_atlas_ready = false
	_dynamic_atlas_viewport = null
	_dynamic_atlas_key.clear()
	_dynamic_atlas_tiles.clear()
	_dynamic_atlas_regions.clear()
	_rail_geometry_cache.clear()
	_ghost_batch_active = false
	_ghost_batch_segments.clear()
	_ghost_batch_ports.clear()
	_solid_batch_active = false
	_solid_wood_edge.clear()
	_solid_wood.clear()
	_solid_highlight.clear()
	_solid_dark.clear()
	_solid_flank.clear()
	_solid_metal.clear()
	_dynamic_atlas_serial += 1


func prepare_dynamic_atlas(b: Control, viewport: SubViewport, physical_scale: Vector2) -> void:
	var cell := float(b.layout.cell)
	var fixtures: Dictionary = {}
	for fixture: Dictionary in b.attempt.level.junctions.values():
		fixtures[_dynamic_atlas_fixture_key(fixture)] = fixture
	var fixture_keys := fixtures.keys()
	fixture_keys.sort()
	var cart_ids: Array = []
	for ship: Dictionary in b.attempt.level.ships:
		if str(ship.id) not in cart_ids:
			cart_ids.append(str(ship.id))
	cart_ids.sort()
	var key := ["minimal-v1", cell, physical_scale, fixture_keys, cart_ids]
	if _dynamic_atlas_viewport == viewport and _dynamic_atlas_key == key:
		return
	_dynamic_atlas_viewport = viewport
	_dynamic_atlas_key = key
	_dynamic_atlas_ready = false
	_dynamic_atlas_tiles.clear()
	_dynamic_atlas_regions.clear()
	_dynamic_atlas_tile = cell + 8.0
	_dynamic_atlas_cart_diameter = cell * 0.93
	for id in cart_ids:
		_dynamic_atlas_tiles.append({"kind": "cart", "key": "cart:%s:normal" % id, "id": id, "state": "normal"})
	for fixture_key: String in fixtures:
		for part in ["base", "icon"]:
			_dynamic_atlas_tiles.append({"kind": "junction_" + part,
				"key": "junction:%s:%s" % [fixture_key, part], "fixture": fixtures[fixture_key]})
	_dynamic_atlas_tiles.append({"kind": "gate", "key": "gate"})
	var columns := mini(4, maxi(1, _dynamic_atlas_tiles.size()))
	_dynamic_atlas_columns = columns
	var rows := maxi(1, ceili(_dynamic_atlas_tiles.size() / float(columns)))
	var tile_pixels := Vector2i(maxi(1, ceili(_dynamic_atlas_tile * physical_scale.x)),
		maxi(1, ceili(_dynamic_atlas_tile * physical_scale.y)))
	for index in _dynamic_atlas_tiles.size():
		var column := index % columns
		var row := index / columns
		_dynamic_atlas_regions[_dynamic_atlas_tiles[index].key] = Rect2(
			Vector2(column * tile_pixels.x, row * tile_pixels.y), Vector2(tile_pixels))
	viewport.size = Vector2i(columns * tile_pixels.x, rows * tile_pixels.y)
	_dynamic_atlas_scale = Vector2(tile_pixels) / _dynamic_atlas_tile
	viewport.canvas_transform = Transform2D(0.0, _dynamic_atlas_scale, 0.0, Vector2.ZERO)
	b._dynamic_atlas_layer.size = Vector2(columns * _dynamic_atlas_tile, rows * _dynamic_atlas_tile)
	viewport.render_target_update_mode = SubViewport.UPDATE_ONCE
	b._dynamic_atlas_layer.queue_redraw()
	_dynamic_atlas_serial += 1
	b._queue_local_cache_disable("dynamic_atlas", _dynamic_atlas_serial, viewport, b._board_static_view)


func paint_dynamic_atlas(c: CanvasItem, b: Control) -> void:
	_placement = Transform2D.IDENTITY
	_physical_override = Transform2D(0.0, _dynamic_atlas_scale, 0.0, Vector2.ZERO)
	_has_physical_override = true
	var cell := _dynamic_atlas_cart_diameter / 0.93
	for index in _dynamic_atlas_tiles.size():
		var tile: Dictionary = _dynamic_atlas_tiles[index]
		var at := Vector2(index % _dynamic_atlas_columns, index / _dynamic_atlas_columns) * _dynamic_atlas_tile + Vector2.ONE * _dynamic_atlas_tile * 0.5
		_placement = Transform2D.IDENTITY
		c.draw_set_transform_matrix(_placement)
		match tile.kind:
			"cart":
				_cart_direct(c, tile.id, at, _dynamic_atlas_cart_diameter,
					tile.state == "happy", 1.0, 6.0, 1.0 if tile.state == "oops" else 0.0)
			"junction_base":
				_junction_rails(c, at, tile.fixture, cell, 0.0)
			"junction_icon":
				_junction_icon(c, at, tile.fixture, cell)
			"gate":
				_gate_direct(c, at, cell, false, 0.0, 0.0, true)
	_placement = Transform2D.IDENTITY
	_has_physical_override = false
	c.draw_set_transform_matrix(_placement)


func _dynamic_atlas_draw(c: CanvasItem, key: String, at: Vector2, alpha := 1.0, icon_scale := 1.0) -> void:
	if not _dynamic_atlas_ready or not _dynamic_atlas_regions.has(key) or alpha <= 0.0:
		return
	var side := _dynamic_atlas_tile * icon_scale
	c.draw_texture_rect_region(_dynamic_atlas_viewport.get_texture(), _box(at, side, side),
		_dynamic_atlas_regions[key], Color(1.0, 1.0, 1.0, alpha))


func measure(c: CanvasItem, copy: String, point_size: float, center: Vector2, face: Font = null) -> Dictionary:
	if face == null:
		face = _font
	var device := _physical_override if _has_physical_override else Text.physical_transform(c)
	var sampling := maxf(1.0, 2.0 / device.get_scale().abs().x)
	var raster := Transform2D.IDENTITY.scaled(Vector2.ONE * sampling) * device
	var physical := raster * _placement
	var scale := physical.get_scale().abs()
	var pixels := maxi(1, roundi(point_size * scale.x))
	var key := "%s|%d|%d" % [copy, pixels, face.get_instance_id()]
	if not _bounds.has(key):
		_bounds[key] = Text.ink_bounds(face, copy, pixels)
	var ink: Rect2 = _bounds[key]
	var requested := physical * center
	var origin := ((requested - ink.get_center()) / sampling).round() * sampling
	return {"pixels": pixels, "center": center, "physical": physical, "raster": raster, "ink": ink,
		"baseline": physical.affine_inverse() * origin,
		"delta": (origin + ink.get_center() - requested) / scale}


func words(c: CanvasItem, copy: String, center: Vector2, point_size: float,
		color: Color, alpha := 1.0, mark := "", face: Font = null) -> void:
	if copy.is_empty() or alpha <= 0.0:
		return
	if face == null:
		face = _font
	var run := measure(c, copy, point_size, center, face)
	color.a *= alpha
	if not is_zero_approx(_placement.get_rotation()):
		# During the tiny brake tilt, keep the glyph in the same body frame as its plate.
		var density: float = run.physical.get_scale().abs().x
		c.draw_set_transform_matrix(_placement * Transform2D(0.0,Vector2.ONE/density,0.0,center))
		c.draw_string(face,-run.ink.get_center(),copy,HORIZONTAL_ALIGNMENT_LEFT,-1,run.pixels,color)
	else:
		Text.draw_pixel_aligned(c, face, copy, _placement * run.baseline, run.pixels, color, run.raster)
	c.draw_set_transform_matrix(_placement)
	if not mark.is_empty():
		_marks[mark] = {"copy":copy, "target": center, "delta":run.delta, "ink":run.ink.size}


func measurements() -> Dictionary:
	return _marks.duplicate(true)


static func intro_pose(time: float) -> Dictionary:
	var title := smoothstep(0.0, .18, time)
	var fixture := clampf((time-.02)/.18, 0.0, 1.0)
	var remaining := fixture-1.0
	# A small overshoot returns to the original center and size at 200 ms.
	var spring := 1.0 + 2.2*pow(remaining,3) + 1.2*pow(remaining,2)
	return {"title_alpha": title, "title_offset": 4.0*(1.0-title),
		"fixture_scale": lerpf(.90,1.0,spring),
		"sheen": (time-.04)/.38 if time >= .04 and time <= .42 else -1.0}


static func intro_cart_pose(time: float, id: String, home: Vector2, cell: float, canvas: Rect2) -> Dictionary:
	var start := .06 * float("abc".find(id)+1)
	var progress := clampf((time-start)/.22,0.0,1.0)
	var remaining := 1.0-progress
	# A restrained ease-out-back drops just under a quarter pixel past the seat.
	var lift := 8.0 * remaining*remaining * (1.8*remaining - .8)
	var at := home-Vector2(0,lift)
	var half := Vector2.ONE*cell*.93*.5
	# Edge-row cars keep their original size and landing position. Their available
	# headroom limits the lift instead of letting the sprite cross the copper rim.
	at = at.clamp(canvas.position+half,canvas.end-half)
	return {"alpha":smoothstep(0.0,1.0,progress),"offset":at-home,"at":at,"home":home,
		"bounds":Rect2(at-half,half*2.0)}


func _tone(color: Color, alpha: float) -> Color:
	color.a *= alpha
	return color


func _pill(c: CanvasItem, rect: Rect2, fill: Color, edge: Color, radius: int, width := 1) -> void:
	_pill_style.bg_color = fill
	_pill_style.border_color = edge
	_pill_style.set_border_width_all(width)
	_pill_style.set_corner_radius_all(radius)
	c.draw_style_box(_pill_style, rect)


func _paper_face(c: CanvasItem, card: Rect2, alpha: float) -> void:
	# Sample only the existing blank paper fibre: the inflated gold rim is excluded.
	_pill(c, Rect2(card.position + Vector2(0, 1.5), card.size), _tone(Color("#29231e3d"), alpha), Color.TRANSPARENT, 4, 0)
	_pill(c, card, _tone(Color("#eee5ce"), alpha), _tone(PAPER_EDGE, alpha), 4, 1)
	var inner := card.grow(-2.0)
	var paper := texture("paper")
	if paper != null:
		c.draw_texture_rect_region(paper, inner, Rect2(38, 34, 624, 52), _tone(Color.WHITE, alpha))
	# A matte cream wash leaves the source's fine fibres visible without its amber bloom.
	c.draw_rect(inner, _tone(Color("#f0ecdd"), alpha * .68))


func _station_sign(c: CanvasItem, card: Rect2, alpha: float) -> void:
	_paper_face(c, card, alpha)
	var upper := Rect2(card.position + Vector2(1, 1), Vector2(card.size.x - 2, card.size.y * .5 - 1))
	_pill(c, upper, _tone(SIGN_TEAL, alpha), Color.TRANSPARENT, 3, 0)
	c.draw_rect(Rect2(upper.position + Vector2(0, 3), Vector2(upper.size.x, upper.size.y - 3)), _tone(SIGN_TEAL, alpha))
	# Subtle leather grain lends the painted sign a tactile surface; no luminous bevel.
	var grain := texture("leather")
	if grain != null:
		c.draw_texture_rect_region(grain, upper.grow(-2), Rect2(40, 32, 430, 92), _tone(Color("#6c867c"), alpha * .12))
	c.draw_line(Vector2(card.position.x + 1, card.get_center().y), Vector2(card.end.x - 1, card.get_center().y), _tone(PAPER_EDGE, alpha), 1.0, true)


func _tool_skin(c: CanvasItem, box: Rect2, muted: bool, down: bool, alpha: float) -> void:
	# Both secondary actions use one quiet stitched leather face in every semantic state.
	var tint := Color("#d4d6ce")
	if down:
		tint = Color("#aaa99c")
	image(c, "key", box, alpha, tint)
	if muted:
		_pill(c, box.grow(-4), _tone(Color("#777166"), alpha * .48), Color.TRANSPARENT, 8, 0)


func hint_lamp_center(b: Control) -> Vector2:
	var core: Rect2 = b.target("Hint")._core
	var size := 15.0 if b.layout.compact else 16.0
	var width := _text_width(b._footer_layer, "提示", size)
	return core.get_center() - Vector2((width + GestureMark.INLINE_GAP) * 0.5, 0) + GestureMark.INLINE_OFFSET


func hint_label_rect(b: Control) -> Rect2:
	var core: Rect2 = b.target("Hint")._core
	var size := 15.0 if b.layout.compact else 16.0
	var symbol := 15.0 if b.layout.compact else 17.0
	var center := core.get_center() + Vector2((symbol + GestureMark.INLINE_GAP) * 0.5, 0) + GestureMark.INLINE_OFFSET
	var run := measure(b._footer_layer, "提示", size, center)
	var logical: Vector2 = run.ink.size / run.physical.get_scale().abs()
	return Rect2(center + run.delta - logical * 0.5, logical)


func lantern(c: CanvasItem, at: Vector2, tint: Color, compact: bool) -> void:
	var extent := Vector2(13.5, 16.5) if compact else Vector2(17, 20)
	var tex := texture("lantern")
	if tex != null:
		c.draw_texture_rect_region(tex, Rect2(at - extent * 0.5, extent), Rect2(224, 240, 64, 91), tint)


func background(c: CanvasItem, b: Control) -> void:
	var rect := Rect2(Vector2.ZERO, b.layout.view)
	var tex := texture("convoy_yard_workshop")
	if tex == null or tex.has_alpha():
		c.draw_rect(rect, Color("#3b383a"))
	if tex == null:
		return
	var source := Rect2(0, 278, 1440, 2560) if b.layout.compact else Rect2(0, 0, 1440, 3116)
	c.draw_texture_rect_region(tex, rect, Backdrop.region(source, tex))


func background_effects(c: CanvasItem, b: Control) -> void:
	var rect := Rect2(Vector2.ZERO, b.layout.view)
	var tex := texture("convoy_yard_workshop")
	if tex == null:
		return
	var source := Rect2(0, 278, 1440, 2560) if b.layout.compact else Rect2(0, 0, 1440, 3116)
	var energy: float = b.motion.electrify()
	var water := texture("convoy_water_shimmer")
	var lamp := texture("convoy_lantern_glow")
	if water != null:
		var drift := sin(b.ambient * TAU / 5.0) * 2.2
		c.draw_texture_rect_region(water, Rect2(Vector2(drift, 0), rect.size), Backdrop.region(source, water), Color(1,1,1,0.45 + 0.3 * energy))
	if lamp != null:
		var strength := 0.89 + 0.07 * sin(b.ambient * TAU / 6.6) + 0.1 * energy
		c.draw_texture_rect_region(lamp, rect, Backdrop.region(source, lamp), Color(1,1,1,strength))


func _rivets(c: CanvasItem, at: Vector2, radius: float, alpha := 1.0) -> void:
	_draw_discs(c, PackedVector2Array([at + Vector2(0, .6)]), radius + .55, _tone(Color("#634321"), alpha))
	_draw_discs(c, PackedVector2Array([at]), radius, _tone(Color("#b48144"), alpha))
	_draw_discs(c, PackedVector2Array([at - Vector2(.6, .6)]), radius * .51, _tone(Color("#e5bf79"), alpha))


func _well(c: CanvasItem, b: Control) -> void:
	var well: Rect2 = b.layout.well
	var mat: Rect2 = well.grow(-float(b.layout.rim))
	var grid: Rect2 = b.layout.grid
	var step: float = b.layout.cell
	_pill(c, Rect2(well.position + Vector2(0,2), well.size), Color("#241c1f8a"), Color.TRANSPARENT, 4, 0)
	_pill(c, well, Color("#c1a170"), Color("#81603c"), 3, 1)
	image(c, "convoy_board_stone", mat)
	c.draw_rect(mat, Color("#182e3291"))
	if mat.size.y > grid.size.y + 1:
		for y in [grid.position.y, grid.end.y]:
			var sign_y := -1 if y == grid.position.y else 1
			c.draw_line(Vector2(grid.position.x, y + sign_y*2), Vector2(grid.end.x,y + sign_y*2), Color("#ad9e737c"), 0.8, true)
			for i in range(1, int(b.attempt.level.w)*4):
				var pos := Vector2(grid.position.x + i*step/4.0, y+sign_y*4)
				c.draw_line(pos, pos+Vector2(0,sign_y*(4.0 if i%4==2 else 2.0)), Color("#89937c91"), .8, true)
		for corner in [Vector2(-1,-1),Vector2(1,-1),Vector2(-1,1),Vector2(1,1)]:
			var pos: Vector2 = mat.get_center()+corner*(mat.size*.5-Vector2(9,10))
			c.draw_line(pos,pos-Vector2(corner.x*15,0),Color("#a9a38266"),1,true)
			c.draw_line(pos,pos-Vector2(0,corner.y*5),Color("#a9a38266"),1,true)
	image(c, "convoy_board_stone", grid)
	c.draw_rect(grid, Color("#57716880"))
	for x in range(int(b.attempt.level.w)+1):
		var px := grid.position.x+x*step
		c.draw_line(Vector2(px,grid.position.y), Vector2(px,grid.end.y), Color("#afbaa382"),.85,true)
	for y in range(int(b.attempt.level.h)+1):
		var py := grid.position.y+y*step
		c.draw_line(Vector2(grid.position.x,py),Vector2(grid.end.x,py),Color("#afbaa382"),.85,true)
	var inset: float = b.layout.rim * .5
	for x in [well.position.x+inset,well.end.x-inset]:
		for y in [well.position.y+inset,well.end.y-inset]:
			_rivets(c,Vector2(x,y),inset*.56)


func _screen_point(b: Control, key: String) -> Vector2:
	var layout_key := [b.layout.grid, b.layout.cell]
	if _cell_point_key != layout_key:
		_cell_point_key = layout_key
		_cell_point_cache.clear()
	if not _cell_point_cache.has(key):
		var pair := key.split(",", true, 2)
		_cell_point_cache[key] = b.cell_center(Vector2i(pair[0].to_int(), pair[1].to_int()))
	return _cell_point_cache[key]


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
	var mask := 0
	for dir in dirs:
		mask |= 1 << SIDES.find(dir)
	_rails_mask(c, at, mask, cell, fixed, ghost, power, alpha)


func _rail_geometry(cell: float, mask: int) -> Dictionary:
	if not _rail_geometry_cache.has(cell):
		_rail_geometry_cache[cell] = {}
	var by_mask: Dictionary = _rail_geometry_cache[cell]
	if by_mask.has(mask):
		return by_mask[mask]
	var dirs := _sides(mask)
	if dirs.is_empty():
		return {}
	var half := cell / 2.0
	var gauge := cell * 0.082
	var center := _rail_path(Vector2.ZERO, dirs, half, 0.0)
	var rails: Array = [_rail_path(Vector2.ZERO, dirs, half, -gauge),
		_rail_path(Vector2.ZERO, dirs, half, gauge)]
	var wood_edge := PackedVector2Array()
	var wood := PackedVector2Array()
	var highlight := PackedVector2Array()
	var dots := PackedVector2Array()
	var length := center[0].distance_to(center[-1]) if center.size() == 2 else PI * half / 2.0
	var count := maxi(1, roundi(length / (cell * 0.25)))
	for i in count:
		var fraction := (float(i) + 0.5) / count
		var p: Vector2
		var tangent: Vector2
		if dirs.size() == 2 and dirs[0] != -dirs[1]:
			var angle := fraction * PI / 2.0
			var radial := dirs[1] * cos(angle) + dirs[0] * sin(angle)
			p = (dirs[0] + dirs[1] - radial) * half
			tangent = dirs[1] * sin(angle) - dirs[0] * cos(angle)
		else:
			p = center[0].lerp(center[-1], fraction)
			tangent = (center[-1] - center[0]).normalized()
		var normal := tangent.orthogonal()
		var left := p - normal * gauge * 1.28
		var right := p + normal * gauge * 1.28
		wood_edge.append(left + tangent * 0.55)
		wood_edge.append(right + tangent * 0.55)
		wood.append(left)
		wood.append(right)
		highlight.append(left - tangent * 0.63)
		highlight.append(right - tangent * 0.63)
		dots.append(p + normal * gauge * 1.17)
		dots.append(p - normal * gauge * 1.17)
	var dashes := PackedVector2Array()
	for rail: PackedVector2Array in rails:
		dashes.append_array(_dashed_segments(rail))
	var ports := PackedVector2Array()
	for dir in dirs:
		ports.append(dir * (half - 1.0))
	var result := {"center": center, "rails": rails, "arcs": {}, "wood_edge": wood_edge,
		"wood": wood, "highlight": highlight, "dots": dots, "dashes": dashes, "ports": ports}
	by_mask[mask] = result
	return result


func _begin_ghost_batch(alpha: float) -> void:
	_ghost_batch_active = true
	_ghost_batch_alpha = alpha
	_ghost_batch_segments.clear()
	_ghost_batch_ports.clear()


func _flush_ghost_batch(c: CanvasItem) -> void:
	_ghost_batch_active = false
	if _ghost_batch_segments.is_empty():
		return
	c.draw_multiline(_ghost_batch_segments, _tone(Color("#c8edf1"), _ghost_batch_alpha * 0.88), 1.5, true)
	_draw_discs(c, _ghost_batch_ports, PORT_RADIUS, _tone(CREAM, _ghost_batch_alpha))


# Share the line batch while preserving the native 64-sided AA profile.
# The two rim sizes and the preview port use a fixed set of radii.
func _draw_discs(c: CanvasItem, centers: PackedVector2Array, radius: float, ink: Color) -> void:
	# The compact highlight has zero coverage after the native AA inset.
	if radius <= .3125:
		return
	if not _disc_geometry.has(radius):
		var inner := radius - .3125
		var outer := inner + 1.25 * (inner if radius < 1.0 else 1.0)
		var core: Array[PackedVector2Array] = []
		var fringe: Array[PackedVector2Array] = []
		for i in 64:
			var a := Vector2.from_angle(i * TAU / 64)
			var b := Vector2.from_angle((i + 1) * TAU / 64)
			# Keep the existing port diagonal, and the native circle diagonal for rivets.
			if radius == PORT_RADIUS:
				fringe.append(PackedVector2Array([a * inner, b * inner, b * outer, a * outer]))
			else:
				fringe.append(PackedVector2Array([b * inner, a * inner, a * outer, b * outer]))
			if i % 2 == 0:
				var d := Vector2.from_angle((i + 2) * TAU / 64)
				core.append(PackedVector2Array([Vector2.ZERO, a * inner, b * inner, d * inner]))
		_disc_geometry[radius] = [core, fringe]
	var quads: Array = _disc_geometry[radius]
	var clear := Color(ink, 0)
	var fill := PackedColorArray([ink])
	var edge := PackedColorArray([ink, ink, clear, clear])
	var uv := PackedVector2Array()
	for center in centers:
		c.draw_set_transform_matrix(_placement * Transform2D(0.0, center))
		for quad: PackedVector2Array in quads[0]:
			c.draw_primitive(quad, fill, uv)
		for quad: PackedVector2Array in quads[1]:
			c.draw_primitive(quad, edge, uv)
	c.draw_set_transform_matrix(_placement)


func _append_translated(target: PackedVector2Array, source: PackedVector2Array, at: Vector2) -> void:
	for point in source:
		target.append(point + at)


func _append_polyline(target: PackedVector2Array, source: PackedVector2Array, at: Vector2) -> void:
	for index in range(source.size() - 1):
		target.append(source[index] + at)
		target.append(source[index + 1] + at)


func _begin_solid_batch(alpha: float, power: float) -> void:
	_solid_batch_active = true
	_solid_batch_alpha = alpha
	_solid_batch_power = power
	_solid_wood_edge.clear()
	_solid_wood.clear()
	_solid_highlight.clear()
	_solid_dark.clear()
	_solid_flank.clear()
	_solid_metal.clear()


func _flush_solid_batch(c: CanvasItem) -> void:
	_solid_batch_active = false
	var alpha := _solid_batch_alpha
	var wood := Color("#829ea2")
	if not _solid_wood_edge.is_empty():
		c.draw_multiline(_solid_wood_edge, _tone(Color("#405a60"), alpha), 3.5, true)
	if not _solid_wood.is_empty():
		c.draw_multiline(_solid_wood, _tone(wood, alpha), 2.6, true)
	if not _solid_highlight.is_empty():
		c.draw_multiline(_solid_highlight, _tone(wood.lightened(0.22), alpha), 0.58, true)
	var flank := Color("#5e817f")
	if not _solid_dark.is_empty():
		c.draw_multiline(_solid_dark, _tone(flank.darkened(0.3), alpha), 3.8, true)
	if not _solid_flank.is_empty():
		c.draw_multiline(_solid_flank, _tone(flank, alpha), 2.65, true)
	if not _solid_metal.is_empty():
		c.draw_multiline(_solid_metal, _tone(Color("#deebe7").lerp(Color("#f2c578"), _solid_batch_power), alpha), 1.25, true)


# Preserve the connected 17-point quarter circle. Each cross-section shares
# both its solid and feather vertices with the next, with caps only at the ends.
func _arc_quads(rail: PackedVector2Array, width: float) -> Array:
	# AA core and 1.25 px feather as in packing_route_batch.stroke.
	var core := width * 0.5
	if width > 2.5:
		core = lerpf(core, width - 0.625, (width - 2.5) / 2.5)
	var feather := 1.25 * minf(1.0, core)
	var fill: Array[PackedVector2Array] = []
	var edges: Array[PackedVector2Array] = []
	var caps: Array[PackedVector2Array] = []
	var last := PackedVector2Array()
	for i in rail.size():
		var p := rail[i]
		var a := (p - rail[i - 1]).normalized() if i > 0 else (rail[1] - p).normalized()
		var b := (rail[i + 1] - p).normalized() if i + 1 < rail.size() else a
		var normal := (a + b).orthogonal() / (1.0 + a.dot(b))
		var side := normal * (0.5 * core)
		var outer := side + normal * feather
		var row := PackedVector2Array([p + side, p - side, p + outer, p - outer])
		if i > 0:
			fill.append(PackedVector2Array([last[0], last[1], row[1], row[0]]))
			for k in 2:
				edges.append(PackedVector2Array([last[k], row[k], row[k + 2], last[k + 2]]))
		if i == 0 or i == rail.size() - 1:
			var end := a * (-feather if i == 0 else feather)
			edges.append(PackedVector2Array([row[0], row[1], row[1] + end, row[0] + end]))
			for k in 2:
				caps.append(PackedVector2Array([row[k], row[k + 2], row[k + 2] + end, row[k] + end]))
		last = row
	return [fill, edges, caps]


func _silver_line(c: CanvasItem, rail: PackedVector2Array, ink: Color, width: float, cache: Dictionary, index: int) -> void:
	if rail.size() == 2:
		c.draw_line(rail[0], rail[1], ink, width, true)
		return
	var key := Vector2(width, index)
	if not cache.has(key):
		cache[key] = _arc_quads(rail, width)
	var clear := Color(ink, 0)
	var colors := [PackedColorArray([ink]), PackedColorArray([ink, ink, clear, clear]),
		PackedColorArray([ink, clear, clear, clear])]
	var uv := PackedVector2Array()
	for group in 3:
		for quad: PackedVector2Array in cache[key][group]:
			c.draw_primitive(quad, colors[group], uv)


func _rails_mask(c: CanvasItem, at: Vector2, mask: int, cell: float, fixed: bool,
		ghost: bool, power: float, alpha := 1.0) -> void:
	if mask == 0 or alpha <= 0.0:
		return
	var geometry := _rail_geometry(cell, mask)
	if geometry.is_empty():
		return
	if not ghost and not fixed and _solid_batch_active:
		_append_translated(_solid_wood_edge, geometry.wood_edge, at)
		_append_translated(_solid_wood, geometry.wood, at)
		_append_translated(_solid_highlight, geometry.highlight, at)
		for rail: PackedVector2Array in geometry.rails:
			_append_polyline(_solid_dark, rail, at)
			_append_polyline(_solid_flank, rail, at)
			_append_polyline(_solid_metal, rail, at)
		return
	if ghost and _ghost_batch_active:
		for point: Vector2 in geometry.dashes:
			_ghost_batch_segments.append(point + at)
		for port: Vector2 in geometry.ports:
			_ghost_batch_ports.append(port + at)
		return
	var parent_placement := _placement
	_placement *= Transform2D(0.0, at)
	c.draw_set_transform_matrix(_placement)
	var wood := Color("#aa8054") if fixed else Color("#829ea2")
	var wood_edge := Color("#573d30") if fixed else Color("#405a60")
	var metal := Color("#dba064") if fixed else Color("#deebe7")
	var flank := Color("#7b4d2c") if fixed else Color("#5e817f")
	if not ghost:
		c.draw_multiline(geometry.wood_edge, _tone(wood_edge, alpha), 3.5, true)
		c.draw_multiline(geometry.wood, _tone(wood, alpha), 2.6, true)
		c.draw_multiline(geometry.highlight, _tone(wood.lightened(0.22), alpha), 0.58, true)
		if fixed:
			_draw_discs(c, geometry.dots, 0.55, _tone(metal, alpha))
	if ghost:
		c.draw_multiline(geometry.dashes, _tone(Color("#c8edf1"), alpha * 0.88), 1.5, true)
	else:
		for index in geometry.rails.size():
			var rail: PackedVector2Array = geometry.rails[index]
			if not fixed and alpha == 1.0:
				_silver_line(c, rail, flank.darkened(0.3), 3.8, geometry.arcs, index)
				_silver_line(c, rail, flank, 2.65, geometry.arcs, index)
				_silver_line(c, rail, metal.lerp(Color("#f2c578"), power), 1.25, geometry.arcs, index)
			else:
				c.draw_polyline(rail, _tone(flank.darkened(0.3), alpha), 3.8, true)
				c.draw_polyline(rail, _tone(flank, alpha), 2.65, true)
				c.draw_polyline(rail, _tone(metal.lerp(Color("#f2c578"), power), alpha), 1.25, true)
	if ghost:
		for port: Vector2 in geometry.ports:
			c.draw_circle(port, PORT_RADIUS, _tone(CREAM, alpha), true, -1, true)
	_placement = parent_placement
	c.draw_set_transform_matrix(_placement)


func _dashed_segments(points: PackedVector2Array) -> PackedVector2Array:
	const INK_LENGTH := 3.3
	const PERIOD := 5.8
	var distance := 0.0
	var segments := PackedVector2Array()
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
				segments.append(points[i].lerp(points[i+1], consumed / length))
				segments.append(points[i].lerp(points[i+1], (consumed + step) / length))
			consumed += step
		distance += length
	return segments


func _dashed_rail(c: CanvasItem, points: PackedVector2Array, color: Color) -> void:
	var segments := _dashed_segments(points)
	if not segments.is_empty():
		c.draw_multiline(segments, color, 1.5, true)


func _sides(mask: int) -> Array[Vector2]:
	var result: Array[Vector2] = []
	for i in 4:
		if mask & (1 << i):
			result.append(SIDES[i])
	return result


func cart_on_rail(at: Vector2, cell: float, mask: int, edge := Vector2.ZERO, toward := 0.0) -> Vector2:
	if not _cart_rail_paths.has(mask):
		var directions := _sides(mask)
		if directions.size() < 2:
			_cart_rail_paths[mask] = {"first": Vector2.ZERO, "path": PackedVector2Array()}
		else:
			_cart_rail_paths[mask] = {"first": directions[0],
				"path": _rail_path(Vector2.ZERO, directions, 0.5, 0.0)}
	var cached: Dictionary = _cart_rail_paths[mask]
	var rail: PackedVector2Array = cached.path
	if rail.is_empty():
		return at + edge * cell * 0.5 * toward
	var timeline := 0.5
	if edge != Vector2.ZERO:
		timeline = lerpf(0.5, 0.0 if cached.first == edge else 1.0, toward)
	var sample := (rail.size() - 1) * timeline
	var index := mini(floori(sample), rail.size() - 2)
	return at + rail[index].lerp(rail[index+1], sample - index) * cell


func _arrow(c: CanvasItem, from: Vector2, to: Vector2, color: Color, width := 1.7) -> void:
	var basis := (to - from).normalized()
	var side := basis.orthogonal()
	c.draw_line(from, to - basis * 2.2, color, width, true)
	c.draw_colored_polygon(PackedVector2Array([to, to - basis * 4 + side * 2.7, to - basis * 4 - side * 2.7]), color)


func _junction(c: CanvasItem, at: Vector2, fixture: Dictionary, cell: float, power: float, icon_scale := 1.0) -> void:
	if _dynamic_atlas_ready:
		var key := _dynamic_atlas_fixture_key(fixture)
		# Base and icon share one atlas and retain the original rail/icon order.
		# Only the icon takes the intro scale; full needs no duplicate tile.
		_dynamic_atlas_draw(c, "junction:%s:base" % key, at)
		_dynamic_atlas_draw(c, "junction:%s:icon" % key, at, 1.0, icon_scale)
		return
	_junction_direct(c, at, fixture, cell, power, icon_scale)


func _junction_direct(c: CanvasItem, at: Vector2, fixture: Dictionary, cell: float, power: float, icon_scale := 1.0) -> void:
	_junction_rails(c, at, fixture, cell, power)
	_junction_icon(c, at, fixture, cell * icon_scale)


func _junction_rails(c: CanvasItem, at: Vector2, fixture: Dictionary, cell: float, power: float) -> void:
	for port in fixture.inputs + [fixture.output]:
		_rails_mask(c, at, 1 << SIDES.find(PORTS[port]), cell, true, false, power)


func _junction_icon(c: CanvasItem, at: Vector2, fixture: Dictionary, cell: float) -> void:
	c.draw_circle(at,cell*.148,Color("#755331"),true,-1,true)
	c.draw_circle(at,cell*.113,Color("#d1ac74"),true,-1,true)
	c.draw_circle(at,cell*.045,Color("#88673d"),true,-1,true)
	for port in fixture.inputs + [fixture.output]:
		var outgoing: bool = port == fixture.output
		var arm: Vector2 = PORTS[port]
		var direction := arm if outgoing else -arm
		var arrow_at := at + arm*cell*.292
		var points := PackedVector2Array()
		for v in [Vector2(.15,0),Vector2(-.015,-.15),Vector2(-.015,-.065),Vector2(-.15,-.065),Vector2(-.15,.065),Vector2(-.015,.065),Vector2(-.015,.15)]:
			points.append(arrow_at + (direction*v.x+direction.orthogonal()*v.y)*cell)
		c.draw_colored_polygon(points, Color("#604329") if outgoing else Color("#f6eed8"))
		points.append(points[0])
		c.draw_polyline(points, Color("#dfbc79") if outgoing else Color("#573e2a"),cell*.042,true)


func _stop(c: CanvasItem, at: Vector2, mask: int, cell: float, pulse: float, badge_only := false, base_only := false) -> void:
	# A small wooden platform bench beside the existing warm copper straight rail.
	# Geometry stays readable in a 44px cell, without covering either rail port.
	var along := Vector2.RIGHT if mask == 10 else Vector2.DOWN
	var side := Vector2.UP if mask == 10 else Vector2.LEFT
	if not badge_only:
		var seat := at + side * cell * .32 - along * cell * .06
		for foot in [-.15, .15]:
			var leg: Vector2 = seat + along * cell * foot
			c.draw_line(leg - side * cell * .08, leg + side * cell * .10, Color("#51372b"), 2.6, true)
		for slat in [-.035, .035]:
			var center: Vector2 = seat + side * cell * slat
			c.draw_line(center - along * cell * .22, center + along * cell * .22, Color("#553a29"), cell * .075, true)
			c.draw_line(center - along * cell * .21, center + along * cell * .21, Color("#b78651"), cell * .045, true)
	if base_only:
		return
	var plaque := at + side * cell * .32 + along * cell * .30
	c.draw_circle(plaque + Vector2(0, .7), cell * .123, Color("#513b2a"), true, -1, true)
	c.draw_circle(plaque, cell * .105, Color("#b78047").lerp(Color("#e3c38c"), pulse), true, -1, true)
	c.draw_arc(plaque, cell * .082, .25, TAU - .25, 16, Color("#e1b578"), .8, true)
	# The single engraved tick means one beat; it is never baked into an image.
	c.draw_line(plaque + Vector2(0, -cell * .052), plaque + Vector2(0, cell * .052), Color("#583a27"), 1.6, true)


func _box(at: Vector2, width: float, height: float) -> Rect2:
	return Rect2(at - Vector2(width, height) / 2.0, Vector2(width, height))


func _cart(c: CanvasItem, id: String, at: Vector2, diameter: float, happy := false, opacity := 1.0, min_number_size := 6.0, oops := 0.0, tilt := 0.0) -> void:
	var base_key := "cart:%s:%s" % [id, "happy" if happy else "normal"]
	var oops_key := "cart:%s:oops" % id
	var use_atlas := _dynamic_atlas_ready and is_equal_approx(diameter, _dynamic_atlas_cart_diameter) and is_equal_approx(min_number_size, 6.0)
	if use_atlas:
		use_atlas = (oops >= 1.0 or _dynamic_atlas_regions.has(base_key)) and (oops <= 0.0 or _dynamic_atlas_regions.has(oops_key))
	if use_atlas:
		var parent_placement := _placement
		if not is_zero_approx(tilt):
			_placement = _placement * Transform2D(tilt, at) * Transform2D(0.0, -at)
			c.draw_set_transform_matrix(_placement)
		if oops < 1.0:
			_dynamic_atlas_draw(c, base_key, at, opacity)
		if oops > 0.0:
			_dynamic_atlas_draw(c, oops_key, at, opacity * oops)
		_placement = parent_placement
		c.draw_set_transform_matrix(_placement)
		return
	# Happy/oops are intentionally absent from the entry atlas. Their first real
	# state uses the unchanged sprite and glyph path, so no blank tile can appear.
	_cart_direct(c, id, at, diameter, happy, opacity, min_number_size, oops, tilt)


func _cart_direct(c: CanvasItem, id: String, at: Vector2, diameter: float, happy := false, opacity := 1.0, min_number_size := 6.0, oops := 0.0, tilt := 0.0) -> void:
	var parent_placement := _placement
	# Sprite and its live number share one body pivot, including the return journey.
	if not is_zero_approx(tilt):
		_placement = _placement * Transform2D(tilt, at) * Transform2D(0.0, -at)
		c.draw_set_transform_matrix(_placement)
	var identity: String = CARTS.get(id, "mint")
	var sprite := "convoy_cart_" + identity + ("_happy" if happy else "")
	if oops < 1.0:
		# The unchanged opaque body is the underlay; only the new face blends over it.
		image(c, sprite, _box(at, diameter, diameter), opacity)
	if oops > 0.0:
		image(c, "convoy_cart_" + identity + "_oops", _box(at, diameter, diameter), opacity * oops)
	var number := str("abc".find(id) + 1)
	var plate_center := at + Vector2(0, diameter * 0.176)
	var number_size := maxf(6.0, diameter * 0.25)
	if number_size < min_number_size:
		# Enlarge the plate on the miniature wagon at its actual body anchor.
		number_size = min_number_size
		var plate := _box(plate_center, number_size * 1.23, number_size * .91)
		_pill(c, plate, _tone(Color("#f7e6ba"), opacity), _tone(Color("#96764b"), opacity), 2)
	words(c, number, plate_center, number_size, INK, opacity)
	_placement = parent_placement
	c.draw_set_transform_matrix(_placement)


func _begin_board_paint(c: CanvasItem, b: Control) -> void:
	# The stage transform scales cached glyphs without changing their raster size.
	# Measuring against the public frame excludes that transform from FontFile pixels.
	_physical_override = Text.physical_transform(b._canvas)
	_has_physical_override = true
	_placement = Transform2D.IDENTITY
	c.draw_set_transform_matrix(_placement)


func _end_board_paint(c: CanvasItem) -> void:
	_placement = Transform2D.IDENTITY
	_has_physical_override = false
	c.draw_set_transform_matrix(_placement)


func board(c: CanvasItem, b: Control) -> void:
	board_static(c, b)
	board_dynamic(c, b)


func paint_added_tracks(c: CanvasItem, b: Control, added: Dictionary, stable: Dictionary) -> void:
	_begin_board_paint(c, b)
	var cell: float = b.layout.cell
	for key: String in added:
		_rails_mask(c, _screen_point(b, key), int(added[key]), cell, false, false, 0.0)
	_join_rail_ends(c, b, stable, cell, added)
	_end_board_paint(c)


func board_static(c: CanvasItem, b: Control) -> void:
	_begin_board_paint(c, b)
	_well(c, b)
	var cell: float = b.layout.cell
	var tracks: Dictionary = b.view_tracks()
	# Ceremony power is zero for every fixed/stable rail: early ceremony explicitly
	# clears it, and electrify() has returned to zero when the later zoom starts.
	for k in b.attempt.level.fixed:
		if b.attempt.level.get("stops", {}).has(k):
			continue
		_rails_mask(c, _screen_point(b, k), int(b.attempt.level.fixed[k]), cell, true, false, 0.0)
	for k in b.attempt.level.get("stops", {}):
		var mask: int = b.attempt.level.stops[k]
		var at := _screen_point(b, k)
		_rails_mask(c, at, mask, cell, true, false, 0.0)
		_stop(c, at, mask, cell, 0.0, false, true)
	if b.track_feedback <= 0.0:
		for k in tracks:
			_rails_mask(c, _screen_point(b, k), int(tracks[k]), cell, false, false, 0.0)
		_join_rail_ends(c, b, tracks, cell)
	else:
		for k in tracks:
			if not b._changed_track_keys.has(k):
				_rails_mask(c, _screen_point(b, k), int(tracks[k]), cell, false, false, 0.0)
		_join_rail_ends(c, b, tracks, cell, b._changed_track_keys, {}, 1.0, true)
	for v in b.attempt.level.blocks:
		var at: Vector2 = b.cell_center(Vector2i(int(v[0]), int(v[1])))
		image(c, "convoy_crate", _box(at, cell * 0.87, cell * 0.87))
	var settled_fixtures: bool = b.phase == "result" and not b.motion.playing
	if settled_fixtures:
		if not _marks.has("intro-fixtures"):
			_marks["intro-fixtures"] = {"scale": 1.0, "junctions": {}}
		for k in b.attempt.level.junctions:
			var at := _screen_point(b, k)
			_marks["intro-fixtures"].junctions[k] = at
			_junction(c, at, b.attempt.level.junctions[k], cell, 0.0)
	var exit: Vector2 = b.cell_center(Vector2i(int(b.attempt.level.exit.x), int(b.attempt.level.exit.y)))
	var gate_center := exit - Vector2(0, cell * 0.045)
	if not _marks.has("intro-fixtures"):
		_marks["intro-fixtures"] = {"scale": 1.0, "junctions": {}}
	_marks["intro-fixtures"].exit = gate_center
	if settled_fixtures:
		_gate(c, exit, cell, b.attempt.completed, 0.0, 0.0, true)
		_start_flags(c, b)
	_end_board_paint(c)


func board_dynamic(c: CanvasItem, b: Control) -> void:
	_begin_board_paint(c, b)
	_marks.erase("dizzy-stars")
	var opening := intro_pose(b.intro_elapsed)
	var fixture_scale: float = opening.fixture_scale
	_marks["intro-fixtures"] = {"scale":fixture_scale,"junctions":{}}
	_marks["intro-carts"] = {}
	_marks["stops"] = {}
	var cell: float = b.layout.cell
	var tracks: Dictionary = b.view_tracks()
	if b.track_feedback > 0.0:
		var transition: float = (1.0 - b.track_feedback) * 0.18
		var solid := 1.0 - pow(1.0 - clampf(transition / 0.13, 0.0, 1.0), 3)
		_begin_ghost_batch((1.0-solid)*0.55)
		for k in tracks:
			if b._changed_track_keys.has(k):
				_rails_mask(c, _screen_point(b, k), int(tracks[k]), cell, false, true, 0.0, (1.0-solid)*0.55)
		_flush_ghost_batch(c)
		_begin_solid_batch(solid, 0.36 * b.track_feedback)
		for k in tracks:
			if b._changed_track_keys.has(k):
				_rails_mask(c, _screen_point(b, k), int(tracks[k]), cell, false, false,
					0.36 * b.track_feedback, solid)
		_flush_solid_batch(c)
		_begin_solid_batch(1.0 - smoothstep(0.0, 0.12, transition), 0.0)
		for k in b.track_before:
			if b._changed_track_keys.has(k) and not tracks.has(k):
				_rails_mask(c, _screen_point(b, k), int(b.track_before[k]), cell, false, false,
					0.0, 1.0 - smoothstep(0.0, 0.12, transition))
		_flush_solid_batch(c)
		_join_rail_ends(c, b, tracks, cell, b._changed_track_keys, {}, solid)
		_join_rail_ends(c, b, tracks, cell, b._changed_track_keys, b.track_before,
			1.0 - smoothstep(0.0, 0.12, transition), false, true)
	if b.motion.playing:
		_route_light(c, b, cell)
	# A press is visible before the first boundary crossing, even on large cells.
	if b._stroke.size() == 1 and not b._ambiguous and b._stroke[0] != b.selected_cell:
		_pill(c, _box(b.cell_center(b._stroke[0]), cell - 4, cell - 4), Color("#f0c77e28"), Color("#f0c77eb0"), 4, 1)
	_begin_ghost_batch(0.86)
	for k in b.preview_tracks():
		if not tracks.has(k) or int(tracks[k]) != int(b.preview[k]):
			_rails_mask(c, _screen_point(b, k), int(b.preview[k]), cell, false, true, 0.0, 0.86)
	_flush_ghost_batch(c)
	if b.phase == "failure" and b.hint_layer == 0:
		# Mark the attempted tile underneath its arrows, so the actual vehicles remain legible.
		for mark in b.diagnosis_marks():
			var at: Vector2 = b.cell_center(b.cell_of(mark))
			if not b.layout.grid.has_point(at):
				continue
			var bounds := _box(at,cell*.88,cell*.88)
			c.draw_rect(bounds,_tone(Color("#c7653726"),b.fail_fx.evidence_alpha()))
			var corners := [bounds.position,Vector2(bounds.end.x,bounds.position.y),bounds.end,Vector2(bounds.position.x,bounds.end.y)]
			for index in corners.size():
				c.draw_dashed_line(corners[index],corners[(index+1)%4],_tone(Color("#f3c6a6"),b.fail_fx.evidence_alpha()),2.25,5,true)
				c.draw_dashed_line(corners[index],corners[(index+1)%4],_tone(Color("#94492f"),b.fail_fx.evidence_alpha()),1.2,5,true)
	for position in b.erase_preview():
		var at: Vector2 = b.cell_center(position)
		_pill(c, _box(at, cell - 4, cell - 4), Color("#cc925047"), Color("#ead5a6a0"), 4, 1)
		var slash := Vector2(.25,-.25)*cell
		c.draw_line(at-slash,at+slash,CREAM,3.2,true)
		c.draw_line(at-slash,at+slash,Color("#9a5037"),1.55,true)
	for position in b.hint_cells:
		_pill(c, _box(b.cell_center(b.cell_of(position)), cell - 4, cell - 4), Color("#e6b25a28"), Color("#f0c77e"), 4, 1)
	if b.phase != "result" or b.motion.playing:
		var joined: String = b.preview_junction()
		for k in b.attempt.level.junctions:
			var at := _screen_point(b,k)
			_marks["intro-fixtures"].junctions[k] = at
			if k == joined:
				_pill(c, _box(at, cell - 4, cell - 4), Color("#f0c77e28"), ORDER_GOLD, 4, 2)
			_junction(c, at, b.attempt.level.junctions[k], cell, 0.0, fixture_scale)
			if k == joined:
				c.draw_circle(at, cell * .11, Color("#ffda78"), true, -1, true)
				c.draw_circle(at, cell * .06, Color("#fff9df"), true, -1, true)
	if b.selected_cell != Vector2i(-1,-1):
		_pill(c,_box(b.cell_center(b.selected_cell),cell-4,cell-4),Color("#dcc29719"),Color("#e2c184"),4,2)
	var seams: Dictionary = b.erase_ports()
	if seams.is_empty():
		seams = b.selection_seams()
	for key: String in seams:
		for direction in _sides(seams[key]):
			var point: Vector2 = _screen_point(b,key)+direction*cell*.39
			var across: Vector2 = direction.orthogonal()*cell*.16
			c.draw_line(point-across,point+across,CREAM,cell*.14,true)
			c.draw_line(point-across,point+across,Color("#884831"),cell*.077,true)
	if b.phase in ["run","failure","result","pending_save"] and not (b.phase == "result" and not b.motion.playing):
		_start_flags(c,b)
	var boats: Array = b.visible_boats()
	for boat in boats:
		var at: Vector2 = boat.at
		var opacity: float = boat.alpha
		if b.intro_active:
			var pose := intro_cart_pose(b.intro_elapsed,boat.id,at,cell,b.layout.canvas)
			at = pose.at
			opacity *= pose.alpha
			_marks["intro-carts"][boat.id] = pose
		_cart(c, boat.id, at, cell * 0.93, boat.happy, opacity, 6.0, float(boat.get("oops",0.0)), float(boat.get("tilt",0.0)))
	for key: String in b.attempt.level.get("stops", {}):
		var at := _screen_point(b, key)
		var mask := int(b.attempt.level.stops[key])
		var pulse: float = b.stop_pulse(key)
		_stop(c, at, mask, cell, pulse, true)
		_marks["stops"][key] = {"at": at, "mask": mask, "cell": cell, "waiting": b.stop_waiting(key), "pulse": pulse}
	var exit: Vector2 = b.cell_center(Vector2i(int(b.attempt.level.exit.x), int(b.attempt.level.exit.y)))
	var gate_center := exit-Vector2(0,cell*.045)
	_marks["intro-fixtures"].exit = gate_center
	if b.phase != "result" or b.motion.playing:
		var board_placement := _placement
		_placement *= Transform2D(0.0,Vector2.ONE*fixture_scale,0.0,gate_center*(1.0-fixture_scale))
		c.draw_set_transform_matrix(_placement)
		_gate(c, exit, cell, b.attempt.completed, b.arrive_glow, b.motion.electrify())
		_placement = board_placement
		c.draw_set_transform_matrix(_placement)
	if b.phase == "failure":
		_failure(c,b,exit,cell)
		var dizzy: float = b.fail_fx.dizzy_alpha()
		if dizzy > 0.0:
			var bounds_by_cart := {}
			for boat in boats:
				if boat.id in b.fail_fx.ids:
					var orbit := dizzy_orbit(b.layout.canvas, boat.id, boat.at, cell, boats if b.fail_fx.code == "collision" else [])
					_dizzy_stars(c, orbit, cell, b.fail_fx.dizzy_angle(b.ambient), dizzy)
					bounds_by_cart[boat.id] = orbit.grow(cell * DIZZY_STAR_RADIUS)
			_marks["dizzy-stars"] = bounds_by_cart
	elif b.phase == "edit":
		for point in b.diagnosis_marks():
			var position: Vector2 = b.cell_center(b.cell_of(point))
			if b.layout.grid.has_point(position):
				_pill(c,_box(position,cell-4,cell-4),Color("#b463452a"),ERROR,4,2)
	_end_board_paint(c)


func _join_rail_ends(c: CanvasItem, b: Control, tracks: Dictionary, cell: float,
		changed: Dictionary = {}, previous: Dictionary = {}, alpha := 1.0, stable := false, use_previous := false) -> void:
	if alpha <= 0.0:
		return
	var level: Dictionary = b.attempt.level
	var masks: Dictionary = tracks.duplicate()
	var ownership: Dictionary = tracks.duplicate()
	masks.merge(level.fixed)
	masks.merge(level.get("stops", {}))
	for key: String in level.junctions:
		var fixture: Dictionary = level.junctions[key]
		var mask := 0
		for port in fixture.inputs + [fixture.output]:
			mask |= 1 << SIDES.find(PORTS[port])
		masks[key] = mask
	if use_previous:
		for key: String in changed:
			var old_mask := int(previous.get(key, 0))
			masks[key] = old_mask
			if old_mask > 0:
				ownership[key] = old_mask
			else:
				ownership.erase(key)
	for key: String in masks:
		var coords := key.split(",")
		var here := Vector2i(int(coords[0]), int(coords[1]))
		for index: int in [1, 2]:
			var dir: Vector2 = SIDES[index]
			var neighbor := here + Vector2i(dir)
			var neighbor_key := "%d,%d" % [neighbor.x, neighbor.y]
			var touches_changed := changed.has(key) or changed.has(neighbor_key)
			if not changed.is_empty() and ((stable and touches_changed) or (not stable and not touches_changed)):
				continue
			if not (int(masks[key]) & (1 << index)) or not (int(masks.get(neighbor_key, 0)) & (1 << ((index + 2) % 4))):
				continue
			var at: Vector2 = b.cell_center(here) + dir * cell * 0.5
			for signum: float in [-1.0, 1.0]:
				var join := at + dir.orthogonal() * cell * 0.082 * signum
				var tint := Color("#dba064") if not ownership.has(key) else Color("#deebe7")
				tint.a *= alpha
				c.draw_line(join - dir * 1.1, join + dir * 1.1, tint, 1.25, true)


func _bake_route_light(b: Control, cell: float) -> void:
	_route_light_cache.clear()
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
		var segments := PackedFloat32Array()
		var length := 0.0
		for i in range(1, path.size()):
			var segment_length := path[i - 1].distance_to(path[i])
			segments.append(segment_length)
			length += segment_length
		if length < 1.0:
			continue
		var points := PackedVector2Array()
		var distances := PackedFloat32Array()
		var segment := 0
		var segment_start := 0.0
		for d in range(0, ceili(length), 3):
			while segment < segments.size() - 1 and d > segment_start + segments[segment]:
				segment_start += segments[segment]
				segment += 1
			var fraction := (d - segment_start) / maxf(0.000001, segments[segment])
			points.append(path[segment].lerp(path[segment + 1], fraction))
			distances.append(d)
		var grid_size := points.size()
		points.append(path[path.size() - 1])
		distances.append(length)
		_route_light_cache.append({"points":points, "distances":distances, "grid_size":grid_size, "length":length})


func _route_point(route: Dictionary, distance: float) -> Vector2:
	var points: PackedVector2Array = route.points
	var distances: PackedFloat32Array = route.distances
	var low := 0
	var high := distances.size() - 1
	while low < high:
		var middle := (low + high) / 2
		if distances[middle] < distance:
			low = middle + 1
		else:
			high = middle
	if low == 0 or distances[low] == distance:
		return points[low]
	var span := distances[low] - distances[low-1]
	return points[low-1].lerp(points[low], (distance - distances[low-1]) / span if span > 0.0 else 0.0)


func _route_light(c: CanvasItem, b: Control, cell: float) -> void:
	var duration := 0.34 if b.motion.tier == "C" else 0.80
	var time: float = b.motion.time
	if time > duration + 0.25:
		return
	var fade := 1.0 - smoothstep(duration, duration + 0.25, time)
	var progress := clampf(time / duration, 0, 1)
	var cache_key := [b._route_light_serial, cell, b.layout.grid]
	if _route_light_key != cache_key:
		_route_light_key = cache_key
		_bake_route_light(b, cell)
	for route: Dictionary in _route_light_cache:
		var length: float = route.length
		var head := progress * length
		var tail := maxf(0.0, head - cell * 1.35)
		var pulse := PackedVector2Array()
		var spine := PackedVector2Array()
		var points: PackedVector2Array = route.points
		var distances: PackedFloat32Array = route.distances
		var limit := ceili(head)
		for i in int(route.grid_size):
			var d := distances[i]
			if d >= limit:
				break
			spine.append(points[i])
			if d >= tail:
				pulse.append(points[i])
		var lead := _route_point(route, head)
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


func _light_disc(c: CanvasItem, at: Vector2, radius: float, color: Color) -> void:
	var points := PackedVector2Array()
	for i in 12:
		points.append(at + Vector2.from_angle(TAU * float(i) / 12.0) * radius)
	c.draw_colored_polygon(points, color)


func _gate(c: CanvasItem, at: Vector2, cell: float, dispatched := false, arrived := 0.0, energy := 0.0, low_poly := false) -> void:
	if _dynamic_atlas_ready:
		_dynamic_atlas_draw(c, "gate", at)
		if dispatched or arrived > 0.0:
			_gate_dynamic(c, at, cell, dispatched, arrived, energy, low_poly)
		return
	_gate_direct(c, at, cell, dispatched, arrived, energy, low_poly)


func _gate_dynamic(c: CanvasItem, at: Vector2, cell: float, dispatched: bool, arrived: float, energy: float, low_poly: bool) -> void:
	var box := _box(at - Vector2(0, cell * 0.045), cell * 0.90, cell * 0.86)
	var lamp := box.get_center() - Vector2(0, box.size.y * 0.085)
	if dispatched:
		var radius := cell * (0.22 + 0.045 * energy)
		image(c, "glow", _box(lamp, radius * 2.0, radius * 2.0), 0.46 + energy * 0.064, Color(0.34, 0.92, 0.57))
		if low_poly:
			_light_disc(c, lamp, cell * 0.085, Color("#5eba83"))
			_light_disc(c, lamp - Vector2(0.4,0.7), cell * 0.049, Color("#beefb1"))
		else:
			c.draw_circle(lamp, cell * 0.085, Color("#5eba83"), true, -1, true)
			c.draw_circle(lamp - Vector2(0.4,0.7), cell * 0.049, Color("#beefb1"), true, -1, true)
		image(c, "convoy_signal_post", _box(at + Vector2(cell * 0.32, -cell * 0.19), cell * 0.38, cell * 0.38))
	elif arrived > 0.0:
		image(c, "glow", _box(lamp, cell * 0.65, cell * 0.65), arrived, Color("#f3bd69"))
		for i in 4:
			var star := lamp + Vector2.from_angle(i * TAU / 4.0 + 0.3) * (1 - arrived) * cell * 0.42
			image(c, "sparkle", _box(star, 7, 7), arrived, Color("#ffd28a"))


func _gate_direct(c: CanvasItem, at: Vector2, cell: float, dispatched := false, arrived := 0.0, energy := 0.0, low_poly := false) -> void:
	var box := _box(at - Vector2(0, cell * 0.045), cell * 0.90, cell * 0.86)
	image(c, "convoy_exit_gate", box)
	var lamp := box.get_center() - Vector2(0, box.size.y * 0.085)
	if dispatched:
		var radius := cell * (0.22 + 0.045 * energy)
		image(c, "glow", _box(lamp, radius * 2.0, radius * 2.0), 0.46 + energy * 0.064, Color(0.34, 0.92, 0.57))
		if low_poly:
			_light_disc(c, lamp, cell * 0.085, Color("#5eba83"))
			_light_disc(c, lamp - Vector2(0.4,0.7), cell * 0.049, Color("#beefb1"))
		else:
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


func _start_flags(c: CanvasItem, b: Control) -> void:
	var boats: Array = b._frame_boats()
	var cell: float = b.layout.cell
	for ship: Dictionary in b.attempt.level.ships:
		if boats.any(func(v): return not v.get("arrived",false) and v.x == ship.x and v.y == ship.y):
			continue
		var at: Vector2 = b.cell_center(Vector2i(ship.x,ship.y)) - Vector2.ONE*cell*.5
		var flag := PackedVector2Array()
		for v in [Vector2(.10,.09),Vector2(.53,.09),Vector2(.46,.2),Vector2(.53,.31),Vector2(.10,.31)]:
			flag.append(at+v*cell)
		c.draw_colored_polygon(flag, Color("#f8e5b8"))
		flag.append(flag[0])
		c.draw_polyline(flag,PARTNER_INK[ship.id],1.0,true)
		words(c,str("abc".find(ship.id)+1),at+Vector2(.29,.20)*cell,cell*.20,PARTNER_INK[ship.id])


func _text_width(c: CanvasItem, copy: String, size: float, face: Font = null) -> float:
	var run := measure(c,copy,size,Vector2.ZERO,face)
	return run.ink.size.x / run.physical.get_scale().x


func _fit_size(start: float, minimum: float, max_width: float, width_at: Callable) -> float:
	# Font widths are monotonic enough at the existing half-pixel stops. Search
	# those exact stops, preserving the old first-fitting size and final minimum.
	if float(width_at.call(start)) <= max_width:
		return start
	var steps := maxi(0, floori((start - minimum) / 0.5))
	var low := 1
	var high := steps
	while low < high:
		var middle := (low + high) / 2
		if float(width_at.call(start - middle * 0.5)) <= max_width:
			high = middle
		else:
			low = middle + 1
	return maxf(minimum, start - low * 0.5)


func _queue_badge(c: CanvasItem, at: Vector2, alpha: float) -> void:
	c.draw_circle(at, 5.2, _tone(CREAM,alpha), true, -1, true)
	c.draw_circle(at, 4.6, _tone(Color("#39674c"),alpha), true, -1, true)
	c.draw_polyline(PackedVector2Array([at+Vector2(-2.5,0),at+Vector2(-.7,1.8),at+Vector2(2.5,-1.8)]), _tone(Color("#fff6d3"),alpha), 1.25, true)


func _queue_sheen(c: CanvasItem, inner: Rect2, progress: float, alpha: float) -> void:
	if progress < 0.0:
		return
	# Map the feathered strip onto the rounded paper face. The mesh ends
	# inside the bronze outline, even when the band crosses a corner.
	var radius := 3.0
	var corners := inner.grow(-radius)
	var centers := [corners.position, Vector2(corners.end.x, corners.position.y),
		corners.end, Vector2(corners.position.x, corners.end.y)]
	var points := PackedVector2Array()
	var uv := PackedVector2Array()
	var width := minf(inner.size.x * .62, inner.size.y * 1.55)
	var slant := .44
	var reach := (width + inner.size.y * slant) * .5
	var x := lerpf(inner.position.x - reach, inner.end.x + reach, progress)
	for i in 4:
		for j in 6:
			var point: Vector2 = centers[i] + Vector2.from_angle(PI + (i + j/5.0) * PI/2.0) * radius
			points.append(point)
			var across := point.x - x + slant * (point.y - inner.get_center().y)
			uv.append(Vector2(.5 + across/width, .5))
	c.draw_polygon(points, PackedColorArray([_tone(Color.WHITE, alpha)]), uv, _foil)


func _goal(c: CanvasItem, b: Control, alpha: float) -> void:
	var card: Rect2 = b.layout.goal
	card.position.y -= 36.0*(1.0-alpha)
	var small: bool = b.layout.compact
	var pad := 9.0 if small else 13.0
	var x := card.position.x+pad
	var right := card.end.x-pad
	var mid := card.get_center().y
	var top := mid-card.size.y*.25
	var bottom := mid+card.size.y*.25
	_station_sign(c,card,alpha)
	var radius := 9.0 if small else 12.5
	var crest := Vector2(x+radius,top)
	c.draw_circle(crest,radius,_tone(Color("#43665a"),alpha),true,-1,true)
	c.draw_circle(crest,radius,_tone(Color("#99713f"),alpha),false,1.3,true)
	c.draw_circle(crest,radius-1.6,_tone(CREAM,alpha),false,.75,true)
	var arch := PackedVector2Array()
	for v in [Vector2(-.54,.53),Vector2(-.54,-.21),Vector2(0,-.60),Vector2(.54,-.21),Vector2(.54,.53)]:
		arch.append(crest+v*radius)
	c.draw_polyline(arch,_tone(CREAM,alpha),1.3,true)
	c.draw_arc(crest+Vector2(0,radius*.13),radius*.25,PI,TAU,12,_tone(CREAM,alpha),1.15,true)
	for sign_x: int in [-1,1]:
		c.draw_line(crest+Vector2(sign_x*.25,.13)*radius,crest+Vector2(sign_x*.25,.52)*radius,_tone(CREAM,alpha),1.1,true)
	var arrivals: Array = b.arrivals()
	var count := "%d/%d" % [arrivals.size(), b.attempt.level.order.size()]
	var count_size := 16.0 if small else 19.0
	var stat_size := 12.0 if small else 13.0
	var count_width := _text_width(c,count,count_size)
	var width := _text_width(c,"已归队",stat_size)
	words(c,count,Vector2(right-count_width*.5,top),count_size,SIGN_WHITE,alpha)
	if b.phase == "failure" and b.fail_fx.kind != "order":
		c.draw_circle(Vector2(right+5,top),2.3,_tone(ERROR,alpha*b.fail_fx.evidence_alpha()),true,-1,true)
	var stat_right := right-count_width-4
	words(c,"已归队",Vector2(stat_right-width*.5,top),stat_size,SIGN_WHITE,alpha,"progress")
	var divider := stat_right-width-7
	c.draw_line(Vector2(divider,top-8),Vector2(divider,top+8),_tone(Color("#c6b28a88"),alpha),.8,true)
	var label_size := 11.0 if small else 12.0
	var label := "归队次序"
	width = _text_width(c,label,label_size)
	words(c,label,Vector2(x+width*.5,bottom),label_size,INK,alpha)
	x += width+(3.0 if small else 5.0)
	var dia := 30.0 if small else 38.0
	var order_alpha: float = b.fail_fx.order_mark_alpha() * alpha if b.phase == "failure" else 0.0
	var order: Array = b.attempt.level.order
	_marks.erase("expected-slot")
	for i in order.size():
		var id: String = order[i]
		var cart_center := Vector2(x + dia * .5, bottom)
		var cart_size := dia
		if order_alpha > 0.0 and id == b.fail_fx.expected:
			var slot := _box(cart_center, dia, dia * .83)
			var inner := slot.grow(-1.8)
			_pill(c, slot, _tone(ORDER_BRONZE,order_alpha), Color.TRANSPARENT, 4, 0)
			_pill(c, inner, _tone(ORDER_GOLD,order_alpha), Color.TRANSPARENT, 3, 0)
			_queue_sheen(c, inner, b.fail_fx.sheen_progress(b.ambient), order_alpha)
			cart_size = lerpf(dia, 25.0 if small else 35.0, order_alpha)
			cart_center.y += 1.5 * order_alpha - b.fail_fx.expected_hop()
			_marks["expected-slot"] = slot.merge(_box(cart_center,cart_size,cart_size))
		_cart(c, id, cart_center, cart_size, false, alpha, 11.0 if small else 13.0)
		if id in arrivals:
			_queue_badge(c, cart_center + Vector2(.46, -.27) * dia, alpha)
		x += dia + 2
		if i+1 < order.size():
			_arrow(c,Vector2(x,bottom),Vector2(x+8,bottom),_tone(INK,alpha),.8)
			x += 10
	_marks["order-end"] = x


func goal_base(c: CanvasItem, b: Control, alpha := 1.0) -> void:
	_goal(c, b, alpha)


func goal_dynamic(c: CanvasItem, b: Control, alpha: float) -> void:
	var card: Rect2 = b.layout.goal
	card.position.y -= 36.0*(1.0-alpha)
	var opening := intro_pose(b.intro_elapsed)
	# This direct drawing sits above the cached paper; its text and foil never
	# invalidate the cached card, queue or counters.
	var sheen_face := card.grow(-1.0)
	_queue_sheen(c,sheen_face,opening.sheen,.76*alpha)
	_marks["intro-sheen"] = {"progress":opening.sheen,"bounds":sheen_face}
	var small: bool = b.layout.compact
	var pad := 9.0 if small else 13.0
	var x := card.position.x+pad
	var right := card.end.x-pad
	var top := card.get_center().y-card.size.y*.25
	var radius := 9.0 if small else 12.5
	var crest := Vector2(x+radius,top)
	var arrivals: Array = b.arrivals()
	var count := "%d/%d" % [arrivals.size(), b.attempt.level.order.size()]
	var count_size := 16.0 if small else 19.0
	var stat_size := 12.0 if small else 13.0
	var count_width := _text_width(c,count,count_size)
	var width := _text_width(c,"已归队",stat_size)
	var stat_right := right-count_width-4
	var divider := stat_right-width-7
	var level_label: String = b.attempt.level.get("trialLabel", "第%d关" % b.attempt.level.id)
	var title := "%s · %s" % [level_label, b.attempt.level.title]
	var title_start := crest.x+radius+6
	var title_size := _fit_size(15.5 if small else 19.0, 6.0, divider-title_start-5,
		func(candidate): return _text_width(c,title,candidate,_headline))
	var title_width := _text_width(c,title,title_size,_headline)
	var title_center := Vector2(title_start+title_width*.5,top+opening.title_offset)
	_marks["intro-title"] = {"alpha":opening.title_alpha,"offset":opening.title_offset,"target":title_center}
	words(c,title,title_center,title_size,SIGN_WHITE,alpha*opening.title_alpha,"title",_headline)
	var bottom := card.get_center().y+card.size.y*.25
	var label_size := 11.0 if small else 12.0
	var budget: Variant = b.attempt.level.budget
	var remain := "剩余轨道 不限" if budget == null else "剩余轨道 %d 条" % (int(budget)-b.attempt.tracks.size())
	width = _text_width(c,remain,label_size)
	var center := Vector2(right-width*.5,bottom)
	var ink := INK
	var padding := 0.0
	if b.budget_shortfall() > 0:
		padding = 3.0
		if not b.reduced and b._pointer == b.NO_POINTER:
			center.y -= 3.0 * sin(PI * b.reject_flash)
		var stamp_size := Vector2(width + padding * 2, label_size + 6)
		_pill(c, Rect2(center - stamp_size * .5, stamp_size), _tone(BRICK_INK,alpha), Color.TRANSPARENT, 3, 0)
		ink = SIGN_WHITE
	words(c,remain,center,label_size,ink,alpha,"budget")
	_marks["budget-left"] = right-width-padding


func _rich_line(c: CanvasItem, copy: String, center: Vector2, size: float, max_width: float, color: Color, alpha: float, mark: String) -> void:
	# Runs carry complete vehicle identities. Punctuation and timing digits remain in the font.
	var runs: Array[String] = []
	var plain := ""
	for ch: String in copy:
		if ch in ["①","②","③"]:
			if not plain.is_empty():
				runs.append(plain)
				plain = ""
			runs.append(ch)
		else:
			plain += ch
	if not plain.is_empty():
		runs.append(plain)
	var widths: Array[float] = []
	var total := 0.0
	var cart_diameter := 0.0
	size = _fit_size(size, 7.0, max_width, func(candidate):
		var candidate_total := 0.0
		for token in runs:
			candidate_total += candidate * 1.5 + 2.0 if token in ["①","②","③"] else _text_width(c,token,candidate)
		return candidate_total)
	widths.clear()
	total = 0.0
	cart_diameter = size * 1.5
	for token in runs:
		var w := cart_diameter + 2.0 if token in ["①","②","③"] else _text_width(c,token,size)
		widths.append(w)
		total += w
	var x := center.x-total*.5
	for i in runs.size():
		var index := ["①","②","③"].find(runs[i])
		var run_center := Vector2(x + widths[i] * .5, center.y)
		if index >= 0:
			_cart(c, "abc"[index], run_center, cart_diameter, false, alpha, maxf(8.0, size * .72))
		else:
			words(c, runs[i], run_center, size, color, alpha)
		x += widths[i]
	_marks[mark] = {"copy":copy,"width":total,"available":max_width,"target":center}


func _note(c: CanvasItem,b: Control,card: Rect2,alpha: float,receipt := false,draw_face := true) -> void:
	if draw_face:
		_paper_face(c,card,alpha)
	if b.phase == "failure" and b.hint_layer == 0:
		_pill(c,card.grow(-.7),Color.TRANSPARENT,_tone(ERROR,alpha*b.fail_fx.edge_glow()),4,1)
	var compact: bool = b.layout.compact
	var lines: Array = b.note_lines()
	var headline := GREEN if receipt else Color("#7a3824") if b.phase == "failure" and b.hint_layer == 0 else INK
	var center := card.get_center()
	var gap := (6.5 if compact else 9.0) if not lines[1].is_empty() else 0.0
	var closing: bool = b.attempt.gesture_enabled() and b.target("HintClose").visible
	var available := card.size.x-18-(52.0 if closing else 0.0)
	var text_center := center-Vector2(26.0 if closing else 0.0,0)
	_rich_line(c,lines[0],text_center-Vector2(0,gap),13.5 if compact else 15,available,headline,alpha,"note-first")
	if closing:
		words(c,"收起",b.hint_action_rect(true).get_center(),11.0 if compact else 13.0,INK,alpha,"hint-close")
	if lines[1].is_empty():
		_marks.erase("note-second")
		return
	_rich_line(c,lines[1],text_center+Vector2(0,gap),12 if compact else 13,available-(36 if receipt else 0),INK,alpha,"note-second")


func _key(c: CanvasItem,b: Control,id: String,box: Rect2,copy: String,icon: String,primary: bool,alpha: float,content_alpha := 1.0,draw_skin := true) -> void:
	var button: Button = b.target(id)
	var down := button.is_pressed()
	var muted := button.disabled
	if draw_skin and primary:
		var skin := "return_pressed" if down else "return"
		var tint := Color("#c4b69b") if down else Color("#e1d3b7")
		if id != "Return":
			# Keep the existing narrow action's end caps and all button geometry.
			c.draw_texture_rect(texture(skin),box,false,_tone(tint,alpha))
		else:
			image(c,skin,box,alpha,tint)
	elif draw_skin:
		_tool_skin(c,box,muted,down,alpha)
	alpha *= content_alpha
	var size := 15.0 if b.layout.compact else 16.0
	var w := _text_width(c,copy,size)
	var symbol := (15.0 if b.layout.compact else 17.0) if not icon.is_empty() else 0.0
	if icon == "return_track":
		symbol = 11.5
	var spacing := GestureMark.INLINE_GAP if icon == "hint_lamp" else (4.0 if symbol else 0.0)
	# Four Chinese glyphs plus the turn icon fit both unchanged action targets.
	if icon == "return_track" or (id in ["Hint", "HintClose"] and b.hint_can_deepen()):
		size = _fit_size(size, 10.0, box.size.x-16.0,
			func(candidate): return _text_width(c,copy,candidate)+symbol+spacing)
		w = _text_width(c,copy,size)
	var center := box.get_center()
	if icon == "hint_lamp":
		center += GestureMark.INLINE_OFFSET
	var glyph := center-Vector2((w+spacing)*.5,0)
	var ink := Color("#beb6a7") if muted else SIGN_WHITE
	match icon:
		"back":
			c.draw_polyline(PackedVector2Array([glyph+Vector2(3,-5),glyph+Vector2(-3,0),glyph+Vector2(3,5)]),_tone(ink,alpha),1.6,true)
		"return_track":
			c.draw_arc(glyph,5.0,-PI*.5,PI*.85,18,_tone(ink,alpha),1.5,true)
			c.draw_polyline(PackedVector2Array([glyph+Vector2(-5,-2),glyph+Vector2(0,-5),glyph+Vector2(0,1)]),_tone(ink,alpha),1.5,true)
		"pause":
			for dx in [-2.5,2.5]:
				c.draw_line(glyph+Vector2(dx,-5),glyph+Vector2(dx,5),_tone(ink,alpha),2.2,true)
		"play","step":
			var pts := PackedVector2Array([glyph+Vector2(-4,-5.5),glyph+Vector2(5,0),glyph+Vector2(-4,5.5),glyph+Vector2(-4,-5.5)])
			c.draw_polyline(pts,_tone(ink,alpha),1.5,true)
			if icon == "step":
				c.draw_line(glyph+Vector2(6,-5),glyph+Vector2(6,5),_tone(ink,alpha),1.5,true)
		"hint":
			image(c,"hint",_box(glyph,symbol*1.1,symbol*1.42),alpha,Color("#d4b281"))
		"undo":
			image(c,"undo",_box(glyph,symbol,symbol),alpha,ink)
	words(c,copy,center+Vector2((symbol+spacing)*.5,0),size,ink,alpha,"key-"+id)
	_marks["key-group-"+id] = {"copy":copy,"width":w+symbol+spacing,"available":box.size.x-16.0,"center":center}


func _controls(c: CanvasItem,b: Control,alpha: float,draw_note := true) -> void:
	var shift := Vector2(0,36*(1-alpha))
	var tray: Rect2 = b.layout.tray
	var note: Rect2 = b.layout.guide
	tray.position += shift
	note.position += shift
	image(c,"leather",tray,alpha,Color("#7c8983"))
	if draw_note:
		_note(c,b,note,alpha)
	else:
		_paper_face(c,note,alpha)
	var ids := ["Undo","Hint","Trial"]
	var labels := ["撤销",b.hint_label(),"试运行"]
	var icons := ["undo","hint_lamp" if b.attempt.gesture_enabled() else "hint","play"]
	if b.phase == "run":
		ids = ["Review0","Review1","Review2"]
		labels = ["回编辑","下一拍","继续" if b._paused else "暂停"]
		icons = ["back","step","play" if b._paused else "pause"]
	for i in ids.size():
		if b.target(ids[i]).visible:
			var box: Rect2 = b.hint_action_rect(false) if ids[i] == "Hint" else b.layout.actions[i]
			box.position += shift
			if b.phase == "failure" and i == 2:
				var blend: float = b.fail_fx.button_alpha()
				# Sequential halves avoid ghosted Chinese glyphs sharing the same slot.
				var old_alpha := 0.0 if b.reduced else 1.0-clampf(blend*2.0,0.0,1.0)
				var new_alpha := blend if b.reduced else clampf(blend*2.0-1.0,0.0,1.0)
				_key(c,b,ids[i],box,"试运行","play",true,alpha,old_alpha)
				_failure_button_sheen(c,b,box,alpha)
				_key(c,b,ids[i],box,"返回改轨","return_track",true,alpha,new_alpha,false)
			else:
				_key(c,b,ids[i],box,labels[i],"" if ids[i] == "Hint" and b.hint_can_deepen() else icons[i],i==2,alpha)

	if b.target("HintClose").visible and not b.attempt.gesture_enabled():
		var close: Rect2 = b.hint_action_rect(true)
		close.position += shift
		_key(c,b,"HintClose",close,"收起","",false,alpha)


func _result(c: CanvasItem,b: Control) -> void:
	var pending: bool = b.phase == "pending_save"
	var card: Rect2 = b.layout.receipt
	card.position.y += b.motion.receipt_offset()
	_note(c,b,card,1.0,not pending)
	# Seat the stamp on the lower paper edge. Its approach/contact timing stays in Ceremony.
	var diameter := 17.0 if b.layout.compact else 23.0
	var stamp_area := card
	stamp_area.position.y = card.end.y-diameter-4.0
	b.motion.paint_stamp(c,stamp_area,diameter)
	var alpha: float = 1.0 if pending else b.motion.return_alpha()
	var box: Rect2 = b.layout.return
	box.position.y += (1.0-alpha)*8.0
	_key(c,b,"Return",box,b.return_label(),"play" if b.next_level() > 0 and b._continue_result else "back",true,alpha)
	b.motion.paint_return_sheen(c,box)


func goal(c: CanvasItem, b: Control, alpha_override := -1.0) -> void:
	var alpha: float = b.motion.hud_alpha() if alpha_override < 0.0 else alpha_override
	if alpha > 0.0:
		_goal(c, b, alpha)
		goal_dynamic(c, b, alpha)


func footer(c: CanvasItem, b: Control, alpha_override := -1.0, draw_note := true) -> void:
	var alpha: float = b.motion.hud_alpha() if alpha_override < 0.0 else alpha_override
	if alpha > 0.0 and (b.phase in ["edit","failure","run"] or (b.motion.playing and b.motion.time < .24)):
		_controls(c,b,alpha,draw_note)
	if b.motion.result_visible or b.phase == "pending_save":
		_result(c,b)
	var skip: float = b.motion.skip_alpha()
	if skip > 0:
		var pressed: bool = b.target("Skip").is_pressed()
		var center: Vector2 = b.layout.skip.get_center()
		var fill := Color("#243b37df")
		if pressed:
			center.y += 1.0
			fill = fill.darkened(.18)
		var compact: bool = b.layout.compact
		var face := _box(center, 104 if compact else 112, 34 if compact else 36)
		_pill(c, face, _tone(fill, skip), _tone(PAPER_EDGE, skip), roundi(face.size.y * .5))
		words(c, "跳过", center, 14, SIGN_WHITE, skip)


func footer_notes(c: CanvasItem, b: Control, alpha_override := -1.0) -> void:
	var alpha: float = b.motion.hud_alpha() if alpha_override < 0.0 else alpha_override
	if alpha > 0.0 and (b.phase in ["edit","failure","run"] or (b.motion.playing and b.motion.time < .24)):
		var note: Rect2 = b.layout.guide
		note.position += Vector2(0,36*(1-alpha))
		_note(c,b,note,alpha,false,false)


func hud(c: CanvasItem,b: Control) -> void:
	goal(c, b)
	footer(c, b)


func navigation(c: CanvasItem, b: Control) -> void:
	Nav.paint(c, b.target("Back"), b.target("Settings"))


static func dizzy_orbit(canvas: Rect2, id: String, at: Vector2, cell: float, neighbors: Array = []) -> Rect2:
	var radii := Vector2(.28,.09) * cell
	# Coral rides lower. Mint and nebula sit at opposite ends of their carts.
	var head: Vector2 = DIZZY_HEAD.get(id, DIZZY_HEAD.a)
	# In a vertical queue the usual halo can land on the wheels of the car above.
	# Tuck the smaller orbit beside the forehead, on the side facing away from the cart body.
	for other in neighbors:
		var gap: Vector2 = (at - other.at) / cell
		if other.id != id and gap.y > .45 and gap.y < 1.25 and absf(gap.x + head.x) < .64:
			radii = Vector2(.22, .08) * cell
			head += Vector2(-.32 if head.x < 0 else .32, .25)
			break
	var margin := radii + Vector2.ONE * (cell * DIZZY_STAR_RADIUS + 2.0)
	var center := (at + head * cell).clamp(canvas.position + margin, canvas.end - margin)
	return Rect2(center-radii, 2*radii)


func _dizzy_stars(c: CanvasItem, orbit: Rect2, cell: float, angle: float, alpha: float) -> void:
	var radii := orbit.size * .5
	var center := orbit.get_center()
	var path := PackedVector2Array()
	for i in 33:
		path.append(center + Vector2.from_angle(TAU*i/32.0)*radii)
	c.draw_polyline(path, _tone(Color("#ecc577"),alpha*.48), 1.0, true)
	for i in 3:
		var direction := Vector2.from_angle(angle + .28 + TAU*i/3.0)
		var star := center + direction*radii
		var depth := (direction.y+1.0)*.5
		var radius := cell * DIZZY_STAR_RADIUS * lerpf(.56,1.0,depth)
		var points := PackedVector2Array()
		for tip in 8:
			var length := radius if tip%2 == 0 else radius*.35
			points.append(star + Vector2.from_angle(PI*tip/4.0)*length)
		var ink := Color("#ecc577").lerp(Color("#fff5d6"),depth)
		c.draw_colored_polygon(points, _tone(ink,alpha*lerpf(.62,1.0,depth)))


func prepare_failure(b: Control) -> void:
	var cell := float(b.layout.cell)
	var exit: Vector2 = b.cell_center(Vector2i(int(b.attempt.level.exit.x), int(b.attempt.level.exit.y)))
	_prepare_failure(b, exit, cell)


func _prepare_failure(b: Control, exit: Vector2, cell: float) -> void:
	var fx: RefCounted = b.fail_fx
	var key := [fx.generation, exit, cell]
	if _failure_geometry_key == key:
		return
	_failure_geometry_key = key
	_failure_cycles.clear()
	_failure_barriers.clear()
	if fx.kind == "order":
		for attempt: Dictionary in fx.attempts:
			if str(attempt.id) not in fx.ids:
				continue
			var direction := (Vector2(attempt.to[0],attempt.to[1])-Vector2(attempt.from[0],attempt.from[1])).normalized()
			var middle: Vector2 = exit-direction*cell*.43
			var side := direction.orthogonal()
			var start := middle-side*cell*.30
			var end := middle+side*cell*.30
			var length := start.distance_to(end)
			var boundary := PackedVector2Array([start-direction*2.4,end-direction*2.4,end+direction*2.4,start+direction*2.4])
			var stripes: Array = []
			for i in range(-1,6):
				var u := float(i)*length/5.0
				var stripe := PackedVector2Array([
					start+side*u-direction*2.4,start+side*(u+length*.09)-direction*2.4,
					start+side*(u+length*.09+3.6)+direction*2.4,start+side*(u+3.6)+direction*2.4])
				for clipped in Geometry2D.intersect_polygons(stripe,boundary):
					stripes.append(clipped)
			_failure_barriers.append({"start":start,"end":end,"direction":direction,"stripes":stripes})
	if fx.kind == "cycle":
		for loop: Array in fx.cycle_paths.values():
			if loop.size() < 3:
				continue
			var curve := Curve2D.new()
			curve.bake_interval = 2.0
			var count := loop.size()-1
			for i in count:
				var at: Vector2 = b.cell_center(loop[i])
				var dirs: Array[Vector2] = [Vector2(loop[(i+count-1)%count]-loop[i]),Vector2(loop[i+1]-loop[i])]
				for point in _rail_path(at,dirs,cell*.5,0.0):
					if curve.point_count == 0 or curve.get_point_position(curve.point_count-1).distance_squared_to(point) > .001:
						curve.add_point(point)
			if curve.point_count < 2:
				continue
			curve.add_point(curve.get_point_position(0))
			var length := curve.get_baked_length()
			var points := PackedVector2Array()
			var distances := PackedFloat32Array()
			for d in range(0,ceili(length),2):
				points.append(curve.sample_baked(d))
				distances.append(d)
			points.append(curve.sample_baked(length))
			distances.append(length)
			_failure_cycles.append({"points":points,"distances":distances,"grid_size":points.size()-1,"length":length})


func _failure(c: CanvasItem, b: Control, exit: Vector2, cell: float) -> void:
	var fx: RefCounted = b.fail_fx
	if not fx.active:
		return
	var alpha: float = fx.effect_alpha()
	var time: float = fx.elapsed
	if fx.kind == "order":
		# Signal and barrier remain a clear, quiet stop sign after the rebound.
		if fx.reduced:
			alpha = 1.0
		var lamp := exit - Vector2(0, cell * (.045 + .86*.085))
		var blink := 0.0 if fx.reduced else sin(PI*clampf(time/.16,0.0,1.0))
		c.draw_circle(lamp,cell*.075,_tone(Color("#a74632").lerp(Color("#e88e6c"),blink*.72),alpha),true,-1,true)
		c.draw_circle(lamp-Vector2(.5,.6),cell*.036,_tone(Color("#f3a47c"),alpha),true,-1,true)
		_prepare_failure(b, exit, cell)
		var board_placement := _placement
		_placement *= Transform2D(0.0, Vector2.RIGHT * fx.barrier_shake())
		c.draw_set_transform_matrix(_placement)
		for barrier: Dictionary in _failure_barriers:
			var start: Vector2 = barrier.start
			var end: Vector2 = barrier.end
			var direction: Vector2 = barrier.direction
			c.draw_line(start,end,_tone(Color("#f4e2ca"),alpha*.9),4.8,true)
			for stripe: PackedVector2Array in barrier.stripes:
				c.draw_colored_polygon(stripe,_tone(Color("#ac503b"),alpha*.9))
			for at: Vector2 in [start,end]:
				c.draw_line(at-direction*3,at+direction*3,_tone(Color("#b8a082"),alpha),1.5,true)
		_placement = board_placement
		c.draw_set_transform_matrix(_placement)
	if fx.kind in ["collision","swap"] and not fx.reduced and time < .34:
		var puff := smoothstep(.04,.16,time)*(1.0-smoothstep(.16,.34,time))
		for contact: Vector2 in fx.contacts:
			var at: Vector2 = b.layout.grid.position+(contact+Vector2.ONE*.5)*cell
			var size := cell*lerpf(.30,.62,clampf(time/.34,0,1))
			image(c,"steam",_box(at,size,size),puff*.88)
			for side in [-1.0,1.0]:
				var star := at+Vector2(side*.22,-.16)*cell*lerpf(.6,1.2,time/.34)
				var points := PackedVector2Array()
				for tip in 10:
					var radius := cell*(.075 if tip%2 == 0 else .032)
					points.append(star+Vector2.from_angle(-PI*.5+TAU*tip/10.0+side*.18)*radius)
				c.draw_colored_polygon(points,_tone(Color("#f5ce8c"),puff))
				points.append(points[0])
				c.draw_polyline(points,_tone(Color("#aa653d"),puff),.8,true)
	if fx.kind in ["broken","reverse"]:
		var flash := alpha if fx.reduced else sin(PI*clampf(time/.34,0,1))
		for position: Vector2i in fx.blocked_cells:
			var at: Vector2 = b.cell_center(position)
			if not b.layout.grid.has_point(at):
				continue
			# Last-cell markers sit above the live number, never on a crate face.
			at += Vector2(.28,-.28)*cell
			var reach := cell*.09
			for signum in [-1.0,1.0]:
				var slash := Vector2(reach,reach*signum)
				c.draw_line(at-slash,at+slash,_tone(CREAM,flash),3.3,true)
				c.draw_line(at-slash,at+slash,_tone(ERROR,flash),1.8,true)
	if fx.kind == "reverse":
		# Repaint only the refused output port, preserving all legal arrows.
		var flash := alpha if fx.reduced else pow(sin(PI*2.0*clampf(time/.32,0,1)),2)
		for attempt: Dictionary in fx.attempts:
			if str(attempt.id) not in fx.ids:
				continue
			var key := "%d,%d" % [attempt.to[0],attempt.to[1]]
			if not b.attempt.level.junctions.has(key):
				continue
			var fixture: Dictionary = b.attempt.level.junctions[key]
			var direction: Vector2 = PORTS[fixture.output]
			var at := _screen_point(b,key)+direction*cell*.292
			_arrow(c,at-direction*cell*.13,at+direction*cell*.15,_tone(ERROR,flash),2.8)
	if fx.kind == "cycle" and not fx.reduced and time <= .34:
		_failure_cycle(c,b,cell)


func _failure_cycle(c: CanvasItem,b: Control,cell: float) -> void:
	_prepare_failure(b, b.cell_center(Vector2i(int(b.attempt.level.exit.x), int(b.attempt.level.exit.y))), cell)
	var progress: float = b.fail_fx.cycle_progress()
	var fade := 1.0-smoothstep(.16,.34,float(b.fail_fx.elapsed))
	for route: Dictionary in _failure_cycles:
		var head: float = route.length*progress
		var tail := maxf(0.0,head-cell*.85)
		var spine := PackedVector2Array()
		var pulse := PackedVector2Array()
		var points: PackedVector2Array = route.points
		var distances: PackedFloat32Array = route.distances
		var limit := ceili(head)
		for i in int(route.grid_size):
			var d := distances[i]
			if d >= limit:
				break
			spine.append(points[i])
			if d >= tail:
				pulse.append(points[i])
		var lead := _route_point(route, head)
		spine.append(lead)
		pulse.append(lead)
		if spine.size() > 1:
			c.draw_polyline(spine,_tone(ERROR,fade*.32),2.0,true)
		if pulse.size() > 1:
			c.draw_polyline(pulse,_tone(Color("#f0b091"),fade),3.2,true)


func _failure_button_sheen(c: CanvasItem,b: Control,box: Rect2,alpha: float) -> void:
	if b.reduced:
		return
	var time: float = b.fail_fx.elapsed
	if time < .38 or time > .56:
		return
	var progress := (time-.38)/.18
	var area := box.grow(-5.0)
	var x := lerpf(area.position.x-8.0,area.end.x+8.0,progress)
	# A narrow, softly sampled warm sweep remains within the original button.
	for band in 17:
		var at_x := x+band-8.0
		if at_x < area.position.x or at_x > area.end.x:
			continue
		var strength := (1.0-absf(band-8.0)/9.0)*sin(progress*PI)*.16*alpha
		c.draw_line(Vector2(at_x,area.position.y),Vector2(at_x,area.end.y),_tone(Color("#f1c67c"),strength),1.0,true)
