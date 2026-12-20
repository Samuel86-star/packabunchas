extends "res://tests/next_level_boot_test.gd"
## Uses real Boot, native input and confirmed attempts. Optional graphical captures:
## -- /tmp/chart-album-rework (native exports require an isolated project name).

var capture_dir := ""
var observe_minute := false
var dimensions := Vector2i.ZERO
var host: Viewport
var _capture_boot: Control


func _run() -> void:
	var args := OS.get_cmdline_user_args()
	if not args.is_empty():
		observe_minute = args.size() == 2 and args[1] == "--clock-rollover"
		if (args.size() != 1 and not observe_minute) or not args[0].begins_with("/tmp/") or DisplayServer.get_name() == "headless":
			quit(2)
			return
		capture_dir = args[0]
	view = SubViewport.new()
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(view)
	for dims: Vector2i in [Vector2i(320, 568), Vector2i(390, 844), Vector2i(660, 1428)]:
		dimensions = dims
		if dims.x == 660 and DisplayServer.get_name() != "headless":
			# Exercise the real project Window with canvas_items / expand at its shipping override.
			root.size = dims
			host = root
		else:
			view.size = dims
			host = view
			# Also exercise non-identity canvas scaling in headless regression.
			view.size_2d_override = Vector2i(720, roundi(720.0 * dims.y / dims.x)) if dims.x != 320 else Vector2i.ZERO
			view.size_2d_override_stretch = dims.x != 320
		await process_frame
		await exercise()
	view.queue_free()
	await process_frame
	# Let outstanding home transition and sound callbacks release their resources.
	await create_timer(1.5).timeout
	for failure in failures:
		printerr("FAIL: ", failure)
	if failures.is_empty():
		print("PASS: confirmed chart collection, non-chart isolation, overlay input, gallery/route scroll, next level and cold restore at 320/390/660, gallery density, touch/wheel scrolling, 2x pixel density and maximized wallpaper")
	quit(int(not failures.is_empty()))


func _focus_capture() -> void:
	if not capture_dir.is_empty() and is_instance_valid(_capture_boot) and not _capture_boot._focused:
		_capture_boot.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)


func click(button: Button) -> void:
	_focus_capture()
	super.click(button)


func shot(label: String) -> void:
	if capture_dir.is_empty():
		return
	var folder := capture_dir.path_join(str(dimensions.x))
	DirAccess.make_dir_recursive_absolute(folder)
	await create_timer(.31).timeout
	var album: Control = _capture_boot._chart_album
	if is_instance_valid(album) and album.is_visible_in_tree() and album.page == &"album":
		check(await until(func(): return album._texture_queue.is_empty()), "Visible paintings loaded for " + label)
	await process_frame
	_focus_capture()
	RenderingServer.force_draw(false)
	var image := host.get_texture().get_image()
	check(image.get_size() == dimensions and image.save_png(folder.path_join(label + ".png")) == OK, "Captured " + label)
	print("Captured ", dimensions, " ", label)


func card(album: Control, id: int) -> Button:
	return album.get_node("AlbumPage/AlbumScroll/ArtworkGrid/ArtworkJ%02d" % id)


func check_successor(album: Control, id: int) -> void:
	check(album.target("AlbumReturn") == null and not album._keys_art.visible
			and album.target("Back").accessibility_name == "返回航线",
		"Only the top-left Back exits the album, with no cached footer")
	var rect := card(album, id).get_rect()
	var headings: Array = album._sections
	check(headings.size() == 2 and headings[0].title == "下一幅主线" and headings[1].title == "已点亮"
			and headings[0].y < rect.position.y and rect.end.y < headings[1].y
			and headings[1].count == "%d 幅" % (id - 1),
		"The playable postcard precedes the confirmed collection and its count")
	check(album._scroll.get_global_rect().encloses(card(album, id).get_global_rect()),
		"The whole next-level target is visible without scrolling to the end")
	if id > 1:
		check(headings[1].y < card(album, 1).get_rect().position.y, "Collected photos start below their own heading")


