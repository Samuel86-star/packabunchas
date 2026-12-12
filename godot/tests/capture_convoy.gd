extends SceneTree
## Production chapters and late-board native touch/capture regression.
const Scene := preload("res://scenes/starport-convoy/convoy_board.tscn")
const Attempt := preload("res://scenes/starport-convoy/convoy_attempt.gd")
const Fixtures := preload("res://tests/ch1_fixtures.gd")
var view: SubViewport
var board: Control
var logical: Vector2i
var output := ""
var failures := []
var measurements := {}
var fixed_shell := {}
var atlas_pixel_checked := false
var cohort := "正式关卡"
var host_safe := false
var safe_bottom := 34.0

func _initialize() -> void:
	call_deferred("_run")

func check(ok: bool,label: String) -> void:
	if not ok:
		failures.append(label)

func _open(a, calm := true) -> void:
	board.set_reduced_motion(calm)
	board.begin(a)
	var top := (64.0 if logical.x == 320 else 100.0) if host_safe else 0.0
	board.set_native_capsule(Rect2(logical.x-93,24 if logical.x == 320 else 60,86,32) if host_safe else Rect2())
	board.fit(Rect2(0,top,logical.x,logical.y-top-safe_bottom))
	board.set_process(false)

func _actions(operations: Array) -> void:
	for operation in operations:
		check(board.attempt.apply_stroke(operation.cells,operation.get("erase",false)).ok,"Capture legal edit")
	board._refresh()

func _run() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() < 2 or args[1] not in ["320","390","430"]:
		printerr("capture_convoy.gd -- <output> <320|390|430>")
		quit(1)
		return
	host_safe = "--host-safe" in args
	safe_bottom = 0.0 if host_safe and args[1] == "320" else 34.0
	for arg in args:
		if arg.begins_with("--safe-bottom="):
			safe_bottom = arg.trim_prefix("--safe-bottom=").to_float()
	output = args[0]
	logical = {"320":Vector2i(320,568),"390":Vector2i(390,844),"430":Vector2i(430,932)}[args[1]]
	DirAccess.make_dir_recursive_absolute(output)
	view = SubViewport.new()
	view.size = logical*2
	view.size_2d_override = logical
	view.size_2d_override_stretch = true
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(view)
	board = Scene.instantiate()
	view.add_child(board)
	board.set_sound_enabled(false)
	if "--intro-review" in args:
		await _intro_review()
	elif "--failure-review" in args:
		await _failure_review()
	elif "--order-review" in args:
		await _order_review()
	elif "--budget-feedback" in args:
		await _budget_feedback()
	elif "--open-board" in args:
		await _open_board_review()
	elif "--failure-motion" in args:
		await _failure_motion()
	elif "--review" in args:
		await _review_campaign()
		for arg in args:
			if arg.begins_with("--art-fixtures="):
				await _art_comparison(arg.trim_prefix("--art-fixtures="))
		if not host_safe:
			await _guide_pages()
	else:
		await _campaign_regression()
	_write_report()
	view.queue_free()
	await process_frame
	quit(0 if failures.is_empty() else 1)


func _intro_review() -> void:
	_open(Attempt.open("",7),false)
	board._process(.20)
	await _shot("c07-intro-0200ms")
	var marks: Dictionary = board.art.measurements()
	var carts: Dictionary = marks["intro-carts"]
	check(board.intro_active and marks["intro-sheen"].progress > 0, "Halfway through the opening the task sign catches the light")
	check(carts.size() == 3 and carts.a.alpha > carts.b.alpha and carts.b.alpha > carts.c.alpha and carts.c.alpha > 0, "Three carts appear in numeric order")
	for pose in carts.values():
		check(board.layout.canvas.grow(.001).encloses(pose.bounds), "Full cart remains inside the copper frame")
	measurements["c07-intro-0200ms"].merge({"elapsed":board.intro_elapsed,"carts":carts,"sheen":marks["intro-sheen"]})
	board._process(.251)
	await _shot("c07-intro-settled")
	marks = board.art.measurements()
	check(not board.intro_active and marks["intro-carts"].is_empty() and marks["intro-sheen"].progress < 0, "Opening gives way to ordinary editable positions")
	measurements["c07-intro-settled"].elapsed = board.intro_elapsed


