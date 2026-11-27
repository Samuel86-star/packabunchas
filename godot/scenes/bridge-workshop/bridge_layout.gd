extends RefCounted

const SMALL := Vector2(320,568)
const LARGE := Vector2(390,844)
const HINT_PLAQUE_GAP := 6.0
const TRACK_RISE := 2.5
const TRACK_LABEL_OFFSET := 14.5


static func build(view: Vector2, safe_bottom: float) -> Dictionary:
	var compact := view == SMALL
	var release := 34.0 - clampf(safe_bottom, 0.0, 34.0) if compact else 0.0
	var shift := Vector2(0, release)
	var inset := 12.0 if compact else 20.0
	var content := Rect2(inset,0.0,view.x-2.0*inset,0.0)
	var slots: Array[Rect2] = []
	var tools: Array[Rect2] = []
	for index in 3:
		var center := Vector2(80.0 + index * 76.0, 413) + shift if compact else Vector2(99.0 + index * 96.0, 667)
		var grab := Vector2(65, 32) if compact else Vector2(78, 65)
		slots.append(Rect2(center - grab / 2, grab))
		tools.append(Rect2(Vector2(20.0 + index * 96.0,489)+shift,Vector2(88,44)) if compact
			else Rect2(28.0 + index * 114.0,766,106,48))
	return {
		"view":view, "compact":compact, "safe_bottom":safe_bottom,
		"nav":Vector2(31,26) if compact else Vector2(35,49),
		"goal":_row(content,50,46) if compact else _row(content,80,64),
		"well":_row(content,104,231+release*0.65) if compact else _row(content,155,384),
		"field":Rect2(46,165,228,119+release*0.45) if compact else Rect2(54,226,282,235),
		"track":Rect2(106,103,108,44) if compact else Rect2(126,170,138,44),
		"down":Rect2(131,286+release*0.65,44,44) if compact else Rect2(166,481,44,44),
		"up":Rect2(183,286+release*0.65,44,44) if compact else Rect2(222,481,44,44),
		"feedback":_row(content,343+release,31) if compact else _row(content,550,43),
		"tray":_row(content,399+release,67) if compact else _row(content,619,117),
		"plaque":Rect2(Vector2(104,390)+shift,Vector2(112,16)) if compact else Rect2(126,610,138,20),
		"rotate_y":459+release if compact else 732,
		"rotate_d":28 if compact else 32,
		"bar":_row(content,482+release,52) if compact else _row(content,756,58),
		"slots":slots, "tools":tools,
		"receipt":Rect2(Vector2(22,363)+shift,Vector2(276,84)) if compact else Rect2(34,596,322,107),
		"return":Rect2(Vector2(57,468)+shift,Vector2(206,46)) if compact else Rect2(75,730,240,48),
		"skip":Rect2(Vector2(104,489)+shift,Vector2(112,44)) if compact else Rect2(135,765,120,44),
	}

static func _row(content: Rect2, y: float, height: float) -> Rect2:
	return Rect2(content.position.x,y,content.size.x,height)


static func well_rim(layout: Dictionary) -> float:
	return 8.0 if layout.compact else 10.0


static func well_rail(layout: Dictionary) -> Rect2:
	var box: Rect2 = layout.well
	# The centerline of the stroke is inset so its outermost edge ends
	# on the common container axis. The established y geometry is retained.
	var half := well_rim(layout)/2.0
	return box.grow_individual(-half,0.0,-half,0.0)


static func instrument_width(layout: Dictionary) -> float:
	return 169.0 if layout.compact else 201.0


static func route_badge_area(layout: Dictionary) -> Rect2:
	var rail := well_rail(layout)
	var inset := well_rim(layout)/2.0+8.0
	var shoulder := 37.0 if layout.compact else 55.0
	return rail.grow_individual(-inset,-(shoulder+inset),-inset,-inset)
