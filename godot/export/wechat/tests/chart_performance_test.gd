extends SceneTree
## Focused native/WeChat regression for chart rendering caches and resource ownership.

const Board := preload("res://scenes/star-chart-puzzle/chart_board.tscn")
const Attempt := preload("res://scenes/star-chart-puzzle/chart_attempt.gd")
const Catalog := preload("res://assets/chart-play/catalog.tres")
const Album := preload("res://scenes/star-chart-puzzle/chart_album.gd")
const Art := preload("res://scenes/star-chart-puzzle/chart_art.gd")
const Mount := preload("res://scenes/star-chart-puzzle/chart_wallpaper_mount.gd")
const Paper := preload("res://shared/paper_dialog.gd")
const NavKeys := preload("res://shared/route_nav_keys.gd")
const StationRoute := preload("res://scenes/route/station_route.tscn")

var failures: Array[String] = []


func _initialize() -> void:
	_run.call_deferred()


func check(condition: bool, message: String) -> void:
	if not condition:
		failures.append(message)
		printerr("FAIL: ", message)


func _run() -> void:
	var args := OS.get_cmdline_user_args()
	if args.is_empty() or "--lifecycle-only" in args:
		await _verify_lift_session()
		await _verify_lifecycle()
		await _verify_idle_preview()
	if args.is_empty() or "--cache-only" in args:
		await _verify_caches()
	if args.is_empty() or "--batch-only" in args:
		await _verify_batching()
	if args.is_empty() or "--prewarm-only" in args or "--render-only" in args:
		await _verify_prewarm()
	if args.is_empty() or "--wechat-only" in args or "--render-only" in args:
		await _verify_wechat_scaled_assets()
	if "--render-only" in args:
		await _verify_rendered_cache_pixels()
	if not args.is_empty() and not ("--lifecycle-only" in args or "--cache-only" in args or "--batch-only" in args \
			or "--prewarm-only" in args or "--wechat-only" in args or "--render-only" in args):
		check(false, "chart_performance_test supports lifecycle, cache, batch, prewarm, WeChat or render probes")
	for failure in failures:
		print("FAIL: ", failure)
	if failures.is_empty():
		print("PASS: Chart resource lifecycle and fixed rendering caches")
	quit(int(not failures.is_empty()))


func _new_board(puzzle: Dictionary, parent: Node = null, save_path := ""):
	var board = Board.instantiate()
	(root if parent == null else parent).add_child(board)
	board.set_anchors_preset(Control.PRESET_TOP_LEFT)
	board.size = Vector2(390, 844)
	board.set_sound_enabled(false)
	board.set_reduced_motion(true)
	board.begin(Attempt.new(save_path, puzzle, puzzle.key))
	board.fit(Rect2(0, 0, 390, 844))
	board.set_active(true)
	return board


func _verify_lift_session() -> void:
	var path := OS.get_temp_dir().path_join("chart-lift-%d-%d.cfg" % [OS.get_process_id(), Time.get_ticks_usec()])
	var puzzle: Dictionary = Catalog.data.puzzles.J10
	var board = _new_board(puzzle, null, path)
	var a = board.attempt
	var ids: Array = a.page_pieces().duplicate()
	var events := {"progress": 0, "play": 0}
	board.progress_changed.connect(func(): events.progress += 1)
	a.verified_play_saved.connect(func(): events.play += 1)
	board._select(ids[0])
	check(a.selected == ids[0] and not FileAccess.file_exists(path), "A tap selects only in the live session")
	for action in ["same", "cancel", "outside", "place"]:
		var id: String = ids[1] if action in ["cancel", "place"] else ids[0]
		if action == "place":
			# Rotate before selecting the other piece so the final drag really switches.
			board._select(id)
			for turn in posmod(-int(a.turns[id]), 4):
				board._rotate()
			board._select(ids[0])
		var before: int = a._revision
		events.progress = 0
		events.play = 0
		var start: Vector2 = board.slot_point(id)
		board._pointer_down(start, 0)
		board._pointer_move(start - Vector2(0, 18))
		check(board.drag_id == id and a.drag_active and a.selected == id, action + ": the lifted piece is immediately active")
		check(a._revision == before and not FileAccess.file_exists(path) and events.progress == 0,
			action + ": lifting never writes a save or refreshes the hidden route")
		if action == "place":
			board._pointer_up(board.cell_center(board.piece_cell(id)) + Vector2(0, board.drag_lift()), 0)
		elif action == "outside":
			board._pointer_up(start, 0)
		else:
			board._cancel_gesture()
		var cold = Attempt.new(path, puzzle, puzzle.key)
		check(not a.drag_active and a.save_ok and cold._board() == a._initial_board() and cold.history.is_empty(),
			action + ": a new session opens with no selection, placement or undo")
		check(a._revision == before and not FileAccess.file_exists(path), action + ": zero saves for the entire drag")
		check(events.play == 0 and events.progress == 0, action + ": ordinary edits do not refresh Home or the hidden route")
		if action == "place":
			check(id in a.placed and a.undo() and a.selected == id and not FileAccess.file_exists(path),
				"The live session can undo to the selection without saving")
			check(cold.request_gesture().state == "authorized", "A different owner saves a new entitlement")
			var newer := FileAccess.get_file_as_bytes(path)
			var point: Vector2 = board.slot_point(ids[0])
			board._pointer_down(point, 0)
			board._pointer_move(point - Vector2(0, 18))
			check(a.drag_active and a.save_ok, "A lift does not probe or write the stale file")
			board.set_active(false)
			check(not a.drag_active and a.save_ok and a.selected == ids[0] and FileAccess.get_file_as_bytes(path) == newer,
				"Suspending during a lift keeps selection without a storage operation")
			board.set_active(true)
			check(a.selected == ids[0] and a.request_gesture().get("reason") == "ownership"
				and FileAccess.get_file_as_bytes(path) == newer, "Only a new hint probes ownership and rejects the stale session")
	board.queue_free()
	await process_frame
	DirAccess.remove_absolute(path)


