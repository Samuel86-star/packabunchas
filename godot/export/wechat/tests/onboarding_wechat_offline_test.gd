extends SceneTree
## Offline host simulation with the exported WeChat platform and an initially empty mount table.

const AudioSupport := preload("res://tests/audio_test_support.gd")
var _draws := 0
var _last_draws := -1
var failures: Array[String] = []


# Inject at the actual loader boundary. One call returns before the producer
# starts, the other stalls an already-owned resource batch beyond the deadline.
class DelayedHomeBoot:
	extends "res://app/boot.gd"
	var stalled := false
	var requested := false
	var release_batch := false
	var started_frame := -1
	var blocked_frame := -1
	var finished_frame := -1
	var attached := false
	var replayed := false

	func _load_wechat_motion(initial := true, allow_during_travel := false) -> void:
		requested = true
		if not stalled:
			return
		# Only the original producer can complete the wait, never a later no-op call.
		var original := started_frame < 0
		if original:
			started_frame = Engine.get_process_frames()
			_stage.child_entered_tree.connect(func(child: Node):
				if child == _home.motion:
					attached = true)
			_first_return.animation_started.connect(func(_clip: StringName): replayed = true)
		await super._load_wechat_motion(initial, allow_during_travel)
		if original:
			finished_frame = Engine.get_process_frames()

	func complete_delayed_call() -> void:
		await super._load_wechat_motion(false, true)

	func _can_load_home_motion(allow_during_travel: bool) -> bool:
		if stalled and not release_batch and blocked_frame < 0:
			blocked_frame = Engine.get_process_frames()
		while stalled and not release_batch and is_inside_tree():
			await get_tree().process_frame
		return is_inside_tree() and await super._can_load_home_motion(allow_during_travel)

	func static_home_ready() -> bool:
		if not is_instance_valid(_home) or not _home.is_visible_in_tree() or _home._settings_hit.disabled:
			return false
		for hit in _home._station_hits:
			if hit.visible and hit.disabled:
				return false
		return not _wechat_is_travelling() and not _wechat_transition.visible and not _return_locked \
			and not _return_active and not is_instance_valid(_home.motion) and not _wechat_motion_loading


func _initialize() -> void:
	call_deferred("_run")


func check(value: bool, message: String) -> bool:
	if not value:
		failures.append(message)
		printerr("FAIL: " + message)
	return value


func until(condition: Callable, milliseconds := 15000) -> bool:
	var deadline := Time.get_ticks_msec() + milliseconds
	while not condition.call() and Time.get_ticks_msec() < deadline:
		await process_frame
	if condition.call():
		return true
	printerr("TIMEOUT frame=", Engine.get_process_frames(), " draws=", _draws, " mounts=", WechatPlatform._offline_mounts)
	return false


func _drawn() -> void:
	_draws += 1


func _drive_host() -> void:
	_keep_boots_focused(root)
	# Occluded windows can process input without presenting a frame.
	if _draws == _last_draws and DisplayServer.get_name() != "headless":
		RenderingServer.force_draw(false)
	_last_draws = _draws


func _keep_boots_focused(parent: Node) -> void:
	for child in parent.get_children():
		if child is Control and child.has_method("phase_name") and not child.has_meta("pause_probe"):
			if child._paused:
				child.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
			if not child._focused:
				child.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
		elif child is SubViewport:
			_keep_boots_focused(child)


func _run() -> void:
	var isolation: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://onboarding-isolation.json"))
	check(OS.get_user_data_dir() == isolation.directory and FileAccess.get_file_as_string("user://.onboarding-cold-owner") == isolation.owner,
		"WeChat offline fixture uses owned isolated user data")
	if not failures.is_empty():
		quit(1)
		return
	check(WechatPlatform.is_wechat() and WechatPlatform.host() == null, "exported platform runs with an offline empty host")
	RenderingServer.frame_post_draw.connect(_drawn)
	process_frame.connect(_drive_host)
	await _check_navigation()
	await _release_fixture()
	if failures.is_empty():
		await _check_real_plate_matrix()
		await _release_fixture()
	if failures.is_empty():
		await _check_delayed_home()
		await _release_fixture()
	process_frame.disconnect(_drive_host)
	RenderingServer.frame_post_draw.disconnect(_drawn)
	print("ONBOARDING_WECHAT_OFFLINE mounts=", WechatPlatform._offline_mounts, " failures=", failures.size())
	quit(0 if failures.is_empty() else 1)


