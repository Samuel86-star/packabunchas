extends SceneTree

const Boot := preload("res://app/boot.tscn")
const HomeTest := preload("res://tests/home_interaction_test.gd")
const STATIONS := [
	[&"bridge", Vector2(351, 570), "bridge", 22],
	[&"signal", Vector2(201, 348), "signal", 22],
	[&"chart", Vector2(556, 345), "jigsaw", 22],
	[&"convoy", Vector2(606, 952), "convoy", 24],
]
const LobbyTest := preload("res://tests/lobby_navigation_test.gd")

var _failures: Array[String] = []
var _output := ""
var _guides_only := false


func _initialize() -> void:
	call_deferred("_run")


func _expect(value: bool, message: String) -> void:
	if not value:
		_failures.append(message)


func _run() -> void:
	var arguments := OS.get_cmdline_user_args()
	_guides_only = "--guides-only" in arguments
	if not arguments.is_empty():
		_output = arguments[0]
		if DirAccess.make_dir_recursive_absolute(_output) != OK:
			quit(1)
			return
	for pixels in [Vector2i(320, 568), Vector2i(390, 844)]:
		await _check_view(pixels)
	for failure in _failures:
		print("FAIL: ", failure)
	if _failures.is_empty():
		print("PASS: Five shared guides plus four station catalogs, 52 px targets, scrolling and reduced motion on two sizes")
	quit(0 if _failures.is_empty() else 1)


func _check_view(pixels: Vector2i) -> void:
	var view := SubViewport.new()
	view.size = pixels
	if not _output.is_empty():
		view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(view)
	var boot := Boot.instantiate()
	var fixture := "/tmp/station-route-check-%d-%d.cfg" % [OS.get_process_id(), pixels.x]
	boot.journey_save_path = ""
	boot.preferences_path = fixture
	boot.packing_save_path = fixture + ".packing"
	boot.chart_save_dir = ""
	boot.bridge_save_path = ""
	boot.convoy_save_path = ""
	boot.signal_save_path = "/tmp/station-route-signal-%d-%d.cfg" % [OS.get_process_id(), pixels.x]
	view.add_child(boot)
	var deadline := Time.get_ticks_msec() + 6000
	while boot.phase_name() != "home" and Time.get_ticks_msec() < deadline:
		await process_frame
	if boot.phase_name() == "home":
		var home := boot.get_node("Stage/Home") as Control
		_tap(view, home.get_global_transform() * Vector2(245, 850))
		await LobbyTest.wait_for_route(boot)
		var packing := boot.get_node("PackingRoute") as Control
		var menu := boot.get_node("SettingsPanel") as Control
		_press(view, packing.get_node("Menu"))
		await _verify_guide(view, boot, packing, menu, &"packing", packing.get_node("BerthMotion"))
		_expect(not boot.has_node("PackingBoard") and not FileAccess.file_exists(boot.packing_save_path),
			"Opening, paging and dismissing the Packing guide must not enter P01 or create a save")
		if boot.get_node_or_null("PackingBoard") != null:
			HomeTest.back(view)
		HomeTest.back(view)
		await LobbyTest.wait_for_route(boot)
		for spec in STATIONS:
			await _check_station(view, boot, spec)
	else:
		_expect(false, "Client must reach Home")
	view.queue_free()
	await create_timer(0.15).timeout
	DirAccess.remove_absolute(fixture)
	DirAccess.remove_absolute("/tmp/station-route-signal-%d-%d.cfg" % [OS.get_process_id(), pixels.x])


