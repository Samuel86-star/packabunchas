extends SceneTree
## Samples the real AnimationPlayer timeline and checks input, arrival and interruption boundaries.
const Ceremony := preload("res://scenes/starport-convoy/convoy_ceremony.gd")
var motion := Ceremony.new()
var failures: Array[String] = []
var events: Array = []

class EffectLayer extends Node2D:
	var ceremony: Ceremony
	var particles := false

	func _draw() -> void:
		if particles:
			ceremony._draw_burst(self, Vector2(390, 844))
		else:
			ceremony.paint_underlay(self, Vector2(390, 844))

func _initialize() -> void:
	call_deferred("_run")

func check(ok: bool, description: String) -> void:
	if not ok:
		failures.append(description)
		printerr(description)

func _run() -> void:
	root.add_child(motion)
	motion.cue.connect(func(id: String, at: float): events.append([id,at]))
	for spec in [["standard","A",2.55,2.88,2.95,2.70,2.82,2.30], ["grand","B",3.15,3.48,3.55,3.30,3.42,2.90], ["replay","C",1.05,1.28,1.45,1.13,1.25,.95]]:
		var card := float(spec[2])
		var contact := float(spec[3])
		var replay: bool = spec[1] == "C"
		events.clear()
		motion.start(spec[0],["b","c","a"],false)
		check(motion.tier == spec[1] and motion.playing,"Tier selected from committed result")
		check(not motion.result_visible and not motion.skip_enabled,"No input on first frame")
		motion.sample(.15)
		check(motion.skip_enabled,"Skip accepts input at 150 ms")
		motion.sample(.50 if replay else 1.32)
		check(is_equal_approx(motion.board_scale(), .86 if replay else .78) and motion.board_lift() < 0.,"Miniature board above full foreground track")
		if not replay:
			motion.sample(.65)
			check(is_equal_approx(motion.dusk_edge_strength(),.78),"Full edge darkening reaches the authored value by .65 s")
		var skip_close: float = spec[7]
		motion.sample(skip_close)
		check(not motion.skip_enabled and not motion.return_enabled,"Skip hitbox closes as its fade starts")
		motion.sample(skip_close + .10)
		check(motion.skip_alpha() < .001 and not motion.return_enabled,"Return remains unavailable once skip is invisible")
		motion.sample(skip_close + .249)
		check(not motion.return_enabled,"Skip disappearance leaves at least 150 ms before actionable return")
		motion.sample(card)
		check(motion.result_visible and motion.receipt_offset() > 15.9 and not motion.seal_visible(),"Receipt appears alone before descending")
		motion.sample(motion.receipt_settled_at())
		check(is_equal_approx(motion.receipt_settled_at(),spec[5]) and absf(motion.receipt_offset()) < .001,"Real paper reaches rest at the authored time")
		check(is_equal_approx(motion.seal_appears_at(),spec[6]) and motion.seal_appears_at()-motion.receipt_settled_at() >= .12-.000001,"At least 120 ms of stationary unsealed receipt")
		motion.sample(motion.seal_appears_at()-.001)
		check(motion.result_visible and not motion.seal_visible() and motion.receipt_offset() == 0.,"Paper stays visible and still through the hold")
		motion.sample(motion.seal_appears_at())
		check(motion.seal_visible() and motion.return_alpha() == 0.,"Physical seal first appears while return is hidden")
		motion.sample(contact)
		motion.sample(contact+.00001)
		check(events[-1] == ["convoy_seal_stamp",contact] and contact == motion.seal_contact_at(),"Seal cue at physical contact")
		motion.sample(motion.return_sheen_peak_at())
		check(motion.return_alpha() > .65 and is_equal_approx(motion.return_sheen_strength(),.33),"Broad button sheen remains warm and below .35 at its native peak frame")
		motion.sample(spec[4])
		var expected := [["convoy_signal_green",0.0]]
		if not replay:
			expected.append(["convoy_couple",.75])
		expected.append(["convoy_dispatch_whistle",.58 if replay else 1.50])
		expected.append(["convoy_seal_stamp",contact])
		check(events == expected,"Emission follows exact authored schedule once")
		check(not motion.playing and motion.return_enabled and is_equal_approx(motion.board_scale(),1.),"Return control and honest board geometry restored")
	motion.start("A",["a"],false)
	events.clear()
	for frame in 89:
		motion._process(1.0 / 30.0)
	check(not motion.playing and motion.result_visible and motion.return_enabled,"A continuous 30 FPS host reaches the final result")
	check(events == [["convoy_couple",.75],["convoy_dispatch_whistle",1.50],["convoy_seal_stamp",2.88]],"Frame crossings deliver each cue without exact timestamp samples")
	motion.start("A",["a"],false)
	motion.sample(.46)
	events.clear()
	motion.skip()
	motion._process(.149)
	check(not motion.result_visible and not motion.skip_enabled and not motion.return_enabled,"Skipping enforces an independent 150 ms input gap")
	motion._process(.0011)
	check(motion.result_visible and motion.return_enabled and events.is_empty(),"Skip settles silently without future cues")
	motion.start("C",["a"],false)
	motion.sample(.4)
	events.clear()
	motion.set_suspended(true)
	motion._process(1.)
	check(not motion.return_enabled and not motion.playing,"Background suppresses controls and stops timeline")
	motion.set_suspended(false)
	check(motion.result_visible and motion.return_enabled and events.is_empty(),"Foreground returns directly to settled result")
	motion.start("B",["a"],true)
	check(motion.result_visible and motion.return_enabled and events.is_empty(),"Reduced motion starts with silent stationary result")
	motion.start("B",["a"],false)
	motion.sample(.51)
	events.clear()
	motion.set_reduced_motion(true)
	motion._process(4.)
	check(not motion.playing and motion.return_enabled and events.is_empty(),"Mid-flight reduced motion suppresses remaining cues")
	motion.stop()
	check(not motion.result_visible and not motion.return_enabled and not motion.skip_enabled,"Leaving scene clears all transient state")
	if "--native-ink" in OS.get_cmdline_user_args():
		await _verify_effect_pixels()
	if failures.is_empty():
		print("PASS: Convoy A/B/C timeline, exact-once sound, stamp staging, input gap, restoration, skip, suspension and reduced motion")
	quit(int(not failures.is_empty()))

