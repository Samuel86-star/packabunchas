extends SceneTree

const BOOT := preload("res://app/boot.tscn")
const SIZES := [Vector2i(320, 568), Vector2i(390, 844), Vector2i(660, 1428)]
const ROUTES := [&"signal", &"chart", &"bridge", &"packing", &"convoy"]
const OPEN_SLOTS := [0, 1, 3, 4]
const SUBTITLES := {&"signal": "连卡读信", &"chart": "轻松拼画", &"packing": "巧思登船", &"convoy": "画轨发车"}
const BUILDINGS := [Vector2(115, 410), Vector2(584, 410), Vector2(320, 634), Vector2(147, 1003), Vector2(589, 1098)]
const PLAQUES := [Vector2(201, 348), Vector2(556, 345), Vector2(351, 570), Vector2(245, 850), Vector2(606, 952)]
var failures: Array[String] = []


func _initialize() -> void:
	call_deferred("_run")


func _expect(ok: bool, message: String) -> void:
	if not ok:
		failures.append(message)


func _wait_for_navigation(boot: Control) -> bool:
	var deadline := Time.get_ticks_msec() + 6000
	while boot.phase_name() != "home" or boot._route_transition != null:
		if Time.get_ticks_msec() >= deadline:
			return false
		await process_frame
	return true


