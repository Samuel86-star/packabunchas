extends SceneTree

const BootScene := preload("res://app/boot.tscn")
const HomeInput := preload("res://tests/home_interaction_test.gd")
const JourneyFixture := preload("res://tests/home_journey_boot_test.gd")


class RetryBoot:
	extends "res://app/boot.gd"
	var failures_remaining := 1
	var attempts := 0

	func _configure_onboarding() -> void:
		super._configure_onboarding()
		attempts = 0
		if _onboarding != null:
			_onboarding.replace_hook = _replace_with_retry

	func _replace_with_retry(source: String, destination: String) -> Error:
		attempts += 1
		if attempts <= failures_remaining:
			return ERR_CANT_CREATE
		return WechatPlatform.rename(source, destination, true)


class FaultBoot:
	extends "res://app/boot.gd"
	var fault_mode := ""
	var fault_delay := 0
	var fault_started := false
	var fail_station_selection := false

	func _enter_station(route: StringName, progress_prepared := false) -> bool:
		if fail_station_selection:
			return false
		return super._enter_station(route, progress_prepared)

	func _show_packing_board(id: int, replay: bool, continuing := false) -> void:
		if _packing_direct and not fault_mode.is_empty():
			fault_started = true
			for frame in fault_delay:
				await get_tree().process_frame
			if fault_mode in ["fail", "delay-fail"]:
				return
			if fault_mode == "delay-success":
				await super._show_packing_board(id, replay, continuing)
				return
		await super._show_packing_board(id, replay, continuing)

var failures: Array[String] = []
var fixture_root := ""
var _suite: DirAccess
var _claimed: Dictionary[String, String] = {}


func _initialize() -> void:
	_suite = DirAccess.create_temp("packabunchas-onboarding-boot", true)
	if _suite == null:
		printerr("Could not create a private Boot test directory")
		quit(1)
		return
	fixture_root = _suite.get_current_dir().path_join("cases")
	call_deferred("_run")


func check(value: bool, message: String) -> void:
	if not value:
		failures.append(message)
		printerr("FAIL: " + message)


func until(condition: Callable, milliseconds := 6000) -> bool:
	var deadline := Time.get_ticks_msec() + milliseconds
	while not condition.call() and Time.get_ticks_msec() < deadline:
		await process_frame
	return condition.call()


func isolate(boot: Control, folder: String) -> void:
	JourneyFixture.use_fixture(boot, folder)
	boot.preferences_path = folder.path_join("preferences.cfg")
	boot.chart_save_dir = folder.path_join("star-chart-puzzle")
	boot.bridge_save_path = folder.path_join("bridge-workshop")
	boot.convoy_save_path = folder.path_join("starport-convoy")
	if boot.get("onboarding_history_root") != null:
		boot.set("onboarding_history_root", folder)
	if boot.get("onboarding_save_path") != null:
		boot.set("onboarding_save_path", folder.path_join("onboarding.cfg"))


func open_boot(view: Viewport, folder: String, reduced := true, create := true) -> Control:
	DirAccess.make_dir_recursive_absolute(folder)
	var boot := BootScene.instantiate()
	isolate(boot, folder)
	if not create:
		_remove(folder)
	boot.reduced_motion = reduced
	view.add_child(boot)
	return boot


func open_fault_boot(view: Viewport, folder: String, mode: String, delay := 0) -> Control:
	DirAccess.make_dir_recursive_absolute(folder)
	var boot := BootScene.instantiate()
	boot.set_script(FaultBoot)
	isolate(boot, folder)
	boot.reduced_motion = true
	boot.fault_mode = mode
	boot.fault_delay = delay
	view.add_child(boot)
	return boot


func open_retry_boot(view: Viewport, folder: String, failures: int) -> Control:
	DirAccess.make_dir_recursive_absolute(folder)
	var boot := BootScene.instantiate()
	boot.set_script(RetryBoot)
	isolate(boot, folder)
	boot.reduced_motion = true
	boot.failures_remaining = failures
	view.add_child(boot)
	return boot


func _run() -> void:
	if not _claim_save_fixture(fixture_root, str(Time.get_ticks_usec())):
		printerr("Could not claim private Boot cases")
		quit(1)
		return
	var view := SubViewport.new()
	view.size = Vector2i(390, 844)
	root.add_child(view)
	await loading_failure_contract(view)
	await history_boot_protection(view)
	await empty_direct_and_return(view)
	await unplayed_system_exit(view)
	await continuous_direct_to_p04(view)
	await continuous_direct_to_p04(view, false)
	await continuous_p04_system_exit(view)
	await direct_final_level(view)
	await direct_final_level(view, false)
	await direct_final_level(view, false, true)
	await first_level_failures(view)
	await production_write_retries(view)
	await autonomous_station_facts(view)
	await focus_and_touch_recovery(view)
	await map_origin_still_returns_to_map(view)
	await r201_failure_ui_and_touch_targets()
	await r203_unlistable_boot_protection(view)
	await r204_direct_arrival_backdrop_guard()
	await r205_foldable_unfold_recovery()
	await arrival_interruptions(view)
	await r206_go_back_policy_matrix(view)
	await r2_round2_interrupted_press_protection()
	await r3_touch_ownership_matrix()
	await r2_round2_wechat_save_consistency()
	view.queue_free()
	await process_frame
	await create_timer(0.2).timeout
	check(_release_suite(), "Boot suite cleaned only confirmed directories")
	for failure in failures:
		print("FAIL: ", failure)
	print("ONBOARDING_BOOT_TEST failures=", failures.size())
	quit(0 if failures.is_empty() else 1)


func loading_failure_contract(view: Viewport) -> void:
	var loading := load("res://scenes/loading/loading.tscn").instantiate() as Control
	view.add_child(loading)
	check(loading.has_method("show_first_level_failure") and loading.has_signal("home_requested"),
		"first-level failure exposes retry and safe Home choices")
	if loading.has_method("show_first_level_failure"):
		loading.show_first_level_failure()
		var status := loading.get_node("Overlay/Status") as Label
		var retry := loading.get_node("Overlay/Retry") as Button
		var home := loading.get_node_or_null("Overlay/Home") as Button
		check(status.text == "首关暂未载入", "first-level failure uses dedicated title: %s" % status.text)
		check(retry.visible and not retry.disabled and home != null and home.visible and not home.disabled,
			"both first-level failure actions are visible and enabled")
		check(not retry.get_global_rect().intersects(home.get_global_rect()) if home != null else false,
			"first-level failure actions keep separate hit areas")
		loading.show_failure()
		check(status.text == "船坞暂未载入" and not home.visible and home.disabled,
			"general/save-restore failure retains dock title without a Home bypass")
	loading.queue_free()
	await process_frame


func history_boot_protection(view: Viewport) -> void:
	var folder := fixture_root.path_join("blocked-root")
	var boot := await open_boot(view, folder, true, false)
	check(await until(func(): return boot.phase_name() == "failed"), "unreadable save root keeps Boot in safe failure")
	check(boot.get("_resources").is_empty() and not FileAccess.file_exists(folder.path_join("onboarding.cfg")),
		"restore refusal neither loads a forced destination nor writes facts")
	DirAccess.make_dir_recursive_absolute(folder)
	boot.retry()
	check(await until(func(): return boot.get("_direct_playable") == true), "readable empty root retry reaches direct P01")
	boot.queue_free()
	await process_frame

	folder = fixture_root.path_join("preferences-only")
	DirAccess.make_dir_recursive_absolute(folder)
	var preferences := ConfigFile.new()
	preferences.set_value("preferences", "music", true)
	preferences.set_value("preferences", "sound", true)
	preferences.set_value("preferences", "reduced_motion", false)
	preferences.save(folder.path_join("preferences.cfg"))
	boot = await open_boot(view, folder)
	check(await until(func(): return boot.get("_direct_playable") == true), "valid preferences alone still direct to P01")
	boot.queue_free()
	await process_frame

	for sample: String in ["onboarding.cfg", "packing-v2.cfg.recovery.2.confirmed", "packing-p01.cfg", "preferences.cfg"]:
		folder = fixture_root.path_join("protected-" + sample.replace("/", "-"))
		DirAccess.make_dir_recursive_absolute(folder)
		var path := folder.path_join(sample)
		var original := PackedByteArray([0, 3, 1, 255, 17])
		if sample == "preferences.cfg":
			original = "[preferences]\nmusic=\"not-a-bool\"\n".to_utf8_buffer()
		var file := FileAccess.open(path, FileAccess.WRITE)
		file.store_buffer(original)
		file.close()
		boot = await open_boot(view, folder)
		check(await until(func(): return boot.phase_name() == "home" and boot.get_node_or_null("Stage/Home") != null),
			"invalid or historical sample forces Home: " + sample)
		check(FileAccess.get_file_as_bytes(path) == original, "Boot preserves original bytes: " + sample)
		check(not FileAccess.file_exists(folder.path_join("onboarding.cfg")) or sample == "onboarding.cfg",
			"historical sample does not fabricate a new fact file: " + sample)
		boot.queue_free()
		await process_frame


