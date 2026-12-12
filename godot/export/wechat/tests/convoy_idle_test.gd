extends SceneTree
## Run against both godot/ and the prepared WeChat project (same script path).
const Attempt := preload("res://scenes/starport-convoy/convoy_attempt.gd")
const Fixtures := preload("res://tests/ch1_fixtures.gd")

class ProbeBoard extends "res://scenes/starport-convoy/convoy_board.gd":
	var redraws := 0
	var path_queries := 0
	var glint_now := 100000
	var completion_bakes := 0
	var refresh_calls := 0
	var completion_refreshes := 0
	func _redraw() -> void:
		redraws += 1
		super._redraw()
	func dispatch_paths() -> Dictionary:
		path_queries += 1
		return super.dispatch_paths()
	func _glint_now_msec() -> int:
		return glint_now
	func _show_completion(restored := false) -> void:
		var before := _board_static_bake_serial
		var refreshes := refresh_calls
		super._show_completion(restored)
		completion_bakes += _board_static_bake_serial - before
		completion_refreshes += refresh_calls - refreshes
	func _refresh() -> void:
		refresh_calls += 1
		super._refresh()

class GatePaint extends "res://scenes/starport-convoy/convoy_paint.gd":
	var dynamic_gates := 0
	var rail_path_calls := 0
	var static_paints := 0
	var in_dynamic := false
	func board_dynamic(c: CanvasItem, b: Control) -> void:
		in_dynamic = true
		super.board_dynamic(c, b)
		in_dynamic = false
	func board_static(c: CanvasItem, b: Control) -> void:
		static_paints += 1
		super.board_static(c, b)
	func _gate(c: CanvasItem, at: Vector2, cell: float, dispatched := false, arrived := 0.0, energy := 0.0, low_poly := false) -> void:
		if in_dynamic:
			dynamic_gates += 1
	func _rail_path(center: Vector2, dirs: Array[Vector2], extent: float, offset: float) -> PackedVector2Array:
		rail_path_calls += 1
		return super._rail_path(center, dirs, extent, offset)

var failures: Array[String] = []

func _initialize() -> void:
	_run.call_deferred()

func check(value: bool, message: String) -> void:
	if not value:
		failures.append(message)
		printerr("FAIL: ", message)

