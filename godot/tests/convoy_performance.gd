extends SceneTree
## Real GL, in-memory attempts. Run --capture-dir separately from timings.
const Scene := preload("res://scenes/starport-convoy/convoy_board.tscn")
const Attempt := preload("res://scenes/starport-convoy/convoy_attempt.gd")
const Boot := preload("res://app/boot.tscn")
const AudioSupport := preload("res://tests/audio_test_support.gd")
const Fixtures := preload("res://tests/ch1_fixtures.gd")


class ProbePaint extends "res://scenes/starport-convoy/convoy_paint.gd":
	# Count submitted geometry, not GL calls. Retained commands still render
	# when a CanvasItem skips _draw, so reset only on the next repaint.
	var geometry := {}
	var reference_rivets := false
	var reference_nails := false
	var nail_count := 0

	func _draw_discs(c: CanvasItem, centers: PackedVector2Array, radius: float, ink: Color) -> void:
		if not reference_nails or radius != 0.55:
			super._draw_discs(c, centers, radius, ink)
			return
		nail_count += centers.size()
		for dot in centers:
			c.draw_circle(dot, 0.55, ink, true, -1, true)

	func _rivets(c: CanvasItem, at: Vector2, radius: float, alpha := 1.0) -> void:
		if not reference_rivets:
			super._rivets(c, at, radius, alpha)
			return
		c.draw_circle(at + Vector2(0, .6), radius + .55, _tone(Color("#634321"), alpha), true, -1, true)
		c.draw_circle(at, radius, _tone(Color("#b48144"), alpha), true, -1, true)
		c.draw_circle(at - Vector2(.6, .6), radius * .51, _tone(Color("#e5bf79"), alpha), true, -1, true)

	func board_dynamic(c: CanvasItem, b: Control) -> void:
		geometry = {"dashSegments": 0, "portDiscs": 0, "sleeperSegments": 0,
			"railSegments": 0, "multilineSubmissions": 0}
		super.board_dynamic(c, b)

	func _flush_ghost_batch(c: CanvasItem) -> void:
		geometry.dashSegments += _ghost_batch_segments.size() / 2
		geometry.portDiscs += _ghost_batch_ports.size()
		geometry.multilineSubmissions += int(not _ghost_batch_segments.is_empty())
		super._flush_ghost_batch(c)

	func _flush_solid_batch(c: CanvasItem) -> void:
		for segments in [_solid_wood_edge, _solid_wood, _solid_highlight, _solid_dark, _solid_flank, _solid_metal]:
			geometry.multilineSubmissions += int(not segments.is_empty())
		geometry.sleeperSegments += (_solid_wood_edge.size() + _solid_wood.size() + _solid_highlight.size()) / 2
		geometry.railSegments += (_solid_dark.size() + _solid_flank.size() + _solid_metal.size()) / 2
		super._flush_solid_batch(c)

var output := "/tmp/convoy-review-fixes/performance.json"
var capture_dir := ""
var logical := Vector2i(390, 844)
var rows: Array = []
var summary: Dictionary = {}
var previous := 0
var bakes := {}
var watching_bakes := false
var capture_failed := false
var turns := false


func _initialize() -> void:
	_run.call_deferred()


func _args() -> Dictionary:
	var result := {"mode": "micro"}
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--output="):
			output = arg.trim_prefix("--output=")
		elif arg.begins_with("--mode="):
			result.mode = arg.trim_prefix("--mode=")
		elif arg.begins_with("--capture-dir="):
			capture_dir = arg.trim_prefix("--capture-dir=")
		elif arg == "--turns":
			turns = true
		elif arg == "--width=320":
			logical = Vector2i(320, 568)
	return result


func _run() -> void:
	if DisplayServer.get_name() == "headless":
		printerr("convoy_performance.gd requires real GL")
		quit(1)
		return
	var args := _args()
	if args.mode == "hot":
		await _hot_entry()
	else:
		await _micro()
	if capture_failed:
		summary.ok = false
	_write()
	quit(0 if summary.get("ok", false) else 1)


func _view() -> SubViewport:
	var view := SubViewport.new()
	view.size = logical
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(view)
	return view


