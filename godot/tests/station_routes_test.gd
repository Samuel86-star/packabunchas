extends SceneTree

const Boot := preload("res://app/boot.tscn")
const HomeTest := preload("res://tests/home_interaction_test.gd")
const STATIONS := [
	[&"bridge", Vector2.ZERO, "bridge", 30],
	[&"signal", Vector2(201, 348), "signal", 30],
	[&"chart", Vector2(556, 345), "jigsaw", 30],
	[&"convoy", Vector2(606, 952), "convoy", 60],
]
const LobbyTest := preload("res://tests/lobby_navigation_test.gd")

class BadgeProbe:
	extends "res://scenes/route/station_route.gd"
	var radii: Array[float] = []
	func _glow(at: Vector2, radius: float, intensity: float) -> void:
		if at == Vector2.ZERO:
			radii.append(radius)
		super._glow(at, radius, intensity)
	func _draw() -> void:
		radii.clear()
		_draw_badge(1, Vector2(size.x * 0.5, 180.0 * _unit))
		_draw_badge(2, Vector2(size.x * 0.5, 300.0 * _unit))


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
	for pixels in [Vector2i(320, 568), Vector2i(390, 844), Vector2i(430, 932)]:
		await _check_view(pixels)
	await _check_chart_album_entry()
	await _check_badge_scale()
	for failure in _failures:
		print("FAIL: ", failure)
	if _failures.is_empty():
		print("PASS: Five shared guides plus four station catalogs, 52 px targets, scrolling and reduced motion on three sizes")
	quit(0 if _failures.is_empty() else 1)


func _check_view(pixels: Vector2i) -> void:
	var view := SubViewport.new()
	view.size = pixels
	if not _output.is_empty():
		view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(view)
	var boot := Boot.instantiate()
	var fixture_dir := "/tmp/station-route-check-%d-%d" % [OS.get_process_id(), pixels.x]
	DirAccess.make_dir_recursive_absolute(fixture_dir)
	var fixture := fixture_dir.path_join("preferences.cfg")
	boot.journey_save_path = ""
	boot.preferences_path = fixture
	boot.packing_save_path = fixture + ".packing"
	boot.chart_save_dir = ""
	boot.bridge_save_path = ""
	boot.convoy_save_path = ""
	boot.signal_save_path = fixture_dir.path_join("signal.cfg")
	view.add_child(boot)
	boot.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	var deadline := Time.get_ticks_msec() + 15000
	while boot.phase_name() != "home" and Time.get_ticks_msec() < deadline:
		boot.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
		await process_frame
	if boot.phase_name() == "home":
		var home := boot.get_node("Stage/Home") as Control
		_tap(view, home.get_global_transform() * Vector2(245, 850))
		await LobbyTest.wait_for_route(boot)
		var packing := boot.get_node("PackingRoute") as Control
		await _capture(view, &"packing", "fresh")
		await _capture_final(view, packing, &"packing")
		packing.set_progress(PackedInt32Array(), 0)
		packing.focus_current()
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
	DirAccess.remove_absolute(fixture_dir.path_join("signal.cfg"))


