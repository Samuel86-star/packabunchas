extends Control
## Read-only collection of chart completion records. No progress or entitlement writes.
signal closed
signal level_requested(id: int)
signal menu_requested

const Art := preload("res://scenes/star-chart-puzzle/chart_art.gd")
const Mount := preload("res://scenes/star-chart-puzzle/chart_wallpaper_mount.gd")
const Wallpaper := preload("res://scenes/star-chart-puzzle/chart_wallpaper.gd")
const Paper := preload("res://shared/paper_dialog.gd")
const CanvasText := preload("res://shared/canvas_text.gd")
const NavKeys := preload("res://shared/route_nav_keys.gd")
const Target := preload("res://shared/touch_target.gd")
const PortraitLayout := preload("res://shared/portrait_layout.gd")
const DESK := preload("res://scenes/star-chart-puzzle/chart_desk.gdshader")
const INK := Color("#49382b")
const MUTED := Color("#78634c")
const RULE := Color("#bba588")
const ALBUM_LAMP_MS := 6800
const TABLET_HEIGHT := 680.0

var page: StringName = &"album"
var selected_id := 0
var clock_visible := true
var caption_visible := true
var scroll_offset := 0
var last_save_result: Dictionary = {}
# A future provider supplies standalone works with id, title, cover and chapter_package.
# Unlock state is owned by that provider, never inferred from a J01–J30 attempt.
var _theme_extras: Array[Dictionary] = []
var _catalog: Dictionary = {}
var _cleared := PackedInt32Array()
var _source: StringName = &"album"
var _modal: StringName = &""
var _message := ""
var _saving := false
var _sharing := false
var _share_session := 0
var _retry_save := false
var _art := Art.new()
var _layer: Control
var _scroll: ScrollContainer
var _content: Control
var _overlay: Control
var _shade := ColorRect.new()
var _targets: Dictionary = {}
var _cards: Array[Dictionary] = []
var _sections: Array[Dictionary] = []
var _empty_copy_y := 0.0
var _textures: Dictionary = {}
var _texture_queue: Array[int] = []
var _texture_generation := 0
var _clock_timer: Timer
var _clock_date := ""
var _clock_time := ""
var _preview: Texture2D
var _selected_picture: Texture2D
var _desk: TextureRect
var _desk_crop: AtlasTexture
var _desk_material: ShaderMaterial
var _safe := Rect2()
var _paper := Rect2()
var _wall := Rect2()
var _preview_bay := Rect2()
var _sheet := Rect2()
var _receipt := Rect2()
var _postcard_header := 0.0
var _view := PortraitLayout.DESIGN
var _receipt_title := ""
var reduced_motion := false
var lamp_phase := 0.0
var _lamp_player := AnimationPlayer.new()
var _lamp_started := -1
var _lamp_finished := false
var _voice := AudioStreamPlayer.new()
var _print_clip: Control
var _page_art: Control
var _lamp_art: Control
var _chrome_art: Control
var _keys_art: Control
var _edge_art: Control
var _page_painter: Control
var _chrome_painter: Control
var _keys_painter: Control
var _edge_painter: Control
var _cache_viewports: Dictionary = {}
var _cache_painters: Dictionary = {}
var _cache_views: Dictionary = {}
var _cache_rects: Dictionary = {}
var _cache_sizes: Dictionary = {}
var _cache_serials: Dictionary = {}
var _slip: Control
var _title_box := Rect2()
var _scroll_home := Vector2.ZERO
var _last_scroll_msec := -1000
var _compact := false
var _column := false
var _tablet := false
var _elapsed := 0.28
var _ink_clock := 1.0
var _ink_caption := 1.0
var _ink_jobs: Dictionary = {}
var _press_levels: Dictionary = {}
var _press_jobs: Dictionary = {}
var _receipt_age := 1.0
var _save_confirmed := false
var _caption_ratio := 0.0
var _native_capsule := Rect2()


func _ready() -> void:
	_clock_timer = Timer.new()
	_clock_timer.wait_time = 1.0
	_clock_timer.ignore_time_scale = true
	_clock_timer.timeout.connect(_update_clock)
	add_child(_clock_timer)
	visibility_changed.connect(func():
		if not is_visible_in_tree():
			_cancel_picture_loads()
			_textures.clear()
			_stop_feedback()
			release_cache_viewports()
		set_process(is_visible_in_tree())
		_sync_lamp()
		_sync_clock())
	mouse_filter = Control.MOUSE_FILTER_STOP
	texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	_desk_material = ShaderMaterial.new()
	_desk_material.shader = DESK
	_desk = TextureRect.new()
	_desk.name = "ObservatoryDesk"
	_desk.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_desk.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_desk.material = _desk_material
	add_child(_desk)
	_voice.bus = &"SFX"
	add_child(_voice)
	var ambient := AnimationLibrary.new()
	ambient.add_animation(&"ambient_lamp", _ambient_lamp_animation())
	add_child(_lamp_player)
	_lamp_player.add_animation_library(&"", ambient)
	_layer = Control.new()
	_layer.name = "AlbumPage"
	_layer.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_layer)
	_lamp_art = _paint_layer(_layer, "DeskLamp", _paint_lamp)
	_chrome_art = _cached_layer(_layer, "chrome", "DeskChrome", _paint_chrome)
	_chrome_painter = _cache_painters.chrome
	_print_clip = Control.new()
	_print_clip.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_layer.add_child(_print_clip)
	_page_art = _cached_layer(_print_clip, "page", "DeskObjects", _paint_page)
	_page_painter = _cache_painters.page
	_scroll = ScrollContainer.new()
	_scroll.name = "AlbumScroll"
	_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	# Keep the native wheel/touch scrolling and range, without a grey scrollbar.
	_scroll.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_SHOW_NEVER
	_scroll.mouse_filter = Control.MOUSE_FILTER_STOP
	# Pointer focus must not scroll a partially visible card before its pressed
	# handler snapshots the gallery position for preview/gameplay return.
	_scroll.follow_focus = false
	_scroll.get_v_scroll_bar().value_changed.connect(_scrolled)
	_layer.add_child(_scroll)
	_content = Control.new()
	_content.name = "ArtworkGrid"
	_content.mouse_filter = Control.MOUSE_FILTER_PASS
	_content.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_content.draw.connect(_paint_cards)
	_scroll.add_child(_content)
	_edge_art = _cached_layer(_layer, "edge", "PageEdge", _paint_edge)
	_edge_painter = _cache_painters.edge
	_keys_art = _cached_layer(_layer, "keys", "DeskActions", _paint_actions)
	_keys_painter = _cache_painters["keys"]
	_target("Back", "返回", request_back)
	_target("Settings", "设置", func(): menu_requested.emit())
	_target("ToggleClock", "隐藏或显示锁屏时间示意", _toggle_clock)
	_target("ToggleCaption", "隐藏或显示画名落款", _toggle_caption)
	if WechatPlatform.can_save_wallpaper():
		_target("SaveWallpaper", "带走这幅画，保存到本地", save_wallpaper)
	_target("SharePostcard", "分享明信片", show_postcard)
	_overlay = Control.new()
	_overlay.name = "PostcardOrReceipt"
	_overlay.mouse_filter = Control.MOUSE_FILTER_STOP
	_layer.add_child(_overlay)
	_shade.color = Color("#18181092")
	_overlay.add_child(_shade)
	_slip = _paint_layer(_overlay, "Stationery", _paint_modal)
	_target("ConfirmShare", "分享明信片", _share, _overlay)
	_target("CancelShare", "取消分享", request_back, _overlay)
	if WechatPlatform.can_save_wallpaper():
		_target("RetrySave", "重试保存", _retry_wallpaper, _overlay)
	_target("DismissReceipt", "返回预览", request_back, _overlay)
	hide()


func configure(catalog: Dictionary, cleared: PackedInt32Array, theme_extras: Array[Dictionary] = []) -> void:
	_theme_extras = theme_extras.duplicate(true)
	_catalog = catalog.get("puzzles", catalog)
	_cleared.clear()
	for id in cleared:
		if _catalog.has("J%02d" % id) and not id in _cleared:
			_cleared.append(id)
	_cleared.sort()


func collection_sections() -> Dictionary:
	var next := 0
	for id in range(1, 31):
		if _catalog.has("J%02d" % id) and not id in _cleared:
			next = id
			break
	return {"completed": _cleared.duplicate(), "next": next, "extras": _theme_extras.duplicate(true)}


func wechat_activity() -> Dictionary:
	var transient: bool = _elapsed < .28 or _receipt_age < .28 \
		or _ink_jobs.values().any(func(tween: Tween): return tween.is_running()) \
		or _press_jobs.values().any(func(tween: Tween): return tween.is_running())
	# The native scroll view may keep moving after its touch tail. Each actual
	# value change refreshes this short window; stable content then sleeps.
	var busy := not _texture_queue.is_empty() or Time.get_ticks_msec() - _last_scroll_msec < 200
	var ambient := transient or (is_instance_valid(_lamp_player) and _lamp_player.is_playing())
	var clock := is_instance_valid(_clock_timer) and not _clock_timer.is_stopped()
	return {"busy": busy, "ambient": ambient, "clock": clock}


