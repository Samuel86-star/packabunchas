extends Node
## BW-M-04: presentation only. The caller owns rules, persistence and routing.
## Completion time uses the authored AnimationPlayer; entrance uses a short UI clock.
## View offsets are radians (angle), normalized tilt and a multiplicative zoom.
signal changed
signal finished
signal cue_played(id: String)

const MOTION := preload("res://scenes/bridge-workshop/bridge_motion.tres")
const LENGTHS := {"A": 3.15, "B": 3.60, "C": 1.55}
const CARD := {"A": 2.85, "B": 3.30, "C": 1.25}
const CARD_SETTLE := .11
const SEAL_FALL := .08
const AUDIO_IDS := ["bridge_pickup", "bridge_rotate", "bridge_place", "bridge_reject", "bridge_layer", "bridge_truck_go", "bridge_skiff_go", "bridge_trial_fail", "bridge_cross_climax", "bridge_seal_stamp"]
# Entrance never owns trial controls or mutates the attempt.
var entrance_playing := false
var entrance_time := 0.55
var entrance_duration := 0.55
var entrance_goal_shift := 0.0
var entrance_alpha := 1.0
var entrance_sweep := -1.0
var entrance_upper := 0.0
var entrance_lower := 0.0
var entrance_preset_lift := 0.0
var entrance_receipt_alpha := 0.0
var entrance_receipt_shift := 0.0
var _entrance_old_receipt := false
var _entrance_slots := 0
var _entrance_sampling := false
var _entrance_cued := false
var time := 0.0
var tier := "A"
var duration := 3.15
var playing := false
var settled := false
var failed := false
var skipped := false
var reduced_motion := false
var sound_enabled := true
var observation := 0.0
var angle := 0.0
var tilt := 0.0
var zoom := 1.0
var editor_alpha := 1.0
var editor_shift := 0.0
var goal_alpha := 1.0
var goal_shift := 0.0
var dusk := 0.0
var lamp_energy := 0.88
var shake := Vector2.ZERO
var skip_visible := false
var skip_enabled := false
var skip_alpha := 0.0
var receipt_visible := false
var receipt_enabled := false
var receipt_alpha := 0.0
var receipt_scale := 1.0
var receipt_bounce := 0.0
var receipt_settled := false
var return_alpha := 0.0
var seal_scale := 1.0
var seal_angle := deg_to_rad(-6.0)
var seal_offset := Vector2.ZERO
var seal_alpha := 0.0
var controls_restored := true
var navigation_alpha := 1.0
var sweep_progress := -1.0
var probe_energy := 0.0
var upper_phase := false
var lower_phase := false
var upper_progress := 0.0
var lower_progress := 0.0
var ambient_time := 0.0
var player: AnimationPlayer
var _editor_exit := 0.0
var _goal_exit := 0.0
var _observation := 0.0
var _orbit := 0.0
var _zoom := 1.0
var _dusk := 0.0
var _lamp := 0.88
var _ring := 0.0
var _rays := 0.0
var _sweep := -1.0
var _diagnosis: Dictionary = {}
var _prior_view := 0.0
var _sampling := false
var _suspended := false
var _ambient_blocked := false
var _natural_finish := false
var _skip_remaining := 0.0
var _voices: Array[AudioStreamPlayer] = []
var _streams: Dictionary = {}
var _textures: Dictionary = {}
var _voice_index := 0
var _theatre: ColorRect
var _burst: ColorRect
var _trail_meshes := {"truck":ArrayMesh.new(),"skiff":ArrayMesh.new(),"escort":ArrayMesh.new()}
var _stage := Rect2()
var _stage_safe_bottom := 0.0
var _center := Vector2.ZERO