func _failure_review() -> void:
	for spec in [[15, "c15-trial-3", "collision", ["a", "b"]], [7, "opposite-swap-collision", "swap", ["a", "b"]], [15, "c15-trial-1", "order", ["a"]]]:
		var number: int = spec[0]
		var kind: String = spec[2]
		var samples: Array = Fixtures.audit("convoy", number).counterexamples
		var sample: Dictionary = samples.filter(func(e): return e.id == spec[1])[0]
		_open(Attempt.open("", number))
		board.set_reduced_motion(false)
		_actions(sample.routes)
		board.trial()
		board.advance_trial(30)
		check(board.phase == "failure" and board.fail_fx.kind == kind and board.trial_tick + 1 == sample.result.tick, "Reached the recorded " + kind)
		board._process(.74)
		board._process(.26)
		await _shot("c%02d-%s" % [number, kind])
		var marks: Dictionary = board.art.measurements()
		check(board.visible_boats().size() == 3 and marks.get("dizzy-stars", {}).keys() == spec[3], "Only the involved cars carry stars with all three on screen")
		check(marks["note-first"].copy == board.replay_data.title and marks["note-second"].copy == board.replay_data.detail, "Both lines on paper match the actual failure")
		if kind != "order":
			board.set_reduced_motion(true)
			await _shot("c%02d-%s-reduced" % [number, kind])
			var still := view.get_texture().get_image()
			check(board.art.measurements().get("dizzy-stars", {}).keys() == spec[3], "Both involved cars keep their stars in reduced motion")
			board._process(.9)
			await process_frame
			RenderingServer.force_draw(false)
			RenderingServer.force_sync()
			check(still.get_data() == view.get_texture().get_image().get_data(), "The reduced collision frame stays pixel-identical")


func _order_review() -> void:
	for number in [3, 15, 27]:
		var examples: Array = Fixtures.audit("convoy", number).counterexamples
		var sample: Dictionary = examples.filter(func(e): return e.result.code == "order")[0]
		for calm in [false, true]:
			_open(Attempt.open("",number))
			board.set_reduced_motion(calm)
			_actions(sample.routes)
			board.trial()
			board.advance_trial(30)
			check(board.phase == "failure" and board.fail_fx.code == "order", "Reached the authored order failure")
			if calm:
				await _shot("c%02d-order-reduced" % number)
				check(board.art.measurements().has("expected-slot") and board.art.measurements().has("dizzy-stars"), "Reduced motion immediately marks the expected slot and the dizzy cart")
				continue
			board._process(.08)
			await _shot("c%02d-order-gate" % number)
			check(not board.art.measurements().has("expected-slot") and not board.art.measurements().has("dizzy-stars"), "The gate gets the first beat")
			board._process(.225)
			await _shot("c%02d-order-hop" % number)
			board._process(.435)
			board._process(1.85 + .26)
			check(board.fail_fx.sheen_progress(board.ambient) > 0, "Second foil pass is visible")
			await _shot("c%02d-order-sheen" % number)
			board._process(.74)
			check(board.fail_fx.sheen_progress(board.ambient) < 0, "Foil is at rest")
			await _shot("c%02d-order-held" % number)
			check(board.art.measurements().has("dizzy-stars") and board.art.measurements().has("expected-slot"), "Dizzy stars and the expected slot persist during the foil pause")
			_check_foil_pixels(number)