func show_album() -> void:
	if not is_visible_in_tree():
		_lamp_started = -1
		_lamp_finished = false
	_cancel_picture_loads()
	page = &"album"
	_source = &"album"
	_modal = &""
	_preview = null
	_selected_picture = null
	show()
	fit(_safe if _safe.has_area() else Rect2(Vector2.ZERO, size))
	_scroll.scroll_vertical = scroll_offset
	_begin_page()
	_gallery_enter(reduced_motion)


func show_preview(id: int, source: StringName = &"album") -> void:
	if not id in _cleared:
		return
	var started := Time.get_ticks_usec()
	if not is_visible_in_tree():
		_lamp_started = -1
		_lamp_finished = false
	if page == &"album" and is_visible_in_tree():
		scroll_offset = _scroll.scroll_vertical
	selected_id = id
	_source = source
	page = &"preview"
	_modal = &""
	clock_visible = true
	caption_visible = true
	_ink_clock = 1.0
	_ink_caption = 1.0
	_cancel_picture_loads()
	# Only the native gallery holds full paintings suitable for export.
	var reused: Texture2D = null if WechatPlatform.is_wechat() else _textures.get(id)
	_textures.clear()
	var trace := WechatPlatform.is_wechat() and DisplayServer.get_name() != "headless"
	var cached := trace and ResourceLoader.has_cached(Art.PLAY + str(_puzzle(id).image))
	var reading := Time.get_ticks_usec()
	_selected_picture = reused if reused != null else _picture(id)
	var loaded := Time.get_ticks_usec()
	_regenerate_preview()
	show()
	# fit already refreshes every visible cache, including the preview clock.
	fit(_safe if _safe.has_area() else Rect2(Vector2.ZERO, size))
	_begin_page()
	var laid_out := Time.get_ticks_usec()
	_sound("chart_page", -11.0)
	if trace and _selected_picture != null:
		var prepared := Time.get_ticks_usec()
		var generation := _texture_generation
		await RenderingServer.frame_post_draw
		if generation == _texture_generation and is_visible_in_tree() and page == &"preview" and selected_id == id:
			var drawn := Time.get_ticks_usec()
			WechatPlatform.report("chart_detail_painted", {"level": "J%02d" % id, "source": str(source),
				"cached": cached, "setupMs": (reading - started) / 1000.0, "readMs": (loaded - reading) / 1000.0,
				"layoutMs": (laid_out - loaded) / 1000.0, "audioMs": (prepared - laid_out) / 1000.0,
				"toDrawMs": (drawn - prepared) / 1000.0, "firstFrameMs": (drawn - started) / 1000.0})


func show_postcard_from_result(id: int) -> void:
	if not id in _cleared:
		return
	_lamp_started = -1
	_lamp_finished = false
	selected_id = id
	_source = &"result"
	page = &"result_share"
	_cancel_picture_loads()
	_selected_picture = _picture(id)
	show()
	fit(_safe if _safe.has_area() else Rect2(Vector2.ZERO, size))
	show_postcard()


func show_postcard() -> void:
	if _saving or not selected_id in _cleared:
		return
	_share_session += 1
	_save_confirmed = false
	_modal = &"postcard"
	_message = "把旅途里的一幅画，送给朋友。"
	_refresh(_tablet)
	_targets.ConfirmShare.grab_focus()


func request_back() -> void:
	if _saving:
		return
	if _modal != &"":
		_modal = &""
		_save_confirmed = false
		_slip.position = Vector2.ZERO
		_slip.modulate.a = 1.0
		if page != &"result_share":
			_refresh()
			return
	if page == &"preview" and _source == &"album":
		show_album()
		return
	if page == &"album":
		scroll_offset = _scroll.scroll_vertical
	hide()
	_preview = null
	_selected_picture = null
	_textures.clear()
	closed.emit()


func fit(safe: Rect2) -> void:
	_safe = safe
	if _layer == null or not safe.has_area():
		return
	var screen_unit := WechatPlatform.logical_scale(get_viewport_rect().size)
	_column = PortraitLayout.needs_column(size, safe, screen_unit)
	_compact = _column or size.y / maxf(safe.size.x, 1.0) < 1.99
	# Keep the small-screen controls at full logical size when system bars
	# reduce height. The print and scrolling viewport absorb that difference.
	var ref := Vector2(320, 568) if _compact else Vector2(390, 844)
	var unit := safe.size.x / ref.x if _compact else minf(safe.size.x / ref.x, safe.size.y / ref.y)
	if not WechatPlatform.is_wechat():
		screen_unit /= get_viewport().get_stretch_transform().get_scale().abs().min(Vector2.ONE)
	# Wide portrait keepsakes need room for the tall print above the actions.
	# Keep the gallery's authored two-column scale and phone layouts unchanged.
	_tablet = page != &"album" and (_column or (PortraitLayout.is_wide_portrait(size)
		and safe.size.y >= TABLET_HEIGHT * screen_unit.y))
	if _column:
		unit = minf(unit, safe.size.y / ref.y)
	elif _tablet:
		unit = minf(unit, safe.size.y / TABLET_HEIGHT)
	_view = safe.size / unit
	_layer.position = safe.position
	_layer.scale = Vector2.ONE * unit
	_layer.size = _view
	var cx := _view.x * 0.5
	var high := _view.y
	var title_width := 160.0 if _compact else 191.0
	_title_box = Rect2(cx - title_width / 2, 55 if _compact else 78, title_width, 25 if _compact else 32)
	_place_navigation()
	var paper_width := 282.0 if _compact else 342.0
	var tray_y := 89.0 if _compact else 126.0
	var bottom := high - (12.0 if _compact else 22.0)
	_paper = Rect2(cx - paper_width / 2, tray_y, paper_width, bottom - tray_y)
	var clip := _paper.grow_individual(-15, -10, -15, -14) if _compact else _paper.grow_individual(-22, -16, -22, -18)
	_scroll_home = clip.position
	_scroll.size = clip.size
	# Hit areas are distinct from the shallow paper faces. Reserve them before
	# sizing the print; even at 320px its bottom cannot spill into the clock key.
	var hit := (44.0 * screen_unit / _layer.get_global_transform_with_canvas().get_scale().abs()).max(Vector2.ONE * 44)
	var gap := hit * (8.0 / 44.0)
	var tag_size := Vector2(102,23) if _compact else Vector2(124,28)
	var side := 40.0 if _compact else 51.0
	var row_height := maxf(side, hit.y)
	var row_y := bottom - (row_height + side) * 0.5
	var tag_y := bottom - row_height - hit.y * 0.5 - maxf(gap.y, 8.0 if _compact else 17.0)
	var inset := maxf(5.0, gap.x * 0.5)
	_targets.ToggleClock.place(Rect2(cx - inset - tag_size.x, tag_y - tag_size.y / 2, tag_size.x, tag_size.y), hit)
	_targets.ToggleCaption.place(Rect2(cx + inset, tag_y - tag_size.y / 2, tag_size.x, tag_size.y), hit)
	var top := 88.0 if _compact else 127.0
	_preview_bay = Rect2(_paper.position.x, top, paper_width, target("ToggleClock").position.y - top)
	var print_height := minf(_preview_bay.size.y - (1 if _compact else 7), paper_width * 2.1666667)
	var extent := Vector2(print_height * Wallpaper.SIZE.x / Wallpaper.SIZE.y, print_height)
	_wall = Rect2(Vector2(cx - extent.x / 2, top), extent)
	var group := 245.0 if _compact else 287.0
	var main_width := group - side - (10 if _compact else 12)
	if WechatPlatform.can_save_wallpaper():
		_targets.SaveWallpaper.place(Rect2(cx - group / 2, row_y, main_width, side), hit)
		_targets.SharePostcard.place(Rect2(cx + group / 2 - side, row_y, side, side), hit)
	else:
		_targets.SharePostcard.place(Rect2(cx - main_width / 2, row_y, main_width, side), hit)
	_print_clip.size = Vector2(_view.x, target("ToggleClock").position.y) if page == &"preview" else _view
	_print_clip.pivot_offset = Vector2(cx, top)
	_overlay.size = _view
	_shade.position = -safe.position / unit
	_shade.size = size / unit
	_postcard_header = maxf(52.0, ceilf(hit.y) + 4)
	var sheet_w := paper_width - 4
	var sheet_h := _postcard_header + (166.0 if _compact else 208.0)
	_sheet = Rect2(cx - sheet_w / 2, high - sheet_h - (20 if _compact else 31), sheet_w, sheet_h)
	if _tablet:
		_sheet.position.y = (high - sheet_h) / 2 if page == &"result_share" else high - sheet_h - 44
	var action := Rect2(cx - sheet_w * .34, _sheet.end.y - 56, sheet_w * .68, 40)
	_targets.ConfirmShare.place(action, hit)
	var cross := Vector2(_sheet.end.x - hit.x / 2 - 4, _sheet.position.y + _postcard_header / 2)
	_targets.CancelShare.place(Rect2(cross - Vector2(15, 15), Vector2(30, 30)), hit)
	_desk.size = size
	_desk_material.set_shader_parameter("view_size", size)
	_desk_material.set_shader_parameter("compact", size.y / maxf(size.x, 1) < 1.95)
	var source: Array = _art.background.master.pixelSize
	_desk_material.set_shader_parameter("source_size", Vector2(source[0], source[1]))
	var crop: Dictionary = _art.background.viewportCrop["320x568"]
	_desk_material.set_shader_parameter("transition_rows", Vector2(crop.transitionRowsAt2x[0], crop.transitionRowsAt2x[1]))
	_desk_material.set_shader_parameter("core_offset", float(crop.bodySourceYOffsetPx))
	if _compact:
		_desk.texture = _art.texture("observatory_desk_clean")
		_desk.material = _desk_material
	else:
		if _desk_crop == null:
			_desk_crop = AtlasTexture.new()
		_desk_crop.atlas = _art.texture("observatory_desk_clean")
		var atlas_size := _desk_crop.atlas.get_size()
		var cover := minf(atlas_size.x / size.x, atlas_size.y / size.y)
		var crop_size := size * cover
		_desk_crop.region = Rect2((atlas_size - crop_size) * 0.5, crop_size)
		_desk.texture = _desk_crop
		_desk.material = null
	if page == &"album" and is_visible_in_tree():
		_rebuild_cards()
	_pose()
	_refresh()