func _check_station(view: SubViewport, boot: Control, spec: Array) -> void:
	var key: StringName = spec[0]
	var home := boot.get_node("Stage/Home") as Control
	boot.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	if key == &"bridge":
		# Retained catalog coverage uses the existing internal entry, not a Home target.
		_expect(boot._enter_station(key), "Hidden bridge fixture opens its retained route")
	else:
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
	_expect(ambient.is_playing() and route._focus_motion.is_playing() and not route.wechat_has_motion(),
		"%s visible route plays both tracks at idle pacing" % key)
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
	_check_canceled_press(view, route, requested)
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

	var sample_current := 4
	var sample_previous := 3
	var sample_complete := PackedInt32Array(range(1, 4))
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

	var start: Vector2 = Vector2(view.size) * 0.5
	var old_offset: float = route._offset
	var expected_offset := clampf(old_offset - 66.0, route._min_offset, route._max_offset)
	HomeTest.mouse(view, start, true)
	_expect(route.wechat_has_motion(), "%s reduced motion still supports responsive scrolling" % key)
	var motion := InputEventMouseMotion.new()
	motion.position = start + Vector2(0, 66)
	motion.button_mask = MOUSE_BUTTON_MASK_LEFT
	view.push_input(motion, true)
	HomeTest.mouse(view, motion.position, false)
	_expect(requested == [1] and is_equal_approx(route._offset, expected_offset), "%s dragging must scroll without selecting" % key)
	_wheel(view, MOUSE_BUTTON_WHEEL_UP)
	_expect(absf(route.level_center(spec[3]).y - 148.0 * float(route._unit)) < 1.0, "%s highest badge must settle below navigation" % key)
	_wheel(view, MOUSE_BUTTON_WHEEL_DOWN)
	_expect(is_equal_approx(route._offset, route._max_offset) and route.level_center(1).y <= view.size.y - 63.0 * float(route._unit), "%s lowest badge must remain entirely tappable" % key)
	await _capture_final(view, route, key)
	_capture_three_digits(view, route)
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

	await _capture(view, key, "large-catalog")
	_position_seam(view, route, 0.24, 1)
	await _capture(view, key, "seam-upper")
	_position_seam(view, route, 0.68, 2)
	await _capture(view, key, "seam-lower")
	if key == &"chart":
		_check_chart_batches(boot, route)
	boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
	await LobbyTest.wait_for_route(boot)
	_expect(home.is_visible_in_tree() and boot.get_node_or_null("StationRoute") == null, "%s OS Back should return to the original home" % key)


func _check_chart_batches(boot: Control, route: Control) -> void:
	var catalog: JSON = load("res://assets/stations/chart.tres")
	var puzzles: Dictionary = load("res://assets/chart-play/catalog.tres").data.puzzles
	var available := PackedInt32Array(range(1, 31))
	route.load_station(&"chart", catalog)
	route.fit(route._safe, route._unit)
	route.set_chart_progress(available, PackedInt32Array(), 0)
	route.focus_current()
	_expect(route.level_count() == 30 and puzzles.size() == 30 and route.level_state(1) == &"current"
		and route._hit_level(route.level_center(1)) == 1, "Production chart first focus and hit")
	var checkpoints: Array[int] = []
	for id in range(1, 31):
		var node: Dictionary = catalog.data.levels[id - 1]
		var puzzle: Dictionary = puzzles["J%02d" % id]
		_expect(node.id == id and route.level_key(id) == "jigsaw:%02d" % id
			and node.title == puzzle.title and node.chapter == (id - 1) / 6 + 1,
			"Chart route and production puzzle agree at " + str(id))
		if node.checkpoint:
			checkpoints.append(id)
		if id > 1:
			var state: StringName = &"locked_checkpoint" if id % 6 == 0 else &"locked"
			_expect(route.level_state(id) == state, "Production chart chapter boundary at " + str(id))
	_expect(checkpoints == [6, 12, 18, 24, 30], "Five actual chapter-end checkpoints")
	for cleared in [PackedInt32Array(range(1, 30)), available]:
		route.set_chart_progress(available, cleared, 30)
		route.focus_current()
		_expect(route._current == (0 if cleared.size() == 30 else 30)
			and route._hit_level(route.level_center(30)) == 30, "Production chart final focus and hit")
	var focus: Vector2 = route.level_center(30)
	for invalid in [-1, 0, 31, 99]:
		route.level_requested.emit(invalid)
		_expect(route.level_state(invalid) == &"unavailable" and route.is_visible_in_tree()
			and not boot._modal_open and route.level_center(30) == focus
			and not boot._board_visible(boot._chart_board), "Production chart rejects " + str(invalid))