func _check_station(view: SubViewport, boot: Control, spec: Array) -> void:
	var key: StringName = spec[0]
	var home := boot.get_node("Stage/Home") as Control
	boot.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	_tap(view, home.get_global_transform() * spec[1])
	await LobbyTest.wait_for_route(boot)
	var route := boot.get_node_or_null("StationRoute") as Control
	if route == null:
		_expect(false, "%s must open the actual route" % key)
		return
	var modal := boot.get_node("SettingsPanel") as Control
	var ambient := route.get_node("BerthMotion") as AnimationPlayer
	_expect(route.station_key == key and not home.is_visible_in_tree() and not modal.visible,
		"%s must have its own full-screen map" % key)
	_expect(route.level_count() == spec[3] and route.level_key(1) == spec[2] + ":01"
		and route.level_state(1) == &"current" and route.level_state(2) == &"locked"
		and route.level_state(spec[3]) == &"locked_checkpoint", "%s must read its actual catalog and checkpoint" % key)
	_expect(ambient.is_playing(), "%s visible route must animate" % key)
	if key == &"bridge":
		var first: Vector2 = route.level_center(1)
		var second: Vector2 = route.level_center(2)
		var third: Vector2 = route.level_center(3)
		_expect(second.x > view.size.x * 0.39 and second.x < view.size.x * 0.61
			and third.y + 52.0 < second.y and second.y + 52.0 < first.y,
			"Bridge level 2 must have its own space on the central deck between 1 and 3")
	await _capture(view, key, "fresh")
	boot.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)

	var requested: Array[int] = []
	route.level_requested.connect(func(id: int): requested.append(id))
	_tap(view, route.level_center(2))
	_expect(requested.is_empty() and not modal.visible, "%s locked button must remain unavailable" % key)
	_tap(view, route.level_center(1) + Vector2(24, -24))
	var names := {&"signal":"SignalBoard", &"chart":"ChartBoard", &"bridge":"BridgeBoard", &"convoy":"ConvoyBoard"}
	var board := boot.get_node_or_null(names[key]) as Control
	_expect(requested == [1] and board != null and board.visible and not modal.visible and not route.visible
		and not ambient.is_playing(), "%s current badge must open its local board from the edge of the 52 px target" % key)
	HomeTest.back(view)
	_expect(route.visible and ambient.is_playing() and not modal.visible,
		"%s first Back must restore its route and ambience" % key)
	_press(view, route.get_node("Menu"))
	_expect(modal.visible and not ambient.is_playing() and not modal.get_node("Card/restart").visible,
		"%s gear must open shared preferences" % key)
	var focused: Vector2 = route.level_center(1)
	_press(view, modal.get_node("Card/resume"))
	_expect(route.visible and not modal.visible and ambient.is_playing()
		and focused.is_equal_approx(route.level_center(1)) and requested == [1],
		"%s settings must return to the same route position without requesting a level" % key)
	_press(view, route.get_node("Menu"))
	await _verify_guide(view, boot, route, modal, key, ambient)
	if not modal.visible:
		_press(view, route.get_node("Menu"))
	_press(view, modal.get_node("Card/reduced_motion"))
	HomeTest.back(view)
	_expect(boot.reduced_motion and not ambient.is_playing() and route.get("_bank_phase") == 0.0 and route.get("_focus_gain") == 0.0,
		"%s reduced motion must preserve a stationary state" % key)
	_press(view, route.get_node("Menu"))
	_press(view, modal.get_node("Card/reduced_motion"))
	HomeTest.back(view)

	var sample_current := 7 if key == &"chart" else 18
	var sample_previous := 4 if key == &"chart" else 17
	var sample_complete := PackedInt32Array([1, 3, 4] if key == &"chart" else range(1, 18))
	route.set_progress(sample_complete, sample_current)
	route.focus_current()
	var before := route.level_center(sample_current) as Vector2
	_expect(route.level_state(sample_previous) == &"complete" and route.level_state(sample_current) == &"current"
		and route.get("_resume"), "%s sample must show a resumable and completed badge" % key)
	var previous := sample_complete.duplicate()
	previous.remove_at(previous.size() - 1)
	route.set_progress(previous, sample_previous)
	_expect(before.is_equal_approx(route.level_center(sample_current)), "%s progress must not move the layout" % key)
	route.set_progress(sample_complete, sample_current)
	route.set_reduced_motion(true)
	await _capture(view, key, "progress")
	boot.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	if key == &"bridge":
		var left := route.level_center(18) as Vector2
		var right := route.level_center(17) as Vector2
		_expect(left.x >= 39 and right.x <= view.size.x - 39 and left.distance_to(right) > 200,
			"The two bridge-bank badges must retain distinct clear platforms")
		var cover: Rect2 = Rect2(route._tile_point(Vector2(219, 777), left.y - 837 * route.get("_scene_scale")), Vector2(385, 197) * route.get("_scene_scale"))
		for center in [left, right]:
			_expect(not cover.intersects(Rect2(center - Vector2.ONE * 26, Vector2.ONE * 52)),
				"Bridge occluder must never cover the bank nodes' hit boxes")
		_expect(route._bridge_mouth_visibility(left) > 0.9 and route._bridge_mouth_visibility(right) > 0.9
			and route._bridge_mouth_visibility((left + right) * 0.5) == 0.0,
			"Bridge guidance must fade under the crossing and reappear on the other bank")

	var start: Vector2 = route.level_center(sample_current)
	HomeTest.mouse(view, start, true)
	var motion := InputEventMouseMotion.new()
	motion.position = start + Vector2(0, 66)
	motion.button_mask = MOUSE_BUTTON_MASK_LEFT
	view.push_input(motion, true)
	HomeTest.mouse(view, motion.position, false)
	_expect(requested == [1] and route.level_center(sample_current).y >= start.y + 60, "%s dragging must scroll without selecting" % key)
	_wheel(view, MOUSE_BUTTON_WHEEL_UP)
	_expect(absf(route.level_center(spec[3]).y - 148.0) < 1.0, "%s highest badge must settle below navigation" % key)
	_wheel(view, MOUSE_BUTTON_WHEEL_DOWN)
	_expect(absf(route.level_center(1).y - (view.size.y - 64.0)) < 1.0, "%s lowest badge must remain entirely tappable" % key)
	_capture_three_digits(view, route)
	await _capture(view, key, "large-catalog")
	_position_seam(view, route, 0.24, 1)
	await _capture(view, key, "seam-upper")
	_position_seam(view, route, 0.68, 2)
	await _capture(view, key, "seam-lower")
	boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
	await LobbyTest.wait_for_route(boot)
	_expect(home.is_visible_in_tree() and boot.get_node_or_null("StationRoute") == null, "%s OS Back should return to the original home" % key)


