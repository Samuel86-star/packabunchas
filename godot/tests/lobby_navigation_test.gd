extends SceneTree

const BOOT := preload("res://app/boot.tscn")
const InputTest := preload("res://tests/home_interaction_test.gd")
const STATIONS := [&"signal", &"chart", &"packing", &"convoy"]
const PLACES := [Vector2(201, 348), Vector2(556, 345), Vector2(245, 850), Vector2(606, 952)]
var _failures: Array[String] = []


func _initialize() -> void:
	call_deferred("_run")


func _check(condition: bool, message: String) -> void:
	if not condition:
		_failures.append(message)


func _until(condition: Callable) -> bool:
	var deadline := Time.get_ticks_msec() + 6000
	while not condition.call():
		if Time.get_ticks_msec() >= deadline:
			return false
		await process_frame
	return true


static func wait_for_route(boot: Control) -> void:
	var shade := boot.get_node("RouteTransition/Shade") as ColorRect
	if shade.visible:
		await shade.hidden


func _tap(view: Viewport, at: Vector2) -> void:
	InputTest.mouse(view, at, true)
	InputTest.mouse(view, at, false)


func _run() -> void:
	var view := SubViewport.new()
	view.size = Vector2i(390, 844)
	root.add_child(view)
	var boot := BOOT.instantiate()
	var fixture := "/tmp/packabunchas-lobby-%d" % OS.get_process_id()
	DirAccess.make_dir_recursive_absolute(fixture)
	var preferences := fixture.path_join("preferences.cfg")
	boot.preferences_path = preferences
	boot.packing_save_path = ""
	boot.signal_save_path = ""
	boot.chart_save_dir = ""
	boot.bridge_save_path = ""
	boot.convoy_save_path = ""
	boot.journey_save_path = ""
	view.add_child(boot)
	if await _until(func(): return boot.phase_name() == "home"):
		var voyage := boot.get_node_or_null("VoyageMusic") as AudioStreamPlayer
		var orbit := boot.get_node_or_null("OrbitMusic") as AudioStreamPlayer
		var cue := boot.get_node_or_null("HomeClick") as AudioStreamPlayer
		var shade := boot.get_node_or_null("RouteTransition/Shade") as ColorRect
		_check(voyage != null and voyage.playing and voyage.bus == &"Music", "Home must start the shared voyage score on Music")
		_check(orbit != null and not orbit.playing, "The board score waits for a board")
		_check(cue != null and cue.bus == &"SFX" and is_equal_approx(cue.volume_db, -3.0), "Home click must use the SFX bus")
		_check(shade != null and not shade.visible, "The separate transition shade starts hidden")
		if voyage != null and orbit != null and cue != null and shade != null:
			_check(voyage.stream.resource_path.ends_with("/star-voyage.mp3")
				and orbit.stream.resource_path.ends_with("/quiet-orbit.mp3")
				and cue.stream.resource_path.ends_with("/chart_select.wav"), "The shared score and input cue use the approved recordings")
			await _verify_navigation(boot, view, voyage, orbit, cue, shade)
	else:
		_check(false, "The game must boot into the real Home")
	_check(await preload("res://tests/audio_test_support.gd").free_and_wait(view),
		"Lobby transitions release the active music playback before exit")
	if FileAccess.file_exists(preferences):
		DirAccess.remove_absolute(preferences)
	for failure in _failures:
		print("FAIL: ", failure)
	if _failures.is_empty():
		print("PASS: four Home transitions, silent bridge scenery, repeat/Back guards, continuous voyage, board crossfades, click and pause lifecycle")
	quit(0 if _failures.is_empty() else 1)