func _verify_lifecycle() -> void:
	var album_source := FileAccess.get_file_as_string("res://scenes/star-chart-puzzle/chart_album.gd")
	var save_body := _between(album_source, "func save_wallpaper()", "func _retry_wallpaper()")
	var capability_at := save_body.find("if not WechatPlatform.can_save_wallpaper()")
	var compose_at := save_body.find("Wallpaper.compose(")
	var exit_at := save_body.find("return", capability_at)
	check(capability_at >= 0 and exit_at > capability_at and exit_at < compose_at,
		"Unsupported wallpaper hosts exit before composing a wallpaper")
	var boot_source := FileAccess.get_file_as_string("res://app/boot.gd")
	var close_album := _between(boot_source, "func _close_chart_album(", "func _open_chart_board(")
	var show_at := close_album.find("_chart_board.show()")
	var restore_at := close_album.find("_chart_board.restore_picture()")
	check(show_at >= 0 and restore_at > show_at,
		"Closing a keepsake shows the chart board before restoring its picture")
	var orphans := Performance.get_monitor(Performance.OBJECT_ORPHAN_NODE_COUNT)
	var detached := Board.instantiate()
	detached.free()
	check(Performance.get_monitor(Performance.OBJECT_ORPHAN_NODE_COUNT) == orphans,
		"Discarding a chart board before tree entry leaves no gesture nodes")
	var first: Dictionary = Catalog.data.puzzles.J01
	var board = _new_board(first)
	while not board.attempt.completed:
		var id: String = board.attempt.page_pieces()[0]
		board.attempt.select(id)
		while board.attempt.turns[id] != 0:
			board.attempt.rotate()
		var piece: Dictionary = board.attempt.piece(id)
		board.attempt.release_piece(id, piece.row, piece.col)
	board.motion.settle()
	check(board._next_picture == null and board._next_picture_id.is_empty(),
		"Settled J01 does not synchronously decode J02 during result entry")
	check(board._next_prewarm_pending and board.wechat_has_motion(), "Pending preview keeps the WeChat frame gate open")
	board.result_elapsed = 0.08
	check(board.result_reveal(true) == 0.0, "Reduced motion never shows an empty preview badge")
	board.hide()
	board.release_picture_references()
	await _settle_frames()
	check(not board._next_prewarm_pending and board._next_picture == null and board.art.picture == null,
		"Covering the result cancels pending work without reviving either picture")
	board.show()
	board.restore_picture()
	await _settle_frames()
	check(board._next_picture != null and board._next_picture_id == "J02",
		"Restoring a covered result prepares the real J02 preview after its first paint")
	check(not board.get("_next_prewarm_pending"), "Next-picture prewarm releases its frame-gate activity")
	var expected: Texture2D = board._next_picture
	var next: Dictionary = Catalog.data.puzzles.J02
	board.begin(Attempt.new("", next, next.key))
	if WechatPlatform.is_wechat():
		check(expected.resource_path == Art.PLAY + "previews/j02.png"
			and maxi(expected.get_width(), expected.get_height()) <= 192, "Continue badge uses a small, real J02")
		check(board.art.picture.resource_path == Art.PLAY + "j02.png" and board.art.picture.get_width() > expected.get_width(),
			"Continue opens the full painting, never the badge")
	else:
		check(board.art.picture == expected, "Continue transfers the already loaded next painting")
	check(board._next_picture == null and board._next_picture_id.is_empty(),
		"Next-picture handoff clears preview ownership")

	var serial = board.get("_fit_serial")
	check(serial is int, "Board exposes an actual-layout fit serial")
	if serial is int:
		board.fit(Rect2(0, 0, 390, 844))
		board.fit(Rect2(0, 0, 390, 844))
		check(board.get("_fit_serial") == serial, "Identical fit inputs never rebuild layout")
		board.set_native_capsule(Rect2())
		check(board.get("_fit_serial") == serial, "Identical native capsule never rebuilds layout")

	check(board.has_method("release_picture_references") and board.has_method("restore_picture"),
		"Board exposes explicit picture release and restore")
	if board.has_method("release_picture_references") and board.has_method("restore_picture"):
		var cache_regions := ["board_static", "goal", "tools", "nav", "tray", "tray_chrome", "lamp"]
		var release_serials: Dictionary = board._cache_serials.duplicate()
		board.hide()
		board.release_picture_references()
		check(board._next_picture == null and board._next_picture_id.is_empty() and board.art.picture == null,
			"Leaving a result releases both current and preview strong references")
		for region: String in cache_regions:
			var viewport := board.get("_" + region + "_vp") as SubViewport
			check(viewport.size.x <= 2 and viewport.size.y <= 2
				and viewport.render_target_update_mode == SubViewport.UPDATE_DISABLED,
				region + " shrinks its physical cache while covered")
			check(int(board._cache_serials.get(region, 0)) > int(release_serials.get(region, 0)),
				region + " release invalidates every pending visibility waiter")
		board.show()
		board.restore_picture()
		await _settle_frames()
		check(board.art.picture != null and board.art.picture.resource_path.ends_with("j02.png"),
			"Hide/release/show/restore reloads only the current painting")
		for region: String in cache_regions:
			var viewport := board.get("_" + region + "_vp") as SubViewport
			check(viewport.size.x > 1 and viewport.size.y > 1,
				region + " restores its physical cache after the covered board returns")
			check(viewport.render_target_update_mode == SubViewport.UPDATE_DISABLED,
				region + " returns to UPDATE_DISABLED after the restored visible bake")

	var configure_args := -1
	for method: Dictionary in board.art.get_method_list():
		if method.name == &"configure":
			configure_args = method.args.size()
	check(configure_args == 2, "Art.configure accepts an optional prepared painting")
	if configure_args == 2:
		var image := Image.create(2, 2, false, Image.FORMAT_RGBA8)
		image.fill(Color.WHITE)
		var prepared := ImageTexture.create_from_image(image)
		board.art.configure(next, prepared)
		check(board.art.picture == prepared, "Art uses the supplied texture instead of another synchronous load")

	board.queue_free()
	await process_frame


func _verify_idle_preview() -> void:
	var board = _new_board(Catalog.data.puzzles.J06)
	await _settle_board_prewarm(board)
	var a = board.attempt
	while a.candidates().size() > 1:
		var id: String = a.page_pieces()[0]
		a.select(id)
		while a.turns[id] != 0:
			a.rotate()
		var cell: Vector2i = board.piece_cell(id)
		if not a.release_piece(id, cell.y, cell.x).ok:
			check(false, "Fixture reaches the final piece through valid placements")
			board.queue_free()
			return
	board._refresh()
	board._warm_last_piece_preview()
	board.set_active(false)
	await _settle_frames()
	check(board._next_picture == null, "Suspended board skips speculative decode")
	board.set_active(true)
	board._warm_last_piece_preview()
	board._pointer_down(board.slot_point(a.page_pieces()[0]), 1)
	await _settle_frames()
	check(board._next_picture == null, "Another touch cancels the idle decode")
	board._cancel_gesture()
	board._warm_last_piece_preview()
	check(board._next_picture == null, "Release callback does not decode the next painting")
	await _settle_frames()
	var preview: Texture2D = board.next_picture_preview()
	check(preview != null and board._next_picture_id == "J07" and not board.wechat_has_motion(),
		"One real preview is ready at rest without extending the frame gate")
	board.restart()
	check(board._next_picture == null and board._next_picture_id.is_empty(), "Restart drops the speculative picture")
	board._warm_last_piece_preview()
	board.begin(Attempt.new("", Catalog.data.puzzles.J07, "jigsaw:07"))
	await _settle_frames()
	check(board._next_picture == null, "A new session cannot acquire retired speculative work")
	board.queue_free()
	await process_frame


func _settle_frames() -> void:
	for frame in 4:
		await process_frame


func _settle_board_prewarm(board: Control) -> void:
	await _settle_frames()
	var deadline := Time.get_ticks_msec() + 10000
	while board._prewarm_pending and Time.get_ticks_msec() < deadline:
		if DisplayServer.get_name() != "headless":
			RenderingServer.force_draw(false)
		await process_frame
	check(not board._prewarm_pending, "Real renderer completes the one-shot board prewarm")
	await _settle_frames()


