extends Node
## Presentation only: completion is committed by the board before begin().
## The library is the editable clock; drawing never changes puzzle state.

signal changed
signal finished
signal cue_played(id: String)

const MOTION := preload("res://scenes/star-chart-puzzle/chart_motion.tres")
const LENGTHS := {"A": 2.45, "B": 2.95, "C": 1.30}
const SKIP_END := {"A": 2.00, "B": 2.50, "C": 0.90}
const CARD_START := {"A": 2.15, "B": 2.65, "C": 1.05}
const RETURN_LAG := 0.08
const TRACK_EPSILON := 0.00001
const AFTERGLOW_TAIL := 3.0
const AUDIO_IDS := ["chart_select", "chart_rotate", "chart_lift", "chart_snap", "chart_reject", "chart_page",
	"chart_astrolabe_spin", "chart_illuminate", "chart_stamp_settle"]
const GOLD := Color("#e8b458")

var lamp_phase := 0.0
var rotate_reveal := 1.0
var finish_time := 0.0
# Authored layer ramps and wave order live in the AnimationLibrary.
var _edit_fade := 0.0
var _skip_reveal := 0.0
var _skip_fade := 0.0
var _card_reveal := 0.0
var _weld := 0.0
var _stage := 0.0
var _lamp_dim := 0.0
var _frame_zoom := 1.0
var _focus_mix := 0.0
var _picture_light := 1.0
var _front := 0.0
var _goal_exit := 0.0
var _ring := 0.0
var _ring_turn := 0.0
var _sweep := 0.0
var _flash := 0.0
var _return_reveal := 0.0
var _route_progress := 0.0
var tier := "A"
var duration := 2.45
var ambient_time := 0.0
var _natural_finish := false
var playing := false
var settled := false
var skipped := false
var reduced_motion := false
var sound_enabled := true
var lamp_player: AnimationPlayer
var rotate_player: AnimationPlayer
var finish_player: AnimationPlayer
var _ambient_blocked := false
var _suspended := false
var _sampling := false
var _skip_remaining := 0.0
var _voices: Array[AudioStreamPlayer] = []
var _streams: Dictionary = {}
var _textures: Dictionary = {}
var _particle_vertices := PackedVector2Array()
var _particle_colors := PackedColorArray()
var _particle_indices := PackedInt32Array()
var _particle_uvs := PackedVector2Array()
var _particle_atlas: ImageTexture
var _particle_regions: Dictionary = {}
var _particle_atlas_size := Vector2.ONE
var _particle_white_uv := Vector2.ZERO
var _particle_empty_indices := PackedInt32Array()
var _particle_empty_weights := PackedFloat32Array()
var _beam_indices := PackedInt32Array([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5])
var _ribbon_vertices := PackedVector2Array()
var _ribbon_colors := PackedColorArray()
var _ribbon_indices := PackedInt32Array()
var _particle_batch_active := false
var _voice_index := 0
var _spin_voice: AudioStreamPlayer


func _ready() -> void:
	lamp_player = _player("LampAnimation")
	rotate_player = _player("RotateAnimation")
	finish_player = _player("FinishAnimation")
	finish_player.animation_finished.connect(_on_finished)
	_update_lamp()
	for i in 4:
		var voice := AudioStreamPlayer.new()
		voice.name = "SFX%d" % i
		voice.bus = &"SFX"
		add_child(voice)
		_voices.append(voice)
	for id in AUDIO_IDS:
		var path := "res://assets/chart-play/%s.wav" % id
		if ResourceLoader.exists(path):
			_streams[id] = load(path)
	for id in ["chart_star_glow", "chart_sparkle", "chart_route_ribbon", "astrolabe_outer_ring",
			"astrolabe_inner_arc", "chart_sheen_sweep", "observatory_wax_seal"]:
		var path := "res://assets/chart-play/%s.png" % id
		if ResourceLoader.exists(path):
			_textures[id] = load(path)
	_build_particle_atlas()


func _player(label: String) -> AnimationPlayer:
	var player := AnimationPlayer.new()
	player.name = label
	add_child(player)
	player.add_animation_library("", MOTION)
	return player


func _build_particle_atlas() -> void:
	var width := 16
	var height := 16
	var images: Dictionary = {}
	for key in ["chart_star_glow", "chart_sparkle"]:
		if not _textures.has(key):
			continue
		var image := (_textures[key] as Texture2D).get_image().duplicate() as Image
		image.clear_mipmaps()
		if image.is_compressed():
			image.decompress()
		image.convert(Image.FORMAT_RGBA8)
		images[key] = image
		width = maxi(width, image.get_width() + 8)
		height += image.get_height() + 8
	if images.is_empty():
		return
	var atlas := Image.create(width, height, false, Image.FORMAT_RGBA8)
	atlas.fill(Color.TRANSPARENT)
	atlas.fill_rect(Rect2i(0, 0, 16, 16), Color.WHITE)
	var y := 16
	for key in ["chart_star_glow", "chart_sparkle"]:
		if not images.has(key):
			continue
		var image: Image = images[key]
		var origin := Vector2i(8, y + 8)
		atlas.blit_rect(image, Rect2i(Vector2i.ZERO, image.get_size()), origin)
		_particle_regions[key] = Rect2(Vector2(origin), image.get_size())
		y += image.get_height() + 8
	atlas.generate_mipmaps()
	_particle_atlas = ImageTexture.create_from_image(atlas)
	_particle_atlas_size = Vector2(atlas.get_size())
	_particle_white_uv = Vector2(8, 8) / _particle_atlas_size


