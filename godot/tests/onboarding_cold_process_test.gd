extends SceneTree
## Real cold-process worker. Production save paths and Boot routing are not overridden.

var failures: Array[String] = []


func _initialize() -> void:
	call_deferred("_run")


func check(value: bool, message: String) -> void:
	if not value:
		failures.append(message)
		printerr("FAIL: " + message)


func until(condition: Callable, milliseconds := 10000) -> bool:
	var deadline := Time.get_ticks_msec() + milliseconds
	while not condition.call() and Time.get_ticks_msec() < deadline:
		await process_frame
	return condition.call()


func _run() -> void:
	var isolation: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://onboarding-isolation.json"))
	check(OS.get_user_data_dir() == isolation.directory, "default user:// resolves to the owned isolated directory")
	check(FileAccess.get_file_as_string("user://.onboarding-cold-owner") == isolation.owner,
		"isolated user directory ownership marker matches")
	if not failures.is_empty():
		quit(1)
		return
	var mode := ""
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--mode="):
			mode = arg.trim_prefix("--mode=")
	var boot := load("res://app/boot.tscn").instantiate() as Control
	boot.reduced_motion = true
	root.add_child(boot)
	check(boot.preferences_path == "user://preferences.cfg" and boot.packing_save_path == "user://packing-v2.cfg"
		and boot.onboarding_save_path == "user://onboarding.cfg", "worker uses unchanged production save paths")
	if mode == "first":
		check(await until(func(): return boot.get("_direct_playable") == true),
			"first isolated process reaches playable direct P01")
		check(boot.get("_packing_route") == null and boot.get_node_or_null("Stage/Home") == null,
			"first process creates neither map nor Home before P01")
		check(FileAccess.file_exists("user://onboarding.cfg"), "first process persists direct-shown before termination")
	elif mode == "second":
		check(await until(func():
			var home := boot.get_node_or_null("Stage/Home") as Control
			return boot.phase_name() == "home" and home != null and home.is_visible_in_tree()),
			"second isolated process opens Home")
		check(boot.get("_packing_board") == null or not boot._packing_board.visible,
			"second process does not force another P01 visit")
		var state = load("res://app/onboarding_state.gd").new("user://onboarding.cfg")
		check(state.direct_p01_shown and not state.station_entered, "second process reads the first process fact")
	else:
		check(false, "worker requires --mode=first or --mode=second")
	print("ONBOARDING_COLD_WORKER mode=", mode, " failures=", failures.size(), " user=", OS.get_user_data_dir())
	quit(0 if failures.is_empty() else 1)