func _settle_album_caches(album: Control) -> void:
	var deadline := Time.get_ticks_msec() + 10000
	while Time.get_ticks_msec() < deadline:
		var settled := true
		for region: String in album._cache_viewports:
			var view := album._cache_views[region] as Control
			if not view.is_visible_in_tree():
				continue
			var viewport := album._cache_viewports[region] as SubViewport
			settled = settled and viewport.render_target_update_mode == SubViewport.UPDATE_DISABLED
		if settled:
			return
		await process_frame
	check(false, "Real renderer completes all album cache bakes")


func _verify_caches() -> void:
	var host := SubViewport.new()
	host.size = Vector2i(390, 844)
	host.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(host)
	var board = _new_board(Catalog.data.puzzles.J07, host)
	var chrome_dynamic := board.get("_tray_chrome_dynamic") as Control
	check(chrome_dynamic != null and chrome_dynamic.get_index() > (board.get("_tray_chrome_view") as Control).get_index(),
		"Tray chrome text and dots draw above the opaque plaque and frame")
	var triangles = board.art.get("_triangles")
	check(triangles is Dictionary and not triangles.is_empty() and triangles.size() == board.art._outlines.size(),
		"Chart art caches one triangulation index buffer per piece")
	var regions := ["board_static", "goal", "tools", "nav", "tray", "tray_chrome", "lamp"]
	var viewports := {}
	var missing := false
	for region: String in regions:
		var viewport = board.get("_" + region + "_vp")
		var painter = board.get("_" + region + "_layer")
		var view = board.get("_" + region + "_view")
		check(viewport is SubViewport and painter is Control and view is Control,
			"Chart exposes the fixed " + region + " cache, painter and view")
		if viewport is SubViewport:
			viewports[region] = viewport
		else:
			missing = true
	if missing:
		host.queue_free()
		await process_frame
		return
	await _settle_frames()
	for region: String in regions:
		var viewport: SubViewport = viewports[region]
		check(viewport.size.x > 1 and viewport.size.y > 1, region + " allocates its physical cache")
		check(viewport.render_target_update_mode == SubViewport.UPDATE_DISABLED,
			region + " explicitly disables after its visible bake")
	var fixed_sizes := {}
	for region: String in regions:
		fixed_sizes[region] = (viewports[region] as SubViewport).size
	var lamp_serial: int = board._cache_serials.lamp
	var lamp_phase: float = board.motion.lamp_phase
	for frame in 12:
		await process_frame
	check(board._cache_serials.lamp == lamp_serial and board.motion.lamp_phase == lamp_phase,
		"Normal editing neither animates nor rebakes the parked lamp")

	var id: String = board.attempt.page_pieces()[0]
	var start: Vector2 = board.slot_point(id)
	var tray_chrome_before_lift: int = board._cache_serials.tray_chrome
	board._pointer_down(start, 0)
	board._pointer_move(start - Vector2(0, 20))
	board._flush_refresh()
	await _settle_frames()
	check(board.drag_id == id, "The tray-chrome fixture really lifts a candidate")
	check(board._cache_serials.tray_chrome == tray_chrome_before_lift,
		"Lifting a candidate leaves the tray-chrome cache serial unchanged")
	var draws := {}
	for region: String in regions:
		draws[region] = 0
		var painter = board.get("_" + region + "_layer") as Control
		painter.draw.connect(func(): draws[region] += 1)
	draws.dynamic = 0
	draws.drag = 0
	(board.get("_board_dynamic") as Control).draw.connect(func(): draws.dynamic += 1)
	(board.get("_drag_layer") as Control).draw.connect(func(): draws.drag += 1)
	var before := draws.duplicate()
	var own: Vector2i = board.piece_cell(id)
	var other: Vector2i = board.piece_cell(board.attempt.page_pieces()[1])
	for cell: Vector2i in [own, other, own, other]:
		board._pointer_move(board.cell_center(cell) + Vector2(0, board.drag_lift()))
		board._flush_refresh()
		await process_frame
		await process_frame
		for region: String in regions:
			var viewport: SubViewport = viewports[region]
			check(viewport.render_target_update_mode == SubViewport.UPDATE_DISABLED,
				region + " stays disabled while the drag hover moves")
			check(viewport.size == fixed_sizes[region], region + " never resizes while the drag hover moves")
	for region: String in regions:
		check(draws[region] == before[region], region + " painter never rebakes during hover")
	check(draws.dynamic > before.dynamic and draws.drag > before.drag,
		"Board preview and the independent held piece still redraw during hover")
	board._cancel_gesture()
	await _settle_frames()
	check(board.drag_id.is_empty(), "The tray-chrome fixture really cancels the candidate drag")
	check(board._cache_serials.tray_chrome == tray_chrome_before_lift,
		"Cancelling a candidate drag leaves the tray-chrome cache serial unchanged")

	id = board.attempt.page_pieces()[0]
	board._select(id)
	while board.attempt.turns[id] != 0:
		board._rotate()
	await _settle_frames()
	var before_snap := {}
	for region: String in regions:
		before_snap[region] = int(board._cache_serials.get(region, 0))
	_drop(board, id, board.piece_cell(id))
	await _settle_frames()
	check(id in board.attempt.placed, "The cache fixture completes one real successful snap")
	var snapped_regions: Array[String] = []
	for region: String in regions:
		if int(board._cache_serials.get(region, 0)) != int(before_snap[region]):
			snapped_regions.append(region)
	check(snapped_regions == ["tray"], "A normal snap rebakes only the tray FBO, not board, goal or tray chrome: " + str(snapped_regions))
	for region: String in ["board_static", "goal", "tray_chrome"]:
		check(int(board._cache_serials[region]) == int(before_snap[region]),
			"Normal snap leaves " + region + " cache serial unchanged")

	board.restart()
	var restore_serial: int = board._cache_serials.goal
	check(board.replay_restore_visible() and restore_serial > before_snap.goal, "Restart bakes the restore prompt")
	board._refresh()
	check(board._cache_serials.goal == restore_serial, "Unchanged restore text reuses the goal cache")
	# Exercise the placed count independently from the restore button's visibility.
	check(board.attempt.undo(), "Recover the previous placement while the restore prompt is up")
	board._refresh()
	check(board.replay_restore_visible() and board._cache_serials.goal > restore_serial,
		"Changing the progress printed in the restore prompt invalidates the goal")
	board.restart()
	restore_serial = board._cache_serials.goal
	board._cancel_restart()
	check(id in board.attempt.placed and not board.replay_restore_visible() and board._cache_serials.goal > restore_serial,
		"Restoring the placement clears the cached restart prompt")
	var restored_serial: int = board._cache_serials.goal
	board._gesture_feedback("上次指引待领取")
	board._refresh()
	check(board._cache_serials.goal > restored_serial, "Gesture feedback updates the cached goal text")
	board._gesture_feedback("")
	board._refresh()

	while not board.attempt.completed:
		id = board.attempt.page_pieces()[0]
		board._select(id)
		while board.attempt.turns[id] != 0:
			board._rotate()
		if board.attempt.candidates().size() == 1:
			board.set_reduced_motion(false)
		_drop(board, id, board.piece_cell(id))
	check(board.motion.playing, "A real final release starts the completion ceremony")
	var before_clean: int = board._cache_serials.board_static
	for moment in [0.0, 0.22, 0.85, 1.12, 1.27, board.motion.duration]:
		board.motion.sample_finish(moment)
		await _settle_frames()
		if moment == 0.22:
			check(not board._well.visible, "Clean completion hides the live parchment well")
			check(board._cache_serials.board_static == before_clean + 1,
				"Clean completion rebakes exactly once to remove the cached parchment well")
		for region: String in regions:
			check((viewports[region] as SubViewport).size == fixed_sizes[region],
				region + " never resizes during completion scale and settlement")

	var references := {}
	for region: String in regions:
		references[region] = weakref(viewports[region])
	board.release_picture_references()
	check(board._next_picture == null and board.art.picture == null,
		"Result teardown clears both picture references before node destruction")
	board.queue_free()
	await _settle_frames()
	for region: String in regions:
		var reference: WeakRef = references[region]
		check(reference.get_ref() == null, "Board destruction releases " + region + " viewport")
	host.queue_free()
	await process_frame