func _run() -> void:
	# A staged export may also have the full-game QA autoload. This focused
	# SceneTree test owns its board and does not start that separate walkthrough.
	var walkthrough := root.get_node_or_null("WechatQA")
	if walkthrough != null:
		walkthrough.free()
	var board := ProbeBoard.new()
	board.art = GatePaint.new()
	root.add_child(board)
	board.set_sound_enabled(false)
	board.size = Vector2(390, 844)
	board.begin(Attempt.open("", 1), false)
	board.fit(Rect2(0, 0, 390, 810))
	board.set_process(false)
	board.redraws = 0
	for i in 40:
		board._process(.125)
	check(not board.wechat_has_motion(), "Settled editing does not request active pacing")
	if WechatPlatform.is_wechat():
		check(board.redraws == 0 and board.ambient == 0, "WeChat thinking holds the painted workshop")
	else:
		check(board.redraws == 40 and board.ambient > 0, "Native workshop keeps its ambient animation")
	board.redraws = 0
	board.fit(Rect2(0, 0, 390, 810))
	board.set_native_capsule(board._capsule)
	check(board.redraws == 0, "Identical fit and native capsule inputs skip all redraws")
	_check_source_optimizations(board)
	await _check_entry_cache_budget(board)
	await _check_trial_layers(board)
	await _check_route_light_cache(board)
	await _check_hud_level_identity(board)
	_check_changed_track_keys(board)
	await _check_rail_geometry_reuse(board)
	board.begin(Attempt.open("", 1), false)
	board.arrive_glow = 0.0
	board.reject_flash = 0.0
	board.track_feedback = 0.0
	board.fit(Rect2(0, 0, 390, 810))
	board.set_process(false)
	board.redraws = 0
	board._start_stroke(0, board.cell_center(Vector2i(0, 0)))
	check(board.wechat_has_motion() and board.redraws > 0, "A touch immediately invalidates the board and wakes pacing")
	board.cancel_gesture()
	board.phase = "run"
	board._paused = true
	board.redraws = 0
	board._process(.125)
	check(not board.wechat_has_motion() and board._clock == 0, "Paused trial neither advances time nor requests active pacing")
	if WechatPlatform.is_wechat():
		check(board.redraws == 0, "Paused WeChat trial does not redraw")
	board._review_action(2)
	board._process(.125)
	check(board.wechat_has_motion() and board._clock > 0 and board.redraws > 0, "Resume advances the trial and paints it")
	board.phase = "failure"
	board.fail_fx.start(board.attempt.level, {"error": {"code": "collision", "boats": ["a"]}, "frames": []}, false)
	board.fail_fx.settle()
	board.ambient = 0.0 # Match the real failure handoff, which starts a fresh idle clock.
	var ambient := board.ambient
	board.redraws = 0
	board._process(.125)
	check(board.dizzy_ambient_active() and board.ambient > ambient and board.redraws > 0, "Settled collision keeps its meaningful orbiting stars")
	for tick in 50:
		board._process(.125)
	check(not board.dizzy_ambient_active() and not board.is_processing(), "Dizzy stars stop after three finite idle orbits")
	board.fail_fx.clear()
	board.phase = "result"
	var footer_size: Vector2i = board._footer_vp.size
	var before_ceremony_bake: int = board._board_static_bake_serial
	board.motion.start("A", ["a"], false)
	check(board._board_static_bake_serial == before_ceremony_bake, "Ceremony start does not rebake the static board")
	check(board.motion.playing and board.motion.is_processing() and board.wechat_has_motion(), "First-clear ceremony starts normally")
	for at in [0.10, 0.20, 0.50]:
		board.motion.sample(at)
		board._redraw()
		check(board._footer_vp.size == footer_size, "Footer viewport never resizes during the ceremony")
	var stage := board.get("_board_stage") as Control
	check(stage != null, "Ceremony uses a dedicated board transform stage")
	if stage != null:
		var zoom: float = board.motion.board_scale()
		var expected: Vector2 = board.layout.well.get_center() * (1.0 - zoom) + Vector2(0, board.motion.board_lift()) + board.motion.shake_offset()
		check(stage.scale.is_equal_approx(Vector2.ONE * zoom) and stage.position.is_equal_approx(expected), "Board stage owns ceremony scale, lift and shake")
	check(board.motion.get("_surface") == null, "Live ceremony never allocates an off-screen SubViewport")
	board.motion.start("A", ["a"], false)
	var before_settled_bake: int = board._board_static_bake_serial
	board.motion._process(10.0)
	check(board._board_static_bake_serial == before_settled_bake + 1, "Natural settlement performs exactly one static gate and flag bake")
	check(not board.motion.playing and board.motion.return_enabled and board.motion.result_visible, "Natural completion exposes its receipt and exit")
	check(board.motion.is_processing() != WechatPlatform.is_wechat(), "Only native keeps the decorative result afterglow ticking")
	await _check_settled_backdrop(board)
	await _check_return_glint(board)
	var cache_refs := {}
	for key in ["_board_static_vp", "_nav_vp", "_goal_vp", "_footer_vp", "_settled_backdrop_vp", "_dynamic_atlas_vp"]:
		var viewport := board.get(key) as SubViewport
		cache_refs[key] = weakref(viewport) if viewport != null else null
	board.hide()
	for key in cache_refs:
		var viewport := board.get(key) as SubViewport
		check(viewport != null and viewport.size.x <= 2 and viewport.size.y <= 2 and viewport.render_target_update_mode == SubViewport.UPDATE_DISABLED,
			"Hide releases %s to Godot's 2x2 minimum: %s mode=%d" % [key, viewport.size if viewport != null else Vector2i.ZERO, viewport.render_target_update_mode if viewport != null else -1])
	if board.has_method("release_cache_viewports"):
		board.release_cache_viewports(true)
		check(board.art._textures.is_empty(), "True station teardown releases board texture references")
	board.queue_free()
	await process_frame
	for key in cache_refs:
		var reference: WeakRef = cache_refs[key]
		if reference != null:
			check(reference.get_ref() == null, "Board destruction releases " + key)
	if failures.is_empty():
		print("PASS convoy idle: thinking, touch, pause/resume, collision feedback and ceremony completion")
	quit(0 if failures.is_empty() else 1)


