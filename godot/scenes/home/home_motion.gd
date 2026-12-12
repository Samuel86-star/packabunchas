extends Node2D

signal sampled(seconds: float, reduced: bool)

@export var motion_art: Dictionary[String, Texture2D]

const WECHAT_SCENERY_HZ := 15

@onready var _sky = get_node_or_null("Sky")
@onready var _water = get_node_or_null("Water")
@onready var _skiff = get_node_or_null("Skiff")
@onready var _actors = get_node_or_null("Actors")

var _signal_window: ShaderMaterial
var _chart_window: ShaderMaterial
var elapsed := 0.0
var _reduced := false
var _started := false
var _suspended := false


func _ready() -> void:
	if has_node("UpperWindows/SignalWindow"):
		_signal_window = $UpperWindows/SignalWindow.material
		_chart_window = $UpperWindows/ChartWindow.material
	set_process(false)


func configure(dock: Texture2D, reduced: bool, seed_override: int = 0) -> void:
	_reduced = reduced
	var textures := motion_art.duplicate()
	textures["dock"] = dock
	if _sky != null:
		_sky.configure(textures, randi() if seed_override == 0 else seed_override)
	_water.configure(textures)
	if _skiff != null:
		_skiff.configure(textures)
	# The station's halo overlays the cars, while its reflections are on water.
	_water.foreground_lamps.reparent(self, false)
	seek(0.0)


func start() -> void:
	_started = true
	set_process(not _reduced and not _suspended)


func suspend(value: bool) -> void:
	_suspended = value
	set_process(_started and not _reduced and not _suspended)


func set_reduced(value: bool) -> void:
	if _reduced != value:
		_reduced = value
		seek(elapsed)
		suspend(_suspended)


func seek(seconds: float) -> void:
	elapsed = maxf(0.0, seconds)
	if _sky != null:
		_sky.seek(elapsed, _reduced)
	_water.seek(elapsed, _reduced)
	if _skiff != null:
		_skiff.seek(elapsed, _reduced)
	_actors.seek(elapsed, _reduced)
	# Closed pulses share the lobby clock. Both periods divide 48, with quiet
	# seams at F0; the offset peaks avoid a synchronized upper-station flash.
	if _signal_window != null:
		var signal_glow := _window_breath(elapsed, 12.0, 1.0, 4.0, 8.0)
		var chart_glow := _window_breath(elapsed, 8.0, 3.0, 5.5, 7.0)
		# Zero-strength windows stay hidden without redundant uniform writes.
		_set_window_strength(_signal_window, $UpperWindows/SignalWindow, signal_glow)
		_set_window_strength(_chart_window, $UpperWindows/ChartWindow, chart_glow)
	sampled.emit(elapsed, _reduced)


func _set_window_strength(material: ShaderMaterial, pane: ColorRect, strength: float) -> void:
	var visible_now := strength > 0.001
	if pane.visible != visible_now:
		pane.visible = visible_now
	if visible_now and not is_equal_approx(float(material.get_shader_parameter("strength")), strength):
		material.set_shader_parameter("strength", strength)
	elif not visible_now and material.get_shader_parameter("strength") != 0.0:
		material.set_shader_parameter("strength", 0.0)


func _window_breath(seconds: float, period: float, start_at: float, peak: float, end_at: float) -> float:
	if _reduced:
		return 0.0
	var phase := fposmod(seconds, period)
	return smoothstep(start_at, peak, phase) * (1.0 - smoothstep(peak, end_at, phase))


func _process(delta: float) -> void:
	if not WechatPlatform.is_wechat():
		seek(elapsed + delta)
		return
	_advance_wechat(delta)


func skiff_in_motion() -> bool:
	return is_processing() and _skiff != null and _skiff.is_visible_in_tree()


func _advance_wechat(delta: float) -> void:
	# The host already paces visible trips. Keep one clock and sample slower
	# layers on its boundaries so frame jitter cannot discard elapsed time.
	var previous := floori(elapsed * WECHAT_SCENERY_HZ + 0.000001)
	elapsed += delta
	if floori(elapsed * WECHAT_SCENERY_HZ + 0.000001) != previous:
		seek(elapsed)
	elif _skiff != null and _skiff.visible:
		_skiff.seek(elapsed, _reduced)