func _ready() -> void:
	player = AnimationPlayer.new()
	player.name = "BridgeTimeline"
	add_child(player)
	player.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
	player.add_animation_library("", MOTION)
	for i in 5:
		var voice := AudioStreamPlayer.new()
		voice.bus = &"SFX"
		add_child(voice)
		_voices.append(voice)
	for id in AUDIO_IDS:
		var path := "res://assets/bridge-play/%s.wav" % id
		if ResourceLoader.exists(path):
			_streams[id] = load(path)
	for id in ["bridge_pass_seal"]:
		var path := "res://assets/bridge-play/%s.png" % id
		if ResourceLoader.exists(path):
			_textures[id] = load(path)
	for id in ["chart_sparkle", "chart_star_glow"]:
		_textures[id] = load("res://assets/chart-play/%s.png" % id)

func start(kind: String, diagnosis: Dictionary, prior_view: float) -> void:
	stop()
	tier = {"standard": "A", "grand": "B", "replay": "C"}.get(kind, kind)
	if not LENGTHS.has(tier):
		tier = "A"
	_diagnosis = diagnosis.duplicate(true)
	_prior_view = prior_view
	failed = not bool(diagnosis.get("passed", diagnosis.get("cleared", false)))
	duration = 1.70 if failed else float(LENGTHS[tier])
	playing = true
	controls_restored = false
	player.play("diagnosis" if failed else "finish_" + tier.to_lower())
	player.advance(0.0)
	if reduced_motion or _suspended:
		_settle(false)
	else:
		_fire_cues(-0.01, 0.0)
		_refresh()
	changed.emit()

func restore_result(prior_view: float) -> void:
	stop()
	tier = "C"
	duration = LENGTHS.C
	_prior_view = prior_view
	# No animation or cues are started when reopening a durable result.
	time = duration
	settled = true
	_refresh()
	changed.emit()

func _process(delta: float) -> void:
	if not _suspended and entrance_playing and not _entrance_sampling:
		var before := entrance_time
		entrance_time = minf(entrance_duration, entrance_time + delta)
		_fire_entrance_cues(before, entrance_time)
		_refresh_entrance()
	if _suspended or _sampling:
		return
	if not reduced_motion and not _ambient_blocked:
		ambient_time += delta
	if skipped and not settled:
		_skip_remaining = maxf(0.0, _skip_remaining - delta)
		if _skip_remaining <= 0.000001:
			_settle(false)
	elif playing:
		var previous := time
		player.advance(delta)
		_fire_cues(previous, time)
		if time >= duration - 0.00001:
			_settle(true)
	_refresh()
	changed.emit()