func _check_source_optimizations(board: ProbeBoard) -> void:
	var paint_source := FileAccess.get_file_as_string("res://scenes/starport-convoy/convoy_paint.gd")
	var dashed := paint_source.get_slice("func _dashed_rail", 1).get_slice("func _sides", 0)
	check(dashed.contains("draw_multiline") and not dashed.contains("c.draw_line"), "Dashed rail preview submits one multiline batch")
	var rails := paint_source.get_slice("func _rails_mask(", 1).get_slice("func _dashed_segments", 0)
	check(rails.contains("_rail_geometry") and not rails.contains("cos(") and not rails.contains("sin("),
		"Rail drawing reuses cached paths and sleeper geometry")
	check(rails.contains("draw_multiline"), "Rail sleepers use same-color multiline batches")
	var dynamic := paint_source.get_slice("func board_dynamic(", 1).get_slice("func _join_rail_ends", 0)
	check(dynamic.contains("_begin_ghost_batch") and dynamic.contains("_flush_ghost_batch"),
		"Contiguous long-preview rails share one translated ghost batch")
	check(dynamic.contains("_begin_solid_batch") and dynamic.contains("_flush_solid_batch"),
		"Track feedback batches same-color solid rail lines by animation phase")
	var cycle := paint_source.get_slice("func _failure_cycle", 1).get_slice("func _failure_button_sheen", 0)
	check(not cycle.contains("Curve2D.new()"), "Failure cycle drawing reuses its once-per-failure baked path")
	var failure := paint_source.get_slice("func _failure(", 1).get_slice("func _failure_cycle", 0)
	check(not failure.contains("Geometry2D.intersect_polygons"), "Failure barrier drawing reuses preclipped stripe polygons")
	check(paint_source.contains("func _fit_size") and not paint_source.contains("title_size -= .5") and not paint_source.contains("size -= .5"),
		"Text fitting uses cached discrete binary search instead of half-pixel decrement loops")
	var boot_source := FileAccess.get_file_as_string("res://app/boot.gd")
	var open_convoy := boot_source.get_slice("func _open_convoy_board", 1).get_slice("func _return_to_convoy_route", 0)
	check(open_convoy.find("_capsule =") < open_convoy.find("begin(attempt)"), "Boot synchronizes capsule before the first convoy begin fit")
	var shared_body := preload("res://assets/star-journal.ttf") as FontFile
	check(board.art._font.base_font != shared_body, "Convoy painter owns an independent font face for station teardown")
	if WechatPlatform.is_wechat():
		check(not board.art._font.base_font.allow_system_fallback and board.art._font.base_font.fallbacks.is_empty(),
			"WeChat convoy body font uses only exported glyph coverage")


func _check_settled_backdrop(board: ProbeBoard) -> void:
	var viewport := board.get("_settled_backdrop_vp") as SubViewport
	var view := board.get("_settled_backdrop_view") as Control
	check(viewport != null and view != null, "Natural settlement owns a half-resolution static underlay and mote cache")
	if viewport != null:
		await process_frame
		await process_frame
		RenderingServer.force_draw(false)
		RenderingServer.force_sync()
		check(viewport.size.x > 1 and viewport.size.y > 1 and viewport.render_target_update_mode == SubViewport.UPDATE_DISABLED, "Settled backdrop bakes once and then disables its viewport")
	check(not board._underlay.visible and not board._ceremony_fg.visible and not board._board_dynamic.visible, "Settled cache replaces the live shader, motes and all dynamic board drawing")