## Run in a rendering Godot host with -- --native-ink. Isolate the production
## passes so rails, lamps and glyphs cannot inflate the visible particle count.
func _verify_effect_pixels() -> void:
	var surface := SubViewport.new()
	surface.size = Vector2i(780, 1688)
	surface.size_2d_override = Vector2i(390, 844)
	surface.size_2d_override_stretch = true
	surface.transparent_bg = true
	surface.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(surface)
	var ink := EffectLayer.new()
	ink.ceremony = Ceremony.new()
	ink.add_child(ink.ceremony)
	surface.add_child(ink)
	for sample in [["A", .65, false], ["A", 1.70, true], ["C", .78, true]]:
		ink.ceremony.start(sample[0], ["a", "b", "c"], false)
		ink.ceremony.sample(sample[1])
		ink.particles = sample[2]
		ink.queue_redraw()
		for _frame in 3:
			await process_frame
			await RenderingServer.frame_post_draw
		var image := surface.get_texture().get_image()
		if ink.particles:
			var count := _visible_shapes(image)
			print("%s distinct visible burst particles: %d" % [sample[0], count])
			check(count >= (48 if sample[0] == "A" else 24), "Separate high-opacity particle footprints exceed the tier minimum")
		else:
			var edge := image.get_pixel(5, 840).a
			var center := image.get_pixel(390, 844).a
			print("0.65 s dusk edge/center alpha: %d/255, %d/255" % [roundi(255*edge), roundi(255*center)])
			check(absf(edge - .78) <= .006 and absf(center - .26) <= .006, "Rendered side edge and center reach the required dusk density")
	surface.queue_free()

func _visible_shapes(image: Image) -> int:
	# Count eight-connected footprints with alpha >= 123/255 and >= 8 physical
	# pixels. This excludes faint glow fringes and isolated subpixel flecks.
	image.convert(Image.FORMAT_RGBA8)
	var pixels := image.get_data()
	var width := image.get_width()
	var height := image.get_height()
	var count := 0
	for pixel in width * height:
		if pixels[4 * pixel + 3] < 123:
			continue
		var pending: Array[int] = [pixel]
		pixels[4 * pixel + 3] = 0
		var area := 0
		while not pending.is_empty():
			var current: int = pending.pop_back()
			area += 1
			var x := current % width
			@warning_ignore("integer_division")
			var y := current / width
			for ny in range(maxi(0, y-1), mini(height, y+2)):
				for nx in range(maxi(0, x-1), mini(width, x+2)):
					var neighbour := ny * width + nx
					if pixels[4*neighbour+3] >= 123:
						pixels[4*neighbour+3] = 0
						pending.append(neighbour)
		if area >= 8:
			count += 1
	return count
