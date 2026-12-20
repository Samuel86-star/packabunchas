extends Control

signal back_requested(receipt: Dictionary)
signal continue_requested(receipt: Dictionary)
signal menu_requested
signal progress_changed
signal ui_click_requested
signal wallpaper_requested
signal postcard_requested

const CompletionAction := preload("res://shared/completion_action.gd")
const EdgeGlint := preload("res://shared/edge_glint.gd")
const PICTURE_CATALOG := preload("res://assets/chart-play/catalog.tres")
var _route_catalog: JSON
const Attempt := preload("res://scenes/star-chart-puzzle/chart_attempt.gd")
const Art := preload("res://scenes/star-chart-puzzle/chart_art.gd")
const Layout := preload("res://scenes/star-chart-puzzle/chart_layout.gd")
const Ceremony := preload("res://scenes/star-chart-puzzle/chart_ceremony.gd")
const Paint := preload("res://scenes/star-chart-puzzle/chart_board_paint.gd")
const Mount := preload("res://scenes/star-chart-puzzle/chart_wallpaper_mount.gd")
const CanvasText := preload("res://shared/canvas_text.gd")
const DESK := preload("res://scenes/star-chart-puzzle/chart_desk.gdshader")
const WELL := preload("res://scenes/star-chart-puzzle/chart_well.gdshader")
const THEATRE := preload("res://scenes/star-chart-puzzle/chart_theatre.gdshader")
const BURST_LIGHT := preload("res://scenes/star-chart-puzzle/chart_burst_light.gdshader")
const WELD := preload("res://scenes/star-chart-puzzle/chart_weld.gdshader")
const NavKeys := preload("res://shared/route_nav_keys.gd")
const Target := preload("res://shared/touch_target.gd")
const HintTarget := preload("res://scenes/packing/packing_hint_target.gd")
const HintChannel := preload("res://scenes/packing/packing_hint_channel.gd")
const GesturePaint := preload("res://shared/gesture_paint.gd")
const ChartGesturePaint := preload("res://scenes/star-chart-puzzle/chart_gesture_paint.gd")
const FONT := preload("res://assets/star-journal.ttf")
const LEATHER_LANTERN := Rect2(224, 240, 64, 91)
var LEATHER := load("res://assets/packing-play/leather.png") as Texture2D
const INVALID_CELL := Vector2i(-1, -1)
const NO_POINTER := -2
const ENTRY_END := 1.05
const ENTRY_RELEASE := 0.09

enum Gesture { IDLE, PRESS, PAGE, LIFT }

@onready var motion: Ceremony = $Ceremony

var result_elapsed := 0.0
var _return_glint: Control
var _glint_mesh := EdgeGlint.new()
var _glint_elapsed := 0.0
var _album_origin := false
var _next_picture: Texture2D
var _next_picture_id := ""
var _next_prewarm_pending := false
var _next_prewarm_serial := 0
var _continue_result := true
var attempt: Attempt
var layout: Dictionary = {}
var art: Art
var paint: Paint
var finish_marks: Dictionary = {}
var native_capsule := Rect2()
var teaching := false
var overlays := 0.0
var _minimum_hit := Vector2(44, 44)
var hint_phase := 1.0
var hint_breath: float:
	get:
		return 0.5 if _reduced else (0.5 + 0.5 * sin(motion.lamp_phase))
var preview := INVALID_CELL
var preview_alpha := 0.0
var drag_center := Vector2.ZERO
var drag_unit := 0.0
var drag_id := ""
var tray_shift := 0.0
var spin_id := ""
var spin_angle := 0.0
var spin_scale := 1.0
var travel: Dictionary = {}
var moved_tray: Dictionary = {}
var note := ""
var last_cell := INVALID_CELL
var rejected_cell := INVALID_CELL
var rejected_alpha := 0.0
var fixed_flash := ""
var fixed_alpha := 0.0
var snap_alpha := 0.0
var pressed_depth: Dictionary = {}
var rotate_departure := -1
var rotate_departure_alpha := 0.0
var tray_note_alpha := 1.0
var _menu_restart := false
var _reference_key := ""
var _peek := false
var _peek_timer: Tween
var entry_time := ENTRY_END
var _entry_tail := 0.0
var _entry_tail_start := 0.0
var entry_picture_alpha: float:
	get:
		if _entry_tail > 0:
			return _entry_tail_start * smoothstep(0.0, ENTRY_RELEASE, _entry_tail)
		return 1.0 - smoothstep(0.87, ENTRY_END, entry_time)
var entry_seam_alpha: float:
	get:
		return sin(PI * clampf((entry_time - 0.75) / 0.12, 0.0, 1.0)) if entry_time < 0.87 else 0.0
var entry_anchor_alpha: float:
	get:
		return sin(PI * clampf((entry_time - 0.87) / 0.18, 0.0, 1.0)) if entry_time < ENTRY_END else 0.0
var entry_reference_glow: float:
	get:
		return entry_anchor_alpha
var clean_streak := 0
var _tried_incorrectly: Dictionary = {}
var _wrong_piece := ""
var _wrong_times: Array[int] = []

var _layer: Control
var _edit_tray: Control
var _edit_tools: Control
var _canvas: Control
var _lamp: Control
var _lamp_vp: SubViewport
var _lamp_view: Control
var _lamp_layer: Control
var _curtain: Control
var _instruments: Control
var _burst_light: Control
var _frame_shadow: Control
var _well: TextureRect
var _board_stage: Control
var _board_static_vp: SubViewport
var _board_static_view: Control
var _board_static_layer: Control
var _board_dynamic: Control
var _drag_layer: Control
var _goal_vp: SubViewport
var _goal_view: Control
var _goal_layer: Control
var _goal_dynamic: Control
var _tools_vp: SubViewport
var _tools_view: Control
var _tools_layer: Control
var _nav_vp: SubViewport
var _nav_view: Control
var _nav_layer: Control
var _tray_vp: SubViewport
var _tray_view: Control
var _tray_layer: Control
var _tray_chrome_vp: SubViewport
var _tray_chrome_view: Control
var _tray_chrome_dynamic: Control
var _tray_chrome_layer: Control
var _picture: Control
var _welding: Control
var _dust: Control
var _ceremony_goal: Control
var _ceremony_nav: Control
var _desk: TextureRect
var _desk_material: ShaderMaterial
var _desk_crop: AtlasTexture
var _targets: Dictionary = {}
var _effective := Rect2()
var _active := false
var _reduced := false
var _returned := false
var _modal := false
var _pointer := NO_POINTER
var _gesture := Gesture.IDLE
var _trace_drag := false
var _lift_profile := {}
var _blocked_touches: Dictionary = {}
var _press := Vector2.ZERO
var _latest := Vector2.ZERO
var _grabbed := ""
var _fixed_press := ""
var _grab_offset := Vector2.ZERO
var _lift_amount := 0.0
var _modal_pointer := NO_POINTER
var _reference_press := Vector2.ZERO
var _spin_target := 0.0
var _tweens: Dictionary = {}
var _feedback_epoch := 0
var _animated_scene_last := false
var _afterglow_last := false
var _refresh_pending := false
var _drag_update_pending := false
var _picture_dirty := true
var _fit_key: Array = []
var _fit_serial := 0
var _cache_rects: Dictionary = {}
var _cache_keys: Dictionary = {}
var _cache_sizes: Dictionary = {}
var _cache_serials: Dictionary = {}
var _transparent_cache_material: CanvasItemMaterial
var _prewarm_started := false
var _prewarm_pending := false
var _prewarm_viewport: SubViewport
var _hint_channel = HintChannel.new()
@onready var _gesture_paint := ChartGesturePaint.new()
@onready var _gesture_lamp_canvas := Node2D.new()
@onready var _gesture_page_pause := Timer.new()
@onready var _channel_poll := HintChannel.ReceiptPoll.new()
var _hint_step: Dictionary = {}
var _gesture_first_frame := ""
var _gesture_play_page := -1
var _gesture_focused := true
var _gesture_paused := false
var _gesture_lamp := ""
var _gesture_free := 0
var _gesture_copy := ""
var _replay_breath_started := -1
var hint_selected := ""
var _hint_page := -1


func _ready() -> void:
	if WechatPlatform.is_wechat():
		var host: Variant = WechatPlatform.host()
		_trace_drag = host == null or host.traceInteractions == true
	_route_catalog = load("res://assets/stations/chart.tres") as JSON
	visibility_changed.connect(_sync_next_prewarm)
	hide()
	set_process(false)
	texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	art = Art.new()
	paint = Paint.new(self)
	_desk_material = ShaderMaterial.new()
	_desk_material.shader = DESK
	_desk = TextureRect.new()
	_desk.name = "Desk"
	_desk.texture = art.texture("observatory_desk_clean")
	_desk.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_desk.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_desk.material = _desk_material
	add_child(_desk)
	_layer = Control.new()
	_layer.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_layer)
	_transparent_cache_material = CanvasItemMaterial.new()
	_transparent_cache_material.blend_mode = CanvasItemMaterial.BLEND_MODE_PREMULT_ALPHA
	_lamp_vp = _make_cache_viewport()
	_lamp_view = _painter("LampStaticView", _paint_cache_view.bind("lamp"))
	_lamp = _painter("Lamp", paint.lamp)
	_lamp_layer = _painter("LampStatic", paint.lamp, null, _lamp_vp)
	_curtain = _painter("TheatreCurtain", paint.curtain, THEATRE)
	_instruments = _painter("Astrolabe", paint.instruments)
	_burst_light = _painter("BurstLight", paint.burst_light, BURST_LIGHT)
	_frame_shadow = _painter("FrameShadow", paint.frame_shadow)
	_well = TextureRect.new()
	_well.name = "RecessedParchment"
	_well.texture = art.texture("chart_empty_well")
	_well.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_well.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var well_material := ShaderMaterial.new()
	well_material.shader = WELL
	_well.material = well_material
	_board_stage = Control.new()
	_board_stage.name = "BoardStage"
	_board_stage.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_layer.add_child(_board_stage)
	_board_static_vp = _make_cache_viewport()
	_board_static_vp.add_child(_well)
	_board_static_view = _painter("BoardStaticView", _paint_cache_view.bind("board_static"), null, _board_stage)
	_board_static_layer = _painter("BoardStatic", paint.board_static, null, _board_static_vp)
	_board_dynamic = _painter("Picture", paint.board_dynamic)
	_board_dynamic.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	_picture = _board_dynamic
	_welding = _painter("GoldSeams", paint.weld, WELD)
	_dust = _painter("CelebrationDust", paint.dust)
	_tray_vp = _make_cache_viewport()
	_tray_chrome_vp = _make_cache_viewport()
	_tray_view = _painter("TrayStaticView", _paint_cache_view.bind("tray"))
	_tray_layer = _painter("TrayStatic", paint.tray_cache, null, _tray_vp)
	_tray_chrome_layer = _painter("TrayChromeStatic", paint.tray_chrome_cache, null, _tray_chrome_vp)
	_edit_tray = _painter("EditTray", paint.tray_dynamic)
	_edit_tray.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	_tray_chrome_view = _painter("TrayChromeView", _paint_cache_view.bind("tray_chrome"))
	_tray_chrome_dynamic = _painter("TrayChromeDynamic", paint.tray_chrome_dynamic)
	_tools_vp = _make_cache_viewport()
	_tools_view = _painter("ToolsStaticView", _paint_cache_view.bind("tools"))
	_tools_layer = _painter("ToolsStatic", paint.tools_cache, null, _tools_vp)
	_edit_tools = _painter("EditTools", paint.tools_dynamic)
	_edit_tools.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	_canvas = _painter("ChartArt", paint.draw)
	_canvas.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	_return_glint = _painter("ContinueGlint", _paint_return_glint)
	_return_glint.hide()
	_goal_vp = _make_cache_viewport()
	_goal_view = _painter("GoalStaticView", _paint_cache_view.bind("goal"))
	_goal_layer = _painter("GoalStatic", paint.goal_cache, null, _goal_vp)
	_goal_dynamic = _painter("GoalDynamic", paint.goal_dynamic)
	_ceremony_goal = _goal_view
	_nav_vp = _make_cache_viewport()
	_nav_view = _painter("NavigationStaticView", _paint_cache_view.bind("nav"))
	_nav_layer = _painter("NavigationStatic", paint.navigation_cache, null, _nav_vp)
	_ceremony_nav = _painter("CeremonyNavigation", paint.navigation_dynamic)
	_drag_layer = _painter("DragLayer", paint.drag)
	_drag_layer.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	_layer.add_child(_gesture_paint)
	_gesture_paint.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_gesture_paint.draw.connect(_gesture_drawing)
	_layer.add_child(_gesture_lamp_canvas)
	_gesture_lamp_canvas.draw.connect(_draw_gesture_lamp)
	_gesture_page_pause.one_shot = true
	_gesture_page_pause.wait_time = 0.35
	add_child(_gesture_page_pause)
	_gesture_page_pause.timeout.connect(_start_gesture_paint)
	_channel_poll.timeout.connect(_sync_hint_channel)
	add_child(_channel_poll)
	for region in ["board_static", "goal", "tools", "nav", "tray", "tray_chrome", "lamp"]:
		var view := get("_" + region + "_view") as Control
		view.material = _transparent_cache_material
		view.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	_target("Back", "返回选关", request_back)
	_target("Settings", "设置", func(): menu_requested.emit())
	_target("Reference", "查看原图", toggle_reference)
	_target("CloseReference", "返回拼图", toggle_reference)
	_target("Rotate", "顺时针旋转", _rotate)
	_target("ToolReference", "原图", toggle_reference)
	_target("CancelRestart", "回上局", _cancel_restart)
	_target("Hint", "提示", _hint)
	_target("SkipTeaching", "知道了", _hide_teaching)
	_target("HideNote", "收起", _hide_note)
	_target("Skip", "跳过演出", _skip)
	_target("Return", "返回航线", request_continue)
	_target("Wallpaper", "保存壁纸" if WechatPlatform.can_save_wallpaper() else "预览壁纸", request_wallpaper)
	_target("Postcard", "分享这幅画", request_postcard)
	visibility_changed.connect(_sync_process)
	motion.changed.connect(_motion_changed)
	motion.finished.connect(_start_result)
	resized.connect(func():
		if attempt != null:
			fit(_effective if _effective.has_area() else Rect2(Vector2.ZERO, size)))


