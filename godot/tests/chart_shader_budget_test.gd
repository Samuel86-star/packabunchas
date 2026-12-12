extends SceneTree

var failures := 0


func _initialize() -> void:
	for path in ["res://scenes/star-chart-puzzle/chart_weld.gdshader", "res://scenes/star-chart-puzzle/chart_well.gdshader"]:
		var shader := load(path) as Shader
		_check(shader != null, "Shader loads: " + path)
		if shader != null:
			shader.get_shader_uniform_list()
	var weld := _read("res://scenes/star-chart-puzzle/chart_weld.gdshader")
	var well := _read("res://scenes/star-chart-puzzle/chart_well.gdshader")
	var theatre := _read("res://scenes/star-chart-puzzle/chart_theatre.gdshader")
	_check(not weld.contains("hint_screen_texture") and not weld.contains("SCREEN_UV"), "Weld must not read the screen")
	_check(well.count("texture(") == 1, "Well uses one texture sample per pixel")
	_check(theatre.count("length(offset)") == 1, "Theatre stars reuse their radial distance")
	print("CHART_SHADER_BUDGET_", "PASS" if failures == 0 else "FAIL")
	quit(0 if failures == 0 else 1)


func _read(path: String) -> String:
	var file := FileAccess.open(path, FileAccess.READ)
	return file.get_as_text() if file != null else ""


func _check(ok: bool, message: String) -> void:
	if not ok:
		failures += 1
		push_error(message)
