extends "res://tests/ch1_durability_test.gd"
## Cross-screen navigation contract. The packing route is measured first in every condition;
## every other surface is compared with that live baseline in final screen coordinates.

var _nav = load("res://shared/route_nav_keys.gd")
const SIZES := [Vector2i(320, 568), Vector2i(390, 844)]
const PortraitLayout := preload("res://shared/portrait_layout.gd")
const STATIONS := [&"packing", &"signal", &"chart", &"bridge", &"convoy"]
const BOARD_NODES := {
	&"packing": "PackingBoard", &"signal": "SignalBoard", &"chart": "ChartBoard",
	&"bridge": "BridgeBoard", &"convoy": "ConvoyBoard",
}

var dimensions := Vector2i.ZERO
var capsule_enabled := false
var condition := ""
var capture_dir := ""
var report_path := ""
var report: Dictionary = {}
var baseline: Dictionary = {}
var current_boot: Control


func _run() -> void:
	for argument in OS.get_cmdline_user_args():
		if argument.begins_with("--capture-dir="):
			capture_dir = argument.trim_prefix("--capture-dir=")
		elif argument.begins_with("--report="):
			report_path = argument.trim_prefix("--report=")
		else:
			check(false, "Unknown argument: " + argument)
	view = SubViewport.new()
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(view)
	check(_nav.has_method(&"visual_rect"), "Shared navigation exposes the actual painted visual rectangle")
	for with_capsule in [false, true]:
		capsule_enabled = with_capsule
		var screens := SIZES + [Vector2i(744, 1133), Vector2i(460, 672), Vector2i(717, 781), Vector2i(940, 665)] if with_capsule else SIZES
		for viewport_size: Vector2i in screens:
			dimensions = viewport_size
			condition = "%s-%dx%d" % ["capsule" if capsule_enabled else "native", dimensions.x, dimensions.y]
			await _verify_condition()
	# Let the real Boot audio players finish their queued playback disposal.
	view.queue_free()
	await process_frame
	await create_timer(1.5).timeout
	await process_frame
	await process_frame
	if not report_path.is_empty():
		var file := FileAccess.open(report_path, FileAccess.WRITE)
		check(file != null, "Write measurement report")
		if file != null:
			file.store_string(JSON.stringify(report, "\t", false))
			file.close()
	for failure in failures:
		printerr("FAIL: ", failure)
	if failures.is_empty():
		print("PASS: Home, five routes and editors, chart result, Signal letter, album and preview navigation on phones, tablet and foldables")
	quit(int(not failures.is_empty()))