func _painter(label: String, callback: Callable, shader: Shader = null, parent: Node = null) -> Control:
	var canvas := Control.new()
	canvas.name = label
	canvas.mouse_filter = Control.MOUSE_FILTER_IGNORE
	canvas.draw.connect(callback.bind(canvas))
	if shader != null:
		var material := ShaderMaterial.new()
		material.shader = shader
		canvas.material = material
	(_layer if parent == null else parent).add_child(canvas)
	return canvas


func _make_cache_viewport() -> SubViewport:
	var viewport := SubViewport.new()
	viewport.disable_3d = true
	viewport.transparent_bg = true
	viewport.gui_disable_input = true
	viewport.msaa_2d = Viewport.MSAA_DISABLED
	viewport.render_target_update_mode = SubViewport.UPDATE_DISABLED
	viewport.size = Vector2i.ONE
	add_child(viewport)
	return viewport


func _paint_cache_view(canvas: CanvasItem, region: String) -> void:
	var viewport := get("_" + region + "_vp") as SubViewport
	var rect: Rect2 = _cache_rects.get(region, Rect2())
	if viewport != null and rect.has_area():
		canvas.draw_texture_rect(viewport.get_texture(), rect, false)


func _cache_physical_size(rect: Rect2) -> Vector2i:
	var physical := CanvasText.physical_transform(_layer).get_scale().abs().max(Vector2.ONE)
	return Vector2i(maxi(1, ceili(rect.size.x * physical.x)), maxi(1, ceili(rect.size.y * physical.y)))


func _update_local_cache(region: String, rect: Rect2, physical_size: Vector2i) -> void:
	var viewport := get("_" + region + "_vp") as SubViewport
	var painter := get("_" + region + "_layer") as Control
	var view := get("_" + region + "_view") as Control
	if viewport == null or painter == null or view == null or not rect.has_area():
		return
	_cache_rects[region] = rect
	_cache_sizes[region] = physical_size
	if viewport.size != physical_size:
		viewport.size = physical_size
	var ratio := Vector2(physical_size) / rect.size
	if region == "nav":
		# The capsule can be entirely to the left of the centered board.
		# Keep the painter inside the viewport and translate only the ink.
		viewport.canvas_transform = Transform2D(0.0, ratio, 0.0, Vector2.ZERO)
		painter.size = rect.size
	else:
		viewport.canvas_transform = Transform2D(0.0, ratio, 0.0, -rect.position * ratio)
		painter.size = rect.end
	painter.queue_redraw()
	view.queue_redraw()
	viewport.render_target_update_mode = SubViewport.UPDATE_ONCE
	_cache_serials[region] = int(_cache_serials.get(region, 0)) + 1
	_disable_cache_after_draw(region, int(_cache_serials[region]))


func _disable_cache_after_draw(region: String, serial: int) -> void:
	# Two process frames preserve the existing gate; real rendering also confirms
	# that the UPDATE_ONCE texture reached frame_post_draw before it is disabled.
	await get_tree().process_frame
	await get_tree().process_frame
	if DisplayServer.get_name() != "headless":
		await RenderingServer.frame_post_draw
	var viewport := get("_" + region + "_vp") as SubViewport
	var view := get("_" + region + "_view") as Control
	if not is_instance_valid(viewport) or not is_instance_valid(view) or serial != int(_cache_serials.get(region, 0)):
		return
	if not view.is_visible_in_tree():
		await view.visibility_changed
		if is_instance_valid(viewport) and is_instance_valid(view) and serial == int(_cache_serials.get(region, 0)):
			_disable_cache_after_draw(region, serial)
		return
	viewport.render_target_update_mode = SubViewport.UPDATE_DISABLED


func _paint_ceremony_prewarm(canvas: CanvasItem) -> void:
	for texture: Texture2D in motion._textures.values():
		if texture != null:
			canvas.draw_texture_rect(texture, Rect2(Vector2.ZERO, Vector2.ONE * 2.0), false, Color(1, 1, 1, 0.004))
	if motion._particle_atlas != null:
		canvas.draw_texture_rect(motion._particle_atlas, Rect2(Vector2.ZERO, Vector2.ONE * 2.0), false, Color(1, 1, 1, 0.004))


func _paint_shader_prewarm(canvas: CanvasItem) -> void:
	if (canvas.material as ShaderMaterial).shader == WELD:
		# The real seams use the primitive variant, which a ColorRect never links.
		canvas.draw_multiline(PackedVector2Array([Vector2(0, 1), Vector2(2, 1)]), Color.WHITE, 2.0, true)
	else:
		canvas.draw_rect(Rect2(0, 0, 2, 2), Color.WHITE)


func _prewarm_result_reliefs() -> void:
	Mount._relief("impression", art.texture("observatory_wax_seal"), Color("84462f"), Color("f0cea1"), true)
	Mount._relief("tag", art.texture("paper_small_button"), Color("c9b58e"), Color("eedfc3"), true,
		Rect2i(12, 11, 88, 64))


func _prewarm_ceremony_resources() -> void:
	if _prewarm_started:
		return
	_prewarm_started = true
	if DisplayServer.get_name() == "headless":
		Mount.prepare_title_plaque(art)
		for part in ["back", "front", "flap"]:
			Mount.envelope_relief(art, part)
		_prewarm_result_reliefs()
		_prewarm_pending = false
		return
	# Let the visible board paint and settle before compiling ceremony GPU
	# shaders one per frame so level entry never stacks all compiles together.
	await get_tree().process_frame
	await get_tree().process_frame
	if not is_inside_tree() or not visible:
		_prewarm_pending = false
		return
	Mount.prepare_title_plaque(art)
	_prewarm_result_reliefs()
	# Each miss reads a texture back from the GPU and recolours it. Keep these
	# off the first result draw and out of the shader compilation frames.
	for part in ["back", "front", "flap"]:
		await get_tree().process_frame
		if not is_inside_tree() or not visible:
			_prewarm_pending = false
			return
		Mount.envelope_relief(art, part)
	var viewport := SubViewport.new()
	viewport.disable_3d = true
	viewport.transparent_bg = true
	viewport.gui_disable_input = true
	viewport.size = Vector2i(2, 2)
	viewport.render_target_update_mode = SubViewport.UPDATE_DISABLED
	_prewarm_viewport = viewport
	add_child(viewport)
	for shader: Shader in [THEATRE, BURST_LIGHT, WELD]:
		if not is_inside_tree() or not visible or not is_instance_valid(viewport):
			break
		var rect := _painter("CeremonyShaderPrewarm", _paint_shader_prewarm, shader, viewport)
		rect.size = Vector2.ONE * 2.0
		rect.queue_redraw()
		viewport.render_target_update_mode = SubViewport.UPDATE_ONCE
		await get_tree().process_frame
		await RenderingServer.frame_post_draw
		if is_instance_valid(rect):
			rect.queue_free()
	if is_inside_tree() and visible and is_instance_valid(viewport):
		var textures := _painter("CeremonyTexturePrewarm", _paint_ceremony_prewarm, null, viewport)
		textures.size = Vector2.ONE * 2.0
		textures.queue_redraw()
		viewport.render_target_update_mode = SubViewport.UPDATE_ONCE
		await get_tree().process_frame
		await RenderingServer.frame_post_draw
	if is_instance_valid(viewport):
		viewport.queue_free()
	if _prewarm_viewport == viewport:
		_prewarm_viewport = null
	_prewarm_pending = false


func _target(key: String, label: String, callback: Callable) -> void:
	var node: Button = HintTarget.new(label) if key == "Hint" else Target.new(label)
	node.name = key
	node.pressed.connect(func():
		if not _active or not node.is_visible_in_tree() or node.disabled:
			return
		_interrupt_entry()
		if key in ["Reference", "ToolReference", "CloseReference"] and _peek:
			return
		if key in ["CancelRestart", "Hint", "SkipTeaching", "HideNote"]:
			_ui_click()
		callback.call())
	if key in ["Reference", "ToolReference", "CloseReference"]:
		node.button_down.connect(_reference_down.bind(key))
		node.button_up.connect(_reference_up.bind(key))
	if key in ["Rotate", "ToolReference", "Hint", "Wallpaper", "Postcard", "Return", "Back", "Settings"]:
		node.button_down.connect(_press_skin.bind(key, true))
		node.button_up.connect(_press_skin.bind(key, false))
	else:
		node.button_down.connect(_redraw)
		node.button_up.connect(_redraw)
	_layer.add_child(node)
	_targets[key] = node


func target(key: String) -> Button:
	return _targets[key]


func _press_skin(key: String, down: bool) -> void:
	if key == "Return":
		_sync_process()
	var release := 0.09 if key in ["Rotate", "Wallpaper", "Postcard", "Return", "Back", "Settings"] else 0.10
	_animate(key, pressed_depth.get(key, 0.0), float(down), 0.06 if down else release,
		func(value: float): pressed_depth[key] = value)


func begin(session: Attempt, marks: Dictionary = {}, _introductory_levels_cleared := false) -> void:
	_cancel_next_prewarm()
	_stop_gesture()
	_clear_display_context(false)
	_gesture_copy = ""
	_channel_poll.reset()
	attempt = session
	attempt.share_hints_enabled = _hint_channel.configured("share")
	attempt.video_hints_enabled = _hint_channel.configured("video")
	result_elapsed = 0.0
	_menu_restart = false
	_continue_result = true
	_album_origin = false
	# WeChat badges use a small derivative. Never feed one to the puzzle.
	var prepared := _next_picture if not WechatPlatform.is_wechat() and _next_picture_id == str(session.puzzle.id) else null
	_next_picture = null
	_next_picture_id = ""
	finish_marks = marks.get(str(session.puzzle.id), {})
	art.configure(attempt.puzzle, prepared)
	_returned = false
	_feedback_epoch += 1
	note = ""
	_modal = false
	overlays = 0.0
	attempt.obscured = false
	teaching = attempt.puzzle.id == "J01" and not attempt.started and not attempt.completed
	motion.reset_for_board()
	_settle_input()
	_reset_drop_feedback()
	var first_visit := attempt.enter_for_first_time()
	if first_visit and not _reduced:
		entry_time = 0.0
		_sync_process()
	if attempt.completed:
		note = "通关待保存" if completion_pending_save() else ""
		motion.settle()
	elif not attempt.selected.is_empty():
		motion.reveal_rotate()
	show()
	fit(_effective if _effective.has_area() else Rect2(Vector2.ZERO, size))
	if not _prewarm_started:
		_prewarm_pending = DisplayServer.get_name() != "headless"
		_prewarm_ceremony_resources.call_deferred()