func check_map_cover(route: Control, work: int, beside: int) -> void:
	var entry := route.get_node("ChartAlbumEntry") as Button
	check(route.album_entry_label() == "画册 %d/30" % work, "Map count reads the confirmed collection")
	if work == 0:
		check(route._album_picture == null, "A fresh save has a paper cover")
	else:
		check(route._album_picture.resource_path == "res://assets/chart-play/j%02d.png" % work,
			"Map shows the newly completed painting")
	var previous: float = route._offset
	route._scroll_to(route._world_y(beside) - entry.get_rect().get_center().y)
	var badge := Rect2(route.level_center(beside) - Vector2.ONE * 26 * route._unit, Vector2.ONE * 52 * route._unit)
	var gap := (badge.position.x - entry.get_rect().end.x) * dimensions.x / route.size.x
	check(absf(entry.get_rect().get_center().y - badge.get_center().y) < 2 * route._unit and gap > 0,
		"Entry and J%02d clear each other when aligned on the same scanline" % beside)
	print("MAP COVER %d / J%02d / %d px: %.2f px between hit areas" % [work, beside, dimensions.x, gap])
	await shot("map-chart-empty" if work == 0 else "map-chart-j12")
	if not capture_dir.is_empty():
		# Compare two renders at the same scroll position. Include the rotated
		# paper and every translucent shadow pixel in the containment check.
		var painted := host.get_texture().get_image()
		entry.hide()
		RenderingServer.force_draw(false)
		var bare := host.get_texture().get_image()
		var scale_to_pixels := dimensions.x / route.size.x
		var hit := Rect2i((entry.position * scale_to_pixels).round(), (entry.size * scale_to_pixels).round())
		check(painted.get_region(hit).get_data() != bare.get_region(hit).get_data(), "Album entry is actually visible")
		bare.blit_rect(painted, hit, hit.position)
		check(painted.get_data() == bare.get_data(), "All painted entry pixels stay within its fixed hit area")
		entry.show()
	route._scroll_to(previous)