func _refresh() -> void:
	var active := playing and not skipped and not _suspended and not reduced_motion
	angle = deg_to_rad(18.0) * _orbit if active and not failed else 0.0
	tilt = .06 * _orbit if active and not failed else 0.0
	zoom = _zoom if active and not failed else 1.0
	dusk = _dusk if active and not failed else (.38 if _natural_finish else 0.0)
	lamp_energy = _lamp if active and not failed else 1.08 if settled and not failed else .88
	shake = Vector2.ZERO
	upper_phase = false
	lower_phase = false
	if failed:
		observation = _prior_view
		if active:
			if time < .85:
				observation = lerpf(_prior_view, 1.0, smoothstep(0, .12, time))
			else:
				observation = lerpf(1.0, -1.0, smoothstep(.85, .97, time))
				observation = lerpf(observation, _prior_view, smoothstep(1.58, 1.70, time))
		editor_alpha = 1.0
		editor_shift = 0.0
		goal_alpha = 1.0
		goal_shift = 0.0
	else:
		observation = _observation if active else 0.0
		editor_alpha = 1.0 - smoothstep(0, 1, _editor_exit) if active else (0.0 if settled or skipped else 1.0)
		editor_shift = 36.0 * (1.0 - editor_alpha)
		goal_alpha = 1.0 - smoothstep(0, 1, _goal_exit) if active else 1.0
		goal_shift = -36.0 * (1.0 - goal_alpha)
		var impact_age := time - climax_time()
		if active and impact_age >= 0.0 and impact_age < .14:
			shake = Vector2(cos(impact_age * 103), -.44 * sin(impact_age * 93)) * 3.0 * pow(1.0 - impact_age / .14, 2)
	navigation_alpha = lerpf(.60, 1.0, goal_alpha)
	sweep_progress = _sweep if active and not failed else -1.0
	probe_energy = sin(PI * clampf((time - 2.40) / .45, 0, 1)) if active and tier == "B" and not failed else 0.0
	var card_time := float(CARD[tier])
	var skip_close := card_time - .25
	skip_enabled = active and not failed and time >= .15 and time < skip_close
	skip_alpha = smoothstep(.15, .26, time) * (1.0 - smoothstep(skip_close, skip_close + .10, time)) if active and not failed else 0.0
	skip_visible = skip_alpha > .001
	receipt_visible = not failed and (settled or (active and time >= card_time))
	receipt_enabled = not _suspended and not failed and (settled or (active and time + .000001 >= seal_time()))
	receipt_alpha = 1.0 if settled and not failed else smoothstep(card_time, card_time + .10, time) if receipt_visible else 0.0
	receipt_settled = receipt_visible and (settled or time + .000001 >= card_time + CARD_SETTLE)
	return_alpha = 1.0 if settled and not failed else smoothstep(card_time + .08, card_time + .25, time) if receipt_visible else 0.0
	receipt_scale = 1.0
	receipt_bounce = 0.0
	seal_scale = 1.0
	seal_angle = deg_to_rad(-6.0)
	seal_offset = Vector2.ZERO
	seal_alpha = 1.0 if receipt_visible else 0.0
	if active and receipt_visible:
		var entry := time - card_time
		receipt_scale = lerpf(.90, 1.02, 1.0 - pow(1.0 - clampf(entry / .065, 0, 1), 3)) if entry < .065 else lerpf(1.02, 1.0, smoothstep(.065, CARD_SETTLE, entry))
		var age := time - seal_time()
		if absf(age) < .000001:
			age = 0.0
		if not receipt_settled or receipt_alpha < .85:
			seal_alpha = 0.0
		elif age < 0:
			var fall := pow(clampf((entry - CARD_SETTLE) / SEAL_FALL, 0, 1), 1.65)
			seal_scale = lerpf(1.65, .94, fall)
			seal_angle = deg_to_rad(lerpf(-22.0, -6.0, fall))
			seal_offset = Vector2(9, -42) * (1.0 - fall)
			seal_alpha = 1.0
		else:
			seal_scale = lerpf(.94, 1.0, smoothstep(0, .10, age))
			receipt_bounce = 2.0 * exp(-22 * age) * cos(45 * age) * (1.0 - smoothstep(.07, .11, age)) if age < .11 else 0.0
	controls_restored = not playing and not skipped or settled or (active and not failed and time >= (0.92 if tier == "C" else 2.90 if tier == "B" else 2.45))
	for vehicle in vehicles():
		if vehicle.kind == "truck":
			upper_phase = true
			upper_progress = vehicle.progress
		elif vehicle.kind == "skiff":
			lower_phase = true
			lower_progress = vehicle.progress
	_update_fx()

func start_entrance(slots: int, old_receipt := false) -> void:
	stop()
	entrance_time = 0.0
	entrance_duration = .15 if reduced_motion else .55
	entrance_playing = true
	_entrance_slots = mini(slots, 3)
	_entrance_old_receipt = old_receipt
	_entrance_cued = false
	_refresh_entrance()
	if not _suspended:
		_fire_entrance_cues(-.01, 0.0)
	changed.emit()

func finish_entrance() -> void:
	entrance_time = entrance_duration
	entrance_playing = false
	_entrance_sampling = false
	_refresh_entrance()

func sample_entrance(seconds: float) -> void:
	# Deterministic native capture/test clock; never emits sound.
	_entrance_sampling = true
	stop_audio()
	entrance_time = clampf(seconds, 0.0, entrance_duration)
	entrance_playing = entrance_time < entrance_duration
	_refresh_entrance()
	changed.emit()