func fit(safe: Rect2) -> void:
	if attempt == null or not safe.has_area():
		return
	var fit_key := [safe, size, attempt.puzzle.id, get_viewport().get_stretch_transform()]
	if not layout.is_empty() and _fit_key == fit_key:
		_effective = safe
		return
	_fit_key = fit_key
	_fit_serial += 1
	_effective = safe
	_stop_gesture()
	_clear_display_context(false)
	_cancel_gesture()
	var profile := Layout.SMALL if size.y / maxf(safe.size.x, 1) < 1.99 else Layout.LARGE
	var factor := minf(safe.size.x / profile.x, size.y / profile.y)
	var host_bottom := ceilf(maxf(0.0, size.y - safe.end.y) / factor)
	layout = Layout.build(profile, attempt.puzzle, host_bottom)
	factor = minf(factor, safe.size.y / (profile.y - layout.safe_bottom))
	_layer.scale = Vector2.ONE * factor
	_layer.position = safe.position + Vector2((safe.size.x - profile.x * factor) * 0.5, 0)
	_layer.size = profile
	var viewport_units := WechatPlatform.logical_scale(get_viewport_rect().size)
	if not WechatPlatform.is_wechat():
		# A desktop window can also downsample the project canvas. Retain the
		# logical hit size on dense displays and compensate when downsampled.
		viewport_units /= get_viewport().get_stretch_transform().get_scale().abs().min(Vector2.ONE)
	_minimum_hit = Vector2.ONE * 44.0 * viewport_units / _layer.get_global_transform_with_canvas().get_scale().abs()
	_frame_shadow.queue_redraw()
	_well.position = layout.board.position
	_well.size = layout.board.size
	_desk.size = size
	var source: Array = art.background.master.pixelSize
	var source_size := Vector2(source[0], source[1])
	if layout.compact:
		_desk.texture = art.texture("observatory_desk_clean")
		_desk.material = _desk_material
		_desk_material.set_shader_parameter("view_size", size)
		_desk_material.set_shader_parameter("compact", true)
		_desk_material.set_shader_parameter("source_size", source_size)
		var crop: Dictionary = art.background.viewportCrop["320x568"]
		_desk_material.set_shader_parameter("transition_rows", Vector2(crop.transitionRowsAt2x[0], crop.transitionRowsAt2x[1]))
		_desk_material.set_shader_parameter("core_offset", float(crop.bodySourceYOffsetPx))
	else:
		if _desk_crop == null:
			_desk_crop = AtlasTexture.new()
		_desk_crop.atlas = art.texture("observatory_desk_clean")
		var atlas_size := _desk_crop.atlas.get_size()
		var cover := minf(atlas_size.x / size.x, atlas_size.y / size.y)
		var crop_size := size * cover
		_desk_crop.region = Rect2((atlas_size - crop_size) * 0.5, crop_size)
		_desk.texture = _desk_crop
		_desk.material = null
	var fixed_targets := {"Reference": "thumb", "ToolReference": "reference_tool", "CancelRestart": "replay_restore", "Hint": "hint",
		"SkipTeaching": "teach_hide", "HideNote": "teach_hide", "CloseReference": "thumb",
		"Skip": "skip", "Return": "return"}
	for key in fixed_targets:
		_place_target(key, layout[fixed_targets[key]])
	var back: Rect2 = layout.back
	_place_navigation(back, layout.menu)
	_refresh()


func _place_navigation(back: Rect2, _menu: Rect2, _result := false) -> void:
	var capsule := native_capsule if native_capsule.has_area() else WechatPlatform.capsule(size)
	var unit := NavKeys.local_unit(_targets.Back, _effective)
	NavKeys.place(_targets.Back, _targets.Settings,
		back.get_center().x - NavKeys.FIRST_CENTER_X * unit, back.get_center().y, unit, capsule)


func _place_target(key: String, bounds: Rect2) -> void:
	# The layout and painted button stay in authored coordinates; the input
	# surface must still span 44 viewport units after safe-area fitting.
	_targets[key].place(bounds, _minimum_hit)


func set_native_capsule(rect_in_view: Rect2) -> void:
	if native_capsule == rect_in_view:
		return
	native_capsule = rect_in_view
	if _lamp != null:
		_lamp.queue_redraw()
	if attempt != null and visible:
		_refresh()


func local_capsule() -> Rect2:
	if not native_capsule.has_area():
		return Rect2()
	return Rect2((native_capsule.position - _layer.position) / _layer.scale,
		native_capsule.size / _layer.scale)


func _tray_full_dynamic() -> bool:
	return _gesture == Gesture.PAGE or absf(tray_shift) > 0.05 or not spin_id.is_empty() \
		or not moved_tray.is_empty() or (not travel.is_empty() and travel.get("kind", "") != "settle")


func _tools_full_dynamic() -> bool:
	return (overlays > 0.001 and overlays < 0.999) or _tweens.has("ToolReference") or _tweens.has("Hint")


func _goal_full_dynamic() -> bool:
	return _tweens.has("note")


func _nav_full_dynamic() -> bool:
	return _tweens.has("Back") or _tweens.has("Settings")


func _lamp_full_dynamic() -> bool:
	return motion.playing or motion.settled or (motion.skipped and not motion.settled)


func _cache_button_presses(keys: Array) -> Array:
	var states: Array = []
	for key: String in keys:
		states.append((_targets[key] as Button).is_pressed())
	return states


func _sync_static_caches() -> void:
	if attempt == null or layout.is_empty() or not visible or art.picture == null:
		return
	var board_state := attempt._board()
	var answer := attempt.hint_answer()
	var recommended := attempt.hint_recommended()
	var result := result_layout()
	var nav_rect := (_targets.Back.visual_bounds as Rect2).merge(_targets.Settings.visual_bounds)
	for key in ["Back", "Settings"]:
		nav_rect = nav_rect.merge(NavKeys.visual_rect(_targets[key]))
	var rects := {
		"board_static": (layout.board_outer as Rect2).grow(8.0),
		"goal": (layout.goal as Rect2).grow(8.0),
		"tools": (layout.bar as Rect2).grow(8.0),
		"tray": (layout.tray as Rect2).merge(layout.plaque).merge(layout.note).grow(8.0),
		"tray_chrome": (layout.tray as Rect2).merge(layout.plaque).merge(layout.note).grow(8.0),
		"nav": nav_rect.grow(6.0),
		"lamp": (paint._lamp_boxes()[0] as Rect2).merge(paint._lamp_boxes()[1]).grow(8.0),
	}
	var keys := {
		"board_static": [layout, attempt.puzzle.id, attempt.completed and motion.clean_picture_visible()],
		"goal": [layout, attempt.puzzle.id, attempt.placed.size() if replay_restore_visible() else 0,
			attempt.save_ok, note, teaching, _gesture_copy,
			_menu_restart, _modal, overlays > 0.0, motion.settled, result.title,
			_cache_button_presses(["Reference", "CloseReference", "CancelRestart", "SkipTeaching", "HideNote"])],
		"tools": [layout, _gesture_lamp, _gesture_free, _gesture_copy, _modal, overlays,
			_cache_button_presses(["ToolReference", "Hint"])],
		"tray": [layout, board_state, _display_page(), _display_selected(), _hint_step, _gesture_page_pause.time_left, drag_id, attempt.candidates().size()],
		"tray_chrome": [layout, _display_page(), attempt.page_count(), attempt.completed, tray_action_copy()],
		"nav": [layout, attempt.completed, motion.settled, result,
			pressed_depth.get("Back", 0.0), pressed_depth.get("Settings", 0.0),
			NavKeys.visual_center(_targets.Back), NavKeys.visual_center(_targets.Settings),
			_cache_button_presses(["Back", "Settings"])],
		"lamp": [layout, native_capsule, motion.lamp_alpha()],
	}
	for region: String in rects:
		if (region in ["tray", "tray_chrome"] and _tray_full_dynamic()) or (region == "tools" and _tools_full_dynamic()) \
				or (region == "goal" and _goal_full_dynamic()) or (region == "nav" and _nav_full_dynamic()) \
				or (region == "lamp" and _lamp_full_dynamic()):
			continue
		var rect: Rect2 = rects[region]
		var physical_size := _cache_physical_size(rect)
		if _cache_keys.get(region) == keys[region] and _cache_sizes.get(region) == physical_size:
			continue
		_cache_keys[region] = keys[region]
		_update_local_cache(region, rect, physical_size)


func set_active(value: bool) -> void:
	if _active == value:
		return
	_active = value
	if not value:
		_stop_gesture()
		_clear_display_context(false)
		_settle_input()
	else:
		_sync_hint_channel()
		_sync_process()
	attempt.obscured = _modal or not _active
	motion.set_suspended(not _active)
	_refresh()


func set_reduced_motion(value: bool) -> void:
	_reduced = value
	motion.set_reduced_motion(value)
	if value:
		_stop_gesture()
		_clear_display_context(false)
		_settle_input()
		if attempt != null:
			attempt.obscured = _modal or not _active
			if attempt.completed and motion.settled:
				_start_result()
	elif _active and attempt != null and attempt.completed and motion.settled:
		_sync_process()
	_refresh()


func set_sound_enabled(value: bool) -> void:
	motion.set_sound_enabled(value)


func _entry_running() -> bool:
	return attempt != null and not attempt.completed and (entry_time < ENTRY_END or _entry_tail > 0.0)


func _result_running() -> bool:
	return (_active and not _returned and attempt != null and attempt.completed and motion.settled
		and result_elapsed < (.08 if _reduced else .28))


func _sync_process() -> void:
	var glint := return_glint_active()
	if _return_glint.visible != glint:
		_glint_elapsed = 0.0
		_return_glint.visible = glint
	set_process(_active and is_visible_in_tree() and (_entry_running() or _result_running() or _replay_breathing() or glint))


func _process(delta: float) -> void:
	_advance_entry(delta)
	if _replay_breathing():
		_gesture_lamp_canvas.queue_redraw()
	if _result_running():
		result_elapsed += delta
		_canvas.queue_redraw()
	elif _return_glint.visible:
		_glint_elapsed += delta
		_return_glint.queue_redraw()
	_sync_process()


func _start_result() -> void:
	var started := Time.get_ticks_usec()
	result_elapsed = 0.0
	_prewarm_next_picture()
	_refresh()
	_sync_process()
	if WechatPlatform.is_wechat():
		var refresh := Time.get_ticks_usec() - started
		var serial := _next_prewarm_serial
		if DisplayServer.get_name() != "headless":
			await RenderingServer.frame_post_draw
		if serial == _next_prewarm_serial and is_visible_in_tree():
			WechatPlatform.report("chart_result_ready", {"level": attempt.puzzle.id,
				"refreshMs": refresh / 1000.0, "firstFrameMs": (Time.get_ticks_usec() - started) / 1000.0,
				"previewReady": next_picture_preview() != null})


func result_reveal(primary := false) -> float:
	if primary and _continue_result and _next_prewarm_pending:
		return 0.0
	if _reduced:
		return smoothstep(0.0, .08, result_elapsed)
	return smoothstep(.14 if primary else .08, .28 if primary else .24, result_elapsed)


func result_offset(primary := false) -> float:
	return 0.0 if _reduced else 6.0 * (1.0 - result_reveal(primary))


func return_glint_active() -> bool:
	return (_active and not _reduced and not _returned and _continue_result and is_visible_in_tree()
		and attempt != null and attempt.completed and motion.settled and result_reveal(true) >= 1.0
		and _targets.Return.visible and not _targets.Return.is_pressed() and next_level() > 0)