func _target(key: String, label: String, action: Callable, parent: Control = null) -> void:
	var button := Target.new(label)
	button.name = key
	button.pressed.connect(action)
	button.button_down.connect(_press.bind(key, true))
	button.button_up.connect(_press.bind(key, false))
	(parent if parent != null else _layer).add_child(button)
	_targets[key] = button


func target(key: String) -> Button:
	return _targets.get(key)


func _place_receipt() -> void:
	_receipt = _sheet
	_receipt.size.y = 206 if _retry_save else 174
	if _tablet:
		if not _retry_save and not _save_confirmed:
			_receipt.size.y = 136
		_receipt.position.y = _sheet.get_center().y - _receipt.size.y / 2
	else:
		_receipt.position.y = _sheet.end.y - _receipt.size.y
	var cx := _receipt.get_center().x
	if _retry_save:
		var width := _receipt.size.x * .68
		_targets.RetrySave.place(Rect2(cx - width / 2, _receipt.end.y - 100, width, 40), Vector2(44, 44))
	_targets.DismissReceipt.place(Rect2(cx - 62, _receipt.end.y - 48, 124, 32), Vector2(44, 44))


func _place_navigation() -> void:
	var center_y := (12.0 if _compact else 20.0) + NavKeys.VISUAL_SIZE * 0.5
	var safe_left := (16.0 if _compact else 18.0) + NavKeys.VISUAL_SIZE * 0.5 - NavKeys.FIRST_CENTER_X
	var capsule := _native_capsule if _native_capsule.has_area() else WechatPlatform.capsule(size)
	var unit := NavKeys.local_unit(_targets.Back, _safe)
	if _column:
		unit = minf(unit, 1.0)
	NavKeys.place(_targets.Back, _targets.Settings, safe_left, center_y, unit, capsule)


static func _ambient_lamp_animation() -> Animation:
	var anim := Animation.new()
	anim.length = 6.8
	anim.loop_mode = Animation.LOOP_LINEAR
	var track := anim.add_track(Animation.TYPE_VALUE)
	anim.track_set_path(track, NodePath(".:lamp_phase"))
	anim.track_insert_key(track, 0.0, 0.0)
	anim.track_insert_key(track, 6.8, TAU)
	return anim


func prewarm_step(step: int) -> bool:
	# Spread small UI chrome and derived textures across idle frames on the route
	# map; never bake SubViewports or decode any J01-J30 painting here.
	match step:
		0:
			_art.texture("observatory_desk_clean")
		1:
			Mount.prepare_title_plaque(_art)
		2:
			Mount._relief("album_photo_stock", Paper.PAPER, Color("#c2ad8e"), Color("#fff5dc"))
		3:
			Mount._relief("album_photo_corner", Paper.PAPER, Color("#614e38"), Color("#cbb58a"))
		4:
			Mount._relief("album_wax_impression", _art.texture("observatory_wax_seal"), Color("#84462f"), Color("#f0cea1"), true)
		5:
			for key in ["tray_linen_inlay", "tray_box_frame", "return_teal_idle", "lamp_body", "desk_lamp_glow", "lamp_wick"]:
				_art.texture(key)
		_:
			return false
	return step < 5


func release_cache_viewports() -> void:
	for region: String in _cache_viewports:
		_cache_serials[region] = int(_cache_serials.get(region, 0)) + 1
		var painter := _cache_painters.get(region) as Control
		var view := _cache_views.get(region) as Control
		var viewport := _cache_viewports.get(region) as SubViewport
		if is_instance_valid(painter):
			RenderingServer.canvas_item_clear(painter.get_canvas_item())
		if is_instance_valid(view):
			RenderingServer.canvas_item_clear(view.get_canvas_item())
		if is_instance_valid(viewport):
			viewport.render_target_update_mode = SubViewport.UPDATE_DISABLED
			if viewport.size != Vector2i.ONE:
				viewport.size = Vector2i.ONE
	_cache_rects.clear()
	_cache_sizes.clear()


func _exit_tree() -> void:
	release_cache_viewports()


func _refresh(reuse_preview := false) -> void:
	if _layer == null:
		return
	_scroll.visible = page == &"album"
	for key in _targets:
		_targets[key].hide()
	_targets.Back.visible = page != &"result_share"
	_targets.Settings.visible = page != &"result_share"
	_targets.Back.accessibility_name = "返回航线"
	if page == &"preview":
		_targets.Back.accessibility_name = "返回画册" if _source == &"album" else "返回成果"
	for key in ["ToggleClock", "ToggleCaption", "SharePostcard"]:
		_targets[key].visible = page == &"preview"
	if WechatPlatform.can_save_wallpaper():
		_targets.SaveWallpaper.visible = page == &"preview"
		_targets.RetrySave.visible = _modal == &"receipt" and _retry_save
	_overlay.visible = _modal != &""
	_targets.ConfirmShare.visible = _modal == &"postcard"
	_targets.CancelShare.visible = _modal == &"postcard"
	_targets.ToggleClock.accessibility_name = ("隐藏" if clock_visible else "显示") + "锁屏时间示意"
	_targets.ToggleCaption.accessibility_name = ("隐藏" if caption_visible else "显示") + "画名落款"
	_targets.DismissReceipt.visible = _modal == &"receipt"
	if _modal == &"receipt":
		_place_receipt()
	var modal_keys := ["ConfirmShare", "CancelShare", "DismissReceipt", "RetrySave"]
	for key in _targets:
		_targets[key].disabled = _saving or (_modal != &"" and not key in modal_keys)
	if _sharing:
		_targets.ConfirmShare.disabled = true
	for card_button in _content.get_children():
		card_button.disabled = _saving or _modal != &"" or page != &"album"
	_chrome_art.visible = page != &"result_share"
	_page_art.visible = page != &"result_share"
	var stack_preview := _tablet and page == &"preview" and _overlay.visible
	_keys_art.visible = page == &"preview" and not stack_preview
	# Scale the existing cached print about its top edge, including its clock
	# and caption. Closing the dialog restores the original at full resolution.
	_print_clip.scale = Vector2.ONE
	if stack_preview:
		_print_clip.scale *= minf(1.0, (_sheet.position.y - 16 - _wall.position.y) / _wall.size.y)
	_edge_art.visible = page == &"album"
	_sync_clock(true)
	_sync_lamp()
	if reuse_preview:
		_slip.queue_redraw()
	else:
		_redraw()


func _redraw() -> void:
	queue_redraw()
	_lamp_art.queue_redraw()
	_update_static_caches()
	_overlay.queue_redraw()
	_slip.queue_redraw()


# Gallery presentation state is local to this album; no progress is written here.
var _gallery_entered := false
var _gallery_elapsed := 1.0
var _gallery_intro_ids: Array[int] = []
var _gallery_pressed := 0
var _gallery_press_age := 0.0
var _gallery_press_down := false
var _gallery_release_mix := 0.0
var _gallery_press_mix := 0.0
var _gallery_reduced := false
var _gallery_serif: Font = Art._pixel_font(preload("res://assets/storybook-display.ttf"))
var _gallery_body: Font = Art._pixel_font(preload("res://assets/star-journal.ttf"))
var _gallery_bounds: Dictionary = {}
var _gallery_stock_style := StyleBoxFlat.new()


