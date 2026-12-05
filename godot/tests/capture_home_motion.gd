extends SceneTree

const BOOT := preload("res://app/boot.tscn")
const HOME := preload("res://scenes/home/home.tscn")
const JourneyTest := preload("res://tests/home_journey_boot_test.gd")
const InputTest := preload("res://tests/home_interaction_test.gd")
const SIZES := [Vector2i(320, 568), Vector2i(390, 844)]
const FPS := 24
const RIGHT := 332

var _destination: String
var _viewports: Array[SubViewport] = []
var _boots: Array[Control] = []


func _initialize() -> void:
	call_deferred("_record")


func _record() -> void:
	var args := OS.get_cmdline_user_args()
	if args.is_empty():
		push_error("Supply the absolute output directory and optional duration in seconds")
		quit(1)
		return
	_destination = args[0]
	if args.size() > 1 and args[1] == "journey":
		await _record_journey()
		return
	if args.size() > 1 and args[1] == "round2":
		await _record_round_two()
		return
	var duration := float(args[1]) if args.size() > 1 else 56.0
	if not duration > 0.0 or DirAccess.make_dir_recursive_absolute(_destination.path_join("frames")) != OK:
		push_error("Invalid duration or unwritable capture directory")
		quit(1)
		return
	for dimensions in SIZES:
		var view := SubViewport.new()
		view.size = dimensions
		view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
		root.add_child(view)
		var boot := BOOT.instantiate()
		JourneyTest.use_fixture(boot, "/tmp/packabunchas-motion-capture-%d-%d" % [OS.get_process_id(), dimensions.x])
		boot.meteor_seed = 7142
		view.add_child(boot)
		_viewports.append(view)
		_boots.append(boot)
	var deadline := Time.get_ticks_msec() + 16000
	for boot in _boots:
		while boot.phase_name() != "home":
			if boot.phase_name() == "failed" or Time.get_ticks_msec() >= deadline:
				push_error("Could not enter the real Home scene")
				quit(1)
				return
			await process_frame
		boot.get_node("Stage/HomeMotion").suspend(true)

	var sheet := Image.create_empty(RIGHT + 390, 844, false, Image.FORMAT_RGB8)
	sheet.fill(Color("#172935"))
	var end_frame := roundi(duration * FPS)
	for frame in range(end_frame + 1):
		var seconds := float(frame) / FPS
		for boot in _boots:
			boot.get_node("Stage/HomeMotion").seek(seconds)
		await RenderingServer.frame_post_draw
		if not _write_frame(sheet, frame):
			push_error("Could not write the actual Godot frame " + str(frame))
			quit(1)
			return
	print("CAPTURE PASS: ", end_frame + 1, " dual viewport frames at 24 fps")
	for view in _viewports:
		view.queue_free()
	await process_frame
	quit()


func _write_frame(sheet: Image, frame: int) -> bool:
	for index in SIZES.size():
		var image := _viewports[index].get_texture().get_image()
		if image.get_size() != SIZES[index]:
			return false
		image.convert(Image.FORMAT_RGB8)
		sheet.blit_rect(image, Rect2i(Vector2i.ZERO, image.get_size()), Vector2i(0 if index == 0 else RIGHT, 0))
	if frame in [0, 26, 63, 210, 306, 383, 385, 550, 576, 601, 767, 769, 1151, 1153, 1224, 1344]:
		if sheet.save_png(_destination.path_join("frame-%04d.png" % frame)) != OK:
			return false
	return sheet.save_jpg(_destination.path_join("frames/%04d.jpg" % frame), 0.91) == OK