func _paint_return_glint(canvas: CanvasItem) -> void:
	if return_glint_active():
		var box: Rect2 = _targets.Return.visual_bounds
		_glint_mesh.rebuild(box, box.size.y * 0.22)
		_glint_mesh.paint(canvas, _glint_elapsed)


func result_subtitle() -> String:
	if not attempt.save_ok or completion_pending_save():
		if not has_result_primary() or next_level() == 0:
			return "保存未成功，请点返回重试"
		return "保存未成功，请点继续或返回重试"
	var count := "%d/%d" % [attempt.placed.size(), attempt.puzzle.pieces.size()]
	var number := int(attempt.puzzle.number)
	var level: Dictionary = _route_catalog.data.levels[number - 1]
	if level.checkpoint:
		var chapters := ["一", "二", "三", "四", "五"]
		return "第%s章完成 · %s 已入画册" % [chapters[int(attempt.puzzle.chapterId) - 1], count]
	return "%s 完整拼合 · 已入画册" % count


func _advance_entry(delta: float) -> void:
	if not _active or (entry_time >= ENTRY_END and _entry_tail <= 0):
		return
	var before := entry_time
	entry_time = minf(entry_time + delta, ENTRY_END)
	_entry_tail = maxf(0.0, _entry_tail - delta)
	if before < 0.87 and entry_time >= 0.87 and not attempt.puzzle.preset.is_empty():
		motion.play_entry_anchor()
	_sync_process()
	_redraw()


func _interrupt_entry() -> void:
	if entry_time >= ENTRY_END:
		return
	_entry_tail_start = entry_picture_alpha
	_entry_tail = ENTRY_RELEASE
	entry_time = ENTRY_END
	_redraw()


func _ui_click() -> void:
	if _active and motion.sound_enabled and not _returned:
		ui_click_requested.emit()


func logical(view_point: Vector2) -> Vector2:
	return (view_point - _layer.position) / _layer.scale


func viewport_point(local_point: Vector2) -> Vector2:
	return _layer.position + local_point * _layer.scale


func _display_page() -> int:
	return _hint_page if _hint_page > 0 and attempt != null else attempt.page


func _display_selected() -> String:
	return hint_selected if not hint_selected.is_empty() else attempt.selected


func _page_pieces(page_number := 0) -> Array[String]:
	return attempt.page_pieces(_display_page() if page_number == 0 else page_number)


func _clear_display_context(redraw := true) -> void:
	_hint_page = -1
	hint_selected = ""
	if redraw and attempt != null:
		_refresh()


func _activate_display_page() -> void:
	if attempt == null:
		return
	if _hint_page > 0 and attempt.page != _hint_page:
		attempt.change_page(_hint_page)
	_hint_page = -1
	hint_selected = ""


func _activate_display_selection() -> void:
	if attempt == null:
		return
	if _hint_page > 0 and attempt.page != _hint_page:
		attempt.change_page(_hint_page)
	if not hint_selected.is_empty() and attempt.selected != hint_selected and hint_selected in attempt.page_pieces():
		attempt.select(hint_selected)
	_clear_display_context(false)
	_refresh()


func slot(id: String, page_number := 0) -> int:
	return _page_pieces(page_number).find(id)


func slot_rect(index: int, total := -1) -> Rect2:
	var box: Rect2 = layout.slots[index]
	var count: int = attempt.candidates().size() if total < 0 else total
	if count <= 3:
		var pitch: float = layout.slots[1].get_center().x - layout.slots[0].get_center().x
		box.position.x = layout.tray.get_center().x + (index - (count - 1) * .5) * pitch - box.size.x * .5
	return box


func tray_origin(id: String, x: float, unit: float, angle: float) -> Vector2:
	var points := art.trace(id, Vector2.ZERO, unit, angle)
	var low := INF
	var high := -INF
	for point in points:
		low = minf(low, point.y)
		high = maxf(high, point.y)
	return Vector2(x, layout.tray.get_center().y - (low + high) * .5)


func slot_point(id: String, page_number := 0) -> Vector2:
	var index := slot(id, page_number)
	return Vector2.ZERO if index < 0 else tray_origin(id, slot_rect(index).get_center().x,
		layout.piece_unit, PI * .5 * float(attempt.turns[id]))


func rotate_rect(index: int) -> Rect2:
	var grab := slot_rect(index)
	return Rect2(grab.get_center().x - 22, grab.position.y - 8 - 44, 44, 44)


func rotate_center(index: int, page_number := 0) -> Vector2:
	var hit := rotate_rect(index)
	var ids := _page_pieces(page_number)
	if index < 0 or index >= ids.size():
		return hit.get_center()
	# A quarter turn swaps the cut's width and height. Reserve the larger span
	# once for every orientation, keeping the face still during rapid turns.
	var half_span: float = art.turn_span[ids[index]] * layout.piece_unit * 0.5
	var upper_tip: float = layout.tray.get_center().y - half_span
	var bottom := minf(upper_tip - 4.0, hit.end.y - 1.0)
	return Vector2(hit.get_center().x, bottom - layout.rotate_d * 0.5)


func tray_action_copy() -> String:
	if attempt.candidates().is_empty():
		return ""
	return "- 拖拼片入图框，横滑翻页 -" if attempt.page_count() > 1 else "- 拖拼片入图框 -"


func piece_cell(id: String) -> Vector2i:
	var p := attempt.piece(id)
	return Vector2i(int(p.col), int(p.row))


func cell_center(cell: Vector2i) -> Vector2:
	var area: Rect2 = layout.board
	return area.position + (Vector2(cell) + Vector2(0.5, 0.5)) * float(layout.cell)


func drag_lift() -> float:
	return clampf(20.0 + 4.0 * float(layout.cell) / float(layout.piece_unit), 24.0, 32.0)


func drag_shadow_drop() -> float:
	return lerpf(2.0, 6.0, _lift_amount)


func peeks() -> Array[Dictionary]:
	var result: Array[Dictionary] = []
	if attempt.page_count() <= 1:
		return result
	var ids := attempt.candidates()
	var tray: Rect2 = layout.tray
	var y := float(layout.slots[0].get_center().y)
	var current := _display_page()
	for direction in [-1, 1]:
		var index := (current - 1) * 3 - 1 if direction < 0 else current * 3
		if index >= 0 and index < ids.size():
			var x := tray.position.x + 13 if direction < 0 else tray.end.x - 25
			result.append({"id":ids[index], "direction":direction, "rect":Rect2(x,y-36,12,72)})
	return result


func _motion_changed() -> void:
	if not visible or attempt == null or layout.is_empty():
		return
	_lamp.queue_redraw()
	if not _reduced and not attempt.hint.is_empty() and not attempt.hint_recommended().is_empty():
		_edit_tray.queue_redraw()
	var running := motion.playing or (motion.skipped and not motion.settled) or motion.rotate_player.is_playing()
	if running or _animated_scene_last:
		_redraw()
		_actions()
	elif motion.has_afterglow() or _afterglow_last:
		_dust.queue_redraw()
	_animated_scene_last = running
	_afterglow_last = motion.has_afterglow()


func _sync_board_pose() -> void:
	var frame: Rect2 = layout.board_outer
	var pivot := frame.get_center()
	var stage := paint._stage()
	var optical := Vector2(stage.get_center().x, stage.position.y + stage.size.y * 0.45)
	var center := pivot.lerp(optical, motion.frame_focus()) + motion.frame_offset()
	var zoom := motion.frame_scale()
	_board_stage.scale = Vector2.ONE * zoom
	_board_stage.position = center - pivot * zoom


func _redraw() -> void:
	var goal_alpha := motion.goal_alpha()
	_goal_view.position.y = -36.0 * (1.0 - goal_alpha)
	_goal_dynamic.position.y = _goal_view.position.y
	_goal_view.modulate = Color(goal_alpha, goal_alpha, goal_alpha, goal_alpha)
	_goal_dynamic.modulate.a = goal_alpha
	var navigation_alpha := motion.navigation_alpha()
	_nav_view.modulate = Color(navigation_alpha, navigation_alpha, navigation_alpha, navigation_alpha)
	_ceremony_nav.modulate.a = navigation_alpha
	var arrival := smoothstep(0.0, 0.25, entry_time)
	_desk.self_modulate = Color.WHITE.darkened((1.0 - arrival) * 0.07)
	_lamp.self_modulate = Color.WHITE.darkened((1.0 - arrival) * 0.16)
	_lamp_view.self_modulate = _lamp.self_modulate
	var darkened := maxf(0.45 * overlays, 0.24 * entry_picture_alpha)
	_edit_tray.self_modulate = Color.WHITE.darkened(darkened)
	_tray_chrome_dynamic.self_modulate = _edit_tray.self_modulate
	_tray_view.self_modulate = Color.WHITE.darkened(darkened)
	_tray_chrome_view.self_modulate = _tray_view.self_modulate
	var edit_alpha := motion.edit_alpha() if attempt.completed else 1.0
	var edit_offset := 36.0 * (1.0 - edit_alpha)
	for layer in [_edit_tray, _tray_chrome_dynamic, _edit_tools]:
		layer.position.y = edit_offset
		layer.modulate.a = edit_alpha
		layer.visible = edit_alpha > 0.001
	_tray_view.position.y = edit_offset
	_tools_view.position.y = edit_offset
	_tray_chrome_view.position.y = edit_offset
	_tray_view.modulate = Color(edit_alpha, edit_alpha, edit_alpha, edit_alpha)
	_tray_chrome_view.modulate = _tray_view.modulate
	_tools_view.modulate = _tray_view.modulate
	_tray_view.visible = edit_alpha > 0.001 and not _tray_full_dynamic()
	_tray_chrome_view.visible = _tray_view.visible
	_tools_view.visible = edit_alpha > 0.001 and not _tools_full_dynamic()
	_gesture_lamp_canvas.position.y = edit_offset
	_gesture_lamp_canvas.modulate = Color(edit_alpha, edit_alpha, edit_alpha, edit_alpha)
	_gesture_lamp_canvas.self_modulate = Color.WHITE.darkened(0.45 * overlays)
	_goal_view.visible = not _goal_full_dynamic()
	_goal_dynamic.visible = true
	_nav_view.visible = not _nav_full_dynamic()
	_ceremony_nav.visible = _nav_full_dynamic()
	_lamp_view.visible = not _lamp_full_dynamic()
	_lamp.visible = _lamp_full_dynamic()
	_curtain.visible = not motion.settled
	_instruments.visible = motion.playing
	_burst_light.visible = motion.playing
	_welding.visible = motion.playing and motion.clean_picture_visible()
	_dust.visible = not motion.settled and motion.theatre_active()
	_frame_shadow.visible = not motion.settled
	_board_stage.visible = not motion.settled
	_sync_board_pose()
	_sync_static_caches()
	_edit_tray.queue_redraw()
	_tray_chrome_dynamic.queue_redraw()
	_edit_tools.queue_redraw()
	_gesture_lamp_canvas.queue_redraw()
	_goal_dynamic.queue_redraw()
	_ceremony_nav.queue_redraw()
	_canvas.queue_redraw()
	_lamp.queue_redraw()
	_board_dynamic.queue_redraw()
	_drag_layer.queue_redraw()
	for layer in [_curtain, _instruments, _burst_light, _frame_shadow, _welding, _dust]:
		layer.queue_redraw()
	_picture_dirty = false


func _redraw_interaction() -> void:
	if _gesture == Gesture.PAGE:
		_edit_tray.queue_redraw()
	elif _gesture == Gesture.LIFT:
		_drag_layer.queue_redraw()
	if _picture_dirty:
		_board_dynamic.queue_redraw()
		_picture_dirty = false


func _queue_refresh() -> void:
	if _refresh_pending:
		return
	_refresh_pending = true
	_flush_refresh.call_deferred()


func _flush_refresh() -> void:
	if _refresh_pending:
		if _gesture in [Gesture.LIFT, Gesture.PAGE]:
			_refresh_interaction()
		else:
			_refresh()


func _refresh_interaction() -> void:
	_refresh_pending = false
	if _drag_update_pending:
		_update_drag()
	_redraw_interaction()