func _verify_guide(view: SubViewport, boot: Control, route: Control, menu: Control,
		key: StringName, ambient: AnimationPlayer) -> void:
	var rules := menu.get_node("Card/rules") as Button
	_expect(rules.is_visible_in_tree(), "%s route menu must expose its gameplay guide" % key)
	if not rules.is_visible_in_tree():
		return
	var start: Vector2 = route.level_center(1)
	_press(view, rules)
	var guide := boot.get_node_or_null("StationGuide") as Control
	if guide == null:
		_expect(false, "%s must open the shared gameplay guide" % key)
		return
	var pages := 5 if key == &"chart" else 3
	_expect(guide.visible and route.visible and not menu.visible and not ambient.is_playing() and guide.current_page == 0
		and guide.station_key == key
		and guide.page_count() == pages, "%s must display the right guide with a single active modal" % key)
	var touch_bounds := Rect2(Vector2.ZERO, Vector2(view.size))
	var card := guide.get_node("Card") as Control
	var return_game := card.get_node("Return") as Button
	var bounds := return_game.get_global_rect()
	_expect(card.get_child_count() == 1 and return_game.accessibility_name == "返回游戏"
		and touch_bounds.encloses(bounds) and bounds.size.x >= 44 and bounds.size.y >= 44
		and is_equal_approx(bounds.size.x, rules.get_global_rect().size.x)
		and is_equal_approx(bounds.get_center().x, card.get_global_rect().get_center().x),
		"The guide has one bottom Return action, centered and as wide as the route rules button")
	_tap(view, start + Vector2(0, 24))
	_expect(guide.visible and not menu.visible and start.is_equal_approx(route.level_center(1)),
		"The guide must block clicks on the route")
	var center := card.get_global_rect().get_center()
	for p in pages:
		_expect(guide.current_page == p, "%s page %d must follow the swipe" % [key, p + 1])
		await _capture(view, key, "guide-%d" % (p + 1))
		_swipe(view, center + Vector2(55, 0), center - Vector2(55, 0))
	_expect(guide.current_page == pages - 1, "The last guide page must stay at the limit")
	_swipe(view, center - Vector2(52, 0), center + Vector2(52, 0), true)
	_expect(guide.current_page == pages - 2, "A touch swipe must page backwards once")
	boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
	_expect(not guide.visible and route.visible and not menu.visible and ambient.is_playing(),
		"System Back must close the guide and restore the original map")
	_press(view, route.get_node("Menu"))
	_press(view, rules)
	_expect(guide.current_page == 0, "Reopened guides must start from the first page")
	_press(view, return_game)
	_expect(not guide.visible and route.visible and start.is_equal_approx(route.level_center(1)),
		"Return to game must restore the same route without scrolling it")