func _verify_navigation(boot: Control, view: SubViewport, voyage: AudioStreamPlayer, orbit: AudioStreamPlayer,
		cue: AudioStreamPlayer, shade: ColorRect) -> void:
	var stage := boot.get_node("Stage") as Control
	var home := stage.get_node("Home") as Control
	var panel := boot.get_node("SettingsPanel") as Control
	var canvas := home.get_global_transform()
	var settings_at: Vector2 = home.get_node("SettingsHit").get_global_rect().get_center()

	_tap(view, canvas * Vector2(351, 570))
	home.station_requested.emit(&"bridge")
	_check(not cue.playing and not shade.visible and not boot.has_node("StationRoute"),
		"Neither the stone bridge nor a stale Home request starts a transition or plays a click")
	InputTest.mouse(view, canvas * PLACES[0], true)
	_check(not cue.playing, "Press alone is silent")
	var drag := InputEventMouseMotion.new()
	drag.position = canvas * Vector2(365, 110)
	drag.button_mask = MOUSE_BUTTON_MASK_LEFT
	view.push_input(drag, true)
	InputTest.mouse(view, drag.position, false)
	_check(not cue.playing and not shade.visible, "Leaving a station target cancels click and navigation")
	_tap(view, settings_at)
	_check(cue.playing and panel.visible, "An accepted settings release plays its cue")
	boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
	cue.stop()
	boot._toggle_preference(&"sound")
	_tap(view, settings_at)
	_check(panel.visible and not cue.playing, "A muted SFX bus gives no click")
	boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
	boot._toggle_preference(&"sound")

	for index in STATIONS.size():
		await _until(func(): return voyage.playing and not orbit.playing)
		voyage.seek(4.0)
		var route_key: StringName = STATIONS[index]
		var route_name := "PackingRoute" if route_key == &"packing" else "StationRoute"
		_tap(view, canvas * PLACES[index])
		_check(shade.visible and stage.visible and cue.playing, "Enter starts an opaque-path transition with exactly one accepted cue")
		if index == 0:
			await _until(func(): return shade.color.a >= 0.1)
			boot.notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
			var frozen := shade.color.a
			var was_visible := stage.visible
			_check(voyage.stream_paused and not cue.playing, "Background pauses music and ends the transient click")
			await create_timer(0.24).timeout
			_check(shade.visible and is_equal_approx(shade.color.a, frozen) and stage.visible == was_visible,
				"Focus out freezes the shade and route handoff")
			boot.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
			_check(not voyage.stream_paused, "Foreground resumes the same route score")
		_tap(view, canvas * PLACES[(index + 1) % STATIONS.size()])
		_tap(view, settings_at)
		InputTest.back(view)
		boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
		_check(not panel.visible, "Settings and Back are locked while the shade is active")
		if index == 0 and await _until(func(): return not stage.visible):
			var opening: Control = boot.get_node(route_name)
			_check(shade.visible, "The incoming map is still covered just after the cut")
			_tap(view, opening.level_center(1))
			_check(not boot.has_node("SignalBoard"), "The incoming level targets stay inactive through the reveal")
		if not await _until(func(): return not shade.visible):
			_check(false, "The transition must finish")
			return
		var route := boot.get_node_or_null(route_name) as Control
		if route == null or not route.visible:
			_check(false, "Only the first accepted station must open: " + String(route_key))
			return
		_check(not stage.visible and voyage.playing and not orbit.playing,
			"Every station map keeps the Home playlist")
		_check(voyage.get_playback_position() >= 3.5, "Home to map preserves the playback position of the same stream")
		if route_key != &"packing":
			_check(route.station_key == route_key, "Repeat click must never switch to a different map")
		cue.stop()
		_tap(view, route.level_center(2))
		_check(not cue.playing and route.visible, "Locked nodes stay silent on " + String(route_key))
		_tap(view, route.get_node("Menu").get_global_rect().get_center())
		_check(panel.visible and cue.playing, "Map settings clicks on " + String(route_key))
		cue.stop()
		_tap(view, panel.get_node("Card/resume").get_global_rect().get_center())
		_check(not panel.visible and cue.playing, "Map resume clicks on " + String(route_key))
		var play_at: Vector2 = route.level_center(1)
		cue.stop()
		var cue_done := [false]
		var on_done := func(): cue_done[0] = true
		cue.finished.connect(on_done, CONNECT_ONE_SHOT)
		_tap(view, play_at)
		# Loading the next board synchronously can outlast the entire short clip.
		# Let the mixer deliver its finished notification even on a busy frame.
		_check(await _until(func(): return cue.playing or cue_done[0]),
			"Selecting an unlocked level on %s map plays the input click" % route_key)
		if cue.finished.is_connected(on_done):
			cue.finished.disconnect(on_done)
		# Packing opens its native board after its existing map departure cue.
		if not await _until(func(): return orbit.playing):
			_check(false, "Entering %s board must start the quiet score" % route_key)
			return
		_check(voyage.playing and not shade.visible, "Board audio crossfades independently of the Home shade")
		await _until(func(): return not voyage.playing)
		_check(orbit.playing and is_equal_approx(orbit.volume_db, -9.5), "The board score is 2.5 dB softer")
		if route_key == &"chart":
			_check_without_home_motion(boot, view, home)
		boot.notification(Node.NOTIFICATION_APPLICATION_PAUSED)
		_check(orbit.stream_paused, "The board score pauses in background")
		boot.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
		_check(not orbit.stream_paused, "The board score resumes in foreground")
		boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
		if not await _until(func(): return route.visible and voyage.playing and not orbit.playing):
			_check(false, "Board Back returns to the same map and voyage track")
			return
		voyage.seek(6.0)
		cue.stop()
		_tap(view, route.get_node("Back").get_global_rect().get_center())
		_check(shade.visible and cue.playing, "Map Back uses the warm shade")
		boot.notification(Node.NOTIFICATION_WM_GO_BACK_REQUEST)
		if not await _until(func(): return stage.visible and not shade.visible):
			_check(false, "The return transition restores the same Home")
			return
		_check(voyage.playing and not orbit.playing and not panel.visible,
			"Returning to Home keeps the voyage player and discards duplicate input")
		_check(voyage.get_playback_position() >= 5.5, "Map to Home must not restart the voyage score")