func _capture_final(view: SubViewport, route: Control, key: StringName) -> void:
	route.set_progress(PackedInt32Array(range(1, 15)), 0)
	route.focus_current()
	_expect(route._hit_level(route.level_center(15)) == 15, "%s middle badge hit" % key)
	await _capture(view, key, "middle")
	var last := 60 if key == &"convoy" else 30
	route.set_progress(PackedInt32Array(range(1, last + 1)), 0)
	route.focus_current()
	var y: float = route.level_center(last).y
	_expect(route._levels.size() == last and route._current == 0 and route.level_state(last) == &"complete"
		and route.level_state(last + 1) == &"unavailable" and y >= 0 and y < view.size.y,
		"%s final focus stays on its actual final node without a phantom successor" % key)
	await _capture(view, key, "final")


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
	var turns: Array[int] = []
	var player := boot.get_node("HomeClick") as AudioStreamPlayer
	var on_turn := func():
		turns.append(guide.current_page)
		if boot._preferences.enabled(&"sound"):
			_expect(player.playing and player.stream.resource_path.ends_with("chart_page.wav")
				and player.bus == &"SFX" and is_equal_approx(player.volume_db, -3.0),
				"Guide page turns use the dedicated shared page stream at -3 dB")
		else:
			_expect(not player.playing, "Muted guide page turns do not start a player")
	guide.page_turned.connect(on_turn)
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
	var center := card.get_global_rect().get_center()
	_tap(view, center)
	_expect(guide.visible and not menu.visible and start.is_equal_approx(route.level_center(1)),
		"Tapping the illustration keeps the guide open and the route in place")
	var badge_point := start + Vector2(0, 24)
	_tap(view, badge_point)
	_expect(guide.visible == card.get_global_rect().has_point(badge_point) and route.visible
		and not menu.visible and start.is_equal_approx(route.level_center(1)),
		"The guide consumes the tap above the first level, including when the badge is in the dimmed margin")
	if not guide.visible and route.visible:
		_press(view, route.get_node("Menu"))
		_press(view, rules)
	_swipe(view, center, center + Vector2(10, 0))
	_swipe(view, center, center + Vector2(0, 70))
	for touch in [false, true]:
		_cancel_guide_swipe(view, center + Vector2(55, 0), center - Vector2(55, 0), touch)
	_expect(guide.current_page == 0 and turns.is_empty(), "Short, vertical and canceled guide swipes remain silent")
	player.stop()
	boot._toggle_preference(&"sound")
	_swipe(view, center + Vector2(55, 0), center - Vector2(55, 0))
	_swipe(view, center - Vector2(55, 0), center + Vector2(55, 0))
	_expect(guide.current_page == 0 and turns.size() == 2, "Muted paging remains functional in both directions")
	boot._toggle_preference(&"sound")
	turns.clear()
	for p in pages:
		_expect(guide.current_page == p, "%s page %d must follow the swipe" % [key, p + 1])
		await _capture(view, key, "guide-%d" % (p + 1))
		_swipe(view, center + Vector2(55, 0), center - Vector2(55, 0))
	_expect(guide.current_page == pages - 1 and turns.size() == pages - 1,
		"Each actual next page emits one dedicated cue; the end limit stays silent")
	_swipe(view, center - Vector2(52, 0), center + Vector2(52, 0), true)
	_expect(guide.current_page == pages - 2 and turns.size() == pages, "A touch swipe pages backwards with one dedicated cue")
	boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
	_expect(not guide.visible and route.visible and not menu.visible and ambient.is_playing(),
		"System Back must close the guide and restore the original map")
	_press(view, route.get_node("Menu"))
	_press(view, rules)
	_expect(guide.current_page == 0 and turns.size() == pages, "Reopened guides reset silently to the first page")
	_press(view, return_game)
	_expect(not guide.visible and route.visible and start.is_equal_approx(route.level_center(1)),
		"Return to game must restore the same route without scrolling it")
	_expect(player.playing and player.stream.resource_path.ends_with("chart_select.wav"),
		"Returning from the guide restores the generic click stream")
	var map_gear := route.get_node("Menu") as Button
	var outside := map_gear.get_global_rect().get_center()
	_expect(not card.get_global_rect().has_point(outside), "The map gear is under the guide backdrop")
	for touch in [false, true]:
		_press(view, map_gear)
		_press(view, rules)
		_cancel_guide_swipe(view, outside, outside, touch)
		_swipe(view, outside, outside + Vector2(36, 0), touch)
		_swipe(view, outside, center, touch)
		_expect(guide.visible and guide.current_page == 0, "Cancelled touches and backdrop drags keep the page open")
		_swipe(view, outside, outside, touch)
		_expect(not guide.visible and not menu.visible and not boot._modal_open and route.visible
			and start.is_equal_approx(route.level_center(1)) and ambient.is_playing(),
			"%s backdrop tap restores the same map without reopening its gear" % key)
		if guide.visible:
			_press(view, return_game)
	guide.page_turned.disconnect(on_turn)


