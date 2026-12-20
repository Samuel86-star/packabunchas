extends SceneTree

const Attempt := preload("res://scenes/star-chart-puzzle/chart_attempt.gd")
const Scene := preload("res://scenes/star-chart-puzzle/chart_board.tscn")
const SETTING := "playtest/three_free_hints"
var failures: Array[String] = []
var fixture := "/tmp/chart-free-hints-%d" % OS.get_process_id()
var catalog: Dictionary = preload("res://assets/chart-play/catalog.tres").data.puzzles


func _initialize() -> void:
	_run.call_deferred()


func check(ok: bool, message: String) -> void:
	if not ok:
		failures.append(message)
		printerr("FAIL: ", message)


func make(path := "", id := "J21"):
	return Attempt.new(path, catalog[id], catalog[id].key)


func open_hint(a, id: String) -> void:
	a.change_page(floori(a.candidates().find(id) / 3.0) + 1)
	a.select(id)
	a.advance_hint()


func solve(a) -> void:
	while not a.candidates().is_empty():
		var id: String = a.page_pieces()[0]
		a.select(id)
		while a.turns[id] != 0:
			a.rotate()
		var target: Dictionary = a.piece(id)
		check(a.release_piece(id, target.row, target.col).ok, "Valid completion placement")


func _run() -> void:
	var before_setting = ProjectSettings.get_setting(SETTING, false)
	ProjectSettings.set_setting(SETTING, true)
	DirAccess.make_dir_recursive_absolute(fixture)
	var path := fixture.path_join("quota.cfg")
	var a = make(path)
	var ids: Array = a.candidates().duplicate()
	check(not a.reveal_hint() and not FileAccess.file_exists(path), "Unavailable reveal neither writes nor consumes")
	for index in 3:
		open_hint(a, ids[index])
		check(a.reveal_hint() and a.hint_answer().id == ids[index]
			and a.free_hints_remaining() == 2 - index, "New concrete step consumes exactly once")
		var bytes := FileAccess.get_file_as_bytes(path)
		check(a.reveal_hint() and FileAccess.get_file_as_bytes(path) == bytes, "Repeated reveal does not write or consume")
	open_hint(a, ids[3])
	var exhausted_bytes := FileAccess.get_file_as_bytes(path)
	check(a.hint_quota_exhausted() and not a.reveal_hint() and a.hint_answer().is_empty()
		and a.hint_reveal_count == 3 and FileAccess.get_file_as_bytes(path) == exhausted_bytes,
		"Fourth distinct step is refused without a write or answer")
	a.restart()
	a = make(path)
	check(a.free_hints_remaining() == 0 and a.assisted, "Restart and cold load retain exhausted quota and assistance")
	open_hint(a, ids[0])
	check(a.reveal_hint() and a.hint_reveal_count == 3, "Restarted same answer is free to revisit")
	a.rotate()
	a.clear_selection()
	open_hint(a, ids[0])
	check(a.reveal_hint() and a.hint_reveal_count == 3, "Changed orientation does not recharge the same concrete answer")
	solve(a)
	check(a.consume_receipt(a.completion_id) and a.restart(), "Completed level can replay after receipt")
	a = make(path)
	check(a.begin_replay() and a.history.is_empty(), "Automatic replay starts from an acknowledged result without history")
	open_hint(a, ids[3])
	check(a.hint_quota_exhausted() and not a.reveal_hint() and a.free_hints_remaining() == 0, "Completed replay never refreshes quota")
	check(make("", "J22").free_hints_remaining() == 3, "A separate level has its own quota")
	_legacy_and_toggle()
	_failures_and_locks()
	await _ui()
	ProjectSettings.set_setting(SETTING, before_setting)
	if failures.is_empty():
		print("PASS: chart three free concrete hints, same-answer reuse, restart/cold/replay persistence, legacy/off compatibility, refusal/write failure, UI at 320 and 390")
	quit(int(not failures.is_empty()))