func _refresh_entrance() -> void:
	entrance_playing = entrance_playing and entrance_time < entrance_duration
	var receipt_end := (.06 if reduced_motion else .12) if _entrance_old_receipt else 0.0
	var fade_end := .15 if reduced_motion else receipt_end + .08
	entrance_alpha = smoothstep(receipt_end, fade_end, entrance_time) if entrance_playing else 1.0
	entrance_goal_shift = -6.0 * pow(1.0 - clampf(entrance_time / .24, 0, 1), 3.0)
	entrance_sweep = clampf(entrance_time / .24, 0, 1) if entrance_playing and not reduced_motion and entrance_time < .24 else -1.0
	entrance_upper = sin(PI * clampf((entrance_time - .10) / .20, 0, 1)) if entrance_playing and not reduced_motion else 0.0
	entrance_lower = sin(PI * clampf((entrance_time - .18) / .20, 0, 1)) if entrance_playing and not reduced_motion else 0.0
	entrance_preset_lift = 8.0 * (1.0 - smoothstep(.10, .30, entrance_time)) if entrance_playing and not reduced_motion else 0.0
	entrance_receipt_alpha = 1.0 - smoothstep(0, receipt_end, entrance_time) if entrance_playing and _entrance_old_receipt else 0.0
	entrance_receipt_shift = 0.0 if reduced_motion else -5.0 * smoothstep(0, .12, entrance_time)
	if reduced_motion or not entrance_playing:
		entrance_goal_shift = 0.0

func entrance_tray(index: int) -> Dictionary:
	if not entrance_playing:
		return {"alpha":1.0, "shift":0.0}
	if reduced_motion:
		return {"alpha":entrance_alpha, "shift":0.0}
	var phase := clampf((entrance_time - .20 - index * .07) / .18, 0, 1)
	var shift := 10.0 * pow(1.0 - phase, 3) - 1.0 * sin(PI * phase)
	return {"alpha":smoothstep(0, .65, phase), "shift":shift}

func _fire_entrance_cues(before: float, after: float) -> void:
	if _entrance_sampling or _suspended:
		return
	if not _entrance_cued:
		_entrance_cued = true
		sfx("bridge_layer", -8.0)
	if reduced_motion:
		return
	# One quiet slot tick per visible piece; a late frame coalesces the ticks.
	for index in range(_entrance_slots - 1, -1, -1):
		var at := .20 + index * .07
		if at > before and at <= after:
			sfx("bridge_place", -18.0)
			break

func climax_time() -> float:
	return .62 if tier == "C" else 2.05

func seal_time() -> float:
	return float(CARD[tier]) + CARD_SETTLE + SEAL_FALL

func vehicles() -> Array:
	var result: Array = []
	if not playing or skipped or reduced_motion or _suspended:
		return result
	if failed:
		if time < .85:
			_add_vehicle(result, "truck", time / .70, not bool(_diagnosis.get("upper_clear", false)), float(_diagnosis.get("upper_stop", .35)))
		elif time < 1.58:
			_add_vehicle(result, "skiff", (time - .85) / .66, not bool(_diagnosis.get("lower_clear", false)), float(_diagnosis.get("lower_stop", .35)))
		return result
	if tier != "C":
		if time < .65:
			_add_vehicle(result, "truck", time / .65)
		elif time < 1.25:
			_add_vehicle(result, "skiff", (time - .65) / .60)
	var cross := .32 if tier == "C" else 1.75
	if time >= cross and time <= cross + .60:
		_add_vehicle(result, "truck", (time - cross) / .60)
		_add_vehicle(result, "skiff", (time - cross) / .60)
	if tier == "B" and time >= 2.15 and time <= 2.90:
		_add_vehicle(result, "escort", (time - 2.15) / .75)
	return result