func empty_direct_and_return(view: Viewport) -> void:
	var folder := fixture_root.path_join("empty")
	var boot := await open_boot(view, folder)
	var home_frames := [0]
	var observe := func():
		var home := boot.get_node_or_null("Stage/Home") as Control
		if home != null and home.is_visible_in_tree():
			home_frames[0] += 1
	process_frame.connect(observe)
	boot.tree_exiting.connect(func(): process_frame.disconnect(observe))
	var settled := await until(func():
		return boot.get("_direct_playable") == true or (boot.phase_name() == "home" and boot.get_node_or_null("Stage/Home") != null))
	check(settled, "empty save reaches a settled first page")
	var board := boot.get_node_or_null("PackingBoard") as Control
	check(board != null and board.is_visible_in_tree() and board._active and int(board.attempt.level.id) == 1,
		"first playable page is the formal active P01 board")
	check(boot.get("_packing_route") == null, "direct P01 never creates a hidden map")
	check(home_frames[0] == 0, "direct P01 never flashes Home")
	if board == null:
		boot.queue_free()
		await process_frame
		return
	check(FileAccess.file_exists(folder.path_join("onboarding.cfg")), "playable P01 persists the direct-shown fact")
	var before_history: int = board.attempt.history.size()
	var origin: Vector2 = board.piece_bounds(0).get_center()
	var target: Vector2 = (board.cell_center(Vector2i.ZERO) + board.cell_center(Vector2i.ONE)) * 0.5
	HomeInput.mouse(view, origin, true)
	var motion := InputEventMouseMotion.new()
	motion.position = target
	motion.button_mask = MOUSE_BUTTON_MASK_LEFT
	view.push_input(motion, true)
	HomeInput.mouse(view, target, false)
	check(board.attempt.history.size() == before_history + 1 and board.attempt.placed_count() == 1,
		"first real pointer drag succeeds without an extra click")
	var back := board.get_node("Back") as Button
	HomeInput.mouse(view, back.get_global_rect().get_center(), true)
	HomeInput.mouse(view, back.get_global_rect().get_center(), false)
	check(await until(func(): return boot.get_node_or_null("Stage/Home") != null and boot.get_node("Stage/Home").is_visible_in_tree()),
		"direct P01 Back returns straight to Home")
	check(boot.get("_packing_route") == null, "direct return does not create or reveal a map")
	var home := boot.get_node_or_null("Stage/Home") as Control
	if home != null:
		check(home.station_tag_text(&"packing").is_empty(), "unfinished direct play creates no false continuation")
	boot.queue_free()
	await process_frame

	boot = await open_boot(view, folder)
	check(await until(func(): return boot.phase_name() == "home" and boot.get_node_or_null("Stage/Home") != null),
		"second cold Boot with direct-shown evidence opens Home")
	check(boot.get_node_or_null("PackingBoard") == null, "second cold Boot does not force P01 again")
	boot.queue_free()
	await process_frame


func unplayed_system_exit(view: Viewport) -> void:
	var folder := fixture_root.path_join("unplayed")
	var boot := await open_boot(view, folder)
	check(await until(func(): return boot.get("_direct_playable") == true), "unplayed fixture reaches P01")
	boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
	check(await until(func(): return boot.get_node_or_null("Stage/Home") != null and boot.get_node("Stage/Home").is_visible_in_tree()),
		"P01 system Back exits directly to Home without a move")
	var home := boot.get_node_or_null("Stage/Home") as Control
	if home != null:
		check(home.station_tag_text(&"packing").is_empty(), "unplayed exit has no continuation badge")
	boot.queue_free()
	await process_frame
	boot = await open_boot(view, folder)
	check(await until(func(): return boot.phase_name() == "home" and boot.get_node_or_null("Stage/Home") != null),
		"unplayed direct-shown fact sends the next cold start to Home")
	boot.queue_free()
	await process_frame


func continuous_direct_to_p04(view: Viewport, reduced := true) -> void:
	var folder := fixture_root.path_join("continuous-" + str(reduced))
	var boot := await open_boot(view, folder, reduced)
	check(await until(func(): return boot.get("_direct_playable") == true), "continuous chain reaches playable P01")
	for id in range(1, 4):
		var board := boot.get_node_or_null("PackingBoard") as Control
		if board == null:
			check(false, "continuous chain retains board at P%02d" % id)
			break
		check(boot.get("_packing_route") == null and boot.get("_packing_direct") == true,
			"continuation keeps direct source without a map at P%02d" % id)
		check(board._direct_dock and not boot._direct_dock_cue_shown, "Dock is visible before the first cue")
		if id == 1:
			check(board._p01_rotation_hidden(), "direct P01 hides the single-piece rotation entry")
		elif id == 2:
			check(not board._p01_rotation_hidden(), "direct P02 retains single-piece rotation")
			boot._open_packing_menu()
			boot._game_menu_action(&"rules")
			check(boot.get("_station_guide") != null and boot._station_guide.visible,
				"P02 rules open without creating or mounting a hidden map instance")
			boot._dismiss_panel()
		elif id == 3:
			check(board.get_node("TurnLeft").is_visible_in_tree(), "direct P03 retains cabin rotation")
		for step: Dictionary in preload("res://tests/ch1_fixtures.gd").audit("packing", id).witness:
			check(preload("res://tests/packing_test_support.gd").apply(board.attempt, step, board),
				"direct witness applies at P%02d" % id)
		check(board.attempt.persisted_clear, "direct P%02d clear is durable" % id)
		board._takeoff_motion.advance(20.0)
		check(await until(func(): return int(boot._packing_attempt.level.id) == id + 1 and not boot._packing_continuing),
			"takeoff continues directly to P%02d" % (id + 1))
	var fourth := boot.get_node_or_null("PackingBoard") as Control
	if fourth != null:
		check(fourth._direct_dock and not boot._direct_dock_cue_shown, "P04 entry alone does not spend the cue")
		fourth._advance_dock_cue(0.81)
		await process_frame
		RenderingServer.force_draw(false)
		check(fourth._dock_cue_left > 0.0 and boot._direct_dock_cue_shown, "First-clear P03 schedules the one visible P04 cue")
		boot._open_packing_menu()
		check(fourth._dock_cue_left <= 0.0, "Menu covers no lingering cue")
		boot._game_menu_action(&"restart")
		boot._game_menu_action(&"restart_confirm")
		check(fourth._direct_dock and fourth._dock_cue_spent, "Restart retains the dock and the chain-wide limit")
		check(fourth.attempt.history.is_empty() and boot.get("_packing_direct") == true and boot.get("_packing_route") == null,
			"restart preserves direct origin and the formal P04 board")
		var back := fourth.get_node("Back") as Button
		HomeInput.mouse(view, back.get_global_rect().get_center(), true)
		HomeInput.mouse(view, back.get_global_rect().get_center(), false)
		check(await until(func(): return boot.get_node_or_null("Stage/Home") != null and boot.get_node("Stage/Home").is_visible_in_tree()),
			"P04 direct-chain Back returns Home")
		var home := boot.get_node_or_null("Stage/Home") as Control
		if home != null:
			check(home.station_tag_text(&"packing") == "续玩第 4 关", "P04 return immediately shows verified continuation")
			check(boot._return_active != reduced, "P04 manual return follows motion preference")
			check(await until(func(): return not boot._return_locked), "P04 return releases input")
	var state = load("res://app/onboarding_state.gd").new(folder.path_join("onboarding.cfg"))
	check(state.direct_p01_shown and not state.station_entered, "direct continuation never impersonates autonomous station selection")
	boot.queue_free()
	await process_frame
	boot = await open_boot(view, folder)
	check(await until(func(): return boot.get_node_or_null("Stage/Home") != null and boot.get("_journey_summaries").has(&"packing")),
		"continuous chain cold reopens Home")
	var cold_home := boot.get_node_or_null("Stage/Home") as Control
	if cold_home != null:
		check(cold_home.station_tag_text(&"packing") == "续玩第 4 关", "cold restart preserves verified P04 continuation")
	boot.queue_free()
	await process_frame


func first_level_failures(view: Viewport) -> void:
	var folder := fixture_root.path_join("failure-retry")
	var boot := await open_fault_boot(view, folder, "fail")
	check(await until(func(): return boot.phase_name() == "failed"), "first-level failure reaches bounded failure UI")
	var loading := boot.get_node_or_null("Stage/Loading") as Control
	if loading != null:
		var retry := loading.get_node("Overlay/Retry") as Button
		var home := loading.get_node("Overlay/Home") as Button
		check(retry.visible and not retry.disabled and home.visible and not home.disabled,
			"failed first level offers retry and Home")
		check(not FileAccess.file_exists(folder.path_join("onboarding.cfg")), "failed P01 is never marked shown")
		boot.fault_mode = ""
		HomeInput.mouse(view, retry.get_global_rect().get_center(), true)
		HomeInput.mouse(view, retry.get_global_rect().get_center(), false)
		check(await until(func(): return boot.get("_direct_playable") == true), "first-level retry reaches real playable P01")
		var request: int = boot.get("_direct_request_id")
		boot.retry()
		check(boot.get("_direct_request_id") == request, "duplicate retry cannot create another request")
	boot.queue_free()
	await process_frame

	folder = fixture_root.path_join("timeout-race")
	boot = await open_fault_boot(view, folder, "delay-fail", 8)
	check(await until(func(): return boot.fault_started), "timeout fixture has a real pending first-level request")
	boot._process(11.0)
	check(boot.phase_name() == "failed", "foreground first-level timeout opens failure UI")
	boot.fault_mode = ""
	boot.retry()
	check(await until(func(): return boot.get("_direct_playable") == true), "retry succeeds while old timed-out request is still pending")
	for frame in 12:
		await process_frame
	check(boot.get("_direct_playable") == true and boot.phase_name() == "home" and boot._packing_board._active,
		"late failure cannot replace the successful retry")
	boot.queue_free()
	await process_frame

	folder = fixture_root.path_join("cancel-late-success")
	boot = await open_fault_boot(view, folder, "delay-success", 8)
	check(await until(func(): return boot.fault_started), "cancel fixture has a real pending first-level request")
	boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
	check(await until(func(): return boot.get_node_or_null("Stage/Home") != null and boot.get_node("Stage/Home").is_visible_in_tree()),
		"cancelling first-level loading reaches safe Home")
	for frame in 14:
		await process_frame
	check(boot.get_node("Stage/Home").is_visible_in_tree() and not boot.get("_on_packing") and not FileAccess.file_exists(folder.path_join("onboarding.cfg")),
		"late success cannot steal Home, input or the direct-shown fact")
	boot.queue_free()
	await process_frame

	folder = fixture_root.path_join("failure-home-cold")
	boot = await open_fault_boot(view, folder, "fail")
	check(await until(func(): return boot.phase_name() == "failed"), "safe-Home fixture fails before P01 is shown")
	loading = boot.get_node_or_null("Stage/Loading") as Control
	if loading != null:
		var home := loading.get_node("Overlay/Home") as Button
		HomeInput.mouse(view, home.get_global_rect().get_center(), true)
		HomeInput.mouse(view, home.get_global_rect().get_center(), false)
		check(await until(func(): return boot.get_node_or_null("Stage/Home") != null and boot.get_node("Stage/Home").is_visible_in_tree()),
			"failure Home button reaches real Home")
		check(not FileAccess.file_exists(folder.path_join("onboarding.cfg")), "failure Home writes no first-visit fact")
	boot.queue_free()
	await process_frame
	boot = await open_boot(view, folder)
	check(await until(func(): return boot.get("_direct_playable") == true),
		"unshown failure and safe Home permit direct retry on the next cold start")
	boot.queue_free()
	await process_frame


