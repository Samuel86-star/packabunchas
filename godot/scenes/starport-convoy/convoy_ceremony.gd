extends Node
## Celebrates an already committed arrival. The board owns simulation, routing and SFX playback.
signal changed
signal cue(id: String, time: float)

const MOTION := preload("res://scenes/starport-convoy/convoy_motion.tres")
const THEATRE := preload("res://scenes/starport-convoy/convoy_theatre.gdshader")
const SPARK := preload("res://assets/chart-play/chart_sparkle.png")
const GLOW := preload("res://assets/chart-play/chart_star_glow.png")
const STEAM := preload("res://assets/bridge-play/bridge_steam_puff.png")
const FONT := preload("res://assets/storybook-display.ttf")
const TEXT := preload("res://shared/canvas_text.gd")
const NAMES := {"a": "mint", "b": "coral", "c": "nebula"}
const NUMBERS := {"a": "1", "b": "2", "c": "3"}
const CARD_TIME := {"A": 2.55, "B": 3.15, "C": 1.05}
const CARD_SETTLED := {"A": 2.70, "B": 3.30, "C": 1.13}
const SEAL_APPEARS := {"A": 2.82, "B": 3.42, "C": 1.25}
const STAMP_TIME := {"A": 2.88, "B": 3.48, "C": 1.28}
const SKIP_CLOSE := {"A": 2.30, "B": 2.90, "C": .95}
const SHEEN_PEAK := {"A": 88.0 / 30.0, "B": 106.0 / 30.0, "C": 1.40}
const WHISTLE := {"A": 1.50, "B": 1.50, "C": .58}
const INPUT_GAP := .15

var time := 0.0
var tier := "A"
var playing := false
var result_visible := false
var return_enabled := false
var skip_enabled := false
var _order: Array = []
var _textures := {}
var _badge_bounds := {}
var _player := AnimationPlayer.new()
var _surface := SubViewport.new()
var _screen := ColorRect.new()
var _material := ShaderMaterial.new()
var _button_glow := GradientTexture2D.new()
var _board_zoom := 1.0
var _track := 0.0
var _dusk := 0.0
var _suspended := false
var _reduced := false
var _natural_finish := false
var _skip_left := 0.0
var _sample_mode := false
var _cue_index := 0
var _schedule: Array = []
var _duration := 0.0
var _ambient := 0.0
var _last_view := Vector2.ZERO
var _last_draw_time := -1.0

func _ready() -> void:
	add_child(_player)
	_player.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
	_player.add_animation_library("", MOTION)
	# The host paints background, board and controls in one CanvasItem. Render the
	# material to a transparent surface so the host can insert it between its draws.
	_surface.disable_3d = true
	_surface.transparent_bg = true
	_surface.gui_disable_input = true
	_surface.render_target_update_mode = SubViewport.UPDATE_DISABLED
	add_child(_surface)
	_surface.add_child(_screen)
	_material.shader = THEATRE
	_screen.material = _material
	var gradient := Gradient.new()
	gradient.offsets = PackedFloat32Array([0, .42, .72, 1])
	gradient.colors = PackedColorArray([Color("#ecc178"), Color("#d9a85db2"), Color("#c998543e"), Color("#c9985400")])
	_button_glow.gradient = gradient
	_button_glow.fill = GradientTexture2D.FILL_RADIAL
	_button_glow.fill_from = Vector2(.5, .5)
	_button_glow.fill_to = Vector2(1, .5)
	_button_glow.width = 180
	_button_glow.height = 64
	for id in NAMES:
		_textures[id] = load("res://assets/convoy-play/convoy_cart_%s_happy@2x.png" % NAMES[id])
	for id in ["track", "seal"]:
		_textures[id] = load("res://assets/convoy-play/convoy_dispatch_%s@2x.png" % id)
	set_process(false)

func start(kind: String, order: Array, reduced: bool) -> void:
	stop()
	tier = {"standard": "A", "grand": "B", "replay": "C"}.get(kind, kind)
	if not CARD_TIME.has(tier):
		tier = "A"
	_order = order.duplicate()
	_reduced = reduced
	var animation := "finish_" + tier.to_lower()
	_duration = _player.get_animation(animation).length
	_schedule = [[0.0, "convoy_signal_green"]]
	if tier != "C":
		_schedule.append([.75, "convoy_couple"])
	_schedule.append([WHISTLE[tier], "convoy_dispatch_whistle"])
	_schedule.append([STAMP_TIME[tier], "convoy_seal_stamp"])
	if _reduced or _suspended:
		_settle(false)
	else:
		playing = true
		_player.play(animation)
		_player.advance(0)
		_update_state()
		_emit_cues()
		set_process(true)
	changed.emit()

