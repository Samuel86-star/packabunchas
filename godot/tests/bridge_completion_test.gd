extends SceneTree

const AudioTest := preload("res://tests/audio_test_support.gd")
const Scene := preload("res://scenes/bridge-workshop/bridge_board.tscn")
const Attempt := preload("res://scenes/bridge-workshop/bridge_attempt.gd")
const Fixtures := preload("res://tests/ch1_fixtures.gd")
var errors: Array[String] = []
var fixture := "/tmp/bridge-completion-%d" % OS.get_process_id()


func _initialize() -> void:
	call_deferred("_run")


func check(ok: bool, message: String) -> void:
	if not ok:
		errors.append(message)


func _run() -> void:
	DirAccess.make_dir_recursive_absolute(fixture)
	for pixels in [Vector2i(320,568),Vector2i(390,844),Vector2i(430,932)]:
		var view := SubViewport.new()
		view.size = pixels
		root.add_child(view)
		var board := Scene.instantiate()
		view.add_child(board)
		board.set_reduced_motion(true)
		for top in [0,100]:
			board.begin(Attempt.open("",1))
			board.fit(Rect2(0,top,pixels.x,pixels.y-top-34))
			_touch_targets(board,pixels,"opening")
			board._select("B")
			board.rotate_id("B",Vector3i(1,0,0))
			board._refresh()
			_touch_targets(board,pixels,"selected")
			board.show_hint()
			_touch_targets(board,pixels,"hint")
			for number in [4,6]:
				board.begin(Attempt.open("",number))
				for id in board.tray_ids(0):
					board._select(id)
					board.rotate_id(id,Vector3i(1,0,0))
					board._refresh()
					_touch_targets(board,pixels,"selected-"+str(number)+id)
		_check_navigation_density(view,board,pixels)
		if pixels.x == 390:
			for number in range(1,31):
				_completion(board,number)
		check(await AudioTest.free_and_wait(view), "Bridge ceremony audio drains on exit")
	for message in errors:
		printerr("FAIL: ",message)
	if errors.is_empty():
		print("PASS: bridge B01–B30 save-gated ceremonies, pending replay guards, receipt retry/cold restore; 320/390/430 active 44px targets and no overlaps")
	quit(0 if errors.is_empty() else 1)


func _check_navigation_density(view: SubViewport, board: Control, pixels: Vector2i) -> void:
	# The same logical viewport must keep its navigation when the raster changes.
	view.size_2d_override = pixels
	view.size_2d_override_stretch = true
	board.begin(Attempt.open("",1))
	for density in [1,2,3]:
		view.size = pixels * density
		for top in [0,100]:
			var safe := Rect2(0,top,pixels.x,pixels.y-top-34)
			board.fit(safe)
			var label := "%s @%dx top=%d" % [pixels,density,top]
			_touch_targets(board,pixels,label)
			var back: Rect2 = board.target("Back").get_global_rect()
			var settings: Rect2 = board.target("Settings").get_global_rect()
			check(safe.encloses(back) and safe.encloses(settings),label+" navigation stays inside safe area")
			check(settings.position.x - back.end.x >= 5.99,label+" separate navigation targets")
			if pixels.x <= 390:
				var spacing := settings.get_center().x - back.get_center().x
				check(absf(spacing - 50.0) < 0.01,label+" navigation centers stay 50 logical pixels apart")
	view.size = pixels
	view.size_2d_override = Vector2i.ZERO
	view.size_2d_override_stretch = false