func _check_foil_pixels(number: int) -> void:
	var prefix := output.path_join("c%02d-order-" % number)
	var sweep := Image.load_from_file(prefix + "sheen.png")
	var rest := Image.load_from_file(prefix + "held.png")
	if sweep == null or rest == null:
		check(false, "C%d foil comparison requires both captured frames" % number)
		return
	var goal: Rect2 = board.layout.goal
	var slot: Rect2 = board.art.measurements()["expected-slot"]
	var slot_left := floori(board.canvas_point(slot.position).x * 2)
	var slot_right := ceili(board.canvas_point(slot.end).x * 2)
	var changed := 0
	var spills := 0
	var paper_left := ceili(board.canvas_point(goal.position).x * 2)
	var paper_right := floori(board.canvas_point(goal.end).x * 2)
	# Read the painted copper outline on each scanline, including the corners.
	for y in range(ceili(board.canvas_point(goal.get_center()).y*2), floori(board.canvas_point(goal.end).y*2)):
		var left := slot_right
		var right := slot_left
		for x in range(slot_left, slot_right):
			if rest.get_pixel(x,y).is_equal_approx(board.art.ORDER_BRONZE):
				left = mini(left,x)
				right = maxi(right,x)
		for x in range(paper_left, paper_right):
			var ink := rest.get_pixel(x,y)
			if ink != sweep.get_pixel(x,y):
				changed += 1
				if x <= left or x >= right or ink.is_equal_approx(board.art.ORDER_BRONZE):
					spills += 1
	check(changed > 100 and spills == 0, "C%d foil is visible only inside the expected cart's rounded copper rim" % number)


func _budget_feedback() -> void:
	_open(Attempt.open("",5))
	_actions([{"cells":[[1,0],[2,0],[3,0],[3,1],[3,2]]},
		{"cells":[[1,3],[0,3],[0,2],[0,1],[1,1],[2,1],[2,2],[3,2]]}])
	await _shot("c05-empty")
	var resting_y: float = board.art.measurements().budget.target.y
	var mouth: Vector2 = board.cell_center(Vector2i(3,2))
	var dock: Vector2 = board.cell_center(Vector2i(4,2))
	for reduced_motion in [false, true]:
		board.set_reduced_motion(reduced_motion)
		board._start_stroke(0,mouth)
		board._trace_to(dock)
		if not reduced_motion:
			await _shot("c05-budget-preview")
		board._release_stroke(dock)
		for frame in range(1,7):
			board._process(.06)
			board.set_process(false)
			if reduced_motion and frame != 3:
				continue
			await _shot("c05-budget-still" if reduced_motion else "c05-budget-%d" % frame)
			if frame == 3:
				var center_y: float = board.art.measurements().budget.target.y
				check(is_equal_approx(resting_y - center_y, 0.0 if reduced_motion else 3.0), "Budget stamp at peak or stationary in reduced motion")
		board._process(1.45)
		board.set_process(false)
		check(board.budget_shortfall() == 0,"Budget stamp clears after the reading interval")
		if not reduced_motion:
			await _shot("c05-budget-cleared")


func _open_board_review() -> void:
	for number in [14,24,27]:
		var audit: Dictionary = Fixtures.audit("convoy", number)
		_open(Attempt.open("",number))
		await _shot("c%02d-opening" % number)
		var collisions: Array = audit.counterexamples.filter(func(e): return e.result.code == "collision")
		check(not collisions.is_empty(), "C%02d has a drawable collision example" % number)
		if collisions.is_empty():
			continue
		var example: Dictionary = collisions[0]
		_actions(example.routes)
		board.trial()
		board.advance_trial(30)
		check(board.phase == "failure" and board.trial_tick + 1 == example.result.tick, "Freeze on the last committed beat")
		board._process(0.45)
		await _shot("c%02d-collision" % number)
		_actions(example.recovery.operations)
		board._on_edit()
		board.trial()
		board.advance_trial(30)
		check(board.phase == "result", "Local recovery reaches the receipt")



func _campaign_regression() -> void:
	for number in range(1,13) + [19,25,27,30]:
		_open(Attempt.open("",number))
		await _shot("c%02d-opening" % number)
		if number in [25,27,30]:
			_touch_actions(Fixtures.audit("convoy", number).routes)
		else:
			_actions(Fixtures.audit("convoy", number).routes)
		await _shot("c%02d-connected" % number)
		board.trial()
		board.advance_trial(30)
		check(board.phase == "result" and board.attempt.completed,"Witness enters result")
		await _shot("c%02d-result" % number)
	_open(Attempt.open("",6))
	check(board.attempt.apply_stroke(Fixtures.audit("convoy",6).routes[0].cells,true).changed, "C06 start rail is editable")
	await _shot("c06-start-erased")
	board.attempt.undo()
	check(board.attempt.tracks == board.attempt.level.initial,"C06 undo restores initial")
	board.trial()
	board.advance_trial(30)
	check(board.phase == "failure","C06 initial failure")
	board._process(0.45)
	await _shot("c06-initial-failure")
	var audit := Fixtures.audit("convoy", 7)
	for counterexample in audit.counterexamples:
		_open(Attempt.open("",7))
		_actions(counterexample.routes)
		board.trial()
		board.advance_trial(30)
		check(board.phase == "failure" and board.trial_tick == counterexample.result.tick-1,"C07 last legal collision frame")
		board._process(0.45)
		await _shot("c07-"+counterexample.id)
		_actions(counterexample.recovery.operations)
		board._on_edit()
		board.trial()
		board.advance_trial(30)
		check(board.phase == "result","C07 recovery completes")
		await _shot("c07-"+counterexample.id+"-recovered")
	_open(Attempt.open("",1))
	board._open_hint()
	board._open_hint()
	board._open_hint()
	await _shot("c01-hint-concrete")
	await _save_failure("c01-save-failed")