func _record_round_two() -> void:
	if DirAccess.make_dir_recursive_absolute(_destination.path_join("reports")) != OK:
		_capture_error("Could not create the Round 2 measurement directory")
		return
	for dimensions in SIZES:
		var output := _destination.path_join("%dx%d" % [dimensions.x, dimensions.y])
		if DirAccess.make_dir_recursive_absolute(output) != OK:
			_capture_error("Could not create " + output)
			return
		var view := SubViewport.new()
		view.size = dimensions
		view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
		root.add_child(view)
		var boot := BOOT.instantiate()
		boot.preferences_path = ""
		boot.journey_save_path = ""
		boot.packing_save_path = ""
		boot.chart_save_dir = ""
		boot.bridge_save_path = ""
		boot.convoy_save_path = ""
		boot.signal_save_path = ""
		boot.meteor_seed = 7142
		view.add_child(boot)
		var deadline := Time.get_ticks_msec() + 12000
		while boot.phase_name() != "home":
			if boot.phase_name() == "failed" or Time.get_ticks_msec() >= deadline:
				_capture_error("Failed to enter the real Home")
				return
			await process_frame
		var home := boot.get_node("Stage/Home") as Control
		home.motion.suspend(true)
		home.set_journey({}, false)
		await _round_two_lights(view, home, output)
		for index in home.ROUTES.size():
			var station: StringName = home.ROUTES[index]
			if station in home.HIDDEN_ROUTES:
				continue
			home.set_journey({station: {"level": 21 if station != &"packing" else 30, "kind": "resume", "label": "续玩第 %d 关" % (21 if station != &"packing" else 30)}}, true)
			var surface: TextureRect = home.get("_plaque_surfaces")[index]
			var point: Vector2 = home.get_global_transform() * home.PLAQUES[index][2]
			await _detail_shot(view, output, "%s-rest" % station)
			InputTest.mouse(view, point, true)
			if not is_equal_approx(surface.scale.x, 0.97):
				_capture_error("Could not hold the real %s plaque" % station)
				return
			await _detail_shot(view, output, "%s-pressed" % station)
			var drag := InputEventMouseMotion.new()
			drag.button_mask = MOUSE_BUTTON_MASK_LEFT
			drag.position = home.get_global_transform() * Vector2(366, 111)
			view.push_input(drag, true)
			InputTest.mouse(view, drag.position, false)
			await create_timer(0.045).timeout
			if surface.scale.x <= 0.97 or surface.scale.x >= 1.0:
				_capture_error("Missed the rebound for %s" % station)
				return
			await _detail_shot(view, output, "%s-rebound" % station)
			await create_timer(0.15).timeout
		home.motion.set_reduced(true)
		home.set_journey({&"chart": {"level": 21, "kind": "resume", "label": "续玩第 21 关"}}, true)
		var point: Vector2 = home.get_global_transform() * home.PLAQUES[1][2]
		InputTest.mouse(view, point, true)
		await _detail_shot(view, output, "chart-reduced-pressed")
		home.set_interaction(false)
		view.queue_free()
		await process_frame
		print("ROUND 2 HOME CAPTURE ", dimensions, ": four rest/press/rebound states and two window samples")
	if not await _check_ink_clearance():
		return
	quit()


func _round_two_lights(view: SubViewport, home: Control, output: String) -> void:
	var windows: Node2D = home.motion.get_node("UpperWindows")
	for sample in [[0.0, "f0"], [4.0, "signal-peak"], [5.5, "chart-peak"], [8.0, "dark"], [48.0, "seam"]]:
		home.motion.seek(sample[0])
		await _detail_shot(view, output, "windows-" + sample[1])
		if sample[1].ends_with("peak"):
			var pane: ColorRect = windows.get_node("SignalWindow" if sample[1] == "signal-peak" else "ChartWindow")
			pane.hide()
			await _detail_shot(view, output, "windows-" + sample[1] + "-base")
			pane.show()
	home.motion.set_reduced(true)
	for sample in [[0.0, "f0"], [4.0, "signal"], [5.5, "chart"]]:
		home.motion.seek(sample[0])
		await _detail_shot(view, output, "windows-reduced-" + sample[1])
	home.motion.set_reduced(false)
	home.motion.seek(0.0)


func _detail_shot(view: SubViewport, target: String, name: String) -> void:
	await RenderingServer.frame_post_draw
	var frame := view.get_texture().get_image()
	if frame.get_size() != view.size or frame.save_png(target.path_join(name + ".png")) != OK:
		_capture_error("Could not write " + name)


