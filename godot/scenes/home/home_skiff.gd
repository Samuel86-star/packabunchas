extends Node2D
## Native, seekable conversion of art/motion/home/skiff.json.
## All drawing remains in the accepted painter's 942 × 1670 stage coordinates.

const MOTION_PATH := "res://scenes/home/home_skiff_motion.tres"
const SKIFF_SHADER_PATH := "res://scenes/home/home_skiff.gdshader"
const STAGE_SCALE := Vector2(942.0 / 720.0, 1670.0 / 1280.0)

# Editable AnimationPlayer Bezier tracks use the original authored coordinates.
@export var course_x := 0.0
@export var course_y := 0.0
@export var course_scale := 1.0
@export var hull_y := 0.0
@export var hull_degrees := 0.0

var _player: AnimationPlayer
var _surface: ShaderMaterial
var _patch := Rect2()
var _configured := false


func configure(assets: Dictionary[String, Texture2D]) -> void:
	for key in ["cargo-skiff", "skiff-empty", "water-mask", "skiff-return-water"]:
		assert(assets.has(key) and assets[key] != null, "Missing HOME skiff texture: " + key)
	_player = get_node_or_null("AnimationPlayer") as AnimationPlayer
	if _player == null:
		_player = AnimationPlayer.new()
		_player.name = "AnimationPlayer"
		add_child(_player)
		_player.add_animation_library("", load(MOTION_PATH) as AnimationLibrary)
	_player.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
	_surface = ShaderMaterial.new()
	_surface.shader = load(SKIFF_SHADER_PATH) as Shader
	_surface.set_shader_parameter("cargo_texture", assets["cargo-skiff"])
	_surface.set_shader_parameter("empty_texture", assets["skiff-empty"])
	_surface.set_shader_parameter("water_mask", assets["water-mask"])
	_surface.set_shader_parameter("return_mask", assets["skiff-return-water"])
	material = _surface
	_configured = true
	seek(0.0, false)


func seek(seconds: float, reduced: bool = false) -> void:
	if not _configured:
		return
	var elapsed := maxf(0.0, seconds)
	var service_time := fposmod(elapsed, 48.0)
	var returning := service_time >= 15.25 and service_time < 32.0
	var track_time := service_time - 15.25 + 5.85 if returning else fposmod(elapsed, 16.0) + 3.1
	var start := 5.85 if returning else 4.92
	var end := 15.25 if returning else 13.85
	visible = not reduced and track_time >= start and track_time < end
	if not visible:
		return
	var animation_name := "empty-return" if returning else "cargo-crossing"
	_player.assigned_animation = animation_name
	_player.seek(track_time, true)
	var center := Vector2(course_x * STAGE_SCALE.x, -course_y * STAGE_SCALE.y)
	# The original compositor also limits painting to this moving patch.
	_patch = Rect2(center - Vector2(92, 67), Vector2(192 if returning else 157, 169 if returning else 88))
	_surface.set_shader_parameter("course_center", center)
	_surface.set_shader_parameter("course_scale", course_scale)
	_surface.set_shader_parameter("hull_bob", hull_y)
	_surface.set_shader_parameter("hull_angle", deg_to_rad(hull_degrees))
	_surface.set_shader_parameter("returning", returning)
	_surface.set_shader_parameter("track_time", track_time)
	queue_redraw()


func _draw() -> void:
	if _configured:
		draw_rect(_patch, Color.WHITE)