func _save_failure(label: String) -> void:
	var missing := output.path_join("missing-%d" % OS.get_process_id())
	_open(Attempt.open(missing.path_join("attempt"),1))
	_actions(Fixtures.audit("convoy", 1).routes)
	board.trial()
	board.advance_trial(30)
	var identity: String = board.attempt.completion_id
	check(board.phase == "pending_save" and not board.motion.playing and not board.motion.result_visible,"Failed completion does not start a ceremony")
	board.request_return()
	check(not board.get("_returned") and not board.attempt.persisted_clear,"Failed completion remains available for retry")
	await _shot(label)
	DirAccess.make_dir_recursive_absolute(missing)
	board.request_return()
	check(not board.get("_returned") and board.phase == "result" and board.motion.tier == "A","Retry first confirms the original first-clear tier")
	board.request_return()
	check(board.get("_returned") and board.attempt.persisted_clear and board.attempt.completion_id == identity,"Return retries same completion")


func _check_atlas_pixels() -> void:
	if atlas_pixel_checked or DisplayServer.get_name() == "headless" or not board.art.dynamic_atlas_ready():
		return
	atlas_pixel_checked = true
	var atlas := board.get("_dynamic_atlas_vp") as SubViewport
	var image := atlas.get_texture().get_image()
	check(image != null, "Dynamic atlas exposes rendered pixels")
	if image == null:
		return
	for key in ["cart:a:normal", "gate"]:
		var region: Rect2 = board.art._dynamic_atlas_regions[key]
		var opaque := 0
		for y in range(int(region.position.y), int(region.end.y)):
			for x in range(int(region.position.x), int(region.end.x)):
				if image.get_pixel(x, y).a > 0.01:
					opaque += 1
		check(opaque > 100, "Dynamic atlas contains rendered %s pixels" % key)


func _write_report() -> void:
	var report := FileAccess.open(output.path_join("measurements.json"),FileAccess.WRITE)
	report.store_string(JSON.stringify({"host":"Godot 4.7.2 native","logical":[logical.x,logical.y],"hostSafe":host_safe,"safeBottom":safe_bottom,"states":measurements,"failures":failures},"  "))
	for failure in failures:
		printerr("FAIL ",failure)
	print("Convoy native capture ",logical,": ",failures.size()," failures")