func stop() -> void:
	_player.stop()
	playing = false
	time = 0.0
	_ambient = 0.0
	_cue_index = 0
	_skip_left = 0.0
	_natural_finish = false
	_sample_mode = false
	result_visible = false
	return_enabled = false
	skip_enabled = false
	_board_zoom = 1.0
	_track = 0.0
	_dusk = 0.0
	_last_draw_time = -1.0
	set_process(false)
	changed.emit()

func _process(delta: float) -> void:
	if _suspended or _sample_mode:
		return
	if _skip_left > 0.0:
		_skip_left = maxf(0.0, _skip_left - delta)
		if _skip_left <= .000001:
			_settle(false)
	elif playing:
		_player.advance(delta)
		_update_state()
		_emit_cues()
		if time >= _duration - .00001 and playing:
			_settle(true)
	elif _natural_finish:
		_ambient = fposmod(_ambient + delta, 60.0)
	changed.emit()

## Absolute, deterministic capture sampling. A forward sample crosses each cue once.
func sample(seconds: float) -> void:
	if not playing or _suspended or _reduced:
		return
	_sample_mode = true
	_player.seek(clampf(seconds, 0.0, _duration), true)
	_update_state()
	_emit_cues()
	if seconds >= _duration and playing:
		_settle(true)
	changed.emit()

func _emit_cues() -> void:
	while playing and _cue_index < _schedule.size():
		var event: Array = _schedule[_cue_index]
		if float(event[0]) > time + .000001:
			break
		_cue_index += 1
		cue.emit(event[1], event[0])

func _update_state() -> void:
	var card := float(CARD_TIME[tier])
	result_visible = time >= card - .000001
	skip_enabled = time >= .15 - .000001 and time < float(SKIP_CLOSE[tier]) - .000001
	return_enabled = result_visible and time >= _duration - .000001

func _settle(natural: bool) -> void:
	_player.stop()
	time = _duration
	playing = false
	_natural_finish = natural
	_skip_left = 0.0
	_board_zoom = 1.0
	_track = 0.0
	_dusk = .38 if natural else 0.0
	skip_enabled = false
	return_enabled = not _suspended
	result_visible = true
	# The completed receipt stays painted. Only desktop keeps its decorative
	# afterglow moving; WeChat must not redraw the entire board indefinitely.
	set_process(natural and not _sample_mode and not WechatPlatform.is_wechat())

func skip() -> void:
	if not skip_enabled:
		return
	_player.stop()
	playing = false
	_sample_mode = false
	skip_enabled = false
	_skip_left = INPUT_GAP
	_dusk = 0.0
	_board_zoom = 1.0
	_track = 0.0
	set_process(true)
	changed.emit()

func set_suspended(value: bool) -> void:
	if _suspended == value:
		return
	_suspended = value
	if playing or _skip_left > 0.0 or result_visible:
		_settle(false)
	changed.emit()

func set_reduced_motion(value: bool) -> void:
	_reduced = value
	if value and (playing or _skip_left > 0.0 or result_visible):
		_settle(false)
	changed.emit()

func board_scale() -> float:
	return _board_zoom

func board_lift() -> float:
	return -150.0 * (1.0 - _board_zoom)

func shake_offset() -> Vector2:
	var age := time - float(WHISTLE[tier])
	if not playing or age < 0.0 or age >= .15:
		return Vector2.ZERO
	return Vector2(cos(age*97), .6*sin(age*81)) * (3.0 * pow(1.0 - age/.15, 2))

func hud_alpha() -> float:
	if not playing:
		return 1.0
	var restore := .92 if tier == "C" else 2.75 if tier == "B" else 2.15
	return 1.0 - smoothstep(0.0, .24, time) + smoothstep(restore, float(CARD_TIME[tier]), time)

func receipt_settled_at() -> float:
	return CARD_SETTLED[tier]

func seal_appears_at() -> float:
	return SEAL_APPEARS[tier]

func seal_contact_at() -> float:
	return STAMP_TIME[tier]

func seal_visible() -> bool:
	return result_visible and (not playing or time + .000001 >= seal_appears_at())

func dusk_edge_strength() -> float:
	return _dusk

func return_sheen_peak_at() -> float:
	return SHEEN_PEAK[tier]