func _release_fixture() -> void:
	for child in root.get_children():
		check(await AudioSupport.free_and_wait(child), "offline fixture releases mixer playbacks")


func _check_navigation() -> void:
	WechatPlatform._offline_failures.assign(["packing-board"])
	var boot := load("res://app/boot.tscn").instantiate() as Control
	boot.reduced_motion = true
	root.add_child(boot)
	var active_draw := [false]
	var autonomous_after_draw := [false]
	var track_draw := func():
		if boot.get("_packing_board") != null and boot._packing_board._active and not boot._wechat_is_travelling():
			active_draw[0] = true
	RenderingServer.frame_post_draw.connect(track_draw)
	boot.tree_exiting.connect(func(): RenderingServer.frame_post_draw.disconnect(track_draw))
	boot.onboarding_fact_recorded.connect(func(fact: StringName, _saved: bool):
		if fact == &"station_entered":
			autonomous_after_draw[0] = active_draw[0])
	if not check(await until(func(): return boot.phase_name() == "failed"), "packing-board mount failure reaches first-level failure UI"):
		return
	check(not FileAccess.file_exists("user://onboarding.cfg"), "mount failure writes no direct-shown fact")
	check(is_instance_valid(boot.get("_wechat_plate")) and not boot._wechat_plate.visible,
		"real WeChat boot plate hides on first-level mount failure")
	check(boot.get_node("Stage/Loading/Overlay/Status").text == "首关暂未载入",
		"WeChat first-level failure uses dedicated title")
	WechatPlatform._offline_failures.clear()
	boot.retry()
	if not check(await until(func(): return boot.get("_direct_playable") == true), "mount retry reaches playable P01"):
		return
	check(boot.get("_wechat_plate") == null, "real WeChat boot plate is released once P01 is playable")
	check(WechatPlatform._offline_mounts == ["packing-board", "packing-board"],
		"failed and successful cold attempts request only packing-board: %s" % [WechatPlatform._offline_mounts])
	check(boot.get("_packing_route") == null and boot.get_node_or_null("Stage/Home") == null,
		"offline direct P01 has no map or Home instance")
	var board := boot.get_node("PackingBoard") as Control
	for step: Dictionary in preload("res://tests/ch1_fixtures.gd").audit("packing", 1).witness:
		check(preload("res://tests/packing_test_support.gd").apply(board.attempt, step, board), "offline P01 witness applies")
	board._takeoff_motion.advance(20.0)
	if not check(await until(func(): return int(boot._packing_attempt.level.id) == 2 and not boot._packing_continuing),
		"offline direct chain continues to P02"):
		return
	board = boot.get_node("PackingBoard") as Control
	WechatPlatform._offline_failures.assign(["packing"])
	boot._open_packing_menu()
	boot._game_menu_action(&"rules")
	if not check(await until(func(): return WechatPlatform._offline_mounts.has("packing")),
		"P02 rules explicitly request the delayed packing guide pack"):
		return
	await process_frame
	await process_frame
	check((boot.get("_station_guide") == null or not boot._station_guide.visible) and boot._settings.visible,
		"guide mount failure preserves the original board menu and shows no blank guide")
	WechatPlatform._offline_failures.clear()
	boot._dismiss_panel()
	boot._open_packing_menu()
	boot._game_menu_action(&"rules")
	if not check(await until(func(): return boot.get("_station_guide") != null and boot._station_guide.visible),
		"P02 guide retry succeeds on demand"):
		return
	check(boot.get("_packing_route") == null, "guide mount never creates a hidden map instance")
	boot._dismiss_panel()
	WechatPlatform._offline_mounted.clear()
	WechatPlatform._offline_delay_frames = 4
	boot._open_packing_menu()
	boot._game_menu_action(&"rules")
	boot._game_menu_action(&"restart")
	for frame in 8:
		await process_frame
	check(boot._settings._actions[&"restart_cancel"].is_visible_in_tree()
		and (boot.get("_station_guide") == null or not boot._station_guide.visible),
		"late guide completion cannot replace a newer restart confirmation")
	boot._dismiss_panel()
	board.request_back()
	if not check(await until(func():
		var home := boot.get_node_or_null("Stage/Home") as Control
		return home != null and home.is_visible_in_tree() and not boot._wechat_is_travelling()),
		"offline direct chain returns Home"):
		return
	if not check(await until(func(): return is_instance_valid(boot._home.motion) and not boot._wechat_motion_loading),
		"direct return restores the ordinary Home motion before station selection"):
		return

	for station: StringName in [&"packing", &"signal", &"chart", &"convoy"]:
		boot._open_station(station)
		var route: Control = await until_route(boot, station)
		if route == null:
			check(false, "offline Home reopens station map: " + str(station))
			return
		route.level_requested.emit(1)
		if station == &"packing":
			active_draw[0] = false
			autonomous_after_draw[0] = false
		if not check(await until(func(): return playable_station(boot, station) and not boot._wechat_is_travelling()),
			"offline Home enters playable station: " + str(station)):
			return
		if station == &"packing":
			var before := _draws
			if not check(await until(func(): return _draws > before), "enabled station frame presented"):
				return
			check(autonomous_after_draw[0], "autonomous fact follows the first presented enabled station frame")
		boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
		if not check(await until(func(): return route.is_visible_in_tree() and not boot._wechat_is_travelling()),
			"offline station board returns to map: " + str(station)):
			return
		boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
		if not check(await until(func(): return boot.get_node("Stage/Home").is_visible_in_tree() and not boot._wechat_is_travelling()),
			"offline station map returns Home: " + str(station)):
			return
	for station: StringName in [&"packing", &"signal", &"chart", &"convoy"]:
		check(WechatPlatform._offline_mounts.has(station), "offline mount sequence includes selected station: " + str(station))
	var state = load("res://app/onboarding_state.gd").new("user://onboarding.cfg")
	check(state.direct_p01_shown and state.station_entered, "offline flow persists both independent facts")