func _shot(label: String) -> void:
	var was_processing := board.is_processing()
	board._refresh()
	board.set_process(was_processing)
	await process_frame
	RenderingServer.force_draw(false)
	RenderingServer.force_sync()
	var picture := view.get_texture().get_image()
	check(picture != null and picture.get_size() == logical*2 and picture.save_png(output.path_join(label+".png")) == OK,"Native image "+label)
	_check_atlas_pixels()
	var active := []
	for key in ["Back","Settings","Undo","Hint","Trial","Review0","Review1","Review2","Return","Skip"]:
		var button: Button = board.target(key)
		if not button.visible or button.disabled:
			continue
		var r := button.get_global_rect()
		check(r.size.x >= 43.99 and r.size.y >= 43.99, "44px target "+key)
		for other: Rect2 in active:
			check(not other.grow(-.02).intersects(r), "Targets overlap "+key)
		active.append(r)
	var marks: Dictionary = board.art.measurements()
	for bounds: Rect2 in marks.get("dizzy-stars", {}).values():
		check(board.layout.canvas.encloses(bounds.grow(1)), label+" every star clears the copper rim")
	var physical_scale: float = board.get("_canvas").scale.x * 2.0
	if marks.has("order-end") and marks.has("budget-left"):
		check(marks["order-end"]+4 <= marks["budget-left"],label+" queue clears remaining track count")
	if marks.has("expected-slot"):
		var bounds: Rect2 = marks["expected-slot"]
		var goal: Rect2 = board.layout.goal
		check(goal.encloses(bounds) and bounds.position.y >= goal.get_center().y, label+" expected slot stays in the lower row")
		check(bounds.end.x + 4 <= marks["budget-left"], label+" expected slot clears the budget text")
	if marks.has("title") and marks.has("progress") and not board.motion.playing:
		var title: Dictionary = marks.title
		var counter: Dictionary = marks.progress
		var right: float = title.target.x + title.delta.x + title.ink.x/physical_scale*.5
		var left: float = counter.target.x + counter.delta.x - counter.ink.x/physical_scale*.5
		check(right+4 <= left, label+" title and counter do not overlap")
	for key in ["note-first","note-second"]:
		if marks.has(key):
			check(marks[key].width <= marks[key].available+.01,label+" both note lines fit")
	var actions: Array = board.layout.actions
	for part in ["well","goal","guide","tray"]:
		var box: Rect2 = board.layout[part]
		var bounds := Rect2(board.canvas_point(box.position),board.canvas_point(box.end)-board.canvas_point(box.position))
		if not fixed_shell.has(part):
			fixed_shell[part] = bounds
		check(fixed_shell[part].is_equal_approx(bounds),label+" fixed "+part)
	check(actions[1].position.x-actions[0].end.x >= 7.99,"Eight pixel action gap")
	check(board.canvas_point(board.layout.tray.end).y <= logical.y-safe_bottom+.01,"Toolbar safe area")
	measurements[label] = {"source":cohort,"level":board.attempt.level.id,"phase":board.phase,"tick":board.trial_tick,
		"well":str(board.layout.well),"grid":str(board.layout.grid),"note":str(board.layout.guide),"cell":board.layout.cell,
		"actualCell":float(board.layout.cell)*board.get("_canvas").scale.x,"notes":board.note_lines(),"activeControls":active.size()}


func _touch_actions(operations: Array) -> void:
	var cells: Array[Rect2] = []
	var viewport := Rect2(Vector2.ZERO,Vector2(logical))
	for y in board.attempt.level.h:
		for x in board.attempt.level.w:
			var start: Vector2 = board.canvas_point(board.layout.grid.position + Vector2(x,y)*float(board.layout.cell))
			var end: Vector2 = board.canvas_point(board.layout.grid.position + Vector2(x+1,y+1)*float(board.layout.cell))
			var bounds := Rect2(start,end-start)
			check(bounds.size.x >= 43.99 and bounds.size.y >= 43.99,"7x7 actual cell target >=44")
			check(viewport.encloses(bounds),"7x7 all outer targets within viewport")
			for previous: Rect2 in cells:
				check(not bounds.intersects(previous.grow(-0.001)),"7x7 cell targets never overlap")
			cells.append(bounds)
	for operation in operations:
		check(not operation.get("erase",false),"These late-game witnesses use drawing strokes")
		var expected: Dictionary = board.attempt.preview_stroke(operation.cells,operation.get("erase",false))
		check(expected.ok,"Authored native touch gesture legal")
		var first: Vector2 = board.canvas_point(board.cell_center(board.cell_of(operation.cells[0])))
		var press := InputEventScreenTouch.new()
		press.index = 0
		press.position = first
		press.pressed = true
		view.push_input(press,true)
		var last := first
		for pair in operation.cells.slice(1):
			var point: Vector2 = board.canvas_point(board.cell_center(board.cell_of(pair)))
			var drag := InputEventScreenDrag.new()
			drag.index = 0
			drag.position = point
			drag.relative = point-last
			view.push_input(drag,true)
			last = point
		var release := InputEventScreenTouch.new()
		release.index = 0
		release.position = last
		release.pressed = false
		view.push_input(release,true)
		check(board.attempt.tracks == expected.tracks,"Native screen touch/drag commits exact authored track")


