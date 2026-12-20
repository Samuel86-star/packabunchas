extends Control

signal dismiss_requested
signal preference_requested(key: StringName)
signal menu_action_requested(action: StringName)

const TouchTarget := preload("res://shared/touch_target.gd")
const PaperDialog := preload("res://shared/paper_dialog.gd")
const CARD_SIZE := Vector2(260, 245)
const PHONE_REFERENCE := Vector2(390, 844)
const BOARD_RULES := Rect2(19, 219, 108, 44)
const ROUTE_RULES := Rect2(45, 219, 170, 44)
const SWITCH_WIDTH := 50.0
const KEYS := [&"music", &"sound", &"reduced_motion"]
const LABELS := ["音乐", "音效", "减少动态效果"]
const ACTION_ART := {
	&"rules": preload("res://assets/settings-rules.png"),
	&"restart": preload("res://assets/settings-restart.png"),
	&"resume": preload("res://assets/settings-resume.png"),
}
enum Mode { BROWSE, NOTICE, ROUTE, RESTART, BOARD }

@export var body_font: Font
@export var title_font: Font
@export var off_track: Texture2D
@export var on_track: Texture2D
@export var thumb: Texture2D

@onready var _card: Control = $Card
var _backdrop: Button
var _rows: Array[Button] = []
var _close: Button
var _actions: Dictionary[StringName, Button] = {}
var _suspended := false
var _mode := Mode.BROWSE
var _boarding := ""
var _restart_detail := "本局摆放和撤销将清空"
var _restart_retained := "已得通关和收藏保留"
var _values: Array[bool] = [true, true, false]
var _notice_title := ""
var _notice_body := ""
var _unsaved := false


func _ready() -> void:
	_backdrop = TouchTarget.new("关闭弹层")
	_backdrop.focus_mode = Control.FOCUS_NONE
	add_child(_backdrop)
	move_child(_backdrop, _card.get_index())
	_backdrop.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	# The backdrop spans the whole viewport, even when a captured press ends on paper.
	_backdrop.gui_input.connect(func(event: InputEvent):
		if _suspended:
			if event is InputEventScreenTouch and not event.pressed and event.is_canceled():
				return
			if (event is InputEventScreenTouch or event is InputEventMouseButton) and event.pressed:
				_backdrop.accept_event()
			TouchTarget.cancel_press(_backdrop)
			return
		if event is InputEventMouseButton or event is InputEventScreenTouch:
			if not event.pressed and _card.get_global_rect().has_point(_backdrop.get_global_transform() * event.position):
				event.canceled = true)
	_backdrop.pressed.connect(func():
		if not _suspended:
			request_back())
	_card.draw.connect(_paint_card)
	for index in KEYS.size():
		var row := _add_target(KEYS[index], LABELS[index], Rect2(15, 63 + 52 * index, 230, 44))
		row.pressed.connect(func(): preference_requested.emit(KEYS[index]))
		_rows.append(row)
	_close = _add_target(&"close", "关闭", Rect2(204, 7, 44, 44))
	_close.pressed.connect(func(): dismiss_requested.emit())
	_add_action(&"rules", "玩法说明", BOARD_RULES)
	_add_action(&"restart", "重玩本关", Rect2(133, 219, 108, 44))
	_add_action(&"resume", PaperDialog.RETURN_LABEL, Rect2(45, 271, 170, 44))
	_add_action(&"restart_cancel", "取消", Rect2(19, 161, 108, 44))
	_add_action(&"restart_confirm", "重玩", Rect2(133, 161, 108, 44))
	hide()


func _add_action(id: StringName, label: String, bounds: Rect2) -> void:
	var button := _add_target(id, label, bounds)
	button.pressed.connect(func():
		if id == &"resume" and _mode == Mode.BROWSE:
			dismiss_requested.emit()
		else:
			menu_action_requested.emit(id))
	_actions[id] = button


func _add_target(id: StringName, label: String, bounds: Rect2) -> Button:
	var button := TouchTarget.new(label)
	button.name = id
	_card.add_child(button)
	button.place(bounds)
	button.gui_input.connect(func(event: InputEvent):
		if _suspended:
			if event is InputEventScreenTouch and not event.pressed and event.is_canceled():
				return
			if (event is InputEventScreenTouch or event is InputEventMouseButton) and event.pressed:
				button.accept_event()
			TouchTarget.cancel_press(button))
	button.draw.connect(_card.queue_redraw)
	return button


func set_suspended(paused: bool) -> void:
	_suspended = paused
	if paused:
		cancel_presses()


func cancel_presses() -> void:
	TouchTarget.cancel_press(_backdrop)
	TouchTarget.cancel_press(_close)
	for row in _rows:
		TouchTarget.cancel_press(row)
	for button: Button in _actions.values():
		TouchTarget.cancel_press(button)
	if is_instance_valid(_card):
		_card.queue_redraw()


