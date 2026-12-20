extends SceneTree
## Compare label and caption ink against the same cards without that text.
const Guide := preload("res://scenes/guides/station_guide.tscn")
const Settings := preload("res://scenes/settings/settings.tscn")
const Text := preload("res://shared/canvas_text.gd")
const HomeInput := preload("res://tests/home_interaction_test.gd")

class ReferenceGuide:
	extends "res://scenes/guides/station_guide.gd"
	var omit_label := false
	var omit_caption := false

	func _paint_return_label(button: Rect2) -> void:
		if not omit_label:
			super._paint_return_label(button)

	func _text(copy: String, at: Vector2, pixels: int, color: Color, font: Font,
			align := HORIZONTAL_ALIGNMENT_CENTER) -> void:
		if omit_caption and at.y > _picture.end.y and at.y < _page_y:
			return
		super._text(copy, at, pixels, color, font, align)


var output := ""
var failures := 0
var captures := 0
var captions := 0


func _initialize() -> void:
	call_deferred("_run")


func _fail(reason: String) -> void:
	failures += 1
	printerr("FAIL: ", reason)


func _run() -> void:
	if DisplayServer.get_name() == "headless":
		print("SKIP: StationGuide ink requires a real graphics device")
		quit()
		return
	var args := OS.get_cmdline_user_args()
	if not args.is_empty():
		output = args[0]
		if DirAccess.make_dir_recursive_absolute(output) != OK:
			_fail("capture directory: " + output)
			quit(1)
			return
	for size in [Vector2i(320, 568), Vector2i(390, 844)]:
		for scale in [1.0, 1.5, 2.0, 2.25]:
			await _measure_size(size, scale)
	print("STATION_GUIDE_INK captures=", captures, " captions=", captions, " failures=", failures)
	quit(0 if failures == 0 and captures == 72 and captions == 34 else 1)


func _measure_size(size: Vector2i, scale: float) -> void:
	var view := SubViewport.new()
	view.size = Vector2i(Vector2(size) * scale)
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(view)
	var menu := Settings.instantiate()
	var guide := Guide.instantiate()
	guide.set_script(ReferenceGuide)
	view.add_child(menu)
	view.add_child(guide)
	guide.dismiss_requested.connect(guide.close)
	var safe := Rect2(Vector2.ZERO, Vector2(view.size))
	var values: Array[bool] = [true, true, false]
	for key in [&"packing", &"signal", &"chart", &"bridge", &"convoy"]:
		for board in [false, true]:
			# Signal uses the route menu in play as well. Bridge and Convoy have wide board footers.
			if board and key == &"signal":
				continue
			var tag := "%dx%d-%.2f-%s-%s" % [size.x, size.y, scale, key, "board" if board else "map"]
			if board:
				menu.open_board(values, false)
			else:
				menu.open_route(values, false)
			menu.fit(safe, scale)
			menu.hide()
			if not guide.open_guide(key):
				_fail(tag + " guide unavailable")
				continue
			guide.fit(safe, scale, menu.return_game_width(), board and key in [&"bridge", &"convoy"])
			await process_frame
			var card := guide.get_node("Card") as Control
			var button := card.get_node("Return") as Button
			var transform := Text.physical_transform(card)
			if not transform.get_scale().is_equal_approx(Vector2.ONE * scale):
				_fail(tag + " unexpected actual card transform " + str(transform))
				continue
			var full := await _capture(view, guide, false, tag)
			var bare := await _capture(view, guide, true, tag)
			guide.omit_label = false
			card.queue_redraw()
			if full != null and bare != null:
				_check_ink(full, bare, transform * button.get_rect(), scale * (16 if size.x == 320 else 18), tag)
			if not board and scale == 1.0:
				await _check_captions(view, guide, transform, tag)
			var point := button.get_global_rect().get_center()
			HomeInput.mouse(view, point, true)
			HomeInput.mouse(view, point, false)
			if guide.visible:
				_fail(tag + " return click did not dismiss")
	view.queue_free()
	await process_frame


func _capture(view: SubViewport, guide: ReferenceGuide, omit: bool, tag: String) -> Image:
	guide.omit_label = omit
	guide._card.queue_redraw()
	await process_frame
	# Synchronous draw avoids waiting for a background window to receive frame_post_draw.
	RenderingServer.force_draw(false)
	var image := view.get_texture().get_image()
	if image == null or image.is_empty() or image.get_size() != view.size:
		_fail(tag + " capture unavailable, focused=" + str(root.has_focus()))
		return null
	if not output.is_empty():
		var path := output.path_join(tag + ("-bare.png" if omit else ".png"))
		if image.save_png(path) != OK or FileAccess.get_file_as_bytes(path).is_empty():
			_fail("capture write: " + path)
			return null
	return image


func _check_captions(view: SubViewport, guide: ReferenceGuide, transform: Transform2D, tag: String) -> void:
	# Include both Bridge keys and every line between the illustration and pager.
	var picture := guide._picture
	var top := picture.end.y + 2
	var bottom := guide._page_y - 9
	var safe := transform * Rect2(picture.position.x, top, picture.size.x, bottom - top)
	for page in guide.page_count():
		guide.current_page = page
		var name := "%s-page%d" % [tag, page + 1]
		var full := await _capture(view, guide, false, name)
		guide.omit_caption = true
		var bare := await _capture(view, guide, false, name + "-no-caption")
		guide.omit_caption = false
		if full == null or bare == null:
			continue
		var ink := _ink_bounds(full, bare, floori(safe.position.y) - 8, ceili(safe.end.y) + 8)
		if not ink.has_area() or not safe.encloses(Rect2(ink)):
			_fail("%s caption %s outside %s or missing" % [name, ink, safe])
		captions += 1


func _ink_bounds(full: Image, bare: Image, start_y: int, end_y: int) -> Rect2i:
	# Measure across the entire screen, including ink beyond the paper.
	var ink := Rect2i()
	for y in range(maxi(0, start_y), mini(end_y, full.get_height())):
		for x in full.get_width():
			var delta := full.get_pixel(x, y) - bare.get_pixel(x, y)
			if maxf(absf(delta.r), maxf(absf(delta.g), absf(delta.b))) > 0.035:
				ink = ink.merge(Rect2i(x, y, 1, 1)) if ink.has_area() else Rect2i(x, y, 1, 1)
	return ink


func _check_ink(full: Image, bare: Image, button: Rect2, em: float, tag: String) -> void:
	var ink := _ink_bounds(full, bare, floori(button.position.y - button.size.y), full.get_height())
	if not ink.has_area():
		_fail(tag + " missing ink or identical frames, focused=" + str(root.has_focus()))
		return
	captures += 1
	var offset := Rect2(ink).get_center() - button.get_center()
	print(tag, " button=", button, " ink=", ink, " offset=", offset, " em=", em)
	if not button.grow(-2.0).encloses(Rect2(ink)):
		_fail(tag + " overflow or clipped edge")
	if maxf(absf(offset.x), absf(offset.y)) > 2.0:
		_fail(tag + " off center")
	if ink.size.y < 0.65 * em or ink.size.y > 1.15 * em or ink.size.x < 3.4 * em or ink.size.x > 4.3 * em:
		_fail(tag + " incorrect size or incomplete label")