func _review_campaign() -> void:
	for number in [2,7,24,27]:
		_open(Attempt.open("",number))
		await _shot("campaign-c%02d-opening"%number)
		if number == 27:
			_touch_actions(Fixtures.audit("convoy",number).routes)
			await _shot("campaign-c27-full")
			board.trial()
			board.advance_trial(30)
			await _shot("campaign-c27-receipt")
	for sample in Fixtures.audit("convoy",3).counterexamples:
		_open(Attempt.open("",3))
		_actions(sample.routes)
		board.trial()
		board.advance_trial(30)
		check(board.phase=="failure","C03 "+sample.id+" reaches diagnosis")
		await _shot("campaign-c03-"+sample.result.code)
	for sample in Fixtures.audit("convoy",7).counterexamples:
		if sample.id=="same-target-collision":
			_open(Attempt.open("",7))
			_actions(sample.routes)
			board.trial()
			board.advance_trial(30)
			check(board.phase == "failure" and board.fail_fx.ids == ["a", "c"] and board.visible_boats().size() == 3 and board.diagnosis_marks() == [[3, 2]], "C07 marks the collision between cars one and three while car two stays on the board")
			await _shot("campaign-c07-open-approach")
	var reference: Dictionary = Fixtures.normalize(JSON.parse_string(FileAccess.get_file_as_string("res://tests/fixtures/legacy/convoy-replay-cases.json"))).enclosed
	_open(Attempt.open_fixture(reference.level))
	_actions(reference.case.routes)
	board.trial()
	board.advance_trial(30)
	check(board.phase == "failure" and board.fail_fx.ids == ["a", "b"] and board.visible_boats().size() == 3 and board.diagnosis_marks() == [[2, 2]], "Enclosed approaches keep all three cars and mark the collision between cars one and two")
	await _shot("legacy-c07-enclosed-approach")
	await _save_failure("campaign-c01-save-failed")


func _art_level(level: Dictionary) -> void:
	level.rulesVersion = "isolated-art-comparison"
	level.ceremony_tier = "grand" if level.id == 24 else "standard"
	level.revision = 1
	level.hintTracks = {}
	var probe = Attempt.open_fixture(level)
	for route in level.solution:
		check(probe.apply_stroke(route).ok, "Accepted art witness")
	level.hintTracks = probe.tracks.duplicate()
	_open(Attempt.open_fixture(level))