func production_write_retries(view: Viewport) -> void:
	var folder := fixture_root.path_join("direct-write-retry")
	var boot := await open_retry_boot(view, folder, 1)
	check(await until(func(): return boot.get("_direct_playable") == true), "direct write-failure fixture reaches playable P01")
	check(boot.attempts == 1 and not boot._onboarding.persisted_direct_p01_shown,
		"first direct fact write fails without changing disk truth")
	check(await until(func(): return boot._onboarding.persisted_direct_p01_shown and boot.attempts == 2),
		"production retries the failed direct fact once and persists it")
	boot.queue_free()
	await process_frame

	folder = fixture_root.path_join("bounded-write-refusal")
	boot = await open_retry_boot(view, folder, 99)
	check(await until(func(): return boot.get("_direct_playable") == true), "bounded-refusal fixture reaches playable P01")
	check(await until(func(): return boot.attempts == 4 and boot.get("_onboarding_retry_left") == 0, 3000),
		"persistent refusal completes the initial write and exactly three retries")
	check(not boot._onboarding.persisted_direct_p01_shown and boot._onboarding.direct_p01_shown,
		"persistent refusal preserves only session truth")
	check(not boot._onboarding.last_error.is_empty(), "persistent refusal leaves an observable error")
	boot.queue_free()
	await process_frame

	folder = fixture_root.path_join("station-write-retry")
	DirAccess.make_dir_recursive_absolute(folder)
	var state := ConfigFile.new()
	state.set_value("onboarding", "record", {"version": 1, "direct_p01_shown": true, "station_entered": false})
	state.save(folder.path_join("onboarding.cfg"))
	boot = await open_retry_boot(view, folder, 1)
	check(await until(func(): return boot.get_node_or_null("Stage/Home") != null and boot._journey_summaries.size() == 5),
		"station write-failure fixture reaches Home")
	JourneyFixture.enter_station_fixture(boot, view, &"packing")
	var route: Control = await until_route(boot, &"packing")
	if route != null:
		route.level_requested.emit(1)
		check(await until(func(): return boot._onboarding.persisted_station_entered and boot.attempts == 2),
			"production retries the autonomous-station fact and preserves direct-shown")
		check(boot._onboarding.direct_p01_shown and boot._onboarding.station_entered,
			"retry merges both facts without regression")
	boot.queue_free()
	await process_frame


func home_after_failure(view: Viewport, folder: String) -> Control:
	var boot := await open_fault_boot(view, folder, "fail")
	check(await until(func(): return boot.phase_name() == "failed"), "station-choice fixture fails before P01")
	var loading := boot.get_node_or_null("Stage/Loading") as Control
	if loading != null:
		var home := loading.get_node("Overlay/Home") as Button
		HomeInput.mouse(view, home.get_global_rect().get_center(), true)
		HomeInput.mouse(view, home.get_global_rect().get_center(), false)
	check(await until(func(): return boot.get_node_or_null("Stage/Home") != null and boot.get("_journey_summaries").size() == 5),
		"station-choice fixture reaches static Home without facts")
	return boot


func autonomous_station_facts(view: Viewport) -> void:
	var folder := fixture_root.path_join("map-only")
	var boot := await home_after_failure(view, folder)
	JourneyFixture.enter_station_fixture(boot, view, &"packing")
	check(await until(func(): return boot.get("_packing_route") != null and boot._route_transition == null), "map-only fixture opens packing map")
	boot._leave_active_route()
	check(await until(func(): return boot.get_node("Stage/Home").is_visible_in_tree()), "map-only fixture returns Home")
	check(not FileAccess.file_exists(folder.path_join("onboarding.cfg")), "looking at a map records neither fact")
	boot.queue_free()
	await process_frame
	boot = await open_boot(view, folder)
	check(await until(func(): return boot.get("_direct_playable") == true), "map-only visit still permits direct P01 next cold start")
	boot.queue_free()
	await process_frame

	folder = fixture_root.path_join("station-failure")
	boot = await open_fault_boot(view, folder, "fail")
	check(await until(func(): return boot.phase_name() == "failed"), "station-failure fixture fails before P01")
	boot._return_direct_failure_home()
	check(await until(func(): return boot.get("_journey_summaries").size() == 5), "station-failure fixture reaches Home")
	boot.fail_station_selection = true
	JourneyFixture.enter_station_fixture(boot, view, &"chart")
	check(await until(func(): return boot._modal_open), "failed station selection restores an observable Home notice")
	check(boot.get("_station_route") == null and not FileAccess.file_exists(folder.path_join("onboarding.cfg")),
		"failed station selection creates no map or success fact")
	boot.queue_free()
	await process_frame
	boot = await open_boot(view, folder)
	check(await until(func(): return boot.get("_direct_playable") == true), "failed station selection permits direct retry next cold start")
	boot.queue_free()
	await process_frame

	for station: StringName in [&"packing", &"signal", &"chart", &"convoy"]:
		folder = fixture_root.path_join("station-" + str(station))
		boot = await home_after_failure(view, folder)
		JourneyFixture.enter_station_fixture(boot, view, station)
		var route: Control = await until_route(boot, station)
		if route == null:
			check(false, "station map opens before autonomous fact: " + str(station))
			boot.queue_free()
			await process_frame
			continue
		route.level_requested.emit(1)
		var state_path := folder.path_join("onboarding.cfg")
		check(await until(func():
			if not FileAccess.file_exists(state_path):
				return false
			var state = load("res://app/onboarding_state.gd").new(state_path)
			return state.station_entered), "real playable station records autonomous fact: " + str(station))
		var state = load("res://app/onboarding_state.gd").new(state_path)
		check(not state.direct_p01_shown and state.station_entered, "autonomous fact stays independent of direct P01: " + str(station))
		check(not FileAccess.file_exists(folder.path_join("home-journey.cfg")), "unfinished station visit creates no progress index: " + str(station))
		boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
		boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
		check(await until(func(): return boot.get_node("Stage/Home").is_visible_in_tree()), "unfinished station visit exits safely: " + str(station))
		boot.queue_free()
		await process_frame
		boot = await open_boot(view, folder)
		check(await until(func(): return boot.get_node_or_null("Stage/Home") != null and boot.get_node("Stage/Home").is_visible_in_tree()),
			"autonomous fact alone sends next cold start to Home: " + str(station))
		check(boot.get("_packing_board") == null or not boot._packing_board.visible, "autonomous fact does not force P01: " + str(station))
		boot.queue_free()
		await process_frame


func until_route(boot: Control, station: StringName) -> Control:
	var ready := await until(func():
		var route: Control = boot.get("_packing_route") if station == &"packing" else boot.get("_station_route")
		return route != null and route.is_visible_in_tree() and boot._route_transition == null)
	if not ready:
		return null
	return boot.get("_packing_route") if station == &"packing" else boot.get("_station_route")


func focus_and_touch_recovery(view: Viewport) -> void:
	var folder := fixture_root.path_join("focus-recovery")
	var boot := await open_fault_boot(view, folder, "delay-success", 5)
	check(await until(func(): return boot.fault_started), "focus fixture has a pending first-level request")
	boot.notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
	boot._process(11.0)
	for frame in 8:
		await process_frame
	check(not FileAccess.file_exists(folder.path_join("onboarding.cfg")), "background completion never writes direct-shown")
	check(boot.phase_name() != "failed", "background time does not consume the foreground timeout")
	var board := boot.get_node_or_null("PackingBoard") as Control
	check(board != null and not board._active, "background-completed board cannot accept input")
	boot.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	check(await until(func(): return boot.get("_direct_playable") == true), "foreground resume makes P01 visible before marking")
	check(FileAccess.file_exists(folder.path_join("onboarding.cfg")) and board._active,
		"foreground visible and enabled P01 persists direct-shown")
	view.size = Vector2i(320, 568)
	await process_frame
	await process_frame
	var origin: Vector2 = board.piece_bounds(0).get_center()
	var target: Vector2 = (board.cell_center(Vector2i.ZERO) + board.cell_center(Vector2i.ONE)) * 0.5
	_touch(view, origin, 0, true)
	_drag(view, origin + Vector2.UP * 24, 0)
	boot.notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
	boot.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	_touch(view, origin, 1, true)
	_drag(view, target, 1)
	_touch(view, origin, 0, false)
	check(board.attempt.history.is_empty() and board._moving, "stale release cannot submit the recovered direct-board drag")
	_touch(view, target, 1, false)
	check(board.attempt.history.size() == 1 and board.attempt.placed_count() == 1,
		"current touch completes the first drag after resize and focus recovery")
	check(boot.get("_packing_direct") == true and boot.get("_packing_route") == null,
		"focus recovery and resize preserve direct source")
	boot.queue_free()
	await process_frame
	view.size = Vector2i(390, 844)


func _touch(view: Viewport, at: Vector2, id: int, pressed: bool) -> void:
	var event := InputEventScreenTouch.new()
	event.index = id
	event.position = at
	event.pressed = pressed
	view.push_input(event, true)


func _drag(view: Viewport, at: Vector2, id: int) -> void:
	var event := InputEventScreenDrag.new()
	event.index = id
	event.position = at
	view.push_input(event, true)