func _glint_at(board: ProbeBoard, now: int) -> void:
	board.glint_now = now
	board._process(0.0)
	await process_frame
	await process_frame
	RenderingServer.force_draw(false)
	RenderingServer.force_sync()


func _check_return_glint(board: ProbeBoard) -> void:
	if not board.has_method("return_glint_active") or not board.has_method("return_glint_sweeping"):
		check(false, "Result exposes wall-clock glint activity and sweep queries")
		return
	var layer := board.get("_return_glint") as Control
	check(layer != null, "Result glint has an independent ignored-input drawing layer")
	if layer == null:
		return
	var draws := {"count": 0}
	layer.draw.connect(func(): draws.count += 1)
	await _glint_at(board, 100000)
	check(board.return_glint_active() and board.return_glint_sweeping(), "Result glint starts a continuous clockwise cycle immediately")
	var mesh: RefCounted = board.get("_glint_mesh")
	check(mesh != null and mesh.normals.size() == 512 and mesh.vertices.size() == 48 * 6 and mesh.colors.size() == 48 * 6, "Glint uses preallocated position, normal, vertex and color tables")
	check(not board.has_method("_glint_point_at"), "Glint no longer performs per-frame binary arc-length searches")
	if board.has_method("return_glint_alpha"):
		check(is_zero_approx(board.return_glint_alpha()), "Continuous glint starts transparent")
	else:
		check(false, "Glint exposes its 0.35 second fade envelope")
	await _glint_at(board, 100175)
	if board.has_method("return_glint_alpha"):
		check(board.return_glint_alpha() > 0.0 and board.return_glint_alpha() < 1.0, "Continuous glint fades in at 175 ms")
	await _glint_at(board, 100350)
	if board.has_method("return_glint_alpha"):
		check(is_equal_approx(board.return_glint_alpha(), 1.0), "Continuous glint reaches full alpha at 350 ms")
	var continuous: int = draws.count
	for now in [101150, 102300, 103450, 104600, 110000]:
		await _glint_at(board, now)
		check(board.return_glint_active() and board.return_glint_sweeping() and draws.count > continuous, "Glint keeps drawing through the 4.6 second period without a rest phase")
		continuous = draws.count
	check(is_equal_approx(board.GLINT_PERIOD, 4.6), "Continuous glint period is 4.6 seconds")
	board.set_reduced_motion(true)
	await _glint_at(board, 104000)
	check(not board.return_glint_active() and not layer.visible, "Reduced motion immediately clears and hides the glint")
	var settled := board.get("_settled_backdrop_vp") as SubViewport
	if settled != null:
		check(settled.size.x <= 2 and settled.size.y <= 2 and not board.get("_settled_backdrop_view").visible, "Reduced motion releases the settled backdrop pixels to the engine minimum")
	board.set_reduced_motion(false)
	await _glint_at(board, 104100)
	check(board.return_glint_active(), "Normal result can restart its quiet glint cycle")
	board.set_active(false)
	await _glint_at(board, 104200)
	check(not board.return_glint_active() and not layer.visible, "Inactive or modal-covered board stops the glint")
	board.set_active(true)
	await _glint_at(board, 104300)
	var cancel_down := InputEventMouseButton.new()
	cancel_down.button_index = MOUSE_BUTTON_LEFT
	cancel_down.position = board.target("Return").get_global_rect().get_center()
	cancel_down.pressed = true
	root.push_input(cancel_down, true)
	await _glint_at(board, 104350)
	check(not board.is_processing(), "Holding Return suspends the glint wall-clock process")
	var cancel_move := InputEventMouseMotion.new()
	cancel_move.position = Vector2(4, 4)
	cancel_move.button_mask = MOUSE_BUTTON_MASK_LEFT
	root.push_input(cancel_move, true)
	var cancel_up := InputEventMouseButton.new()
	cancel_up.button_index = MOUSE_BUTTON_LEFT
	cancel_up.position = cancel_move.position
	cancel_up.pressed = false
	root.push_input(cancel_up, true)
	await process_frame
	check(not board._returned and board.return_glint_active() and board.is_processing(), "Canceling a held Return press restarts its wall-clock process")
	await _glint_at(board, 104400)
	var down := InputEventMouseButton.new()
	down.button_index = MOUSE_BUTTON_LEFT
	down.position = board.target("Return").get_global_rect().get_center()
	down.pressed = true
	root.push_input(down, true)
	await process_frame
	check(not board.return_glint_active() and not layer.visible, "Pressing Return immediately clears the glint")
	var up := InputEventMouseButton.new()
	up.button_index = MOUSE_BUTTON_LEFT
	up.position = down.position
	up.pressed = false
	root.push_input(up, true)
	await process_frame
	check(not board.return_glint_active(), "Returned result cannot restart the glint")