func return_sheen_strength() -> float:
	if not playing or not result_visible:
		return 0.0
	var peak := return_sheen_peak_at()
	return .33 * smoothstep(seal_contact_at(), peak, time) * (1.0 - smoothstep(peak, _duration, time))

func receipt_offset() -> float:
	if not playing or not result_visible:
		return 0.0
	var bounce := time - seal_contact_at()
	if bounce >= 0.0 and bounce < .14:
		return 2.0 * exp(-24.0 * bounce) * cos(46.0 * bounce) * (1.0 - smoothstep(.07, .14, bounce))
	return 16.0 * (1.0 - smoothstep(float(CARD_TIME[tier]), receipt_settled_at(), time))

func return_alpha() -> float:
	if not result_visible:
		return 0.0
	return smoothstep(seal_contact_at(), _duration, time) if playing else 1.0

func skip_alpha() -> float:
	if not playing:
		return 0.0
	var close := float(SKIP_CLOSE[tier])
	return smoothstep(.15, .25, time) * (1.0 - smoothstep(close, close+.10, time))

func electrify() -> float:
	if not playing:
		return 0.0
	return sin(PI * clampf(time / (.32 if tier == "C" else .65), 0, 1))

func paint_underlay(canvas: CanvasItem, view: Vector2) -> void:
	if _dusk <= 0.0001 or _suspended or _reduced or view.x <= 0.0 or view.y <= 0.0:
		return
	var resized := view != _last_view
	if resized:
		_last_view = view
		# Dusk and broad lights use logical resolution. Keep the vented stage,
		# polished metalwork and tiny moving sparks in the native canvas above.
		_surface.size = Vector2i(view.ceil())
		_screen.size = view
		_material.set_shader_parameter("logical_size", view)
	if resized or time != _last_draw_time:
		_material.set_shader_parameter("clock", time)
		_material.set_shader_parameter("dusk", _dusk)
		_material.set_shader_parameter("age", time - float(WHISTLE[tier]) if playing else -1.0)
		_material.set_shader_parameter("replay", tier == "C")
		var sky := smoothstep(1.72, 1.94, time) * (1.0 - smoothstep(2.71, 2.99, time))
		_material.set_shader_parameter("sky", sky if playing and tier == "B" else 0.0)
		_surface.render_target_update_mode = SubViewport.UPDATE_ONCE
		_last_draw_time = time
	canvas.draw_texture_rect(_surface.get_texture(), Rect2(Vector2.ZERO, view), false)

func paint_foreground(canvas: CanvasItem, view: Vector2) -> void:
	if _reduced or _suspended:
		return
	if playing:
		if _track > .001:
			_draw_track_and_train(canvas, view)
		if tier == "B" and time >= 1.95 and time < 2.76:
			_draw_star_bridge(canvas, view)
		_draw_burst(canvas, view)
	if _natural_finish or (playing and time > (0.87 if tier == "C" else 2.02)):
		var start_time := .87 if tier == "C" else 2.02
		var bloom := smoothstep(start_time, start_time + .14, time)
		for i in 16:
			var phase := fposmod((time - start_time + _ambient) * .28 + i*.061, 1.)
			var x := .5 + .415 * sin(i*2.39996 + phase*.35)
			var y := .74 - phase*.55 + .025 * sin(phase*PI + i)
			var at := Vector2(x, y) * view
			var alpha := sin(phase*PI) * bloom * .86
			_sprite(canvas, SPARK, at, 8.+i%6, alpha)
			canvas.draw_circle(at, 1.0+i%2*.35, Color("e6ca82", alpha), true, -1, true)

