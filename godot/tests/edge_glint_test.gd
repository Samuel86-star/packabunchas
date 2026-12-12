extends SceneTree

const EdgeGlint := preload("res://shared/edge_glint.gd")
var failures: Array[String] = []


func check(ok: bool, message: String) -> void:
	if not ok:
		failures.append(message)


func _initialize() -> void:
	var canvas := Control.new()
	root.add_child(canvas)
	var convoy := EdgeGlint.new()
	var signal_glint := EdgeGlint.new()
	var button := Rect2(40, 600, 240, 48)
	convoy.rebuild(button)
	signal_glint.rebuild(button)
	convoy.paint(canvas, 0.0)
	var transparent := not convoy.colors.is_empty()
	for ink: Color in convoy.colors:
		transparent = transparent and is_zero_approx(ink.a)
	check(transparent, "The first frame starts transparent")
	convoy.paint(canvas, 1.15)
	var full_vertices := convoy.vertices.duplicate()
	var full_colors := convoy.colors.duplicate()
	signal_glint.paint(canvas, 1.15, 0.70)
	check(signal_glint.vertices == full_vertices, "Signal uses the same capsule rim and sweep geometry")
	var dimmed := true
	for index in full_colors.size():
		var expected: Color = full_colors[index]
		expected.a *= 0.70
		dimmed = dimmed and signal_glint.colors[index].is_equal_approx(expected)
	check(dimmed, "Signal reduces only alpha to seventy percent of Convoy")
	convoy.paint(canvas, 1.15 + EdgeGlint.PERIOD)
	var seamless := true
	for index in full_vertices.size():
		seamless = seamless and convoy.vertices[index].is_equal_approx(full_vertices[index])
	check(seamless, "The 4.6 second sweep returns to the same geometry without a resting phase")
	signal_glint.rebuild(Rect2(0, 0, 180, 48))
	signal_glint.paint(canvas, 2.3, 0.70)
	check(convoy.colors == full_colors, "Resizing or advancing another station cannot mutate Convoy colors")
	check(convoy.path[0].x > 40 and signal_glint.path[0].x < 40,
		"Each station owns its coordinate path independently")
	canvas.free()
	for failure in failures:
		printerr("FAIL: ", failure)
	if failures.is_empty():
		print("PASS shared edge glint: fade, identical rim, restrained alpha, seamless loop and independent instances")
	quit(0 if failures.is_empty() else 1)