func _check_entry_cache_budget(board: ProbeBoard) -> void:
	check(board.get("_prewarm_running") != true and board.get("_prewarm_done") != true, "Board entry never starts ceremony shader or texture prewarm")
	board.begin(Attempt.open("", 2), false)
	board.fit(Rect2(0, 0, 390, 810))
	var expected_carts: Array = []
	for ship: Dictionary in board.attempt.level.ships:
		expected_carts.append("cart:%s:normal" % ship.id)
	expected_carts.sort()
	var actual_carts: Array = []
	for tile: Dictionary in board.art._dynamic_atlas_tiles:
		if tile.kind == "cart":
			actual_carts.append(tile.key)
	actual_carts.sort()
	check(actual_carts == expected_carts, "Entry atlas contains only normal carts actually present in C02")
	await process_frame
	await process_frame
	RenderingServer.force_draw(false)
	RenderingServer.force_sync()
	for identity in ["mint", "coral", "nebula"]:
		for state in ["happy", "oops"]:
			check(not board.art._textures.has("convoy_cart_%s_%s" % [identity, state]),
				"Entry does not decode unused cart state %s %s" % [identity, state])
	board.set_active(true)
	board.set_reduced_motion(false)
	board.begin(Attempt.open("", 7))
	board.fit(Rect2(0, 0, 390, 810))
	board.set_process(false)
	await process_frame
	await process_frame
	var static_serial: int = board._board_static_bake_serial
	var goal_serial: int = board._local_cache_serials.goal
	var footer_serial: int = board._local_cache_serials.footer
	for frame in 18:
		board._process(0.025)
		board.set_process(false)
		await process_frame
	check(not board.intro_active, "Entry cache probe reaches the end of the 450ms intro")
	check(board._board_static_bake_serial == static_serial, "Static board does not rebake when the intro settles")
	check(board._local_cache_serials.goal == goal_serial, "Goal cache bakes once for the entire intro")
	check(board._local_cache_serials.footer == footer_serial, "Footer cache has zero intro-only rebakes")
	board.set_reduced_motion(true)
	goal_serial = board._local_cache_serials.goal
	board._start_stroke(100, board.cell_center(Vector2i(0, 0)))
	board.cancel_gesture()
	check(board._local_cache_serials.goal == goal_serial, "Ordinary press and release do not invalidate the goal cache")
	var before: Dictionary = board.attempt.tracks.duplicate()
	var operation: Dictionary = Fixtures.audit("convoy", 7).routes[0]
	var result: Dictionary = board.attempt.apply_stroke(operation.cells, operation.get("erase", false))
	board.track_before = before
	static_serial = board._board_static_bake_serial
	goal_serial = board._local_cache_serials.goal
	board._on_edit()
	check(result.get("changed", false) and board._board_static_bake_serial == static_serial + 1,
		"One settled rail commit performs exactly one static bake")
	check(board._local_cache_serials.goal == goal_serial, "Rail-count text changes without rebaking the goal card")
	board.set_reduced_motion(false)
	board.begin(Attempt.open("", 1), false)
	board.set_process(false)
	await process_frame
	await process_frame