func _rebuild_cards() -> void:
	_gallery_pressed = 0
	_gallery_press_age = 0.0
	_gallery_press_mix = 0.0
	for child in _content.get_children():
		_content.remove_child(child)
		child.queue_free()
	_cards.clear()
	_sections.clear()
	var small := _gallery_small()
	var available_width := _scroll.size.x
	var width := 115.0 if small else 139.0
	var y := 12.0 if small else 16.0
	var groups := collection_sections()
	if groups.next > 0:
		_sections.append({"title": "下一幅主线", "y": y, "count": ""})
		y += 19.5 if small else 23.0
		y = _append_grid(PackedInt32Array([groups.next]), y, width, false) + 21.0
	_sections.append({"title": "已点亮", "y": y, "count": "%d 幅" % _cleared.size()})
	y += 18.0 if small else 23.0
	if _cleared.is_empty():
		_empty_copy_y = y + (35.0 if small else 56.0)
		y += 142.0 if small else 224.0
	else:
		y = _append_grid(_cleared, y, width, true)
	if groups.next == 0:
		y += 35.0 if small else 45.0
		_sections.append({"title": "航线已全部点亮", "y": y, "count": ""})
		y += 22.0
	# End padding includes the rotated paper edge and the stationary bottom feather.
	_content.custom_minimum_size = Vector2(available_width, y + (20 if small else 24))
	_content.size = _content.custom_minimum_size
	_update_visible_textures()
	_content.queue_redraw()

func _append_grid(ids: PackedInt32Array, y: float, width: float, completed: bool) -> float:
	var small := _gallery_small()
	var height := (width - 8 + 4 + 23) if small else 168.0
	var gap := 12.0 if small else 14.0
	var row_gap := 9.0 if small else 15.0
	var left := (_scroll.size.x - width * 2 - gap) * 0.5
	if not completed:
		width = 244.0 if small else 286.0
		height = 95.0 if small else 156.0
		left = (_scroll.size.x - width) * 0.5
	for i in ids.size():
		var rect := Rect2(left + (i % 2) * (width + gap) if completed else left,
			y + floori(i / 2.0) * (height + row_gap), width, height)
		var angles := [-1.45, 1.6, 0.8, -1.15]
		var angle := deg_to_rad(float(angles[i % angles.size()]) if completed else 1.0)
		_cards.append({"id": ids[i], "rect": rect, "completed": completed, "angle": angle})
		var button := Target.new(_puzzle(ids[i]).title)
		button.mouse_filter = Control.MOUSE_FILTER_PASS
		button.name = "ArtworkJ%02d" % ids[i]
		button.place(rect)
		button.pressed.connect(_open_card.bind(ids[i], completed))
		button.button_down.connect(_gallery_press.bind(ids[i], true))
		button.button_up.connect(_gallery_press.bind(ids[i], false))
		_content.add_child(button)
	return y + ceili(ids.size() / 2.0) * height + maxi(0, ceili(ids.size() / 2.0) - 1) * row_gap

func _open_card(id: int, completed: bool) -> void:
	if completed:
		show_preview(id)
	else:
		scroll_offset = _scroll.scroll_vertical
		# Boot owns visibility only after it accepts and opens this level.
		level_requested.emit(id)


func _scrolled(value: float) -> void:
	scroll_offset = roundi(value)
	_last_scroll_msec = Time.get_ticks_msec()
	# Native ScrollContainer owns touch inertia, wheel input and range clamping.
	# Cancel the visual press once scrolling wins the gesture.
	_gallery_pressed = 0
	_gallery_press_mix = 0.0
	_update_visible_textures()
	_content.queue_redraw()

func _cancel_picture_loads() -> void:
	_texture_generation += 1
	_texture_queue.clear()


func _update_visible_textures() -> void:
	if page != &"album":
		_cancel_picture_loads()
		return
	var visible_ids: Array[int] = []
	var overscan := 28.0 if _gallery_small() else 36.0
	var view := Rect2(0, _scroll.scroll_vertical - overscan, _scroll.size.x, _scroll.size.y + overscan * 2)
	for card in _cards:
		if view.intersects(card.rect):
			visible_ids.append(card.id)
	for id in _textures.keys():
		if not id in visible_ids:
			_textures.erase(id)
	_texture_generation += 1
	_texture_queue.clear()
	for id in visible_ids:
		if not _textures.has(id):
			_texture_queue.append(id)
	if not _texture_queue.is_empty():
		_load_visible_pictures(_texture_generation)


func _load_visible_pictures(generation: int) -> void:
	var spaced := not reduced_motion and DisplayServer.get_name() != "headless"
	while not _texture_queue.is_empty():
		# Leave the entrance free of gallery work and pace visible cards.
		await get_tree().process_frame
		if spaced and _elapsed < 0.28:
			continue
		if spaced:
			await get_tree().process_frame
		if generation != _texture_generation or not is_visible_in_tree() or page != &"album":
			return
		var id: int = _texture_queue.pop_front()
		if not _textures.has(id):
			_textures[id] = Art.thumbnail(_puzzle(id))
		_content.queue_redraw()

func _puzzle(id: int) -> Dictionary:
	return _catalog.get("J%02d" % id, {})


func _picture(id: int) -> Texture2D:
	var data := _puzzle(id)
	if data.is_empty():
		return null
	return load(Art.PLAY + str(data.image)) as Texture2D


func _regenerate_preview() -> void:
	# Preview shares the export geometry, but draws the original texture directly.
	# Only an explicit save allocates and fills the full 1080×2340 CPU image.
	_preview = _selected_picture
	if _selected_picture != null:
		_caption_ratio = Wallpaper.layout(Vector2i(_selected_picture.get_size())).caption_center.y / Wallpaper.SIZE.y


# The host owns the local calendar and time zone. Keep reading wall time so sleep,
# midnight and clock corrections never accumulate simulated elapsed minutes.
func _sync_clock(redrawing := false) -> void:
	if not is_instance_valid(_clock_timer) or not _clock_timer.is_inside_tree():
		return
	if is_visible_in_tree() and can_process() and page == &"preview" and clock_visible and _modal == &"":
		_update_clock(Time.get_datetime_dict_from_system(), redrawing)
		if _clock_timer.is_stopped():
			_clock_timer.start()
	else:
		_clock_timer.stop()


func _notification(what: int) -> void:
	if what in [NOTIFICATION_APPLICATION_FOCUS_IN, NOTIFICATION_APPLICATION_RESUMED, NOTIFICATION_ENABLED, NOTIFICATION_DISABLED]:
		_sync_clock()
		_sync_lamp()
		if what == NOTIFICATION_DISABLED and is_instance_valid(_voice):
			_voice.stop()


func _update_clock(now: Dictionary = Time.get_datetime_dict_from_system(), redrawing := false) -> void:
	var local_date := "%d月%d日 周%s" % [now.month, now.day, "日一二三四五六"[now.weekday]]
	var local_time := "%02d:%02d" % [now.hour, now.minute]
	if local_date != _clock_date or local_time != _clock_time:
		_clock_date = local_date
		_clock_time = local_time
		if not redrawing:
			_invalidate_cache("page")


func _toggle_clock() -> void:
	if _saving or _modal != &"":
		return
	clock_visible = not clock_visible
	_animate_ink(&"clock", clock_visible)
	_sound("chart_select", -11)
	_refresh()


func _toggle_caption() -> void:
	if _saving or _modal != &"":
		return
	caption_visible = not caption_visible
	_animate_ink(&"caption", caption_visible)
	_sound("chart_select", -11)
	_refresh()


func save_wallpaper() -> void:
	if _saving or _modal != &"" or page != &"preview" or not selected_id in _cleared:
		return
	if not WechatPlatform.can_save_wallpaper():
		return
	var request_id := selected_id
	var request_caption := caption_visible
	var request_picture := _selected_picture
	_saving = true
	_refresh()
	# Lock the request before yielding so repeat presses cannot produce duplicate writes.
	await get_tree().process_frame
	var composed := Wallpaper.compose(request_picture, "J%02d" % request_id, _puzzle(request_id).title, request_caption)
	if composed == null or composed.is_empty():
		last_save_result = {"ok": false, "status": "failed", "error": "图片合成失败，请重试。"}
	else:
		var bytes := composed.save_jpg_to_buffer(0.9)
		composed = null
		last_save_result = await WechatPlatform.save_wallpaper_jpg(bytes, "j%02d.jpg" % request_id)
	_saving = false
	show_save_receipt(last_save_result)


func _retry_wallpaper() -> void:
	if _modal == &"receipt" and _retry_save:
		_modal = &""
		save_wallpaper()