func _add_vehicle(items: Array, kind: String, progress: float, blocked := false, stop_at := .35) -> void:
	var p := clampf(progress, 0, 1)
	# Lead the view into the southern opening while the hull still spans the
	# central crossing cell. Diagnosis uses the exact linear approach.
	var travel := p + 0.05 * sin(PI * p) if kind == "skiff" and not failed else p
	var along := lerpf(-.7, 3.7, travel)
	stop_at = _vehicle_stop(kind, stop_at)
	var braking := blocked and along >= stop_at
	if blocked:
		along = minf(along, clampf(stop_at, -.7, 3.7))
	var stop_fraction := clampf((stop_at + .7) / 4.4, 0, 1)
	var brake_phase := clampf((p - stop_fraction) / .20, 0, 1)
	# Recoil belongs to the waterway axis, so every camera angle sees the same stop.
	if braking and kind == "skiff":
		along = clampf(along - .08 * sin(PI * brake_phase), -.7, stop_at)
	# Keep the underway skiff to one side of the one-cell water lane.
	var lane := 1.27 if not failed else 1.5
	var at := Vector3(lane, along, 0.0) if kind == "skiff" else Vector3(along, 1.5, 2.0)
	items.append({"kind": kind, "position": at, "progress": p, "braking": braking,
		"brake_angle": deg_to_rad(-1.5 if kind == "skiff" else -5.0) * sin(PI * brake_phase) if braking else 0.0,
		"recoil": 0.0,
		"steam_count": 0 if kind == "skiff" else 2 if braking else 3 if not failed and time >= climax_time() and time < climax_time() + .35 else 0})

func _vehicle_stop(kind: String, stop_at: float) -> float:
	# Board supplies occupied-cell entrance minus .36; retain hull clearance too.
	return clampf(stop_at - (.20 if kind == "skiff" else 0.0), -.7, 3.7)

func cue_schedule() -> Array:
	if failed:
		var result: Array = [{"time": 0.0, "id": "bridge_truck_go"}, {"time": .85, "id": "bridge_skiff_go"}]
		for key in ["upper", "lower"]:
			if not bool(_diagnosis.get(key + "_clear", false)):
				var offset := 0.0 if key == "upper" else .85
				var span := .70 if key == "upper" else .66
				var stop_at := _vehicle_stop("truck" if key == "upper" else "skiff", float(_diagnosis.get(key + "_stop", .35)))
				result.append({"time": offset + clampf((stop_at + .7) / 4.4, 0, 1) * span, "id": "bridge_trial_fail"})
		return result
	var cross := .32 if tier == "C" else 1.75
	var result: Array = [{"time": cross, "id": "bridge_truck_go"}, {"time": cross, "id": "bridge_skiff_go"}, {"time": climax_time(), "id": "bridge_cross_climax"}, {"time": seal_time(), "id": "bridge_seal_stamp"}]
	if tier != "C":
		result.append_array([{"time": 0.0, "id": "bridge_truck_go"}, {"time": .65, "id": "bridge_skiff_go"}])
	if tier == "B":
		result.append({"time": 2.15, "id": "bridge_truck_go"})
	return result

func _fire_cues(before: float, after: float) -> void:
	for cue in cue_schedule():
		if float(cue.time) > before and float(cue.time) <= after + .000001:
			sfx(cue.id)

func sfx(id: String, volume_db := 0.0) -> void:
	if not sound_enabled or _suspended or _sampling:
		return
	if not id.begins_with("bridge_"):
		id = "bridge_" + id
	if reduced_motion and id not in ["bridge_pickup", "bridge_rotate", "bridge_place", "bridge_reject", "bridge_layer"]:
		return
	if not _streams.has(id) or _voices.is_empty():
		return
	var voice := _voices[_voice_index % _voices.size()]
	_voice_index += 1
	voice.stop()
	voice.stream = _streams[id]
	voice.volume_db = volume_db
	voice.play()
	cue_played.emit(id)

func stop_audio() -> void:
	for voice in _voices:
		voice.stop()