func _swipe(view: Viewport, from: Vector2, to: Vector2, touch := false) -> void:
	if touch:
		for pressed in [true, false]:
			var tap := InputEventScreenTouch.new()
			tap.index = 1
			tap.pressed = pressed
			tap.position = from if pressed else to
			view.push_input(tap, true)
	else:
		HomeTest.mouse(view, from, true)
		var motion := InputEventMouseMotion.new()
		motion.position = to
		motion.button_mask = MOUSE_BUTTON_MASK_LEFT
		view.push_input(motion, true)
		HomeTest.mouse(view, to, false)


func _capture_three_digits(view: SubViewport, route: Control) -> void:
	# Isolated renderer fixture. The production catalog remains untouched.
	var sample: Array = []
	for index in range(1, 151):
		sample.append({"id": index, "checkpoint": index % 10 == 0})
	route.set("_levels", sample)
	if route.station_key == &"chart":
		route.set_chart_progress(PackedInt32Array([118]), PackedInt32Array(), 118)
	else:
		route.set_progress(PackedInt32Array(range(1, 118)), 0)
	route.fit(Rect2(Vector2.ZERO, view.size), 1.0)
	route.focus_current()
	_expect(route.level_state(118) == &"current" and route.level_state(120) == &"locked_checkpoint",
		"Long catalogs must still use the same state and scrolling machinery")


func _position_seam(view: SubViewport, route: Control, fraction: float, next: int) -> void:
	var period: float = route.get("_tile_height")
	var origin := floorf(route.get("_offset") / period)
	route._scroll_to((origin + next) * period - view.size.y * fraction)


func _tap(view: Viewport, point: Vector2) -> void:
	HomeTest.mouse(view, point, true)
	HomeTest.mouse(view, point, false)


func _press(view: Viewport, button: Control) -> void:
	_tap(view, button.get_global_rect().get_center())


func _wheel(view: Viewport, button: MouseButton) -> void:
	for pressed in [true, false]:
		var event := InputEventMouseButton.new()
		event.position = Vector2(91, 282)
		event.button_index = button
		event.pressed = pressed
		event.factor = 1000.0
		view.push_input(event, true)


func _capture(view: SubViewport, station: StringName, name: String) -> void:
	if _output.is_empty() or (_guides_only and not name.begins_with("guide-")):
		return
	await RenderingServer.frame_post_draw
	var image := view.get_texture().get_image()
	var path := _output.path_join("%s-%s-%d.png" % [station, name, view.size.x])
	_expect(image.get_size() == view.size and image.save_png(path) == OK, "Evidence must use the live viewport size")