func _drop(board, id: String, cell: Vector2i) -> void:
	var source: Vector2 = board.slot_point(id)
	var target: Vector2 = board.cell_center(cell) + Vector2(0, board.drag_lift())
	board._pointer_down(source, 0)
	board._pointer_move(source - Vector2(0, 18))
	board._pointer_move(target)
	board._pointer_up(target, 0)


func _between(source: String, start: String, end: String) -> String:
	return source.get_slice(start, 1).get_slice(end, 0) if source.contains(start) else ""


func _verify_batching() -> void:
	var art_source := FileAccess.get_file_as_string("res://scenes/star-chart-puzzle/chart_art.gd")
	var dash := _between(art_source, "static func dash(", "static func _path(")
	check(dash.count("draw_multiline(") == 1 and not "draw_line(" in dash,
		"Art.dash submits all visible segments as one multiline")
	check(dash.count("canvas_item_add_triangle_array(") == 1 and not "draw_circle(" in dash,
		"Art.dash submits accent dots as one triangle array")
	var paint_source := FileAccess.get_file_as_string("res://scenes/star-chart-puzzle/chart_board_paint.gd")
	var placed := _between(paint_source, "func _placed_pieces(", "func _board_frame(")
	check("_a._triangles[id]" in placed and not "Geometry2D.triangulate_polygon(outline)" in placed,
		"Placed-piece rendering reuses cached triangulation indices")
	var entry := _between(paint_source, "func _entry(", "func _entry_reference_cue(")
	check(entry.count("draw_multiline(") == 2 and not "draw_polyline(" in entry,
		"Entry seams use exactly two multiline batches")
	var seams := _between(paint_source, "func _seams(", "func _shared_seam_glow(")
	check("draw_multiline(" in seams and not "draw_polyline(" in seams,
		"Weld seams are grouped by their original color and width")
	var ceremony_source := FileAccess.get_file_as_string("res://scenes/star-chart-puzzle/chart_ceremony.gd")
	var beam := _between(ceremony_source, "func _lighthouse_beam(", "func _wave(")
	check(not "triangulate_polygon(" in beam and "canvas_item_add_triangle_array(" in beam,
		"Lighthouse beams use fixed triangle indices without per-frame triangulation")
	for pair in [["func _paint_dust(", "\nstatic func "], ["func _paint_comet(", "func _paint_comet_ribbon("]]:
		var body := _between(ceremony_source, pair[0], pair[1])
		check(not "draw_circle(" in body and not "draw_colored_polygon(" in body,
			pair[0] + " queues particles instead of issuing per-particle canvas calls")
	var clipped := ceremony_source.get_slice("func _clipped_line(", 1)
	check(not "canvas.draw_line(" in clipped, "Clipped orbit and trail segments join the triangle batch")
	var ribbon := _between(ceremony_source, "func _paint_comet_ribbon(", "func _light_landmarks(")
	check(not "add_surface_from_arrays(" in ribbon and not "PackedVector2Array()" in ribbon,
		"Comet ribbon reuses direct triangle buffers instead of rebuilding an ArrayMesh")
	check(not "RenderingServer.canvas_item_add_triangle_array(" in ribbon,
		"Comet ribbon joins the ordered particle stream instead of submitting early")
	var texture_body := _between(ceremony_source, "func _texture(", "func _queue_particle_line(")
	check("_queue_particle_texture(" in texture_body,
		"Glows and stars join the same ordered triangle stream as particles")

	var host := SubViewport.new()
	host.size = Vector2i(390, 844)
	host.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(host)
	var board = _new_board(Catalog.data.puzzles.J01, host)
	while not board.attempt.completed:
		var id: String = board.attempt.page_pieces()[0]
		board.attempt.select(id)
		while board.attempt.turns[id] != 0:
			board.attempt.rotate()
		var piece: Dictionary = board.attempt.piece(id)
		board.attempt.release_piece(id, piece.row, piece.col)
	board.set_reduced_motion(false)
	board.motion.begin("A")
	board.motion.sample_finish(1.27)
	board._redraw()
	await _settle_frames()
	var vertices = board.motion.get("_particle_vertices")
	var colors = board.motion.get("_particle_colors")
	var indices = board.motion.get("_particle_indices")
	check(vertices is PackedVector2Array and not vertices.is_empty(),
		"Real completion produces a shared particle vertex buffer")
	check(colors is PackedColorArray and colors.size() == vertices.size(),
		"Every batched particle vertex retains its authored color")
	check(indices is PackedInt32Array and not indices.is_empty() and indices.size() % 3 == 0,
		"Particle indices contain complete triangles")
	var uvs = board.motion.get("_particle_uvs")
	check(uvs is PackedVector2Array and uvs.size() == vertices.size(),
		"Ordered textured and untextured triangles share UV coverage")
	check(board.motion.get("_particle_atlas") is ImageTexture and board.motion.get("_particle_regions").size() == 2,
		"Glow and sparkle textures share one per-ceremony atlas")
	board.queue_free()
	host.queue_free()
	await process_frame