func skip() -> void:
	if not skip_enabled:
		return
	player.stop()
	stop_audio()
	_sampling = false
	playing = false
	skipped = true
	_skip_remaining = .15
	_natural_finish = false
	_refresh()
	changed.emit()

func _settle(natural: bool) -> void:
	var first := not settled
	player.stop()
	if not natural:
		stop_audio()
	time = duration
	playing = false
	settled = true
	skipped = false
	_skip_remaining = 0
	_natural_finish = natural and not failed
	_refresh()
	if first:
		finished.emit()

func stop() -> void:
	finish_entrance()
	if player != null:
		player.stop()
	stop_audio()
	time = 0
	ambient_time = 0
	playing = false
	settled = false
	failed = false
	skipped = false
	_sampling = false
	_natural_finish = false
	_skip_remaining = 0
	_refresh()

func set_reduced_motion(value: bool) -> void:
	if value and not reduced_motion and entrance_playing:
		entrance_duration = .15
		entrance_time = minf(entrance_time, entrance_duration)
	reduced_motion = value
	_refresh_entrance()
	if value:
		stop_audio()
		if playing or skipped:
			_settle(false)
	_refresh()

func set_suspended(value: bool) -> void:
	if value == _suspended:
		return
	_suspended = value
	if value:
		stop_audio()
	elif playing or skipped:
		_settle(false)
	# Boot prepares begin() while the old board is hidden/suspended. Preserve a
	# not-yet-started entrance; returning from background settles a started one.
	elif entrance_playing:
		if entrance_time > 0.0:
			finish_entrance()
		elif not _entrance_sampling:
			_fire_entrance_cues(-.01, 0.0)
	_refresh()

func set_sound_enabled(value: bool) -> void:
	sound_enabled = value
	if not value:
		stop_audio()

func lamp_alpha(index: int) -> float:
	if reduced_motion or _ambient_blocked or _suspended or playing:
		return lamp_energy
	return lamp_energy + .08 * sin(ambient_time * TAU / 6.4 + index * PI / 2)

func water_offset() -> float:
	return 0.0 if reduced_motion or _ambient_blocked or _suspended or playing else 2.5 * sin(ambient_time * TAU / 4.8)

func probe_alpha() -> float:
	if probe_energy > 0.0:
		return probe_energy
	if reduced_motion or _ambient_blocked or _suspended or playing:
		return 0.0
	return .16 * pow(maxf(0, sin(ambient_time * TAU / 7.5)), 18)

func set_ambient_blocked(value: bool) -> void:
	_ambient_blocked = value

func sample(seconds: float) -> void:
	_sampling = true
	stop_audio()
	skipped = false
	settled = seconds >= duration
	playing = not settled
	_natural_finish = settled and not failed
	player.play("diagnosis" if failed else "finish_" + tier.to_lower())
	player.seek(clampf(seconds, 0, duration), true)
	player.pause()
	_refresh()
	changed.emit()

func setup_layers(parent: CanvasItem) -> void:
	if is_instance_valid(_theatre):
		return
	_theatre = _fx_layer(parent, "bridge_theatre", 15)
	_burst = _fx_layer(parent, "bridge_burst", 23)
	_update_fx()

func _fx_layer(parent: CanvasItem, id: String, depth: int) -> ColorRect:
	var layer := ColorRect.new()
	layer.name = id
	layer.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layer.z_index = depth
	var material := ShaderMaterial.new()
	material.shader = load("res://scenes/bridge-workshop/%s.gdshader" % id)
	layer.material = material
	parent.add_child(layer)
	return layer

func layout_fx(stage: Rect2, center: Vector2, safe_bottom := 0.0) -> void:
	_stage = stage
	_stage_safe_bottom = safe_bottom
	_center = center
	_update_fx()

