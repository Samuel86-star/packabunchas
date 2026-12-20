extends Control

const CanvasText := preload("res://shared/canvas_text.gd")

signal dismiss_requested
signal page_turned

const TouchTarget := preload("res://shared/touch_target.gd")
const PaperDialog := preload("res://shared/paper_dialog.gd")
const JOURNAL := preload("res://assets/star-journal.ttf")
const DISPLAY := preload("res://assets/storybook-display.ttf")
const TEAL := Color("#315d52")
const MUTED := Color("#76563d")
const NO_POINTER := -2
const BACKDROP_TAP_SLOP := 8.0
const PAGES := {
	&"packing": [["拖伙伴进舱", "按住候船伙伴，拖进船舱。"], ["对齐再松手", "对齐空格，看到虚线后松手。"],
		["装满船舱", "所有伙伴登船，船舱装满即完成。"]],
	&"bridge": [["看清两条路", "上层连通，下层留空"], ["把构件装上台", "拖入构件，轻点转向"],
		["全部就位后试跑", "构件齐全后点试跑"]],
	&"signal": [["选卡与摆放", "九张选七张，拖入后可转向"], ["对齐接缝", "接缝贴两格，两对图案相同"],
		["连通后译读", "七张连成一组，再点译读星讯"]],
	&"chart": [["查看原图", "点缩略图对照原画，再点棋盘回到拼图。"], ["选片与翻页", "点选拼片，横滑找片，朝向会保留。"],
		["选中后旋转", "选中待拼片，再点「旋转」。"], ["拖放与撤销", "拖到图框对应位置，放错会回原位。"],
		["点「提示」看手势，自己拼", "新提示扣一次，记为辅助。\n点「再看一遍」不扣次数。"]],
	&"convoy": [["铺路和改路", "点轨道，再点拆一格，沿路划着拆。"], ["同步出发", "暂停后，点「下一拍」看小车走一格。"],
		["按序归队", "照着上面的顺序进站，伙伴就到齐啦。"]],
}

var station_key: StringName
var current_page := 0
var _illustrations: Array[Texture2D] = []
var _convoy_art: RefCounted
var _convoy_shade: GradientTexture2D
var _compact := true
var _picture := Rect2()
var _page_y := 0.0
var _pointer := NO_POINTER
var _press := Vector2.ZERO
var _return_game: Button
var _body_font := FontVariation.new()
var _title_font := FontVariation.new()

@onready var _card: Control = $Card


func _ready() -> void:
	_body_font.base_font = JOURNAL
	_body_font.fallbacks = [DISPLAY]
	_title_font.base_font = DISPLAY
	_title_font.fallbacks = [JOURNAL]
	_return_game = TouchTarget.new(PaperDialog.RETURN_LABEL)
	_return_game.name = "Return"
	_card.add_child(_return_game)
	_return_game.pressed.connect(func(): dismiss_requested.emit())
	_return_game.draw.connect(_card.queue_redraw)
	_card.draw.connect(_paint_card)
	visibility_changed.connect(func(): _pointer = NO_POINTER)


func open_guide(key: StringName) -> bool:
	if not PAGES.has(key):
		return false
	if key == &"convoy":
		if _convoy_art == null:
			_convoy_art = load("res://scenes/starport-convoy/convoy_guide_art.gd").new()
			var shade := Gradient.new()
			shade.offsets = PackedFloat32Array([0.0, 0.56, 0.75, 1.0])
			shade.colors = PackedColorArray([Color("#152126ee"), Color("#152126f6"), Color("#152126"), Color("#152126")])
			_convoy_shade = GradientTexture2D.new()
			_convoy_shade.gradient = shade
			_convoy_shade.fill_from = Vector2.ZERO
			_convoy_shade.fill_to = Vector2.DOWN
	else:
		var source := load("res://assets/guides/%s.tres" % key) as JSON
		if source == null or not source.data is Array or source.data.size() != PAGES[key].size():
			return false
		_illustrations.assign(source.data)
	station_key = key
	current_page = 0
	show()
	queue_redraw()
	_return_game.grab_focus()
	_card.queue_redraw()
	return true


func page_count() -> int:
	return PAGES[station_key].size() if station_key == &"convoy" else _illustrations.size()


func close() -> void:
	hide()
	_illustrations.clear()


