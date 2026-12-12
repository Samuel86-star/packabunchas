extends SceneTree
var faults: Array[String] = []
func check(ok: bool, label: String) -> void:
	if not ok:
		faults.append(label)
func _initialize() -> void:
	call_deferred("run")
func run() -> void:
	var script = load("res://scenes/bridge-workshop/bridge_ceremony.gd")
	if script == null:
		quit(1)
		return
	var c = script.new()
	root.add_child(c)
	c.set_process(false)
	var fx_canvas := Control.new()
	root.add_child(fx_canvas)
	c.setup_layers(fx_canvas)
	c.layout_fx(Rect2(0, 0, 390, 844), Vector2(195, 348))
	c.start("A", {"passed":true}, 0.0)
	c.sample(0.0)
	check(not c._burst.visible, "zero-strength burst is hidden before the effect window")
	var rendered: Array[String] = []
	var paint_trail := func():
		var stage := Rect2(0, 0, 390, 844)
		for kind in ["truck", "skiff", "escort"]:
			var mesh: ArrayMesh = c._trail_meshes[kind]
			c.paint_vehicle_trail(fx_canvas, Vector2(180, 300), Vector2.RIGHT, kind, stage)
			var before: PackedColorArray = mesh.surface_get_arrays(0)[Mesh.ARRAY_COLOR]
			c.paint_vehicle_trail(fx_canvas, Vector2(184, 300), Vector2.RIGHT, kind, stage, 0.0)
			check(mesh.get_surface_count() == 1, kind + " updates one retained mesh surface")
			var after: PackedColorArray = mesh.surface_get_arrays(0)[Mesh.ARRAY_COLOR]
			check(not before.is_empty() and before.size() == mesh.surface_get_array_len(0)
				and after.size() == before.size(), kind + " keeps one color per vertex")
			# The headless dummy renderer exposes the initial arrays even after a region update.
			if DisplayServer.get_name() != "headless" and not before.is_empty() and after.size() == before.size():
				var center := floori(before.size() * .5)
				check(before[center].a > 0.0 and after[center].a == 0.0, kind + " fades the retained trail")
				check(after[center] == Color(before[center], 0.0), kind + " keeps the original RGB channel order")
			rendered.append(kind)
	fx_canvas.draw.connect(paint_trail, CONNECT_ONE_SHOT)
	fx_canvas.queue_redraw()
	await process_frame
	RenderingServer.force_draw(false)
	RenderingServer.force_sync()
	check(rendered.size() == 3, "All three vehicles updated their retained mesh during drawing")
	# This samples the cue contract, not the audio device; no audio clock elapses here.
	c.set_sound_enabled(false)
	for tier in ["A", "B", "C"]:
		c.start(tier, {"passed":true}, 0.0)
		c.sample(c.climax_time())
		var cars: Array = c.vehicles()
		check(cars.size() == 2, tier + " crossing two vehicles")
		if cars.size() == 2:
			check(absf(cars[0].position.x - 1.5) < .001, tier + " truck bridge center")
			check(absf(cars[1].position.y - 1.72) < .001, tier + " skiff hull spans the central crossing cell")
			check(cars[0].position.z > cars[1].position.z, tier + " separate depths")
			check(cars[1].position.z == 0.0, tier + " skiff on water plane")
		var card: float = c.CARD[tier]
		c.sample(card - .01)
		check(not c.skip_enabled and not c.receipt_enabled, tier + " input guard")
		for ms in range(0, 110, 5):
			c.sample(card + float(ms) / 1000)
			check(c.seal_alpha == 0.0, tier + " no seal before card lands " + str(ms))
		c.sample(card + .11)
		check(c.receipt_alpha >= .85 and c.receipt_settled, tier + " card ready before seal starts")
		check(absf(c.receipt_scale - 1) < .001 and c.receipt_bounce == 0, tier + " card landed before seal starts")
		check(absf(c.seal_scale - 1.65) < .001 and absf(c.seal_angle - deg_to_rad(-22)) < .001, tier + " seal launch pose")
		check(absf(c.seal_time() - card - .19) < .00001, tier + " revised stamp cue")
		for cue in c.cue_schedule():
			if cue.id == "bridge_seal_stamp":
				check(absf(cue.time - card - .19) < .00001, tier + " seal audio locked to impact")
		c.sample(c.seal_time())
		check(c.receipt_visible and c.receipt_enabled, tier + " receipt contact")
		check(absf(c.seal_scale - .94) < .001, tier + " authored seal scale")
		c.sample(c.duration - .0001)
		check(absf(c.seal_scale - 1) < .001 and absf(c.receipt_bounce) < .001, tier + " impact settles before timeline end")
		c.sample(c.duration)
		check(c.settled and c.receipt_enabled and c.controls_restored, tier + " settled observation")
		check(c.zoom == 1 and c.goal_alpha == 1, tier + " settled layout")
	c.start("A", {"passed":true}, 0)
	c._process(.2)
	c.skip()
	check(not c.skip_enabled and not c.receipt_enabled, "skip closes controls")
	c._process(.149)
	check(not c.receipt_enabled, "skip guard 149ms")
	c._process(.0011)
	check(c.receipt_enabled and c.settled, "skip guard 150ms")
	c.start("B", {"passed":true}, 0)
	c._process(.3)
	c.set_suspended(true)
	c._process(2)
	check(absf(c.time - .3) < .001, "background holds timeline")
	c.set_suspended(false)
	check(c.settled and c.receipt_enabled, "foreground settles")
	c.start("A", {"passed":false,"upper_clear":false,"lower_clear":true,"upper_stop":.4}, -.35)
	c.sample(.7)
	check(c.vehicles()[0].braking, "gap braking")
	check(absf(c.vehicles()[0].position.x - .4) < .001, "no drop into gap")
	c.sample(1.70)
	check(c.controls_restored and not c.receipt_visible, "diagnosis returns editor")
	check(absf(c.observation + .35) < .001, "diagnosis restores prior observation")
	# Inlet occupied: bow stays outside the entrance plane at y=0, including recoil.
	c.start("A", {"passed":false,"upper_clear":true,"lower_clear":false,"lower_stop":-.36}, 0)
	var stop_cue := .85
	for cue in c.cue_schedule():
		if cue.id == "bridge_trial_fail":
			stop_cue = cue.time
	c.sample(stop_cue)
	var first_stop: float = c.vehicles()[0].position.y
	check(absf(first_stop + .56) < .001, "skiff stops before occupied inlet")
	c.sample(stop_cue + .066)
	var recoiled: Dictionary = c.vehicles()[0]
	check(recoiled.position.y < first_stop - .07, "skiff recoils along waterway")
	check(recoiled.recoil == 0.0, "no camera-dependent screen recoil")
	for ms in range(850, 1580, 5):
		c.sample(float(ms) / 1000)
		var skiff: Dictionary = c.vehicles()[0]
		check(skiff.position.z == 0.0, "failed skiff stays on z=0")
		check(skiff.position.y <= -.56 + .00001 and skiff.position.y >= -.7, "inlet clamp throughout failure")
		check(absf(skiff.brake_angle) <= deg_to_rad(1.5) + .00001 and skiff.steam_count == 0, "quiet shallow skiff recoil")
	c.set_reduced_motion(true)
	c.start("A", {"passed":true}, 0)
	check(c.settled and c.receipt_enabled and c.vehicles().is_empty(), "reduced direct receipt")
	_check_entrance_clock(c)
	c.free()
	await _check_entrance_board()
	if faults.is_empty():
		print("Bridge motion contract: PASS")
	else:
		for fault in faults:
			push_error(fault)
	quit(0 if faults.is_empty() else 1)