func _isolate_offline_boot(boot: Control, folder: String) -> void:
	boot.onboarding_history_root = folder
	boot.onboarding_save_path = folder.path_join("onboarding.cfg")
	boot.preferences_path = folder.path_join("preferences.cfg")
	boot.journey_save_path = folder.path_join("home-journey.cfg")
	boot.packing_save_path = folder.path_join("packing-v2.cfg")
	boot.signal_save_path = folder.path_join("signal-weaving")
	boot.bridge_save_path = folder.path_join("bridge-workshop")
	boot.convoy_save_path = folder.path_join("starport-convoy")
	boot.chart_save_dir = folder.path_join("star-chart-puzzle")


func _activity(b: Control, label: String) -> bool:
	var gate := preload("res://wechat/frame_activity.gd").new(b, null)
	var state: Array = gate._evaluate()
	gate.free()
	print("S3 ", label, " ms=", Time.get_ticks_msec(), " page/busy/skiff=", state,
		" cover=", b._wechat_is_travelling(), " loader=", b._wechat_motion_loading,
		" movie=", b._return_active, " locked=", b._return_locked)
	return state[1]


func _touch(view: Viewport, at: Vector2, pressed: bool) -> void:
	var touch := InputEventScreenTouch.new()
	touch.position = at
	touch.index = 6
	touch.pressed = pressed
	view.push_input(touch, true)