func _verify_condition() -> void:
	view.size = dimensions
	baseline.clear()
	report[condition] = {}
	current_boot = await open_boot("/tmp/navigation-size-%d-%s" % [OS.get_process_id(), condition], view)
	if current_boot == null:
		return
	if capsule_enabled:
		current_boot.set_native_capsule(Rect2(dimensions.x - 93, 24 if dimensions.x == 320 else 60, 86, 32))
	else:
		current_boot.set_native_capsule(Rect2())
	await process_frame
	await process_frame
	for station: StringName in STATIONS:
		_focus_synthetic_input()
		var route := await enter_station(current_boot, str(station))
		if route == null or not route.visible:
			check(false, str(station) + " route opens")
			break
		var route_targets: Array = [route._back, route._menu]
		route.fit(_host_safe(), current_boot._route_unit(_host_safe()))
		check(route.level_center(1).y + 50 * route._unit <= _host_safe().end.y,
			condition + " " + str(station) + " departure tag stays on screen after the safe inset changes")
		_measure(str(station) + "-route", route_targets, Rect2(), route, station == &"packing")
		if station == &"packing":
			_fit_home()
			_measure("home", [current_boot._home._settings_hit], Rect2(), current_boot._home)
		await _capture(str(station) + "-route")
		_focus_synthetic_input()
		route.level_requested.emit(1)
		await process_frame
		var board := current_boot.get_node_or_null(BOARD_NODES[station]) as Control
		check(board != null and board.visible, str(station) + " editor opens through the real route signal")
		if board == null:
			break
		var targets := _board_targets(board, station)
		if station == &"packing":
			board.fit(_host_safe(), current_boot._route_unit(_host_safe()))
		else:
			board.fit(_host_safe())
		var goal := _board_goal(board, false)
		_measure(str(station) + "-edit", targets, goal, board)
		_check_cache(board, station, false, targets)
		if dimensions not in SIZES and station in [&"bridge", &"convoy"]:
			var background: Transform2D = board._background.get_global_transform()
			var painted := background * Rect2(Vector2.ZERO, board.layout.view)
			check(painted.grow(0.01).encloses(Rect2(Vector2.ZERO, dimensions)),
				str(station) + " workshop fills the tablet behind the centered board")
			check(is_equal_approx(background.get_scale().x, background.get_scale().y), "Workshop keeps its aspect ratio")
			if station == &"convoy":
				check(board._effects.get_global_transform().is_equal_approx(background), "Water and lamps stay registered")
		await _capture(str(station) + "-edit")
		_focus_synthetic_input()
		if station == &"signal":
			complete(board, "signal", 1, false)
			check(board._reading == &"letter", "Signal reduced-motion completion reaches the real letter state")
			check(board._back.visible and not board._menu.visible, "Signal letter exposes only its Back navigation key")
			_measure("signal-letter", [board._back], board._letter_rect(), board)
			_check_cache(board, station, true, [board._back, board._menu])
			await _capture("signal-letter")
		elif station == &"chart":
			_complete_chart(board)
			check(board.attempt.completed and board.motion.settled, "Chart completion reaches the settled result")
			_measure("chart-result", targets, _board_goal(board, true), board)
			_check_cache(board, station, true, targets)
			await _capture("chart-result")
		if board.visible:
			_focus_synthetic_input()
			_back_to_route(board, station)
		await until(func(): return is_instance_valid(route) and route.visible)
		check(route.visible, condition + " " + str(station) + " returns to its route")
		if station == &"chart" and route.visible:
			route.get_node("ChartAlbumEntry").pressed.emit()
			await process_frame
			var album := current_boot._chart_album as Control
			check(album != null and album.visible, "Chart album opens through its real route entry")
			if album != null:
				album.fit(_host_safe())
				var album_targets: Array = [album.target("Back"), album.target("Settings")]
				_measure("chart-album", album_targets, album._title_box, album)
				_check_cache(album, station, false, album_targets)
				check(await until(func(): return album._texture_queue.is_empty()), "Visible album pictures finish loading")
				await _capture("chart-album")
				album.show_preview(1)
				album.fit(_host_safe())
				await process_frame
				_measure("chart-wallpaper", album_targets, album._title_box, album)
				_check_cache(album, station, true, album_targets)
				await _capture("chart-wallpaper")
				_focus_synthetic_input()
				album.target("Back").pressed.emit()
				check(album.visible and album.page == &"album", "Preview Back restores the album")
				album.target("Back").pressed.emit()
				check(route.visible and not album.visible, "Album Back restores the route")
				await process_frame
		_focus_synthetic_input()
		current_boot._leave_active_route()
		await until(func(): return current_boot._route_transition == null and current_boot.phase_name() == "home")
		check(current_boot.phase_name() == "home", str(station) + " route returns Home")
		if station == &"packing":
			_fit_home()
			await _capture("home")
	current_boot.queue_free()
	current_boot = null
	await process_frame
	await process_frame


func _focus_synthetic_input() -> void:
	# The desktop may lose focus between captures. Model a foreground tap,
	# as in signal_board_test, without changing the game's pause behavior.
	if not current_boot._focused:
		print("Restoring focus before simulated input: ", condition)
		current_boot.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)


func _host_safe() -> Rect2:
	var top := (64.0 if dimensions.x == 320 else 100.0) if capsule_enabled else 0.0
	return Rect2(0, top, dimensions.x, dimensions.y - top)


func _fit_home() -> void:
	var fit := PortraitLayout.fit(Vector2(dimensions), _host_safe())
	current_boot._stage.scale = fit.get_scale()
	current_boot._stage.position = fit.origin
	current_boot._place_home_menu(_host_safe())