func _check_entrance_clock(c: Node) -> void:
	c.set_reduced_motion(false)
	c.start_entrance(3, true)
	check(c.entrance_playing and not c.playing and c.controls_restored, "entrance does not take trial controls")
	check(c.entrance_duration == .55 and c.entrance_goal_shift == -6.0, "normal entrance 550 ms and six pixel goal fall")
	check(c.entrance_receipt_alpha == 1.0, "old receipt retained at entrance boundary")
	c.sample_entrance(.06)
	check(c.entrance_receipt_alpha > 0.0 and c.entrance_receipt_alpha < 1.0 and c.entrance_alpha == 0.0,
		"old receipt closes before any incoming labels are shown")
	c.sample_entrance(.14)
	check(c.entrance_upper > 0.0 and c.entrance_lower == 0.0, "upper route leads lower by 80 ms")
	check(c.entrance_receipt_alpha == 0.0 and c.entrance_preset_lift > 0, "receipt gone before board settles")
	c.sample_entrance(.23)
	check(c.entrance_sweep > 0 and c.entrance_sweep < 1 and c.entrance_lower > 0, "title sweep and lower route at middle sample")
	check(c.entrance_tray(0).alpha > 0 and c.entrance_tray(1).alpha == 0, "tray A arrives before B")
	c.sample_entrance(.31)
	check(c.entrance_tray(0).alpha > c.entrance_tray(1).alpha and c.entrance_tray(2).alpha == 0, "tray B arrives before C")
	c._process(.1)
	check(is_equal_approx(c.entrance_time,.31), "entrance capture freezes its own clock")
	c.finish_entrance()
	check(not c.entrance_playing and c.entrance_goal_shift == 0 and c.entrance_preset_lift == 0 and c.entrance_tray(2).alpha == 1, "interruption lands all parts")
	c.start_entrance(3)
	c._process(.55)
	check(not c.entrance_playing and c.entrance_time == .55, "natural entrance settles in 550 ms")
	c.set_reduced_motion(true)
	c.start_entrance(3)
	c.sample_entrance(.075)
	check(c.entrance_duration == .15 and is_equal_approx(c.entrance_alpha,.5), "reduced entrance soft 150 ms fade")
	check(c.entrance_goal_shift == 0 and c.entrance_preset_lift == 0 and c.entrance_tray(2).shift == 0 and c.entrance_upper == 0, "reduced entrance removes motion and flashes")
	c.set_reduced_motion(false)
	c.set_suspended(true)
	c.start_entrance(3)
	c._process(.3)
	check(c.entrance_time == 0.0, "hidden host does not advance entrance")
	c.set_suspended(false)
	check(c.entrance_playing, "Boot begin-before-activation retains fresh entrance")
	c._process(.10)
	c.set_suspended(true)
	c.set_suspended(false)
	check(not c.entrance_playing, "foreground resume lands a previously started entrance")
	# Production streams are real; cues are quiet and a slow frame coalesces ticks.
	var cues: Array[String] = []
	c.cue_played.connect(func(id: String): cues.append(id))
	c.set_sound_enabled(true)
	c.start_entrance(3)
	c._process(.35)
	check(cues == ["bridge_layer", "bridge_place"], "entry chime plus coalesced quiet slot cue")
	check(c._voices[(c._voice_index-1)%c._voices.size()].volume_db == -18.0, "slot audio stays quiet")
	c.set_sound_enabled(false)
	c.finish_entrance()