func _check_ink_clearance() -> bool:
	# Capture the real title/arrow draw commands with a transparent background
	# so dark painted pixels can be measured apart from the brass face.
	var view := SubViewport.new()
	view.size = Vector2i(1440, 2560)
	view.transparent_bg = true
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(view)
	var home := HOME.instantiate() as Control
	view.add_child(home)
	home.scale = Vector2(2.0, 2.0)
	home.set_journey({}, false)
	home.get_node("Settings").hide()
	for surface: TextureRect in home.get("_plaque_surfaces"):
		surface.hide()
	await RenderingServer.frame_post_draw
	var ink := view.get_texture().get_image()
	for index in [0, 1]:
		var surface: TextureRect = home.get("_plaque_surfaces")[index]
		var source_names := ["star-letter", "star-chart"]
		var face := (load("res://assets/%s.png" % source_names[index]) as Texture2D).get_image()
		var bounds := Rect2i(Rect2(surface.position * 2.0, surface.size * 2.0)).grow(2)
		var count := 0
		var unsafe := 0
		for y in range(bounds.position.y, bounds.end.y):
			for x in range(bounds.position.x, bounds.end.x):
				if ink.get_pixel(x, y).a < 0.5:
					continue
				count += 1
				var point := (Vector2(x, y) + Vector2(0.5, 0.5)) * 0.5 - surface.position
				if not _fits_inner_face(face, point, surface.size):
					unsafe += 1
		var name: String = home.ROUTES[index]
		if ink.get_region(bounds).save_png(_destination.path_join("reports/%s-ink-mask-2x.png" % name)) != OK:
			_capture_error("Could not write the measured ink mask for " + name)
			return false
		if unsafe > 0 or count == 0:
			_capture_error("%s: %d/%d title and arrow pixels breach the 1 logical px inner face allowance" % [name, unsafe, count])
			return false
		print("PLAQUE CLEARANCE ", name, ": ", count, " ink pixels with >= 1 logical px to inner face")
	view.queue_free()
	await process_frame
	return true


func _fits_inner_face(face: Image, point: Vector2, layout: Vector2) -> bool:
	var source_size := Vector2(face.get_size())
	# Same inset contour as the palette shader, plus a one-unit geometric
	# margin sampled around the visible lettering, in actual layout space.
	var inset := 11.5 * 0.72
	for step in 8:
		var outer := Vector2.RIGHT.rotated(step * TAU / 8.0)
		var sample := (point + outer) / layout * source_size - Vector2(0.5, 0.5)
		for direction in [Vector2.LEFT, Vector2.RIGHT, Vector2.UP, Vector2.DOWN]:
			if _alpha_at(face, sample + direction * inset) < 0.97:
				return false
	return true


func _alpha_at(image: Image, point: Vector2) -> float:
	var index := Vector2i(point.floor())
	var portion := point - Vector2(index)
	var last := image.get_size() - Vector2i.ONE
	var first := index.clamp(Vector2i.ZERO, last)
	var second := (index + Vector2i.ONE).clamp(Vector2i.ZERO, last)
	var top := lerpf(image.get_pixel(first.x, first.y).a, image.get_pixel(second.x, first.y).a, portion.x)
	var bottom := lerpf(image.get_pixel(first.x, second.y).a, image.get_pixel(second.x, second.y).a, portion.x)
	return lerpf(top, bottom, portion.y)


func _capture_error(reason: String) -> void:
	push_error(reason)
	quit(1)