func fit(safe: Rect2, unit: float, return_width: float, wide_footer := false) -> void:
	_pointer = NO_POINTER
	_compact = size.y < size.x * 1.95
	var profile := Vector2(320, 568) if _compact else Vector2(390, 844)
	var card_size := Vector2(286, 471) if _compact else Vector2(342, 648)
	var room := (safe.size - Vector2(24, 20) * unit) / card_size
	var factor := maxf(0.01, minf(unit, minf(room.x, room.y)))
	var extent := card_size * factor
	var inset := 8 * factor
	var top := clampf((size.y - profile.y * factor) / 2.0 + (57 if _compact else 87) * factor,
		safe.position.y + inset, safe.end.y - extent.y - inset)
	_card.position = Vector2(safe.get_center().x - extent.x / 2.0, top)
	_card.size = card_size
	_card.scale = Vector2.ONE * factor
	_picture = Rect2(14, 92 if _compact else 110, card_size.x - 28, 231 if _compact else 328)
	_page_y = card_size.y - (93 if _compact else 119)
	var width := card_size.x - 46 if wide_footer else minf(return_width / factor, card_size.x - 34)
	_return_game.place(Rect2((card_size.x - width) / 2.0, card_size.y - (63 if _compact else 72),
		width, 44 if _compact else 50))
	_card.queue_redraw()


func _input(event: InputEvent) -> void:
	if not visible:
		return
	if event.is_action_pressed(&"ui_cancel"):
		get_viewport().set_input_as_handled()
		dismiss_requested.emit()


func _gui_input(event: InputEvent) -> void:
	if event is InputEventScreenTouch:
		accept_event()
		if event.canceled:
			if _pointer == event.index:
				_pointer = NO_POINTER
			return
		_handle_pointer(event.index, event.pressed, event.position)
	elif event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
		accept_event()
		if event.canceled:
			if _pointer == -1:
				_pointer = NO_POINTER
			return
		_handle_pointer(-1, event.pressed, event.position)


func _notification(what: int) -> void:
	if what in [NOTIFICATION_APPLICATION_FOCUS_OUT, NOTIFICATION_APPLICATION_PAUSED]:
		_pointer = NO_POINTER


func _handle_pointer(pointer: int, pressed: bool, point: Vector2) -> void:
	if pressed:
		if _pointer == NO_POINTER:
			_pointer = pointer
			_press = point
		return
	if pointer != _pointer:
		return
	_pointer = NO_POINTER
	var delta := (point - _press) / _card.scale.x
	var paper := Rect2(_card.position, _card.size * _card.scale)
	if not paper.has_point(_press):
		if not paper.has_point(point) and Rect2(Vector2.ZERO, size).has_point(point) and delta.length() <= BACKDROP_TAP_SLOP:
			dismiss_requested.emit()
		return
	if absf(delta.x) >= 28 and absf(delta.x) > absf(delta.y) * 1.2:
		var destination := clampi(current_page + (1 if delta.x < 0.0 else -1), 0, page_count() - 1)
		if destination != current_page:
			current_page = destination
			page_turned.emit()
			_card.queue_redraw()


func _draw() -> void:
	var screen := Rect2(Vector2.ZERO, size)
	if station_key == &"convoy" and _convoy_shade != null:
		draw_texture_rect(_convoy_shade, screen, false)
	else:
		draw_rect(screen, PaperDialog.DIM)