func _process(delta: float) -> void:
	if _suspended or _sampling:
		return
	if playing or settled:
		ambient_time += delta
	if skipped and not settled:
		_skip_remaining = maxf(0.0, _skip_remaining - delta)
		if _skip_remaining <= 0.0:
			settle()
	changed.emit()
	_sync_process()


func _sync_process() -> void:
	set_process(not _suspended and not _sampling
		and (playing or (skipped and not settled) or has_afterglow() or rotate_player.is_playing()))


func reset_for_board() -> void:
	finish_player.stop()
	rotate_player.stop()
	stop_audio()
	finish_time = 0.0
	ambient_time = 0.0
	_natural_finish = false
	rotate_reveal = 1.0
	playing = false
	settled = false
	skipped = false
	_sampling = false
	_skip_remaining = 0.0
	_update_lamp()


func begin(kind: String = "A", streak: int = 0) -> void:
	tier = kind if LENGTHS.has(kind) else "A"
	duration = float(LENGTHS[tier])
	finish_time = 0.0
	ambient_time = 0.0
	_natural_finish = false
	playing = true
	settled = false
	skipped = false
	_sampling = false
	_skip_remaining = 0.0
	finish_player.play("finish_" + tier.to_lower())
	finish_player.advance(0.0)
	if reduced_motion or _suspended:
		settle()
	else:
		play_snap(streak)
		_play_voice("chart_rotate", false, 0.80, -12.0)
	_update_lamp()
	changed.emit()


func _on_finished(animation: StringName) -> void:
	if String(animation).begins_with("finish_") and not skipped:
		settle(true)


func skip() -> void:
	if not can_skip():
		return
	finish_player.stop()
	stop_audio()
	skipped = true
	_natural_finish = false
	_sampling = false
	playing = false
	_skip_remaining = 0.15
	_sync_process()
	changed.emit()


func settle(natural := false) -> void:
	var was_settled := settled
	finish_player.stop()
	_natural_finish = natural
	if not natural:
		stop_audio()
	finish_time = duration
	playing = false
	settled = true
	_skip_remaining = 0.0
	_update_lamp()
	changed.emit()
	if not was_settled:
		finished.emit()


func set_reduced_motion(value: bool) -> void:
	reduced_motion = value
	if value:
		stop_audio()
		if playing or skipped or _natural_finish:
			settle()
		rotate_player.stop()
		rotate_reveal = 1.0
	_update_lamp()


func set_suspended(value: bool) -> void:
	if value == _suspended:
		return
	_suspended = value
	if value:
		stop_audio()
		finish_player.pause()
		rotate_player.pause()
	elif playing or skipped or _natural_finish:
		settle()
	else:
		rotate_reveal = 1.0
	_update_lamp()


func set_ambient_blocked(value: bool) -> void:
	if value != _ambient_blocked:
		_ambient_blocked = value
		_update_lamp()


func _update_lamp() -> void:
	var animated := playing or (skipped and not settled)
	if reduced_motion or _ambient_blocked or _suspended or _sampling or not animated:
		lamp_player.pause()
	else:
		lamp_player.play("ambient_lamp")
	_sync_process()
	changed.emit()


func lamp_alpha() -> float:
	var ambient := 0.85 if reduced_motion or _ambient_blocked or _suspended else 0.85 + 0.09 * sin(lamp_phase)
	var dim := _lamp_dim if _live() else (0.56 if _natural_finish else 0.0)
	return lerpf(ambient, 0.24, dim)


func reveal_rotate() -> void:
	rotate_player.stop()
	if reduced_motion:
		rotate_reveal = 1.0
	else:
		rotate_player.play("rotate_reveal")
		rotate_player.advance(0.0)
	_sync_process()
	changed.emit()


func rotation_alpha() -> float:
	return 1.0 - pow(1.0 - clampf(rotate_reveal, 0, 1), 3)


func rotation_offset() -> float:
	return -4.0 * (1.0 - rotation_alpha())


func clean_picture_visible() -> bool:
	return settled or skipped or (playing and finish_time >= 0.16 - TRACK_EPSILON)


func edit_alpha() -> float:
	return 0.0 if settled or skipped else 1.0 - smoothstep(0.0, 1.0, _edit_fade)


func skip_alpha() -> float:
	if not playing or skipped or settled:
		return 0.0
	return smoothstep(0.0, 1.0, _skip_reveal) * (1.0 - smoothstep(0.0, 1.0, _skip_fade))


func card_alpha() -> float:
	if settled:
		return 1.0
	if skipped:
		return 0.0
	return 1.0 - pow(1.0 - _card_reveal, 4.0)


func can_skip() -> bool:
	return _live() and finish_time >= 0.15 - TRACK_EPSILON and finish_time < float(SKIP_END[tier]) - TRACK_EPSILON


func can_return() -> bool:
	return not _suspended and (settled or (_live() and finish_time >= float(CARD_START[tier]) + RETURN_LAG - TRACK_EPSILON))


func return_alpha() -> float:
	return 1.0 if settled else (smoothstep(0.0, 1.0, _return_reveal) if _live() else 0.0)


func theatre_active() -> bool:
	return _live() or has_afterglow()


func _live() -> bool:
	return playing and not skipped and not _suspended and not reduced_motion


func stage_alpha() -> float:
	if _live():
		return _stage
	return 0.42 if _natural_finish and not _suspended else 0.0