func continuous_p04_system_exit(view: Viewport) -> void:
	var folder := fixture_root.path_join("p04-system")
	var boot := await open_boot(view, folder)
	check(await until(func(): return boot.get("_direct_playable") == true), "P04 system-return chain reaches P01")
	for id in range(1, 4):
		var board := boot.get_node("PackingBoard") as Control
		if id == 2:
			var bounds: Rect2 = board.piece_bounds(0)
			var origin := bounds.position + bounds.size * 0.25
			var wall: Vector2 = board.cell_center(Vector2i(3, 2))
			for i in 3:
				_touch(view, origin, 0, true)
				_drag(view, wall, 0)
				_touch(view, wall, 0, false)
			board._advance_dock_cue(8.01)
			await process_frame
			RenderingServer.force_draw(false)
			check(boot._direct_dock_cue_shown and board._dock_cue_left > 0.0, "P02 fallback spends the direct-chain cue")
		for step: Dictionary in preload("res://tests/ch1_fixtures.gd").audit("packing", id).witness:
			check(preload("res://tests/packing_test_support.gd").apply(board.attempt, step, board),
				"P04 system-return witness applies at P%02d" % id)
		board._takeoff_motion.advance(20.0)
		check(await until(func(): return int(boot._packing_attempt.level.id) == id + 1 and not boot._packing_continuing),
			"P04 system-return chain advances from P%02d" % id)
	boot._packing_board._advance_dock_cue(0.81)
	check(boot._packing_board._dock_cue_spent and boot._packing_board._dock_cue_wait < 0.0
			and boot._packing_board._dock_cue_left <= 0.0, "P04 cannot repeat a cue already shown on P02")
	boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
	check(await until(func(): return boot.get_node_or_null("Stage/Home") != null and boot.get_node("Stage/Home").is_visible_in_tree()),
		"P04 system Back returns directly to Home")
	var home := boot.get_node_or_null("Stage/Home") as Control
	if home != null:
		check(home.station_tag_text(&"packing") == "续玩第 4 关", "P04 system Back keeps verified continuation")
	boot.queue_free()
	await process_frame


func direct_final_level(view: Viewport, reduced := true, manual := false) -> void:
	var folder := fixture_root.path_join("final-level-%s-%s" % [reduced, manual])
	var boot := await open_boot(view, folder, reduced)
	check(await until(func(): return boot.get("_direct_playable") == true), "final-level chain reaches P01")
	for id in range(1, 31):
		var board := boot.get_node_or_null("PackingBoard") as Control
		if board == null:
			check(false, "final-level chain retains board at P%02d" % id)
			break
		if id == 30 and manual:
			board.request_back()
			check(boot._return_active and boot._return_locked, "active P30 Back plays the first return")
			check(await until(func(): return not boot._return_active), "manual P30 return settles")
			break
		for step: Dictionary in preload("res://tests/ch1_fixtures.gd").audit("packing", id).witness:
			check(preload("res://tests/packing_test_support.gd").apply(board.attempt, step, board),
				"final-level chain applies P%02d" % id)
		check(board.attempt.persisted_clear, "final-level chain confirms P%02d" % id)
		if id == 2 and not reduced:
			board._completion_action()
		else:
			board._takeoff_motion.advance(20.0)
		if id < 30:
			check(await until(func(): return int(boot._packing_attempt.level.id) == id + 1 and not boot._packing_continuing),
				"final-level chain advances after P%02d" % id)
		else:
			check(await until(func(): return boot.get_node_or_null("Stage/Home") != null and boot.get_node("Stage/Home").is_visible_in_tree()),
				"direct final level returns Home instead of creating P31")
	var home := boot.get_node_or_null("Stage/Home") as Control
	if manual:
		check(home != null and home.station_tag_text(&"packing") == "续玩第 30 关", "manual P30 Back does not award completion")
	elif home != null:
		check(not boot._return_active and boot._return_time == 0.0, "natural P30 finish never plays the manual reveal")
		check(home.station_tag_text(&"packing") == "已通关" and not home.packing_recommended,
			"direct full completion shows the verified all-clear state")
	check(boot.get("_packing_route") == null, "direct full completion never creates a map")
	boot.queue_free()
	await process_frame


func map_origin_still_returns_to_map(view: Viewport) -> void:
	var folder := fixture_root.path_join("returning")
	DirAccess.make_dir_recursive_absolute(folder)
	var state := ConfigFile.new()
	state.set_value("onboarding", "record", {"version": 1, "direct_p01_shown": true, "station_entered": false})
	state.save(folder.path_join("onboarding.cfg"))
	var boot := await open_boot(view, folder)
	check(await until(func(): return boot.phase_name() == "home" and boot.get_node_or_null("Stage/Home") != null and boot.get("_journey_summaries").has(&"packing")),
		"returning player starts at Home")
	var home := boot.get_node_or_null("Stage/Home") as Control
	if home == null:
		boot.queue_free()
		await process_frame
		return
	check(home.recommendation_text() == "推荐" and home._station_hits[home.PACKING].accessibility_description == "推荐",
		"eligible packing recommendation uses only the short approved label: %s / %s" % [home.recommendation_text(), home._station_hits[home.PACKING].accessibility_description])
	JourneyFixture.enter_station_fixture(boot, view, &"packing")
	check(await until(func(): return boot.get("_packing_route") != null and boot._packing_route.is_visible_in_tree() and boot._route_transition == null),
		"Home selection opens the real packing map")
	var route := boot.get("_packing_route") as Control
	if route == null:
		boot.queue_free()
		await process_frame
		return
	route.level_requested.emit(1)
	var board := boot.get_node_or_null("PackingBoard") as Control
	check(board != null and board.visible, "map selection opens formal P01")
	if board != null:
		board.request_back()
		check(route.is_visible_in_tree() and not home.is_visible_in_tree(),
			"map-origin board Back returns to its map, not Home")
		route.back_requested.emit()
		check(await until(func(): return home.is_visible_in_tree()), "map Back then returns Home")
	boot.queue_free()
	await process_frame


func r201_failure_ui_and_touch_targets() -> void:
	for dims: Vector2i in [Vector2i(320, 568), Vector2i(390, 844)]:
		var v := SubViewport.new()
		v.size = dims
		root.add_child(v)
		var folder := fixture_root.path_join("r201-ui-%d" % dims.x)
		var boot := await open_fault_boot(v, folder, "fail")
		check(await until(func(): return boot.phase_name() == "failed"), "R2-01 UI reaches failure at %s" % dims)
		var loading := boot.get_node_or_null("Stage/Loading") as Control
		var status := loading.get_node("Overlay/Status") as Label
		var retry := loading.get_node("Overlay/Retry") as Button
		var home_btn := loading.get_node("Overlay/Home") as Button
		var retry_rect := retry.get_global_rect()
		var home_rect := home_btn.get_global_rect()
		check(status.text == "首关暂未载入", "R2-01 failure title at %s: %s" % [dims, status.text])
		check(retry_rect.size.y >= 44.0 and home_rect.size.y >= 44.0,
			"R2-01 buttons meet >=44px screen touch height at %s: retry=%.2f home=%.2f" % [dims, retry_rect.size.y, home_rect.size.y])
		check(home_rect.position.x - retry_rect.end.x >= 8.0,
			"R2-01 buttons keep >=8px spacing at %s" % dims)
		# Drag-out cancel on Retry and Home must not fire
		var req_before: int = boot.get("_direct_request_id")
		for btn_rect: Rect2 in [retry_rect, home_rect]:
			var start := btn_rect.get_center()
			var out := start + Vector2(0, 80)
			HomeInput.mouse(v, start, true)
			var mv := InputEventMouseMotion.new()
			mv.position = out
			mv.button_mask = MOUSE_BUTTON_MASK_LEFT
			v.push_input(mv, true)
			HomeInput.mouse(v, out, false)
			await process_frame
		check(boot.phase_name() == "failed" and boot.get("_direct_request_id") == req_before and boot.get_node_or_null("Stage/Home") == null,
			"R2-01 drag-out cancels both Retry and Home at %s" % dims)
		# Edge touch on Retry triggers retry once; rapid second tap does not duplicate
		boot.fault_mode = ""
		var retry_edge := Vector2(retry_rect.position.x + 4.0, retry_rect.end.y - 4.0)
		HomeInput.mouse(v, retry_edge, true)
		HomeInput.mouse(v, retry_edge, false)
		HomeInput.mouse(v, retry_rect.get_center(), true)
		HomeInput.mouse(v, retry_rect.get_center(), false)
		check(await until(func(): return boot.get("_direct_playable") == true), "R2-01 edge tap retries into playable P01 at %s" % dims)
		boot.queue_free()
		await process_frame

		# Edge touch on Home button returns to Home
		var folder2 := fixture_root.path_join("r201-home-%d" % dims.x)
		var boot2 := await open_fault_boot(v, folder2, "fail")
		check(await until(func(): return boot2.phase_name() == "failed"), "R2-01 Home-edge reaches failure at %s" % dims)
		var home_rect2: Rect2 = boot2.get_node("Stage/Loading/Overlay/Home").get_global_rect()
		var home_edge := Vector2(home_rect2.end.x - 4.0, home_rect2.position.y + 4.0)
		HomeInput.mouse(v, home_edge, true)
		HomeInput.mouse(v, home_edge, false)
		check(await until(func(): return boot2.get_node_or_null("Stage/Home") != null and boot2.get_node("Stage/Home").is_visible_in_tree()),
			"R2-01 Home edge tap opens Home at %s" % dims)
		boot2.queue_free()
		await process_frame
		v.queue_free()
		await process_frame


func r203_unlistable_boot_protection(view: Viewport) -> void:
	if not (OS.get_name() in ["macOS", "Linux"]):
		return
	for kind: String in ["root-0333", "chart-0111"]:
		var folder := fixture_root.path_join("r203-" + kind)
		DirAccess.make_dir_recursive_absolute(folder)
		var history_path := ""
		var lock_target := ""
		var mode := ""
		if kind == "root-0333":
			history_path = folder.path_join("packing-v2.cfg")
			lock_target = folder
			mode = "333"
		else:
			DirAccess.make_dir_recursive_absolute(folder.path_join("star-chart-puzzle"))
			history_path = folder.path_join("star-chart-puzzle/j1.cfg")
			lock_target = folder.path_join("star-chart-puzzle")
			mode = "111"
		var orig := PackedByteArray([91, 112, 114, 111, 103, 114, 101, 115, 115, 93, 10, 99, 108, 101, 97, 114, 101, 100, 61, 91, 49, 93, 10])
		var f := FileAccess.open(history_path, FileAccess.WRITE)
		f.store_buffer(orig)
		f.close()
		check(OS.execute("chmod", [mode, lock_target]) == 0, "R2-03 apply chmod %s for %s" % [mode, kind])
		var boot := await open_boot(view, folder, true, true)
		check(await until(func(): return boot.phase_name() == "failed"), "R2-03 unlistable %s enters safe failure" % kind)
		var loading := boot.get_node("Stage/Loading") as Control
		check(boot.get("_startup_blocked") == true and loading.get_node("Overlay/Status").text == "船坞暂未载入"
			and not loading.get_node("Overlay/Home").visible and boot.get("_direct_playable") == false,
			"R2-03 %s blocks without Home bypass or direct P01" % kind)
		boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
		await process_frame
		check(boot.phase_name() == "failed" and boot.get_node_or_null("Stage/Home") == null,
			"R2-03 %s Back cannot bypass save protection" % kind)
		check(OS.execute("chmod", ["755", lock_target]) == 0, "R2-03 restore chmod 755 for %s" % kind)
		check(not FileAccess.file_exists(folder.path_join("onboarding.cfg")), "R2-03 %s writes no onboarding fact while blocked" % kind)
		boot.retry()
		check(await until(func(): return boot.phase_name() == "home" and boot.get_node_or_null("Stage/Home") != null and boot.get_node("Stage/Home").is_visible_in_tree()),
			"R2-03 %s retry after restore routes returning player to Home" % kind)
		check(not FileAccess.file_exists(folder.path_join("onboarding.cfg")), "R2-03 %s restore does not write onboarding.cfg" % kind)
		check(FileAccess.get_file_as_bytes(history_path) == orig, "R2-03 %s preserves original history bytes" % kind)
		boot.queue_free()
		await process_frame