func exercise() -> void:
	var folder := "/tmp/chart-album-route-%d-%d" % [OS.get_process_id(), dimensions.x]
	var boot := await open_boot(folder, host)
	_capture_boot = boot
	if boot == null:
		return
	for station in ["signal", "bridge", "convoy", "packing"]:
		var other := await enter_station(boot, station)
		check(not other.has_node("ChartAlbumEntry"), station + " keeps its original navigation")
		await shot("map-" + station)
		boot._leave_active_route()
	var route := await enter_station(boot, "chart")
	var entry := route.get_node("ChartAlbumEntry") as Button
	var capsule := Rect2(boot.size.x - 90, 16, 78, 32)
	boot.set_native_capsule(capsule)
	check(not entry.get_rect().intersects(capsule), "Album entry clears the host capsule")
	for target in [route._back, route._menu]:
		check(not entry.get_rect().intersects(target.get_rect()), "Album entry clears top navigation")
	for i in range(1, 31):
		var badge := Rect2(route.level_center(i) - Vector2.ONE * 26 * route._unit, Vector2.ONE * 52 * route._unit)
		check(not entry.get_rect().intersects(badge), "Album entry clears badge " + str(i))
	boot.set_native_capsule(Rect2())
	await check_map_cover(route, 0, 1)
	route._scroll_to(route._offset - route._pitch)
	var previous_offset: float = route._offset
	await shot("map-chart")
	click(entry)
	var album: Control = boot._chart_album
	check(album != null and album.visible and not route.visible, "Map opens album from its real button")
	check(album._textures.is_empty(), "Album presents its card framework before decoding the first visible painting")
	if album == null:
		return
	check(album.collection_sections().completed.is_empty() and album.collection_sections().next == 1, "Empty album only offers J01")
	check_successor(album, 1)
	if dimensions.x == 320:
		# Even the first free postcard animates only on first opening.
		check(album._gallery_intro_ids.has(1), "First opening selects only visible cards for their arrival")
		album.set_reduced_motion(false)
		album._gallery_press(1, true)
		album._gallery_tick(.08, false)
		check(is_equal_approx(album._gallery_press_mix, 1.0), "Held photograph straightens in 80 ms")
		album._gallery_press(1, false)
		album._gallery_tick(.09, false)
		check(is_zero_approx(album._gallery_press_mix), "Released photograph settles in 90 ms")
		album.set_reduced_motion(true)
	await shot("album-empty")
	click(album.target("Back"))
	check(route.visible and is_equal_approx(previous_offset, route._offset), "Closing album preserves exact route scroll")
	route.level_requested.emit(1)
	var board: Control = boot._chart_board
	for number in range(1, 8):
		finish(board, "chart", number)
		if number < 7:
			click(board.target("Return"))
	check(board.next_picture().id == "J08", "Settled J07 previews the real J08")
	await shot("result-j07")
	click(board.target("Postcard"))
	check(album.page == &"result_share" and album.visible and not board._active and not board.visible,
		"Postcard covers and hides the original result")
	check(album._desk.is_visible_in_tree() and album._desk.texture != null and not album._lamp_player.is_playing(),
		"Direct sharing keeps a quiet desk behind the modal while the result is released")
	var close: Rect2 = album.target("CancelShare").get_rect()
	var sheet: Rect2 = album._sheet
	var close_screen: Rect2 = host.get_stretch_transform() * album.target("CancelShare").get_global_rect()
	check(sheet.encloses(close) and close_screen.size.x >= 43.99 and close_screen.size.y >= 43.99
			and close.end.x >= sheet.end.x - 5 and close.end.y <= sheet.position.y + album._postcard_header,
		"Postcard close occupies the upper right header without overlapping the picture")
	check(album.target("CancelShare").accessibility_name == "取消分享"
			and album.target("ConfirmShare").accessibility_name == "分享明信片"
			and album.target("ConfirmShare").get_rect().position.y > close.end.y,
		"The header cross has a spoken label and leaves a single share action below")
	check(album._selected_picture.resource_path.ends_with("/chart-play/j07.png"),
		"The result postcard uses the full square J07 painting")
	await shot("postcard-result")
	var edge: Vector2 = album.target("CancelShare").get_global_rect().position + Vector2.ONE * 2
	InputFixture.mouse(host, edge, true)
	InputFixture.mouse(host, edge, false)
	check(board.visible and board._active and not album.visible, "Cancel sharing returns to the same result")
	click(board.target("Postcard"))
	click(album.target("ConfirmShare"))
	check(album._modal == &"receipt" and album._receipt_title == "明信片已备好", "Native sharing acknowledges presentation without claiming delivery")
	click(album.target("DismissReceipt"))
	click(board.target("Wallpaper"))
	check(album.visible and album.selected_id == 7 and not board._active, "Confirmed result opens its own wallpaper")
	await shot("preview-clock")
	click(album.target("ToggleClock"))
	click(album.target("ToggleCaption"))
	check(not album.clock_visible and not album.caption_visible, "Time and caption can both be hidden")
	check(album._clock_timer.is_stopped() and album.target("ToggleClock").accessibility_name.begins_with("显示"),
		"Hiding the clock stops sampling and offers the correct next action")
	await shot("preview-clean")
	click(album.target("ToggleCaption"))
	if ProjectSettings.get_setting("application/config/name") == "ChartAlbumSlice2QA":
		click(album.target("SaveWallpaper"))
		check(await until(func(): return not album._saving and album._modal == &"receipt"), "Native save returns to receipt")
		check(album.last_save_result.status == "saved", "Native album button actually persists the JPG")
		await shot("saved")
		if not capture_dir.is_empty() and album.last_save_result.ok:
			var exported := capture_dir.path_join(str(dimensions.x)).path_join("j07.jpg")
			check(DirAccess.copy_absolute(album.last_save_result.path, exported) == OK, "Copied exact exported JPEG to captures")
		click(album.target("DismissReceipt"))
	for status in ["denied", "cancelled", "failed"]:
		album.show_save_receipt({"ok": false, "status": status, "error": "测试写入失败"})
		if status == "failed" and ProjectSettings.get_setting("application/config/name") == "ChartAlbumSlice2QA":
			click(album.target("RetrySave"))
			check(await until(func(): return not album._saving and album.last_save_result.get("status") == "saved"), "Failure receipt offers working retry")
		boot._back_from_route()
		check(album.visible and album._modal == &"" and not album.clock_visible, "Recover preview after " + status)
	check(album.target("Back").accessibility_name == "返回成果", "Result preview names its actual origin")
	click(album.target("Back"))
	check(board._active and board.attempt.persisted_clear and not board.attempt.receipt_consumed, "Viewing wallpaper leaves the original durable receipt unconsumed")
	click(board.target("Back"))
	await shot("route")
	click(entry)
	check(album.collection_sections().completed.size() == 7 and album.collection_sections().next == 8, "Seven real completions plus one free successor")
	check(not album._content.has_node("ArtworkJ09") and album.collection_sections().extras.is_empty(), "Future paintings and unshipped extras stay hidden")
	await process_frame
	await shot("album-top")
	check_successor(album, 8)
	check(album._gallery_intro_ids.is_empty(), "Returning and scrolling do not replay the initial card cascade")
	measure_gallery(album)
	click(card(album, 1))
	check(album.page == &"preview" and album.selected_id == 1, "Collected J01 opens the signed clock preview")
	measure_preview(album)
	if dimensions.x in [320, 390]:
		var full: Rect2 = album._safe
		var pixels: float = dimensions.y / album.size.y
		album.fit(full.grow_individual(0, -20 / pixels, 0, -14 / pixels))
		var previous := Rect2()
		for key in ["ToggleClock", "SaveWallpaper"]:
			var hit := album.target(key).get_global_rect() as Rect2
			check(hit.size.y * pixels >= 43.999 and album._safe.encloses(hit)
					and (hit.position.y - previous.end.y) * pixels >= 7.999,
				"System insets preserve full touch height and separate rows: " + key)
			previous = hit
		check(album._wall.end.y < album.target("ToggleClock").position.y, "Inset screen still clears the print")
		album.fit(full)
	await shot("wallpaper-j01")
	click(album.target("Back"))
	await process_frame
	check(album.page == &"album" and not album._keys_art.visible, "Preview actions disappear when returning to the album")
	var first := card(album, 1).get_rect()
	var second := card(album, 2).get_rect()
	check(is_equal_approx(first.position.y, second.position.y) and second.position.x >= first.end.x,
		"Completed works occupy two separate columns")
	var scroller: ScrollContainer = album._scroll
	# Drag starting on a painting must scroll, without opening it on release.
	var from: Vector2 = card(album, 1).get_global_rect().get_center()
	var to := from - Vector2(0, scroller.get_global_rect().size.y * 0.25)
	# Touchscreen hosts send emulated left-button events to native GUI controls.
	# A SubViewport fed via push_input bypasses the OS input emulation stage.
	var old_emulation := Input.emulate_touch_from_mouse
	Input.emulate_touch_from_mouse = true
	InputFixture.mouse(host, from, true)
	for step in range(1, 5):
		var motion := InputEventMouseMotion.new()
		motion.position = from.lerp(to, step / 4.0)
		motion.relative = (to - from) / 4
		motion.button_mask = MOUSE_BUTTON_MASK_LEFT
		host.push_input(motion, true)
	InputFixture.mouse(host, to, false)
	Input.emulate_touch_from_mouse = old_emulation
	await process_frame
	check(album.page == &"album" and scroller.scroll_vertical > 0, "Touch drag over a painting scrolls without opening the card")
	scroller.scroll_vertical = 0
	await process_frame
	var wheel := InputEventMouseButton.new()
	wheel.button_index = MOUSE_BUTTON_WHEEL_DOWN
	wheel.pressed = true
	wheel.factor = 1.0
	wheel.position = card(album, 1).get_global_rect().get_center()
	host.push_input(wheel, true)
	wheel.pressed = false
	host.push_input(wheel, true)
	await process_frame
	check(scroller.scroll_vertical > 0, "Wheel over a painting scrolls the hidden-bar gallery")
	scroller.scroll_vertical = int(scroller.get_v_scroll_bar().max_value)
	await process_frame
	await shot("album")
	var gallery_offset := scroller.scroll_vertical
	check(gallery_offset > 0 and album._textures.size() < 8, "A long gallery scrolls and releases offscreen art")
	click(card(album, 7))
	check(album.page == &"preview" and album.selected_id == 7, "Collected card reopens its wallpaper")
	boot._back_from_route()
	check(album.page == &"album" and scroller.scroll_vertical == gallery_offset, "Preview returns to gallery position")
	# A slightly scrolled postcard must restore that exact offset on return.
	scroller.scroll_vertical = 10
	await process_frame
	gallery_offset = scroller.scroll_vertical
	check(gallery_offset == 10, "The next-level card is still usable after a short scroll")
	click(card(album, 8))
	check(not album.visible and board._active and board.attempt.puzzle.id == "J08", "Current gallery card starts the correct free puzzle")
	click(board.target("Back"))
	check(album.visible and album.page == &"album" and scroller.scroll_vertical == gallery_offset, "Backing out of editing restores gallery context")
	click(card(album, 8))
	finish(board, "chart", 8)
	click(board.target("Back"))
	check(album.visible and album.collection_sections().next == 9 and 8 in album.collection_sections().completed, "Finishing from album updates collection before returning")
	click(album.target("Back"))
	boot.queue_free()
	await process_frame
	boot = await open_boot(folder, host)
	_capture_boot = boot
	await enter_station(boot, "chart")
	click(boot._station_route.get_node("ChartAlbumEntry"))
	album = boot._chart_album
	check(album.collection_sections().completed.size() == 8 and album.collection_sections().next == 9, "Cold start reads original attempt files")
	await process_frame
	check_successor(album, 9)
	click(card(album, 9))
	board = boot._chart_board
	for number in range(9, 31):
		finish(board, "chart", number)
		if number == 12:
			await shot("j12-result-from-album")
			click(board.target("Wallpaper"))
			await shot("j12-lockscreen")
			if dimensions.x in [320,390]:
				await verify_desk_motion(album)
			if ProjectSettings.get_setting("application/config/name") == "ChartAlbumSlice2QA":
				click(album.target("SaveWallpaper"))
				check(await until(func(): return not album._saving and album._modal == &"receipt"), "J12 save finishes from its live button")
				check(album.last_save_result.status == "saved", "J12 write confirmed before receipt")
				await shot("j12-receipt")
				if not capture_dir.is_empty() and album.last_save_result.ok:
					var file := capture_dir.path_join(str(dimensions.x)).path_join("j12.jpg")
					check(DirAccess.copy_absolute(album.last_save_result.path, file) == OK, "Copied J12 actual native export")
				click(album.target("DismissReceipt"))
			click(album.target("SharePostcard"))
			check(album._selected_picture.resource_path.ends_with("/chart-play/j12.png"),
				"The wallpaper postcard uses the full portrait J12 painting")
			await shot("j12-postcard")
			click(album.target("CancelShare"))
			check(album._clock_time == Time.get_time_string_from_system().left(5),
				"Preview initially matches the local system minute")
			if dimensions.x == 390:
				if observe_minute:
					var before: String = album._clock_time
					check(await until(func(): return album._clock_time != before, 62000), "Real local minute advances without input")
					await shot("j12-next-minute")
					print("CLOCK ", before, " -> ", album._clock_time, " local system=", Time.get_time_string_from_system())
				await verify_running_clock(album)
			click(album.target("ToggleClock"))
			await shot("j12-no-clock")
			click(album.target("ToggleCaption"))
			await shot("j12-clean")
			click(album.target("Back"))
			check(board.visible and board.attempt.puzzle.id == "J12" and album._clock_timer.is_stopped(),
				"Return restores the completed painting and releases the clock")
			click(board.target("Back"))
			check(album.visible and album.collection_sections().completed.size() == 12 and album.collection_sections().next == 13,
				"J12 album lists twelve real clears and its free successor")
			click(album.target("Back"))
			route = boot._station_route
			await check_map_cover(route, 12, 11)
			click(route.get_node("ChartAlbumEntry"))
			await process_frame
			await process_frame
			album._scroll.scroll_vertical = 0
			await process_frame
			check_successor(album, 13)
			await shot("j12-album-top")
			album._scroll.scroll_vertical = int(album._scroll.get_v_scroll_bar().max_value)
			await process_frame
			await shot("j12-album-end")
			album._scroll.scroll_vertical = 0
			await process_frame
			click(card(album, 13))
			continue
		click(board.target("Return"))
	check(boot._station_route.visible and not album.visible and not board.visible, "J30 primary returns to the route after an album-origin run")
	click(boot._station_route.get_node("ChartAlbumEntry"))
	check(album.collection_sections().completed.size() == 30 and album.collection_sections().next == 0, "Full collection has no invented successor")
	check(album._sections[0].title == "已点亮" and album._sections[1].title == "航线已全部点亮"
			and album._cards.size() == 30 and album._cards.all(func(item): return item.completed),
		"All thirty clears leave only the collected photos and the finish marker")
	await shot("album-full")
	check(album._textures.size() < 15, "Thirty cleared paintings are never all decoded into the gallery cache")
	# Replay J12 from the route as well. The top-left button returns to the actual source.
	click(album.target("Back"))
	if dimensions.x == 320:
		# FileAccess exposes whole seconds when restoring legacy completion files.
		await create_timer(1.05).timeout
	boot._station_route.level_requested.emit(12)
	finish(board, "chart", 12)
	check(board.exit_label() == "返回航线", "J12 route replay names the route exit")
	await shot("j12-result")
	click(board.target("Back"))
	check(boot._station_route.album_entry_label() == "画册 30/30"
		and boot._station_route._album_picture.resource_path == "res://assets/chart-play/j12.png",
		"Replaying J12 replaces the cover without adding a thirty-first painting")
	click(boot._station_route.get_node("ChartAlbumEntry"))
	if dimensions.x == 390:
		await check_pixel_density(album)
	boot.queue_free()
	await process_frame
	if dimensions.x == 320:
		boot = await open_boot(folder, host)
		_capture_boot = boot
		route = await enter_station(boot, "chart")
		check(route._album_picture.resource_path == "res://assets/chart-play/j12.png"
			and route.confirmed_chart_levels().size() == 30, "Cold start restores the last confirmed replay cover")
		boot.queue_free()
		await process_frame