func ring_alpha() -> float:
	return _ring if _live() else 0.0


func flash_alpha() -> float:
	return _flash if _live() else 0.0


func has_afterglow() -> bool:
	return _natural_finish and tier != "C" and not reduced_motion and not _suspended and ambient_time < duration + AFTERGLOW_TAIL


func frame_scale() -> float:
	if not _live():
		return 1.0
	var beat := ignition_time()
	var rebound := 0.16 if tier == "C" else 0.25
	if finish_time >= beat and finish_time < beat + rebound:
		var start := 0.86 if tier == "C" else 0.74
		var peak := 1.04 if tier == "C" else 1.06
		return minf(peak, Tween.interpolate_value(start, peak - start, finish_time - beat,
			rebound, Tween.TRANS_BACK, Tween.EASE_OUT))
	return _frame_zoom


func frame_focus() -> float:
	return _focus_mix if _live() else 0.0


func frame_offset() -> Vector2:
	if not _live():
		return Vector2.ZERO
	return _shake(finish_time, 0.0, 2.5) + _shake(finish_time, ignition_time(), 3.5)


func ignition_time() -> float:
	return 0.52 if tier == "C" else 1.05


func picture_light() -> float:
	return _picture_light if _live() else 1.0


func goal_alpha() -> float:
	return 1.0 - _goal_exit if _live() else 1.0


func navigation_alpha() -> float:
	return lerpf(0.60, 1.0, goal_alpha())


static func _shake(time: float, start: float, amplitude: float) -> Vector2:
	var passed := time - start
	if passed < 0.0 or passed > 0.14:
		return Vector2.ZERO
	var envelope := pow(1.0 - passed / 0.14, 2.0)
	return Vector2(sin(passed * 103.0), -0.44 * sin(passed * 93.0)) * amplitude * envelope


func last_piece_scale() -> float:
	if not _live():
		return 1.0
	if finish_time < 0.065:
		return lerpf(1.06, 0.97, smoothstep(0.0, 0.065, finish_time))
	return lerpf(0.97, 1.0, smoothstep(0.065, 0.16, finish_time))


func card_scale() -> float:
	if not _live() or finish_time < float(CARD_START[tier]):
		return 1.0
	var elapsed := finish_time - float(CARD_START[tier])
	if elapsed < 0.145:
		return lerpf(0.90, 1.02, 1.0 - pow(1.0 - elapsed / 0.145, 3.0))
	return lerpf(1.02, 1.0, smoothstep(0.145, duration - float(CARD_START[tier]), elapsed))


func seal_contact() -> float:
	return float(CARD_START[tier]) + 0.08


func seal_visible() -> bool:
	return settled or (_live() and finish_time > float(CARD_START[tier]))


func card_impact() -> float:
	var age := finish_time - seal_contact()
	return 2.0 * exp(-22.0 * age) * cos(45.0 * age) if _live() and age >= 0.0 and age < 0.18 else 0.0


func weld_phase(distance: int) -> float:
	if not _live() or finish_time < 0.16:
		return -1.0
	return (_weld - mini(distance, 2) * 0.20) / 0.60


func set_sound_enabled(value: bool) -> void:
	sound_enabled = value
	if not value:
		stop_audio()


func play_sfx(id: String) -> void:
	# Reduced motion removes presentation cues, not feedback for deliberate actions.
	_play_voice(id, true, 1.0, -3.0 if id == "chart_select" else 0.0, true)


func play_reference(opening: bool, peek := false) -> void:
	if opening:
		_play_voice("chart_page", true, 1.0, -2.0, true)
	elif peek:
		_play_voice("chart_page", true, 0.84, -8.5, true)
	else:
		_play_voice("chart_page", true, 0.88, -5.5, true)


func play_snap(streak: int) -> void:
	var rise := clampi(streak - 1, 0, 5)
	var pitch := 1.0 + float(rise) * .02
	var primary := _play_voice("chart_snap", true, pitch, 0.0, true)
	if primary != null and rise > 0 and not reduced_motion:
		# A quiet octave colors the same landing; it is not a second game cue.
		_play_voice("chart_snap", false, pitch * 2.0, -32.0 + rise, true)


func play_entry_anchor() -> void:
	# Entry is presentation, so muted/reduced/suspended states suppress it.
	_play_voice("chart_select", false, .88, -11.0)


func _play_voice(id: String, report: bool, pitch := 1.0, volume := 0.0, user_action := false) -> AudioStreamPlayer:
	if not sound_enabled or (reduced_motion and not user_action) or _suspended or _sampling or not _streams.has(id) or _voices.is_empty():
		return null
	var voice := _voices[_voice_index % _voices.size()]
	_voice_index += 1
	voice.stop()
	voice.pitch_scale = pitch
	voice.volume_db = volume
	voice.stream = _streams[id]
	voice.play()
	if report:
		cue_played.emit(id)
	return voice


func _cue(id: String) -> void:
	if not _live():
		return
	if id == "chart_astrolabe_spin":
		var interval := 0.28 if tier == "C" else 0.63
		_spin_voice = _play_voice(id, true, 0.65 / interval)
		return
	if id == "chart_illuminate" and _spin_voice != null:
		_spin_voice.stop()
		_spin_voice = null
	_play_voice(id, true)


func stop_audio() -> void:
	for voice in _voices:
		voice.stop()
	_spin_voice = null


func _exit_tree() -> void:
	stop_audio()