func _check_reveal(b: Control, view: SubViewport, drag: bool) -> void:
	var board: Control = b._packing_board
	check(board.first_arrival_active and board.wechat_has_motion() and _activity(b, "open"),
		"open doors keep drawing after the plate is gone")
	if drag:
		var end: Vector2 = (board.cell_center(Vector2i.ZERO) + board.cell_center(Vector2i.ONE)) * 0.5
		_touch(view, board.piece_bounds(0).get_center(), true)
		var move := InputEventScreenDrag.new()
		move.index = 6
		move.position = end
		view.push_input(move, true)
		check(board._moving and not board._takeoff_art.visible and _activity(b, "drag"), "first drag owns the frame")
		_touch(view, end, false)
		check(board.attempt.placed_count() == 1, "first drag places exactly one partner")
	if not check(await until(func(): return not board.first_arrival_active and not board.wechat_has_motion()),
		"ordinary P01 returns to rest"):
		return
	check(not _activity(b, "settled"), "no persistent request after open or takeover")
	var start := Time.get_ticks_msec()
	var painted := [false]
	var covered := [false]
	var record := func():
		if b._wechat_is_travelling() and b._wechat_transition.visible:
			if is_instance_valid(b._packing_board):
				covered[0] = true
			elif is_instance_valid(b._home) and is_instance_valid(b._home.motion) and not b._wechat_motion_loading:
				painted[0] = true
	RenderingServer.frame_post_draw.connect(record)
	if drag:
		b.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
	else:
		var back: Vector2 = board.get_node("Back").get_global_rect().get_center()
		_touch(view, back, true)
		_touch(view, back, false)
	var ready := await until(func(): return b._return_active or not b._wechat_is_travelling())
	RenderingServer.frame_post_draw.disconnect(record)
	if not check(ready and covered[0] and painted[0] and not is_instance_valid(b._packing_board)
		and b._return_active and b._return_locked and _activity(b, "painted"), "paint source cover then fully prepared Home before reveal"):
		return
	var wait_ms := Time.get_ticks_msec() - start
	if not drag:
		b.set_meta("pause_probe", true)
		b.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
		var t: float = b._return_time
		var alpha: float = b._wechat_transition.modulate.a
		for frame in 3:
			await process_frame
		check(b._return_time == t and b._wechat_transition.modulate.a == alpha and b._return_locked,
			"cover and camera freeze on the same frame")
		b.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
		b.remove_meta("pause_probe")
	check(await until(func(): return not b._wechat_is_travelling()), "cover retires within camera move")
	var cover_ms := Time.get_ticks_msec() - start
	check(await until(func(): return not b._return_locked), "camera releases input")
	print("S3 wait_ms=", wait_ms, " cover_ms=", cover_ms, " input_ms=", Time.get_ticks_msec() - start)
	check(not b._home._settings_hit.disabled and b._return_active and _activity(b, "lighting"), "tail stays active and hittable")
	if drag:
		var point: Vector2 = b._home.get_global_transform() * preload("res://tests/home_interaction_test.gd").PLAQUES[3]
		_touch(view, point, true)
		_touch(view, point, false)
		check(await until_route(b, &"packing") != null and not b._return_active and not b._onboarding.station_entered,
			"first tap interrupts lighting and opens only the chosen map")
	else:
		check(await until(func(): return not b._return_active and b._journey_summaries.size() == b.HomeJourney.STATIONS.size()),
			"return and journey scan finish")
		check(not _activity(b, "idle"), "settled Home resumes ambient cadence")