func _check_trial_layers(board: ProbeBoard) -> void:
	board.trial()
	board.set_process(false)
	await process_frame
	await process_frame
	RenderingServer.force_draw(false)
	RenderingServer.force_sync()
	var draws := {"board_static": 0, "board_dynamic": 0, "hud": 0, "nav_layer": 0, "goal_layer": 0, "footer_layer": 0}
	for key in draws:
		var layer := board.get("_" + key) as Control
		check(layer != null, "Trial has independent layer: " + key)
		if layer != null:
			layer.draw.connect(func(): draws[key] += 1)
	var before := draws.duplicate()
	var cache := board.get("_board_static_vp") as SubViewport
	var cache_view := board.get("_board_static_view") as Control
	var dynamic_atlas := board.get("_dynamic_atlas_vp") as SubViewport
	check(dynamic_atlas != null and board.art.has_method("dynamic_atlas_ready"), "Dynamic fixtures and numbered carts share one procedural atlas")
	if dynamic_atlas != null:
		RenderingServer.force_draw(false)
		RenderingServer.force_sync()
		check(board.art.dynamic_atlas_ready(), "Dynamic atlas completes its bounded bake")
	check(cache != null and cache_view != null, "Static board uses a local viewport and one texture view")
	check(cache != null and cache.render_target_update_mode == SubViewport.UPDATE_DISABLED, "Initial static bake returns to UPDATE_DISABLED before trial playback")
	for region in ["nav", "goal", "footer"]:
		var local_cache := board.get("_" + region + "_vp") as SubViewport
		var local_view := board.get("_" + region + "_view") as Control
		check(local_cache != null and local_view != null, region.capitalize() + " uses a compact local viewport and texture view")
		if local_cache != null:
			check(local_cache.render_target_update_mode == SubViewport.UPDATE_DISABLED, region.capitalize() + " cache settles to UPDATE_DISABLED")
	var nav_rect: Rect2 = board.target("Back").get_rect().merge(board.target("Settings").get_rect()).grow(4.0)
	check(board.get("_nav_bake_rect") == nav_rect, "Navigation cache only covers the two circular controls")
	check(board.get("_goal_bake_rect") == (board.layout.goal as Rect2).grow(6.0), "Goal cache only covers the task sign")
	var footer_rect: Rect2 = board.layout.tray
	for rect: Rect2 in [board.layout.guide, board.layout.receipt, board.layout.return, board.layout.skip]:
		footer_rect = footer_rect.merge(rect)
	footer_rect.size.y += 24.0
	check(board.get("_footer_bake_rect") == footer_rect.grow(6.0), "Footer cache uses a fixed layout union with 24px lower clearance")
	var tick: int = board.trial_tick
	# Warm both halves of the current interpolation before measuring repeat frames.
	board._clock = board.BEAT * .25
	board.visible_boats()
	board._clock = board.BEAT * .75
	board.visible_boats()
	board._clock = 0.0
	board.set_process(false)
	await process_frame
	board.art.rail_path_calls = 0
	for i in 4:
		board._process(.125)
		board.set_process(false)
		await process_frame
		await process_frame
	check(board.phase == "run" and board.trial_tick == tick, "Layer probe stays inside one logical trial tick")
	check(board.has_method("_prewarm_ceremony_resources"), "Board exposes one-shot ceremony GPU prewarm")
	check(board.has_method("release_cache_viewports") and board.has_method("_cap_cache_physical_scale"), "Convoy exposes bounded cache scale and explicit release")
	if board.has_method("_cap_cache_physical_scale"):
		var capped: Vector2 = board._cap_cache_physical_scale(Vector2(3.0, 4.0))
		check(capped == (Vector2(2.0, 2.0) if WechatPlatform.is_wechat() else Vector2(3.0, 4.0)),
			"WeChat cache DPR is capped at 2 without changing native density")
	check(board.get("_prewarm_viewport") == null, "Ceremony prewarm leaves no persistent viewport")
	check(draws.board_static == before.board_static, "Static board does not redraw inside an unchanged trial tick")
	check(draws.hud == before.hud, "HUD compatibility frame does not redraw inside an unchanged trial tick")
	check(draws.goal_layer == before.goal_layer, "Goal cache painter does not redraw inside an unchanged trial tick")
	check(draws.footer_layer == before.footer_layer, "Footer cache painter does not redraw inside an unchanged trial tick")
	check(draws.nav_layer == before.nav_layer, "Navigation does not redraw during trial playback")
	check(draws.board_dynamic > before.board_dynamic, "Dynamic carts redraw during trial playback")
	check(board.art.rail_path_calls == 0, "Same-tick cart motion reuses cached rail paths without rebuilding arcs: %d" % board.art.rail_path_calls)
	check(cache != null and cache.render_target_update_mode == SubViewport.UPDATE_DISABLED, "Static viewport stays disabled through same-tick trial advances")
	for region in ["nav", "goal", "footer"]:
		var local_cache := board.get("_" + region + "_vp") as SubViewport
		if local_cache != null:
			check(local_cache.render_target_update_mode == SubViewport.UPDATE_DISABLED, region.capitalize() + " viewport stays disabled through same-tick trial advances")