func sample_finish(seconds: float) -> void:
	# Captures sample the actual AnimationPlayer, not a parallel debug clock.
	_sampling = true
	stop_audio()
	lamp_player.pause()
	rotate_player.pause()
	skipped = false
	settled = seconds >= duration
	_natural_finish = settled
	playing = not settled
	finish_player.play("finish_" + tier.to_lower())
	finish_player.seek(clampf(seconds, 0.0, duration), true)
	finish_player.pause()
	_sync_process()
	changed.emit()


func _ring_extent(frame: Rect2, stage: Rect2) -> float:
	var target := maxf(frame.size.x * 1.60, frame.size.y * 1.24)
	var vertical := 2.0 * minf(frame.get_center().y - stage.position.y, stage.end.y - frame.get_center().y)
	return minf(target, minf(stage.size.x - 4.0, vertical)) * lerpf(0.78, 1.0, ring_alpha())


func outer_ring_exposure(frame: Rect2, stage: Rect2) -> float:
	# Outer brass rail is at r=236 on the authored 512 px plate.
	var radius := _ring_extent(frame, stage) * (236.0 / 512.0)
	var visible := 0
	for i in 720:
		var point := frame.get_center() + Vector2.from_angle(TAU * i / 720.0) * radius
		if stage.has_point(point) and not frame.has_point(point):
			visible += 1
	return visible / 720.0


func paint_instruments(canvas: CanvasItem, frame: Rect2, stage: Rect2) -> void:
	var alpha := ring_alpha()
	var center := frame.get_center()
	if alpha > 0.002:
		var extent := _ring_extent(frame, stage)
		var angle := deg_to_rad(36.0 if tier == "C" else 72.0) * _ring_turn
		_instrument(canvas, "astrolabe_outer_ring", center, extent, angle, alpha)
		_instrument(canvas, "astrolabe_inner_arc", center, extent * 0.87, -angle * 1.5, alpha)
	var age := finish_time - ignition_time()
	var strength := flash_alpha()
	if age < 0.0 or strength <= 0.001:
		return
	_glow(canvas, stage, center, stage.size.x * 1.08, strength * 0.94)


func paint_burst_light(canvas: CanvasItem, center: Vector2, stage: Rect2) -> void:
	var strength := flash_alpha()
	var age := finish_time - ignition_time()
	if age < 0.0 or strength <= 0.001:
		return
	var light := canvas.material as ShaderMaterial
	light.set_shader_parameter("stage_bounds", Vector4(stage.position.x, stage.position.y, stage.end.x, stage.end.y))
	light.set_shader_parameter("origin", center)
	light.set_shader_parameter("beam_angle", 0.35 + age * 0.27)
	light.set_shader_parameter("beam_strength", strength)
	light.set_shader_parameter("outer_wave", _wave(stage, age, false))
	light.set_shader_parameter("inner_wave", Vector2.ZERO if tier == "C" else _wave(stage, age - 0.07, true))
	canvas.draw_rect(stage, Color.WHITE)


func _lighthouse_beam(canvas: CanvasItem, clip: Rect2, origin: Vector2, angle: float, reach: float,
		strength: float, index: int) -> void:
	var direction := Vector2.from_angle(angle)
	var wing := direction.orthogonal() * (0.064 + float(index % 3) * 0.014) * reach
	var tip := origin + direction * reach
	var stem := origin + direction * (reach * 0.24)
	var points := PackedVector2Array([origin, stem + wing * 0.40, tip + wing, tip,
		tip - wing, stem - wing * 0.40])
	for i in points.size():
		points[i] = points[i].clamp(clip.position, clip.end)
	var colors := PackedColorArray([Color("#ffd78c", strength * 0.46), Color(GOLD, strength * 0.13),
		Color(GOLD, 0), Color("#ffd080", strength * 0.30), Color(GOLD, 0), Color(GOLD, strength * 0.13)])
	RenderingServer.canvas_item_add_triangle_array(canvas.get_canvas_item(), _beam_indices, points, colors)


func _wave(stage: Rect2, age: float, inner: bool) -> Vector2:
	var life := 0.35 if tier == "C" else 0.68
	if age < 0.0 or age >= life:
		return Vector2.ZERO
	var amount := age / life
	var radius := lerpf(stage.size.x * (0.25 if inner else 0.37), stage.size.length() * 0.70,
		1.0 - pow(1.0 - amount, 2.1))
	return Vector2(radius, pow(1.0 - amount, 1.2))


func _instrument(canvas: CanvasItem, key: String, center: Vector2, extent: float, rotation: float, alpha: float) -> void:
	if extent <= 0.0 or not _textures.has(key):
		return
	var size := Vector2.ONE * extent
	canvas.draw_set_transform(center, rotation)
	canvas.draw_texture_rect(_textures[key], Rect2(-size * 0.5, size), false, Color(1, 1, 1, alpha))
	canvas.draw_set_transform(Vector2.ZERO)