# Sample the same native controls and clipping boundaries that produced the PNG.
func measure_gallery(album: Control) -> void:
	var paper: Rect2 = album._layer.get_global_transform() * album._paper
	var fraction: float = paper.size.x / album._safe.size.x
	check(fraction >= 0.86 and fraction <= 0.92 and absf(paper.get_center().x - album._safe.get_center().x) < 1.0,
		"Gallery sheet fills 86–92% of safe width, centered")
	var scroll: ScrollContainer = album._scroll
	check(not scroll.get_v_scroll_bar().is_visible_in_tree(), "System scrollbar is hidden")
	var clip := scroll.get_global_rect()
	var full := 0
	var partial := 0.0
	for id in [1, 3, 5, 7]:
		var rect := card(album, id).get_global_rect()
		var signed_width := 115.0 if album._compact else 139.0
		check(absf(rect.size.x / album._layer.scale.x - signed_width) <= 1.0, "Mounted card matches the signed column width")
		var visible_height := clip.intersection(rect).size.y
		if visible_height > rect.size.y - 0.01:
			full += 1
		elif visible_height > 0.01:
			partial += visible_height / rect.size.y
	check(full == 2 and full + partial < 2.6,
		"The reclaimed footer fits two full rows below the main postcard at both sizes")
	print("GALLERY ", dimensions, " paper_pct=%.2f full_rows=%d partial_row=%.3f" % [100 * fraction, full, partial])