func _board_targets(board: Control, station: StringName) -> Array:
	if station == &"packing":
		return [board._targets[&"Back"], board._targets[&"Menu"]]
	if station == &"signal":
		return [board._back, board._menu]
	return [board.target("Back"), board.target("Settings")]


func _board_goal(board: Control, result: bool) -> Rect2:
	if board.name == "PackingBoard":
		return board._goal
	if board.name == "SignalBoard":
		return board._title
	return board.result_layout().title if result else board.layout.goal


func _back_to_route(board: Control, station: StringName) -> void:
	if station == &"packing":
		(board._targets[&"Back"] as Button).pressed.emit()
	elif station == &"signal":
		(board._back as Button).pressed.emit()
	else:
		(board.target("Back") as Button).pressed.emit()


func _complete_chart(board: Control) -> void:
	var attempt = board.attempt
	while not attempt.completed:
		var id: String = attempt.page_pieces()[0]
		# A lost window focus suspends the board. Do not spin on an unchanged page.
		if not attempt.select(id):
			check(false, "Chart cannot select %s (obscured=%s)" % [id, attempt.obscured])
			return
		for turn in posmod(-int(attempt.turns[id]), 4):
			check(attempt.rotate(), "Chart rotates toward the authored placement")
		var piece: Dictionary = attempt.piece(id)
		var result: Dictionary = attempt.release_piece(id, piece.row, piece.col)
		if not result.ok:
			check(false, "Chart rejects %s at its authored position: %s" % [id, result.reason])
			return
	board.progress_changed.emit()
	board.motion.begin("A")
	board.motion.settle()
	board._refresh()


func _visual_rect(target: Button) -> Rect2:
	if not _nav.has_method(&"visual_rect"):
		return Rect2()
	return _nav.call(&"visual_rect", target) as Rect2


func _screen_rect(target: Button, visual: bool) -> Rect2:
	var parent := target.get_parent() as CanvasItem
	var transform := parent.get_global_transform_with_canvas()
	var local := _visual_rect(target) if visual else target.get_rect()
	return Rect2(transform * local.position, transform.basis_xform(local.size).abs())


func _local_rect(target: Button, rect: Rect2) -> Rect2:
	var parent := target.get_parent() as CanvasItem
	return Rect2(parent.get_global_transform_with_canvas() * rect.position,
		parent.get_global_transform_with_canvas().basis_xform(rect.size).abs())


func _measure(label: String, targets: Array, main_rect: Rect2, page: Control, is_baseline := false) -> void:
	check(not targets.is_empty() and targets[0] is Button, label + " has its real navigation target")
	if targets.is_empty() or not targets[0] is Button:
		return
	var visuals: Array[Rect2] = []
	var hits: Array[Rect2] = []
	var centers: Array[Vector2] = []
	for target: Button in targets:
		visuals.append(_screen_rect(target, true))
		hits.append(_screen_rect(target, false))
		centers.append(_screen_rect(target, true).get_center())
	var spacing := absf(centers[1].x - centers[0].x) if centers.size() == 2 else 0.0
	if is_baseline:
		baseline = {"visual": visuals[0].size, "hit": hits[0].size, "spacing": spacing}
	check(not baseline.is_empty(), label + " has a Packing route baseline")
	if baseline.is_empty():
		return
	for index in targets.size():
		var key := str((targets[index] as Button).name)
		check(_near_vector(visuals[index].size, baseline.visual), "%s %s visual %s != baseline %s" % [label, key, visuals[index].size, baseline.visual])
		check(_near_vector(visuals[index].size, Vector2.ONE * 37.0), "%s %s visual %s != 37px specification" % [label, key, visuals[index].size])
		check(_near_vector(hits[index].size, baseline.hit), "%s %s hit %s != baseline %s" % [label, key, hits[index].size, baseline.hit])
		check(_near_vector(hits[index].size, Vector2.ONE * 44.0), "%s %s hit %s != 44px specification" % [label, key, hits[index].size])
		check(hits[index].size.x >= 43.99 and hits[index].size.y >= 43.99, label + " " + key + " hit >=44px")
		if capsule_enabled:
			var capsule_y := 40.0 if dimensions.x == 320 else 76.0
			check(absf(visuals[index].get_center().y - capsule_y) < 0.5, label + " " + key + " aligns with capsule center")
	if targets.size() == 2:
		check(absf(spacing - float(baseline.spacing)) < 0.5, "%s center spacing %.4f != baseline %.4f" % [label, spacing, baseline.spacing])
		check(absf(spacing - 50.0) < 0.5, "%s center spacing %.4f != 50px specification" % [label, spacing])
		check(not hits[0].intersects(hits[1]), label + " touch targets do not overlap")
	if main_rect.has_area():
		var main_screen := _local_rect(targets[0], main_rect)
		for index in visuals.size():
			check(not visuals[index].intersects(main_screen), "%s visual %d %s intersects main %s" % [label, index, visuals[index], main_screen])
			check(not hits[index].intersects(main_screen), "%s hit %d %s intersects main %s" % [label, index, hits[index], main_screen])
	if label == "home":
		var art := page.get_node("Settings") as TextureRect
		var art_screen := Rect2(art.get_global_transform_with_canvas() * Vector2.ZERO,
			art.get_global_transform_with_canvas().basis_xform(art.size).abs())
		check(_near_vector(art_screen.size, visuals[0].size), "Home TextureRect uses the shared visual size")
	report[condition][label] = {
		"visual": _rect_array(visuals), "hit": _rect_array(hits), "spacing": spacing,
	}


