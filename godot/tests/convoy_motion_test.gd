extends SceneTree
## Samples the real AnimationPlayer timeline and checks input, arrival and interruption boundaries.
const Ceremony := preload("res://scenes/starport-convoy/convoy_ceremony.gd")
const Layout := preload("res://scenes/starport-convoy/convoy_layout.gd")
const Attempt := preload("res://scenes/starport-convoy/convoy_attempt.gd")
const Obstruction := preload("res://scenes/starport-convoy/convoy_obstruction.gd")
const Paint := preload("res://scenes/starport-convoy/convoy_paint.gd")
const Fixtures := preload("res://tests/ch1_fixtures.gd")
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

class IntroSheenLayer extends Node2D:
	var art := Paint.new()
	var face := Rect2()
	var progress := .5

	func _draw() -> void:
		art._queue_sheen(self,face,progress,1.0)

func _initialize() -> void:
	call_deferred("_run")

func check(ok: bool, description: String) -> void:
	if not ok:
		failures.append(description)
		printerr(description)

func _run() -> void:
	root.add_child(motion)
	check(motion.get("_surface") == null, "Ceremony does not eagerly allocate an off-screen surface")
	check(motion.get("_resources_ready") == false and motion._textures.is_empty(), "Ceremony does not load its textures during board entry")
	check(motion.has_method("sync_underlay"), "Ceremony exposes direct ColorRect underlay synchronization")
	motion.cue.connect(func(id: String, at: float): events.append([id,at]))
	for spec in [["standard","A",2.55,2.88,2.95,2.70,2.82,2.30], ["grand","B",3.15,3.48,3.55,3.30,3.42,2.90], ["replay","C",1.05,1.28,1.45,1.13,1.25,.95]]:
		var card := float(spec[2])
		var contact := float(spec[3])
		var replay: bool = spec[1] == "C"
		events.clear()
		motion.start(spec[0],["b","c","a"],false)
		check(motion._resources_ready and motion._textures.size() == 5, "Ceremony lazily loads exactly three carts and two dispatch textures")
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
		for view in [Layout.SMALL, Layout.LARGE]:
			var geometry := Layout.build(view, 34, 7, 4)
			var paper: Rect2 = geometry.receipt
			paper.position.y += motion.receipt_offset()
			check(paper == geometry.guide and not motion.return_enabled and not motion.seal_visible(), "New fixed note becomes a stationary receipt before seal or return input")
			check(geometry.return.position.y == geometry.actions[0].position.y and geometry.return.end.y <= view.y-34, "Return stays in the shared safe footer across all ceremony tiers")
		check(is_equal_approx(motion.seal_appears_at(),spec[6]) and motion.seal_appears_at()-motion.receipt_settled_at() >= .12-.000001,"At least 120 ms of stationary unsealed receipt")
		motion.sample(motion.seal_appears_at()-.001)
		check(motion.result_visible and not motion.seal_visible() and motion.receipt_offset() == 0.,"Paper stays visible and still through the hold")
		motion.sample(motion.seal_appears_at())
		check(motion.seal_visible() and motion.return_alpha() == 0.,"Physical seal first appears while return is hidden")
		motion.sample(contact)
		motion.sample(contact+.00001)
		for view in [Layout.SMALL, Layout.LARGE]:
			var geometry := Layout.build(view, 34, 7, 4)
			check(geometry.receipt.end.y + motion.receipt_offset() < geometry.return.position.y, "Physical stamp bounce cannot cover the new footer button")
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
	_check_triangle_helpers()
	_check_collision_poses()
	_check_campaign_stop_poses()
	_check_obstruction_timing()
	_check_intro_timing()
	if "--native-ink" in OS.get_cmdline_user_args():
		await _verify_effect_pixels()
		await _verify_intro_sheen_pixels()
	if failures.is_empty():
		print("PASS: Convoy A/B/C timeline, exact-once sound, stamp staging, input gap, restoration, obstruction timing, return glide, opening poses and reduced motion")
	quit(int(not failures.is_empty()))

