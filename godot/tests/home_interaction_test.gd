extends SceneTree

const BOOT := preload("res://app/boot.tscn")
const SIZES := [Vector2i(320, 568), Vector2i(390, 844)]
const ROUTES := [&"signal", &"chart", &"bridge", &"packing", &"convoy"]
const BUILDINGS := [Vector2(115, 410), Vector2(584, 410), Vector2(320, 634), Vector2(147, 1003), Vector2(589, 1098)]
const PLAQUES := [Vector2(201, 348), Vector2(556, 345), Vector2(351, 570), Vector2(245, 850), Vector2(606, 952)]
var failures: Array[String] = []


func _initialize() -> void:
	call_deferred("_run")


func _expect(ok: bool, message: String) -> void:
	if not ok:
		failures.append(message)


func _wait_for_home(boot: Control) -> bool:
	var deadline := Time.get_ticks_msec() + 6000
	while boot.phase_name() != "home":
		if Time.get_ticks_msec() >= deadline:
			return false
		await process_frame
	return true


static func mouse(view: Viewport, at: Vector2, pressed: bool) -> void:
	var event := InputEventMouseButton.new()
	event.position = at
	event.button_index = MOUSE_BUTTON_LEFT
	event.pressed = pressed
	view.push_input(event, true)


static func back(view: Viewport) -> void:
	var event := InputEventAction.new()
	event.action = &"ui_cancel"
	event.pressed = true
	view.push_input(event, true)


func _run() -> void:
	for dimensions in SIZES:
		var view := SubViewport.new()
		view.size = dimensions
		root.add_child(view)
		var boot := BOOT.instantiate()
		boot.reduced_motion = true
		boot.preferences_path = ""
		boot.journey_save_path = ""
		boot.packing_save_path = ""
		boot.signal_save_path = ""
		boot.chart_save_dir = ""
		boot.bridge_save_path = ""
		boot.convoy_save_path = ""
		view.add_child(boot)
		if not await _wait_for_home(boot):
			_expect(false, "Boot must reach Home")
			view.queue_free()
			continue
		var home := boot.get_node("Stage/Home") as Control
		if not home.has_signal("station_requested") or not home.has_signal("settings_requested"):
			_expect(false, "Home must expose real station and settings inputs")
			view.queue_free()
			await process_frame
			continue
		_expect(home.PLAQUES[0][3] == 21 and home.PLAQUES[1][3] == 21, "Both upper plaques must use 21 logical pixel type")
		var routes: Array[StringName] = []
		home.connect("station_requested", func(route: StringName): routes.append(route))
		var canvas := home.get_global_transform()
		var panel := boot.get_node("SettingsPanel") as Control
		for index in ROUTES.size():
			for at in [BUILDINGS[index], PLAQUES[index]]:
				mouse(view, canvas * at, true)
				_expect(routes.size() == index * 2 + int(at == PLAQUES[index]), "Press should wait for release")
				mouse(view, canvas * at, false)
				if ROUTES[index] == &"packing":
					var route_page := boot.get_node_or_null("PackingRoute") as Control
					_expect(route_page != null and route_page.visible and not panel.visible,
						"Packing should open its own route")
				else:
					var route_page := boot.get_node_or_null("StationRoute") as Control
					_expect(route_page != null and route_page.visible and route_page.station_key == ROUTES[index] and not panel.visible,
						"Each other station should open its own route")
				back(view)
		var expected: Array[StringName] = []
		for route in ROUTES:
			expected.append_array([route, route])
		_expect(routes == expected, "%s each building and plaque must request its own route" % dimensions)
		home.set_focus(&"packing", 0)
		var tag_center: Vector2 = home.focus_tag_bounds().get_center()
		mouse(view, canvas * tag_center, true)
		mouse(view, canvas * tag_center, false)
		_expect(routes.size() == 11 and routes.back() == &"packing", "Recommendation must use the packing entrance")
		back(view)
		mouse(view, canvas * PLAQUES[3], true)
		var drag := InputEventMouseMotion.new()
		drag.position = canvas * Vector2(370, 110)
		drag.button_mask = MOUSE_BUTTON_MASK_LEFT
		view.push_input(drag, true)
		mouse(view, canvas * Vector2(370, 110), false)
		_expect(routes.size() == 11, "Releasing outside must cancel the station press")
		for index in ROUTES.size():
			home.set_focus(ROUTES[index], 24)
			var tag: Rect2 = home.focus_tag_bounds()
			_expect(is_equal_approx(tag.size.y, 32.0) and absf(tag.get_center().x - home.PLAQUES[index][2].x) < 0.25,
				"%s tag must be 32 logical pixels high and centered on its plaque" % ROUTES[index])
			if ROUTES[index] in [&"chart", &"packing"]:
				_expect(tag.get_center().y < home.PLAQUES[index][2].y, "%s tag mounts above the plaque" % ROUTES[index])
			_expect(home.focus_tag_text() == "续玩第 24 关", "Resume copy must use native Chinese and the real level")
			_expect(home.PLOT_BOUNDS[index].encloses(tag), "%s tag must stay inside its existing station target" % ROUTES[index])
			for neighbor in ROUTES.size():
				if neighbor != index:
					_expect(not home.PLOT_BOUNDS[neighbor].intersects(tag), "Tag must not invade another entrance")
			mouse(view, canvas * tag.get_center(), true)
			mouse(view, canvas * tag.get_center(), false)
			_expect(routes.size() == 12 + index and routes.back() == ROUTES[index], "Every visible tag must open its own existing station entrance")
			back(view)
		home.set_focus(&"", 0)
		_expect(not home.focus_tag_bounds().has_area() and home.focus_tag_text().is_empty(), "No reachable continuation must allow a tag-free lobby")
		var hit := home.get_node("SettingsHit") as Control
		var rect := hit.get_global_rect()
		_expect(rect.size.x >= 43.99 and rect.size.y >= 43.99, "%s settings touch area must be at least 44 × 44" % dimensions)
		var settings_hits: Array[bool] = []
		home.connect("settings_requested", func(): settings_hits.append(true))
		mouse(view, rect.position + Vector2(1, 1), true)
		mouse(view, rect.position + Vector2(1, 1), false)
		_expect(settings_hits.size() == 1, "Invisible padding should allow opening settings beside the artwork")
		boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
		await _check_press(view, home)
		view.queue_free()
		await create_timer(0.15).timeout

	for failure in failures:
		print("FAIL: ", failure)
	if failures.is_empty():
		print("PASS: both sizes, centered tags, 21px upper plaques, fixed-hit press/rebound, reduced feedback and settings")
	quit(0 if failures.is_empty() else 1)