func _check_cache(page: Control, station: StringName, result: bool, targets: Array) -> void:
	var cache := Rect2()
	match station:
		&"convoy":
			cache = page._nav_bake_rect
		&"chart":
			cache = page._cache_rects.get("nav", Rect2())
		&"signal":
			cache = page._header_bake_rect
		_:
			return
	if page.name == "ChartAlbum":
		cache = page._cache_rects.get("chrome", Rect2())
	check(cache.has_area(), "%s %s navigation cache has an area" % [condition, page.name])
	if not cache.has_area():
		return
	for target: Button in targets:
		var visual := _visual_rect(target)
		if visual.has_area():
			check(cache.grow(0.01).encloses(visual), "%s %s %s cache encloses %s" % [condition, page.name, "result" if result else "edit", visual])


func _capture(label: String) -> void:
	var verify_icons := label in ["chart-edit", "chart-result", "convoy-edit"]
	if (capture_dir.is_empty() and not verify_icons) or DisplayServer.get_name() == "headless":
		return
	await process_frame
	await process_frame
	RenderingServer.force_draw(false)
	RenderingServer.force_sync()
	if verify_icons:
		var board: Control = current_boot._convoy_board if label == "convoy-edit" else current_boot._chart_board
		var cache: Rect2 = board._nav_bake_rect if label == "convoy-edit" else board._cache_rects.nav
		var icons: Image = board._nav_vp.get_texture().get_image()
		for key in ["Back", "Settings"]:
			var center := _visual_rect(board.target(key)).get_center()
			var pixel := Vector2i((center - cache.position) / cache.size * Vector2(icons.get_size()))
			check(icons.get_pixelv(pixel).a > 0.5, "%s %s paints %s inside its navigation texture" % [condition, label, key])
	if capture_dir.is_empty():
		return
	var image := view.get_texture().get_image()
	check(image != null and image.get_size() == dimensions, label + " captures at the real viewport size")
	if image == null:
		return
	var directory := capture_dir.path_join(condition)
	DirAccess.make_dir_recursive_absolute(directory)
	check(image.save_png(directory.path_join(label + ".png")) == OK, condition + " " + label + " PNG")


func _near_vector(actual: Vector2, expected: Vector2) -> bool:
	return absf(actual.x - expected.x) < 0.5 and absf(actual.y - expected.y) < 0.5


func _rect_array(rects: Array[Rect2]) -> Array:
	var result: Array = []
	for rect in rects:
		result.append([rect.position.x, rect.position.y, rect.size.x, rect.size.y])
	return result
