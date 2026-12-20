extends SceneTree

const Attempt := preload("res://scenes/star-letter-weaving/signal_attempt.gd")
var failures: Array[String] = []
var fixture_dir := "/tmp/signal-free-hints-%d" % OS.get_process_id()


func _initialize() -> void:
	call_deferred("_run")


func check(value: bool, message: String) -> void:
	if not value:
		failures.append(message)
		print("FAIL: ", message)


func _run() -> void:
	ProjectSettings.set_setting("playtest/three_free_hints", true)
	var args := OS.get_cmdline_user_args()
	if args.size() == 2 and args[0] == "cold":
		var cold = Attempt.new(args[1], Attempt.levels()[2])
		check(cold.hints_remaining() == 0 and cold.gesture_status().state == "exhausted", "Cold process retains exhausted preview quota")
		check(cold.restart() and cold.hints_remaining() == 0, "Cold restart retains preview quota")
		check(cold.request_gesture().get("state") == "authorized" and cold.gesture_status().total_used == 3, "Known opening is free after restart")
		var interrupted = Attempt.new(args[1], cold.level)
		check(cold.gesture.authorization.get("presented") == true and interrupted.gesture.pending.is_empty()
			and interrupted.gesture_status().total_used == 3 and interrupted.gesture_status().state == "exhausted",
			"Interrupting a known preview before its new frame creates no transferable credit")
		_finish()
		return
	DirAccess.make_dir_recursive_absolute(fixture_dir)
	_three_new_hints()
	_final_step_and_refusal()
	_finish()


func _finish() -> void:
	ProjectSettings.set_setting("playtest/three_free_hints", false)
	if failures.is_empty():
		print("PASS: signal three free gestures, known-step replay, restart/cold persistence, final-step preview and commercial suppression")
	quit(0 if failures.is_empty() else 1)


func _three_new_hints() -> void:
	var level: Dictionary = Attempt.levels()[2]
	var path := fixture_dir.path_join("quota.cfg")
	var a = Attempt.new(path, level)
	a.share_hints_enabled = true
	a.video_hints_enabled = true
	check(a.hints_remaining() == 3, "Preview opens with three free gestures")
	for index in 3:
		var before: Dictionary = a.state.duplicate(true)
		var grant: Dictionary = a.request_gesture()
		check(grant.get("state") == "authorized" and a.hints_remaining() == 2 - index, "New preview gesture charges once")
		check(a.state == before, "Preview authorization does not move cards")
		check(a.gesture_mark_presented(grant.get("request_id", "")), "Preview first frame persists")
		var writes: int = a.gesture_write_count
		check(a.request_gesture().get("request_id") == grant.request_id and a.gesture_write_count == writes, "Same-step preview replay is free")
		check(a._apply_gesture_action(grant.action), "Preview action remains manual")
	check(a.hints_remaining() == 0 and a.gesture_status().state == "exhausted", "Fourth new preview gesture is capped")
	check(a.request_gesture().get("reason") == "exhausted", "Commercial channels stay hidden in preview")
	var output: Array = []
	var code := OS.execute(OS.get_executable_path(), ["--headless", "--path", ProjectSettings.globalize_path("res://"), "--script", "res://tests/signal_free_hint_test.gd", "--", "cold", path], output, true)
	check(code == 0, "Independent cold process: " + str(output))


func _final_step_and_refusal() -> void:
	var final = Attempt.new(fixture_dir.path_join("final.cfg"), Attempt.levels()[3])
	check(final.act(final._native_action(final.level.hintActions[0])), "Two-step level reaches its final placement")
	check(final.request_gesture().get("state") == "authorized", "Preview may demonstrate the final step without auto-playing it")
	var refused = Attempt.new(fixture_dir.path_join("refused.cfg"), Attempt.levels()[2])
	refused.act({"type": "pan", "dx": 1, "dy": 0})
	check(not FileAccess.file_exists(refused._path), "Camera movement creates no save")
	DirAccess.make_dir_absolute(refused._path + ".tmp")
	check(refused.request_gesture().get("reason") == "save_failed" and refused.hints_remaining() == 3 and not refused.assisted, "Refused preview neither reveals nor charges")
	check(not FileAccess.file_exists(refused._path), "Refused preview leaves no save")
	DirAccess.remove_absolute(refused._path + ".tmp")
	check(refused.request_gesture().get("state") == "authorized" and refused.hints_remaining() == 2, "Preview retry commits once")