func _paint_card() -> void:
	if station_key != &"convoy" and _illustrations.is_empty():
		return
	var box := Rect2(Vector2.ZERO, _card.size)
	var x := box.get_center().x
	var title_y := 29.0 if _compact else 37.0
	PaperDialog.surface(_card, box)
	var title_center := Vector2(x, title_y)
	var title_size := Vector2(150, 32) if _compact else Vector2(176, 38)
	PaperDialog.title_plate(_card, title_center, title_size)
	_text("玩法说明", title_center, 20 if _compact else 24, PaperDialog.CREAM, _title_font)
	var content: Array = PAGES[station_key][current_page]
	_text("第 %d 步 · %s" % [current_page + 1, content[0]], Vector2(x, 65 if _compact else 78),
		16 if _compact else 19, TEAL, _title_font)
	_paint_picture()
	var caption_y := _picture.end.y + (27 if _compact else 39)
	if station_key == &"bridge" and current_page == 0:
		_bridge_key(Vector2(x - 60, caption_y), "上层连通", Color("#446745"), false)
		_bridge_key(Vector2(x + 60, caption_y), "下层留空", Color("#476875"), true)
	else:
		var lines := String(content[1]).split("\n")
		var spacing := 20 if _compact else 24
		for i in lines.size():
			var y := caption_y + (i - (lines.size() - 1) * 0.5) * spacing
			_text(lines[i], Vector2(x, y), 14 if _compact else 17, PaperDialog.INK, _body_font)
	var footer_size := 11 if _compact else 13
	_text("左右滑动", Vector2(19, _page_y), footer_size, MUTED, _body_font, HORIZONTAL_ALIGNMENT_LEFT)
	_text("%d / %d" % [current_page + 1, page_count()], Vector2(box.end.x - 19, _page_y),
		footer_size, MUTED, _body_font, HORIZONTAL_ALIGNMENT_RIGHT)
	for page in page_count():
		var active := page == current_page
		_card.draw_circle(Vector2(x + (page - (page_count() - 1) / 2.0) * 15, _page_y),
			3.5 if active else 2.8, TEAL if active else Color("#ad8964"), true, -1, true)
	var button := _return_game.get_rect()
	PaperDialog.leather_button(_card, button, _return_game.is_pressed())
	_paint_return_label(button)


func _paint_return_label(button: Rect2) -> void:
	var density := CanvasText.raster(_card)
	var pixels := roundi((16 if _compact else 18) * density)
	var ink := CanvasText.ink_bounds(_title_font, PaperDialog.RETURN_LABEL, pixels)
	# The ink is measured at the oversampled font size. Scale the whole run back to card units.
	_card.draw_set_transform(button.get_center(), 0.0, Vector2.ONE / density)
	_card.draw_string(_title_font, -ink.get_center(), PaperDialog.RETURN_LABEL,
		HORIZONTAL_ALIGNMENT_LEFT, -1, pixels, PaperDialog.CREAM)
	_card.draw_set_transform(Vector2.ZERO)


func _paint_picture() -> void:
	if station_key == &"convoy":
		_convoy_art.draw_page(_card, _picture, current_page)
		return
	PaperDialog.rounded(_card, _picture, Color("#efdfbd"), Color("#9c7453"), 8)
	PaperDialog.rounded(_card, _picture.grow(-3), Color.TRANSPARENT, Color("#c29b6f"), 6)
	var picture := _illustrations[current_page]
	var inner := _picture.grow(-6) if station_key == &"bridge" else _picture
	if station_key == &"chart" and current_page == 0:
		inner = inner.grow(-12)
	var scale_to_fit := minf(inner.size.x / picture.get_width(), inner.size.y / picture.get_height())
	if station_key == &"bridge":
		scale_to_fit = minf(0.5, scale_to_fit)
	var extent := picture.get_size() * scale_to_fit
	var area := Rect2(inner.get_center() - extent / 2.0, extent)
	if station_key == &"chart" and current_page == 0:
		PaperDialog.rounded(_card, area.grow(3), Color("#e6bf86"), Color("#a37239"), 4, true)
	_card.draw_texture_rect(picture, area, false)
	if station_key == &"signal":
		_text("独立样例", Vector2(_picture.end.x - 10, _picture.position.y + 12), 10,
			MUTED, _body_font, HORIZONTAL_ALIGNMENT_RIGHT)


func _bridge_key(center: Vector2, copy: String, color: Color, dashed: bool) -> void:
	var box := Rect2(center - Vector2(55, 12), Vector2(110, 24))
	PaperDialog.rounded(_card, box, Color("#dedcca") if dashed else Color("#e5d9b1"), Color("#aa865b"), 5)
	var point := box.position + Vector2(9, 12)
	if dashed:
		_card.draw_dashed_line(point, point + Vector2(20, 0), color, 1.8, 3, false, true)
	else:
		_card.draw_line(point, point + Vector2(20, 0), color, 1.8, true)
	_text(copy, center + Vector2(11, 0), 13, PaperDialog.INK, _body_font)


func _text(copy: String, at: Vector2, pixels: int, color: Color, font: Font,
		align := HORIZONTAL_ALIGNMENT_CENTER) -> void:
	CanvasText.draw(_card, font, copy, at, pixels, color, align)