func _touch_targets(board: Control, pixels: Vector2i, state: String) -> void:
	var active: Array[Button] = []
	for button: Button in board._targets.values():
		if not button.visible or button.disabled:
			continue
		var bounds := button.get_global_rect()
		check(bounds.size.x >= 43.99 and bounds.size.y >= 43.99,
			"44px %s %s %s: %s" % [pixels,state,button.name,bounds])
		check(Rect2(Vector2.ZERO,Vector2(pixels)).encloses(bounds),
			"Visible target %s %s %s: %s" % [pixels,state,button.name,bounds])
		if button.name in [&"Rotate",&"Straighten"]:
			for key in ["Undo","Hint","Trial"]:
				var tool: Rect2 = board.target(key).get_global_rect()
				check(tool.position.y-bounds.end.y >= 7.99,"8px footer clearance %s %s/%s" % [pixels,button.name,key])
			var ids: Array = board.tray_ids(board.page)
			for i in ids.size():
				var grip: Rect2 = board.tray_slot(i,ids.size())
				check(not grip.intersects(button.get_rect()),"Grab/capsule separation %s %s" % [pixels,ids[i]])
		for other in active:
			# Touching halves share a local edge; conversion to world space rounds each rect separately.
			check(not bounds.grow(-0.001).intersects(other.get_global_rect()),
				"No overlap %s %s %s/%s" % [pixels,state,button.name,other.name])
		active.append(button)


func _completion(board: Control, number: int) -> void:
	var a: Attempt = Attempt.open(fixture.path_join("b%02d" % number),number)
	board.begin(a)
	board.set_reduced_motion(false)
	board.motion.set_process(false)
	var starts: Array[StringName] = []
	var count_start := func(name: StringName): starts.append(name)
	board.motion.player.animation_started.connect(count_start)
	for action in Fixtures.audit("bridge",number).witness:
		match action.type:
			"place": check(a.place(action.id,Vector3i(action.x,action.y,action.z)),"Witness place")
			"rotate": check(a.rotate(action.id,action.axis),"Witness turn")
			"return": check(a.return_piece(action.id),"Witness return")
	DirAccess.make_dir_absolute(a._path+".tmp")
	board.trial()
	var identity: String = a.completion_id
	check(a.completed and not a.persisted_clear and starts.is_empty() and not board.motion.playing,
		"B%02d rejected save starts no ceremony" % number)
	check(board.target("RetrySave").visible and not board.target("Return").visible
		and not board.restart_allowed(),"Pending save has explicit retry and guarded replay")
	board.restart()
	board.retry_completion_save()
	check(a.completion_id == identity and a.first_clear and starts.is_empty(),"Blocked retry/replay retain first clear")
	DirAccess.remove_absolute(a._path+".tmp")
	board.target("RetrySave").pressed.emit()
	check(starts == [StringName("finish_b" if number == 4 else "finish_a")]
		and a.persisted_clear and a.completion_id == identity,"Confirmed retry starts correct ceremony once")
	board.retry_completion_save()
	board.trial()
	check(starts.size() == 1,"Repeat retry/trial cannot replay first-clear ceremony")
	board.motion.sample(board.motion.duration)
	board._refresh()
	var delivered: Array[Dictionary] = []
	var on_return := func(receipt: Dictionary):
		if a.consume_receipt(str(receipt.get("completionId",""))):
			delivered.append(receipt)
		else:
			board.receipt_save_failed()
	board.back_requested.connect(on_return)
	DirAccess.make_dir_absolute(a._path+".tmp")
	board.request_back()
	check(not board._returned and delivered.is_empty() and a.first_clear and not a.receipt_consumed
		and board.target("Return").visible,"Consume failure remains on durable result")
	board.restart()
	check(a.completion_id == identity and not board.restart_allowed(),"Consume failure blocks replay")
	var cold: Attempt = Attempt.open(fixture.path_join("b%02d" % number),number)
	board.begin(cold)
	check(cold.completion_id == identity and not cold.can_restart() and starts.size() == 1,
		"Cold pending result restores without starting a ceremony")
	board.begin(a)
	DirAccess.remove_absolute(a._path+".tmp")
	board.request_return()
	board.request_return()
	check(delivered.size() == 1 and delivered[0].firstClear and a.receipt_consumed
		and starts.size() == 1,"Consumption retry returns original first-clear once")
	board.back_requested.disconnect(on_return)
	board.motion.player.animation_started.disconnect(count_start)