func _watch_bakes(board: Control) -> void:
	watching_bakes = true
	for region in ["board_static", "dynamic_atlas_layer", "goal_layer", "footer_layer", "nav_layer"]:
		var layer: Control = board.get("_" + region)
		layer.draw.connect(func(): bakes[region] = bakes.get(region, 0) + 1)


func _canvas_counts(view: Viewport) -> Dictionary:
	return {"drawCalls": view.get_render_info(Viewport.RENDER_INFO_TYPE_CANVAS, Viewport.RENDER_INFO_DRAW_CALLS_IN_FRAME),
		"primitives": view.get_render_info(Viewport.RENDER_INFO_TYPE_CANVAS, Viewport.RENDER_INFO_PRIMITIVES_IN_FRAME)}


func _row(label: String, index: int, board: Control, interval_ms: float, extra: Dictionary = {}) -> void:
	var row := {"label": label, "index": index, "frameIntervalMs": interval_ms,
		"drawCalls": int(Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME)),
		"primitives": int(Performance.get_monitor(Performance.RENDER_TOTAL_PRIMITIVES_IN_FRAME)),
		"textureBytes": int(Performance.get_monitor(Performance.RENDER_TEXTURE_MEM_USED)),
		"videoBytes": int(Performance.get_monitor(Performance.RENDER_VIDEO_MEM_USED)),
		"staticSerial": board._board_static_bake_serial,
		"goalSerial": board._local_cache_serials.goal,
		"footerSerial": board._local_cache_serials.footer}
	# Conservative index references for point/line/triangle primitives only.
	# Neither unique vertex count nor a hardware vertex counter.
	row.vertexReferencesUpperEstimate = 3 * row.primitives
	row.canvas = _canvas_counts(board.get_viewport())
	if board.art is ProbePaint:
		row.dynamicRails = board.art.geometry.duplicate()
		if label in ["long_preview", "track_feedback"]:
			# Both fixtures have six connections with two seam strokes each.
			# GL isolation: 18 triangles per AA segment and 192 per port.
			var rails: Dictionary = row.dynamicRails
			rails.expectedJoinSegments = 12 if label == "track_feedback" and index < 6 else 0
			var lines: int = rails.dashSegments + rails.sleeperSegments + rails.railSegments + rails.expectedJoinSegments
			rails.vertexReferencesEstimate = 3 * (18 * lines + 192 * rails.portDiscs)
	if watching_bakes:
		row.bakes = bakes.duplicate()
		row.bakeCanvas = {}
		for region: String in bakes:
			row.bakeCanvas[region] = _canvas_counts(board.get("_" + region.trim_suffix("_layer") + "_vp"))
		bakes.clear()
	row.merge(extra)
	rows.append(row)
	print("CONVOY_PERF_FRAME ", JSON.stringify(row))


func _capture(label: String, index: int, view: SubViewport) -> void:
	if capture_dir.is_empty():
		return
	var wanted := (label == "cold_entry" and index == 39) or label in ["long_preview", "track_feedback", "c01_replace"]
	if not wanted:
		return
	DirAccess.make_dir_recursive_absolute(capture_dir)
	var image := view.get_texture().get_image()
	var path := capture_dir.path_join("%d-%s-%02d.png" % [logical.x, label, index])
	if image == null or image.save_png(path) != OK:
		printerr("Cannot capture ", path)
		capture_failed = true