func _legacy_and_toggle() -> void:
	ProjectSettings.set_setting(SETTING, false)
	var path := fixture.path_join("legacy.cfg")
	var a = make(path)
	var ids: Array = a.candidates().duplicate()
	for index in 2:
		open_hint(a, ids[index])
		check(a.reveal_hint(), "Normal-mode legacy reveal")
	ProjectSettings.set_setting(SETTING, true)
	a = make(path)
	check(a.free_hints_remaining() == 1 and not a.recovered, "Existing v1 reveal count is charged against quota")
	open_hint(a, ids[1])
	check(a.reveal_hint() and a.free_hints_remaining() == 1, "Existing exact reveal receives stable alias without consuming")
	open_hint(a, ids[2])
	check(a.reveal_hint() and a.free_hints_remaining() == 0, "One remaining legacy allowance")
	ProjectSettings.set_setting(SETTING, false)
	a = make(path)
	open_hint(a, ids[3])
	check(not a.recovered and a.reveal_hint() and a.hint_reveal_count == 4, "Disabling playtest keeps v1 progress and normal unrestricted reveals")
	ProjectSettings.set_setting(SETTING, true)
	check(make(path).free_hints_remaining() == 0, "Re-enabling never replenishes an over-quota old record")


func _failures_and_locks() -> void:
	var path := fixture.path_join("failed.cfg")
	var a = make(path)
	open_hint(a, a.candidates()[0])
	check(not FileAccess.file_exists(path), "An unopened answer leaves storage untouched")
	for key in ["obscured", "drag_active"]:
		a.set(key, true)
		check(not a.reveal_hint() and a.hint_reveal_count == 0 and not FileAccess.file_exists(path), "Locked hint has no side effects: " + key)
		a.set(key, false)
	DirAccess.make_dir_absolute(path + ".tmp")
	check(not a.reveal_hint() and not a.assisted and a.hint_reveal_count == 0 and a._revealed_keys.is_empty()
		and a.hint_answer().is_empty() and not FileAccess.file_exists(path), "Failed write rolls back quota and does not disclose")
	DirAccess.remove_absolute(path + ".tmp")
	check(a.reveal_hint() and a.free_hints_remaining() == 2, "Explicit retry saves once before disclosure")


func _ui() -> void:
	for logical in [Vector2i(320, 568), Vector2i(390, 844)]:
		var view := SubViewport.new()
		view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
		view.size = logical * 2
		view.size_2d_override = logical
		view.size_2d_override_stretch = true
		root.add_child(view)
		var board := Scene.instantiate()
		view.add_child(board)
		board.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		board.set_sound_enabled(false)
		var a = make(fixture.path_join("ui-%d.cfg" % logical.x))
		board.begin(a)
		board.fit(Rect2(Vector2.ZERO, Vector2(logical) - Vector2(0, 34)))
		board.set_active(true)
		board.set_reduced_motion(true)
		board.teaching = false
		var ids: Array = a.candidates().duplicate()
		for index in 3:
			a.change_page(floori(a.candidates().find(ids[index]) / 3.0) + 1)
			board._select(ids[index])
			board._hint()
			check(board._hint_step.get("id") == ids[index] and a.gesture_status().free_remaining == 2 - index
				and a.hint_reveal_count == index + 1 and a.assisted, "UI authorizes one complete playtest piece")
			check(board.target("Hint").visible and not board._targets.has("HintAction"), "Single lantern replaces legacy Show Step")
			await process_frame
			RenderingServer.force_draw(false)
			RenderingServer.force_sync()
			check(a.gesture.authorization.get("presented", false), "First frame confirms before the test completes the piece")
			var target: Dictionary = a.piece(ids[index])
			while a.turns[ids[index]] != 0:
				a.rotate()
			check(a.release_piece(ids[index], int(target.row), int(target.col)).ok, "Player completes the authorized piece")
			board._refresh()
		open_hint(a, ids[3])
		board._refresh()
		board._hint()
		check(board._gesture_copy == "本局提示已用完" and board.target("Hint").accessibility_name == "提示，本局提示已用完",
			"UI explicitly explains exhausted quota")
		check(board.target("Hint").visible and not board._targets.has("HintAction"), "Exhausted lantern remains in place")
		var left: float = board.layout.thumb.end.x + 8
		var width: float = board.layout.teach_hide.position.x - 5 - left
		var extent: Vector2 = board.art.ink_extent(board._canvas, board._gesture_copy, 11 if board.layout.compact else 12)
		check(extent.x <= width, "Exhausted copy fits existing paper at " + str(logical))
		await process_frame
		if DisplayServer.get_name() != "headless":
			await RenderingServer.frame_post_draw
			view.get_texture().get_image().save_png(fixture.path_join("exhausted-%d.png" % logical.x))
		view.queue_free()
		await process_frame
	print("Chart quota captures: ", fixture, " (PNG only with graphical renderer)")