func _check_route_light_cache(board: ProbeBoard) -> void:
	var attempt: Attempt = Attempt.open("", 1)
	for operation in Fixtures.audit("convoy", 1).routes:
		attempt.apply_stroke(operation.cells, operation.get("erase", false))
	board.begin(attempt, false)
	board.trial()
	board.completion_bakes = 0
	board.completion_refreshes = 0
	board.advance_trial(100)
	check(attempt.completed and board.completion_bakes == 0, "Ceremony start performs no static board bake")
	check(board.completion_refreshes == 2, "Completion keeps only Ceremony stop/start notifications without a trailing duplicate refresh")
	board.set_process(false)
	board.path_queries = 0
	board.motion.sample(.20)
	await process_frame
	await process_frame
	var first: int = board.path_queries
	var routes: Array = board.art.get("_route_light_cache")
	check(not routes.is_empty(), "Route light exposes its baked polyline samples")
	if not routes.is_empty():
		var distances: PackedFloat32Array = routes[0].distances
		var regular := true
		for i in range(1, mini(int(routes[0].grid_size), distances.size())):
			regular = regular and is_equal_approx(distances[i] - distances[i - 1], 3.0)
		check(regular, "Route light samples the original polyline every three logical pixels")
	var paint_source := FileAccess.get_file_as_string("res://scenes/starport-convoy/convoy_paint.gd")
	var bake_source := paint_source.get_slice("func _bake_route_light", 1).get_slice("func _route_point", 0)
	check(not bake_source.contains("Curve2D.new()"), "Route light baking creates no Curve2D")
	board.motion.sample(.30)
	await process_frame
	await process_frame
	check(first == 1, "Route light bakes dispatch paths once for a new trial")
	check(board.path_queries == first, "Route light reuses baked paths on later ceremony frames")
	board.motion.sample(30.0)
	board._redraw()
	check(board._board_static_key[5], "Natural settlement caches the green gate even when an arrival glow was active during the run")
	var gate_paint := GatePaint.new()
	board.art = gate_paint
	board.phase = "pending_save"
	board.arrive_glow = 0.0
	board.motion.stop()
	board._refresh()
	await process_frame
	await process_frame
	RenderingServer.force_draw(false)
	RenderingServer.force_sync()
	check(gate_paint.dynamic_gates > 0, "Pending save keeps its dynamic completed exit gate")


func _force_board_draw(board: ProbeBoard) -> void:
	board.set_process(false)
	await process_frame
	await process_frame
	RenderingServer.force_draw(false)
	RenderingServer.force_sync()