func _art_comparison(source: String) -> void:
	# Explicit test input. These two approved UI fixtures never enter the playable catalog.
	var data: Variant = Fixtures.normalize(JSON.parse_string(FileAccess.get_file_as_string(source)))
	if not data is Dictionary or not data.has("24") or not data.has("2"):
		check(false,"Capture needs both signed comparison fixtures")
		return
	cohort = "隔离美术对照"
	var grand: Dictionary = data["24"]
	_art_level(grand)
	await _shot("art-c24-opening")
	var route: Array = grand.solution[0]
	board._start_stroke(-1,board.cell_center(board.cell_of(route[0])))
	board._trace_to(board.cell_center(board.cell_of(route[1])))
	await _shot("art-c24-preview")
	board.cancel_gesture()
	for i in 3:
		board._open_hint()
	await _shot("art-c24-hint")
	_art_level(grand)
	for line in grand.solution:
		check(board.attempt.apply_stroke(line).ok,"C24 comparison witness")
	await _shot("art-c24-connected")
	board.trial()
	board.advance_trial(30)
	check(board.phase=="result" and board.motion.return_enabled,"C24 comparison receipt ready")
	await _shot("art-c24-three-arrivals")
	for example in grand.counterexamples:
		if example.expect == "order":
			_art_level(grand)
			for line in example.paths:
				check(board.attempt.apply_stroke(line).ok,"C24 east entrance counterexample")
			board.trial()
			board.advance_trial(30)
			check(board.phase=="failure" and board.trial_tick==example.tick-1,"C24 east entrance last committed beat")
			await _shot("art-c24-east-order")
	var short_level: Dictionary = data["2"]
	for sample in short_level.counterexamples:
		_art_level(short_level)
		for line in sample.paths:
			check(board.attempt.apply_stroke(line).ok,"C02 comparison counterexample")
		board.trial()
		board.advance_trial(board.BEAT*2)
		if sample.expect == "collision":
			await _shot("art-c02-playing")
		board._review_action(2)
		if sample.expect == "collision":
			await _shot("art-c02-paused")
		board._review_action(2)
		board.advance_trial(30)
		check(board.phase=="failure" and board.trial_tick==sample.tick-1,"Art failure on last legal beat")
		await _shot("art-c02-"+sample.expect)
		if sample.expect == "collision":
			var start: Vector2 = board.cell_center(Vector2i(5,0))
			board._start_stroke(0,start)
			board._release_stroke(start)
			board._start_stroke(0,start)
			board._trace_to(board.cell_center(Vector2i(5,1)))
			board._trace_to(board.cell_center(Vector2i(4,1)))
			check(board.erase_preview().size() >= 3 and board.phase=="failure","Live cut preview preserves collision")
			await _shot("art-c02-cut-preview")
			board._release_stroke(board.cell_center(Vector2i(4,1)))
			check(board.phase=="edit","Valid cut goes straight to editing")
			_art_level(short_level)
			for original in sample.paths:
				var mirrored: Array = original.duplicate(true)
				if mirrored[0] == [4,0]:
					for cell in mirrored:
						if cell[1] < 2:
							cell[0] = 8-cell[0]
				check(board.attempt.apply_stroke(mirrored).ok,"C02 left approach")
			board.trial()
			board.advance_trial(30)
			check(board.phase=="failure" and board.trial_tick==sample.tick-1,"C02 left approach collision")
			await _shot("art-c02-left-collision")
	_art_level(short_level)
	for line in short_level.solution:
		check(board.attempt.apply_stroke(line).ok,"C02 comparison witness")
	board.set_reduced_motion(false)
	board.trial()
	board.advance_trial(30)
	board.motion.set_process(false)
	board.motion.sample(board.motion.receipt_settled_at())
	check(board.motion.result_visible and not board.motion.seal_visible(),"Card settles before seal")
	await _shot("art-c02-card-before-seal")
	board.motion.sample(board.motion.seal_contact_at())
	check(board.motion.seal_visible() and not board.motion.return_enabled,"Stamp lands before return")
	await _shot("art-c02-seal-contact")
	board.motion.sample(30)
	check(board.motion.return_enabled and board.target("Return").visible,"Natural completion unlocks return")
	await _shot("art-c02-receipt")
	cohort = "正式关卡"


func _guide_pages() -> void:
	_open(Attempt.open("",1))
	var guide = preload("res://scenes/guides/station_guide.tscn").instantiate()
	view.add_child(guide)
	guide.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	check(guide.open_guide(&"convoy"),"Open native convoy guide")
	guide.fit(Rect2(0,0,logical.x,logical.y-safe_bottom),1.0,210)
	for page in guide.page_count():
		guide.current_page = page
		guide.get_node("Card").queue_redraw()
		await process_frame
		RenderingServer.force_draw(false)
		RenderingServer.force_sync()
		var picture := view.get_texture().get_image()
		check(picture.get_size()==logical*2 and picture.save_png(output.path_join("guide-%d.png"%(page+1)))==OK,"Save guide page")
	guide.queue_free()
	await process_frame