func _refresh() -> void:
	if attempt == null or layout.is_empty():
		return
	_refresh_pending = false
	if _drag_update_pending:
		_update_drag()
	var index := slot(_display_selected())
	if index >= 0:
		_place_target("Rotate", rotate_rect(index))
	motion.set_ambient_blocked(_gesture == Gesture.LIFT or _modal or overlays > 0)
	_actions()
	_update_lamp()
	_redraw()


func _actions() -> void:
	var result_filter := CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS if attempt.completed and motion.settled else CanvasItem.TEXTURE_FILTER_LINEAR
	_picture.texture_filter = result_filter
	_canvas.texture_filter = result_filter
	_well.visible = not (attempt.completed and motion.clean_picture_visible())
	var available := _active and visible and not _returned
	var unlocked := available and not _modal and overlays <= 0 and _gesture == Gesture.IDLE
	var editing := unlocked and not attempt.completed
	_targets.CloseReference.visible = available and _modal and _reference_key != "Reference"
	_targets.Back.visible = unlocked and (not attempt.completed or motion.can_return())
	_targets.Settings.visible = _targets.Back.visible
	_targets.Reference.visible = editing or (available and _reference_key == "Reference")
	_targets.ToolReference.visible = editing or (available and _modal)
	_targets.ToolReference.accessibility_name = "返回拼图" if _modal else "原图"
	_targets.CancelRestart.visible = editing and replay_restore_visible()
	_targets.Hint.visible = editing
	var rotate_ready := slot(_display_selected()) >= 0 and motion.rotation_alpha() > 0.02
	_targets.Rotate.visible = editing and rotate_ready and travel.get("id", "") != _display_selected() and absf(tray_shift) < 0.05
	_targets.SkipTeaching.visible = editing and teaching and _gesture_copy.is_empty()
	_targets.HideNote.visible = editing and not _gesture_copy.is_empty()
	_targets.Skip.visible = unlocked and attempt.completed and motion.can_skip()
	_targets.Return.visible = _targets.Back.visible and attempt.completed and has_result_primary()
	_targets.Return.accessibility_name = return_label()
	_targets.Back.accessibility_name = exit_label()
	var settled := unlocked and attempt.completed and motion.settled
	_targets.Wallpaper.visible = settled
	_targets.Postcard.visible = settled
	_targets.Wallpaper.disabled = not result_export_ready()
	_targets.Postcard.disabled = not result_export_ready()
	var result := result_layout()
	if motion.settled:
		_place_navigation(result.back, result.menu, true)
	else:
		var back: Rect2 = layout.back
		_place_navigation(back, layout.menu)
	_place_target("Return", result.next if motion.settled else layout["return"])
	_place_target("Wallpaper", result.wallpaper)
	_place_target("Postcard", result.postcard)
	if motion.settled:
		for key in ["Wallpaper", "Postcard", "Return"]:
			_targets[key].place(_targets[key].visual_bounds, _minimum_hit.max(Vector2(44, 44)))
	_sync_process()


func _notification(what: int) -> void:
	match what:
		NOTIFICATION_APPLICATION_PAUSED: _gesture_paused = true
		NOTIFICATION_APPLICATION_RESUMED: _gesture_paused = false
		NOTIFICATION_APPLICATION_FOCUS_OUT: _gesture_focused = false
		NOTIFICATION_APPLICATION_FOCUS_IN: _gesture_focused = true
	if what in [NOTIFICATION_APPLICATION_PAUSED, NOTIFICATION_APPLICATION_FOCUS_OUT]:
		if is_instance_valid(_channel_poll):
			_channel_poll.stop()
		_stop_gesture()
		_clear_display_context(false)
	if what in [NOTIFICATION_APPLICATION_RESUMED, NOTIFICATION_APPLICATION_FOCUS_IN]:
		_sync_hint_channel()
		_refresh()


func _input(event: InputEvent) -> void:
	if not _active or not visible:
		return
	if (event is InputEventScreenTouch or (event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT)) and event.pressed:
		_stop_gesture()
		_interrupt_entry()
	if not event is InputEventScreenTouch:
		return
	if event.pressed and _pointer >= 0 and event.index != _pointer:
		_blocked_touches[_pointer] = true
		_blocked_touches[event.index] = true
		_cancel_gesture()
	elif event.pressed and not _blocked_touches.is_empty():
		_blocked_touches[event.index] = true
	elif not event.pressed:
		_blocked_touches.erase(event.index)


func _gui_input(event: InputEvent) -> void:
	if not _active or attempt == null or layout.is_empty() or not _blocked_touches.is_empty():
		return
	if event is InputEventScreenTouch:
		if event.canceled:
			_cancel_gesture()
		elif event.pressed:
			_pointer_down(logical(event.position), event.index)
		else:
			_pointer_up(logical(event.position), event.index)
		accept_event()
	elif event is InputEventScreenDrag and (_pointer == event.index or _modal_pointer == event.index):
		_pointer_move(logical(event.position))
		accept_event()
	elif event.device != InputEvent.DEVICE_ID_EMULATION:
		if event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
			if event.is_canceled():
				_cancel_gesture()
			elif event.pressed:
				_pointer_down(logical(event.position), -1)
			else:
				_pointer_up(logical(event.position), -1)
			accept_event()
		elif event is InputEventMouseMotion and (_pointer == -1 or _modal_pointer == -1):
			_pointer_move(logical(event.position))
			accept_event()


func _pointer_down(point: Vector2, index: int) -> void:
	_interrupt_entry()
	if _modal:
		if _modal_pointer == NO_POINTER and _reference_close_area(point):
			_modal_pointer = index
			_reference_press = point
		return
	if overlays > 0 or _pointer != NO_POINTER or attempt.completed or _returned:
		return
	if not layout.tray.has_point(point):
		_clear_display_context(false)
		var cell := Layout.cell_at(layout.board, layout.cell, point)
		if cell != INVALID_CELL:
			for id in attempt.placed:
				if piece_cell(id) == cell:
					_pointer = index
					_gesture = Gesture.PRESS
					_fixed_press = id
					_refresh()
					break
		return
	_activate_display_page()
	_stop_motion("page")
	tray_shift = 0
	_pointer = index
	_gesture = Gesture.PRESS
	_press = point
	_latest = point
	_grabbed = ""
	var ids := attempt.page_pieces()
	for i in ids.size():
		if slot_rect(i).has_point(point):
			_grabbed = ids[i]
			_grab_offset = (point - slot_point(ids[i])) / float(layout.piece_unit)
			break
	_refresh()


func _pointer_move(point: Vector2) -> void:
	var previous := _gesture
	if _modal:
		if point.distance_to(_reference_press) >= 8:
			_modal_pointer = NO_POINTER
		return
	if not _fixed_press.is_empty():
		if Layout.cell_at(layout.board, layout.cell, point) != piece_cell(_fixed_press):
			_cancel_gesture()
		return
	_latest = point
	var delta := point - _press
	if _gesture in [Gesture.PRESS, Gesture.PAGE] and not _grabbed.is_empty() and -delta.y >= 9 and (_gesture != Gesture.PAGE or -delta.y >= delta.length() * 0.38):
		_start_lift()
	elif _gesture == Gesture.PRESS and absf(delta.x) >= 7 and absf(delta.x) > absf(delta.y) and attempt.page_count() > 1:
		_gesture = Gesture.PAGE
	if _gesture == Gesture.LIFT:
		_drag_update_pending = true
	elif _gesture == Gesture.PAGE:
		var limited := (delta.x > 0 and attempt.page == 1) or (delta.x < 0 and attempt.page == attempt.page_count())
		tray_shift = clampf(delta.x * (0.35 if limited else 1.0), -float(layout.tray.size.x), float(layout.tray.size.x))
	if previous != _gesture:
		if _trace_drag and _gesture == Gesture.LIFT:
			_trace_refresh(_lift_profile)
		else:
			_refresh()
	else:
		_queue_refresh()


func _trace_refresh(profile: Dictionary) -> void:
	var before := int(_cache_serials.get("tray", 0))
	var started := Time.get_ticks_usec()
	_refresh()
	profile.refreshMs = (Time.get_ticks_usec() - started) / 1000.0
	# A cache request is synchronous. Its subsequent painting is part of the host frame.
	profile.trayBakes = int(_cache_serials.get("tray", 0)) - before


func _pointer_up(point: Vector2, index: int) -> void:
	if _modal or overlays > 0:
		if index == _modal_pointer:
			_modal_pointer = NO_POINTER
			if _modal and _reference_close_area(point) and point.distance_to(_reference_press) < 8:
				toggle_reference()
		return
	if index != _pointer or _pointer == NO_POINTER:
		return
	_latest = point
	var delta := point - _press
	var stage := _gesture
	var release: Dictionary
	_pointer = NO_POINTER
	_gesture = Gesture.IDLE
	if not _fixed_press.is_empty():
		var id := _fixed_press
		_fixed_press = ""
		if Layout.cell_at(layout.board, layout.cell, point) == piece_cell(id):
			_ui_click()
			_show_fixed(id)
	elif stage == Gesture.LIFT:
		release = _commit_release()
	elif stage == Gesture.PAGE:
		var page_delta := -signi(int(delta.x)) if absf(delta.x) >= 28 and absf(delta.x) > absf(delta.y) else 0
		_turn_page(attempt.page + page_delta)
	elif stage == Gesture.PRESS and delta.length() < 8 and not _grabbed.is_empty():
		if attempt.selected == _grabbed:
			_rotate()
		else:
			_select(_grabbed)
	if stage != Gesture.LIFT:
		attempt.end_tray_gesture()
	_grabbed = ""
	if stage == Gesture.LIFT and _trace_drag:
		_trace_refresh(release)
		WechatPlatform.report("chart_interaction", {"phase": "end", "name": "drag",
			"lift": _lift_profile, "release": release})
		_lift_profile = {}
	else:
		_refresh()


func _select(id: String, play_sound := true) -> void:
	_stop_gesture()
	_clear_display_context(false)
	var previous := slot(attempt.selected)
	var previous_alpha := motion.rotation_alpha()
	if attempt.selected != id and attempt.select(id):
		note = ""
		spin_id = ""
		if previous >= 0:
			rotate_departure = previous
			_animate("departure", previous_alpha, 0, 0.08, func(value: float): rotate_departure_alpha = value)
		tray_note_alpha = 1.0
		motion.reveal_rotate()
		if play_sound:
			motion.play_sfx("chart_select")


func _start_lift() -> void:
	if _trace_drag:
		WechatPlatform.report("chart_interaction", {"phase": "start", "name": "drag", "level": attempt.puzzle.id})
		_lift_profile = {"selection": "same" if attempt.selected == _grabbed else (
			"first" if attempt.selected.is_empty() else "switch")}
	var started := Time.get_ticks_usec() if _trace_drag else 0
	_gesture = Gesture.LIFT
	_select(_grabbed, false)
	if _trace_drag:
		_lift_profile.selectMs = (Time.get_ticks_usec() - started) / 1000.0
	_stop_motion("reject")
	rejected_alpha = 0.0
	rejected_cell = INVALID_CELL
	_stop_motion("spin")
	spin_id = ""
	_stop_motion("page")
	_stop_motion("reorder")
	_stop_motion("travel")
	travel.clear()
	moved_tray.clear()
	tray_shift = 0
	attempt.begin_drag()
	drag_id = _grabbed
	preview = INVALID_CELL
	preview_alpha = 0.0
	_lift_amount = 1.0 if _reduced else 0.0
	motion.play_sfx("chart_lift")
	if not _reduced:
		_animate("lift", 0, 1, 0.11, func(value: float):
			_lift_amount = value
			_update_drag(), Tween.TRANS_QUAD)
	_update_drag()
	if _trace_drag:
		_lift_profile.setupMs = (Time.get_ticks_usec() - started) / 1000.0 - _lift_profile.selectMs


func _update_drag() -> void:
	_drag_update_pending = false
	drag_unit = lerpf(layout.piece_unit, layout.cell, _lift_amount)
	drag_center = _latest - _grab_offset * drag_unit - Vector2(0, drag_lift() * _lift_amount)
	var anchor := _latest - _grab_offset * float(layout.cell) - Vector2(0, drag_lift())
	var current := Layout.cell_at(layout.board, layout.cell, anchor)
	if current != preview:
		preview = current
		_picture_dirty = true
		preview_alpha = 0 if not _reduced else 1
		_animate("preview", preview_alpha, 1, 0.08, func(value: float): preview_alpha = value)


