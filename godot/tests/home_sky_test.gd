extends SceneTree

const HomeSky = preload("res://scenes/home/home_sky.gd")
var failures: Array[String] = []

class PolygonErrors extends Logger:
	var count := 0
	var lock := Mutex.new()
	func _log_error(_function: String, _file: String, _line: int, code: String,
			rationale: String, _editor_notify: bool, _error_type: int, _backtraces: Array[ScriptBacktrace]) -> void:
		if "triangulation failed" in code + rationale:
			lock.lock()
			count += 1
			lock.unlock()
	func total() -> int:
		lock.lock()
		var value := count
		lock.unlock()
		return value

func _initialize() -> void:
	call_deferred("_run")

func _check(ok: bool, message: String) -> void:
	if not ok:
		failures.append(message)

func _run() -> void:
	_check(HomeSky.cloud_poses_at(0).is_empty(), "opening frame contains no clouds")
	var entering: Array[Dictionary] = HomeSky.cloud_poses_at(0.001)
	_check(entering.size() == 1 and entering[0].position.x < -90, "first cloud enters from outside the left edge")
	var before: Array[Dictionary] = HomeSky.cloud_poses_at(31.999)
	var after: Array[Dictionary] = HomeSky.cloud_poses_at(32.001)
	for cloud in before:
		var preserved := false
		for next in after:
			if next.size == cloud.size and next.position.x > cloud.position.x and next.position.x - cloud.position.x < 0.1:
				preserved = true
		_check(preserved, "older cloud continues right across the 32-second boundary")
	# Numeric fixtures from the approved JS sampler with seed 7142.
	var one: Array[Dictionary] = HomeSky.meteors_at(1.0, 7142)
	_check(one.size() == 1, "first meteor launch matches the approved group")
	_check(one[0].position.distance_to(Vector2(550.6561766774428, 119.25491462299834)) < 0.001, "seeded meteor position matches JS")
	_check(absf(one[0].tail - 100.31163104228912) < 0.001, "tail cannot exceed traveled distance")
	var two: Array[Dictionary] = HomeSky.meteors_at(1.8, 7142)
	_check(two.size() == 2 and two[1].position.distance_to(Vector2(550.5404443777655, 178.4997735430635)) < 0.001, "second meteor launches with the original stagger")
	var upper: Dictionary = HomeSky.upper_meteor_at(9.0, 7142)
	_check(upper.position.distance_to(Vector2(498.0063788483252, 7.96539975653036)) < 0.001, "upper meteor crosses the core seam along its original trajectory")
	for group in 128:
		_check(HomeSky.meteors_at(group * 4.0 + 3.99, 7142).is_empty(), "all trails expire before the next group")
		for offset in [0.0, 0.7, 1.4, 2.1, 2.8]:
			var events: Array[Dictionary] = HomeSky.meteors_at(group * 4.0 + offset, 7142)
			_check(events.size() <= 3, "no group exceeds three meteors")
			_check(events == HomeSky.meteors_at(group * 4.0 + offset, 7142), "seek is deterministic")
	var image := Image.create(2, 2, false, Image.FORMAT_RGBA8)
	image.fill(Color.WHITE)
	var texture := ImageTexture.create_from_image(image)
	var assets: Dictionary[String, Texture2D] = {"sky-opening": texture, "cloud-opening": texture, "sky-extension-opening": texture}
	for index in 4:
		assets["cloud-%d" % (index + 1)] = texture
	var sky := HomeSky.new()
	sky.mask_shader = load("res://scenes/home/home_sky.gdshader")
	root.add_child(sky)
	sky.configure(assets, 7142)
	_check(sky.get("_accent_outline") is PackedVector2Array and sky.get("_accent_outline").size() == 24,
		"Accent-star geometry is built once instead of during every redraw")
	_check(sky.get("_cloud_bands") is Array and sky.get("_cloud_bands").size() == HomeSky.CLOUD_BANDS.size(),
		"Cloud geometry is cached per configured layer")
	sky.seek(9.0, true)
	for layer in sky.get_children():
		_check(not layer.visible, "reduced motion removes stars, meteors and clouds")
	sky.seek(9.0, false)
	for layer in sky.get_children():
		_check(layer.visible, "normal motion restores all available layers")
	# The old general polygon path fails at these exact, deterministic launch
	# frames in the official native engine too (tails 0.0140 and 0.00745 px).
	# Observe actual CanvasItem submissions, not a second geometry implementation.
	var polygon_errors := PolygonErrors.new()
	OS.add_logger(polygon_errors)
	sky.configure(assets, 123456789)
	for seconds in [0.0, 1.0, 8.1, 9.0, 32.0, 33.3, 100.0 / 3.0, 33.35, 48.48, 48.5, 48.52, 64.0]:
		sky.seek(seconds)
		await process_frame
		await process_frame
	OS.remove_logger(polygon_errors)
	_check(polygon_errors.total() == 0, "tiny launch tails render without polygon triangulation failures")
	await process_frame
	sky.free()
	await preload("res://tests/home_mask_pixels.gd").check(self, "sky", _check)
	if failures.is_empty():
		print("PASS: sky timing, continuous cloud entry, seeded meteor parity, upper seam and reduced motion")
	else:
		for failure in failures:
			push_error(failure)
	quit(0 if failures.is_empty() else 1)