func _micro() -> void:
	var view := _view()
	previous = Time.get_ticks_usec()
	var board = Scene.instantiate() as Control
	board.art = ProbePaint.new()
	view.add_child(board)
	_watch_bakes(board)
	board.set_sound_enabled(false)
	board.begin(Attempt.open("", 15))
	board.fit(Rect2(0, 0, logical.x, logical.y - 34))
	for index in 40:
		await RenderingServer.frame_post_draw
		var now := Time.get_ticks_usec()
		_row("cold_entry", index, board, (now - previous) / 1000.0)
		_capture("cold_entry", index, view)
		previous = now
	board.set_process(false)
	var cold_atlas := {"size": str(board._dynamic_atlas_vp.size), "tiles": board.art._dynamic_atlas_tiles.size()}
	var level: Dictionary = Attempt.levels()[14].duplicate(true)
	level.id = 99
	level.w = 7
	level.h = 7
	level.blocks = []
	level.fixed = {}
	level.stops = {}
	level.junctions = {}
	level.initial = {}
	level.ships = [{"id": "a", "x": 0, "y": 0}]
	level.exit = {"x": 6, "y": 6}
	level.order = ["a"]
	level.budget = null
	level.hintTracks = {}
	board.begin(Attempt.open_fixture(level), false)
	board.set_reduced_motion(false)
	board.fit(Rect2(0, 0, logical.x, logical.y - 34))
	board.set_process(false)
	for index in 4:
		await RenderingServer.frame_post_draw
		previous = Time.get_ticks_usec()
	bakes.clear()
	var cells: Array = []
	if turns:
		cells = [Vector2i(0, 3), Vector2i(1, 3), Vector2i(2, 3), Vector2i(2, 2),
			Vector2i(3, 2), Vector2i(3, 3), Vector2i(4, 3)]
	else:
		for x in 7:
			cells.append(Vector2i(x, 3))
	board._start_stroke(100, board.cell_center(cells[0]))
	for cell in cells.slice(1):
		board._trace_to(board.cell_center(cell))
	board.set_process(false)
	var preview_count: int = board.preview.size()
	if board.preview.size() < 6:
		summary = {"ok": false, "error": "long preview contains fewer than six cells", "preview": board.preview.size()}
		return
	for index in 24:
		board._process(1.0 / 60.0)
		board.set_process(false)
		await RenderingServer.frame_post_draw
		var now := Time.get_ticks_usec()
		_row("long_preview", index, board, (now - previous) / 1000.0, {"previewCells": board.preview.size()})
		_capture("long_preview", index, view)
		previous = now
	board._release_stroke(board.cell_center(cells.back()))
	board.set_process(false)
	for index in 8:
		board._process(.03)
		board.set_process(false)
		await RenderingServer.frame_post_draw
		var now := Time.get_ticks_usec()
		_row("track_feedback", index, board, (now - previous) / 1000.0, {"feedback": board.track_feedback})
		_capture("track_feedback", index, view)
		previous = now
	summary = {"ok": preview_count == 7 and board.attempt.tracks.size() == 7 and board.track_feedback == 0.0,
		"mode": "micro", "turns": turns, "previewCells": preview_count,
		"coldFirstFrameMs": rows[0].frameIntervalMs,
		"coldEntryAtlas": cold_atlas}
	for label in ["cold_entry", "long_preview", "track_feedback"]:
		summary[label] = _stats(label)
	for row in rows:
		if row.label == "cold_entry":
			continue
		var rails: Dictionary = row.dynamicRails
		var preview: bool = row.label == "long_preview"
		var ghost: bool = preview or row.index < 4
		var solid: bool = not preview and row.index < 6
		if (preview and row.previewCells != 7) or (ghost and (rails.portDiscs != 12 or rails.dashSegments <= 0)) \
				or (solid and (rails.railSegments <= 0 or rails.sleeperSegments <= 0)):
			printerr("Incomplete geometry ", row)
			summary.ok = false
	for label in ["long_preview", "track_feedback"]:
		if summary[label].avgDrawCalls > 14 or summary[label].avgDrawCalls <= 0:
			printerr("Unexpected GL draw count ", label, " ", summary[label].avgDrawCalls)
			summary.ok = false
	# Readbacks and forced full repaints must never enter the timing sample.
	await _verify_static(board, "settled")
	var footer_serial: int = board._local_cache_serials.footer
	var enabled_footer := _footer_pixels(board)
	if board.target("Undo").disabled or summary.track_feedback.bakes.get("footer_layer", 0) != 1:
		printerr("First commit must enable Undo and refresh the footer once")
		summary.ok = false
	bakes.clear()
	board.set_reduced_motion(true)
	_stroke(board, [Vector2i(1, 4), Vector2i(2, 4), Vector2i(2, 5)])
	await RenderingServer.frame_post_draw
	await _verify_static(board, "corner")
	_stroke(board, [Vector2i(2, 5), Vector2i(3, 5)])
	await RenderingServer.frame_post_draw
	await _verify_static(board, "replaced endpoint")
	board._undo()
	board._undo()
	if board.attempt.tracks.size() != 7 or board.attempt.history.size() != 1:
		printerr("Two undos did not restore the measured track")
		summary.ok = false
	await RenderingServer.frame_post_draw
	await _verify_static(board, "two undos before draw")
	# Replace an endpoint again while its previous connection is fading.
	board.set_reduced_motion(false)
	_stroke(board, [Vector2i(0, 1), Vector2i(1, 1)])
	board._process(.25)
	board.set_process(false)
	await RenderingServer.frame_post_draw
	for x in [1, 2]:
		_stroke(board, [Vector2i(x, 1), Vector2i(x + 1, 1)])
		board._process(.03)
		board.set_process(false)
		await RenderingServer.frame_post_draw
	await _verify_static(board, "overlapping endpoint edits")
	if board._local_cache_serials.footer != footer_serial or bakes.has("footer_layer") or board.target("Undo").disabled:
		printerr("Continuing the track or undoing with history left rebaked the footer")
		summary.ok = false
	# A clean repaint must reproduce the retained texture, including hint text.
	board._footer_key.clear()
	board._redraw()
	await RenderingServer.frame_post_draw
	if enabled_footer != _footer_pixels(board):
		printerr("Retained footer differs from a clean repaint")
		summary.ok = false
	board.set_reduced_motion(true)
	bakes.clear()
	for index in board.attempt.history.size():
		board._undo()
	await RenderingServer.frame_post_draw
	if not board.attempt.history.is_empty() or not board.target("Undo").disabled \
			or bakes.get("footer_layer", 0) != 1 or enabled_footer == _footer_pixels(board):
		printerr("Last undo must restore the disabled button on screen")
		summary.ok = false
	# Both legacy hint states show the same two buttons, but the label changes.
	board._hint_retry_layer = 1
	board._refresh()
	await RenderingServer.frame_post_draw
	var retry_footer := _footer_pixels(board)
	var retry_buttons: Array = board._button_states()
	board._hint_retry_layer = 0
	board.hint_layer = 1
	board._refresh()
	await RenderingServer.frame_post_draw
	if retry_buttons != board._button_states() or retry_footer == _footer_pixels(board):
		printerr("Hint text must update even when button states are unchanged")
		summary.ok = false
	await _verify_replacements(board, view)
	await _verify_fixed_nails(board)
	board.queue_free()
	view.queue_free()