func _verify_prewarm() -> void:
	var board = _new_board(Catalog.data.puzzles.J01)
	Mount.release_wechat_cache()
	check(board.has_method("_prewarm_ceremony_resources"), "Board exposes one-shot ceremony GPU prewarm")
	if board.has_method("_prewarm_ceremony_resources"):
		board._prewarm_ceremony_resources()
		await _settle_board_prewarm(board)
	for key in ["plaque", "wood", "envelope-back", "envelope-front", "envelope-flap", "impression", "tag"]:
		check(Mount._materials.has(key), "Board prewarm prepares " + key + " before the first result")
	check(board.get("_prewarm_viewport") == null, "Prewarm leaves no persistent viewport")
	while not board.attempt.completed:
		var id: String = board.attempt.page_pieces()[0]
		board.attempt.select(id)
		while board.attempt.turns[id] != 0:
			board.attempt.rotate()
		var piece: Dictionary = board.attempt.piece(id)
		board.attempt.release_piece(id, piece.row, piece.col)
	board.motion.settle()
	board.result_elapsed = 1.0
	board._sync_process()
	await _settle_frames()
	for layer in ["_curtain", "_burst_light", "_welding", "_instruments", "_dust"]:
		check(not (board.get(layer) as Control).visible, "Settled result hides live effect " + layer)
	check(not board.wechat_has_motion() and not board.return_glint_active(), "Reduced result permits zero-Hz sleep")
	board.set_reduced_motion(false)
	board.result_elapsed = 1.0
	board._refresh()
	await _settle_frames()
	check(board.return_glint_active() and not board.wechat_has_motion(), "Continue rim requires only ambient frames")
	var draws := {"page": 0, "rim": 0}
	board._canvas.draw.connect(func(): draws.page += 1)
	board._return_glint.draw.connect(func(): draws.rim += 1)
	await _settle_frames()
	check(draws.page == 0 and draws.rim > 0, "The moving rim does not redraw the result page")
	board.set_reduced_motion(true)
	var crop = board.get("_desk_crop")
	check(board._desk.material == null and crop is AtlasTexture,
		"Noncompact desk uses a plain UV crop without a custom shader")
	if crop is AtlasTexture and crop.atlas != null:
		check(crop.region.is_equal_approx(_expected_desk_crop(crop.atlas, board.size)),
			"Noncompact UV crop follows the actual atlas dimensions")
	board.size = Vector2(320, 568)
	board.fit(Rect2(0, 0, 320, 534))
	check(board._desk.material != null, "Compact desk retains its authored transition shader")
	board.queue_free()
	await process_frame


func _scaled_desk() -> ImageTexture:
	var image := Image.create_empty(739, 1600, false, Image.FORMAT_RGBA8)
	image.fill(Color("#725037"))
	return ImageTexture.create_from_image(image)


func _expected_desk_crop(atlas: Texture2D, view_size: Vector2) -> Rect2:
	var atlas_size := atlas.get_size()
	var cover := minf(atlas_size.x / view_size.x, atlas_size.y / view_size.y)
	var crop_size := view_size * cover
	return Rect2((atlas_size - crop_size) * 0.5, crop_size)


