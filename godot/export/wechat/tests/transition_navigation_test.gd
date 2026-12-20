extends SceneTree
## Runs in the disposable WeChat transition fixture project, where res://wechat exists.

const Transition := preload("res://wechat/transition.gd")
const Nav := preload("res://shared/route_nav_keys.gd")

var failures: Array[String] = []
var capture_dir := ""


func _initialize() -> void:
	call_deferred("_run")


func check(value: bool, message: String) -> void:
	if not value:
		failures.append(message)
		printerr("FAIL: ", message)


func _run() -> void:
	for argument in OS.get_cmdline_user_args():
		if argument.begins_with("--capture-dir="):
			capture_dir = argument.trim_prefix("--capture-dir=")
	for dimensions in [Vector2i(320, 568), Vector2i(390, 844)]:
		for with_capsule in [false, true]:
			var host := SubViewport.new()
			host.size = dimensions
			host.render_target_update_mode = SubViewport.UPDATE_ALWAYS
			root.add_child(host)
			var transition := Transition.new()
			host.add_child(transition)
			transition.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
			var capsule := Rect2(dimensions.x - 93, 24 if dimensions.x == 320 else 60, 86, 32) if with_capsule else Rect2()
			transition.set_native_capsule(capsule)
			transition.begin("正在前往 · 船舱拼装", true)
			await process_frame
			await process_frame
			check(transition.size == Vector2(dimensions), "Travel cover fills the test viewport")
			var targets: Array[Button] = [transition._back, transition._settings]
			var visuals: Array[Rect2] = []
			var hits: Array[Rect2] = []
			for index in targets.size():
				var target := targets[index]
				var parent := target.get_parent() as CanvasItem
				var transform := parent.get_global_transform_with_canvas()
				var visual_local := Nav.visual_rect(target)
				var visual := Rect2(transform * visual_local.position, transform.basis_xform(visual_local.size).abs())
				var hit_local := target.get_rect()
				var hit := Rect2(transform * hit_local.position, transform.basis_xform(hit_local.size).abs())
				visuals.append(visual)
				hits.append(hit)
				var expected_center := Vector2(38.0 + index * 50.0, capsule.get_center().y if with_capsule else 28.0)
				check(_near(visual.size, Vector2.ONE * 37.0), "%s capsule=%s visual %d" % [dimensions, with_capsule, index])
				check(_near(hit.size, Vector2.ONE * 44.0), "%s capsule=%s hit %d" % [dimensions, with_capsule, index])
				check(visual.get_center().distance_to(expected_center) < 0.5, "%s capsule=%s center %d" % [dimensions, with_capsule, index])
				check(hit.position.y >= -0.01, "%s capsule=%s hit stays below raw top" % [dimensions, with_capsule])
			check(absf(visuals[1].get_center().distance_to(visuals[0].get_center()) - 50.0) < 0.5, "Transition center spacing is 50px")
			check(not hits[0].intersects(hits[1]), "Transition touch targets do not overlap")
			var title: Rect2 = transition._title_rect(1.0)
			for visual in visuals:
				check(not visual.intersects(title), "%s capsule=%s navigation clears the title plaque" % [dimensions, with_capsule])
			if not capture_dir.is_empty() and DisplayServer.get_name() != "headless":
				RenderingServer.force_draw(false)
				RenderingServer.force_sync()
				var image := host.get_texture().get_image()
				var directory := capture_dir.path_join("%s-%dx%d" % ["capsule" if with_capsule else "native", dimensions.x, dimensions.y])
				DirAccess.make_dir_recursive_absolute(directory)
				check(image != null and image.save_png(directory.path_join("wechat-transition.png")) == OK, "Capture transition")
			host.queue_free()
			await process_frame
	await _check_status_bar_capsule()
	await create_timer(0.2).timeout
	if failures.is_empty():
		print("PASS: WeChat transition navigation at 320/390 with and without capsule")
	quit(int(not failures.is_empty()))


func _check_status_bar_capsule() -> void:
	# DevTools 402×874 reports a capsule centered at y=26 above safeArea.top=54.
	WechatPlatform.fixture_window = {
		"windowWidth": 402, "windowHeight": 874, "safeArea": {"top": 54},
		"adjustedSafeArea": {"left": 0, "top": 54, "width": 402, "height": 786},
		"menuButtonRect": {"left": 304, "top": 10, "right": 392, "bottom": 42},
	}
	var host := SubViewport.new()
	host.size = Vector2i(402, 874)
	root.add_child(host)
	var transition := Transition.new()
	host.add_child(transition)
	transition.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	transition.begin("正在前往 · 船舱拼装", true)
	await process_frame
	var actions: Array[String] = []
	transition.settings_requested.connect(func(): actions.append("settings"))
	transition.cancel_accepted.connect(func(): actions.append("back"))
	for key in [transition._settings, transition._back]:
		var icon := Nav.visual_rect(key)
		check(key.get_rect().position.y >= 54 and key.get_rect().encloses(icon), "Visible key fits its safe touch target")
		for pressed in [true, false]:
			var touch := InputEventScreenTouch.new()
			touch.position = icon.get_center()
			touch.pressed = pressed
			host.push_input(touch, true)
	check(actions == ["settings", "back"], "Tapping each painted icon triggers its own action once")
	host.queue_free()
	WechatPlatform.fixture_window = {}
	await process_frame


func _near(actual: Vector2, expected: Vector2) -> bool:
	return absf(actual.x - expected.x) < 0.5 and absf(actual.y - expected.y) < 0.5
