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
	c.free()
	if faults.is_empty():
		print("Bridge motion contract: PASS")
	else:
		for fault in faults:
			push_error(fault)
	quit(0 if faults.is_empty() else 1)