func _draw_track_and_train(canvas: CanvasItem, view: Vector2) -> void:
	var rail_y := view.y*.638
	var span := view.x * 1.08
	var tex: Texture2D = _textures["track"]
	if tex:
		var height := span * tex.get_height() / tex.get_width()
		var drop := (1.0-_track)*22.0
		canvas.draw_texture_rect(tex, Rect2((view.x-span)*.5, rail_y-height*.15+drop, span, height), false, Color(1,1,1,_track))
	if _order.is_empty():
		return
	var width := view.x * .218
	var spacing := width * .85
	var lead_x := view.x*.5 + (_order.size()-1)*spacing*.5
	var burst := float(WHISTLE[tier])
	var jump := smoothstep(burst, burst + (.36 if tier == "C" else .54), time)
	var roll := jump * (view.x*.65 + _order.size()*spacing)
	var bodies: Array[Vector2] = []
	for i in _order.size():
		var entry := smoothstep(.65+i*.095, 1.14+i*.09, time) if tier != "C" else smoothstep(.29,.58,time)
		var x := lerpf(-width*(1+i),lead_x-i*spacing,entry) + roll
		var hop := sin(entry*PI)*5.0 + sin(time*28.+i*.8)*1.2*entry*(1.0-jump)
		bodies.append(Vector2(x, rail_y - width * .46 - hop))
	if time >= burst:
		var tail := bodies.back() as Vector2
		_draw_trail(canvas, tail + Vector2(-width*.32, width*.21), view.x*.62, view.x*.061, _track, true)
	for i in range(bodies.size()-1,0,-1):
		var from := bodies[i] + Vector2(width * .31, width * .29)
		var to := bodies[i-1] + Vector2(-width * .31, width * .29)
		if to.x - from.x < width*.45:
			canvas.draw_line(from, to, Color("533a28"), 3.7, true)
			canvas.draw_line(from, to, Color("cfaa6e"), 1.7, true)
	for i in range(bodies.size()-1, -1, -1):
		_cart(canvas, _order[i], bodies[i], width, _track, true)
	var lamp := bodies[0] + Vector2(0, width * .341)
	_sprite(canvas, GLOW, lamp, width * (.44 + .26 * (1. - jump)), .71)
	# Add a short brass exhaust beside the lead car. Each puff stays where it
	# was emitted as the train accelerates out from under it.
	var stack := bodies[0] + Vector2(width*.34, -width*.065)
	canvas.draw_line(stack + Vector2.DOWN*7, stack, Color("765237",_track), 4.0, true)
	canvas.draw_line(stack - Vector2(2.7,0), stack + Vector2(2.7,0), Color("d8b278",_track), 2., true)
	if time >= burst and time < burst + .75:
		for i in 3:
			var delay := i * .065
			var p := clampf((time - burst - delay) / .53, 0., 1.)
			var emission := smoothstep(0, .36 if tier == "C" else .54, delay)
			var origin_x := lead_x + emission * (view.x*.65 + _order.size()*spacing) + width*.34
			var drift := Vector2(-p * width * (.32 + i*.05), -p * width * (.71 + i*.06))
			var at := Vector2(origin_x, rail_y - width*.53) + drift
			_sprite(canvas, STEAM, at, width*(.27 + .23*p), pow(sin(PI*p), .65)*.93)

func _cart(canvas: CanvasItem, id: String, at: Vector2, width: float, alpha: float, with_badge: bool) -> void:
	var tex: Texture2D = _textures.get(id)
	if not tex:
		return
	var height := width * tex.get_height() / tex.get_width()
	canvas.draw_texture_rect(tex, Rect2(at-Vector2(width,height)*.5, Vector2(width,height)), false, Color(1,1,1,alpha))
	if with_badge:
		var physical := TEXT.physical_transform(canvas)
		var pixels := maxi(1, roundi(width * .18 * physical.get_scale().x))
		var key := Vector2i(int(NUMBERS[id]), pixels)
		if not _badge_bounds.has(key):
			_badge_bounds[key] = TEXT.ink_bounds(FONT, NUMBERS[id], pixels)
		# The atlas registers all three plates at y = 67.6% of their 160 px cut.
		var plate := physical * (at + Vector2(0, height * .176))
		var ink: Rect2 = _badge_bounds[key]
		var baseline := physical.affine_inverse() * (plate - ink.get_center()).round()
		TEXT.draw_pixel_aligned(canvas, FONT, NUMBERS[id], baseline, pixels, Color("402a21", alpha), physical)

func _sprite(canvas: CanvasItem, tex: Texture2D, at: Vector2, width: float, alpha: float) -> void:
	var size := Vector2(width, width*tex.get_height()/tex.get_width())
	canvas.draw_texture_rect(tex, Rect2(at-size*.5, size), false, Color(1,1,1,clampf(alpha,0,1)))