func _check_delayed_home() -> void:
	for path in ["delayed", "reduced", "timeout", "retired"]:
		var timeout: bool = path == "timeout"
		var b := load("res://app/boot.tscn").instantiate() as Control
		b.set_script(DelayedHomeBoot)
		b.reduced_motion = path == "reduced"
		b.stalled = timeout or path == "retired"
		var folder := ProjectSettings.globalize_path("user://deferred-" + path)
		DirAccess.make_dir_recursive_absolute(folder)
		_isolate_offline_boot(b, folder)
		WechatPlatform._offline_mounted.clear()
		root.add_child(b)
		if not check(await until(func(): return b._direct_playable), path + ": delayed fixture opens"):
			check(await AudioSupport.free_and_wait(b), path + ": release after open failure")
			continue
		if not b.stalled:
			var reached_p04 := true
			for level in range(1, 4):
				var board: Control = b._packing_board
				for step: Dictionary in preload("res://tests/ch1_fixtures.gd").audit("packing", level).witness:
					check(preload("res://tests/packing_test_support.gd").apply(board.attempt, step, board), "direct chain witness")
				board._takeoff_motion.advance(20.0)
				if not check(await until(func(): return not b._packing_continuing and int(b._packing_attempt.level.id) == level + 1),
					path + ": automatic continuation reaches next real board"):
					reached_p04 = false
					break
			if not reached_p04:
				check(await AudioSupport.free_and_wait(b), path + ": release after continuation failure")
				continue
			b._open_packing_menu()
			b._game_menu_action(&"restart")
			b._game_menu_action(&"restart_confirm")
			check(b._packing_direct and not b._packing_board.first_arrival_active, "P04 restart keeps direct origin")
		b.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
		if not check(await until(func(): return b.requested), path + ": loading starts behind cover"):
			b.release_batch = true
			check(await AudioSupport.free_and_wait(b), path + ": release after missing request")
			continue
		for frame in 8:
			await process_frame
			check(b._wechat_is_travelling() and b._wechat_transition.modulate.a == 1.0
				and not b._return_active and not is_instance_valid(b._home.motion) and b._home._settings_hit.disabled,
				"pending target remains fully covered and blocked")
		if path == "retired":
			b._direct_request_id += 1
		elif path == "reduced":
			b.complete_delayed_call()
			check(await until(func(): return is_instance_valid(b._home.motion) and not b._wechat_is_travelling())
				and b._return_time == 0.0, "reduction waits for actual Home without camera movement")
		elif not timeout:
			b.complete_delayed_call()
			check(await until(func(): return b._return_active and is_instance_valid(b._home.motion)),
				"delayed attachment starts exactly one reveal")
		if not check(await until(func(): return not b._wechat_is_travelling() and not b._return_locked),
			path + ": bounded wait releases input"):
			b.release_batch = true
			check(await AudioSupport.free_and_wait(b), "delayed fixture releases audio after timeout")
			continue
		if b.stalled:
			check(b.started_frame >= 0 and b.blocked_frame >= b.started_frame and b.finished_frame < 0,
				path + ": original batch is still blocked before release")
			check(b.static_home_ready(), path + ": fallback exposes interactive static Home")
			var released := Engine.get_process_frames()
			b.release_batch = true
			# Invalidation already cleared the global loading flag while this call was suspended.
			var completed := await until(func(): return b.finished_frame >= 0)
			print("MAE-84 ", path, " start=", b.started_frame, " blocked=", b.blocked_frame,
				" released=", released, " finished=", b.finished_frame, " attached=", b.attached,
				" replayed=", b.replayed, " static_home_ready=", b.static_home_ready())
			if check(completed and b.finished_frame >= released, path + ": expired producer must return before deadline"):
				check(not b.attached and not b.replayed and b.static_home_ready(),
					path + ": expired batch cannot attach or replay")
		else:
			check(b._home.station_tag_text(&"packing") == "续玩第 4 关", "first stable Home shows verified P04")
			var tag: Vector2 = b._home.get_global_transform() * b._home.station_tag_bounds(&"packing").get_center()
			_touch(root, tag, true)
			_touch(root, tag, false)
			check(await until_route(b, &"packing") != null and not b._onboarding.station_entered, "first tap on continuation opens only map")
		print("S3 delayed return case=", path, " camera=", b._return_time)
		check(await AudioSupport.free_and_wait(b), "delayed fixture releases audio")