func show_save_receipt(result: Dictionary) -> void:
	if not WechatPlatform.can_save_wallpaper():
		return
	last_save_result = result
	var status: String = result.get("status", "failed")
	_retry_save = status == "failed" and result.get("retryable", true)
	_save_confirmed = result.get("ok", false) and status == "saved"
	_receipt_age = 0.0
	if _save_confirmed:
		_sound("chart_stamp_settle", -10)
	if result.get("ok", false):
		_receipt_title = "壁纸已保存"
		_message = "保存位置：\n" + str(result.get("path", ""))
	elif status == "denied":
		_receipt_title = "无法保存到本地"
		_message = "请检查保存目录的写入权限后重试。"
	elif status in ["cancelled", "canceled"]:
		_receipt_title = "本次保存已取消"
		_message = "画作和落款选择都还在，可随时再保存。"
	else:
		_receipt_title = "这次没有保存成功"
		_message = str(result.get("error", "请稍后重试。"))
	_modal = &"receipt"
	_pose_receipt()
	_refresh()
	_targets.DismissReceipt.grab_focus()


func _share() -> void:
	if _modal != &"postcard" or _sharing or _targets.ConfirmShare.disabled:
		return
	_sharing = true
	_targets.ConfirmShare.disabled = true
	var session := _share_session
	# The postcard layout stays in the dialog. WeChat receives just the painting.
	var compose := Wallpaper.artwork_jpg.bind(_selected_picture)
	var result: Dictionary = await WechatPlatform.share_postcard(compose)
	_sharing = false
	if not is_visible_in_tree() or _modal != &"postcard" or session != _share_session:
		if _modal == &"postcard":
			_targets.ConfirmShare.disabled = false
		return
	_retry_save = false
	_message = str(result.get("message", "当前平台暂不支持分享。"))
	if not result.get("ok", false):
		_message = str(result.get("error", _message))
	_receipt_title = "明信片已备好" if result.get("ok", false) else "暂时无法分享"
	if result.get("status") == "cancelled":
		_receipt_title = "本次分享已取消"
	_modal = &"receipt"
	_refresh(_tablet)
	_targets.DismissReceipt.grab_focus()


func _paper_surface(canvas: CanvasItem, rect: Rect2) -> void:
	Paper.rounded(canvas, rect, Color("#f2e6cf"), RULE, 5, true)
	Paper.textured_round(canvas, rect.grow(-1), Paper.PAPER, 4, Color(1, 1, 1, 0.40))
	canvas.draw_rect(rect.grow(-4), Color("#fff7e74d"), false, 1)


func _paint_layer(parent: Control, label: String, painter: Callable) -> Control:
	var layer := Control.new()
	layer.name = label
	layer.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layer.draw.connect(painter)
	parent.add_child(layer)
	return layer


func _cached_layer(parent: Control, region: String, label: String, callback: Callable) -> Control:
	var outer := Control.new()
	outer.name = label
	outer.mouse_filter = Control.MOUSE_FILTER_IGNORE
	parent.add_child(outer)
	var viewport := SubViewport.new()
	viewport.name = "Cache" + label
	viewport.disable_3d = true
	viewport.transparent_bg = true
	viewport.gui_disable_input = true
	viewport.msaa_2d = Viewport.MSAA_DISABLED
	viewport.render_target_update_mode = SubViewport.UPDATE_DISABLED
	viewport.size = Vector2i.ONE
	add_child(viewport)
	var painter := Control.new()
	painter.mouse_filter = Control.MOUSE_FILTER_IGNORE
	painter.draw.connect(callback)
	viewport.add_child(painter)
	var view := Control.new()
	view.mouse_filter = Control.MOUSE_FILTER_IGNORE
	view.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	var material := CanvasItemMaterial.new()
	material.blend_mode = CanvasItemMaterial.BLEND_MODE_PREMULT_ALPHA
	view.material = material
	view.draw.connect(_draw_cache_view.bind(region, view))
	outer.add_child(view)
	_cache_viewports[region] = viewport
	_cache_painters[region] = painter
	_cache_views[region] = view
	return outer


func _draw_cache_view(region: String, canvas: Control) -> void:
	var viewport := _cache_viewports.get(region) as SubViewport
	var rect := _cache_rects.get(region, Rect2()) as Rect2
	if viewport != null and rect.has_area():
		canvas.draw_texture_rect(viewport.get_texture(), rect, false)


func _update_static_caches() -> void:
	if not is_visible_in_tree() or page == &"result_share" or _cache_viewports.size() != 4:
		return
	var chrome_rect := _title_box
	for key in ["Back", "Settings"]:
		var button := _targets[key] as Button
		chrome_rect = chrome_rect.merge(button.get_rect())
		chrome_rect = chrome_rect.merge(NavKeys.visual_rect(button))
	chrome_rect = chrome_rect.grow(8.0)
	var page_rect := (_paper if page == &"album" else _wall).grow(8.0)
	var keys_rect := Rect2()
	for key in ["ToggleClock", "ToggleCaption", "SaveWallpaper", "SharePostcard"]:
		var button := target(key)
		if button != null and button.visible:
			keys_rect = keys_rect.merge(button.visual_bounds) if keys_rect.has_area() else button.visual_bounds
	keys_rect = keys_rect.grow(8.0) if keys_rect.has_area() else Rect2()
	var edge_rect := Rect2(_scroll_home + Vector2(0, _scroll.size.y - 24.0), Vector2(_scroll.size.x, 24.0)).grow(2.0)
	var rects := {"chrome": chrome_rect, "page": page_rect, "keys": keys_rect, "edge": edge_rect}
	var physical := CanvasText.physical_transform(_layer).get_scale().abs().max(Vector2.ONE)
	for region: String in rects:
		var rect: Rect2 = rects[region]
		if not rect.has_area():
			continue
		var outer := get("_" + region + "_art") as Control if region != "keys" else _keys_art
		if outer != null:
			outer.size = _view
		var view := _cache_views[region] as Control
		view.size = _view
		var vp_size := Vector2i(maxi(1, ceili(rect.size.x * physical.x)), maxi(1, ceili(rect.size.y * physical.y)))
		_bake_cache(region, rect, vp_size)


func _bake_cache(region: String, rect: Rect2, vp_size: Vector2i) -> void:
	var viewport := _cache_viewports.get(region) as SubViewport
	var painter := _cache_painters.get(region) as Control
	var view := _cache_views.get(region) as Control
	if viewport == null or painter == null or view == null or not rect.has_area():
		return
	_cache_rects[region] = rect
	_cache_sizes[region] = vp_size
	if viewport.size != vp_size:
		viewport.size = vp_size
	var ratio := Vector2(vp_size) / rect.size
	viewport.canvas_transform = Transform2D(0.0, ratio, 0.0, -rect.position * ratio)
	painter.size = rect.end
	painter.queue_redraw()
	view.queue_redraw()
	viewport.render_target_update_mode = SubViewport.UPDATE_ONCE
	_cache_serials[region] = int(_cache_serials.get(region, 0)) + 1
	_disable_cache_after_draw(region, int(_cache_serials[region]))


func _invalidate_cache(region: String) -> void:
	if _cache_rects.has(region) and _cache_sizes.has(region):
		_bake_cache(region, _cache_rects[region], _cache_sizes[region])


func _disable_cache_after_draw(region: String, serial: int) -> void:
	await get_tree().process_frame
	await get_tree().process_frame
	if not is_inside_tree():
		return
	if DisplayServer.get_name() != "headless":
		await RenderingServer.frame_post_draw
	var viewport := _cache_viewports.get(region) as SubViewport
	var view := _cache_views.get(region) as Control
	if not is_instance_valid(viewport) or not is_instance_valid(view) or serial != int(_cache_serials.get(region, 0)):
		return
	if not view.is_visible_in_tree():
		await view.visibility_changed
		if is_instance_valid(viewport) and is_instance_valid(view) and serial == int(_cache_serials.get(region, 0)):
			_disable_cache_after_draw(region, serial)
		return
	viewport.render_target_update_mode = SubViewport.UPDATE_DISABLED


func set_native_capsule(bounds: Rect2) -> void:
	if _native_capsule == bounds:
		return
	_native_capsule = bounds
	if _layer != null:
		if _safe.has_area():
			_place_navigation()
			if is_visible_in_tree():
				_update_static_caches()
		_lamp_art.queue_redraw()


func set_reduced_motion(enabled: bool) -> void:
	if reduced_motion == enabled:
		return
	reduced_motion = enabled
	if enabled and is_node_ready():
		_stop_feedback()
		_elapsed = 0.28
		_ink_clock = float(clock_visible)
		_ink_caption = float(caption_visible)
		_receipt_age = 1.0
		_pose()
		_pose_receipt()
	else:
		_lamp_started = -1
		_lamp_finished = false
	_sync_lamp()


func _sync_lamp() -> void:
	if not is_instance_valid(_lamp_player) or not _lamp_player.is_inside_tree():
		return
	if reduced_motion or not is_visible_in_tree() or not can_process() or page == &"result_share" or _lamp_finished:
		_lamp_player.pause()
	elif not _lamp_player.is_playing():
		if _lamp_started < 0:
			_lamp_started = Time.get_ticks_msec()
		_lamp_player.play(&"ambient_lamp")
	_sync_process()


func _sync_process() -> void:
	var working := is_visible_in_tree() and (_elapsed < .28
		or (_modal == &"receipt" and _receipt_age < .28)
		or _lamp_player.is_playing() or _gallery_elapsed < .28 or _gallery_pressed != 0)
	set_process(working)