func _verify_wechat_scaled_assets() -> void:
	var scaled := _scaled_desk()
	var desk_path := Art.PLAY + "observatory_desk_clean.png"
	var safe := Rect2(0, 59, 430, 839)
	var capsule := Rect2(326, 64, 87, 36)
	var board_host := SubViewport.new()
	board_host.size = Vector2i(430, 932)
	board_host.size_2d_override = Vector2i(430, 932)
	board_host.size_2d_override_stretch = true
	board_host.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(board_host)
	var route := StationRoute.instantiate() as Control
	board_host.add_child(route)
	route.set_anchors_preset(Control.PRESET_TOP_LEFT)
	route.size = Vector2(430, 932)
	route.load_station(&"chart", load("res://assets/stations/chart.tres") as JSON)
	route.set_album_capsule(capsule)
	route.fit(safe, safe.size.x / 390.0)
	_check_nav_icon(route._back, route, Vector2(38.0, capsule.get_center().y), "Route Back")
	_check_nav_icon(route._menu, route, Vector2(88.0, capsule.get_center().y), "Route Settings")
	route.queue_free()
	await process_frame
	var board = _new_board(Catalog.data.puzzles.J01, board_host)
	board.art._textures[desk_path] = scaled
	board.size = Vector2(430, 932)
	board.native_capsule = capsule
	board.fit(safe)
	board.set_native_capsule(capsule)
	var crop = board.get("_desk_crop") as AtlasTexture
	check(crop != null and crop.atlas == scaled, "The simulated WeChat board uses its real scaled desk atlas")
	if crop != null and crop.atlas != null:
		var bounds := Rect2(Vector2.ZERO, crop.atlas.get_size())
		check(bounds.encloses(crop.region), "The 739x1600 board desk crop never leaves the actual atlas")
		check(crop.region.is_equal_approx(_expected_desk_crop(crop.atlas, board.size)),
			"The board desk crop uses actual-atlas cover proportions")
	_check_capsule_navigation(board, safe, false)
	while not board.attempt.completed:
		var id: String = board.attempt.page_pieces()[0]
		board.attempt.select(id)
		while board.attempt.turns[id] != 0:
			board.attempt.rotate()
		var piece: Dictionary = board.attempt.piece(id)
		board.attempt.release_piece(id, piece.row, piece.col)
	board.motion.settle()
	board._refresh()
	_check_capsule_navigation(board, safe, true)
	board.queue_free()
	board_host.queue_free()
	await process_frame

	Mount.release_wechat_cache()
	var mount_art := Art.new()
	mount_art._textures[desk_path] = scaled
	var host := SubViewport.new()
	host.size = Vector2i(300, 80)
	host.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(host)
	var canvas := Control.new()
	canvas.size = Vector2(300, 80)
	host.add_child(canvas)
	canvas.draw.connect(func(): Mount.title_plaque(canvas, mount_art, Rect2(10, 10, 280, 48), "第1关 · 星图", 19))
	canvas.queue_redraw()
	await _settle_frames()
	check(Mount._materials.has("wood"), "Title plaque builds wood from the simulated WeChat desk")
	if Mount._materials.has("wood"):
		var wood := (Mount._materials.wood as Texture2D).get_image()
		check(wood != null and not wood.is_empty() and maxi(wood.get_width(), wood.get_height()) <= 128,
			"Title-plaque wood is cropped before recolouring and bounded to 128px")
		var opaque := wood != null and not wood.is_empty()
		if opaque:
			for y in wood.get_height():
				for x in wood.get_width():
					opaque = opaque and wood.get_pixel(x, y).a > 0.99
		check(opaque, "Scaled title-plaque wood contains no out-of-bounds transparent pixels")
	host.queue_free()
	await process_frame

	var relief_cases: Array[Dictionary] = [
		{"key": "album_photo_stock", "texture": Paper.PAPER, "low": Color("#c2ad8e"), "high": Color("#fff5dc"), "limit": 96},
		{"key": "album_photo_corner", "texture": Paper.PAPER, "low": Color("#614e38"), "high": Color("#cbb58a"), "limit": 96},
		{"key": "album_wax_impression", "texture": mount_art.texture("observatory_wax_seal"), "low": Color("#84462f"), "high": Color("#f0cea1"), "limit": 128},
		{"key": "envelope-back", "texture": mount_art.texture("star_envelope_back", Art.SIGNAL), "low": Color("#f6deab"), "high": Color("#64462d"), "limit": 128},
		{"key": "impression", "texture": mount_art.texture("observatory_wax_seal"), "low": Color("#84462f"), "high": Color("#f0cea1"), "limit": 128},
		{"key": "tag", "texture": mount_art.texture("paper_small_button"), "low": Color("#c9b58e"), "high": Color("#eedfc3"), "limit": 128, "region": Rect2i(12, 11, 88, 64)},
	]
	for spec: Dictionary in relief_cases:
		var started := Time.get_ticks_msec()
		var texture := Mount._relief(str(spec.key), spec.texture, spec.low, spec.high,
			str(spec.key) in ["album_wax_impression", "impression"], spec.get("region", Rect2i())) as Texture2D
		var size := texture.get_size()
		print("CHART_RELIEF ", spec.key, " size=", size, " ms=", Time.get_ticks_msec() - started)
		check(size.x <= int(spec.limit) and size.y <= int(spec.limit),
			str(spec.key) + " derived texture stays within its " + str(spec.limit) + "px budget")
	var mount_source := FileAccess.get_file_as_string("res://scenes/star-chart-puzzle/chart_wallpaper_mount.gd")
	check(not "INTERPOLATE_LANCZOS" in mount_source, "Derived chart textures avoid the slowest Lanczos resize")

	var album_host := SubViewport.new()
	album_host.size = Vector2i(390, 844)
	album_host.size_2d_override = Vector2i(390, 844)
	album_host.size_2d_override_stretch = true
	album_host.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(album_host)
	# The rendering fixture closes immediately after two preview changes. Keep page audio out of the measurement.
	var sfx := AudioServer.get_bus_index(&"SFX")
	var was_muted := AudioServer.is_bus_mute(sfx)
	AudioServer.set_bus_mute(sfx, true)
	var album := Album.new() as Control
	album_host.add_child(album)
	album.size = Vector2(390, 844)
	album._art._textures[desk_path] = scaled
	album.configure(Catalog.data, PackedInt32Array([1]))
	album.fit(Rect2(0, 0, 390, 844))
	var album_crop := album._desk.texture as AtlasTexture
	check(album._desk.material == null and album_crop != null,
		"Long-screen album reuses actual-atlas UV cropping instead of compiling the desk shader")
	if album_crop != null and album_crop.atlas != null:
		check(Rect2(Vector2.ZERO, album_crop.atlas.get_size()).encloses(album_crop.region),
			"The 739x1600 album desk crop never leaves its actual atlas")
		check(album_crop.region.is_equal_approx(_expected_desk_crop(album_crop.atlas, album.size)),
			"Album and board share actual-atlas cover proportions")
	var album_source := FileAccess.get_file_as_string("res://scenes/star-chart-puzzle/chart_album.gd")
	check(not "chart_ceremony.gd" in album_source, "Album no longer preloads the heavy chart ceremony module")
	var prewarm_steps := 0
	while true:
		var more: bool = album.prewarm_step(prewarm_steps)
		prewarm_steps += 1
		if not more:
			break
	check(prewarm_steps == 6 and not album.prewarm_step(6), "Album prewarm slices static assets into 6 frame steps")
	for vp: SubViewport in (album.get("_cache_viewports") as Dictionary).values():
		check(vp.size.x <= 2 and vp.size.y <= 2 and vp.render_target_update_mode == SubViewport.UPDATE_DISABLED,
			"Hidden album prewarm never allocates or bakes static cache SubViewports")
	check(album._textures.is_empty() and album._selected_picture == null,
		"Hidden album prewarm never decodes J01-J30 paintings")
	var menu_hits := {"count": 0}
	album.menu_requested.connect(func(): menu_hits.count += 1)
	var idle_keys_size: Vector2i = album._cache_viewports["keys"].size
	album.show_album()
	for frame in 90:
		if album._textures.has(1):
			break
		await process_frame
	var reused: Texture2D = album._textures.get(1)
	check(reused == Art.thumbnail(Catalog.data.puzzles.J01), "Gallery loads the same derivative as the continue badge")
	var album_serials: Dictionary = album._cache_serials.duplicate()
	check(not album._keys_art.visible and not album._cache_rects.has("keys")
			and album._cache_viewports["keys"].size == idle_keys_size, "Gallery does not allocate a footer texture")
	album.show_preview(1)
	for region: String in ["page", "chrome", "keys"]:
		check(int(album._cache_serials[region]) == int(album_serials.get(region, 0)) + 1,
			"Opening the original prepares " + region + " exactly once, including the initial clock")
	check(album._selected_picture.resource_path == Art.PLAY + "j01.png" and album._textures.is_empty(),
		"Wallpaper always uses the full painting and releases list textures")
	if not WechatPlatform.is_wechat():
		check(album._selected_picture == reused, "Native preview reuses the already decoded gallery texture")
	check(album.target("Settings") != null and (album.target("Settings") as Button).visible,
		"Wallpaper preview exposes the global Settings button")
	(album.target("Settings") as Button).pressed.emit()
	check(menu_hits.count == 1, "Album Settings button emits menu_requested")
	album_host.size = Vector2i(430, 932)
	album_host.size_2d_override = Vector2i(430, 932)
	album.size = Vector2(430, 932)
	album.set_native_capsule(capsule)
	album.fit(safe)
	var expected_back := Vector2(38.0, capsule.get_center().y)
	var expected_settings := Vector2(88.0, capsule.get_center().y)
	var album_layer := album.get("_layer") as Control
	check(not album._compact, "430x932 safe-area fitting retains the noncompact album layout")
	_check_nav_icon(album.target("Back"), album_layer, expected_back, "Preview Back")
	_check_nav_icon(album.target("Settings"), album_layer, expected_settings, "Preview Settings")
	var album_to_screen: Transform2D = album_layer.get_global_transform_with_canvas()
	var album_back_screen: Vector2 = album_to_screen * NavKeys.visual_center(album.target("Back"))
	var album_settings_screen: Vector2 = album_to_screen * NavKeys.visual_center(album.target("Settings"))
	check(album_back_screen.distance_to(expected_back) < 0.5,
		"Album back button matches global NavKeys capsule center")
	check(album_settings_screen.distance_to(expected_settings) < 0.5,
		"Album settings button matches global NavKeys capsule center")
	check(not (album.target("Back") as Button).get_rect().intersects(album._title_box)
		and not (album.target("Settings") as Button).get_rect().intersects(album._title_box),
		"Album navigation buttons stay clear of the title plaque")
	album.show_album()
	_check_nav_icon(album.target("Back"), album_layer, expected_back, "Album Back")
	_check_nav_icon(album.target("Settings"), album_layer, expected_settings, "Album Settings")
	check((album.target("Back") as Button).visible and (album.target("Settings") as Button).visible,
		"Album gallery exposes both Back and Settings buttons")
	album_host.size = Vector2i(390, 844)
	album_host.size_2d_override = Vector2i(390, 844)
	album.size = Vector2(390, 844)
	album.set_native_capsule(Rect2())
	album.fit(Rect2(0, 0, 390, 844))
	album.show_preview(1)
	var lamp_art := album.get("_lamp_art") as Control
	var chrome_art := album.get("_chrome_art") as Control
	check(lamp_art != null and chrome_art != null, "Album isolates lamp breathing from static chrome")
	check(album.get("_cache_viewports") is Dictionary and (album.get("_cache_viewports") as Dictionary).size() == 4,
		"Album caches chrome, page, actions and edge in four local SubViewports")
	check(album.get("_gallery_stock_style") is StyleBoxFlat, "Gallery reuses one stock StyleBoxFlat")
	if lamp_art != null and chrome_art != null:
		album.set_reduced_motion(false)
		album._elapsed = 0.28
		album._pose()
		album._lamp_started = Time.get_ticks_msec()
		album._lamp_finished = false
		album._sync_lamp()
		await _settle_frames()
		await _settle_album_caches(album)
		var redraws := {"lamp": 0, "chrome": 0, "page": 0}
		lamp_art.draw.connect(func(): redraws.lamp += 1)
		chrome_art.draw.connect(func(): redraws.chrome += 1)
		(album.get("_page_art") as Control).draw.connect(func(): redraws.page += 1)
		album._process(0.016)
		await _settle_frames()
		RenderingServer.force_draw(false)
		RenderingServer.force_sync()
		var album_calls := album_host.get_render_info(Viewport.RENDER_INFO_TYPE_CANVAS, Viewport.RENDER_INFO_DRAW_CALLS_IN_FRAME)
		var album_vertices := album_host.get_render_info(Viewport.RENDER_INFO_TYPE_CANVAS, Viewport.RENDER_INFO_PRIMITIVES_IN_FRAME)
		print("CHART_ALBUM_REDRAWS ", redraws, " drawCalls=", album_calls, " vertices=", album_vertices)
		if DisplayServer.get_name() != "headless":
			check(album_calls <= 24, "Lamp breathing keeps the real preview host at 24 draw calls or fewer")
		check(redraws.lamp > 0 and redraws.chrome == 0 and redraws.page == 0,
			"Lamp breathing redraws only its small layer, never static chrome or the wallpaper")
	var cache_vps: Dictionary = album.get("_cache_viewports")
	check((cache_vps.chrome as SubViewport).size.x > 2 and (cache_vps.page as SubViewport).size.x > 2,
		"Visible album caches allocate physical SubViewports")
	album.hide()
	for vp: SubViewport in cache_vps.values():
		check(vp.size.x <= 2 and vp.size.y <= 2 and vp.render_target_update_mode == SubViewport.UPDATE_DISABLED,
			"Hiding album shrinks and disables all four cache SubViewports to release VRAM")
	album.show_album()
	await _settle_frames()
	check((cache_vps.chrome as SubViewport).size.x > 2 and (cache_vps.page as SubViewport).size.x > 2,
		"Re-opening album cleanly re-bakes its cache SubViewports after VRAM release")
	var paint_source := FileAccess.get_file_as_string("res://scenes/star-chart-puzzle/chart_board_paint.gd")
	var grooves := _between(paint_source, "func board_static(", "func _placed_pieces(")
	check("canvas_item_add_triangle_array(" in grooves and not "draw_multiline(" in grooves,
		"Static grooves avoid large antialiased multiline instance buffers")
	check("draw_multiline(" in _between(paint_source, "func _placed_pieces(", "func _board_frame("),
		"Placed seams still use one multiline batch")
	var segs := PackedVector2Array()
	Art.append_closed_segments(segs, PackedVector2Array([Vector2.ZERO, Vector2(10, 0), Vector2(10, 10)]))
	check(segs.size() == 6 and segs[4] == Vector2(10, 10) and segs[5] == Vector2.ZERO,
		"Closed-outline segment helper emits watertight pairs for draw_multiline")
	album.queue_free()
	album_host.queue_free()
	await process_frame
	AudioServer.set_bus_mute(sfx, was_muted)
	Mount.release_wechat_cache()


