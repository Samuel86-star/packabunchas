extends SceneTree

const AudioTest := preload("res://tests/audio_test_support.gd")

const BOOT := preload("res://app/boot.tscn")
var failures: Array[String] = []


func _initialize() -> void:
	call_deferred("_run")


func _check_layout(gear: TextureRect, expected: float, dimensions: Vector2i) -> void:
	var transform := gear.get_global_transform()
	var origin := transform * Vector2.ZERO
	var far_edge := transform * gear.size
	if absf(far_edge.x - origin.x - expected) > 0.1 or absf(far_edge.y - origin.y - expected) > 0.1:
		failures.append("%s settings artwork is %.2f px wide, expected %.2f" % [dimensions, far_edge.x - origin.x, expected])
	if origin.x < 12.0 or origin.y < 10.0:
		failures.append("%s settings artwork lost its inset" % dimensions)


func _run() -> void:
	var view := SubViewport.new()
	view.size = Vector2i(320, 568)
	root.add_child(view)
	var boot := BOOT.instantiate()
	boot.reduced_motion = true
	boot.journey_save_path = ""
	boot.preferences_path = ""
	view.add_child(boot)
	var deadline := Time.get_ticks_msec() + 6000
	while boot.phase_name() != "home":
		if Time.get_ticks_msec() >= deadline:
			push_error("The main scene did not reach Home")
			quit(1)
			return
		await process_frame
	var gear: TextureRect = boot.get_node("Stage/Home/Settings")
	_check_layout(gear, 37.0, view.size)
	view.size = Vector2i(390, 844)
	await process_frame
	_check_layout(gear, 37.0, view.size)
	view.size = Vector2i(660, 1428)
	await process_frame
	_check_layout(gear, 37.0 * 660.0 / 390.0, view.size)
	if not await AudioTest.free_and_wait(view):
		failures.append("The mixer must release Home music after the layout check")
	for failure in failures:
		print("FAIL: ", failure)
	if failures.is_empty():
		print("PASS: settings artwork keeps its minimum on both phones and grows on the desktop preview")
	quit(0 if failures.is_empty() else 1)