func measure_preview(album: Control) -> void:
	check(album.target("PreviewReturn") == null and album.target("Back").accessibility_name == "返回画册",
		"The preview has one return to the album")
	check(album._preview == album._selected_picture, "Preview draws the original texture without a full-size CPU composition")
	var wall: Rect2 = album._wall
	var bay: Rect2 = album._preview_bay
	var factor: float = dimensions.y * album._layer.scale.y / album.size.y
	var top := wall.position.y - bay.position.y
	var bottom := bay.end.y - wall.end.y
	check(is_equal_approx(wall.size.x / wall.size.y, 1080.0 / 2340.0), "Preview keeps exact JPG aspect")
	check(is_equal_approx(bay.end.y, album.target("ToggleClock").position.y), "Bay ends at first action row")
	var height := 371.0 if album._compact else 576.0
	check(absf(wall.size.y - height) < 2 and top == 0 and bottom > 0, "Loose print uses the freed height and clears first paper tag")
	check(album._title_box.end.y < wall.position.y, "The title and print have independent space")
	check(is_equal_approx(wall.get_center().x, album._view.x * .5), "Loose print is centered on the desk")
	var targets := ["ToggleClock", "ToggleCaption", "SaveWallpaper", "SharePostcard", "Back"]
	var gap: float = album.target("SaveWallpaper").position.y - album.target("ToggleClock").get_rect().end.y
	check(gap * factor >= 7.999, "The two preview action rows keep an eight-pixel gap")
	for i in targets.size():
		var button := album.target(targets[i]) as Button
		var rect := button.get_global_rect()
		check(album._safe.encloses(rect) and rect.size.y * dimensions.y / album.size.y >= 43.9999, "Safe, 44-pixel touch area for " + targets[i])
		for j in range(i):
			check(not rect.intersects(album.target(targets[j]).get_global_rect()), "Wallpaper actions never overlap")
	print("WALL ", dimensions, " preview_px=%.1fx%.1f bay_px=%.1f height_pct=%.2f top_px=%.2f bottom_px=%.2f" % [
		wall.size.x * factor, wall.size.y * factor, bay.size.y * factor, 100 * wall.size.y / bay.size.y, top * factor, bottom * factor])