func _check_capsule_navigation(board: Control, _safe: Rect2, result: bool) -> void:
	var capsule: Rect2 = board.local_capsule()
	check(capsule.has_area(), "Capsule navigation fixture has a real local capsule")
	var back := board.target("Back") as Button
	var settings := board.target("Settings") as Button
	var board_layer := board.get("_layer") as Control
	var host_capsule: Rect2 = board.native_capsule
	_check_nav_icon(back, board_layer, Vector2(38.0, host_capsule.get_center().y),
		("Result" if result else "Editing") + " Back")
	_check_nav_icon(settings, board_layer, Vector2(88.0, host_capsule.get_center().y),
		("Result" if result else "Editing") + " Settings")
	var lower: Rect2 = board.result_layout().title if result else board.layout.goal
	check(not back.get_rect().intersects(lower) and not settings.get_rect().intersects(lower),
		("Result" if result else "Editing") + " navigation does not overlap the title or target plaque")
	var lamp: Rect2 = board.paint._lamp_boxes()[0]
	check(not lamp.intersects(capsule) and lamp.end.y <= lower.position.y,
		("Result" if result else "Editing") + " lamp clears the capsule and stays above the goal or title")


func _check_nav_icon(target: Button, parent: CanvasItem, expected_center: Vector2, label: String) -> void:
	var to_screen := parent.get_global_transform_with_canvas()
	var screen_center := to_screen * NavKeys.visual_center(target)
	check(screen_center.distance_to(expected_center) < 0.5, label + " matches the global capsule center")
	var local_size: Vector2 = target.get_meta(&"wechat_icon_size", Vector2.ZERO)
	var screen_size := to_screen.basis_xform(local_size).abs()
	check(screen_size.distance_to(Vector2.ONE * 37.0) < 0.5, label + " draws at the global 37px screen size")