func _check_rail_geometry_reuse(board: ProbeBoard) -> void:
	board.begin(Attempt.open("", 7), false)
	board.set_reduced_motion(false)
	board.fit(Rect2(0, 0, 390, 810))
	await _force_board_draw(board)
	board.art.rail_path_calls = 0
	board.art.static_paints = 0
	board._board_static_key.clear()
	board._redraw()
	await _force_board_draw(board)
	check(board.art.static_paints > 0, "Static geometry probe actually repaints the board")
	check(board.art.rail_path_calls == 0, "Static rebake reuses warmed rail and sleeper geometry: %d" % board.art.rail_path_calls)
	var operation: Dictionary = Fixtures.audit("convoy", 7).routes[0]
	var expected: Dictionary = board.attempt.preview_stroke(operation.cells, operation.get("erase", false))
	board.preview = expected.tracks.duplicate()
	board._redraw()
	await _force_board_draw(board)
	board.art.rail_path_calls = 0
	board._board_dynamic.queue_redraw()
	await _force_board_draw(board)
	check(board.art.rail_path_calls == 0, "Repeated ghost preview reuses dashed rail geometry: %d" % board.art.rail_path_calls)
	board.preview.clear()
	var before: Dictionary = board.attempt.tracks.duplicate()
	board.attempt.apply_stroke(operation.cells, operation.get("erase", false))
	board.track_before = before
	board._on_edit()
	await _force_board_draw(board)
	board.art.rail_path_calls = 0
	board._board_dynamic.queue_redraw()
	await _force_board_draw(board)
	check(board.art.rail_path_calls == 0, "Track feedback reuses solid and ghost rail geometry: %d" % board.art.rail_path_calls)


func _expected_changed_tracks(before: Dictionary, after: Dictionary) -> Array:
	var changed := {}
	for key: String in before:
		if int(before[key]) != int(after.get(key, 0)):
			changed[key] = true
	for key: String in after:
		if int(after[key]) != int(before.get(key, 0)):
			changed[key] = true
	var keys := changed.keys()
	keys.sort()
	return keys


func _check_changed_track_keys(board: ProbeBoard) -> void:
	if board.get("_changed_track_keys") == null:
		check(false, "Board tracks only cells changed by the current edit")
		return
	var attempt: Attempt = Attempt.open("", 1)
	board.begin(attempt, false)
	var operation: Dictionary = Fixtures.audit("convoy", 1).routes[0]
	var before: Dictionary = attempt.tracks.duplicate()
	var result: Dictionary = attempt.apply_stroke(operation.cells, operation.get("erase", false))
	board.track_before = before
	board._on_edit()
	var expected := _expected_changed_tracks(before, attempt.tracks)
	var actual: Array = board._changed_track_keys.keys()
	actual.sort()
	check(result.get("changed", false) and not expected.is_empty() and actual == expected, "Track feedback contains exactly the added or mask-changed cells")
	board.track_feedback = 0.0
	board._process(0.0)
	check(board._changed_track_keys.is_empty(), "Settled track feedback clears its changed-cell set")
	var key: String = attempt.tracks.keys()[0]
	var cell := Vector2i(int(key.get_slice(",", 0)), int(key.get_slice(",", 1)))
	before = attempt.tracks.duplicate()
	result = attempt.apply_stroke([cell], true)
	board.track_before = before
	board._on_edit()
	expected = _expected_changed_tracks(before, attempt.tracks)
	actual = board._changed_track_keys.keys()
	actual.sort()
	check(result.get("changed", false) and actual == expected and actual.size() <= 2, "Erase feedback contains only the removed cell and its mask-changed neighbor")


func _check_hud_level_identity(board: ProbeBoard) -> void:
	var level: Dictionary = Attempt.levels()[0].duplicate(true)
	level.title = "缓存前的题名"
	board.begin(Attempt.open_fixture(level), false)
	await process_frame
	await process_frame
	var before: String = board.art.measurements().get("title", {}).get("copy", "")
	level = level.duplicate(true)
	level.id = 2
	level.title = "缓存后的题名"
	board.begin(Attempt.open_fixture(level), false)
	await process_frame
	await process_frame
	var after: String = board.art.measurements().get("title", {}).get("copy", "")
	check(before.contains("缓存前的题名") and after.contains("缓存后的题名"), "HUD invalidates level title even when layout and control states match")