func _check_triangle_helpers() -> void:
	var methods := ["_append_quad", "_append_star", "_append_disc", "_submit_triangles"]
	var complete := true
	for method: String in methods:
		var exists := motion.has_method(method)
		check(exists, "Ceremony exposes batching helper " + method)
		complete = complete and exists
	if not complete:
		return
	var points := PackedVector2Array()
	var colors := PackedColorArray()
	motion._append_disc(points, colors, Vector2(12, 13), 3.0, Color(1.0, 0.8, 0.4, 0.5))
	check(points.size() == 90 and colors.size() == 90, "Ten-segment disc emits ten center triangles and ten feather quads")
	var has_clear := false
	var has_solid := false
	for color: Color in colors:
		has_clear = has_clear or is_zero_approx(color.a)
		has_solid = has_solid or is_equal_approx(color.a, .5)
	check(has_clear and has_solid, "Disc batch retains solid centers and transparent feather edges")
	points.clear()
	colors.clear()
	var quad := PackedVector2Array([Vector2(0, 0), Vector2(4, 0), Vector2(4, 3), Vector2(0, 3)])
	motion._append_quad(points, colors, quad, Color.WHITE)
	check(points.size() == 6 and colors.size() == 6, "Convex quad emits two direct non-overlapping triangles")
	check(points == PackedVector2Array([quad[0], quad[1], quad[2], quad[0], quad[2], quad[3]]), "Quad triangle winding is stable")
	points.clear()
	colors.clear()
	var center := Vector2(12, 13)
	var star := PackedVector2Array()
	for i in 8:
		star.append(center + Vector2.from_angle(i * TAU / 8.0) * (8.0 if i % 2 == 0 else 2.0))
	motion._append_star(points, colors, center, star, Color.WHITE)
	check(points.size() == 24 and colors.size() == 24, "Concave star emits eight center-radial non-overlapping triangles")
	var radial := true
	for i in 8:
		radial = radial and points[i * 3] == center and points[i * 3 + 1] == star[i] and points[i * 3 + 2] == star[(i + 1) % 8]
	check(radial, "Every star triangle shares the authored center and adjacent perimeter vertices")
	var ceremony_source := FileAccess.get_file_as_string("res://scenes/starport-convoy/convoy_ceremony.gd")
	check(ceremony_source.contains("const DISC_COS := [") and ceremony_source.contains("const DISC_SIN := ["), "Disc unit-circle cosine and sine tables are precomputed")
	check(not ceremony_source.contains("Geometry2D.triangulate_polygon"), "Ceremony performs no runtime polygon ear clipping")