func _expect_static_pass(board: Control, state: String, append: bool) -> void:
	var mode := SubViewport.CLEAR_MODE_NEVER if append else SubViewport.CLEAR_MODE_ALWAYS
	if not board._local_cache_pending.has("board_static") or board._board_static_vp.render_target_clear_mode != mode \
			or board._static_additions.is_empty() == append:
		printerr("Unexpected static pass for ", state, ", expected append=", append)
		summary.ok = false


func _draw_feedback_base(board: Control, state: String) -> void:
	# Edits wake processing. Keep the fade alive across even a slow readback.
	board._process(.03)
	board.set_process(false)
	_expect_static_pass(board, state, false)
	await RenderingServer.frame_post_draw
	if board.track_feedback <= 0.0:
		printerr("Feedback ended before interruption: ", state)
		summary.ok = false


func _verify_replacements(board: Control, view: SubViewport) -> void:
	board.begin(Attempt.open("", 1), false)
	board.set_reduced_motion(false)
	board.fit(Rect2(0, 0, logical.x, logical.y - 34))
	board.set_process(false)
	for i in 4:
		await RenderingServer.frame_post_draw
	var first := [Vector2i(4, 1), Vector2i(3, 1)]
	var second := [Vector2i(3, 1), Vector2i(2, 1)]
	board._start_stroke(100, board.cell_center(first.front()))
	board._trace_to(board.cell_center(first.back()))
	board._process(1.0 / 60.0)
	board.set_process(false)
	await RenderingServer.frame_post_draw
	bakes.clear()
	previous = Time.get_ticks_usec()
	board._release_stroke(board.cell_center(first.back()))
	for i in 8:
		board._process(.03)
		board.set_process(false)
		if i == 0 or i == 6:
			_expect_static_pass(board, "C01 frame %d" % i, i == 6)
		await RenderingServer.frame_post_draw
		var now := Time.get_ticks_usec()
		_row("c01_replace", i, board, (now - previous) / 1000.0, {"feedback": board.track_feedback})
		_capture("c01_replace", i, view)
		previous = now
	summary.c01_replace = _stats("c01_replace")
	var start: int = rows[-8].bakeCanvas.get("board_static", {}).get("drawCalls", 0)
	if start <= 0 or start > 8:
		printerr("C01 static well and rails should batch within eight calls, got ", start)
		summary.ok = false
	if summary.c01_replace.bakes.get("board_static", 0) != 2 \
			or rows[-2].bakeCanvas.get("board_static", {}).get("drawCalls", 0) != 1:
		printerr("C01 must repaint once and settle with one draw")
		summary.ok = false
	# Keep the actual incremental result for the next replacement.
	var first_bake: Image = board._board_static_vp.get_texture().get_image()
	_stroke(board, second)
	await _draw_feedback_base(board, "next endpoint")
	board._process(.25)
	board.set_process(false)
	_expect_static_pass(board, "second settle", true)
	await RenderingServer.frame_post_draw
	await _verify_static(board, "consecutive replacements")
	board._undo()
	await _draw_feedback_base(board, "undo replacement")
	board._process(.25)
	board.set_process(false)
	_expect_static_pass(board, "undo settle", false)
	await RenderingServer.frame_post_draw
	await _verify_static(board, "undo replacement")
	var restored: Image = board._board_static_vp.get_texture().get_image()
	if first_bake == null or restored == null or first_bake.get_data() != restored.get_data():
		printerr("First C01 append differs from the restored full repaint")
		summary.ok = false
	_stroke(board, second)
	board._process(.25) # No frame_post_draw for the cleared board yet.
	board.set_process(false)
	_expect_static_pass(board, "pending base", false)
	await RenderingServer.frame_post_draw
	await _verify_static(board, "pending base")
	board._undo()
	await _draw_feedback_base(board, "undo before interruption")
	_stroke(board, second)
	await _draw_feedback_base(board, "interrupted undo")
	board._process(.25)
	board.set_process(false)
	_expect_static_pass(board, "overlapping settle", false)
	await RenderingServer.frame_post_draw
	await _verify_static(board, "overlapping settle")
	board._undo()
	board._process(.25)
	board.set_process(false)
	await RenderingServer.frame_post_draw
	_stroke(board, second)
	await _draw_feedback_base(board, "before reduced motion")
	board.set_reduced_motion(true)
	_expect_static_pass(board, "forced settle", false)
	await RenderingServer.frame_post_draw
	await _verify_static(board, "forced settle")
	board.art.reference_rivets = true
	await _verify_static(board, "batched rivets vs native circles")
	board.art.reference_rivets = false
	# C35 draws the changed endpoint before its neighbour in a clean bake.
	var routes: Array = Fixtures.data("convoy").levels[34].routes
	var attempt = Attempt.open("", 35)
	attempt.apply_stroke(routes[0].cells, true)
	board.begin(attempt, false)
	board.set_reduced_motion(false)
	board.set_process(false)
	await RenderingServer.frame_post_draw
	board.track_before = attempt.tracks.duplicate()
	attempt.apply_stroke(routes[1].cells)
	board._on_edit(true)
	await _draw_feedback_base(board, "C35 replacement")
	board._process(.25)
	board.set_process(false)
	_expect_static_pass(board, "C35 reversed joint", false)
	await RenderingServer.frame_post_draw
	await _verify_static(board, "C35 reversed joint")