func _open_from_home(view: Viewport, boot: Control, at: Vector2, station: StringName) -> void:
	mouse(view, at, false)
	# Convoy slices its save reads even with reduced motion. Back is deliberately
	# locked until the incoming map has taken over input.
	if station == &"convoy":
		_expect(await _wait_for_navigation(boot) and is_instance_valid(boot._station_route)
			and boot._station_route.station_key == station and boot._station_route.is_visible_in_tree(),
			"Convoy finishes sliced entry before testing Back")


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
		if not await _wait_for_navigation(boot):
			_expect(false, "Boot must reach Home")
			view.queue_free()
			continue
		var home := boot.get_node("Stage/Home") as Control
		var finished: Variant = home.get("finished_plates")
		_expect(finished is Array and finished.size() == home.ROUTES.size(), "Home supplies five offline-finished plaque textures")
		for index in [0, 1, 3, 4]:
			var material := home._plaque_surfaces[index].material as ShaderMaterial
			_expect(material != null and not material.shader.code.contains("EDGE_DIRECTIONS")
				and not material.shader.code.contains("for (int i = 0; i < 4; i++)")
				and material.get_shader_parameter(&"face_mask") != null,
				"Runtime plaque finish uses a baked face and no 12-sample bevel loop")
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
		var exposed: Array[StringName] = []
		for index in home.ROUTES.size():
			var target: Button = home._station_hits[index]
			if target.is_visible_in_tree() and not target.disabled:
				exposed.append(home.ROUTES[index])
		_expect(exposed == [&"signal", &"chart", &"packing", &"convoy"], "Home exposes exactly the four open stations")
		var bridge_slot: int = home.ROUTES.find(&"bridge")
		for label in ["续玩第 7 关", "已通关"]:
			home.set_journey({&"bridge": {"label": label}}, true)
			_expect(home.station_tag_text(&"bridge").is_empty() and not home.station_tag_bounds(&"bridge").has_area(),
				"Saved bridge progress has no visible or clickable tag")
			_expect(not home._plaque_surfaces[bridge_slot].visible and not home._station_hits[bridge_slot].visible
				and home._station_hits[bridge_slot].disabled, "The old plaque and its target stay hidden")
			for at in [BUILDINGS[bridge_slot], PLAQUES[bridge_slot], Vector2(351,528)]:
				mouse(view, canvas * at, true)
				_expect(not home._held[bridge_slot] and home._press_amounts[bridge_slot] == 0.0,
					"Pressing the stone bridge gives no plaque feedback")
				mouse(view, canvas * at, false)
				_expect(routes.is_empty() and home.is_visible_in_tree(), "The former bridge entrance is scenery")
		for index in OPEN_SLOTS:
			for at in [BUILDINGS[index], PLAQUES[index]]:
				var count := routes.size()
				mouse(view, canvas * at, true)
				_expect(routes.size() == count, "Press should wait for release")
				await _open_from_home(view, boot, canvas * at, ROUTES[index])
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
		for index in OPEN_SLOTS:
			expected.append_array([ROUTES[index], ROUTES[index]])
		_expect(routes == expected, "%s each building and plaque must request its own route" % dimensions)
		await _check_subtitles(view, boot, home, routes)
		home.set_journey({}, true)
		var start: Rect2 = home.recommendation_bounds()
		var ink: Rect2 = home.CanvasText.ink_bounds(home.badge_lettering, "推荐", int(home.TAG_FONT_SIZE * 2))
		_expect(home.recommendation_text() == "推荐" and home._reduced_feedback
			and home.PLOT_BOUNDS[home.PACKING].encloses(start) and ink.size.x * 0.5 + 14 <= start.size.x,
			"The short recommendation fits the pointed tip and margins even without motion")
		for at in [start.get_center(), Vector2(start.end.x - 3, start.get_center().y)]:
			var previous_count := routes.size()
			mouse(view, canvas * at, true)
			mouse(view, canvas * at, false)
			_expect(routes.size() == previous_count + 1 and routes.back() == &"packing"
				and boot.get_node("PackingRoute").is_visible_in_tree(), "The whole starting cue opens only the packing map")
			back(view)
		var before_cancel := routes.size()
		mouse(view, canvas * PLAQUES[3], true)
		var drag := InputEventMouseMotion.new()
		drag.position = canvas * Vector2(370, 110)
		drag.button_mask = MOUSE_BUTTON_MASK_LEFT
		view.push_input(drag, true)
		mouse(view, canvas * Vector2(370, 110), false)
		_expect(routes.size() == before_cancel, "Releasing outside must cancel the station press")
		var progress := {}
		for index in ROUTES.size():
			progress[ROUTES[index]] = {"label": "续玩第 %d 关" % (24 + index)}
		for index in OPEN_SLOTS:
			home.set_journey(progress, true)
			var tag: Rect2 = home.station_tag_bounds(ROUTES[index])
			if ROUTES[index] == &"packing":
				var recommendation: Rect2 = home.recommendation_bounds()
				_expect(home.recommendation_text() == "推荐" and home.PLOT_BOUNDS[index].encloses(recommendation)
					and not tag.intersects(recommendation),
					"The recommendation and packing progress fit beside their shared entrance")
			_expect(is_equal_approx(tag.size.y, 32.0) and absf(tag.get_center().x - home.PLAQUES[index][2].x) < 0.25,
				"%s tag must be 32 logical pixels high and centered on its plaque" % ROUTES[index])
			if ROUTES[index] in [&"chart", &"packing"]:
				_expect(tag.get_center().y < home.PLAQUES[index][2].y, "%s tag mounts above the plaque" % ROUTES[index])
			_expect(home.station_tag_text(ROUTES[index]) == progress[ROUTES[index]].label, "Resume copy must use native Chinese and the real level")
			_expect(home.PLOT_BOUNDS[index].encloses(tag), "%s tag must stay inside its existing station target" % ROUTES[index])
			for neighbor in ROUTES.size():
				if neighbor != index:
					_expect(not home.PLOT_BOUNDS[neighbor].intersects(tag), "Tag must not invade another entrance")
			var previous_count := routes.size()
			mouse(view, canvas * tag.get_center(), true)
			await _open_from_home(view, boot, canvas * tag.get_center(), ROUTES[index])
			_expect(routes.size() == previous_count + 1 and routes.back() == ROUTES[index], "Every visible tag must open its own existing station entrance")
			back(view)
		for index in OPEN_SLOTS:
			home.set_journey({ROUTES[index]: {"label": "已通关"}}, false)
			var tag: Rect2 = home.station_tag_bounds(ROUTES[index])
			_expect(home.station_tag_text(ROUTES[index]) == "已通关" and home.PLOT_BOUNDS[index].encloses(tag), "Completed badge remains on the existing plaque and hit area")
			for character in "已通关推荐从这开始":
				_expect(home.badge_lettering.has_char(character.unicode_at(0)), "Badge font contains " + character)
			var previous_count := routes.size()
			mouse(view, canvas * tag.get_center(), true)
			await _open_from_home(view, boot, canvas * tag.get_center(), ROUTES[index])
			_expect(routes.size() == previous_count + 1 and routes.back() == ROUTES[index], "Completed badge opens its own station for replay")
			back(view)
		home.set_journey({}, false)
		_expect(home.recommendation_text().is_empty() and not home.recommendation_bounds().has_area(),
			"Unverified progress suppresses the starting cue")
		for station in ROUTES:
			_expect(not home.station_tag_bounds(station).has_area() and home.station_tag_text(station).is_empty(), "Unverified station has no progress tag")
			_expect(home.station_subtitle_text(station).is_empty() and not home.station_subtitle_bounds(station).has_area(),
				"Unverified station has no subtitle")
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
		_check_disabled_press(home)
		home.motion.free()
		home.motion = null
		home.set_reduced_feedback(true)
		_check_reduced_without_motion(home)
		view.queue_free()
		await create_timer(0.15).timeout

	for failure in failures:
		print("FAIL: ", failure)
	if failures.is_empty():
		print("PASS: three sizes, completion badges, centered tags, 21px upper plaques, fixed-hit press/rebound, reduced feedback and settings")
	quit(0 if failures.is_empty() else 1)