func paint_picture(canvas: CanvasItem, board: Rect2, marks: Dictionary) -> void:
	if not _live():
		return
	if _sweep > 0.0 and _sweep < 1.0:
		var tall := board.size.y * 1.24
		var wide := tall * 0.50
		var x := lerpf(board.position.x - wide * 0.76, board.end.x - wide * 0.23, _sweep)
		var y := lerpf(board.position.y - tall * 0.06, board.position.y - tall * 0.17, _sweep)
		_texture(canvas, board, "chart_sheen_sweep", Rect2(x, y, wide, tall), pow(sin(PI * _sweep), 0.55) * 0.91)
	var boom := ignition_time()
	for i in 8:
		var age := finish_time - boom - float(i % 5) * 0.039
		if age <= 0.0 or age >= 0.43:
			continue
		var point := Vector2(0.15 + fposmod(float(i) * 0.317, 0.70), 0.16 + fposmod(float(i) * 0.411, 0.68))
		var pulse := sin(PI * age / 0.43)
		_star(canvas, board, board.position + point * board.size, 14.0 + float(i % 3) * 4.0, pulse * 0.76)
	if tier == "B" and not marks.is_empty():
		_light_landmarks(canvas, board, marks)


func paint_trim(canvas: CanvasItem, frame: Rect2, stage: Rect2) -> void:
	if not _live():
		return
	var boom := ignition_time()
	for i in 4:
		var at: Vector2 = frame.position + [Vector2(0.035, 0.032), Vector2(0.965, 0.032),
			Vector2(0.965, 0.968), Vector2(0.035, 0.968)][i] * frame.size
		var start := (0.61 if tier != "C" else 0.26) + i * 0.070
		var tuning := sin(PI * clampf((finish_time - start) / 0.30, 0.0, 1.0))
		var blast := 0.0 if finish_time < boom else pow(maxf(0.0, 1.0 - (finish_time - boom) / 0.51), 1.6)
		_glow(canvas, stage, at, 43.0, tuning * 0.70 + blast * 0.85)
		_star(canvas, stage, at, 16.0, tuning * 0.62 + blast * 0.80)


func paint_front(canvas: CanvasItem, frame: Rect2, board: Rect2, stage: Rect2, marks: Dictionary) -> void:
	_begin_particle_batch()
	if _live() and _front > 0.002:
		_paint_orbits(canvas, frame, stage)
	if _live() and tier == "B" and not marks.is_empty():
		_paint_comet(canvas, board, stage, marks)
	_paint_dust(canvas, frame, stage)
	_flush_particle_batch(canvas)


func _paint_orbits(canvas: CanvasItem, frame: Rect2, stage: Rect2) -> void:
	var center := frame.get_center()
	for i in 2:
		var bearing := -0.42 if i == 0 else 0.53
		var radius := Vector2(frame.size.x * (0.65 + 0.04 * i), frame.size.y * (0.19 + 0.04 * i))
		var phase := _ring_turn * (2.6 if i == 0 else -2.4) + i * 2.4
		for j in 58:
			var angle := phase + (PI * 1.60) * float(j) / 58.0
			var a := center + (Vector2.from_angle(angle) * radius).rotated(bearing)
			var b := center + (Vector2.from_angle(angle + PI * 1.60 / 58.0) * radius).rotated(bearing)
			var light := sin(PI * (j + 0.5) / 58.0) * _front
			_clipped_line(canvas, stage, a, b, Color("#e89936", light * 0.57), 7.0)
			_clipped_line(canvas, stage, a, b, Color("#ffdfa0", light * 0.81), 1.7)
		var tip := center + (Vector2.from_angle(phase + PI * 1.23) * radius).rotated(bearing)
		_star(canvas, stage, tip, 17.0, _front * 0.82)
	var radius := _ring_extent(frame, stage) * 0.48
	for i in 12:
		var angle := float(i) * TAU / 12.0 + _ring_turn * 2.6
		var progress := fposmod(_ring_turn * 1.07 + float(i % 5) * 0.19, 1.0)
		for j in 8:
			var start := progress * 0.68 + j * 0.043
			var stop := start + 0.043
			var a := center + Vector2.from_angle(angle + start * 1.52) * radius * (1.0 - start)
			var b := center + Vector2.from_angle(angle + stop * 1.52) * radius * (1.0 - stop)
			var light := _front * float(j + 1) / 8
			_clipped_line(canvas, stage, a, b, Color("#ffc76d", light * 0.76), 1.5)
			if j == 7:
				_star(canvas, stage, b, 7.0, light * 0.80)


func _paint_dust(canvas: CanvasItem, frame: Rect2, stage: Rect2) -> void:
	var strength := flash_alpha()
	var age := finish_time - ignition_time()
	if strength > 0.002 and age >= 0.0:
		var count := 24 if tier == "C" else 54
		for i in count:
			var ray := Vector2.from_angle(float(i) * 2.399963 + 0.12 * sin(i * 7.3))
			var variety := fposmod(float(i) * 0.617, 1.0)
			var push := (0.45 + variety * 0.78) * (1.0 - pow(1.0 - minf(age / 0.70, 1.0), 2.3))
			var start := Vector2(frame.size.x * 0.50, frame.size.y * 0.42) * ray * (0.74 + 0.21 * variety)
			var delta := stage.size * ray * push * 0.39 + Vector2(sin(age * 4.2 + i) * 7.0, -24.0 * age)
			var point := frame.get_center() + start + delta
			var light := strength * (0.63 + variety * 0.36)
			if i % 4 == 0:
				var side := lerpf(14.0, 26.0, variety)
				_glow(canvas, stage, point, side * 2.4, light * 0.82)
				if stage.grow(-side * 0.52).has_point(point):
					_burst_star(canvas, point, side * 0.5, age * (1.5 + variety * 2.4), light)
			elif i % 4 == 1:
				if stage.grow(-8).has_point(point):
					_foil(canvas, point, lerpf(7.0, 12.0, variety), age * 9 + i, light)
			else:
				var trail := point - ray * lerpf(9.0, 25.0, variety)
				_clipped_line(canvas, stage, trail, point, Color("#efa84e", light * 0.58), 2.1)
				_glow(canvas, stage, point, lerpf(8.0, 15.0, variety), light * 0.88)
				if stage.grow(-2.0).has_point(point):
					_queue_particle_disc(point, 1.1 + variety, Color("#ffe5a9", light))
	if has_afterglow() or (_live() and tier != "C" and finish_time >= (1.80 if tier == "A" else 2.25)):
		var begin := 1.80 if tier == "A" else 2.25
		var fade := 1.0 if has_afterglow() else smoothstep(begin, float(CARD_START[tier]), finish_time)
		if has_afterglow():
			fade *= 1.0 - smoothstep(duration + AFTERGLOW_TAIL - 0.5, duration + AFTERGLOW_TAIL, ambient_time)
		for i in 12:
			var p := fposmod(ambient_time * (0.28 + 0.012 * i) + i * 0.163, 1.0)
			var x := stage.position.x + stage.size.x * (0.075 + fposmod(float(i) * 0.221, 0.85))
			var y := lerpf(frame.position.y, stage.end.y - 12.0, 0.12 + float(i % 6) * 0.13)
			var at := Vector2(x + sin(p * TAU + i) * 5.0, y - p * 36.0)
			_star(canvas, stage, at, 6.0 + float(i % 3) * 1.7, sin(PI * p) * 0.42 * fade)