func _sound(cue: String, volume: float) -> void:
	if not is_visible_in_tree() or not can_process() or AudioServer.is_bus_mute(AudioServer.get_bus_index(&"SFX")):
		return
	_voice.stream = load(Art.PLAY + cue + ".wav")
	_voice.volume_db = volume
	_voice.play()


func _stop_feedback() -> void:
	_gallery_cancel()
	for jobs: Dictionary in [_ink_jobs, _press_jobs]:
		for tween: Tween in jobs.values():
			tween.kill()
		jobs.clear()
	_press_levels.clear()
	_voice.stop()


func _begin_page() -> void:
	_stop_feedback()
	_save_confirmed = false
	_receipt_age = 1.0
	_elapsed = 0
	_pose()
	_sync_process()


func _process(delta: float) -> void:
	if _layer == null or not is_visible_in_tree():
		return
	if _elapsed < .28:
		_elapsed = minf(.28, _elapsed + delta)
		_pose()
	if page == &"album":
		_gallery_tick(delta, reduced_motion)
	if _modal == &"receipt" and _receipt_age < .28:
		_receipt_age = minf(.28, _receipt_age + delta)
		_pose_receipt()
	if _lamp_player.is_playing():
		if Time.get_ticks_msec() - _lamp_started >= ALBUM_LAMP_MS:
			_lamp_player.seek(0.0, true)
			_lamp_player.pause()
			_lamp_finished = true
			lamp_phase = 0.0
		_lamp_art.queue_redraw()
	_sync_process()


static func _ease(elapsed: float, duration: float) -> float:
	return 1.0 - pow(1.0 - clampf(elapsed / duration, 0.0, 1.0), 3)


func _pose() -> void:
	var album := page == &"album"
	var progress := _ease(_elapsed, .08 if reduced_motion else (.24 if album else .26))
	var dy := (12.0 if album else 18.0) * (1.0 - progress) if not reduced_motion else 0.0
	_print_clip.clip_contents = not album and dy > .01
	_page_art.position.y = dy
	_page_art.modulate.a = progress
	_scroll.position = _scroll_home + Vector2(0, dy)
	_scroll.modulate.a = progress
	_edge_art.position.y = dy
	_edge_art.modulate.a = progress
	_keys_art.modulate.a = _ease(_elapsed - (0.0 if reduced_motion else .05), .08 if reduced_motion else .15)


func _pose_receipt() -> void:
	var progress := _ease(_receipt_age, .08 if reduced_motion else .16)
	_slip.position.y = 0.0 if reduced_motion else 6.0 * (1.0 - progress)
	_slip.modulate.a = progress
	_slip.queue_redraw()
	_invalidate_cache("page")


func _press(key: String, down: bool) -> void:
	if down and _elapsed < .28:
		_elapsed = .28
		_pose()
	if key in ["Back", "Settings"]:
		_invalidate_cache("chrome")
		return
	if _press_jobs.has(key):
		_press_jobs[key].kill()
	if reduced_motion:
		_press_levels[key] = 0.0
		return
	var tween := create_tween().set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	_press_jobs[key] = tween
	tween.tween_method(func(value: float):
		_press_levels[key] = value
		_invalidate_cache("keys")
		_slip.queue_redraw(), float(_press_levels.get(key, 0.0)), float(down), .06 if down else .09)


func _animate_ink(kind: StringName, visible_ink: bool) -> void:
	if _ink_jobs.has(kind):
		_ink_jobs[kind].kill()
	var clock := kind == &"clock"
	var tween := create_tween().set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	_ink_jobs[kind] = tween
	tween.tween_method(func(value: float):
		if clock:
			_ink_clock = value
		else:
			_ink_caption = value
		_invalidate_cache("page"), _ink_clock if clock else _ink_caption, float(visible_ink),
		.08 if reduced_motion else (.14 if clock else .16))


func _paint_lamp() -> void:
	var shelf := Rect2(0, 0, _view.x, _title_box.position.y)
	var capsule := _native_capsule if _native_capsule.has_area() else WechatPlatform.capsule(size)
	if capsule.has_area():
		var local := _layer.get_transform().affine_inverse() * capsule
		if shelf.intersects(local):
			shelf.size.x = maxf(0, local.position.x - 5)
	Mount.desk_lamp(_lamp_art, _art, shelf, 0.0 if reduced_motion else lamp_phase, 1 if _compact else 0)


func _paint_chrome() -> void:
	if page == &"result_share" or not _title_box.has_area():
		return
	NavKeys.paint(_chrome_painter, _targets.Back, _targets.Settings)
	Mount.title_plaque(_chrome_painter, _art, _title_box, "航线画册" if page == &"album" else "锁屏壁纸", 15 if _compact else 19)


func _paint_wallpaper_preview() -> void:
	Mount.paper_sheet(_page_painter, _wall, null)
	if _preview == null:
		return
	var paper := _wall.grow(-0.35)
	var radius := _wall.size.x * 0.025
	Paper.rounded(_page_painter, paper, Wallpaper.BASE, Color.TRANSPARENT, roundi(radius))
	Paper.textured_round(_page_painter, paper, Wallpaper.PAPER, radius, Color(1, 1, 1, 0.33))
	var scale := paper.size / Vector2(Wallpaper.SIZE)
	var geometry := Wallpaper.layout(Vector2i(_preview.get_size()))
	var frame := Rect2(paper.position + Vector2(geometry.frame.position) * scale, Vector2(geometry.frame.size) * scale)
	var artwork := Rect2(paper.position + Vector2(geometry.art.position) * scale, Vector2(geometry.art.size) * scale)
	_art.shadow(_page_painter, frame, 0, 0.18, 4)
	_page_painter.draw_rect(frame, Wallpaper.CARD)
	var edge := maxf(0.25, scale.x)
	_page_painter.draw_rect(frame.grow(-4.0 * scale.x), Color("ab9175"), false, edge)
	_page_painter.draw_rect(frame.grow(-13.0 * scale.x), Color("d7c5a6"), false, edge)
	_page_painter.draw_texture_rect(_preview, artwork, false)


func _paint_page() -> void:
	if page == &"result_share":
		return
	if page == &"album":
		if not _paper.has_area():
			return
		_art.shadow(_page_painter, _paper, 3, .55, 3)
		_art.plate(_page_painter, "tray_linen_inlay", _paper, .26, Color("#e3dbcb"))
		var leaf := _paper.grow(-8)
		Paper.rounded(_page_painter, leaf, Color("#e4d6b8"), Color("#b9a587"), 2)
		Paper.textured_round(_page_painter, leaf.grow(-1), Paper.PAPER, 2, Color(1, 1, 1, .22))
		Art.NinePatch.paint(_page_painter, _art.texture("tray_box_frame"), _paper,
			Vector4(75,68,75,68), Vector4(18,15,18,15), Color("#d1d1cb"))
		return
	_paint_wallpaper_preview()
	if _ink_clock > 0.001:
		var dy := 0.0 if reduced_motion else 3 * (1.0 - _ink_clock)
		var cx := _wall.get_center().x
		var date_y := _wall.position.y + _wall.size.y * .086 + dy
		var time_y := _wall.position.y + _wall.size.y * .179 + dy
		_art.ink(_page_painter, _clock_date, Rect2(cx - _wall.size.x/2, date_y-11, _wall.size.x, 22), 11.5 if _compact else 15, Color(Color("#6c533c"), _ink_clock), false, true)
		_art.ink(_page_painter, _clock_time, Rect2(_wall.position.x, time_y-24, _wall.size.x, 48), 33 if _compact else 48, Color(Color("#503c2e"), _ink_clock), false, true)
	if _ink_caption > 0.001:
		var cy := _wall.position.y + _wall.size.y * _caption_ratio
		var label := Rect2(_wall.position.x + 5, cy - 12, _wall.size.x - 10, 24)
		var scale_factor := 1.0 if reduced_motion else lerpf(1.03, 1.0, _ink_caption)
		_art.ink(_page_painter, "J%02d · %s" % [selected_id, _puzzle(selected_id).title], label,
			(10.5 if _compact else 14.0) * scale_factor, Color(Color("#62472e"), _ink_caption), false, true)
	if _save_confirmed and not reduced_motion and _receipt_age < .28:
		var width := _wall.size.x * .28
		var strip := Rect2(lerpf(_wall.position.x - width, _wall.end.x, _ease(_receipt_age, .28)), _wall.position.y, width, _wall.size.y)
		var clipped := strip.intersection(_wall.grow(-3))
		if clipped.has_area():
			var sheen := _art.texture("chart_sheen_sweep")
			_page_painter.draw_texture_rect_region(sheen, clipped, Rect2((clipped.position - strip.position) / strip.size * sheen.get_size(),
				clipped.size / strip.size * sheen.get_size()), Color(1, 1, 1, .12))


func _paint_edge() -> void:
	if page == &"album":
		_gallery_paint_fade(_edge_painter, Rect2(_scroll_home, _scroll.size))