func fit(safe: Rect2, unit: float) -> void:
	var width_limit := 420.0 * unit
	if _mode != Mode.NOTICE:
		# Menus and their confirmation cards share a width, including in tall previews.
		var room := safe.size / (PHONE_REFERENCE * unit)
		width_limit *= 1.0 + 0.28 * maxf(0.0, minf(room.x, room.y) - 1.0)
	var factor := minf(minf(width_limit, safe.size.x - 32.0 * unit) / CARD_SIZE.x,
		(safe.size.y - 16.0 * unit) / _card.size.y)
	_card.scale = Vector2.ONE * maxf(0.01, factor)
	var extent := _card.size * _card.scale
	var top := safe.position.y + 8.0 * unit
	_card.position = Vector2(safe.get_center().x - extent.x / 2.0,
		clampf((size.y - extent.y) / 2.0, top, maxf(top, safe.end.y - extent.y - 8.0 * unit)))


func open_settings(values: Array[bool], forced_reduction: bool) -> void:
	_open_preferences(Mode.BROWSE, values, forced_reduction)


func action_available(id: StringName) -> bool:
	var button: Button = _actions.get(id)
	return button != null and button.is_visible_in_tree() and not button.disabled


func return_game_width() -> float:
	return _actions[&"resume"].get_global_rect().size.x


func open_route(values: Array[bool], forced_reduction: bool) -> void:
	_open_preferences(Mode.ROUTE, values, forced_reduction)


func open_board(values: Array[bool], forced_reduction: bool) -> void:
	_open_preferences(Mode.BOARD, values, forced_reduction)


func _open_preferences(mode: Mode, values: Array[bool], forced_reduction: bool) -> void:
	_set_mode(mode)
	_rows.back().disabled = forced_reduction
	update_values(values)
	_rows.front().grab_focus()


func open_notice(title: String, body: String) -> void:
	_notice_title = title
	_notice_body = body
	_set_mode(Mode.NOTICE)
	_close.grab_focus()


func open_restart(level: int, placed: int, total: int) -> void:
	_boarding = "第 %d 关　已登船 %d / %d" % [level, placed, total]
	_restart_detail = "本局摆放和撤销将清空"
	_restart_retained = "已得通关和收藏保留"
	_set_mode(Mode.RESTART)
	_actions[&"restart_cancel"].grab_focus()


func open_chart_restart(level: String, placed: int, total: int) -> void:
	_boarding = "%s　已拼合 %d / %d" % [level, placed, total]
	_restart_detail = "拼片回到初始位置"
	_restart_retained = "通关保留，重玩可以撤销"
	_set_mode(Mode.RESTART)
	_actions[&"restart_cancel"].grab_focus()


func _set_mode(mode: Mode) -> void:
	_mode = mode
	var play_menu := mode == Mode.BOARD
	var game_menu := play_menu or mode == Mode.ROUTE
	_card.size.y = 331.0 if game_menu else CARD_SIZE.y
	if mode == Mode.BROWSE:
		_card.size.y = 294.0
	elif mode == Mode.RESTART:
		_card.size.y = 225.0 # Leave 20 units of paper below the confirmation buttons.
	for row in _rows:
		row.visible = mode == Mode.BROWSE or game_menu
	_close.visible = mode == Mode.NOTICE
	var rules := BOARD_RULES if play_menu else ROUTE_RULES
	_actions[&"rules"].place(rules)
	_actions[&"rules"].visible = game_menu
	_actions[&"resume"].place(Rect2((_card.size.x - rules.size.x) / 2.0, 232.0 if mode == Mode.BROWSE else 271.0,
		rules.size.x, rules.size.y))
	_actions[&"resume"].visible = game_menu or mode == Mode.BROWSE
	_actions[&"restart"].visible = play_menu
	_actions[&"restart_cancel"].visible = mode == Mode.RESTART
	_actions[&"restart_confirm"].visible = mode == Mode.RESTART
	_card.queue_redraw()
	show()


func update_values(values: Array[bool], unsaved: bool = false) -> void:
	_values = values
	_unsaved = unsaved
	for index in _rows.size():
		_rows[index].accessibility_name = LABELS[index] + ("，开启" if values[index] else "，关闭")
	_card.queue_redraw()


func _input(event: InputEvent) -> void:
	if visible and not _suspended and event.is_action_pressed(&"ui_cancel"):
		get_viewport().set_input_as_handled()
		request_back()


func request_back() -> void:
	if _mode == Mode.RESTART:
		menu_action_requested.emit(&"restart_cancel")
	else:
		dismiss_requested.emit()


func _draw() -> void:
	draw_rect(Rect2(Vector2.ZERO, size), PaperDialog.DIM)