func _check_press(view: Viewport, home: Control) -> void:
	home.motion.set_reduced(false)
	var canvas := home.get_global_transform()
	for index in ROUTES.size():
		home.set_focus(ROUTES[index], 21)
		var target: Button = home.get("_station_hits")[index]
		var surface: TextureRect = home.get("_plaque_surfaces")[index]
		var hit := target.get_global_rect()
		mouse(view, canvas * PLAQUES[index], true)
		_expect(is_equal_approx(surface.scale.x, 0.97), "%s presses to 0.97" % ROUTES[index])
		_expect((surface.material as ShaderMaterial).get_shader_parameter(&"press") == 1.0,
			"%s has a warm active plate finish" % ROUTES[index])
		_expect(hit == target.get_global_rect(), "The visual scale never scales the hit area")
		var drag := InputEventMouseMotion.new()
		drag.button_mask = MOUSE_BUTTON_MASK_LEFT
		drag.position = canvas * Vector2(365, 117)
		view.push_input(drag, true)
		await create_timer(0.045).timeout
		_expect(surface.scale.x > 0.97 and surface.scale.x < 1.0, "%s rebounds on drag-out" % ROUTES[index])
		mouse(view, drag.position, false)
		await create_timer(0.16).timeout
		_expect(surface.scale.is_equal_approx(Vector2.ONE) and hit == target.get_global_rect(), "A cancelled press resets its art and keeps its hitbox")
	home.motion.set_reduced(true)
	var reduced_surface: TextureRect = home.get("_plaque_surfaces")[0]
	mouse(view, canvas * PLAQUES[0], true)
	_expect(reduced_surface.scale.is_equal_approx(Vector2.ONE)
		and (reduced_surface.material as ShaderMaterial).get_shader_parameter(&"press") == 1.0,
		"Reduced motion keeps the static warm color with no size change")
	var drag := InputEventMouseMotion.new()
	drag.button_mask = MOUSE_BUTTON_MASK_LEFT
	drag.position = canvas * Vector2(365, 117)
	view.push_input(drag, true)
	mouse(view, drag.position, false)
	_expect(reduced_surface.scale.is_equal_approx(Vector2.ONE), "There is no reduced-motion rebound")