func _verify_fixed_nails(board: Control) -> void:
	# Outside timed samples, freeze C43's first feedback frame for both bakes.
	board.begin(Attempt.open("", 43), false)
	board.set_process(false)
	await RenderingServer.frame_post_draw
	var cells: Array = []
	for pair in Fixtures.data("convoy").levels[42].routes[0].cells:
		cells.append(board.cell_of(pair))
	_stroke(board, cells)
	await _draw_feedback_base(board, "C43 fixed and stop rails")
	var batched := _canvas_counts(board._board_static_vp)
	board.art.reference_nails = true
	await _verify_static(board, "C43 batched nails vs native circles")
	board.art.reference_nails = false
	var reference := _canvas_counts(board._board_static_vp)
	summary.c43_fixed_nails = {"batched": batched, "native": reference, "nails": board.art.nail_count}
	if board.art.nail_count != 16 or batched.drawCalls <= 0 or batched.drawCalls > 45 \
			or reference.drawCalls - batched.drawCalls < 32 or batched.primitives != reference.primitives:
		printerr("Unexpected C43 nail batch: ", summary.c43_fixed_nails)
		summary.ok = false


func _footer_pixels(board: Control) -> PackedByteArray:
	var image: Image = board._footer_vp.get_texture().get_image()
	if image == null or image.is_empty():
		printerr("Footer readback failed")
		summary.ok = false
		return PackedByteArray()
	return image.get_data()