func _paint_actions() -> void:
	if page != &"preview":
		return
	Mount.paper_tag(_keys_painter, _art, _targets.ToggleClock.visual_bounds, "时间预览", "watch", _press_levels.get("ToggleClock", 0.0), clock_visible, true, 12 if _compact else 14)
	Mount.paper_tag(_keys_painter, _art, _targets.ToggleCaption.visual_bounds, "画名落款", "seal", _press_levels.get("ToggleCaption", 0.0), caption_visible, true, 12 if _compact else 14)
	if WechatPlatform.can_save_wallpaper():
		_leather(_keys_painter, "SaveWallpaper", "正在保存…" if _saving else "带走这幅画")
		Mount.share_seal(_keys_painter, _art, _targets.SharePostcard.visual_bounds, _press_levels.get("SharePostcard", 0.0))
	else:
		_leather(_keys_painter, "SharePostcard", "分享明信片")


func _leather(canvas: CanvasItem, key: String, copy: String) -> void:
	var face: Rect2 = _targets[key].visual_bounds
	var press: float = _press_levels.get(key, 0.0)
	Mount.leather_button(canvas, _art, face, press)
	face.position.y += press * 1.7
	_art.ink(canvas, copy, face.grow(-4), 17 if _compact else 21, Mount.CREAM, false, true)


func _paint_cards() -> void:
	var small := _gallery_small()
	for section in _sections:
		_gallery_heading(section)
	if _cleared.is_empty():
		var y := _empty_copy_y
		_gallery_ink("拼完第一幅星图后", Rect2(4, y, _content.size.x - 8, 25), 14 if small else 17, INK)
		_gallery_ink("画作会收入这里", Rect2(4, y + 30, _content.size.x - 8, 25), 13 if small else 16, MUTED)
	var viewport := Rect2(0, _scroll.scroll_vertical, _scroll.size.x, _scroll.size.y)
	for card in _cards:
		var rect: Rect2 = card.rect
		if not viewport.intersects(rect.grow(8)):
			continue
		var order := _gallery_intro_ids.find(card.id)
		var progress := 1.0
		if order >= 0:
			var duration := minf(0.14, 0.28 - maxf(0, _gallery_intro_ids.size() - 1) * 0.035)
			progress = clampf((_gallery_elapsed - (0.0 if _gallery_reduced else order * 0.035)) / (0.08 if _gallery_reduced else maxf(0.035, duration)), 0, 1)
		var eased := 1.0 - pow(1.0 - progress, 3)
		var press := _gallery_press_mix if _gallery_pressed == card.id else 0.0
		var drop := 0.0 if _gallery_reduced else -6.0 * (1.0 - eased) + 1.5 * press
		var angle: float = card.angle * (1.0 - 0.5 * press)
		var placement := Transform2D(angle, rect.get_center() + Vector2(0, drop)) * Transform2D(0.0, -rect.size / 2)
		_content.draw_set_transform_matrix(placement)
		var local := Rect2(Vector2.ZERO, rect.size)
		_gallery_stock(local, progress)
		if card.completed:
			_gallery_photo(card, local, placement, progress)
		else:
			_gallery_postcard(card, local, placement, progress)
		_content.draw_set_transform_matrix(Transform2D.IDENTITY)

func _contain(canvas: CanvasItem, texture: Texture2D, box: Rect2) -> void:
	var factor := minf(box.size.x / texture.get_width(), box.size.y / texture.get_height())
	var extent := texture.get_size() * factor
	canvas.draw_texture_rect(texture, Rect2(box.get_center() - extent / 2, extent), false)


func _paint_modal() -> void:
	if _modal == &"":
		return
	var postcard := _modal == &"postcard"
	var rect := _sheet if postcard else _receipt
	if not postcard:
		_art.shadow(_slip, rect, 5, .4, 3)
		_art.plate(_slip, "complete_card", rect, .28, Color("#fff4de"))
	else:
		_paper_surface(_slip, rect)
	var margin: float = _targets.CancelShare.size.x + 4 if postcard else 15.0
	var header := _postcard_header if postcard else 52.0
	var heading := Rect2(rect.position.x + margin, rect.position.y + header / 2 - 17, rect.size.x - 2 * margin, 34)
	_art.ink(_slip, "分享这幅画" if postcard else _receipt_title, heading, 19 if _compact else 23, INK, false, true)
	if postcard:
		var close: Button = _targets.CancelShare
		Paper.close_button(_slip, close.get_rect().get_center(), close.visual_bounds.size.x, close.is_pressed())
		var card := Rect2(rect.position + Vector2(17, header), Vector2(rect.size.x - 34, rect.size.y - header - 68))
		Paper.rounded(_slip, card, Color("#fff5df"), Color("#c8ad88"), 2, true)
		var section := Rect2(card.position + Vector2(6,6), Vector2(card.size.x * .47, card.size.y - 12))
		if _selected_picture != null:
			_contain(_slip, _selected_picture, section)
		var words := Rect2(section.end.x + 4, section.position.y, card.end.x - section.end.x - 10, section.size.y)
		_art.ink_stack(_slip, words, [
			{"copy": "J%02d · 航线来信" % selected_id, "size": 12, "color": MUTED, "count": true},
			{"copy": _puzzle(selected_id).title, "size": 15, "color": INK, "count": true}], 9)
		_leather(_slip, "ConfirmShare", "分享明信片")
	else:
		_draw_wrapped_message(rect)
		if _retry_save:
			_leather(_slip, "RetrySave", "重试保存")
		elif _save_confirmed:
			var side := 34.0
			_art.plate(_slip, "observatory_wax_seal", Rect2(rect.end.x - side - 12, rect.position.y + 9, side, side))
		Mount.exit_button(_slip, _art, _targets.DismissReceipt.visual_bounds, "返回壁纸预览" if page == &"preview" else "返回成果", _press_levels.get("DismissReceipt", 0.0))


func _draw_wrapped_message(rect: Rect2) -> void:
	var rows := PackedStringArray()
	for paragraph in _message.split("\n"):
		# A fractional tablet scale can push only the final punctuation onto
		# another line. Let ink() fit short messages to the whole text box.
		if _tablet and _art.ink_width(_slip, paragraph, 11) <= rect.size.x - 32:
			rows.append(paragraph)
			continue
		var copy := ""
		for character in paragraph:
			if _art.ink_width(_slip, copy + character, 12) > rect.size.x - 32:
				rows.append(copy)
				copy = ""
			copy += character
		rows.append(copy)
	var y := rect.position.y + 45
	var first_key := target("RetrySave") if _retry_save else target("DismissReceipt")
	var limit := maxi(1, floori((first_key.position.y - y) / 17))
	for index in mini(rows.size(), limit):
		var copy := rows[index]
		if index == limit - 1 and rows.size() > limit:
			copy = copy.left(maxi(0, copy.length() - 1)) + "…"
		_art.ink(_slip, copy, Rect2(rect.position.x + 13, y, rect.size.x - 26, 17), 12, MUTED)
		y += 17


func _gallery_small() -> bool:
	# Derive the card family from the authored paper width, even when a short
	# safe area makes the surrounding logical canvas wider than its reference.
	return _scroll.size.x < 280.0


func _gallery_enter(reduced: bool) -> void:
	_gallery_reduced = reduced
	if _gallery_entered:
		return
	_gallery_entered = true
	_gallery_elapsed = 0.0
	_gallery_intro_ids.clear()
	var viewport := Rect2(0, _scroll.scroll_vertical, _scroll.size.x, _scroll.size.y)
	for card in _cards:
		if viewport.intersects(card.rect) and _gallery_intro_ids.size() < 8:
			_gallery_intro_ids.append(card.id)
	_content.queue_redraw()


func _gallery_tick(delta: float, reduced: bool) -> bool:
	_gallery_reduced = reduced
	var active := false
	if _gallery_elapsed < 0.28:
		_gallery_elapsed = minf(0.28, _gallery_elapsed + delta)
		active = true
	if _gallery_pressed != 0:
		_gallery_press_age += delta
		var progress := clampf(_gallery_press_age / (0.08 if _gallery_press_down else 0.09), 0.0, 1.0)
		var eased := 1.0 - pow(1.0 - progress, 3.0)
		var wanted := eased if _gallery_press_down else _gallery_release_mix * (1.0 - eased)
		if reduced:
			wanted = 0.0
		if not is_equal_approx(wanted, _gallery_press_mix):
			_gallery_press_mix = wanted
			active = true
		if not _gallery_press_down and progress >= 1.0:
			_gallery_pressed = 0
	if active:
		_content.queue_redraw()
	return active

func _gallery_cancel() -> void:
	_gallery_elapsed = 1.0
	_gallery_intro_ids.clear()
	_gallery_pressed = 0
	_gallery_press_mix = 0.0
	if is_instance_valid(_content):
		_content.queue_redraw()