func _check_intro_timing() -> void:
	var initial := Paint.intro_pose(0.0)
	check(initial.title_alpha == 0.0 and initial.title_offset == 4.0, "Opening title starts invisible, four pixels below its resting baseline")
	var previous_alpha := 0.0
	var previous_offset := 4.0
	for tick in 19:
		var pose := Paint.intro_pose(tick*.01)
		check(pose.title_alpha >= previous_alpha and pose.title_offset <= previous_offset, "Opening title fades in while rising without reversing")
		previous_alpha = pose.title_alpha
		previous_offset = pose.title_offset
	check(is_equal_approx(previous_alpha,1.0) and is_zero_approx(previous_offset), "Opening title is settled at 180 ms")
	check(is_equal_approx(Paint.intro_pose(.02).fixture_scale,.90), "Junction and exit symbols start at 90 percent at 20 ms")
	var maximum := 0.0
	for tick in 21:
		var scale: float = Paint.intro_pose(tick*.01).fixture_scale
		maximum = maxf(maximum,scale)
		check(scale >= .9-.00001 and scale < 1.01, "Fixture spring remains within one percent overshoot")
	check(maximum > 1.0 and is_equal_approx(Paint.intro_pose(.20).fixture_scale,1.0), "Fixture spring returns to full size at 200 ms")
	check(Paint.intro_pose(.039).sheen < 0 and is_zero_approx(Paint.intro_pose(.04).sheen), "Whole-sign sheen begins at 40 ms")
	check(is_equal_approx(Paint.intro_pose(.23).sheen,.5) and is_equal_approx(Paint.intro_pose(.42).sheen,1.0)
		and Paint.intro_pose(.421).sheen < 0, "Whole-sign sheen crosses once and ends at 420 ms")
	# Reverse the traversal to prove that numeric vehicle identity determines delay.
	for id in ["c","a","b"]:
		var start: float = {"a":.06,"b":.12,"c":.18}[id]
		var home := Vector2(100,100)
		var canvas := Rect2(0,0,300,300)
		var before := Paint.intro_cart_pose(start,id,home,44,canvas)
		var middle := Paint.intro_cart_pose(start+.11,id,home,44,canvas)
		var after := Paint.intro_cart_pose(start+.22,id,home,44,canvas)
		check(is_zero_approx(before.alpha) and before.offset == Vector2(0,-8), "Cart %s starts hidden eight pixels above its own home" % id)
		check(middle.alpha > 0 and middle.alpha < 1 and middle.offset.y > -8 and middle.offset.y < 0, "Cart %s fades in while descending" % id)
		var cushion := Paint.intro_cart_pose(start+.16,id,home,44,canvas)
		check(cushion.offset.y > 0 and cushion.offset.y < .25, "Cart %s settles with a subpixel rebound" % id)
		check(is_equal_approx(after.alpha,1) and after.at.is_equal_approx(home), "Cart %s lands exactly 220 ms after its numeric delay" % id)
	for view in [Layout.SMALL,Layout.LARGE]:
		for level in Attempt.levels():
			var geometry := Layout.build(view,34,level.w,level.h)
			for ship in level.ships:
				var home: Vector2 = geometry.grid.position+(Vector2(ship.x,ship.y)+Vector2.ONE*.5)*geometry.cell
				for tick in 46:
					var pose := Paint.intro_cart_pose(tick*.01,ship.id,home,geometry.cell,geometry.canvas)
					check(geometry.canvas.grow(.001).encloses(pose.bounds), "C%02d %s cart stays wholly inside copper at %d ms" % [level.id,view,tick*10])
					check(pose.offset.x == 0 and pose.offset.y >= -8.001 and pose.offset.y < .25, "Opening stays vertical within its lift and subpixel landing cushion")
				var settled := Paint.intro_cart_pose(.45,ship.id,home,geometry.cell,geometry.canvas)
				check(settled.at.is_equal_approx(home) and settled.alpha == 1, "All campaign carts retain the exact original settled positions")

func _check_collision_poses() -> void:
	var a = Attempt.open("", 15)
	for sample in Fixtures.audit("convoy", 15).counterexamples:
		if sample.result.code == "collision":
			for stroke in sample.routes:
				check(a.apply_stroke(stroke.cells, stroke.get("erase", false)).ok, "C15 collision stroke accepted")
			break
	var run: Dictionary = a.trial()
	check(run.get("error", {}).get("kind") == "collision", "C15 genuinely hits the same cell")
	var fx := Obstruction.new()
	fx.start(a.level, run, false)
	fx.advance(.16)
	check(fx.ids.size() == 2 and fx.contacts.size() == 1, "Exactly two cars share a collision point")
	for boat in run.frames.back().boats:
		var involved: bool = boat.id in fx.ids
		check((fx.pose(boat.id, 48).offset != Vector2.ZERO) == involved, "Only the colliding cars bump")
	fx.advance(.60)
	for boat in run.frames.back().boats:
		var pose := fx.pose(boat.id, 48)
		check(pose.offset == Vector2.ZERO and pose.oops == (1.0 if boat.id in fx.ids else 0.0), "Recoil ends at the legal frame with the two concerned faces")
	check(not fx.is_animating() and fx.order_mark_alpha() == 0, "Collision settles without an order cue")
	check(fx.dizzy_alpha() == 1 and is_equal_approx(fx.dizzy_angle(1.65) - fx.dizzy_angle(0), TAU), "Collision stars complete the same quiet orbit as order stars")
	fx.start(a.level, run, true)
	check(fx.dizzy_alpha() == 1 and fx.dizzy_angle(0) == fx.dizzy_angle(.825), "Reduced collision has visible, static stars from its first frame")