func _stroke(board: Control, cells: Array) -> void:
	var count: int = board.attempt.history.size()
	board._start_stroke(100, board.cell_center(cells.front()))
	for cell in cells.slice(1):
		board._trace_to(board.cell_center(cell))
	board._release_stroke(board.cell_center(cells.back()))
	if board.attempt.history.size() != count + 1:
		printerr("No commit for ", cells)
		summary.ok = false


func _verify_static(board: Control, state: String) -> void:
	var vp: SubViewport = board._board_static_vp
	var actual := vp.get_texture().get_image()
	board._board_static_key.clear()
	board._redraw()
	await RenderingServer.frame_post_draw
	var clean := vp.get_texture().get_image()
	if actual == null or clean == null or actual.get_data() != clean.get_data():
		printerr("Static cache differs from full repaint: ", state)
		summary.ok = false


func _until(condition: Callable, label: String) -> bool:
	var deadline := Time.get_ticks_msec() + 15000
	while not condition.call():
		if Time.get_ticks_msec() >= deadline:
			printerr("TIMEOUT ", label)
			return false
		await process_frame
	return true


func _home_ready(boot: Control) -> bool:
	return boot.phase_name() == "home" and not boot._wechat_is_travelling() and not boot._wechat_motion_loading and is_instance_valid(boot._home.motion)


func _route_ready(boot: Control) -> bool:
	return is_instance_valid(boot._station_route) and boot._station_route.visible \
		and boot._route_transition == null and not boot._wechat_is_travelling()