func _gallery_press(id: int, down: bool) -> void:
	if down:
		_gallery_pressed = id
		_gallery_press_age = 0.0
		_gallery_press_down = true
		_gallery_press_mix = 0.0
	elif _gallery_pressed == id:
		_gallery_press_down = false
		_gallery_press_age = 0.0
		_gallery_release_mix = _gallery_press_mix
	_sync_process()
	_content.queue_redraw()

func _gallery_stock(rect: Rect2, opacity: float) -> void:
	var style := _gallery_stock_style
	style.bg_color = Color(Color("#fff5dc"), opacity)
	style.border_color = Color(Color("#c6a882"), opacity)
	style.set_border_width_all(1)
	style.set_corner_radius_all(1)
	style.shadow_size = 2
	style.shadow_offset = Vector2(-0.5, 1.8)
	style.shadow_color = Color(0.11, 0.065, 0.04, 0.30 * opacity)
	_content.draw_style_box(style, rect)
	var stock := Mount._relief("album_photo_stock", Paper.PAPER, Color("#c2ad8e"), Color("#fff5dc"))
	Paper.textured_round(_content, rect.grow(-0.65), stock, 0.7, Color(1, 1, 1, opacity))


func _gallery_photo(card: Dictionary, rect: Rect2, placement: Transform2D, opacity: float) -> void:
	var small := _gallery_small()
	var inset := 4.0 if small else 6.0
	var caption := 23.0 if small else 36.0
	var box := Rect2(inset, inset, rect.size.x - 2 * inset, rect.size.y - caption - inset)
	_gallery_crop(_textures.get(card.id), box, card.id, opacity)
	_gallery_corners(box.position - Vector2.ONE, box.end + Vector2.ONE, 8 if small else 10, opacity)
	if not small:
		_gallery_ink("J%02d" % card.id, Rect2(3, rect.size.y - caption + 3, rect.size.x - 6, 12), 9.5, Color("#79543c"), placement, opacity, false)
	_gallery_ink(_puzzle(card.id).title, Rect2(3, rect.size.y - (23 if small else 25), rect.size.x - 6, 23), 11.5 if small else 14, INK, placement, opacity)


func _gallery_postcard(card: Dictionary, rect: Rect2, placement: Transform2D, opacity: float) -> void:
	var small := _gallery_small()
	var margin := 6.0 if small else 8.0
	var photo_height := rect.size.y - margin * 2
	var photo_width := photo_height * 0.75
	var photo := Rect2(margin, margin, photo_width, photo_height)
	var texture: Texture2D = _textures.get(card.id)
	if texture != null:
		_content.draw_texture_rect(texture, photo, false, Color(1, 1, 1, opacity))
	_gallery_corners(photo.position - Vector2.ONE * 0.6, photo.end + Vector2.ONE * 0.6, 8 if small else 11, opacity)
	var left := photo.end.x + (7.0 if small else 12.0)
	_content.draw_line(Vector2(left, rect.size.y * 0.17), Vector2(left, rect.size.y * 0.85), Color(Color("#b9a684"), opacity), 0.75, true)
	var text_box := Rect2(left + 4, 0, rect.size.x - left - 8, rect.size.y)
	_gallery_ink("J%02d" % card.id, Rect2(text_box.position.x, rect.size.y * 0.23 - 9, text_box.size.x, 18), 11 if small else 15, Color("#805844"), placement, opacity, false)
	_gallery_ink(_puzzle(card.id).title, Rect2(text_box.position.x, rect.size.y * 0.46 - 13, text_box.size.x, 26), 14 if small else 16.5, INK, placement, opacity)
	var stamp_size := Vector2(62, 18) if small else Vector2(73, 21)
	var stamp := Rect2(Vector2(text_box.get_center().x, rect.size.y * 0.73) - stamp_size / 2, stamp_size)
	var stamp_placement := placement * Transform2D(deg_to_rad(-2.8), stamp.get_center()) * Transform2D(0.0, -stamp.get_center())
	_content.draw_set_transform_matrix(stamp_placement)
	_content.draw_rect(stamp, Color(Color("#965949"), opacity), false, 0.8, true)
	_gallery_ink("主线免费", stamp, 11.5 if small else 13, Color("#824637"), stamp_placement, opacity)
	_content.draw_set_transform_matrix(placement)


func _gallery_crop(texture: Texture2D, box: Rect2, id: int, opacity: float) -> void:
	if texture == null:
		return
	var factor := maxf(box.size.x / texture.get_width(), box.size.y / texture.get_height())
	var region_size := box.size / factor
	var focus := Vector2(0.5, 0.28)
	if id == 6:
		focus = Vector2(0.54, 0.41)
	elif id == 7:
		focus = Vector2(0.51, 0.12)
	elif id == 8:
		focus = Vector2(0.53, 0.28)
	elif id == 12:
		focus = Vector2(0.47, 0.18 if _gallery_small() else 0.28)
	var source := Rect2((texture.get_size() - region_size) * focus, region_size)
	_content.draw_texture_rect_region(texture, box, source, Color(1, 1, 1, opacity))


func _gallery_corners(top_left: Vector2, bottom_right: Vector2, side: float, opacity: float) -> void:
	var stock := Mount._relief("album_photo_corner", Paper.PAPER, Color("#614e38"), Color("#cbb58a"))
	var uv := PackedVector2Array([Vector2.ZERO, Vector2.RIGHT, Vector2.DOWN])
	var tint := PackedColorArray([Color(1, 1, 1, opacity)])
	var a := PackedVector2Array([top_left, top_left + Vector2(side, 0), top_left + Vector2(0, side)])
	var b := PackedVector2Array([bottom_right, bottom_right + Vector2(-side, 0), bottom_right + Vector2(0, -side)])
	_content.draw_polygon(a, tint, uv, stock)
	_content.draw_polygon(b, tint, uv, stock)
	_content.draw_multiline(PackedVector2Array([a[1], a[2], b[1], b[2]]), Color(Color("#69573e"), opacity), 0.7, true)
	_content.draw_multiline(PackedVector2Array([
		a[1] + Vector2(-1, -1), a[2] + Vector2(-1, -1),
		b[1] + Vector2(1, 1), b[2] + Vector2(1, 1),
	]), Color(Color("#decb9e"), opacity), 0.6, true)


func _gallery_heading(section: Dictionary) -> void:
	var small := _gallery_small()
	var side := 17.0 if small else 21.0
	var seal := Rect2(0, section.y - side / 2, side, side)
	var impression := Mount._relief("album_wax_impression", _art.texture("observatory_wax_seal"), Color("#84462f"), Color("#f0cea1"), true)
	_content.draw_texture_rect(impression, seal, false)
	_gallery_ink(section.title, Rect2(side + 5, section.y - 14, 150, 28), 14 if small else 17, INK, Transform2D.IDENTITY, 1.0, true, true)
	if not section.count.is_empty():
		_gallery_ink(section.count, Rect2(_content.size.x - 62, section.y - 12, 62, 24), 11 if small else 13, MUTED, Transform2D.IDENTITY, 1.0, false, false, true)


func _gallery_ink(copy: String, box: Rect2, font_size: float, color: Color,
		placement := Transform2D.IDENTITY, opacity := 1.0, serif := true, left := false, right := false) -> void:
	var font := _gallery_serif if serif else _gallery_body
	var density := Art.CanvasText.raster(_content)
	var pixels := maxi(1, roundi(font_size * density))
	var key := [copy, pixels, serif]
	if not _gallery_bounds.has(key):
		_gallery_bounds[key] = Art.CanvasText.ink_bounds(font, copy, pixels)
	var bounds: Rect2 = _gallery_bounds[key]
	while bounds.size.x > box.size.x * density and pixels > 1:
		pixels -= 1
		key = [copy, pixels, serif]
		if not _gallery_bounds.has(key):
			_gallery_bounds[key] = Art.CanvasText.ink_bounds(font, copy, pixels)
		bounds = _gallery_bounds[key]
	var origin := box.get_center() - bounds.get_center() / density
	if left:
		origin.x = box.position.x - bounds.position.x / density
	elif right:
		origin.x = box.end.x - bounds.end.x / density
	_content.draw_set_transform_matrix(placement * Transform2D(0.0, Vector2.ONE / density, 0.0, origin))
	_content.draw_string(font, Vector2.ZERO, copy, HORIZONTAL_ALIGNMENT_LEFT, -1, pixels, Color(color, color.a * opacity))
	_content.draw_set_transform_matrix(placement)


func _gallery_paint_fade(canvas: CanvasItem, rect: Rect2) -> void:
	if page != &"album" or not rect.has_area():
		return
	var height := 14.0 if _gallery_small() else 18.0
	# Narrow, warm-paper coverage softens only the viewport edge; content still
	# reaches the bottom because its minimum height includes this feather.
	for row in range(int(height)):
		var alpha := pow(float(row + 1) / height, 1.5)
		canvas.draw_rect(Rect2(rect.position.x, rect.end.y - height + row, rect.size.x, 1.1), Color(0.90, 0.84, 0.70, alpha))