func _draw_trail(canvas: CanvasItem, head: Vector2, length: float, radius: float, alpha: float, textured := false) -> void:
	# Both continuous ribbons curl into the tail. The outer vertex rows feather
	# to transparency and their shared tip converges to zero width.
	var axis := PackedVector2Array()
	var upper := PackedVector2Array()
	var lower := PackedVector2Array()
	var center_colors := PackedColorArray()
	var gold_edges := PackedColorArray()
	var jade_edges := PackedColorArray()
	for i in 25:
		var p := float(i)/24.0
		var base := head-Vector2(length*(1.-p), sin(PI*p)*radius*1.95 + sin(TAU*p)*radius*.60)
		var normal := Vector2(-cos(PI*p)*radius*1.95*PI-cos(TAU*p)*radius*.60*TAU, -length).normalized()
		var breadth := radius * pow(p, .74) * (1.0 - .46 * smoothstep(.70, 1., p))
		axis.append(base)
		upper.append(base + normal*breadth)
		lower.append(base - normal*breadth*.72)
		center_colors.append(Color(Color("e8c080").lerp(Color("f4d8a0"),p), alpha*p*.84))
		gold_edges.append(Color("edae64",0.))
		jade_edges.append(Color("61bca6",.12*p*alpha))
	# One continuous polygon per side. Transparent margins and the pointed tip share
	# vertices, so zooming the capture cannot expose seams between sections.
	for side in 2:
		var edge := upper if side == 0 else lower
		var colors := gold_edges if side == 0 else jade_edges
		var vertices := PackedVector2Array()
		var inks := PackedColorArray()
		for i in range(1,25):
			vertices.append(edge[i])
			inks.append(colors[i])
		vertices.append(head)
		inks.append(center_colors[24])
		for i in range(23,-1,-1):
			vertices.append(axis[i])
			inks.append(center_colors[i] if side == 0 else Color("94d6c0",alpha*float(i)/28.0))
		canvas.draw_polygon(vertices, inks)
	if textured:
		for i in 39:
			var p := fposmod(i*.7548777 - time*.27, 1.)
			var curl := sin(PI*p)*radius*1.95 + sin(TAU*p)*radius*.60
			var spread := radius * pow(p, .74) * (1. - .46*smoothstep(.70,1.,p))
			var offset := sin(i*12.31 + time*3.2) * spread * 1.26
			var at := head - Vector2(length*(1.-p), curl + offset)
			var tint := Color("f4d99f") if i%3 else Color("8ed2ba")
			tint.a = alpha * (.28 + .68*p) * smoothstep(0.,.14,p)
			canvas.draw_circle(at, .7 + (i%4)*.36, tint, true, -1, true)
			if i%6 == 0:
				_sprite(canvas, SPARK, at, 11.+5.*p, tint.a)
	_sprite(canvas,GLOW,head,radius*2.2,alpha*.80)

func _bridge_point(view: Vector2, p: float) -> Vector2:
	return Vector2(view.x*p, view.y*.126 + view.x*(.047*cos(PI*p*1.16) - .048*sin(PI*p)))

func _draw_star_bridge(canvas: CanvasItem, view: Vector2) -> void:
	var progress := clampf((time-1.95)/.8, 0, 1)
	var alpha := smoothstep(0,.14,progress)*(1.-smoothstep(.84,1.,progress))
	var rail := PackedVector2Array()
	var foot := PackedVector2Array()
	for i in 37:
		var p := float(i)/36.
		var at := _bridge_point(view,p)
		rail.append(at)
		foot.append(at+Vector2.DOWN*(5.+8.*absf(sin(PI*p*6.))))
		if i%2 == 0:
			canvas.draw_line(at,foot[-1],Color("9f915d",alpha*.54),1.0,true)
		if i%3 == 0:
			var lamp := smoothstep(-.05,.09,progress-p+.10)*alpha
			_sprite(canvas,GLOW,at,11.,.75*lamp)
			canvas.draw_circle(at,1.25,Color("f4c978",lamp),true,-1,true)
	canvas.draw_polyline(rail,Color("dfbd78",.86*alpha),1.7,true)
	canvas.draw_polyline(foot,Color("a19d78",.62*alpha),.9,true)
	var lead := lerpf(-.07,1.17,smoothstep(0.,.92,progress))
	var size := view.x*.063
	var tail := _bridge_point(view,lead-.12) - Vector2(0,size*.35)
	_draw_trail(canvas,tail,view.x*.17,3.2,.72*alpha)
	for i in 3:
		var at := _bridge_point(view,lead-i*.055)-Vector2(0,size*.35)
		_cart(canvas,["a","b","c"][i],at,size,alpha,false)
	_sprite(canvas,SPARK,_bridge_point(view,.86)-Vector2(0,4),37.,sin(PI*clampf((progress-.57)/.43,0,1)))

