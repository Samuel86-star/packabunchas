extends Control
class_name WechatTransition

const Nav := preload("res://shared/route_nav_keys.gd")
const TouchTarget := preload("res://shared/touch_target.gd")
const CanvasText := preload("res://shared/canvas_text.gd")
const Dialog := preload("res://shared/paper_dialog.gd")
const BODY := preload("res://assets/star-journal.ttf")
const TITLE := preload("res://assets/storybook-display.ttf")

signal settings_requested
signal cancel_accepted
var cancelled := false
var transitioning := false
var _label := ""
var _font: FontFile
var _back: Button
var _settings: Button
var _plate: WechatBootPlate
var _loading: Tween


func _ready() -> void:
	z_index = 100
	mouse_filter = MOUSE_FILTER_STOP
	_font = BODY.duplicate() as FontFile
	_font.fallbacks = [TITLE]
	_plate = WechatBootPlate.new()
	add_child(_plate)
	_back = TouchTarget.new("取消前往")
	_settings = TouchTarget.new("设置")
	add_child(_back)
	add_child(_settings)
	_back.pressed.connect(request_cancel)
	_settings.pressed.connect(func(): settings_requested.emit())
	var chrome := Node2D.new()
	add_child(chrome)
	chrome.draw.connect(_paint_nav.bind(chrome))
	resized.connect(func(): chrome.queue_redraw())
	visibility_changed.connect(func(): chrome.queue_redraw())
	_back.button_down.connect(chrome.queue_redraw)
	_back.button_up.connect(chrome.queue_redraw)
	_settings.button_down.connect(chrome.queue_redraw)
	_settings.button_up.connect(chrome.queue_redraw)
	resized.connect(_fit)
	hide()


func begin(copy: String, reduced: bool, cancellable := true) -> void:
	_label = copy
	transitioning = true
	cancelled = false
	modulate.a = 1.0
	_back.disabled = not cancellable
	_settings.disabled = not cancellable
	show()
	_fit()
	_plate.set_fraction(0.1)
	if _loading != null:
		_loading.kill()
	if not reduced:
		_loading = create_tween().set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_OUT)
		_loading.tween_method(_plate.set_fraction, 0.1, 0.72, 1.25)


func request_cancel() -> void:
	if transitioning and not cancelled and not _back.disabled:
		cancelled = true
		_back.disabled = true
		_settings.disabled = true
		cancel_accepted.emit()


func mark_target_loading() -> void:
	if _loading != null:
		_loading.kill()
	_plate.set_fraction(0.84)
	_back.disabled = true
	_settings.disabled = true


func finish(reduced: bool) -> void:
	if _loading != null:
		_loading.kill()
	if not cancelled:
		_plate.set_fraction(1.0)
	if not reduced:
		await create_tween().tween_property(self, "modulate:a", 0.0, 0.22).finished
	hide()
	transitioning = false


func _fit() -> void:
	var safe := WechatPlatform.safe_area(size)
	var unit := safe.size.x / 390.0
	_plate.fit_to_boot(self, Rect2(Vector2.ZERO, size))
	Nav.place(_back, _settings, safe.position.x, safe.position.y + 28.0 * unit, unit)
	queue_redraw()


func _draw() -> void:
	draw_rect(Rect2(Vector2.ZERO, size), Color("#213739"))


func _paint_nav(chrome: Node2D) -> void:
	var unit := WechatPlatform.logical_scale(size).x
	Nav.paint(chrome, _back, _settings, unit)
	var y := Nav.visual_center(_back).y
	var title := Rect2(Vector2(size.x * 0.5 - 77.0 * unit, y - 13.0 * unit), Vector2(154, 26) * unit)
	Dialog.rounded(chrome, title, Color("#233b3bec"), Color("#b98e56"), roundi(7.0 * unit), true)
	CanvasText.draw(chrome, _font, _label, Vector2(size.x * 0.5, y), 16.0 * unit,
		Color("#fff0d1"), HORIZONTAL_ALIGNMENT_CENTER)