func _begin_particle_batch() -> void:
	_particle_vertices.clear()
	_particle_colors.clear()
	_particle_indices.clear()
	_particle_uvs.clear()
	_particle_batch_active = true


func _append_particle_triangle(a: Vector2, b: Vector2, c: Vector2, ink_a: Color, ink_b: Color, ink_c: Color) -> void:
	var base := _particle_vertices.size()
	_particle_vertices.append(a)
	_particle_vertices.append(b)
	_particle_vertices.append(c)
	_particle_colors.append(ink_a)
	_particle_colors.append(ink_b)
	_particle_colors.append(ink_c)
	_particle_indices.append(base)
	_particle_indices.append(base + 1)
	_particle_indices.append(base + 2)
	_particle_uvs.append(_particle_white_uv)
	_particle_uvs.append(_particle_white_uv)
	_particle_uvs.append(_particle_white_uv)


func _particle_triangle(a: Vector2, b: Vector2, c: Vector2, ink: Color) -> void:
	_append_particle_triangle(a, b, c, ink, ink, ink)


func _queue_particle_disc(at: Vector2, radius: float, ink: Color) -> void:
	var clear := Color(ink, 0.0)
	for i in 10:
		var a := at + Vector2.from_angle(TAU * i / 10.0) * radius
		var b := at + Vector2.from_angle(TAU * (i + 1) / 10.0) * radius
		var outer_a := at + Vector2.from_angle(TAU * i / 10.0) * (radius + 0.45)
		var outer_b := at + Vector2.from_angle(TAU * (i + 1) / 10.0) * (radius + 0.45)
		_particle_triangle(at, a, b, ink)
		_append_particle_triangle(a, outer_a, outer_b, ink, clear, clear)
		_append_particle_triangle(a, outer_b, b, ink, clear, ink)


func _queue_particle_texture(key: String, visible: Rect2, source: Rect2, tint: Color) -> void:
	var region: Rect2 = _particle_regions[key]
	var uv0 := (region.position + source.position) / _particle_atlas_size
	var uv1 := (region.position + source.end) / _particle_atlas_size
	var a := visible.position
	var b := Vector2(visible.end.x, visible.position.y)
	var c := visible.end
	var d := Vector2(visible.position.x, visible.end.y)
	var base := _particle_vertices.size()
	_particle_triangle(a, b, c, tint)
	_particle_triangle(a, c, d, tint)
	var quad_uvs := [uv0, Vector2(uv1.x, uv0.y), uv1, Vector2(uv0.x, uv1.y)]
	for i in 3:
		_particle_uvs[base + i] = quad_uvs[i]
		_particle_uvs[base + 3 + i] = quad_uvs[[0, 2, 3][i]]


func _flush_particle_batch(canvas: CanvasItem) -> void:
	if not _particle_indices.is_empty():
		RenderingServer.canvas_item_add_triangle_array(canvas.get_canvas_item(), _particle_indices,
			_particle_vertices, _particle_colors, _particle_uvs, _particle_empty_indices, _particle_empty_weights,
			_particle_atlas.get_rid() if _particle_atlas != null else RID())
	_particle_batch_active = false


func _burst_star(canvas: CanvasItem, at: Vector2, radius: float, angle: float, alpha: float) -> void:
	var ink := Color("#ffedb9", alpha * 0.89)
	var previous := at + Vector2.from_angle(angle) * radius
	for i in range(1, 9):
		var distance := radius if i % 2 == 0 else radius * 0.195
		var next := at + Vector2.from_angle(i * PI * 0.25 + angle) * distance
		_particle_triangle(at, previous, next, ink)
		previous = next


func _foil(canvas: CanvasItem, at: Vector2, size: float, phase: float, alpha: float) -> void:
	var turn := absf(cos(phase))
	var across := Vector2.from_angle(phase * 0.36) * size * (0.14 + turn * 0.40)
	var along := across.orthogonal().normalized() * size * 0.50
	var tint := Color(Color("#c07a30").lerp(Color("#ffda88"), turn), alpha)
	_particle_triangle(at - along, at + across, at + along, tint)
	_particle_triangle(at - along, at + along, at - across, tint)