func _commit_release() -> Dictionary:
	_stop_motion("lift")
	var id := drag_id
	var start := drag_center
	var unit := drag_unit
	# The drop evaluates the final finger coordinate at the settled grab offset.
	_lift_amount = 1
	_update_drag()
	var cell := preview
	var origin := slot_point(id)
	var previous: Array[String] = attempt.page_pieces()
	var previous_page := attempt.page
	var angle := float(attempt.turns[id]) * PI * 0.5
	var started := Time.get_ticks_usec()
	var result := attempt.release_piece(id, cell.y, cell.x)
	var placed := Time.get_ticks_usec() if _trace_drag else 0
	attempt.end_tray_gesture()
	var resolved := Time.get_ticks_usec()
	var progress_usec := 0
	_record_drop_feedback(id, str(result.reason))
	drag_id = ""
	preview = INVALID_CELL
	if result.ok:
		_menu_restart = false
		_stop_motion("tray_note")
		tray_note_alpha = 1.0
		note = ""
		last_cell = cell
		var end := cell_center(cell)
		if attempt.completed:
			note = "通关待保存" if completion_pending_save() else ""
			var tier := "C" if not result.firstClear else ("B" if not finish_marks.is_empty() else "A")
			motion.begin(tier, clean_streak)
		else:
			motion.play_snap(clean_streak)
			if not _reduced:
				snap_alpha = 1.0 + 0.08 * maxi(0, clean_streak - 1)
				_flight(id, end, end, float(layout.cell) * 1.03, layout.cell, 0.0, 0.12, "settle")
				_animate("snap", snap_alpha, 0, 0.22, func(value: float): snap_alpha = value)
			else:
				snap_alpha = 0
			_reorder(previous, previous_page)
			if WechatPlatform.is_wechat() and attempt.candidates().size() == 1:
				_warm_last_piece_preview()
		if attempt.completed and not completion_pending_save():
			var progress_started := Time.get_ticks_usec() if _trace_drag else 0
			progress_changed.emit()
			if _trace_drag:
				progress_usec = Time.get_ticks_usec() - progress_started
		if WechatPlatform.is_wechat() and attempt.completed:
			WechatPlatform.report("station_action", {"action": "chart_finish", "resolveMs": (resolved - started) / 1000.0,
				"setupMs": (Time.get_ticks_usec() - resolved) / 1000.0})
	else:
		motion.play_sfx("chart_reject")
		match result.reason:
			"wrong-slot":
				_short_note("先按住左下角核对原图" if _wrong_times.size() >= 3 else "换个位置试试")
			"wrong-turn":
				_short_note("位置对了，转一转")
			"occupied":
				_short_note("这里已有拼片")
		if result.reason == "wrong-turn":
			rejected_cell = cell
			rejected_alpha = 1
			_animate("reject", 1, 0, 0.32 if not _reduced else 0.18, func(value: float): rejected_alpha = value)
		if not _reduced:
			_flight(id, start, origin, unit, layout.piece_unit, angle, 0.19, str(result.reason))
		motion.reveal_rotate()
	if not _trace_drag:
		return {}
	return {"result": str(result.reason), "saveOk": attempt.save_ok,
		"resolveMs": (placed - started) / 1000.0, "endTrayMs": (resolved - placed) / 1000.0,
		"progressMs": progress_usec / 1000.0,
		"feedbackMs": (Time.get_ticks_usec() - resolved - progress_usec) / 1000.0}


func _record_drop_feedback(id: String, reason: String) -> void:
	if reason == "valid":
		clean_streak = 0 if _tried_incorrectly.has(id) else mini(clean_streak + 1, 4)
		_tried_incorrectly.erase(id)
	elif reason in ["wrong-slot", "occupied", "wrong-turn"]:
		clean_streak = 0
		_tried_incorrectly[id] = true
	if reason != "wrong-slot" or _wrong_piece != id:
		_wrong_times.clear()
	_wrong_piece = id
	if reason == "wrong-slot":
		var now := Time.get_ticks_msec()
		while not _wrong_times.is_empty() and (now - _wrong_times[0] > 3000 or _wrong_times.size() >= 3):
			_wrong_times.pop_front()
		_wrong_times.append(now)


func _reset_drop_feedback() -> void:
	clean_streak = 0
	_tried_incorrectly.clear()
	_wrong_times.clear()
	_wrong_piece = ""


func _reorder(previous: Array[String], previous_page: int) -> void:
	moved_tray.clear()
	if _reduced:
		return
	if attempt.page < previous_page:
		tray_shift = -float(layout.tray.size.x)
		_animate("page", tray_shift, 0, 0.18, func(v: float): tray_shift = v,
			Tween.TRANS_CUBIC, Tween.EASE_OUT, 0.06)
		return
	var next := attempt.page_pieces()
	for i in next.size():
		var before := previous.find(next[i])
		var start: Vector2 = tray_origin(next[i], slot_rect(before, attempt.candidates().size() + 1).get_center().x, layout.piece_unit, PI * .5 * float(attempt.turns[next[i]])) if before >= 0 else Vector2(layout.tray.end.x + 22, slot_point(next[i]).y)
		moved_tray[next[i]] = {"start":start,"t":0.0}
	_animate("reorder", 0, 1, 0.18, func(value: float):
		for item in moved_tray.values():
			item.t = value
		if value >= 1:
			moved_tray.clear())


func _turn_page(to_page: int) -> void:
	_stop_gesture()
	_clear_display_context(false)
	var before := attempt.page
	if attempt.change_page(to_page):
		_stop_motion("tray_note")
		tray_note_alpha = 1.0
		note = ""
		tray_shift += (to_page - before) * float(layout.tray.size.x)
		motion.play_sfx("chart_page")
	_animate("page", tray_shift, 0, 0.15 if before == attempt.page else 0.18, func(value: float): tray_shift = value)
	_refresh()


func _rotate() -> void:
	_activate_display_selection()
	if attempt.selected.is_empty():
		return
	var id := attempt.selected
	var prior := PI * 0.5 * float(attempt.turns[id])
	var base := spin_angle if spin_id == id else prior
	var from_scale := spin_scale if spin_id == id else 1.0
	_spin_target = _spin_target + PI * 0.5 if spin_id == id else prior + PI * 0.5
	var finishing := _spin_target
	if not attempt.rotate():
		return
	note = ""
	motion.play_sfx("chart_rotate")
	spin_id = id
	_animate("spin", 0, 1, 0.17, func(f: float):
		var angle_progress: float = Tween.interpolate_value(0.0, 1.0, f, 1.0, Tween.TRANS_CUBIC, Tween.EASE_IN_OUT)
		spin_angle = lerpf(base, finishing, angle_progress)
		spin_scale = lerpf(from_scale, Layout.TURN_SCALE, f * 4) if f < 0.25 else lerpf(Layout.TURN_SCALE, 1.0, clampf((f - 0.75) * 4, 0, 1))
		if f >= 1:
			spin_id = "", Tween.TRANS_LINEAR)
	_refresh()


func tray_guidance_visible() -> bool:
	return not attempt.candidates().is_empty()


func replay_restore_visible() -> bool:
	return _menu_restart and not _modal and overlays <= 0 and not teaching and not attempt.completed


func _cancel_restart() -> void:
	if not replay_restore_visible() or attempt.history.is_empty() or attempt.history.back().kind != "restart":
		return
	if attempt.undo():
		_menu_restart = false
		_reset_drop_feedback()
		note = ""
		_settle_input()
		if attempt.completed:
			motion.settle()
		elif not attempt.selected.is_empty():
			motion.reveal_rotate()
		_refresh()


func _flight(id: String, from: Vector2, to: Vector2, old_size: float, new_size: float, angle: float,
		duration: float, kind: String) -> void:
	travel = {"id":id,"center":from,"unit":old_size,"angle":angle,"kind":kind}
	_animate("travel", 0, 1, duration, func(f: float):
		var t := 1.0 - pow(1.0 - f, 3.0)
		travel.center = from.lerp(to, t)
		travel.unit = lerpf(old_size, new_size, t)
		var wobble := minf(f * duration / 0.12, 1.0)
		travel.angle = angle + deg_to_rad(2.5) * sin(wobble * TAU) if kind == "wrong-turn" else angle
		if f >= 1:
			travel.clear(), Tween.TRANS_LINEAR)


func _show_fixed(id: String) -> void:
	fixed_flash = id
	fixed_alpha = 1
	_animate("fixed", 1, 0, 0.16, func(v: float): fixed_alpha = v)
	_short_note("已固定")


func _short_note(copy: String) -> void:
	note = copy
	_feedback_epoch += 1
	var current := _feedback_epoch
	get_tree().create_timer(1.4).timeout.connect(func():
		if current == _feedback_epoch and note == copy:
			note = ""
			_refresh())


func _request_gesture_hint() -> void:
	if attempt == null:
		return
	var pending: Dictionary = attempt.gesture.get("pending", {})
	if not pending.is_empty() and pending.get("phase", "") != "earned":
		if not _hint_channel.enabled():
			_gesture_feedback("上次指引暂时无法领取")
			return
		_sync_hint_channel()
		if attempt.gesture.get("pending", {}).get("phase", "") != "earned":
			return
	var status := attempt.gesture_status()
	if status.state in ["share", "video"]:
		var channel: String = status.state
		var order := attempt.confirm_gesture(channel, _gesture_can_present, _hint_channel.available(channel))
		_handle_gesture(order)
		if order.get("state") == "waiting":
			_apply_hint_receipt(channel, order.request_id, _hint_channel.start(channel, order.request_id))
		return
	var step := attempt.request_gesture(_gesture_can_present)
	HintChannel.acknowledge_claim(_hint_channel, status, step)
	_handle_gesture(step)


func _sync_hint_channel() -> void:
	if attempt == null or not _active or not _gesture_focused or _gesture_paused or not _hint_channel.enabled():
		return
	var pending: Dictionary = attempt.gesture.get("pending", {})
	if pending.is_empty() or pending.get("phase", "") != "waiting":
		return
	_apply_hint_receipt(str(pending.channel), str(pending.id), _hint_channel.result(str(pending.channel), str(pending.id)))


func _apply_hint_receipt(channel: String, id: String, outcome: String) -> void:
	var receipt := _channel_poll.resolve(attempt, _hint_channel, channel, id, outcome)
	if receipt.is_empty():
		return
	if receipt.get("state") == "blocked" or receipt.has("reason"):
		if receipt.get("reason") == "save_failed":
			_gesture_feedback("暂未保存，稍后再点「提示」查看。")
			_refresh()
		else:
			_handle_gesture(receipt)
		return
	if receipt.get("state") == "pending" and receipt.get("phase") == "earned":
		_gesture_feedback("已得一次指引，点「提示」查看。")
	else:
		_gesture_feedback("这次指引暂无法领取")
	_refresh()


func _handle_gesture(result: Dictionary) -> void:
	match str(result.get("state", "blocked")):
		"authorized", "replay":
			_stop_gesture()
			_hint_step = result.action.duplicate(true)
			_gesture_copy = ""
			_gesture_first_frame = str(result.get("request_id", "")) if result.get("state") == "authorized" or result.get("awaiting_first_frame", false) else ""
			_prepare_gesture()
		"pending":
			if result.get("phase", "") == "earned":
				_gesture_feedback("上次指引待领取")
		_:
			match str(result.get("reason", "")):
				"finish": _gesture_feedback("只剩最后一片，试试看")
				"exhausted": _gesture_feedback("本局提示已用完")
				"save_failed": _gesture_feedback("暂时无法保存，请重试")
				"ownership": _gesture_feedback("存档已变化，请重进本关")
				"layout": _gesture_feedback("稍后再点提示")
				"attempt": _gesture_feedback("请重进本关再看")
				_: _gesture_feedback("这次指引暂无法领取")
	_refresh()


func _gesture_feedback(message: String) -> void:
	_stop_gesture()
	_hint_step.clear()
	_gesture_copy = message


func _gesture_action_id(action: Dictionary) -> String:
	return str(action.get("id", ""))


