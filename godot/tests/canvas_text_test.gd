extends SceneTree

const CanvasText := preload("res://shared/canvas_text.gd")
var failures := 0


func _initialize() -> void:
	var font := load("res://assets/star-journal.ttf") as Font
	var expected := font.get_string_size("航线缓存", HORIZONTAL_ALIGNMENT_LEFT, -1, 34).x / 2.0
	_check(is_equal_approx(CanvasText.width(font, "航线缓存", 17, 2), expected), "Cached width preserves font metrics")
	_check(CanvasText.ink_bounds(font, "航线缓存", 34) == CanvasText.ink_bounds(font, "航线缓存", 34),
		"Cached ink bounds are stable")
	for index in 600:
		CanvasText.width(font, "唯一文本%d" % index, 17, 2)
	_check(CanvasText._cache.size() <= 512, "Cache must clear at 512 entries instead of growing without bound")
	CanvasText._cache.clear()
	print("CANVAS_TEXT_CACHE_", "PASS" if failures == 0 else "FAIL")
	quit(0 if failures == 0 else 1)


func _check(ok: bool, message: String) -> void:
	if not ok:
		failures += 1
		push_error(message)
