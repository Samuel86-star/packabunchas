extends SceneTree
## Run: godot --headless --path godot --script res://tests/home_skiff_test.gd
## Uses an isolated in-memory texture; no game saves or editor imports required.

var _failures := 0


func _initialize() -> void:
	call_deferred("_run")


func _check(condition: bool, message: String) -> void:
	if not condition:
		_failures += 1
		push_error(message)


func _run() -> void:
	var pixel := Image.create(1, 1, false, Image.FORMAT_RGBA8)
	pixel.fill(Color.WHITE)
	var texture := ImageTexture.create_from_image(pixel)
	var assets: Dictionary[String, Texture2D] = {}
	for key in ["cargo-skiff", "skiff-empty", "water-mask", "skiff-return-water"]:
		assets[key] = texture
	for skiff in [load("res://scenes/home/home_skiff.tscn").instantiate(), load("res://scenes/home/home_skiff.gd").new()]:
		root.add_child(skiff)
		skiff.configure(assets)
		# Authored source key poses, including third run and next 48-second group.
		for key in [
			[1.82, 259.1083, -840.8144, 1.0],
			[3.35, 314.1401, -833.9162, 1.0],
			[4.65, 365.3503, -832.3832, 1.0],
			[6.13, 422.6752, -842.3473, 1.0],
			[15.25, 595.41401, -915.92814, 1.0],
			[16.50, 554.14013, -862.27545, 0.98],
			[19.06, 490.70064, -772.5988, 0.83],
			[21.60, 387.51592, -689.05389, 0.67],
			[22.95, 360.0, -641.53293, 0.59],
			[35.35, 314.1401, -833.9162, 1.0],
			[51.35, 314.1401, -833.9162, 1.0],
		]:
			skiff.seek(key[0], false)
			_check(skiff.visible, "Expected skiff at %s s" % key[0])
			_check(absf(skiff.course_x - key[1]) < 0.002, "Course X at %s s" % key[0])
			_check(absf(skiff.course_y - key[2]) < 0.002, "Course Y at %s s" % key[0])
			_check(absf(skiff.course_scale - key[3]) < 0.0001, "Course scale at %s s" % key[0])
		for seconds in [0.0, 1.81, 10.75, 14.0, 24.651, 28.0, 31.99, 32.0, 48.0]:
			skiff.seek(seconds, false)
			_check(not skiff.visible, "Expected no moving skiff at %s s" % seconds)
		skiff.seek(7.0, true)
		_check(not skiff.visible, "Reduced motion keeps the original static hall")
		skiff.seek(15.999, false)
		var before := Vector2(skiff.course_x, skiff.course_y)
		skiff.seek(16.001, false)
		_check(before.distance_to(Vector2(skiff.course_x, skiff.course_y)) < 0.2, "Return must continue across the 16-second atmosphere loop")
		skiff.seek(19.06, false)
		var expected := Vector3(skiff.course_x, skiff.course_y, skiff.course_scale)
		skiff.seek(4.0, false)
		skiff.seek(19.06, false)
		_check(expected == Vector3(skiff.course_x, skiff.course_y, skiff.course_scale), "Seeking a prior pose must not depend on playback history")
		skiff.free()
	await preload("res://tests/home_mask_pixels.gd").check(self, "skiff", _check)
	if _failures == 0:
		print("HOME skiff passed: native key poses, 48s schedule, cross-loop continuity, reduced motion and deterministic seeking (scene and script APIs).")
	quit(0 if _failures == 0 else 1)