func r204_direct_arrival_backdrop_guard() -> void:
	var v := SubViewport.new()
	v.size = Vector2i(320, 568)
	root.add_child(v)
	var folder := fixture_root.path_join("r204-direct-normal")
	var boot := await open_boot(v, folder, false)
	var saw_arrive := false
	var backdrop_leaked := false
	var deadline := Time.get_ticks_msec() + 6000
	while not boot.get("_direct_playable") and Time.get_ticks_msec() < deadline:
		await process_frame
		if boot.phase_name() == "arriving" and is_instance_valid(boot.get("_loading")):
			var anim: StringName = boot._loading.get_node("Motion").current_animation
			if anim == &"arrive_direct" and is_equal_approx(boot._loading.get_node("Motion").current_animation_length, 0.25):
				saw_arrive = true
				if boot._backdrop.visible or boot._lobby_grade.visible or is_instance_valid(boot._home):
					backdrop_leaked = true
	check(saw_arrive and not backdrop_leaked and boot.get("_direct_playable"),
		"R2-04 normal direct arrival plays arrive_direct animation with dock backdrop hidden throughout")
	boot.queue_free()
	await process_frame

	# Returning player arrival keeps dock backdrop visible during arrive
	var boot_ret := await open_boot(v, folder, false)
	var ret_saw_arrive := false
	var ret_backdrop_ok := true
	deadline = Time.get_ticks_msec() + 6000
	while boot_ret.phase_name() != "home" and Time.get_ticks_msec() < deadline:
		await process_frame
		if boot_ret.phase_name() == "arriving" and is_instance_valid(boot_ret.get("_loading")):
			if boot_ret._loading.get_node("Motion").current_animation == &"arrive":
				ret_saw_arrive = true
				if not boot_ret._backdrop.visible or not boot_ret._lobby_grade.visible:
					ret_backdrop_ok = false
	check(ret_saw_arrive and ret_backdrop_ok and boot_ret.phase_name() == "home",
		"R2-04 returning player arrival preserves dock backdrop during arrive")
	boot_ret.queue_free()
	await process_frame
	v.queue_free()
	await process_frame


func arrival_interruptions(view: SubViewport) -> void:
	var folder := fixture_root.path_join("arrival-interrupt")
	var boot := await open_boot(view, folder, false)
	if not await until(func(): return boot.phase_name() == "arriving"):
		check(false, "interruption fixture reaches arrival")
		boot.queue_free()
		return
	var board: Control = boot._packing_board
	var request: int = boot._direct_request_id
	boot._arrival_finished()
	boot._finish_direct_arrival(request - 1)
	check(boot._direct_preparing and not board._active and not is_instance_valid(boot._home),
		"stale or wrong arrival signals cannot release P01")
	await until(func(): return board.first_arrival_time >= 0.2)
	boot.notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
	var lock_time: float = board.first_arrival_time
	for i in 4:
		await process_frame
	check(is_equal_approx(board.first_arrival_time, lock_time) and not board._active and not boot._onboarding.direct_p01_shown,
		"lock and loading pause together before exposure")
	boot.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	check(await until(func(): return board._active), "first available frame after focus")
	boot._finish_direct_arrival(request)
	for t in [0.28, 0.40]:
		await until(func(): return board.first_arrival_time >= t or not board.first_arrival_active)
		boot.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
		var clock: float = board.first_arrival_time
		await process_frame
		await process_frame
		check(board.first_arrival_active and not board._active and is_equal_approx(clock, board.first_arrival_time),
			"door and landing track freeze under pause at %s" % t)
		boot.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
	check(await until(func(): return not board.first_arrival_active and boot._direct_playable), "resume finishes opening")
	var at: Vector2 = board.piece_bounds(0).get_center()
	var end: Vector2 = (board.cell_center(Vector2i.ZERO) + board.cell_center(Vector2i.ONE)) * 0.5
	_touch(view, at, 4, true)
	_drag(view, end, 4)
	_touch(view, end, 4, false)
	boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
	check(boot._return_locked and boot._return_active and not board._active, "manual return freezes source immediately")
	await until(func(): return boot._return_time >= 0.10)
	var saved: float = boot._return_time
	view.size = Vector2i(327, 327)
	await process_frame
	await process_frame
	check(boot._folded and boot._return_locked and is_equal_approx(saved, boot._return_time), "fold pauses camera")
	view.size = Vector2i(320, 568)
	await until(func(): return not boot._return_locked)
	var fit := preload("res://shared/portrait_layout.gd").fit(boot.size, preload("res://shared/portrait_layout.gd").safe_area(boot.size))
	check(boot._stage.position.is_equal_approx(fit.origin) and boot._stage.scale.is_equal_approx(fit.get_scale()),
		"camera restores the latest fit after resize")
	boot.notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
	saved = boot._return_time
	await process_frame
	await process_frame
	check(boot._return_active and is_equal_approx(saved, boot._return_time) and boot._home._settings_hit.disabled,
		"late focus loss pauses lighting without enabling settings")
	boot.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	check(await until(func(): return not boot._return_active) and not boot._home._settings_hit.disabled, "return releases exactly once")
	boot.queue_free()
	await process_frame
	view.size = Vector2i(390, 844)


func r205_foldable_unfold_recovery() -> void:
	for reduced: bool in [false, true]:
		for pair in [[Vector2i(360, 360), Vector2i(390, 844)], [Vector2i(327, 327), Vector2i(320, 568)]]:
			var small_dims: Vector2i = pair[0]
			var open_dims: Vector2i = pair[1]
			var v := SubViewport.new()
			v.size = small_dims
			root.add_child(v)
			var folder := fixture_root.path_join("r205-%d-%s" % [small_dims.x, str(reduced)])
			var boot := await open_boot(v, folder, reduced)
			var recorded := [0]
			boot.onboarding_fact_recorded.connect(func(fact: StringName, _saved: bool):
				if fact == &"direct_p01_shown":
					recorded[0] += 1)
			check(await until(func(): return boot.phase_name() == "home" and boot.get("_packing_board") != null),
				"R2-05 folded cold start %s reduced=%s finishes preparing P01" % [small_dims, reduced])
			for _f in 4:
				await process_frame
			check(boot.get("_folded") == true and not boot._packing_board._active and not boot.get("_direct_playable")
				and not FileAccess.file_exists(folder.path_join("onboarding.cfg")),
				"R2-05 folded outer screen blocks input and defers direct_p01_shown")
			# Resize ONLY — do NOT inject FOCUS_IN or RESUMED!
			v.size = open_dims
			check(await until(func(): return boot.get("_direct_playable") == true),
				"R2-05 pure resize %s->%s reduced=%s unlocks playable P01 without focus injection" % [small_dims, open_dims, reduced])
			check(not boot.get("_folded") and boot._packing_board._active and recorded[0] == 1
				and FileAccess.file_exists(folder.path_join("onboarding.cfg")),
				"R2-05 unfold activates board and records direct_p01_shown once")
			# Real touch drag-and-drop after unfold
			var board: Control = boot._packing_board
			var origin: Vector2 = board.piece_bounds(0).get_center()
			var target: Vector2 = (board.cell_center(Vector2i.ZERO) + board.cell_center(Vector2i.ONE)) * 0.5
			_touch(v, origin, 2, true)
			await process_frame
			_drag(v, target, 2)
			await process_frame
			_touch(v, target, 2, false)
			check(board.attempt.placed_count() == 1, "R2-05 real drag commits after unfold %s->%s" % [small_dims, open_dims])
			# Start another drag, fold mid-drag, stale release must not drop, unfold again must not duplicate fact
			var origin2: Vector2 = board.piece_bounds(1).get_center()
			var target2: Vector2 = (board.cell_center(Vector2i(2, 0)) + board.cell_center(Vector2i(3, 1))) * 0.5
			_touch(v, origin2, 3, true)
			_drag(v, target2, 3)
			v.size = small_dims
			await process_frame
			await process_frame
			check(boot.get("_folded") == true and not board._active and not board._moving,
				"R2-05 folding mid-drag cancels drag and disables board")
			_touch(v, target2, 3, false)
			check(board.attempt.placed_count() == 1, "R2-05 release while folded never commits placement")
			# Rapid toggle + unfold while paused must keep board inactive until resumed
			boot.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
			v.size = open_dims
			await process_frame
			v.size = small_dims
			await process_frame
			v.size = open_dims
			await process_frame
			check(not boot.get("_folded") and not board._active, "R2-05 unfold while paused preserves pause input lock")
			boot.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
			await process_frame
			check(board._active and recorded[0] == 1, "R2-05 resume after unfold restores input without duplicate fact")
			boot.queue_free()
			await process_frame
			v.queue_free()
			await process_frame