func verify_desk_motion(album: Control) -> void:
	check(album.reduced_motion, "Reduced-motion preference reaches the keepsake overlay")
	album._begin_page()
	check(album._page_art.position == Vector2.ZERO and album._page_art.modulate.a == 0, "Reduced paper enters in place")
	await create_timer(.10).timeout
	check(album._page_art.position == Vector2.ZERO and is_equal_approx(album._page_art.modulate.a, 1.0), "Reduced paper is fully visible after 80 ms")
	album.set_reduced_motion(false)
	album._begin_page()
	check(is_equal_approx(album._page_art.position.y, 18) and not album.target("ToggleClock").disabled, "Moving print starts 18px below while input stays live")
	click(album.target("ToggleClock"))
	check(not album.clock_visible, "Clock accepts taps during the entrance")
	click(album.target("ToggleClock"))
	await create_timer(.29).timeout
	check(is_equal_approx(album._ink_clock, 1.0) and album._page_art.position == Vector2.ZERO, "Interrupted toggle returns to its selected state")
	album.set_reduced_motion(true)
	check(not album.is_processing() and not album._lamp_player.is_playing(), "A settled reduced-motion keepsake stops its process and lamp")


func verify_running_clock(album: Control) -> void:
	# Use two known calendar samples to test formatting without setting the OS clock.
	album._update_clock({"month": 12, "day": 31, "weekday": 4, "hour": 23, "minute": 59})
	check(album._clock_date == "12月31日 周四" and album._clock_time == "23:59", "Late evening on the previous date")
	album._update_clock({"month": 1, "day": 1, "weekday": 5, "hour": 0, "minute": 0})
	check(album._clock_date == "1月1日 周五" and album._clock_time == "00:00", "Clock and weekday roll over at midnight")
	album._clock_time = ""
	check(await until(func(): return album._clock_time == Time.get_time_string_from_system().left(5), 2300),
		"Native timer refreshes from wall time without input")
	click(album.target("ToggleClock"))
	check(album._clock_timer.is_stopped(), "Clock is idle when hidden")
	click(album.target("ToggleClock"))
	check(not album._clock_timer.is_stopped() and album._clock_time == Time.get_time_string_from_system().left(5),
		"Showing the clock immediately resamples the host")
	album.process_mode = Node.PROCESS_MODE_DISABLED
	album._clock_time = ""
	album.process_mode = Node.PROCESS_MODE_INHERIT
	check(album._clock_time == Time.get_time_string_from_system().left(5), "Resuming refreshes stale clock immediately")