func _check_entrance_board() -> void:
	var scene := load("res://scenes/bridge-workshop/bridge_board.tscn") as PackedScene
	var attempts := load("res://scenes/bridge-workshop/bridge_attempt.gd")
	var view := SubViewport.new()
	view.size = Vector2i(390,844)
	root.add_child(view)
	var b = scene.instantiate()
	view.add_child(b)
	b.set_process(false)
	b.motion.set_process(false)
	b.set_sound_enabled(false)
	b.begin(attempts.open("", 4))
	b.fit(Rect2(0,0,390,844))
	check(b.motion.entrance_playing == (DisplayServer.get_name() != "headless"),
		"Entry plays by default only with a graphical renderer")
	b.entrance_in_headless = true
	b.begin(attempts.open("", 4))
	check(b.motion.entrance_playing and b.editable(), "new unfinished board starts interruptible entrance")
	check(b.wechat_has_motion(), "host frame gate includes entrance")
	b.motion.sample_entrance(.21)
	var point: Vector2 = b.canvas_point(b.tray_slot(0, b.tray_ids(0).size()).get_center())
	var down := InputEventScreenTouch.new()
	down.index = 0
	down.position = point
	down.pressed = true
	view.push_input(down,true)
	check(not b.motion.entrance_playing and b._pointer == 0, "real first touch lands entrance and starts the same gesture")
	var up := InputEventScreenTouch.new()
	up.index = 0
	up.position = point
	up.pressed = false
	view.push_input(up,true)
	check(not b.selected.is_empty(), "first entrance touch still selects tray piece")
	b.begin(attempts.open("", 4))
	b.target("Upper").grab_focus()
	var key := InputEventKey.new()
	key.keycode = KEY_SPACE
	key.pressed = true
	view.push_input(key,true)
	key = InputEventKey.new()
	key.keycode = KEY_SPACE
	key.pressed = false
	view.push_input(key,true)
	check(not b.motion.entrance_playing and b.drop_layer == 1, "keyboard button action interrupts and still changes layer")
	var resumed = attempts.open("", 3)
	resumed.place("B",Vector3i(1,0,0))
	var before := var_to_str([resumed.poses,resumed.turns,resumed.history])
	b.begin(resumed)
	check(b.motion.entrance_playing and before == var_to_str([resumed.poses,resumed.turns,resumed.history]), "resume entrance preserves committed board and history")
	var done = attempts.open("", 1)
	done.place("B", Vector3i(2,1,0))
	done.trial()
	b.begin(done)
	check(done.completed and not b.motion.entrance_playing and b.motion.receipt_visible, "completed receipt recovery skips entrance")
	b.continue_requested.connect(func(_receipt: Dictionary): b.begin(attempts.open("", 2)))
	b.request_continue()
	check(b.motion.entrance_receipt_alpha == 1 and not b.target("Return").visible, "old receipt closes visually without retaining action")
	b.motion.sample_entrance(.06)
	check(b.motion.entrance_receipt_alpha > 0 and b.motion.entrance_receipt_alpha < 1, "board retains outgoing receipt for fade")
	b.set_reduced_motion(true)
	b.begin(attempts.open("", 2))
	check(b.motion.entrance_duration == .15, "board preference selects reduced entrance")
	view.queue_free()
	await process_frame