func r206_go_back_policy_matrix(view: Viewport) -> void:
	var saved_initial := quit_on_go_back
	for original: bool in [true, false]:
		quit_on_go_back = original
		# 1) Direct loading -> failure -> Home restores original
		var f_fail := fixture_root.path_join("r206-fail-" + str(original))
		var b_fail := await open_fault_boot(view, f_fail, "delay-fail", 6)
		check(await until(func(): return b_fail.fault_started), "R2-06 loading started orig=%s" % original)
		check(not quit_on_go_back, "R2-06 direct loading claims quit_on_go_back=false (orig=%s)" % original)
		check(await until(func(): return b_fail.phase_name() == "failed"), "R2-06 reaches failure orig=%s" % original)
		check(not quit_on_go_back, "R2-06 direct failure keeps quit_on_go_back=false (orig=%s)" % original)
		b_fail.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
		check(await until(func(): return b_fail.get_node_or_null("Stage/Home") != null and b_fail.get_node("Stage/Home").is_visible_in_tree()),
			"R2-06 failure Back returns Home (orig=%s)" % original)
		check(quit_on_go_back == original, "R2-06 failure-Home restores exact original=%s (got=%s)" % [original, quit_on_go_back])
		b_fail.queue_free()
		await process_frame

		# 2) Direct loading cancel restores original
		quit_on_go_back = original
		var f_cancel := fixture_root.path_join("r206-cancel-" + str(original))
		var b_cancel := await open_fault_boot(view, f_cancel, "delay-success", 8)
		check(await until(func(): return b_cancel.fault_started), "R2-06 cancel fixture pending orig=%s" % original)
		check(not quit_on_go_back, "R2-06 pending direct claims false (orig=%s)" % original)
		var cancel_key := InputEventAction.new()
		cancel_key.action = &"ui_cancel"
		cancel_key.pressed = true
		view.push_input(cancel_key, true)
		check(await until(func(): return b_cancel.get_node_or_null("Stage/Home") != null and b_cancel.get_node("Stage/Home").is_visible_in_tree()),
			"R2-06 ui_cancel during direct load returns Home (orig=%s)" % original)
		check(quit_on_go_back == original, "R2-06 cancel-Home restores original=%s" % original)
		b_cancel.queue_free()
		await process_frame

		# 3) Full direct chain: retry -> P01 -> settings -> rules -> restart -> P04 -> Home -> Map -> P01 -> Map -> Home
		quit_on_go_back = original
		var f_chain := fixture_root.path_join("r206-chain-" + str(original))
		var b := await open_fault_boot(view, f_chain, "fail")
		check(await until(func(): return b.phase_name() == "failed"), "R2-06 chain failure orig=%s" % original)
		check(not quit_on_go_back, "R2-06 chain failure claims false (orig=%s)" % original)
		b.fault_mode = ""
		b.retry()
		check(await until(func(): return b.get("_direct_playable") == true), "R2-06 retry reaches P01 orig=%s" % original)
		check(not quit_on_go_back, "R2-06 direct P01 keeps quit_on_go_back=false (orig=%s)" % original)
		# Open & close menu
		b._open_packing_menu()
		check(not quit_on_go_back, "R2-06 P01 menu keeps false (orig=%s)" % original)
		b._dismiss_panel()
		check(not quit_on_go_back, "R2-06 closing menu in direct P01 keeps false (orig=%s)" % original)
		# Restart confirm
		b._open_packing_menu()
		b._game_menu_action(&"restart")
		check(not quit_on_go_back, "R2-06 restart confirm keeps false (orig=%s)" % original)
		b._game_menu_action(&"restart_confirm")
		check(not quit_on_go_back, "R2-06 after restart confirm keeps false (orig=%s)" % original)
		# Auto-continue to P04, open/close P02 guide along the way
		for id in range(1, 4):
			var board := b.get_node("PackingBoard") as Control
			if id == 2:
				b._open_packing_menu()
				b._game_menu_action(&"rules")
				check(not quit_on_go_back, "R2-06 P02 guide keeps false (orig=%s)" % original)
				b._dismiss_panel()
				check(not quit_on_go_back, "R2-06 closing P02 guide keeps false (orig=%s)" % original)
			for step: Dictionary in preload("res://tests/ch1_fixtures.gd").audit("packing", id).witness:
				preload("res://tests/packing_test_support.gd").apply(board.attempt, step, board)
			board._takeoff_motion.advance(20.0)
			check(await until(func(): return int(b._packing_attempt.level.id) == id + 1 and not b._packing_continuing),
				"R2-06 continues to P%02d orig=%s" % [id + 1, original])
			check(not quit_on_go_back, "R2-06 P%02d keeps quit_on_go_back=false (orig=%s)" % [id + 1, original])
		# System Back from P04 -> Home
		b.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
		b.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
		check(await until(func(): return b.get_node_or_null("Stage/Home") != null and b.get_node("Stage/Home").is_visible_in_tree() and b._route_transition == null),
			"R2-06 P04 Back returns Home (orig=%s)" % original)
		check(quit_on_go_back == original, "R2-06 return from P04 restores exact original=%s (got=%s)" % [original, quit_on_go_back])
		# Home -> Map -> Board -> Map -> Home
		JourneyFixture.enter_station_fixture(b, view, &"packing")
		check(await until(func(): return b.get("_packing_route") != null and b._route_transition == null), "R2-06 opens map orig=%s" % original)
		check(not quit_on_go_back, "R2-06 packing map claims false (orig=%s)" % original)
		b._packing_route.level_requested.emit(1)
		check(not b._packing_board._direct_dock, "Reused board restores the map Back button")
		check(not quit_on_go_back, "R2-06 map->P01 keeps false (orig=%s)" % original)
		b.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
		check(b._packing_route.is_visible_in_tree() and not quit_on_go_back, "R2-06 map->P01 Back returns to map with false (orig=%s)" % original)
		b.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
		check(await until(func(): return b.get_node("Stage/Home").is_visible_in_tree() and b._route_transition == null),
			"R2-06 map Back returns Home (orig=%s)" % original)
		check(quit_on_go_back == original, "R2-06 map->Home restores exact original=%s (got=%s)" % [original, quit_on_go_back])
		b.queue_free()
		await process_frame

		# 4) Unexpected node exit while in direct P01 restores original
		quit_on_go_back = original
		var f_exit := fixture_root.path_join("r206-exit-" + str(original))
		var b_exit := await open_boot(view, f_exit, true)
		check(await until(func(): return b_exit.get("_direct_playable") == true), "R2-06 exit fixture ready orig=%s" % original)
		check(not quit_on_go_back, "R2-06 exit fixture claimed false orig=%s" % original)
		b_exit.queue_free()
		await process_frame
		check(quit_on_go_back == original, "R2-06 unexpected tree exit restores original=%s (got=%s)" % [original, quit_on_go_back])
	quit_on_go_back = saved_initial


func r2_round2_interrupted_press_protection() -> void:
	for dims: Vector2i in [Vector2i(320, 568), Vector2i(390, 844)]:
		for reduced: bool in [false, true]:
			var v := SubViewport.new()
			v.size = dims
			root.add_child(v)
			# 1) Restart confirmation: focus/pause/fold/lost/cancel must disarm held press; new tap works once.
			var f_menu := fixture_root.path_join("r2r2-menu-%d-%s" % [dims.x, str(reduced)])
			var b := await open_boot(v, f_menu, reduced)
			check(await until(func(): return b.get("_direct_playable") == true), "R2-R2 menu fixture ready %s %s" % [dims, reduced])
			var board: Control = b._packing_board
			var p0: Vector2 = board.piece_bounds(0).get_center()
			var dst: Vector2 = (board.cell_center(Vector2i.ZERO) + board.cell_center(Vector2i.ONE)) * 0.5
			_touch(v, p0, 1, true)
			_drag(v, dst, 1)
			_touch(v, dst, 1, false)
			check(board.attempt.placed_count() == 1 and board.attempt.history.size() == 1, "R2-R2 placed one partner")
			b._open_packing_menu()
			b._game_menu_action(&"restart")
			await process_frame
			var confirm_btn: Button = b._settings._actions[&"restart_confirm"]
			for kind: String in ["focus", "pause", "fold", "lost", "cancel"]:
				var pt := confirm_btn.get_global_rect().get_center()
				_touch(v, pt, 5, true)
				await process_frame
				if kind == "focus":
					b.notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
					await process_frame
					b.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
					await process_frame
					_touch(v, pt, 5, false)
				elif kind == "pause":
					b.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
					await process_frame
					b.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
					await process_frame
					_touch(v, pt, 5, false)
				elif kind == "fold":
					v.size = Vector2i(360, 360)
					await process_frame
					v.size = dims
					await process_frame
					_touch(v, pt, 5, false)
				elif kind == "lost":
					b.notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
					await process_frame
					_touch(v, pt, 5, false)
					await process_frame
					b.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
				elif kind == "cancel":
					var ev := InputEventScreenTouch.new()
					ev.index = 5
					ev.position = pt
					ev.pressed = false
					ev.canceled = true
					v.push_input(ev, true)
				await process_frame
				check(board.attempt.placed_count() == 1 and board.attempt.history.size() == 1 and b._modal_open,
					"R2-R2 restart %s stale release must not wipe board (%s %s)" % [kind, dims, reduced])
			# Fresh press + release executes restart once
			var pt_ok := confirm_btn.get_global_rect().get_center()
			_touch(v, pt_ok, 6, true)
			await process_frame
			_touch(v, pt_ok, 6, false)
			await process_frame
			check(board.attempt.placed_count() == 0 and board.attempt.history.is_empty() and not b._modal_open,
				"R2-R2 fresh restart tap after recovery succeeds once (%s %s)" % [dims, reduced])
			b.queue_free()
			await process_frame

			# 2) First-level failure Retry & Home buttons across focus/pause/fold/lost/cancel
			for btn_name: String in ["Retry", "Home"]:
				var f_fail := fixture_root.path_join("r2r2-%s-%d-%s" % [btn_name, dims.x, str(reduced)])
				b = await open_fault_boot(v, f_fail, "fail")
				b.reduced_motion = reduced
				check(await until(func(): return b.phase_name() == "failed"), "R2-R2 failure fixture ready %s" % btn_name)
				b.fault_mode = ""
				var btn: Button = b.get_node("Stage/Loading/Overlay/" + btn_name)
				for kind: String in ["focus", "pause", "fold", "lost", "cancel"]:
					var pt := btn.get_global_rect().get_center()
					_touch(v, pt, 7, true)
					await process_frame
					if kind == "focus":
						b.notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
						await process_frame
						b.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
						await process_frame
						_touch(v, pt, 7, false)
					elif kind == "pause":
						b.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
						await process_frame
						b.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
						await process_frame
						_touch(v, pt, 7, false)
					elif kind == "fold":
						v.size = Vector2i(360, 360)
						await process_frame
						v.size = dims
						await process_frame
						_touch(v, pt, 7, false)
					elif kind == "lost":
						b.notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
						await process_frame
						_touch(v, pt, 7, false)
						await process_frame
						b.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
					elif kind == "cancel":
						var ev := InputEventScreenTouch.new()
						ev.index = 7
						ev.position = pt
						ev.pressed = false
						ev.canceled = true
						v.push_input(ev, true)
					await process_frame
					check(b.phase_name() == "failed" and b.get_node_or_null("Stage/Home") == null
						and not FileAccess.file_exists(f_fail.path_join("onboarding.cfg")),
						"R2-R2 %s %s stale release must stay on failure page (%s %s)" % [btn_name, kind, dims, reduced])
				# Fresh press + release executes the intended action once
				var pt2 := btn.get_global_rect().get_center()
				_touch(v, pt2, 8, true)
				await process_frame
				_touch(v, pt2, 8, false)
				if btn_name == "Retry":
					check(await until(func(): return b.get("_direct_playable") == true),
						"R2-R2 fresh Retry tap after recovery reaches P01 (%s %s)" % [dims, reduced])
				else:
					check(await until(func(): return b.get_node_or_null("Stage/Home") != null and b.get_node("Stage/Home").is_visible_in_tree()),
						"R2-R2 fresh Home tap after recovery opens Home (%s %s)" % [dims, reduced])
					check(not FileAccess.file_exists(f_fail.path_join("onboarding.cfg")),
						"R2-R2 fresh Home tap writes no direct_p01_shown (%s %s)" % [dims, reduced])
				b.queue_free()
				await process_frame
			v.queue_free()
			await process_frame


