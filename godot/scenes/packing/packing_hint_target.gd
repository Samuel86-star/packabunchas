extends "res://shared/touch_target.gd"

# Only the paper itself extends the original key. The empty corners of the
# combined bounding box still belong to the board.
var _core := Rect2()
var _paper := Rect2()


func place(bounds: Rect2, minimum_hit_size := Vector2.ZERO) -> void:
	super.place(bounds, minimum_hit_size)
	_core = get_rect()
	_paper = Rect2()


func set_paper(box: Rect2) -> void:
	_paper = box.intersection(Rect2(Vector2(box.position.x, visual_bounds.position.y),
		Vector2(box.size.x, visual_bounds.size.y)))
	var bounds := _core.merge(_paper) if _paper.has_area() else _core
	position = bounds.position
	size = bounds.size


func _has_point(local: Vector2) -> bool:
	var at := local + position
	return _core.has_point(at) or (_paper.has_area() and _paper.has_point(at))


func _gui_input(event: InputEvent) -> void:
	if (event is InputEventScreenTouch or event is InputEventMouseButton) and not event.pressed:
		if is_pressed() and not _has_point(event.position):
			disabled = true
			disabled = false
	super._gui_input(event)