func _touch(view: Viewport, at: Vector2, pressed: bool, index := 0) -> void:
	var event := InputEventScreenTouch.new()
	event.position = at
	event.index = index
	event.pressed = pressed
	view.push_input(event, true)


func _check_without_home_motion(boot: Control, view: Viewport, home: Control) -> void:
	var board: Control = boot.get_node("ChartBoard")
	if board.teaching:
		_tap(view, board.target("SkipTeaching").get_global_rect().get_center())
	home.motion.free()
	home.motion = null
	_check(not is_instance_valid(home.motion), "Lifecycle fixture truly releases Home motion")
	for notifications in [[Node.NOTIFICATION_APPLICATION_FOCUS_OUT, Node.NOTIFICATION_APPLICATION_FOCUS_IN],
			[Node.NOTIFICATION_APPLICATION_PAUSED, Node.NOTIFICATION_APPLICATION_RESUMED]]:
		var id: String = board.attempt.page_pieces()[0]
		var start: Vector2 = board.viewport_point(board.slot_point(id))
		_touch(view, start, true)
		var drag := InputEventScreenDrag.new()
		drag.index = 0
		drag.position = start - Vector2(0, 30)
		view.push_input(drag, true)
		_check(board._pointer == 0 and board.attempt.drag_active, "Actual touch enters a held chart drag")
		var placed: Array = board.attempt.placed.duplicate()
		var history: Array = board.attempt.history.duplicate(true)
		boot.notification(notifications[0])
		_check(not board._active and board._pointer == board.NO_POINTER and board.drag_id.is_empty()
			and board._blocked_touches.is_empty() and not board.attempt.drag_active,
			"No Home motion: focus loss/background deactivates board and clears drag contacts")
		boot.notification(notifications[1])
		var target: Vector2 = board.viewport_point(board.cell_center(board.piece_cell(id)) + Vector2(0, board.drag_lift()))
		_touch(view, target, false)
		_check(board._active and board.attempt.placed == placed and board.attempt.history == history,
			"No Home motion: stale release after resume cannot commit a placement")
