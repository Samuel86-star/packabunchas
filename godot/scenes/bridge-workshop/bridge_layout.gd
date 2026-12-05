extends RefCounted

const SMALL := Vector2(320,568)
const LARGE := Vector2(390,844)
const HINT_PLAQUE_GAP := 6.0
const TRACK_RISE := 2.5
const TRACK_LABEL_OFFSET := 14.5


static func build(view: Vector2, safe_bottom: float) -> Dictionary:
	var compact := view == SMALL
	var lift := maxf(0.0,safe_bottom-30.0) if not compact else 0.0
	var release := 34.0 - maxf(safe_bottom, 0.0) if compact else 0.0
	var shift := Vector2(0, release)
	var inset := 12.0 if compact else 20.0
	var content := Rect2(inset,0.0,view.x-2.0*inset,0.0)
	var tray := _row(content,373+release,106) if compact else _row(content,600,146-lift)
	var plaque_size := Vector2(112,16) if compact else Vector2(138,20)
	var tray_mid := tray.get_center()
	var slots: Array[Rect2] = []
	var tools: Array[Rect2] = []
	for index in 3:
		var center := tray_mid + Vector2((index-1)*(68.0 if compact else 96.0),0)
		var grab := Vector2(56,44) if compact else Vector2(78,65)
		if compact:
			center.y = 412+release
		slots.append(Rect2(center - grab / 2, grab))
		tools.append(Rect2(Vector2(20.0 + index * 96.0,486)+shift,Vector2(88,47)) if compact
			else Rect2(28.0 + index * 114.0,761-lift,106,53))
	return {
		"view":view, "compact":compact, "safe_bottom":safe_bottom,
		"nav":Vector2(31,26) if compact else Vector2(35,49),
		"goal":_row(content,50,46) if compact else _row(content,80,64),
		"well":_row(content,104,216+release*0.65) if compact else _row(content,155,377),
		"field":Rect2(46,156,228,119+release*0.45) if compact else Rect2(54,226,282,235),
		"track":Rect2(106,103,108,44) if compact else Rect2(126,170,138,44),
		"down":Rect2(131,275+release*0.65,44,44) if compact else Rect2(166,477,44,44),
		"up":Rect2(183,275+release*0.65,44,44) if compact else Rect2(222,477,44,44),
		"feedback":_row(content,321+release,29) if compact else _row(content,534,43),
		"tray":tray,
		"tray_body_y":413+release if compact else tray_mid.y,
		"plaque":Rect2(Vector2(tray_mid.x,tray.position.y)-plaque_size/2,plaque_size),
		"rotate_y":459+release if compact else 732-lift,
		"rotate_d":28 if compact else 32,
		"bar":_row(content,482+release,52) if compact else _row(content,756-lift,58),
		"slots":slots, "tools":tools,
		"receipt":Rect2(Vector2(22,363)+shift,Vector2(276,84)) if compact else Rect2(34,596,322,107),
		"return":Rect2(Vector2(57,468)+shift,Vector2(206,46)) if compact else Rect2(75,730,240,48),
		"skip":Rect2(Vector2(104,489)+shift,Vector2(112,44)) if compact else Rect2(135,765-lift,120,44),
	}

static func _row(content: Rect2, y: float, height: float) -> Rect2:
	return Rect2(content.position.x,y,content.size.x,height)


static func tray_paper(layout: Dictionary) -> Rect2:
	# Fully open alpha on the center axes of the 700 x 236 stitched frame.
	var tray: Rect2 = layout.tray
	var inset := tray.size * Vector2(26.0/700.0,18.0/236.0)
	return tray.grow_individual(-inset.x,-inset.y,-inset.x,-inset.y)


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