func _cancel_guide_swipe(view: Viewport, from: Vector2, to: Vector2, touch: bool) -> void:
	if touch:
		var down := InputEventScreenTouch.new()
		down.index = 1
		down.pressed = true
		down.position = from
		view.push_input(down, true)
		var canceled := InputEventScreenTouch.new()
		canceled.index = 1
		canceled.position = to
		canceled.canceled = true
		view.push_input(canceled, true)
	else:
		HomeTest.mouse(view, from, true)
		var canceled := InputEventMouseButton.new()
		canceled.button_index = MOUSE_BUTTON_LEFT
		canceled.position = to
		canceled.canceled = true
		view.push_input(canceled, true)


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


func _check_canceled_press(view: Viewport, route: Control, requested: Array[int]) -> void:
	for moved in [false, true]:
		route.focus_current()
		var start: Vector2 = route.level_center(1)
		HomeTest.mouse(view, start, true)
		_expect(route.wechat_has_motion() and not route._focus_motion.is_playing(),
			"Pressing a badge switches to interaction pacing and pauses its sweep")
		var end := start
		if moved:
			end += Vector2(0, 30)
			var drag := InputEventMouseMotion.new()
			drag.position = end
			drag.velocity = Vector2(0, 400)
			drag.button_mask = MOUSE_BUTTON_MASK_LEFT
			view.push_input(drag, true)
		var canceled := InputEventMouseButton.new()
		canceled.button_index = MOUSE_BUTTON_LEFT
		canceled.position = end
		canceled.canceled = true
		view.push_input(canceled, true)
		_expect(requested.is_empty() and not route._tracking and not route._dragging and route._coast == null
			and route._pressed_id == 0, "Canceled route press/drag must neither enter nor coast")
		# Moving the first badge down 30 px clips its action tag at the bottom.
		_expect(route._focus_motion.is_playing() == (not moved) and route._berth_motion.is_playing()
			and not route.wechat_has_motion(), "Cancel restores idle lighting and only sweeps a fully visible badge")
	route.focus_current()


func _check_badge_scale() -> void:
	for width in [390, 720]:
		var view := SubViewport.new()
		view.size = Vector2i(width, roundi(width * 844.0 / 390.0))
		view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
		root.add_child(view)
		var route = load("res://scenes/route/station_route.tscn").instantiate()
		var title: Font = route.title_font
		var body: Font = route.body_font
		route.set_script(BadgeProbe)
		route.title_font = title
		route.body_font = body
		view.add_child(route)
		for station in [&"signal", &"convoy"]:
			var catalog := load("res://assets/stations/%s.tres" % station) as JSON
			route.load_station(station, catalog)
			route.fit(Rect2(Vector2.ZERO, Vector2(view.size)), width / 390.0)
			route.set_progress(PackedInt32Array([1]), 0)
			route._convoy_return_id = 1
			route._signal_return_id = 1
			route._return_clear_glow = 1.0
			route._return_arrival_glow = 1.0
			route.queue_redraw()
			await process_frame
			await process_frame
			var expected: Array = [42.0, 38.0] if station == &"signal" else [41.0, 43.0]
			_expect(route.radii == expected,
				"%s at %d px keeps glow/badge proportions in the actual local draw space: %s" % [station, width, route.radii])
			await _capture(view, station, "badge-scale")
		view.queue_free()
		await process_frame


