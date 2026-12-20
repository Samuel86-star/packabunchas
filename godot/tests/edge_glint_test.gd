extends SceneTree

const EdgeGlint := preload("res://shared/edge_glint.gd")
const SignalView := preload("res://scenes/star-letter-weaving/signal_board_view.gd")
var failures: Array[String] = []


func check(ok: bool, message: String) -> void:
	if not ok:
		failures.append(message)


func _check_feathered(canvas: Control, glint: EdgeGlint) -> void:
	glint.paint(canvas, 0.0)
	var transparent := not glint.colors.is_empty()
	for ink in glint.colors:
		transparent = transparent and is_zero_approx(ink.a)
	check(transparent, "The letter starts with a transparent rim")
	# Seven samples across the rim, with a warm white peak near the leading end.
	var stride := 7
	if glint.colors.size() != (EdgeGlint.FEATHER_STEPS + 1) * stride:
		check(false, "The letter action must use the feathered sweep")
		return
	var peak := 101 * stride + 3
	glint.paint(canvas, 0.175)
	check(is_equal_approx(glint.colors[peak].a, 0.5), "The letter fades in over 0.35 seconds")
	glint.paint(canvas, 1.15)
	check(glint.colors[peak].is_equal_approx(Color("#fffceb")), "The letter head reaches full warm white")
	var tail := glint.colors[60 * stride + 3]
	check(tail.is_equal_approx(Color("#f7b548", tail.a)) and tail.a > 0.0 and tail.a < 1.0,
		"The trailing gold fades below the head")
	var feathered := true
	for row in range(EdgeGlint.FEATHER_STEPS + 1):
		var base := row * stride
		feathered = feathered and glint.colors[base].a == 0.0 and glint.colors[base + stride - 1].a == 0.0
	for column in stride:
		feathered = feathered and glint.colors[column].a == 0.0 and glint.colors[-1 - column].a == 0.0
	check(feathered, "Both sides and both ends of the letter sweep reach transparency")
	for direction in [-1, 1]:
		check(is_equal_approx(glint.colors[peak + direction].a, 0.90)
			and is_equal_approx(glint.colors[peak + direction * 2].a, 0.31)
			and is_equal_approx(glint.vertices[peak].distance_to(glint.vertices[peak + direction * 3]), 3.1),
			"The letter feathers symmetrically across the brass rim")
	var vertices := glint.vertices.duplicate()
	var colors := glint.colors.duplicate()
	glint.paint(canvas, 1.15 + 4.6)
	check(glint.vertices == vertices and glint.colors == colors,
		"The letter loops after 4.6 seconds without repeating the fade")
	glint.rebuild(Rect2(0, 0, 206, 44))
	glint.paint(canvas, 2.3)
	check(glint.vertices[peak].distance_to(Vector2(187.5, 41.6)) < 0.5,
		"The head follows the resized bottom-right turn at half a lap")
	glint.paint(canvas, 0.0)
	check(is_zero_approx(glint.colors[peak].a), "Restarting the letter clears the previous peak")


func _initialize() -> void:
	var canvas := Control.new()
	root.add_child(canvas)
	var convoy := EdgeGlint.new()
	var letter := SignalView.LetterReturnGlint.new()
	var signal_glint := letter.edge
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
	check(full_colors.size() == 48 * 6 and is_equal_approx(full_colors[24 * 6].a, 0.88),
		"Convoy retains its 48-segment sweep and original peak")
	convoy.paint(canvas, 1.15 + EdgeGlint.PERIOD)
	var seamless := true
	for index in full_vertices.size():
		seamless = seamless and convoy.vertices[index].is_equal_approx(full_vertices[index])
	check(seamless, "The 4.6 second sweep returns to the same geometry without a resting phase")
	_check_feathered(canvas, signal_glint)
	check(convoy.colors == full_colors and convoy.vertices == full_vertices,
		"Resizing or advancing another station cannot mutate Convoy's sweep")
	check(convoy.path[0].x > 40 and signal_glint.path[0].x < 40,
		"Each station owns its coordinate path independently")
	var chart := EdgeGlint.new()
	chart.rebuild(button)
	chart.rebuild(button, 10.0)
	check(is_equal_approx(chart.path[0].x, button.position.x + 10.0)
		and chart.path[0].y == button.position.y + 2.0,
		"The leather button follows its tighter corners even when the outer size is unchanged")
	var right_edge := 0
	for point in chart.path:
		if is_equal_approx(point.x, button.end.x - 2.0):
			right_edge += 1
	check(right_edge > 20, "The leather sweep follows the straight vertical rim between corners")
	letter.free()
	canvas.free()
	for failure in failures:
		printerr("FAIL: ", failure)
	if failures.is_empty():
		print("PASS shared edge glint: fade, feathered letter, original rim, seamless loops and independent instances")
	quit(0 if failures.is_empty() else 1)