func _gesture_target_page(action: Dictionary) -> int:
	var index := attempt.candidates().find(_gesture_action_id(action))
	return -1 if index < 0 else floori(index / 3.0) + 1


func _prepare_gesture() -> void:
	if _hint_step.is_empty():
		return
	var id := _gesture_action_id(_hint_step)
	var target_page := _gesture_target_page(_hint_step)
	if target_page < 0:
		_gesture_feedback("稍后再点提示")
		return
	var needs_settle := target_page != _display_page() or _display_selected() != id or absf(tray_shift) >= 0.05
	_hint_page = target_page
	hint_selected = id
	_gesture_play_page = target_page
	for key in ["page", "reorder", "spin", "travel"]:
		_stop_motion(key)
	tray_shift = 0.0
	moved_tray.clear()
	spin_id = ""
	travel.clear()
	motion.reveal_rotate()
	_refresh()
	if needs_settle:
		_gesture_page_pause.start()
	else:
		_start_gesture_paint()


func _start_gesture_paint() -> void:
	if _hint_step.is_empty() or not _active or not _gesture_focused or _gesture_paused:
		return
	if _gesture_play_page != _display_page() or _display_selected() != _gesture_action_id(_hint_step) or absf(tray_shift) >= 0.05:
		_stop_gesture()
		return
	_refresh()
	if not _gesture_paint.start(_hint_step, _reduced, _gesture_spec):
		_gesture_feedback("稍后再点提示")
	_sync_process()


func _stop_gesture() -> void:
	_gesture_first_frame = ""
	_gesture_play_page = -1
	if is_instance_valid(_gesture_page_pause):
		_gesture_page_pause.stop()
	if is_instance_valid(_gesture_paint):
		_gesture_paint.stop()


func _gesture_drawing() -> void:
	if _gesture_first_frame.is_empty() or not _gesture_paint.is_visible_in_tree():
		return
	var id := _gesture_first_frame
	_gesture_first_frame = ""
	if not attempt.gesture_mark_presented(id):
		_gesture_feedback("上次指引待领取")
		_refresh()


func _gesture_can_present(action: Dictionary) -> bool:
	if not _active or not is_visible_in_tree() or not _gesture_focused or _gesture_paused:
		return false
	return ChartGesturePaint.can_present(_gesture_spec(action, true))


static func _outline_bounds(points: PackedVector2Array) -> Rect2:
	if points.is_empty():
		return Rect2()
	var low := points[0]
	var high := points[0]
	for point in points:
		low = low.min(point)
		high = high.max(point)
	return Rect2(low, high - low)


func _gesture_badge_center(knob: Rect2, source: Rect2, hand: Rect2, bounds: Rect2) -> Vector2:
	for offset in [Vector2(-28, -20), Vector2(-28, 20), Vector2(25, -20), Vector2(0, -31)]:
		var at: Vector2 = knob.get_center() + offset
		at.x = clampf(at.x, bounds.position.x + 9.5, bounds.end.x - 9.5)
		at.y = clampf(at.y, bounds.position.y + 9.5, bounds.end.y - 9.5)
		var box := Rect2(at - Vector2.ONE * 9.5, Vector2.ONE * 19)
		if not bounds.encloses(box) or box.intersects(knob.grow(2)) or box.intersects(source.grow(2)) or box.intersects(hand) or box.intersects(layout.plaque):
			continue
		var blocked := false
		for dot in Layout.dots(layout, attempt.page_count()):
			if box.grow(2.8).has_point(dot):
				blocked = true
				break
		if not blocked:
			return at
	return Vector2.INF


func _gesture_spec(action: Dictionary, probe := false) -> Dictionary:
	var id := _gesture_action_id(action)
	if id.is_empty() or id not in attempt.candidates():
		return {}
	var page := _gesture_target_page(action) if probe else _display_page()
	var ids := attempt.page_pieces(page)
	var index := ids.find(id)
	if index < 0:
		return {}
	var start_turn := int(attempt.turns[id])
	var angle := float(start_turn) * PI * 0.5
	var source := tray_origin(id, slot_rect(index).get_center().x, float(layout.piece_unit), angle)
	var knob_center := rotate_center(index, page)
	var knob := Rect2(knob_center - Vector2.ONE * float(layout.rotate_d) * 0.5, Vector2.ONE * float(layout.rotate_d))
	var target := cell_center(piece_cell(id))
	var source_outline := art.trace(id, source, float(layout.piece_unit), angle)
	var target_outline := art.trace(id, target, float(layout.cell), 0.0)
	var hand_tip := knob.get_center() if int(action.get("turns", 0)) > 0 else source + Vector2(float(layout.piece_unit) * 0.18, float(layout.piece_unit) * 0.12)
	var hand := Rect2(hand_tip + Vector2(-4, -2), Vector2(33, 37))
	var badge_top: float = layout.tray.position.y + 1
	var bounds := Rect2(layout.tray.position.x + 6, badge_top, layout.tray.size.x - 12, layout.tray.end.y - 6 - badge_top)
	return {"kind": "place_piece", "id": id, "art": art, "unit": 1.0,
		"source_center": source, "source_unit": float(layout.piece_unit), "start_turn": start_turn,
		"turns": int(action.get("turns", 0)), "knob_rect": knob,
		"target_center": target, "target_unit": float(layout.cell), "target_outline": target_outline,
		"source_bounds": _outline_bounds(source_outline), "hand_tip": hand_tip, "hand_rect": hand,
		"badge_center": _gesture_badge_center(knob, _outline_bounds(source_outline), hand, bounds), "badge_bounds": bounds}


func _gesture_state() -> String:
	return _gesture_lamp


func _footer_button_rect(button: Button) -> Rect2:
	return _targets.Hint._core if button == _targets.Hint else button.visual_bounds


func _gesture_bubble_rect() -> Rect2:
	var core: Rect2 = _targets.Hint._core
	return GesturePaint.inline_bubble_rect(_gesture_lamp, core)


func _hint_font_size() -> int:
	return 14 if layout.compact else 16


func _hint_lamp_center() -> Vector2:
	var core: Rect2 = _targets.Hint._core
	var label_width := art.ink_width(_edit_tools, "提示", _hint_font_size())
	return core.get_center() - Vector2((label_width + GesturePaint.INLINE_GAP) * 0.5, 0) + GesturePaint.INLINE_OFFSET


func _hint_label_rect() -> Rect2:
	var font_size := _hint_font_size()
	var extent := Vector2(13.5, 16.5) if layout.compact else Vector2(17, 20)
	var lamp := _hint_lamp_center()
	lamp.y += float(pressed_depth.get("Hint", 0.0))
	var size := art.ink_extent(_edit_tools, "提示", font_size)
	return Rect2(lamp.x + extent.x * 0.5 + GesturePaint.INLINE_GAP, lamp.y - size.y * 0.5, size.x + 1, size.y)


func _update_lamp() -> void:
	if not is_instance_valid(_gesture_lamp_canvas) or attempt == null or not _targets.has("Hint"):
		return
	var previous := _gesture_lamp
	var state := attempt.gesture_status()
	_gesture_lamp = str(state.get("state", ""))
	_gesture_free = int(state.get("free_remaining", 0))
	match _gesture_lamp:
		"pending":
			if state.get("phase", "") == "earned":
				_gesture_lamp = "claim"
			elif _hint_channel.enabled():
				_gesture_lamp = "waiting"
			else:
				_gesture_lamp = "unavailable"
		"exhausted": _gesture_lamp = "empty"
		"share", "video":
			if not _hint_channel.available(_gesture_lamp):
				_gesture_lamp = "unavailable"
	if _gesture_lamp == "replay" and (previous != "replay" or _replay_breath_started < 0):
		_replay_breath_started = Time.get_ticks_msec()
	_channel_poll.sync(str(state.get("request_id", "")), _gesture_lamp == "waiting" and _active and _gesture_focused and not _gesture_paused)
	var names := {"free": "还可免费查看一步", "replay": "免费再看一遍当前动作", "share": "自愿分享，返回后可查看一步",
		"video": "看完一段短片可得一次指引", "empty": "本局提示已用完", "claim": "已有一次指引，点提示查看",
		"waiting": "正在等待返回", "unavailable": "暂时无法查看新指引"}
	if state.state == "pending" and _gesture_lamp == "unavailable":
		names.unavailable = "上次指引暂时无法领取"
	if state.state in ["free", "share", "video"] and not attempt.three_free_hints() and attempt.candidates().size() == 1:
		_gesture_lamp = "unavailable"
		names.unavailable = "只剩最后一片，试试看"
	var hint = _targets.Hint
	hint.accessibility_name = "提示，" + str(names[_gesture_lamp]) if names.has(_gesture_lamp) else "提示"
	hint.accessibility_description = _gesture_copy
	hint.set_paper(_gesture_bubble_rect())
	_gesture_lamp_canvas.visible = hint.visible and not _gesture_lamp.is_empty()
	_gesture_lamp_canvas.queue_redraw()


func _lamp_tint() -> Color:
	match _gesture_lamp:
		"empty", "unavailable": return Color("#655d51")
		"share", "video", "waiting": return Color("#cbb698")
		"claim": return Color("#dbbd8e")
		"replay":
			if not _reduced:
				var phase := minf(maxi(0, Time.get_ticks_msec() - _replay_breath_started) * 0.003, 6.0 * PI)
				return Color.WHITE.lerp(Color("#e2c597"), 0.5 + 0.5 * sin(phase))
	return Color.WHITE


func _draw_gesture_lamp() -> void:
	if attempt == null or _gesture_lamp.is_empty() or not _targets.Hint.visible:
		return
	var lamp := _hint_lamp_center()
	lamp.y += float(pressed_depth.get("Hint", 0.0))
	var extent := Vector2(13.5, 16.5) if layout.compact else Vector2(17, 20)
	_gesture_lamp_canvas.draw_texture_rect_region(LEATHER, Rect2(lamp - extent * 0.5, extent), LEATHER_LANTERN, _lamp_tint())
	GesturePaint.draw_toolbar_mark(_gesture_lamp_canvas, _gesture_lamp, lamp, _gesture_bubble_rect(), 1.0, _gesture_free, _hint_label_rect())


func _replay_breathing() -> bool:
	return (not _reduced and _gesture_lamp == "replay" and _gesture_lamp_canvas.visible
		and Time.get_ticks_msec() - _replay_breath_started < 6300)


func _hint() -> void:
	teaching = false
	_clear_display_context(false)
	_request_gesture_hint()
	_note_motion()
	_refresh()


func _note_motion() -> void:
	hint_phase = 0.0 if not _reduced else 1.0
	_animate("note", hint_phase, 1, 0.14, func(value: float): hint_phase = value)


func _hide_teaching() -> void:
	teaching = false
	_note_motion()
	_refresh()


func _hide_note() -> void:
	_stop_gesture()
	_gesture_copy = ""
	_note_motion()
	_refresh()


func show_rules() -> void:
	if not attempt.completed:
		teaching = true
		_note_motion()
		_refresh()


func _reference_close_area(point: Vector2) -> bool:
	return layout.board.has_point(point) or point.y >= layout.tray.position.y


func _reference_down(key: String) -> void:
	if not _active or _reference_key != "":
		return
	_interrupt_entry()
	_reference_key = key
	_peek = false
	_peek_timer = create_tween()
	_peek_timer.tween_interval(0.25)
	_peek_timer.tween_callback(func():
		if _reference_key == key and _targets[key].button_pressed:
			_peek = true
			if not _modal:
				toggle_reference())


func _reference_up(key: String) -> void:
	if key != _reference_key:
		return
	_stop_peek_timer()
	if _peek and _modal:
		toggle_reference()
	_reference_key = ""
	# BaseButton can emit pressed on the same release after button_up.
	_finish_reference_release.call_deferred()


func _finish_reference_release() -> void:
	if _reference_key.is_empty():
		_peek = false
		_refresh()


func _stop_peek_timer() -> void:
	if _peek_timer != null:
		_peek_timer.kill()
		_peek_timer = null