func _draw_burst(canvas: CanvasItem, view: Vector2) -> void:
	var age := time - float(WHISTLE[tier])
	if age < -.000001 or age > 1.0:
		return
	age = maxf(0., age)
	var origin := Vector2(.50, .615)
	var count := 32 if tier == "C" else 80
	# Low-discrepancy positions cover the viewport at the peak without stacking
	# multiple bits at the same center or launching half the burst off screen.
	for i in count:
		var target := Vector2(.055+.89*fposmod(.5+i*.7548777,1.), .06+.86*fposmod(.25+i*.5698403,1.))
		var travel := .38 + .61 * smoothstep(-.02, .20 + (i%5)*.016, age) + .15 * age
		var at := origin.lerp(target, travel) * view
		at += Vector2(sin(i*.71+age*3.)*age*8., 32.*age*age)
		var alpha := 1.0 - smoothstep(.44 + i%4*.025, .92 + i%4*.025, age)
		var angle := i * 2.399963 + age * (1.2 + i%3)
		match i%4:
			0, 2:
				var size := 4.2 + i%5
				if i%4 == 2:
					size *= .64
				var points := PackedVector2Array()
				for corner in 8:
					var tip := size if corner%2 == 0 else size*.22
					points.append(at + Vector2.from_angle(angle + corner*PI/4.) * tip * Vector2(.78,1.0))
				_sprite(canvas, SPARK, at, size*3.7, alpha)
				var color := Color("f4d58a") if i%4 == 0 else Color("b3e0ca")
				canvas.draw_colored_polygon(points, Color(color, alpha*.96))
			1:
				canvas.draw_set_transform(at, angle)
				var foil := Vector2(2.6+absf(sin(i+age*7.))*4.2,7.+i%5)
				canvas.draw_rect(Rect2(-foil*.5,foil),Color("63472d",alpha*.68))
				canvas.draw_rect(Rect2(-foil*.5,foil).grow(-.55),Color("eaba67",alpha))
				canvas.draw_line(Vector2(-foil.x*.29,foil.y*.18),Vector2(foil.x*.29,foil.y*.18),Color("896038",alpha),.9,true)
				canvas.draw_set_transform(Vector2.ZERO)
			_:
				_sprite(canvas, GLOW, at, 12.+i%7, alpha*.90)
				canvas.draw_circle(at, 1.55+i%3*.32, Color("f1cf87", alpha), true, -1, true)

func paint_stamp(canvas: CanvasItem, card: Rect2, diameter: float) -> void:
	if not seal_visible() or not _textures.get("seal"):
		return
	var contact := seal_contact_at()
	var rise := seal_appears_at()
	var at := Vector2(card.end.x - diameter*.54 - 8.,card.position.y + diameter*.50 + 3.)
	var angle := 0.0
	var scale_factor := 1.0
	if playing and time < contact:
		var p := pow(clampf((time-rise)/(contact-rise),0,1),1.65)
		at += Vector2(7,-39)*(1.-p)
		angle = lerpf(deg_to_rad(-22.),0.,p)
		scale_factor = lerpf(1.65,.94,p)
	elif playing:
		scale_factor = lerpf(.94,1.,smoothstep(contact,contact+.10,time))
	canvas.draw_set_transform(at,angle,Vector2.ONE*scale_factor)
	canvas.draw_texture_rect(_textures.seal,Rect2(-Vector2.ONE*diameter*.5,Vector2.ONE*diameter),false)
	canvas.draw_set_transform(Vector2.ZERO)
	var age := time-contact
	if playing and age >= -.000001 and age < .16:
		for i in 12:
			var offset := Vector2.from_angle(i*TAU/12.)*(diameter*.40+age*(62.+13.*float(i%4)))
			_sprite(canvas,SPARK,at+offset,3.5+float(i%4),1.-smoothstep(.03,.16,age))

func paint_return_sheen(canvas: CanvasItem, button: Rect2) -> void:
	var strength := return_sheen_strength()
	if strength <= .001:
		return
	var interior := button.grow(-4.)
	var progress := clampf((time - seal_contact_at()) / (_duration - seal_contact_at()), 0, 1)
	var width := interior.size.x * .80
	var stripe := Rect2(lerpf(interior.position.x - width*.38, interior.end.x - width*.62, progress), interior.position.y, width, interior.size.y)
	var clipped := stripe.intersection(interior)
	var source := Rect2((clipped.position - stripe.position) / stripe.size * _button_glow.get_size(), clipped.size / stripe.size * _button_glow.get_size())
	canvas.draw_texture_rect_region(_button_glow, clipped, source, Color(1, 1, 1, strength))