func _paint_card() -> void:
	PaperDialog.surface(_card, Rect2(Vector2.ZERO, _card.size))
	var title := "设置"
	match _mode:
		Mode.ROUTE, Mode.BOARD: title = "菜单"
		Mode.RESTART: title = "重玩本关"
		Mode.NOTICE: title = _notice_title
	var title_center := Vector2(_card.size.x / 2.0, 29)
	PaperDialog.title_plate(_card, title_center, Vector2(150, 32))
	_text(title_font, title, title_center, 20, PaperDialog.CREAM)
	if _close.visible:
		PaperDialog.close_button(_card, _close.get_rect().get_center(), 26.0, _close.is_pressed())
	if _mode == Mode.NOTICE:
		_text(body_font, _notice_body, Vector2(130, 128), 16, PaperDialog.INK)
		return
	if _mode == Mode.RESTART:
		_engrave(_boarding, Vector2(130, 82), 16)
		_engrave(_restart_detail, Vector2(130, 115), 15)
		_engrave(_restart_retained, Vector2(130, 139), 15)
		_draw_action(&"restart_cancel")
		_draw_action(&"restart_confirm", true)
		return
	for index in KEYS.size():
		var y := 63.0 + index * 52.0
		if index > 0:
			_card.draw_rect(Rect2(34, y - 4, 192, 0.55), Color(0.38, 0.24, 0.13, 0.36))
			_card.draw_rect(Rect2(34, y - 3.45, 192, 0.5), Color(1, 0.88, 0.69, 0.65))
		var center_y := y + 22.0
		var label: String = LABELS[index]
		var label_px := mini(17, floori(108.0 * 17.0 / body_font.get_string_size(label, HORIZONTAL_ALIGNMENT_LEFT, -1, 17).x))
		_engrave(label, Vector2(32, center_y), label_px, true)
		var on := _values[index]
		_engrave("开启" if on else "关闭", Vector2(160, center_y), 14)
		_draw_switch(Vector2(210, center_y), on, _rows[index].is_pressed())
	if _actions[&"rules"].visible:
		_draw_action(&"rules")
		if _actions[&"restart"].visible:
			_draw_action(&"restart")
	elif _unsaved:
		_text(body_font, "设置未能保存", Vector2(130, 220), 11, PaperDialog.INK)
	_draw_action(&"resume", true)


func _draw_action(key: StringName, main: bool = false) -> void:
	var button := _actions[key]
	var box := button.get_rect() if key in [&"rules", &"resume"] else button.get_rect().grow(-2)
	if main:
		PaperDialog.leather_button(_card, box, button.is_pressed())
	else:
		PaperDialog.rounded(_card, box, Color("#dfb988") if button.is_pressed() else Color("#efdbb3"),
			Color("#a98458"), 7)
	var label := button.accessibility_name
	var center := box.get_center()
	var icon: Texture2D = ACTION_ART.get(key) if _mode != Mode.BROWSE else null
	if icon:
		var label_width := title_font.get_string_size(label, HORIZONTAL_ALIGNMENT_LEFT, -1, 30).x / 2.0
		_card.draw_texture_rect(icon, Rect2(center - Vector2(label_width / 2.0 + 10, 8), Vector2(16, 16)),
			false, Color.WHITE if main else Color("#936e49"))
		center.x += 10.0
	_text(title_font, label, center, 15, PaperDialog.CREAM if main else PaperDialog.INK)


func _draw_switch(center: Vector2, on: bool, pressed: bool) -> void:
	var track := on_track if on else off_track
	var height := SWITCH_WIDTH * track.get_height() / track.get_width()
	var knob_height := height + 1.0
	var knob_size := Vector2(knob_height * thumb.get_width() / thumb.get_height(), knob_height)
	var knob_x := center.x + (1.0 if on else -1.0) * (SWITCH_WIDTH - height) / 2.0
	var tint := Color(0.89, 0.89, 0.89) if pressed else Color.WHITE
	_card.draw_texture_rect(track, Rect2(center - Vector2(SWITCH_WIDTH, height) / 2.0, Vector2(SWITCH_WIDTH, height)), false, tint)
	_card.draw_texture_rect(thumb, Rect2(Vector2(knob_x, center.y) - knob_size / 2.0, knob_size), false, tint)


func _engrave(label: String, at: Vector2, font_size: int, left: bool = false) -> void:
	_text(body_font, label, at + Vector2(0.42, 0.68), font_size, Color("#ffe4b2d1"), left)
	_text(body_font, label, at, font_size, PaperDialog.INK, left)


func _text(font: Font, label: String, at: Vector2, font_size: int, color: Color, left: bool = false) -> void:
	# The scaled card needs a higher glyph raster size than its authoring units.
	var raster_size := font_size * 2
	var measured := font.get_string_size(label, HORIZONTAL_ALIGNMENT_LEFT, -1, raster_size)
	var baseline := 2.0 * at.y + (font.get_ascent(raster_size) - font.get_descent(raster_size)) / 2.0
	var x := 2.0 * at.x - (0.0 if left else measured.x / 2.0)
	_card.draw_set_transform(Vector2.ZERO, 0, Vector2(0.5, 0.5))
	_card.draw_string(font, Vector2(x, baseline), label, HORIZONTAL_ALIGNMENT_LEFT, -1, raster_size, color)
	_card.draw_set_transform(Vector2.ZERO)