func paint_seal(canvas: CanvasItem, card: Rect2, button: Rect2, stage: Rect2, size: float) -> void:
	if not seal_visible():
		return
	var at := Vector2(card.end.x - size * 0.60 - 7, card.position.y + size * 0.47 + 4)
	var extent := size
	var tilt := -8.0
	var alpha := 1.0
	var age := finish_time - seal_contact()
	if _live():
		if age < 0.0:
			var fall := clampf(1.0 + age / 0.08, 0.0, 1.0)
			var eased := pow(fall, 1.65)
			at += Vector2(10.0, -46.0) * (1.0 - eased)
			extent *= lerpf(1.65, 0.94, eased)
			tilt = lerpf(-24.0, -8.0, eased)
			alpha = lerpf(0.48, 1.0, fall)
		elif age < 0.22:
			var settle := smoothstep(0.0, 0.17, age)
			extent *= lerpf(0.94, 1.0, settle)
			var dust := 1.0 - smoothstep(0.0, 0.22, age)
			for i in 14:
				var direction := Vector2.from_angle(TAU * i / 14.0 + 0.2)
				var point := at + direction * (size * 0.36 + (28.0 + float(i % 4) * 5.0) * settle)
				_star(canvas, stage, point, 5.4 + float(i % 4), dust * 0.98)
	_instrument(canvas, "observatory_wax_seal", at, extent, deg_to_rad(tilt), alpha)
	var time := finish_time - seal_contact()
	if _live() and return_alpha() > 0.0 and time > 0.0 and time < 0.18:
		var along := time / 0.18
		var shine := Rect2(Vector2(lerpf(button.position.x - 34, button.end.x, along), button.position.y + 4),
			Vector2(51, button.size.y - 8))
		_texture(canvas, button.grow(-7), "chart_sheen_sweep", shine, sin(PI * along) * 0.72)


func _paint_comet(canvas: CanvasItem, board: Rect2, stage: Rect2, marks: Dictionary) -> void:
	var route: Array = marks.get("route", [])
	var fade := smoothstep(1.05, 1.15, finish_time) * (1.0 - smoothstep(2.10, 2.25, finish_time))
	if route.size() < 2 or fade <= 0.001:
		return
	var points := PackedVector2Array()
	for mark in route:
		points.append(board.position + _mark_point(mark) * board.size)
	for landmark in [Vector2(0.78, 0.173), Vector2(0.91, 0.088), Vector2(0.99, 0.018)]:
		points.append(board.position + landmark * board.size)
	var exit_x := minf(stage.end.x - 22.0, board.end.x + 26.0)
	points.append(Vector2(exit_x, board.position.y - board.size.y * 0.115))
	points.append(Vector2(exit_x - 11.0, maxf(stage.position.y + 23.0, board.position.y - board.size.y * 0.178)))
	var path := Curve2D.new()
	path.bake_interval = 3.0
	for i in points.size():
		var before := points[maxi(i - 1, 0)]
		var after := points[mini(i + 1, points.size() - 1)]
		var tangent := (after - before) / 6.0
		path.add_point(points[i], -tangent, tangent)
	var total := path.get_baked_length()
	var front := total * clampf(_route_progress, 0.0, 1.0)
	var tail := maxf(0.0, front - total * 0.48)
	_paint_comet_ribbon(canvas, path, tail, front, fade)
	for i in range(1, 9):
		var behind := front - 8.0 * i
		if behind <= 0.0:
			break
		var point := path.sample_baked(behind, true)
		var tangent := path.sample_baked(behind + 2.0, true) - path.sample_baked(behind - 2.0, true)
		point += tangent.normalized().orthogonal() * sin(i * 2.4 + finish_time * 4.0) * (4.0 + i * 1.15)
		var spark := fade * (0.94 - i * 0.068)
		_star(canvas, stage, point, 12.0 + float(i % 3) * 2.0, spark)
		if stage.grow(-2.0).has_point(point):
			_queue_particle_disc(point, 0.85 + float(i % 3) * 0.20, Color("#ffe1a0", spark))
	var head := path.sample_baked(front, true)
	_glow(canvas, stage, head, 61.0, fade * 0.95)
	_star(canvas, stage, head, 46.0, fade)
	_star(canvas, stage, head, 46.0, fade * 0.83)
	if stage.grow(-2.0).has_point(head):
		_queue_particle_disc(head, 1.7, Color("#fff2cf", fade))