func _verify_rendered_cache_pixels() -> void:
	if DisplayServer.get_name() == "headless":
		check(false, "Render-only cache pixels require a real renderer")
		return
	var output := OS.get_temp_dir().path_join("chart-perf-visual")
	check(DirAccess.make_dir_recursive_absolute(output) == OK, "Create the isolated chart rendering directory")
	for logical in [Vector2i(320, 568), Vector2i(390, 844)]:
		var host := SubViewport.new()
		host.size = logical * 2
		host.size_2d_override = logical
		host.size_2d_override_stretch = true
		host.render_target_update_mode = SubViewport.UPDATE_ALWAYS
		root.add_child(host)
		var board = _new_board(Catalog.data.puzzles.J07, host)
		board.size = logical
		board.fit(Rect2(0, 0, logical.x, logical.y - (34 if logical.x == 320 else 0)))
		await _settle_board_prewarm(board)
		for region in ["board_static", "goal", "tools", "nav", "tray", "tray_chrome", "lamp"]:
			var viewport := board.get("_" + region + "_vp") as SubViewport
			check(viewport != null and viewport.size.x > 1 and viewport.size.y > 1,
				"Rendered " + region + " has physical pixels at " + str(logical))
			if viewport != null:
				RenderingServer.force_draw(false)
				RenderingServer.force_sync()
				var image := viewport.get_texture().get_image()
				check(image != null and not image.is_empty() and image.get_used_rect().has_area(),
					"Rendered " + region + " is nonempty at " + str(logical))
		check(board.get("_prewarm_viewport") == null, "Real renderer frees the one-shot prewarm viewport")
		RenderingServer.force_draw(false)
		RenderingServer.force_sync()
		var grooves: Dictionary = _canvas_metrics(host, board).parts.board_static
		var segment_count := 0
		for outline: PackedVector2Array in board.art._outlines.values():
			segment_count += outline.size()
		# Each closed segment has 9 quads in each of the three strokes.
		check(grooves.vertices == segment_count * 18 * 3 + 2 and grooves.calls <= 4,
			"Board well and all three groove layers render in four draws at " + str(logical))
		print("CHART_PERF_BASE ", logical, " ", JSON.stringify(_canvas_metrics(host, board)))
		var plaque_dark := _plaque_dark_pixels(host, board, logical)
		print("CHART_PLAQUE_DARK ", logical, " pixels=", plaque_dark)
		check(plaque_dark >= 40,
			"Rendered tray plaque contains dark candidate-count text pixels at " + str(logical))
		var id: String = board.attempt.page_pieces()[0]
		var start: Vector2 = board.slot_point(id)
		board._pointer_down(start, 0)
		board._pointer_move(start - Vector2(0, 20))
		board._flush_refresh()
		await _settle_frames()
		RenderingServer.force_draw(false)
		RenderingServer.force_sync()
		print("CHART_PERF_LIFT_NO_PREVIEW ", logical, " ", JSON.stringify(_canvas_metrics(host, board)))
		var samples: Array[Dictionary] = []
		for cell in [board.piece_cell(id), board.piece_cell(board.attempt.page_pieces()[1])]:
			for repeat in 3:
				board._pointer_move(board.cell_center(cell) + Vector2(0, board.drag_lift()))
				board._flush_refresh()
				await process_frame
				var draw_started := Time.get_ticks_usec()
				RenderingServer.force_draw(false)
				RenderingServer.force_sync()
				var metrics := _canvas_metrics(host, board)
				metrics.forcedDrawMs = (Time.get_ticks_usec() - draw_started) / 1000.0
				samples.append(metrics)
				if repeat == 0:
					var screenshot := host.get_texture().get_image()
					screenshot.save_png(output.path_join("native-%d-hover-%s.png") % [logical.x, str(cell)])
				var host_metrics: Dictionary = samples.back().parts.host
				check(int(host_metrics.calls) <= 20, "Native drag host meets <=20 draw calls at " + str(logical))
				check(int(host_metrics.vertices) <= 2200, "Native drag host stays below the measured 2,200-vertex regression ceiling at " + str(logical))
		var summary := {"logical": [logical.x, logical.y], "host": "Godot 4.7.2 Compatibility; not WeChat", "dragSamples": samples}
		print("CHART_PERF_NATIVE ", JSON.stringify(summary))
		var report := FileAccess.open(output.path_join("native-%d.json") % logical.x, FileAccess.WRITE)
		if report != null:
			report.store_string(JSON.stringify(summary, "\t"))
		board._cancel_gesture()
		board.set_reduced_motion(false)
		while not board.attempt.completed:
			id = board.attempt.page_pieces()[0]
			board._select(id)
			while board.attempt.turns[id] != 0:
				board._rotate()
			_drop(board, id, board.piece_cell(id))
		board.motion.sample_finish(0.95)
		await _settle_frames()
		RenderingServer.force_draw(false)
		RenderingServer.force_sync()
		host.get_texture().get_image().save_png(output.path_join("native-%d-stage-095.png") % logical.x)
		(board.get("_board_static_vp") as SubViewport).get_texture().get_image().save_png(
			output.path_join("native-%d-static-095.png") % logical.x)
		board.motion.sample_finish(board.motion.duration)
		await _settle_frames()
		board.motion.sample_finish(0.95)
		await _settle_frames()
		RenderingServer.force_draw(false)
		RenderingServer.force_sync()
		host.get_texture().get_image().save_png(output.path_join("native-%d-stage-095-after-settle.png") % logical.x)
		board.set_reduced_motion(true)
		board.motion.sample_finish(board.motion.duration)
		board.result_elapsed = 1.0
		board._refresh()
		board._sync_process()
		await _settle_frames()
		RenderingServer.force_draw(false)
		RenderingServer.force_sync()
		var result_before := host.get_texture().get_image()
		check(result_before != null and not result_before.is_empty() and result_before.get_used_rect().has_area(),
			"Settled result has nonempty canvas pixels before keepsake teardown at " + str(logical))
		board.hide()
		board.release_picture_references()
		board.show()
		board.restore_picture()
		await _settle_frames()
		RenderingServer.force_draw(false)
		RenderingServer.force_sync()
		var restored_result := host.get_texture().get_image()
		check(restored_result != null and not restored_result.is_empty() and restored_result.get_used_rect().has_area(),
			"Restored settled result has nonempty canvas pixels at " + str(logical))
		if result_before != null and restored_result != null:
			check(result_before.get_size() == restored_result.get_size()
				and result_before.get_format() == restored_result.get_format()
				and result_before.get_data() == restored_result.get_data(),
				"Hide/release/show/restore preserves the settled result canvas byte-for-byte at " + str(logical))
		if restored_result != null:
			restored_result.save_png(output.path_join("native-%d-restored-result.png") % logical.x)
		host.queue_free()
		await process_frame


func _plaque_dark_pixels(host: SubViewport, board: Control, logical: Vector2i) -> int:
	var image := host.get_texture().get_image()
	if image == null or image.is_empty():
		return 0
	var interior := (board.layout.plaque as Rect2).grow_individual(-5, -3, -5, -3)
	var screen := (board._layer as Control).get_global_transform_with_canvas() * interior
	var density := Vector2(image.get_size()) / Vector2(logical)
	var pixels := Rect2i(Vector2i((screen.position * density).round()), Vector2i((screen.size * density).round()))
	pixels = pixels.intersection(Rect2i(Vector2i.ZERO, image.get_size()))
	var dark := 0
	for y in range(pixels.position.y, pixels.end.y):
		for x in range(pixels.position.x, pixels.end.x):
			var color := image.get_pixel(x, y)
			if color.a > 0.8 and color.r * 0.299 + color.g * 0.587 + color.b * 0.114 < 0.32:
				dark += 1
	return dark


func _canvas_metrics(host: SubViewport, board) -> Dictionary:
	var result := {"drawCalls": 0, "vertices": 0, "parts": {}}
	var viewports: Array[Viewport] = [host]
	var names := ["host"]
	for region in ["board_static", "goal", "tools", "nav", "tray", "tray_chrome", "lamp"]:
		var viewport := board.get("_" + region + "_vp") as SubViewport
		if viewport != null:
			viewports.append(viewport)
			names.append(region)
	for index in viewports.size():
		var viewport: Viewport = viewports[index]
		var calls := viewport.get_render_info(Viewport.RENDER_INFO_TYPE_CANVAS, Viewport.RENDER_INFO_DRAW_CALLS_IN_FRAME)
		var vertices := viewport.get_render_info(Viewport.RENDER_INFO_TYPE_CANVAS, Viewport.RENDER_INFO_PRIMITIVES_IN_FRAME)
		result.parts[names[index]] = {"calls": calls, "vertices": vertices,
			"mode": (viewport as SubViewport).render_target_update_mode}
	# Disabled cache counters describe their last bake, not current host work.
	# Report only the live host at the top level; retain per-viewport diagnostics separately.
	result.drawCalls = result.parts.host.calls
	result.vertices = result.parts.host.vertices
	return result