func _update_fx() -> void:
	if not is_instance_valid(_theatre) or _stage.size.x <= 0:
		return
	for layer in [_theatre, _burst]:
		layer.position = _stage.position
		layer.size = _stage.size
		layer.material.set_shader_parameter("canvas_size", _stage.size)
		layer.material.set_shader_parameter("center", _center - _stage.position)
		layer.material.set_shader_parameter("clock", time if _sampling or playing else ambient_time)
	_theatre.visible = dusk > .001 and not _suspended
	_theatre.material.set_shader_parameter("strength", dusk)
	_burst.visible = playing and not failed and not reduced_motion and not _suspended and (_ring > 0.001 or _rays > 0.001)
	_burst.material.set_shader_parameter("safe_bottom", _stage_safe_bottom)
	_burst.material.set_shader_parameter("age", time - climax_time())
	_burst.material.set_shader_parameter("ring_alpha", _ring)
	_burst.material.set_shader_parameter("rays_alpha", _rays)
	_burst.material.set_shader_parameter("double_ring", tier != "C")

func paint_particles(canvas: CanvasItem, stage: Rect2, center: Vector2) -> void:
	if failed or skipped or reduced_motion or _suspended:
		return
	var age := time - climax_time()
	if playing and age >= -0.00001 and age < .95:
		age = maxf(age,0.0)
		var corner_light := (0.55 + 0.45 * sin(PI * clampf(age / .70, 0, 1))) * .78
		for corner in [Vector2(.08, .09), Vector2(.92, .09), Vector2(.08, .88), Vector2(.92, .88)]:
			_star(canvas, stage.position + corner * stage.size, 12.0, corner_light, .12)
		var count := 48
		for i in count:
			var direction := Vector2.from_angle(float(i) * 2.399963)
			var speed := 170.0 + float((i * 37) % 170)
			var scatter := 18.0 + float((i * 49) % 110)
			var at := center + direction * (scatter + speed * age) * Vector2(stage.size.x / 390.0, stage.size.y / 440.0) + Vector2(0, 44 * age * age)
			var alpha := (1.0 - smoothstep(.35, .95, age)) * _edge_alpha(stage, at)
			if i % 4 == 0:
				_star(canvas, at, 7.0 + i % 6, alpha, float(i) * .3 + age * .9)
			elif i % 4 == 1:
				var side := 14.0 + i % 5 * 2.0
				canvas.draw_texture_rect(_textures.chart_star_glow, Rect2(at - Vector2.ONE * side / 2, Vector2.ONE * side), false, Color(1, 1, 1, alpha * .72))
			elif i % 4 == 2:
				# Thin turning foil, never the old large solid yellow diamonds.
				var width := .65 + 1.15 * absf(cos(age * 9 + i))
				var length := 4.5 + i % 4
				canvas.draw_set_transform(at, float(i) + age * (2.8 + i % 3))
				canvas.draw_rect(Rect2(-width / 2, -length / 2, width, length), Color("#e9cd91", alpha * .86))
				canvas.draw_set_transform(Vector2.ZERO)
			else:
				var shimmer := .55 + .45 * pow(sin(age * 17 + i), 2)
				canvas.draw_circle(at, .65 + i % 3 * .22, Color("#a7c9b1", alpha * shimmer), true, -1, true)
	if _natural_finish or (playing and time > (0.92 if tier == "C" else 2.45)):
		for i in 10:
			var phase := fposmod(ambient_time * .13 + i * .1, 1.0)
			var at := center + Vector2(sin(i * 2.4) * stage.size.x * .31, 65 - phase * 140)
			var alpha := sin(phase * PI) * .62 * _edge_alpha(stage, at)
			_star(canvas, at, 2.5 + i % 3, alpha, 0)