func toggle_reference() -> void:
	if attempt.completed or _returned:
		return
	_stop_gesture()
	_clear_display_context(false)
	_cancel_gesture()
	_modal = not _modal
	attempt.obscured = _modal or overlays > 0.0
	motion.play_reference(_modal, _peek)
	_animate("overlay", overlays, 1.0 if _modal else 0.0, 0.18 if _modal else 0.14, func(value: float):
		overlays = value
		attempt.obscured = _modal or value > 0.0 or not _active
		_refresh(), Tween.TRANS_CUBIC)
	_refresh()


func completion_pending_save() -> bool:
	return attempt != null and attempt.completed and attempt.completion_receipt().is_empty()


func restart_allowed() -> bool:
	return attempt != null and attempt.can_restart()


func restart() -> void:
	if not restart_allowed():
		note = "请先保存并返回航线"
		_refresh()
		return
	_cancel_next_prewarm()
	_next_picture = null
	_next_picture_id = ""
	motion.reset_for_board()
	_stop_gesture()
	_clear_display_context(false)
	_settle_input()
	_reset_drop_feedback()
	attempt.obscured = false
	_menu_restart = attempt.restart()
	teaching = false
	last_cell = INVALID_CELL
	_refresh()


func request_back() -> void:
	if not _active or not is_visible_in_tree():
		return
	if _modal or overlays > 0:
		if _modal:
			toggle_reference()
	elif not _returned and (not attempt.completed or motion.can_return()):
		if attempt.completed:
			_return_complete()
		else:
			_ui_click()
			_exit({})


func _skip() -> void:
	if not _active or not motion.can_skip():
		return
	_ui_click()
	motion.skip()
	_refresh()


func _return_complete() -> void:
	if not _active or not motion.can_return() or not attempt.completed or _returned:
		return
	_continue_result = false
	request_continue()
	if not _returned:
		_continue_result = true
		_refresh()


func request_continue() -> void:
	if not _active or not motion.can_return() or not attempt.completed or _returned:
		return
	_ui_click()
	if completion_pending_save():
		if not attempt.save():
			receipt_save_failed()
			return
		progress_changed.emit()
	var receipt := attempt.completion_receipt()
	if not receipt.is_empty():
		note = ""
		_exit(receipt, _continue_result)


func receipt_save_failed() -> void:
	_returned = false
	note = "保存未成功，请再点按钮重试"
	motion.settle()
	_refresh()


func _exit(receipt: Dictionary, advance := false) -> void:
	_returned = true
	_stop_gesture()
	_clear_display_context(false)
	motion.stop_audio()
	_settle_input()
	_actions()
	if advance:
		if not WechatPlatform.is_wechat():
			next_picture_texture()
		continue_requested.emit(receipt)
	else:
		# The host releases both paintings only after accepting the receipt. A failed save stays here.
		back_requested.emit(receipt)


func _cancel_gesture() -> void:
	_cancel_drag_sample()
	_pointer = NO_POINTER
	_modal_pointer = NO_POINTER
	_gesture = Gesture.IDLE
	_grabbed = ""
	_fixed_press = ""
	drag_id = ""
	preview = INVALID_CELL
	_drag_update_pending = false
	_refresh_pending = false
	tray_shift = 0.0
	if attempt != null:
		attempt.end_tray_gesture()
	_refresh()


func _settle_input() -> void:
	entry_time = ENTRY_END
	_entry_tail = 0.0
	set_process(false)
	for key in _tweens.keys():
		_stop_motion(key)
	spin_id = ""
	travel.clear()
	moved_tray.clear()
	rejected_alpha = 0.0
	fixed_alpha = 0.0
	snap_alpha = 0.0
	rotate_departure = -1
	rotate_departure_alpha = 0.0
	tray_note_alpha = 1.0
	_stop_peek_timer()
	_reference_key = ""
	if _peek:
		_modal = false
	_peek = false
	pressed_depth.clear()
	hint_phase = 1.0
	overlays = 1.0 if _modal else 0.0
	_blocked_touches.clear()
	_cancel_gesture()


func _stop_motion(key: String) -> void:
	if _tweens.has(key):
		_tweens[key].kill()
		_tweens.erase(key)


func _redraw_animation(key: String) -> void:
	if key == "preview":
		_picture_dirty = true
	if (_gesture == Gesture.LIFT and key in ["lift", "preview"]) or (_gesture == Gesture.PAGE and key == "page"):
		_redraw_interaction()
	else:
		_redraw()


func _animate(key: String, from: float, to: float, time: float, setter: Callable,
		trans := Tween.TRANS_CUBIC, direction := Tween.EASE_OUT, delay := 0.0) -> void:
	_stop_motion(key)
	var result_press := key in ["Wallpaper", "Postcard", "Return", "Back", "Settings"] and attempt.completed and motion.settled
	if _reduced and result_press:
		time = .08
	if _reduced and key != "reject" and not result_press:
		setter.call(to)
		_redraw_animation(key)
		return
	var tween := create_tween().set_trans(trans).set_ease(direction)
	_tweens[key] = tween
	tween.tween_method(func(value: float):
		setter.call(value)
		if key in ["page", "travel", "reorder"]:
			_actions()
		_redraw_animation(key), from, to, time).set_delay(delay)
	tween.finished.connect(func():
		_tweens.erase(key)
		# The last setter queued a dynamic draw, but that draw runs after
		# the tween is gone. Restore the cached layer before it runs.
		if key in ["Back", "Settings", "ToolReference", "Hint", "note"]:
			_redraw())


func wechat_has_motion() -> bool:
	return _prewarm_pending or _next_prewarm_pending or _entry_running() or _result_running() or _pointer != NO_POINTER or motion.playing or motion.has_afterglow() \
		or (motion.skipped and not motion.settled) or motion.rotate_player.is_playing() or not _tweens.is_empty() \
		or (_gesture_paint.visible and _gesture_paint.is_processing()) or not _gesture_page_pause.is_stopped() \
		or _replay_breathing() or not _channel_poll.is_stopped()


func next_level() -> int:
	return CompletionAction.next_level(int(attempt.puzzle.number), _route_catalog.data.levels.size())


func has_result_primary() -> bool:
	# Only an album-origin finale has two different destinations.
	return _continue_result and (next_level() > 0 or _album_origin)


func return_label() -> String:
	return CompletionAction.label(next_level() if _continue_result else 0)


func set_album_origin(value: bool) -> void:
	_album_origin = value
	_refresh()


func exit_label() -> String:
	return "返回画册" if _album_origin else "返回航线"


func result_layout() -> Dictionary:
	var result := Layout.result(layout, maxf(44.0, _minimum_hit.y))
	if attempt != null and attempt.completed and not has_result_primary():
		var center := lerpf(result.wallpaper.get_center().y, result.next.get_center().y, 0.5)
		for key in ["wallpaper", "postcard"]:
			result[key].position.y = center - result[key].size.y * 0.5
	return result


func _sync_next_prewarm() -> void:
	if not is_visible_in_tree():
		_cancel_next_prewarm()
	elif attempt != null and attempt.completed and motion.settled and art.picture != null:
		_prewarm_next_picture()


func _cancel_next_prewarm() -> void:
	_next_prewarm_serial += 1
	_next_prewarm_pending = false


func _warm_last_piece_preview() -> void:
	# Use the first still frame after the penultimate snap. Never keep the
	# frame gate awake for speculation. A fast last move uses the result path.
	var serial := _next_prewarm_serial
	while true:
		await get_tree().process_frame
		if serial != _next_prewarm_serial or not is_visible_in_tree() or is_queued_for_deletion() \
				or not _active or _returned or attempt.obscured or attempt.completed or art.picture == null \
				or _pointer != NO_POINTER or _gesture != Gesture.IDLE or attempt.drag_active \
				or attempt.candidates().size() != 1:
			return
		if _tweens.is_empty():
			break
	if not wechat_has_motion():
		next_picture_texture()


func _prewarm_next_picture() -> void:
	if not is_visible_in_tree() or art.picture == null:
		return
	var puzzle := next_picture()
	if _next_prewarm_pending or puzzle.is_empty() or (_next_picture != null and _next_picture_id == str(puzzle.id)):
		return
	_next_prewarm_pending = true
	_next_prewarm_serial += 1
	var serial := _next_prewarm_serial
	var session := attempt
	# Leave the first result draw free of preview work.
	for frame in 2:
		await get_tree().process_frame
		if serial != _next_prewarm_serial:
			return
	if not is_inside_tree() or is_queued_for_deletion() or not is_visible_in_tree() or attempt != session:
		if serial == _next_prewarm_serial:
			_next_prewarm_pending = false
		return
	next_picture_texture()
	if serial != _next_prewarm_serial:
		return
	_next_prewarm_pending = false
	if is_inside_tree() and is_visible_in_tree() and attempt == session:
		# Only the continue badge changed. Layout and edit caches are unchanged.
		_canvas.queue_redraw()
		_sync_process()


func next_picture() -> Dictionary:
	var number := next_level()
	return PICTURE_CATALOG.data.puzzles.get("J%02d" % number, {}) if number > 0 else {}


func next_picture_texture() -> Texture2D:
	var puzzle := next_picture()
	if puzzle.is_empty():
		return null
	if _next_picture_id != str(puzzle.id):
		# Only the upcoming painting is retained by the result preview.
		var started := Time.get_ticks_usec()
		_next_picture = Art.thumbnail(puzzle)
		_next_picture_id = str(puzzle.id)
		if WechatPlatform.is_wechat():
			WechatPlatform.report("chart_preview_ready", {"level": attempt.puzzle.id,
				"phase": "continue" if _returned else ("result" if attempt.completed else "idle"),
				"readMs": (Time.get_ticks_usec() - started) / 1000.0})
	return _next_picture


func next_picture_preview() -> Texture2D:
	var puzzle := next_picture()
	return _next_picture if not puzzle.is_empty() and _next_picture_id == str(puzzle.id) else null


func release_picture_references() -> void:
	_stop_gesture()
	_clear_display_context(false)
	_cancel_next_prewarm()
	_next_picture = null
	_next_picture_id = ""
	for region in ["board_static", "goal", "tools", "nav", "tray", "tray_chrome", "lamp"]:
		_cache_serials[region] = int(_cache_serials.get(region, 0)) + 1
		var viewport := get("_" + region + "_vp") as SubViewport
		var painter := get("_" + region + "_layer") as Control
		var view := get("_" + region + "_view") as Control
		if is_instance_valid(painter):
			RenderingServer.canvas_item_clear(painter.get_canvas_item())
		if is_instance_valid(view):
			RenderingServer.canvas_item_clear(view.get_canvas_item())
		if is_instance_valid(viewport):
			viewport.render_target_update_mode = SubViewport.UPDATE_DISABLED
			if viewport.size != Vector2i.ONE:
				viewport.size = Vector2i.ONE
	for layer in [_board_dynamic, _edit_tray, _tray_chrome_dynamic, _edit_tools, _canvas, _goal_dynamic, _ceremony_nav, _drag_layer]:
		if is_instance_valid(layer):
			RenderingServer.canvas_item_clear(layer.get_canvas_item())
	_cache_keys.clear()
	_cache_sizes.clear()
	if art != null:
		art.picture = null


func restore_picture() -> void:
	if art != null and attempt != null and art.picture == null:
		art.picture = load(Art.PLAY + str(attempt.puzzle.image)) as Texture2D
		if visible:
			if attempt.completed and motion.settled:
				_prewarm_next_picture()
			_refresh()


func _cancel_drag_sample() -> void:
	if _gesture == Gesture.LIFT and _trace_drag:
		WechatPlatform.report("chart_interaction", {"phase": "end", "name": "drag",
			"reason": "cancelled", "lift": _lift_profile})
		_lift_profile = {}


func _exit_tree() -> void:
	_cancel_drag_sample()
	_prewarm_pending = false
	_prewarm_viewport = null
	release_picture_references()


func result_export_ready() -> bool:
	return (_active and visible and not _returned and not _modal and overlays <= 0
		and attempt != null and attempt.completed and motion.settled
		and not attempt.completion_receipt().is_empty())


func request_wallpaper() -> void:
	if result_export_ready():
		_ui_click()
		wallpaper_requested.emit()


func request_postcard() -> void:
	if result_export_ready():
		_ui_click()
		postcard_requested.emit()