func _check_chart_album_entry() -> void:
	for pixels in [Vector2i(320, 568), Vector2i(390, 844), Vector2i(660, 1428)]:
		var view := SubViewport.new()
		view.size = pixels
		view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
		root.add_child(view)
		var route := load("res://scenes/route/station_route.tscn").instantiate() as Control
		view.add_child(route)
		var catalog: JSON = load("res://assets/stations/chart.tres")
		route.load_station(&"chart", catalog)
		var unit := maxf(1.0, pixels.x / 390.0)
		var safe := Rect2(Vector2(0, 24), Vector2(pixels.x, pixels.y - 44))
		route.fit(safe, unit)
		route.set_chart_progress(PackedInt32Array(range(1, 31)), PackedInt32Array(range(1, 12)), 12)
		route.open(true)
		route.set_active(true)
		var entry := route.get_node("ChartAlbumEntry") as Button
		var initial := entry.get_rect()
		var capsule := Rect2(pixels.x - 90, 24, 78, 32)
		route.set_album_capsule(capsule)
		_expect(safe.encloses(initial) and initial.size.x / unit >= 44 and initial.size.y / unit >= 44
			and is_equal_approx(initial.position.x, safe.position.x + 12 * unit)
			and is_equal_approx(initial.end.y, safe.end.y - 20 * unit)
			and not initial.intersects(capsule), "Chart keepsake respects touch and safe-area margins at %d" % pixels.x)
		_expect(route.album_entry_label() == "画册 11/30" and entry.accessibility_name == "画册 11/30",
			"Chart keepsake reads confirmed progress instead of baked-in copy")
		_expect(route._album_picture.resource_path == "res://assets/chart-play/j11.png",
			"A resumed J12 cannot replace the last confirmed painting J11")
		for step in 61:
			route._scroll_to(lerpf(route._min_offset, route._max_offset, step / 60.0))
			_expect(entry.get_rect() == initial, "Chart keepsake does not jump while scrolling")
			for id in range(1, 31):
				var center: Vector2 = route.level_center(id)
				var badge := Rect2(center - Vector2(34, 34) * unit, Vector2(68, 84) * unit)
				_expect(not initial.intersects(badge), "Chart keepsake clears badge and action tag across the full scroll range")
			if step in [0, 30, 60]:
				await _capture(view, &"chart", "album-entry-scroll-%d" % step)
		route.focus_current()
		await _capture(view, &"chart", "album-entry-eleven")
		var opened: Array[bool] = []
		route.album_requested.connect(func(): opened.append(true))
		route.set_reduced_motion(false)
		HomeTest.mouse(view, initial.get_center(), true)
		_expect(entry.button_pressed, "Chart keepsake enters its visible pressed state")
		route._album_tween.custom_step(0.030)
		_expect(route._album_pressure > 0 and route._album_pressure < 1 and route.wechat_has_motion(),
			"The stack is still moving halfway through the 60 ms press")
		route._album_tween.custom_step(0.031)
		_expect(is_equal_approx(route._album_pressure, 1), "The stack settles within 60 ms")
		await _capture(view, &"chart", "album-entry-pressed")
		HomeTest.mouse(view, initial.get_center(), false)
		_expect(opened.size() == 1 and not route._tracking, "Chart keepsake opens once without dragging the map")
		route._album_tween.custom_step(0.045)
		_expect(route._album_pressure > 0 and route._album_pressure < 1, "Release returns gently through 90 ms")
		route._album_tween.custom_step(0.046)
		_expect(is_zero_approx(route._album_pressure) and entry.get_rect() == initial, "Release restores the stack without moving its hit area")
		route.set_reduced_motion(true)
		HomeTest.mouse(view, initial.get_center(), true)
		_expect(route._album_tween == null and route._album_pressure == 1, "Reduced motion supplies immediate stationary ink feedback")
		HomeTest.mouse(view, initial.get_center(), false)
		_expect(route._album_pressure == 0 and opened.size() == 2, "Reduced motion keeps release and activation immediate")
		route.set_active(false)
		_press(view, entry)
		_expect(opened.size() == 2, "Inactive chart route cannot open the album")
		route.set_active(true)
		route.set_chart_progress(PackedInt32Array(range(1, 31)), PackedInt32Array(), 0)
		_expect(route.album_entry_label() == "画册 0/30" and route._album_picture == null,
			"Empty collection drops its former texture and shows the parchment cover")
		route.set_chart_progress(PackedInt32Array(range(1, 31)), PackedInt32Array(range(1, 31)), 0)
		_expect(route.album_entry_label() == "画册 30/30", "Chart keepsake refreshes a full collection")
		for key in [&"signal", &"bridge", &"convoy"]:
			route.load_station(key, load("res://assets/stations/%s.tres" % key))
			_expect(not route.has_node("ChartAlbumEntry"), "Other station navigation stays unchanged")
		view.queue_free()
		await process_frame