func r3_touch_ownership_matrix() -> void:
	for dims: Vector2i in [Vector2i(320, 568), Vector2i(390, 844)]:
		var v := SubViewport.new()
		v.size = dims
		root.add_child(v)
		for key: String in ["restart_confirm", "Retry", "Home", "resume", "restart_cancel"]:
			for scenario: String in ["blocked", "overlap", "new_id", "reuse_id", "back"]:
				if scenario in ["new_id", "reuse_id", "back"] and not (key in ["restart_confirm", "Retry", "Home"]):
					continue
				for mode: String in ["focus", "pause", "fold"]:
					var label := "R3-03 %s %s %s %s" % [dims, key, scenario, mode]
					var folder := fixture_root.path_join(label.replace(" ", "_").replace("(", "").replace(")", "").replace(",", ""))
					var b: Control
					var board: Control = null
					var btn: Button
					if key in ["Retry", "Home"]:
						b = await open_fault_boot(v, folder, "fail")
						check(await until(func(): return b.phase_name() == "failed"), label + " failure ready")
						b.fault_mode = ""
						btn = b.get_node("Stage/Loading/Overlay/" + key) as Button
					else:
						b = await open_boot(v, folder, true)
						check(await until(func(): return b.get("_direct_playable") == true), label + " P01 ready")
						board = b.get("_packing_board")
						var org: Vector2 = board.piece_bounds(0).get_center()
						var dest: Vector2 = (board.cell_center(Vector2i.ZERO) + board.cell_center(Vector2i.ONE)) * 0.5
						_touch(v, org, 1, true)
						_drag(v, dest, 1)
						_touch(v, dest, 1, false)
						var menu_pt: Vector2 = board._targets[&"Menu"].get_global_rect().get_center()
						_touch(v, menu_pt, 2, true)
						_touch(v, menu_pt, 2, false)
						await process_frame
						if key != "resume":
							var restart_pt: Vector2 = b._settings._actions[&"restart"].get_global_rect().get_center()
							_touch(v, restart_pt, 3, true)
							_touch(v, restart_pt, 3, false)
							await process_frame
						btn = b._settings._actions[StringName(key)]
					var count := [0]
					btn.pressed.connect(func(): count[0] += 1)
					var c := btn.get_global_rect().get_center()
					if scenario != "blocked":
						_touch(v, c, 0, true)
						await process_frame
						check(btn.is_pressed(), label + " initial press armed")
					if mode == "focus":
						root.propagate_notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
					elif mode == "pause":
						root.propagate_notification(Node.NOTIFICATION_APPLICATION_PAUSED)
					else:
						v.size = Vector2i(360, 360)
					await process_frame
					if scenario == "blocked":
						_touch(v, btn.get_global_rect().get_center(), 0, true)
						await process_frame
						check(not btn.is_pressed(), label + " suspended press must not arm")
					elif scenario == "back":
						b.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
						await process_frame
						if key in ["Retry", "Home"]:
							check(b.phase_name() == "failed" and b.get("_direct_failure") == true,
								label + " suspended system back must not leave failure page")
						else:
							check(b.get("_modal_open") == true and b._settings._actions[&"restart_confirm"].is_visible_in_tree(),
								label + " suspended system back must not dismiss confirm")
					if mode == "focus":
						root.propagate_notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
					elif mode == "pause":
						root.propagate_notification(Node.NOTIFICATION_APPLICATION_RESUMED)
					else:
						v.size = dims
					await process_frame
					if scenario == "blocked":
						_touch(v, c, 0, false)
						await process_frame
						check(count[0] == 0, label + " stale release of blocked press must not fire")
						if board != null:
							check(board.attempt.placed_count() == 1 and board.attempt.history.size() == 1,
								label + " stale release must not wipe board")
						_touch(v, c, 1, true)
						await process_frame
						_touch(v, c, 1, false)
						await process_frame
						check(count[0] == 1, label + " fresh tap after blocked press executes once")
					elif scenario == "overlap":
						_touch(v, c, 1, true)
						await process_frame
						check(btn.is_pressed(), label + " fresh touch arms after interrupt")
						_touch(v, c, 0, false)
						await process_frame
						check(count[0] == 0 and btn.is_pressed(), label + " stale release cannot fire or cancel live touch")
						_touch(v, c, 1, false)
						await process_frame
						check(count[0] == 1, label + " live touch release executes once")
					elif scenario in ["new_id", "reuse_id"]:
						var next_id := 1 if scenario == "new_id" else 0
						_touch(v, c, next_id, true)
						await process_frame
						check(btn.is_pressed(), label + " first fresh touch arms without stale release")
						_touch(v, c, next_id, false)
						await process_frame
						check(count[0] == 1, label + " first fresh tap executes once")
					elif scenario == "back":
						_touch(v, c, 0, false)
						await process_frame
						check(count[0] == 0, label + " stale release after suspended back does not fire")
						b.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
						await process_frame
						if key in ["Retry", "Home"]:
							check(await until(func(): return is_instance_valid(b.get("_home")) and b.get("_home").is_visible_in_tree()),
								label + " resumed system back returns Home")
						else:
							check(not b._settings._actions[&"restart_confirm"].is_visible_in_tree(),
								label + " resumed system back closes confirm")
					if key == "Retry" and count[0] == 1:
						check(await until(func(): return b.get("_direct_playable") == true), label + " Retry enters P01")
					elif key == "Home" and count[0] == 1:
						check(await until(func(): return is_instance_valid(b.get("_home")) and b.get("_home").is_visible_in_tree()),
							label + " Home enters Home")
					b.queue_free()
					await process_frame
		v.queue_free()
		await process_frame


class MockWechatSaveHost:
	var allow := true
	var on_commit := Callable()
	var calls: Array[Dictionary] = []
	var committed: Dictionary = {}
	var pending: Dictionary = {}

	func commitSave(key: String, payload: String, checkpoint: bool) -> bool:
		key = key.get_file()
		calls.append({"key": key, "payload": payload, "checkpoint": checkpoint})
		if on_commit.is_valid():
			on_commit.call(key, payload, checkpoint)
		if not allow:
			return false
		if checkpoint:
			committed[key] = payload
			pending.erase(key)
		else:
			pending[key] = payload
		return true

	func flush() -> void:
		for key in pending.keys():
			committed[key] = pending[key]
		pending.clear()


func _owned_isolated_dir(path: String, owner_token: String) -> bool:
	if path.is_empty() or owner_token.is_empty() or _suite == null:
		return false
	var normalized := path.simplify_path()
	var base := _suite.get_current_dir().simplify_path()
	var user_dir := ProjectSettings.globalize_path("user://").simplify_path()
	if normalized.get_base_dir() != base or _suite.is_link(normalized):
		return false
	if normalized == user_dir or normalized.begins_with(user_dir + "/") or user_dir.begins_with(normalized + "/"):
		return false
	var marker := normalized.path_join(".test-owner")
	return not _suite.is_link(marker) and FileAccess.file_exists(marker) and FileAccess.get_file_as_string(marker) == owner_token


func _chmod_owned(mode: String, path: String, owner_token: String, label: String) -> bool:
	if not _owned_isolated_dir(path, owner_token):
		check(false, "Refused chmod %s on unowned path (%s): %s" % [mode, label, path])
		return false
	var ok := OS.execute("chmod", [mode, path]) == 0
	check(ok, label)
	return ok


func _claim_save_fixture(path: String, token: String) -> bool:
	if _suite == null or path.simplify_path().get_base_dir() != _suite.get_current_dir():
		return false
	# Never open a marker for writing in a pre-existing directory.
	if DirAccess.make_dir_absolute(path) != OK:
		return false
	var marker := FileAccess.open(path.path_join(".test-owner"), FileAccess.WRITE)
	if marker == null:
		return false
	marker.store_string(token)
	marker.close()
	if not _owned_isolated_dir(path, token):
		return false
	_claimed[path] = token
	return true


func _release_suite() -> bool:
	if _suite == null:
		return true
	var base := _suite.get_current_dir()
	# A refused child must survive teardown, even inside our private temporary root.
	for path in _claimed:
		if not _owned_isolated_dir(path, _claimed[path]):
			continue
		if DirAccess.remove_absolute(path.path_join(".test-owner")) == OK:
			_remove(path)
	_claimed.clear()
	_suite = null
	return DirAccess.remove_absolute(base) == OK