func _paint_comet_ribbon(canvas: CanvasItem, path: Curve2D, tail: float, front: float, fade: float) -> void:
	var span := front - tail
	if span < 0.25:
		return
	var segments := maxi(2, ceili(span / 3.0))
	_ribbon_vertices.clear()
	_ribbon_colors.clear()
	_ribbon_indices.clear()
	var rails := [-1.0, -0.28, 0.0, 0.28, 1.0]
	# Adjacent cross sections share vertices. The first collapses to the dim tail tip.
	for row in segments + 1:
		var progress := float(row) / segments
		var offset := lerpf(tail, front, progress)
		var point := path.sample_baked(offset, true)
		var tangent := path.sample_baked(offset + 1.5, true) - path.sample_baked(offset - 1.5, true)
		var normal := tangent.normalized().orthogonal()
		var width := 9.0 * pow(progress, 0.85) * (1.0 - 0.16 * smoothstep(0.80, 1.0, progress))
		var light := fade * pow(progress, 0.78) * (1.0 - 0.52 * smoothstep(0.92, 1.0, progress))
		var amber := Color("#f8ad50", light * 0.64)
		var cream := Color("#ffedba", light * 0.93)
		var rail_colors := [Color(amber, 0.0), amber, cream, amber, Color(amber, 0.0)]
		for band in rails.size():
			_ribbon_vertices.append(point + normal * width * float(rails[band]))
			_ribbon_colors.append(rail_colors[band])
		if row == 0:
			continue
		for band in rails.size() - 1:
			var a := (row - 1) * rails.size() + band
			var b := a + rails.size()
			_ribbon_indices.append_array(PackedInt32Array([a, b, a + 1, a + 1, b, b + 1]))
	var owns_batch := not _particle_batch_active
	if owns_batch:
		_begin_particle_batch()
	var base := _particle_vertices.size()
	for i in _ribbon_vertices.size():
		_particle_vertices.append(_ribbon_vertices[i])
		_particle_colors.append(_ribbon_colors[i])
		_particle_uvs.append(_particle_white_uv)
	for index in _ribbon_indices:
		_particle_indices.append(base + index)
	if owns_batch:
		_flush_particle_batch(canvas)


func _light_landmarks(canvas: CanvasItem, board: Rect2, marks: Dictionary) -> void:
	for mark in marks.get("lights", []):
		var x := float(mark.x)
		var y := float(mark.y)
		var at := board.position + Vector2(x, y) * board.size
		var start := 1.19 if y < 0.39 else (1.48 if x < 0.55 else 1.68)
		var life := 0.54 if y < 0.39 else 0.57
		var pulse := sin(PI * clampf((finish_time - start) / life, 0.0, 1.0))
		_glow(canvas, board, at, float(mark.size) * board.size.x * 1.13, pulse * minf(float(mark.strength) * 1.45, 0.92))
		if float(mark.size) < 0.06:
			_star(canvas, board, at, 10, pulse * 0.62)
		if x > 0.80 and y > 0.55 and y < 0.65 and pulse > 0.0:
			_lighthouse_beam(canvas, board, at, -2.39 + (finish_time - start) * 1.38,
				board.size.x * 0.50, pulse * 0.83, 1)


func _mark_point(value) -> Vector2:
	return value if value is Vector2 else Vector2(float(value[0]), float(value[1]))


func _star(canvas: CanvasItem, clip: Rect2, at: Vector2, side: float, alpha: float) -> void:
	_texture(canvas, clip, "chart_sparkle", Rect2(at - Vector2.ONE * side * 0.5, Vector2.ONE * side), alpha)


func _glow(canvas: CanvasItem, clip: Rect2, at: Vector2, side: float, alpha: float) -> void:
	_texture(canvas, clip, "chart_star_glow", Rect2(at - Vector2.ONE * side * 0.5, Vector2.ONE * side), alpha)


func _texture(canvas: CanvasItem, clip: Rect2, key: String, box: Rect2, alpha: float) -> void:
	if alpha <= 0.001 or not _textures.has(key) or not box.intersects(clip):
		return
	var texture: Texture2D = _textures[key]
	var visible := box.intersection(clip)
	var source := Rect2((visible.position - box.position) / box.size * texture.get_size(), visible.size / box.size * texture.get_size())
	var tint := Color(1, 1, 1, minf(alpha, 1.0))
	if _particle_batch_active and _particle_regions.has(key):
		_queue_particle_texture(key, visible, source, tint)
		return
	canvas.draw_texture_rect_region(texture, visible, source, tint)


func _queue_particle_line(a: Vector2, b: Vector2, tint: Color, width: float) -> void:
	var direction := (b - a).normalized()
	if direction == Vector2.ZERO:
		return
	var edge := direction.orthogonal() * width * 0.5
	var feather := direction.orthogonal() * minf(0.65, width * 0.5)
	var clear := Color(tint, 0.0)
	_particle_triangle(a + edge, b + edge, b - edge, tint)
	_particle_triangle(a + edge, b - edge, a - edge, tint)
	_append_particle_triangle(a + edge, b + edge, b + edge + feather, tint, tint, clear)
	_append_particle_triangle(a + edge, b + edge + feather, a + edge + feather, tint, clear, clear)
	_append_particle_triangle(a - edge, b - edge - feather, b - edge, tint, clear, tint)
	_append_particle_triangle(a - edge, a - edge - feather, b - edge - feather, tint, clear, clear)


func _clipped_line(canvas: CanvasItem, clip: Rect2, a: Vector2, b: Vector2, tint: Color, width: float) -> void:
	var inset := clip.grow(-width * 0.5 - 1.0)
	var delta := b - a
	var low := 0.0
	var high := 1.0
	var p := [-delta.x, delta.x, -delta.y, delta.y]
	var q := [a.x - inset.position.x, inset.end.x - a.x, a.y - inset.position.y, inset.end.y - a.y]
	for i in 4:
		if absf(p[i]) < 0.0001:
			if q[i] < 0.0:
				return
			continue
		var ratio: float = q[i] / p[i]
		if p[i] < 0.0:
			low = maxf(low, ratio)
		else:
			high = minf(high, ratio)
		if low > high:
			return
	var start := a + delta * low
	var end := a + delta * high
	if _particle_batch_active:
		_queue_particle_line(start, end, tint, width)
	else:
		canvas.draw_multiline(PackedVector2Array([start, end]), tint, width, true)