# Explicit presentation fixtures: real Boot and graphics, with isolated saves.
# Persistence and receipt delivery are covered by home_journey_boot_test.gd.
func _record_journey() -> void:
	var states := [
		{"name": "first-visit", "levels": {}, "recommended": true},
		{"name": "packing-only", "levels": {&"packing": 7}, "recommended": true},
		{"name": "multiple-stations", "levels": {&"signal": 8, &"chart": 7, &"packing": 7, &"convoy": 7}, "recommended": true},
		{"name": "packing-complete", "levels": {&"signal": 8, &"chart": 7, &"packing": -1, &"convoy": 7}, "recommended": false},
	]
	for dimensions in SIZES:
		var output := _destination.path_join("%dx%d" % [dimensions.x, dimensions.y])
		if DirAccess.make_dir_recursive_absolute(output) != OK:
			_capture_error("Could not create " + output)
			return
		var view := SubViewport.new()
		view.size = dimensions
		view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
		root.add_child(view)
		var boot := BOOT.instantiate()
		JourneyTest.use_fixture(boot, "/tmp/packabunchas-journey-capture-%d-%d" % [OS.get_process_id(), dimensions.x])
		boot.meteor_seed = 7142
		view.add_child(boot)
		var deadline := Time.get_ticks_msec() + 16000
		while boot.phase_name() != "home" or boot.get("_journey_summaries").size() != 5:
			if boot.phase_name() == "failed" or Time.get_ticks_msec() >= deadline:
				_capture_error("Could not finish the isolated five-station startup")
				return
			await process_frame
		var home := boot.get_node("Stage/Home") as Control
		home.motion.suspend(true)
		home.motion.seek(0.0)
		for state in states:
			var stations := {}
			for station in state.levels:
				var level: int = state.levels[station]
				stations[station] = {"level": maxi(level, 0),
					"kind": "complete" if level == -1 else "resume",
					"label": "已通关" if level == -1 else "续玩第 %d 关" % level}
			home.set_journey(stations, state.recommended)
			await _detail_shot(view, output, state.name)
			if home.packing_recommended != state.recommended:
				_capture_error("Journey fixture was overwritten: " + state.name)
				return
			for station in home.ROUTES:
				var expected: String = "" if station in home.HIDDEN_ROUTES else stations.get(station, {}).get("label", "")
				if home.station_tag_text(station) != expected:
					_capture_error("Wrong progress label for " + String(station))
					return
			if not await _check_hidden_bridge(view, home, output, state.name):
				return
		var all_stations := {}
		for station in home.ROUTES:
			all_stations[station] = {"level": 30, "kind": "resume", "label": "续玩第 30 关"}
		home.set_journey(all_stations, true)
		await _detail_shot(view, output, "all-progress")
		if not await _check_hidden_bridge(view, home, output, "all-progress"):
			return
		for state in [{"name": "bridge-resume", "kind": "resume", "label": "续玩第 30 关"},
				{"name": "bridge-complete", "kind": "complete", "label": "已通关"}]:
			home.set_journey({&"bridge": {"level": 30, "kind": state.kind, "label": state.label}}, true)
			await _detail_shot(view, output, state.name)
			if not await _check_hidden_bridge(view, home, output, state.name):
				return
		view.queue_free()
		await process_frame
		print("JOURNEY CAPTURE ", dimensions, ": four visible progress states, all-progress, hidden bridge resume/complete; isolated saves; presentation fixtures")
	quit()


func _check_hidden_bridge(view: SubViewport, home: Control, output: String, state: String) -> bool:
	var index: int = home.ROUTES.find(&"bridge")
	var surface: TextureRect = home.get("_plaque_surfaces")[index]
	var hit: Button = home.get("_station_hits")[index]
	if surface.visible or hit.visible or not hit.disabled or not home.station_tag_text(&"bridge").is_empty() or home.station_tag_bounds(&"bridge").has_area():
		_capture_error("Bridge presentation remains active in " + state)
		return false
	# Home owns only UI. Motion remains on its sibling at the same frozen time,
	# so this comparison detects any plaque, ink, fastener or tag on the bridge.
	var transform := home.get_global_transform()
	var plot: Rect2 = home.PLOT_BOUNDS[index]
	var start := Vector2i((transform * plot.position).floor())
	var end := Vector2i((transform * plot.end).ceil())
	var region := Rect2i(start, end - start)
	var actual := view.get_texture().get_image().get_region(region)
	home.hide()
	await RenderingServer.frame_post_draw
	var background := view.get_texture().get_image().get_region(region)
	home.show()
	await RenderingServer.frame_post_draw
	if actual.get_data() != background.get_data():
		_capture_error("Bridge differs from its unoverlaid background in " + state)
		return false
	if state == "first-visit" and background.save_png(output.path_join("bridge-background.png")) != OK:
		_capture_error("Could not save the bridge background comparison")
		return false
	print("BRIDGE BACKGROUND ", view.size, " ", state, ": ", region, " bit-identical at Home time 0")
	return true