func check_pixel_density(album: Control) -> void:
	# Identical logical safe area, twice as many framebuffer pixels.
	view.size_2d_override = dimensions
	view.size_2d_override_stretch = true
	await process_frame
	album.fit(Rect2(Vector2.ZERO, Vector2(dimensions)))
	var paper_at_1x: Rect2 = album._layer.get_global_transform() * album._paper
	var card_at_1x := card(album, 1).get_global_rect().size
	album.show_preview(1)
	var preview_at_1x: Rect2 = album._layer.get_global_transform() * album._wall
	view.size = dimensions * 2
	await process_frame
	check(is_equal_approx(album.get_viewport_transform().get_scale().x, 2.0), "Exercise a real 2x viewport transform")
	album.fit(Rect2(Vector2.ZERO, Vector2(dimensions)))
	var preview_at_2x: Rect2 = album._layer.get_global_transform() * album._wall
	check(preview_at_2x.is_equal_approx(preview_at_1x), "2x framebuffer preserves logical wallpaper placement and size")
	album.show_album()
	var paper_at_2x: Rect2 = album._layer.get_global_transform() * album._paper
	check(paper_at_2x.is_equal_approx(paper_at_1x) and card(album, 1).get_global_rect().size.is_equal_approx(card_at_1x),
		"2x framebuffer preserves logical sheet width and card size")