func paint_vehicle_trail(canvas: CanvasItem, head: Vector2, heading: Vector2, kind: String, stage: Rect2, alpha := 1.0) -> void:
	# A single shared-vertex ribbon, with curved centerline and zero-width tail.
	# Call in the same depth-sorted slot as the owning vehicle, before its sprite.
	if heading.length_squared() < .001 or reduced_motion or _suspended:
		return
	var tangent := heading.normalized()
	var normal := tangent.orthogonal()
	var length := 42.0 if kind == "skiff" else 27.0
	var vertices := PackedVector2Array()
	var colors := PackedColorArray()
	var indices := PackedInt32Array()
	var rails := [-1.0, -.35, 0.0, .35, 1.0]
	var tint := Color("#87b8a5") if kind == "skiff" else Color("#edc988")
	for row in 19:
		var progress := float(row) / 18.0
		var at := head - tangent * length * (1.0 - progress)
		at += normal * sin((1.0 - progress) * PI) * 5.0
		var width := (5.0 if kind == "skiff" else 3.0) * pow(progress, .8)
		var light := alpha * pow(progress, .7) * (1.0 - .55 * smoothstep(.85, 1.0, progress)) * _edge_alpha(stage, at)
		for rail in rails:
			vertices.append(at + normal * width * rail)
			colors.append(Color(tint, light * .55 * (1.0 - absf(rail))))
		if row > 0:
			for band in 4:
				var a := (row - 1) * 5 + band
				var b := a + 5
				indices.append_array([a, b, a + 1, a + 1, b, b + 1])
	var arrays := []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = vertices
	arrays[Mesh.ARRAY_COLOR] = colors
	arrays[Mesh.ARRAY_INDEX] = indices
	var mesh: ArrayMesh = _trail_meshes[kind]
	if mesh.get_surface_count() == 0:
		mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays, [], {}, Mesh.ARRAY_FLAG_USE_2D_VERTICES)
	else:
		# Topology and index count are fixed. Update only the existing vertex/color
		# buffers instead of clearing and relinking the same surface every frame.
		mesh.surface_update_vertex_region(0, 0, vertices.to_byte_array())
		mesh.surface_update_attribute_region(0, 0, colors.to_byte_array())
	canvas.draw_mesh(mesh, null)
	for i in 4:
		var at := head - tangent * (7 + i * 6) + normal * sin(time * 9 + i) * (2 + i)
		canvas.draw_circle(at, .7 + (i % 2) * .3, Color(tint, alpha * (.55 - i * .09)), true, -1, true)

func paint_seal(canvas: CanvasItem, at: Vector2, size: float) -> void:
	if seal_alpha <= .001 or not _textures.has("bridge_pass_seal"):
		return
	canvas.draw_set_transform(at + seal_offset, seal_angle, Vector2.ONE * seal_scale)
	canvas.draw_texture_rect(_textures.bridge_pass_seal, Rect2(-Vector2.ONE * size / 2, Vector2.ONE * size), false, Color(1, 1, 1, seal_alpha))
	canvas.draw_set_transform(Vector2.ZERO)
	var age := time - seal_time()
	if playing and age >= 0 and age < .11:
		for i in 12:
			var p := at + Vector2.from_angle(i * TAU / 12) * (size * .36 + age * (105 + i % 4 * 12))
			_star(canvas, p, 2.4 + i % 3, 1.0 - age / .11, i + age * 3)

static func _edge_alpha(stage: Rect2, at: Vector2) -> float:
	var distance := minf(minf(at.x - stage.position.x, stage.end.x - at.x), minf(at.y - stage.position.y, stage.end.y - at.y))
	return smoothstep(0, 24, distance)

func _star(canvas: CanvasItem, at: Vector2, radius: float, alpha: float, turn: float) -> void:
	if not _textures.has("chart_sparkle"):
		return
	canvas.draw_set_transform(at, turn)
	canvas.draw_texture_rect(_textures.chart_sparkle, Rect2(-Vector2.ONE * radius, Vector2.ONE * radius * 2), false, Color(1, 1, 1, clampf(alpha, 0, 1)))
	canvas.draw_set_transform(Vector2.ZERO)

func _exit_tree() -> void:
	stop_audio()
	for layer in [_theatre, _burst]:
		if is_instance_valid(layer):
			layer.queue_free()