func _check_obstruction_timing() -> void:
	var attempt = Attempt.open("", 27)
	for example in Fixtures.audit("convoy", 27).counterexamples:
		if example.id == "c27-trial-2":
			for stroke in example.routes:
				check(attempt.apply_stroke(stroke.cells, stroke.get("erase", false)).ok, "C27 production route accepted")
	var run: Dictionary = attempt.trial()
	check(run.get("error", {}).get("code") == "order" and run.arrivals == ["c"], "C27 has one arrival before the obstructed beat")
	if run.get("error", {}).get("code") != "order":
		return
	var fx := Obstruction.new()
	fx.start(attempt.level, run, false)
	fx.advance(.08)
	check(fx.barrier_shake() > 0 and fx.barrier_shake() <= 2 and fx.dizzy_alpha() == 0, "The barred gate gets the first beat")
	check(fx.expected == "a" and fx.ids == ["b"] and fx.order_mark_alpha() == 0 and fx.expected_hop() == 0, "Only the early boat probes the gate at 80 ms")
	fx.advance(.08)
	check((fx.pose("b", 50).offset as Vector2).is_equal_approx(Vector2.RIGHT*14) and fx.pose("a", 50).offset == Vector2.ZERO, "The early cart approaches by 0.28 cells")
	fx.advance(.04)
	check(fx.order_mark_alpha() > 0 and fx.order_mark_alpha() < 1 and fx.barrier_shake() < 0, "The expected slot fades in while the barrier swings back")
	fx.advance(.05)
	check(is_equal_approx(fx.pose("b", 50).oops,.5), "Concern blends during recoil")
	fx.advance(.055)
	check(is_equal_approx(fx.expected_hop(),4) and fx.barrier_shake() == 0 and fx.dizzy_alpha() == 0, "The hop peaks at 305 ms before the stars appear")
	fx.advance(.035)
	check(is_zero_approx(fx.evidence_alpha()) and fx.pose("b", 50).offset.is_zero_approx(), "The early cart returns to the last legal tile at 340 ms")
	fx.advance(.055)
	check(fx.dizzy_alpha() > 0 and fx.dizzy_alpha() < 1 and fx.button_alpha() > 0, "Stars fade in after recoil as the return button changes")
	fx.advance(.055)
	check(is_equal_approx(fx.dizzy_alpha(),1) and is_equal_approx(fx.pose("b",50).oops,1) and is_zero_approx(fx.expected_hop()), "Stars, face and header have landed at 450 ms")
	fx.advance(.11)
	check(is_equal_approx(fx.button_alpha(),1) and fx.edge_glow() > 0 and fx.sheen_progress(0) < 0, "The button settles before the first foil pass")
	fx.advance(.179)
	var before := fx.dizzy_angle(0)
	check(fx.is_animating(), "The impact clock is still running at 739 ms")
	fx.advance(.0011)
	check(not fx.is_animating() and is_zero_approx(fx.edge_glow()) and absf(fx.dizzy_angle(.0001)-before) < .01, "Stars move continuously across the 740 ms handoff")
	check(is_equal_approx(fx.dizzy_angle(1.65) - fx.dizzy_angle(0), TAU), "The stars complete a full orbit on the idle clock")
	for t in [0.0,.32,.825,1.25]:
		var tilt: float = fx.pose("b",50,t).tilt
		check(absf(tilt) <= .03501 and fx.pose("a",50,t).tilt == 0, "Only the early cart sways gently")
	check(fx.pose("b",50,0).tilt > .033 and fx.pose("b",50,.825).tilt < -.033, "The early cart sways in both directions on the idle clock")
	for cycle in [0.0, 1.85, 3.70]:
		check(is_equal_approx(fx.sheen_progress(cycle+.325),.5) and fx.sheen_progress(cycle+.64) > .99, "Foil crosses the expected slot in 650 ms")
		check(fx.sheen_progress(cycle+.66) < 0 and fx.sheen_progress(cycle+1.849) < 0, "Foil rests between passes")
	check(not fx.is_animating(), "Repeating the orbit and foil leaves the impact settled")
	fx.begin_return([{"id": "b", "at": Vector2(4, 2)}], false)
	fx.advance(.125)
	check(fx.return_position("b", Vector2.ZERO).is_equal_approx(Vector2(2, 1)), "Return glide passes its midpoint at 125 ms")
	fx.advance(.125)
	check(not fx.is_animating() and fx.return_position("b", Vector2.ZERO) == Vector2.ZERO, "Cars are home at 250 ms")
	fx.start(attempt.level, run, true)
	check(fx.order_mark_alpha() == 1 and fx.dizzy_alpha() == 1 and fx.expected_hop() == 0, "Reduced motion immediately shows the expected slot and still stars")
	for t in [0.0,.325,.8,1.85]:
		check(fx.sheen_progress(t) < 0 and fx.dizzy_angle(t) == 0 and fx.barrier_shake() == 0 and fx.pose("b",50,t).tilt == 0, "Reduced motion disables foil, orbit and sway")
	fx.advance(.06)
	check(fx.is_animating() and is_equal_approx(fx.evidence_alpha(),.5) and is_equal_approx(fx.button_alpha(),.5)
		and is_equal_approx(fx.pose("b",50).oops,.5) and fx.pose("b",50).offset == Vector2.ZERO
		and fx.expected_hop() == 0 and fx.edge_glow() == 0, "The 120 ms reduced transition preserves the still frame")
	fx.advance(.06)
	check(not fx.is_animating() and fx.effect_alpha() == 1, "Reduced impact clock settles at 120 ms")
	fx.begin_return([{"id": "b", "at": Vector2(4, 2)}], true)
	check(not fx.is_animating() and fx.return_position("b", Vector2.ZERO) == Vector2.ZERO, "Reduced-motion return is immediate")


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