func _check_subtitles(view: Viewport, boot: Control, home: Control, routes: Array[StringName]) -> void:
	var journey := preload("res://app/home_journey.gd").new("")
	var summaries := {}
	for station in ROUTES:
		summaries[station] = journey.scan_station(station, "")
	var canvas := home.get_global_transform()
	for count in [0, 1, 2, 4]:
		for index in count:
			var key: StringName = [&"packing", &"convoy", &"signal", &"chart"][index]
			summaries[key].cleared_count = 3 if index == 0 else summaries[key].available_count
			summaries[key].next = 4 if index == 0 else 0
		var state := journey.resolve(summaries)
		home.set_journey(state.stations, state.recommended, state.unplayed)
		var visible := 0
		for index in ROUTES.size():
			var station: StringName = ROUTES[index]
			var bounds: Rect2 = home.station_subtitle_bounds(station)
			var surface: TextureRect = home._plaque_surfaces[index]
			var original: Rect2 = home.PLAQUES[index][1]
			if not bounds.has_area():
				_expect(surface.position == original.position and home.station_subtitle_text(station).is_empty(),
					"Progress and scenery retain the original plaque position")
				if station != &"bridge":
					_expect(home.station_tag_text(station) == ("续玩第 4 关" if station == &"packing" else "已通关"),
						"Progress replaces the subtitle in the same update")
				continue
			visible += 1
			_expect(SUBTITLES.get(station, "") == home.station_subtitle_text(station) and not home.station_tag_bounds(station).has_area(),
				"Only the four exact subtitles may appear, never together with a progress tag")
			_expect(surface.position == original.position + Vector2.UP * 32 and home.PLOT_BOUNDS[index].encloses(bounds)
				and absf(bounds.get_center().x - PLAQUES[index].x) < 1.0 and bounds.position.y > home._plaque_center(index).y,
				"Subtitle is centered under its lifted plaque within the original station target")
			var scale_x: float = home.CanvasText.physical_transform(home).get_scale().x
			var ink: Rect2 = home.CanvasText.ink_bounds(home.badge_lettering, SUBTITLES[station], roundi(home.SUBTITLE_FONT_SIZE * scale_x))
			_expect(ink.size.x / scale_x + 12 <= bounds.size.x and ink.size.y / scale_x + 4 <= bounds.size.y,
				"Real subtitle glyphs fit within the bronze edge")
			for character in SUBTITLES[station]:
				_expect(home.badge_lettering.has_char(character.unicode_at(0)), "Subtitle font contains " + character)
			if count == 0:
				for point in [bounds.get_center(), Vector2(bounds.end.x - 4, bounds.get_center().y)]:
					var previous_count := routes.size()
					mouse(view, canvas * point, true)
					await _open_from_home(view, boot, canvas * point, station)
					_expect(routes.size() == previous_count + 1 and routes.back() == station, "Subtitle opens its existing station")
					back(view)
		_expect(visible == 4 - count, "C10 subtitle count follows independently confirmed station progress")
		_expect(home.recommendation_text() == "推荐" and home.recommendation_bounds().position.y == (800 if count == 0 else 832),
			"Recommendation stays beside the packing plaque with and without its subtitle")


func _check_press(view: Viewport, home: Control) -> void:
	home.motion.set_reduced(false)
	var canvas := home.get_global_transform()
	for index in OPEN_SLOTS:
		home.set_journey({ROUTES[index]: {"label": "续玩第 21 关"}}, true)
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


func _check_disabled_press(home: Control) -> void:
	home.set_reduced_feedback(false)
	for index in OPEN_SLOTS:
		for rebound in [false, true]:
			home.set_interaction(true)
			home._set_station_press(index, true)
			if rebound:
				home._set_station_press(index, false)
				_expect(home._rebounds[index] != null, "Release starts the real rebound")
			home.set_interaction(false)
			_expect(home._plaque_surfaces[index].scale == Vector2.ONE and home._rebounds[index] == null
				and not home._held[index] and home._press_amounts[index] == 0.0,
				"Disabling a held or rebounding plaque resets immediately")
	home.set_interaction(true)
	_expect(home._station_hits[home.ROUTES.find(&"bridge")].disabled,
		"Restoring interaction keeps the closed route disabled")


func _check_reduced_without_motion(home: Control) -> void:
	_expect(not is_instance_valid(home.motion), "Reduced-feedback fixture has no motion node")
	for index in OPEN_SLOTS:
		home._set_station_press(index, true)
		_expect(home._plaque_surfaces[index].scale == Vector2.ONE and home._press_amounts[index] == 1.0,
			"Without motion, reduced feedback changes color without scaling")
		home._set_station_press(index, false)
		_expect(home._plaque_surfaces[index].scale == Vector2.ONE and home._rebounds[index] == null
			and home._press_amounts[index] == 0.0, "Without motion, reduced release creates no Tween")
