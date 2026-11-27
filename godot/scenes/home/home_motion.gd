extends Node2D

signal sampled(seconds: float, reduced: bool)

@export var motion_art: Dictionary[String, Texture2D]

@onready var _sky = $Sky
@onready var _water = $Water
@onready var _skiff = $Skiff
@onready var _actors = $Actors
@onready var _signal_window: ShaderMaterial = $UpperWindows/SignalWindow.material
@onready var _chart_window: ShaderMaterial = $UpperWindows/ChartWindow.material

var elapsed := 0.0
var _reduced := false
var _started := false
var _suspended := false


func _ready() -> void:
	set_process(false)


func configure(dock: Texture2D, reduced: bool, seed_override: int = 0) -> void:
	_reduced = reduced
	var textures := motion_art.duplicate()
	textures["dock"] = dock
	_sky.configure(textures, randi() if seed_override == 0 else seed_override)
	_water.configure(textures)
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
	_sky.seek(elapsed, _reduced)
	_water.seek(elapsed, _reduced)
	_skiff.seek(elapsed, _reduced)
	_actors.seek(elapsed, _reduced)
	# Closed pulses share the lobby clock. Both periods divide 48, with quiet
	# seams at F0; the offset peaks avoid a synchronized upper-station flash.
	_signal_window.set_shader_parameter("strength", _window_breath(elapsed, 12.0, 1.0, 4.0, 8.0))
	_chart_window.set_shader_parameter("strength", _window_breath(elapsed, 8.0, 3.0, 5.5, 7.0))
	sampled.emit(elapsed, _reduced)


func _window_breath(seconds: float, period: float, start_at: float, peak: float, end_at: float) -> float:
	if _reduced:
		return 0.0
	var phase := fposmod(seconds, period)
	return smoothstep(start_at, peak, phase) * (1.0 - smoothstep(peak, end_at, phase))


func _process(delta: float) -> void:
	seek(elapsed + delta)