func _verify_intro_sheen_pixels() -> void:
	var surface := SubViewport.new()
	surface.transparent_bg = true
	surface.size_2d_override_stretch = true
	surface.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(surface)
	var ink := IntroSheenLayer.new()
	surface.add_child(ink)
	for view in [Layout.SMALL,Layout.LARGE]:
		surface.size = Vector2i(view*2.0)
		surface.size_2d_override = Vector2i(view)
		ink.face = Layout.build(view,34,7,7).goal.grow(-1.0)
		for progress in [.05,.5,.95]:
			ink.progress = progress
			ink.queue_redraw()
			for _frame in 2:
				await process_frame
				await RenderingServer.frame_post_draw
			var image := surface.get_texture().get_image()
			var upper := 0
			var lower := 0
			var overflow := 0
			var visible := image.get_used_rect()
			for y in range(visible.position.y,visible.end.y):
				for x in range(visible.position.x,visible.end.x):
					if image.get_pixel(x,y).a < .01:
						continue
					var point := Vector2(x+.5,y+.5)*.5
					var center_area := ink.face.grow(-3.0)
					var nearest := point.clamp(center_area.position,center_area.end)
					if point.distance_to(nearest) > 3.36:
						overflow += 1
					if point.y < ink.face.get_center().y:
						upper += 1
					else:
						lower += 1
			check(overflow == 0, "%s sheen at %.2f stays inside the rounded sign, allowing only pixel-edge coverage" % [view,progress])
			if progress == .5:
				check(upper > 100 and lower > 100, "%s whole-sign sheen visibly covers both task rows" % view)
		print("PASS: %s rendered opening sheen remains inside the rounded task sign" % view)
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


func _check_campaign_stop_poses() -> void:
	var collisions := 0
	for number in range(43,61):
		for sample in Fixtures.audit("convoy",number).counterexamples:
			if sample.phase != "simulate" or sample.result.code != "collision":
				continue
			var a = Attempt.open("",number)
			for op in sample.routes:
				check(a.apply_stroke(op.cells,op.get("erase",false)).ok, "Formal stop collision strokes are playable")
			var run: Dictionary = a.trial()
			var waiting: Array = run.error.attempts.filter(func(step): return step.get("wait",false))
			if waiting.is_empty():
				continue
			collisions += 1
			var fx := Obstruction.new()
			fx.start(a.level,run,false)
			fx.advance(.76)
			check(waiting[0].id in fx.ids and fx.ids.size() == 2, "Stop rear-end animates the actual waiting and following cars")
			for cart in run.frames.back().boats:
				check(fx.pose(cart.id,48).offset == Vector2.ZERO, "Stop rear-end settles on the last legal occupied frame")
			fx.start(a.level,run,true)
			check(fx.dizzy_alpha() == 1 and fx.dizzy_angle(0) == fx.dizzy_angle(.825), "Formal stop collision reduced motion keeps stationary evidence")
	check(collisions > 0, "Formal campaign includes stop rear-end animation coverage")
	check(Attempt.levels()[59].ceremony_tier == "grand", "C60 uses the final chapter ceremony")