func _finalize() -> void:
	# Capture scripts inherit initialization but run their own suite.
	_release_suite()


func r2_round2_wechat_save_consistency() -> void:
	if not (OS.get_name() in ["macOS", "Linux"]):
		return
	var owner_token := "onboarding-boot-%d-%d" % [OS.get_process_id(), Time.get_ticks_usec()]
	var isolated_root := _suite.get_current_dir().path_join("wechat-save-consistency")
	if not _claim_save_fixture(isolated_root, owner_token):
		check(false, "Refused to reuse an existing or unowned save directory")
		return
	check(not _claim_save_fixture(isolated_root, "other") and _owned_isolated_dir(isolated_root, owner_token),
		"R4-02 a second owner cannot replace an existing marker")
	check(not _owned_isolated_dir(ProjectSettings.globalize_path("user://"), owner_token),
		"R4-02 the player directory cannot be used by the fault injector")
	var isolated_prefix := isolated_root + "/"
	var src := FileAccess.get_file_as_string("res://export/wechat/source/platform.gd")
	src = src.replace("class_name WechatPlatform", "")
	src = src.replace(
		"static func host() -> JavaScriptObject:\n\treturn JavaScriptBridge.get_interface(\"WechatSmoke\") if OS.has_feature(\"web\") else null",
		"static var _test_host: Object = null\nstatic func host() -> Object:\n\treturn _test_host")
	src = src.replace("\"user://\"", "\"%s/\"" % _suite.get_current_dir().c_escape())
	var platform := GDScript.new()
	platform.source_code = src
	if platform.reload() != OK:
		check(false, "R2-R2 production WeChat platform compiles for consistency check")
		return
	var host := MockWechatSaveHost.new()
	platform._test_host = host
	var old_b64 := Marshalls.raw_to_base64("old".to_utf8_buffer())
	var pending_b64 := Marshalls.raw_to_base64("pending-v1".to_utf8_buffer())
	var new_b64 := Marshalls.raw_to_base64("new".to_utf8_buffer())

	for pair in [["onboarding.cfg", true], ["packing-v2.cfg", false]]:
		var key: String = pair[0]
		var checkpoint: bool = pair[1]
		var dst := isolated_prefix + key
		var tmp := isolated_prefix + key + ".r2test.tmp"
		if not _owned_isolated_dir(isolated_root, owner_token):
			check(false, "R3-01 lost ownership before seeding " + key)
			return
		# Seed both sides to "old" and an earlier valid pending write for deferred check
		var f := FileAccess.open(dst, FileAccess.WRITE); f.store_string("old"); f.close()
		host.committed[key] = old_b64
		host.pending.clear()
		if not checkpoint:
			host.pending[key] = pending_b64
		host.calls.clear()
		host.on_commit = Callable()
		host.allow = true

		# 1) Local rename failure (read-only dir) must NOT call commitSave or pollute host/pending!
		var t := FileAccess.open(tmp, FileAccess.WRITE); t.store_string("new"); t.close()
		if not _chmod_owned("555", isolated_root, owner_token, "R2-R2 lock isolated_root for " + key):
			return
		var err: Error = platform.rename(tmp, dst, checkpoint)
		if not _chmod_owned("755", isolated_root, owner_token, "R2-R2 unlock isolated_root for " + key):
			return
		check(err != OK, "R2-R2 local rename failure returns error for " + key)
		check(host.calls.is_empty(), "R2-R2 local rename failure never invokes host commitSave for " + key)
		check(FileAccess.get_file_as_string(dst) == "old", "R2-R2 local file stays old after local failure: " + key)
		check(host.committed[key] == old_b64, "R2-R2 host stays old after local failure: " + key)
		if not checkpoint:
			check(host.pending.get(key, "") == pending_b64, "R2-R2 local failure preserves earlier valid pending write: " + key)

		# 2) Host refusal must atomically roll back local destination to "old" and preserve pending!
		host.allow = false
		var err2: Error = platform.rename(tmp, dst, checkpoint)
		check(err2 == ERR_CANT_CREATE, "R2-R2 host refusal returns ERR_CANT_CREATE after clean rollback for " + key)
		check(FileAccess.get_file_as_string(dst) == "old", "R2-R2 host refusal rolls back local file to old: " + key)
		check(host.committed[key] == old_b64, "R2-R2 host stays old after refusal: " + key)
		if not checkpoint:
			check(host.pending.get(key, "") == pending_b64, "R2-R2 host refusal preserves earlier valid pending write: " + key)

		# 3) Composite rollback failure (dir turns read-only during host refusal) must be distinguishable
		#    and preserve the complete previous backup copy without truncating destination!
		var t_comp := FileAccess.open(tmp, FileAccess.WRITE); t_comp.store_string("new"); t_comp.close()
		host.allow = false
		host.on_commit = func(_k: String, _p: String, _c: bool) -> void:
			_chmod_owned("555", isolated_root, owner_token, "R3-02 lock isolated_root during commit for " + key)
		var err_comp: Error = platform.rename(tmp, dst, checkpoint)
		host.on_commit = Callable()
		if not _chmod_owned("755", isolated_root, owner_token, "R3-02 unlock isolated_root after composite fault for " + key):
			return
		check(err_comp != OK and err_comp != ERR_CANT_CREATE,
			"R3-02 rollback failure returns a distinct non-ERR_CANT_CREATE error for " + key)
		var backups: Array[String] = []
		var listing := DirAccess.open(isolated_root)
		if listing != null:
			for name: String in listing.get_files():
				if name.begins_with(key + ".rollback.") and name.ends_with(".tmp"):
					backups.append(isolated_root.path_join(name))
		check(backups.size() == 1 and FileAccess.get_file_as_string(backups[0]) == "old",
			"R3-02 rollback failure preserves complete recoverable backup copy for " + key)
		check(host.committed[key] == old_b64 and (checkpoint or host.pending.get(key) == pending_b64),
			"R4-01 a failed rollback preserves the host and earlier pending value")
		# No manual restore here. Only production code may resolve the retained backup.

		# 4) Recovery retry once brings both local and host (after flush) to "new"!
		host.allow = true
		var t2 := FileAccess.open(tmp, FileAccess.WRITE); t2.store_string("new"); t2.close()
		var err3: Error = platform.rename(tmp, dst, checkpoint)
		host.flush()
		check(err3 == OK and backups.size() == 1 and not FileAccess.file_exists(backups[0]),
			"R4-01 retry resolves the retained backup for " + key)
		check(FileAccess.get_file_as_string(dst) == "new" and host.committed[key] == new_b64,
			"R2-R2 recovery retry brings both local and host to new: " + key)
		if _owned_isolated_dir(isolated_root, owner_token):
			DirAccess.remove_absolute(dst)
			if FileAccess.file_exists(tmp):
				DirAccess.remove_absolute(tmp)
	for existing in [true, false]:
		await _boot_host_retry(platform, existing)


func _boot_host_retry(platform: GDScript, existing: bool) -> void:
	var folder := _suite.get_current_dir().path_join("host-retry-" + str(existing))
	var token := str(Time.get_ticks_usec())
	if not _claim_save_fixture(folder, token):
		check(false, "R4-01 could not own retry fixture")
		return
	var host := MockWechatSaveHost.new()
	platform._test_host = host
	var path := folder.path_join("onboarding.cfg")
	if existing:
		var seed := ConfigFile.new()
		seed.set_value("onboarding", "record", {"version": 1, "direct_p01_shown": true, "station_entered": false})
		check(seed.save(path) == OK, "R4-01 valid initial record")
		host.committed["onboarding.cfg"] = Marshalls.raw_to_base64(FileAccess.get_file_as_bytes(path))
	var original: String = host.committed.get("onboarding.cfg", "")
	host.allow = false
	host.on_commit = func(_key: String, _payload: String, _checkpoint: bool):
		_chmod_owned("555", folder, token, "R4-01 block metadata rollback")
	var view := SubViewport.new()
	view.size = Vector2i(320, 568)
	root.add_child(view)
	var boot := await open_boot(view, folder)
	boot._onboarding.replace_hook = func(src: String, dst: String) -> Error:
		return platform.rename(src, dst, true)
	if existing:
		if not await until(func(): return boot._journey_summaries.size() == 5):
			check(false, "R4-01 returned player reaches Home")
			view.queue_free()
			return
		JourneyFixture.enter_station_fixture(boot, view, &"packing")
		var route := await until_route(boot, &"packing")
		if route == null:
			check(false, "R4-01 returning player reaches map")
			view.queue_free()
			return
		route.level_requested.emit(1)
	var attempted := await until(func(): return not host.calls.is_empty())
	host.on_commit = Callable()
	if not _chmod_owned("755", folder, token, "R4-01 restore directory access"):
		view.queue_free()
		return
	check(attempted and boot._onboarding_needs_retry() and boot._onboarding_retrying
		and host.committed.get("onboarding.cfg", "") == original,
		"R4-01 failed replacement cannot acknowledge the local proposal")
	host.allow = true
	check(await until(func(): return not boot._onboarding_retrying), "R4-01 Boot finishes automatic retry")
	var saved := Marshalls.raw_to_base64(FileAccess.get_file_as_bytes(path))
	check(host.calls.size() == 2 and host.committed.get("onboarding.cfg") == saved
		and not boot._onboarding_needs_retry() and saved != original,
		"R4-01 Boot automatically commits exactly once after recovery, previous=" + str(existing))
	var reloaded := preload("res://app/onboarding_state.gd").new(path)
	check(reloaded.persisted_direct_p01_shown and reloaded.persisted_station_entered == existing,
		"R4-01 retry preserves the independent facts")
	check(Array(DirAccess.get_files_at(folder)).filter(func(n): return n.contains(".rollback.")).is_empty(),
		"R4-01 no owned backup remains after confirmation")
	view.queue_free()
	await process_frame


func _remove(path: String) -> void:
	var directory := DirAccess.open(path)
	if directory == null:
		return
	for filename in directory.get_files():
		DirAccess.remove_absolute(path.path_join(filename))
	for child in directory.get_directories():
		_remove(path.path_join(child))
	DirAccess.remove_absolute(path)