## Real native Trial/return button events, followed by deterministic production
## _process deltas. Awaiting the render loop never advances the sampled clock.
## All attempts use an empty save path; no player progress is read or written.
func _failure_motion() -> void:
	for spec in [[27, "c27-trial-2"], [7, "same-target-collision"]]:
		var sample: Dictionary = {}
		for candidate in Fixtures.audit("convoy", int(spec[0])).counterexamples:
			if candidate.id == spec[1]:
				sample = candidate
		check(not sample.is_empty(), "Production failure witness exists: " + str(spec[1]))
		if sample.is_empty():
			continue
		for low_motion in [false, true]:
			_open(Attempt.open("", int(spec[0])))
			board.set_reduced_motion(low_motion)
			board.motion.set_process(false)
			_actions(sample.routes)
			var prefix := "c%02d-%s" % [spec[0], "reduced" if low_motion else "motion"]
			var original_tracks: Dictionary = board.attempt.tracks.duplicate(true)
			var original_history: Array = board.attempt.history.duplicate(true)
			var original_layout: Dictionary = board.layout.duplicate(true)
			await _failure_shot(prefix + "-before", "before", 0.0)
			_native_button("Trial")
			check(board.phase == "run", prefix + " real Trial button starts run")
			# One complete beat at a time stops exactly at the failed transition.
			for _beat in 128:
				if board.phase != "run":
					break
				board._process(board.BEAT)
			check(board.phase == "failure" and board.trial_tick == int(sample.result.tick) - 1,
				prefix + " stops at the final committed frame")
			check(board.replay_data.code == sample.result.code, prefix + " expected diagnosis")
			var times := [0.0, .08, .1, .12, .16, .2, .3, .34, .4, .45, .5, .56, .6, .7, .74, .8, .9, 1.0]
			var elapsed := 0.0
			for at: float in times:
				if at > elapsed:
					board._process(at - elapsed)
				elapsed = at
				check(board.attempt.tracks == original_tracks and board.attempt.history == original_history,
					prefix + " failure motion preserves tracks and undo history")
				check(board.layout == original_layout, prefix + " failure motion preserves layout")
				if int(spec[0]) == 27 and is_equal_approx(at, .45):
					check(board.fail_fx.order_mark_alpha() == 1 and is_zero_approx(board.fail_fx.expected_hop()), prefix + " the required cart has landed and the order marks remain at 450 ms")
				await _failure_shot(prefix + "-failure-%04dms" % roundi(at * 1000), "failure", at)
			_native_button("Trial")
			check(board.phase == "edit", prefix + " real right button returns to editing")
			elapsed = 0.0
			for at: float in [0.0, .1, .125, .2, .25, .3]:
				if at > elapsed:
					board._process(at - elapsed)
				elapsed = at
				check(board.attempt.tracks == original_tracks and board.attempt.history == original_history,
					prefix + " return preserves tracks and undo history")
				check(board.layout == original_layout, prefix + " return preserves layout")
				await _failure_shot(prefix + "-return-%04dms" % roundi(at * 1000), "return", at)
			check(board.replay_data.is_empty() and board.trial_tick == 0, prefix + " editing clears diagnosis and tick")


func _native_button(key: String) -> void:
	var button: Button = board.target(key)
	check(button.visible and not button.disabled, "Native button available: " + key)
	var at := button.get_global_rect().get_center()
	var move := InputEventMouseMotion.new()
	move.position = at
	view.push_input(move, true)
	for down in [true, false]:
		var click := InputEventMouseButton.new()
		click.button_index = MOUSE_BUTTON_LEFT
		click.position = at
		click.pressed = down
		view.push_input(click, true)


func _failure_shot(label: String, stage: String, at: float) -> void:
	await _shot(label)
	var controls := {}
	for key in ["Undo", "Hint", "HintClose", "Trial", "Review0", "Review1", "Review2"]:
		var button: Button = board.target(key)
		controls[key] = {"visible": button.visible, "disabled": button.disabled,
			"label": button.accessibility_name, "rect": str(button.get_global_rect())}
	var fx = board.get("fail_fx")
	var effect := {}
	if fx != null:
		for key in ["code", "kind", "elapsed", "reduced", "active", "returning", "ids", "expected", "directions", "cycle_paths", "contacts"]:
			effect[key] = fx.get(key)
		for key in ["evidence_alpha", "button_alpha", "effect_alpha", "is_animating", "order_mark_alpha", "expected_hop", "dizzy_alpha"]:
			if fx.has_method(key):
				effect[key] = fx.call(key)
	measurements[label].merge({"stage": stage, "sampleSeconds": at, "reduced": board.reduced,
		"art": board.art.measurements().duplicate(true),
		"boats": board.visible_boats(), "committedBoats": board._frame_boats(), "controls": controls,
		"tracks": board.attempt.tracks.duplicate(), "historyDepth": board.attempt.history.size(),
		"arrivals": board.arrivals().duplicate(), "trialClock": board.get("_clock"),
		"effect": effect, "replayCode": board.replay_data.get("code", ""),
		"conflictCells": board.replay_data.get("cells", []).duplicate(true)})