func _check_real_plate_matrix() -> void:
	var home_input := preload("res://tests/home_interaction_test.gd")
	var base := ProjectSettings.globalize_path("user://plate-matrix")
	for dims: Vector2i in [Vector2i(320, 568), Vector2i(390, 844)]:
		for reduced: bool in [false, true]:
			var view := SubViewport.new()
			view.size = dims
			view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
			root.add_child(view)

			# 1) Clean cold direct P01 with real boot plate and formal stripped loading.tscn
			var f_clean := base.path_join("clean-%d-%s" % [dims.x, str(reduced)])
			DirAccess.make_dir_recursive_absolute(f_clean)
			WechatPlatform._offline_mounted.clear()
			WechatPlatform._offline_failures.clear()
			var b := load("res://app/boot.tscn").instantiate() as Control
			_isolate_offline_boot(b, f_clean)
			b.reduced_motion = reduced
			view.add_child(b)
			check(b.get_node("Stage/Loading/Overlay/Surround").texture == null,
				"offline WeChat loading scene strips surround.png like prepare.mjs (%s reduced=%s)" % [dims, reduced])
			if not reduced:
				if not check(await until(func(): return b.phase_name() == "arriving" and b._wechat_plate.modulate.a < 1.0),
					"real plate starts direct fade"):
					return
				b.set_meta("pause_probe", true)
				b.notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
				var position: float = b._packing_board.first_arrival_time
				var alpha: float = b._wechat_plate.modulate.a
				for frame in 3:
					await process_frame
				check(position == b._packing_board.first_arrival_time and alpha == b._wechat_plate.modulate.a and not b._direct_playable,
					"real plate and lock stop together on focus loss")
				b.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
				b.remove_meta("pause_probe")
			if not check(await until(func(): return b.get("_direct_playable") == true),
				"real plate clean direct reaches playable P01 (%s reduced=%s)" % [dims, reduced]):
				return
			check(b.get("_wechat_plate") == null and not b._stage.visible,
				"real plate is freed and stage hidden once P01 is playable (%s reduced=%s)" % [dims, reduced])
			var state = load("res://app/onboarding_state.gd").new(f_clean.path_join("onboarding.cfg"))
			check(state.direct_p01_shown, "real plate clean direct writes direct_p01_shown (%s reduced=%s)" % [dims, reduced])
			if not reduced:
				await _check_reveal(b, view, dims.x == 390)
			check(await AudioSupport.free_and_wait(b), "plate fixture releases mixer playbacks")

			# 2) Mount failure -> fallback bulkhead + repeated failure -> retry success with direct click
			var f_retry := base.path_join("retry-%d-%s" % [dims.x, str(reduced)])
			DirAccess.make_dir_recursive_absolute(f_retry)
			WechatPlatform._offline_mounted.clear()
			WechatPlatform._offline_failures.assign(["packing-board"])
			b = load("res://app/boot.tscn").instantiate() as Control
			_isolate_offline_boot(b, f_retry)
			b.reduced_motion = reduced
			view.add_child(b)
			var recorded := [0]
			b.onboarding_fact_recorded.connect(func(fact: StringName, _saved: bool):
				if fact == &"direct_p01_shown":
					recorded[0] += 1)
			if not check(await until(func(): return b.phase_name() == "failed"),
				"real plate mount failure opens failure UI (%s reduced=%s)" % [dims, reduced]):
				return
			check(is_instance_valid(b.get("_wechat_plate")) and not b._wechat_plate.visible,
				"real plate hides on first failure (%s reduced=%s)" % [dims, reduced])
			check(b._loading._fallback_bulkhead == true,
				"stripped WeChat failure UI activates dark bulkhead backing (%s reduced=%s)" % [dims, reduced])
			check(not FileAccess.file_exists(f_retry.path_join("onboarding.cfg")),
				"real plate failure writes no fact (%s reduced=%s)" % [dims, reduced])
			var retry_btn: Button = b.get_node("Stage/Loading/Overlay/Retry")
			var home_btn: Button = b.get_node("Stage/Loading/Overlay/Home")
			check(retry_btn.get_global_rect().size.y >= 44.0 and home_btn.get_global_rect().size.y >= 44.0,
				"real plate failure buttons >=44px (%s reduced=%s)" % [dims, reduced])
			home_input.mouse(view, retry_btn.get_global_rect().get_center(), true)
			home_input.mouse(view, retry_btn.get_global_rect().get_center(), false)
			if not check(await until(func(): return b.phase_name() == "failed"),
				"real plate repeated failure returns cleanly to failure UI (%s reduced=%s)" % [dims, reduced]):
				return
			check(is_instance_valid(b.get("_wechat_plate")) and not b._wechat_plate.visible,
				"real plate stays hidden after repeated failure (%s reduced=%s)" % [dims, reduced])
			WechatPlatform._offline_failures.clear()
			home_input.mouse(view, retry_btn.get_global_rect().get_center(), true)
			home_input.mouse(view, retry_btn.get_global_rect().get_center(), false)
			if not check(await until(func(): return b.get("_direct_playable") == true),
				"real plate retry reaches playable P01 (%s reduced=%s)" % [dims, reduced]):
				return
			check(b.get("_wechat_plate") == null and not b._stage.visible and recorded[0] == 1,
				"real plate is released and direct_p01_shown recorded once after retry (%s reduced=%s)" % [dims, reduced])
			check(await AudioSupport.free_and_wait(b), "plate fixture releases mixer playbacks")

			# 3) Mount failure -> direct Home button click opens Home without writing fact
			var f_home_btn := base.path_join("home-btn-%d-%s" % [dims.x, str(reduced)])
			DirAccess.make_dir_recursive_absolute(f_home_btn)
			WechatPlatform._offline_mounted.clear()
			WechatPlatform._offline_failures.assign(["packing-board"])
			b = load("res://app/boot.tscn").instantiate() as Control
			_isolate_offline_boot(b, f_home_btn)
			b.reduced_motion = reduced
			view.add_child(b)
			if not check(await until(func(): return b.phase_name() == "failed"),
				"real plate Home-button failure opens failure UI (%s reduced=%s)" % [dims, reduced]):
				return
			var home_btn2: Button = b.get_node("Stage/Loading/Overlay/Home")
			home_input.mouse(view, home_btn2.get_global_rect().get_center(), true)
			home_input.mouse(view, home_btn2.get_global_rect().get_center(), false)
			if not check(await until(func(): return b.get_node_or_null("Stage/Home") != null and b.get_node("Stage/Home").is_visible_in_tree() and is_instance_valid(b._home.motion) and not b._wechat_motion_loading),
				"real plate Home button click opens Home (%s reduced=%s)" % [dims, reduced]):
				return
			check(b.get("_wechat_plate") == null and not FileAccess.file_exists(f_home_btn.path_join("onboarding.cfg")),
				"real plate Home button releases plate and writes no fact (%s reduced=%s)" % [dims, reduced])
			check(await AudioSupport.free_and_wait(b), "plate fixture releases mixer playbacks")

			# 4) Delayed mount -> system Back cancel -> late mount cannot steal Home
			var f_home := base.path_join("home-%d-%s" % [dims.x, str(reduced)])
			DirAccess.make_dir_recursive_absolute(f_home)
			WechatPlatform._offline_mounted.clear()
			WechatPlatform._offline_failures.clear()
			WechatPlatform._offline_delay_frames = 10
			b = load("res://app/boot.tscn").instantiate() as Control
			_isolate_offline_boot(b, f_home)
			b.reduced_motion = reduced
			view.add_child(b)
			if not check(await until(func(): return b.get("_direct_preparing") == true),
				"real plate delayed mount enters direct preparing (%s reduced=%s)" % [dims, reduced]):
				return
			b.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
			if not check(await until(func(): return b.get_node_or_null("Stage/Home") != null and b.get_node("Stage/Home").is_visible_in_tree() and is_instance_valid(b._home.motion) and not b._wechat_motion_loading),
				"real plate cancel during delayed mount reaches Home (%s reduced=%s)" % [dims, reduced]):
				return
			for _f in 14:
				await process_frame
			check(b.get("_wechat_plate") == null and b.get_node("Stage/Home").is_visible_in_tree()
				and not b.get("_on_packing") and not FileAccess.file_exists(f_home.path_join("onboarding.cfg")),
				"real plate late mount cannot occlude or steal Home (%s reduced=%s)" % [dims, reduced])
			check(await AudioSupport.free_and_wait(b), "plate fixture releases mixer playbacks")
			view.queue_free()
			await process_frame


func until_route(boot: Control, station: StringName) -> Control:
	var ready := await until(func():
		var route: Control = boot.get("_packing_route") if station == &"packing" else boot.get("_station_route")
		return route != null and route.is_visible_in_tree() and not boot._wechat_is_travelling())
	if not ready:
		return null
	return boot.get("_packing_route") if station == &"packing" else boot.get("_station_route")


func playable_station(boot: Control, station: StringName) -> bool:
	match station:
		&"packing": return boot.get("_packing_board") != null and boot._packing_board.visible and boot._packing_board._active
		&"signal": return boot.get("_signal_board") != null and boot._signal_board.visible and boot._signal_board._active
		&"chart": return boot.get("_chart_board") != null and boot._chart_board.visible and boot._chart_board._active
		&"convoy": return boot.get("_convoy_board") != null and boot._convoy_board.visible and boot._convoy_board._active
	return false