func _hot_entry() -> void:
	root.content_scale_mode = Window.CONTENT_SCALE_MODE_DISABLED
	root.size = logical
	var boot := Boot.instantiate() as Control
	for key in ["preferences_path", "journey_save_path", "packing_save_path", "signal_save_path", "chart_save_dir", "bridge_save_path", "convoy_save_path"]:
		boot.set(key, "")
	boot.reduced_motion = false
	root.add_child(boot)
	current_scene = boot
	if not await _until(func(): return _home_ready(boot), "home"):
		summary = {"ok": false, "error": "home timeout"}
		return
	boot._open_station(&"convoy")
	if not await _until(func(): return _route_ready(boot), "route"):
		summary = {"ok": false, "error": "route timeout"}
		return
	# Boot revalidates progress on entry. Prepare real clears before starting
	# the clock instead of changing only the map's display state.
	for entry in Fixtures.data("convoy").levels:
		if entry.id >= 15:
			continue
		var attempt: Attempt = boot._open_convoy_attempt(entry.id)
		for op in entry.routes:
			attempt.apply_stroke(op.cells, op.get("erase", false))
		attempt.trial()
		if not attempt.finish_trial() or not attempt.consume_receipt(attempt.completion_id):
			summary = {"ok": false, "error": "fixture clear failed", "id": entry.id}
			boot.queue_free()
			return
	boot._sync_convoy_route()
	for index in 4:
		await RenderingServer.frame_post_draw
	var started := Time.get_ticks_usec()
	previous = started
	boot._show_station_level(15)
	if is_instance_valid(boot._convoy_board):
		_watch_bakes(boot._convoy_board)
	var first_board_ms := -1.0
	var first_board_interval := -1.0
	var cover_clear_ms := -1.0
	var active_max := 0.0
	var stable := 0
	for index in 600:
		await RenderingServer.frame_post_draw
		var now := Time.get_ticks_usec()
		var interval := (now - previous) / 1000.0
		previous = now
		var board := boot._convoy_board as Control
		var visible := is_instance_valid(board) and board.visible
		var covered: bool = boot._wechat_is_travelling()
		if visible:
			var first_visible := first_board_ms < 0.0
			if first_visible:
				first_board_ms = (now - started) / 1000.0
				first_board_interval = interval
			if not covered:
				if cover_clear_ms < 0.0:
					cover_clear_ms = (now - started) / 1000.0
				if not first_visible and board.wechat_has_motion():
					active_max = maxf(active_max, interval)
			_row("hot_c15_entry", index, board, interval, {"covered": covered, "active": board.wechat_has_motion()})
		var travel_done := not covered and boot._route_transition == null
		stable = stable + 1 if visible and not covered and travel_done and not board.wechat_has_motion() else 0
		if stable >= 5:
			break
	var board := boot._convoy_board as Control
	summary = {"ok": is_instance_valid(board) and board.visible and int(board.attempt.level.id) == 15,
		"mode": "hot", "level": 15, "hotEnterMs": first_board_ms,
		"firstBoardFrameMs": first_board_interval, "coverClearMs": cover_clear_ms,
		"postCoverActiveMaxFrameMs": active_max, "allFrames": _stats("hot_c15_entry")}
	if not await AudioSupport.free_and_wait(boot):
		printerr("Music mixer did not release the hot-entry scene")
		summary.ok = false


func _stats(label: String) -> Dictionary:
	var selected := rows.filter(func(row): return row.label == label)
	if selected.is_empty():
		return {}
	var result := {"frames": selected.size(), "maxFrameMs": 0.0, "avgDrawCalls": 0.0,
		"firstFrameMs": selected.front().frameIntervalMs, "lastFrameMs": selected.back().frameIntervalMs,
		"avgPrimitives": 0.0, "maxPrimitives": 0, "maxDrawCalls": 0, "textureBytes": 0, "videoBytes": 0}
	if selected.front().has("bakes"):
		result.bakes = {}
	for row in selected:
		for region in row.get("bakes", {}):
			result.bakes[region] = result.bakes.get(region, 0) + row.bakes[region]
		result.maxPrimitives = maxi(result.maxPrimitives, row.primitives)
		result.maxFrameMs = maxf(result.maxFrameMs, row.frameIntervalMs)
		result.avgDrawCalls += row.drawCalls
		result.avgPrimitives += row.primitives
		result.maxDrawCalls = maxi(result.maxDrawCalls, row.drawCalls)
		result.textureBytes = maxi(result.textureBytes, row.textureBytes)
		result.videoBytes = maxi(result.videoBytes, row.videoBytes)
	result.avgDrawCalls /= selected.size()
	result.avgPrimitives /= selected.size()
	result.avgVertexReferencesUpperEstimate = 3 * result.avgPrimitives
	return result


func _write() -> void:
	if output.is_absolute_path():
		DirAccess.make_dir_recursive_absolute(output.get_base_dir())
	var file := FileAccess.open(output, FileAccess.WRITE)
	if file == null:
		printerr("Cannot write ", output)
		summary.ok = false
		return
	file.store_string(JSON.stringify({"host": "Godot 4.7.2 / Compatibility", "viewport": [logical.x, logical.y],
		"wechatAdapter": WechatPlatform.is_wechat(), "summary": summary, "rows": rows}, "  "))
	file.close()
	print("CONVOY_PERF_SUMMARY ", JSON.stringify(summary))
