extends SceneTree

const Attempt := preload("res://scenes/star-letter-weaving/signal_attempt.gd")
const Board := preload("res://scenes/star-letter-weaving/signal_board.tscn")
const FONT := preload("res://assets/star-journal.ttf")

var failures: Array[String] = []
var sandbox: DirAccess
var view: SubViewport
var board: Control
var serial := 0
var capture_dir := ""
var capture_records: Array[Dictionary] = []


func _initialize() -> void:
	_run.call_deferred()


func check(value: bool, message: String) -> bool:
	if not value:
		failures.append(message)
		printerr("FAIL: ", message)
	return value


func _run() -> void:
	for argument in OS.get_cmdline_user_args():
		if argument.begins_with("--capture="):
			capture_dir = argument.trim_prefix("--capture=")
	if not capture_dir.is_empty():
		DirAccess.make_dir_recursive_absolute(capture_dir)
	sandbox = DirAccess.create_temp("signal-onboarding")
	if sandbox == null:
		printerr("Failed to isolate signal onboarding saves")
		quit(1)
		return
	view = SubViewport.new()
	view.size = Vector2i(390, 844)
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(view)
	board = Board.instantiate()
	view.add_child(board)
	board.set_anchors_preset(Control.PRESET_TOP_LEFT)
	board.size = view.size
	board.set_sound_enabled(false)
	_s01_knob_exception()
	_s01_two_stage_guidance()
	_s02_rotation_discovery()
	_s01_page_two_fallback()
	_s06_empty_paper_guidance()
	_s13_contact_brackets()
	_s14_side_seam_and_blocked_rotation()
	_isolated_overlap_and_edge_feedback()
	_group_and_excess_feedback()
	_old_seam_routing()
	_read_reminder_reentry()
	await _lantern_priority()
	await _interruptions_idle_and_cleared_replay()
	_layout_and_glyph_contract()
	_causal_layout_contract()
	await _coach_repaints()
	if not capture_dir.is_empty():
		await _capture_states()
	view.queue_free()
	await process_frame
	if failures.is_empty():
		print("PASS: signal onboarding S01/S02/S06, causal bubbles, dual-screen layout, lifecycle and 0 Hz")
	quit(0 if failures.is_empty() else 1)


func _begin(number: int, reduced := true):
	serial += 1
	var attempt = Attempt.open(sandbox.get_current_dir().path_join("case-%d" % serial), number)
	board.set_reduced_motion(reduced)
	board.begin(attempt)
	board.fit(Rect2(Vector2.ZERO, Vector2(view.size)))
	board.set_active(true)
	board.notification(Node.NOTIFICATION_APPLICATION_RESUMED)
	board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	return attempt


func _advance(seconds: float) -> void:
	var frames := maxi(1, ceili(seconds * 60.0))
	for frame in frames:
		board._process(seconds / frames)


func _guide() -> RefCounted:
	return board.get("_onboarding")


func _s01_knob_exception() -> void:
	var attempt = _begin(1)
	check(board.turn_tab == Rect2() and board.turn_hit == Rect2(), "S01 starts without tray knob geometry")
	board._select("A")
	check(board.selected == "A" and board.turn_tab == Rect2() and board.turn_hit == Rect2(),
		"S01 hides the selected tray knob and its hit target")
	check(attempt.act({"type": "rotate", "id": "A"}), "S01 interface exception leaves Attempt rotation legal")
	board._update_after_move("A")
	board._undo()
	board._select("A")
	check(board.turn_tab == Rect2() and board.turn_hit == Rect2(), "S01 undo does not restore the tray knob")
	board._select("C")
	check(board.turn_tab == Rect2() and board.turn_hit == Rect2(), "S01 hides the paper knob and its hit target")
	var expected := "向上拖卡，对齐两格图案" + ("，横滑翻页" if board.page_count > 1 else "")
	check(board._tray_caption() == expected, "S01 uses the signed reduced tray caption")


func _s01_two_stage_guidance() -> void:
	var attempt = _begin(1, false)
	var guide = _guide()
	if not check(guide != null, "S01 creates an in-memory onboarding session") or guide == null:
		return
	check(guide.eligible and not guide.done, "Unfinished formal S01 enables coaching")
	_advance(0.58)
	check(guide.stage == 0 and guide.copy.is_empty(), "S01 observation waits 0.6 seconds")
	_advance(0.04)
	check(guide.stage == 1 and guide.copy == "看末端两枚图案，挑一张拖来接上",
		"S01 phase one observes the two terminal symbols without naming E")
	check(not board._gesture_paint.visible and not attempt.assisted and attempt.gesture.total_used == 0,
		"S01 coaching uses neither the lantern ghost nor its quota")
	_advance(5.98)
	check(guide.stage == 2 and guide.copy == "把高亮卡向上拖，贴到末端两格" and guide.hand,
		"S01 phase two adds only the light hand at 6 seconds")
	board._press_pointer(board.tray_slots.E.get_center(), 0)
	_advance(0.08)
	check(guide.alpha > 0.0 and guide.alpha < 1.0, "S01 press starts a smooth 0.15 second fade")
	_advance(0.08)
	check(guide.alpha == 0.0, "S01 coaching clears within 0.15 seconds")
	board._cancel_gesture()
	var alternative := _find_drop(attempt, "clean", 0, "E")
	if not check(not alternative.is_empty(), "S01 has a non-E first legal seam") or alternative.is_empty():
		return
	_apply_drop(attempt, alternative)
	check(guide.done, "Any player-made legal new seam retires S01 coaching")
	_advance(1.0)
	check(guide.copy.is_empty() and not guide.hand and guide.alpha == 0.0, "Retired S01 coaching stays hidden")
	board._undo()
	_advance(1.0)
	check(guide.done and guide.copy.is_empty(), "S01 undo never revives retired coaching")
	attempt.restart()
	board.begin(attempt)
	check(not guide.done and guide.stage == 0, "Unfinished S01 restart resets its session clock")
	check(sandbox.get_files().is_empty(), "S01 coaching creates no save files")


func _s02_rotation_discovery() -> void:
	var attempt = _begin(2)
	var guide = _guide()
	check(guide != null and guide.eligible, "Unfinished formal S02 enables coaching")
	check(guide.get("_bubble_shadow") != null and guide.get("_bubble_paper") != null and guide.get("_tray_rim") != null,
		"Coaching reuses StyleBoxFlat members instead of allocating every frame")
	_advance(0.62)
	check(guide.stage == 1 and guide.copy == "点一下纸卡，可以转动方向", "S02 invites a tap after 0.6 seconds")
	check(board.selected.is_empty(), "S02 invitation never preselects F")
	var expected := "轻点选卡转向，向上拖卡" + ("，横滑翻页" if board.page_count > 1 else "")
	check(board._tray_caption() == expected, "S02 uses the unified tray caption")
	board._select("B")
	_advance(0.0)
	check(board.selected == "B" and board.turn_tab.has_area(), "S02 player selection exposes the real knob")
	check(guide.copy == "点旋钮顺转 90°，换边比比图案" and guide.hand_id == "B",
		"S02 bubble relays to the card the player actually selected")
	_advance(6.0)
	check(guide.stage == 2 and guide.hand and guide.hand_id == "B", "S02 fallback hand stays on the selected knob")
	check(not board._gesture_paint.visible, "S02 fallback never reveals a rotated ghost or D landing")
	board._rotate()
	check(attempt.state.turns.B == 1 and guide.done, "First successful rotation of any card retires S02")
	board._undo()
	_advance(0.5)
	check(guide.done and guide.copy.is_empty(), "S02 undo never revives retired coaching")
	attempt.restart()
	board.begin(attempt)
	_advance(6.1)
	check(guide.stage == 2 and guide.hand_id == "F" and board.selected.is_empty(),
		"S02 unselected fallback points at F without selecting it")
	if check(guide.has_method("_s02_hand_target"), "S02 exposes its actual hand anchor"):
		var hand_target: Dictionary = guide._s02_hand_target(board)
		_check_hand_inside_card(hand_target, board.tray_slots.F)
	attempt = _begin(2)
	var wrong := _find_drop(attempt, "bad")
	if check(not wrong.is_empty(), "S02 has a wrong-seam drop for escalation") and not wrong.is_empty():
		_apply_drop(attempt, wrong)
		_advance(1.9)
		check(guide.stage == 2 and guide.hand, "One wrong unrotated drop escalates S02 before 6 seconds")


func _s01_page_two_fallback() -> void:
	view.size = Vector2i(320, 568)
	board.size = view.size
	_begin(1)
	var guide = _guide()
	_advance(6.1)
	check(guide.stage == 2 and guide.copy == "把高亮卡向上拖，贴到末端两格", "S01 page-one fallback starts with the high-card copy")
	if check(guide.has_method("_s01_terminal_glow"), "S01 exposes its terminal highlight state"):
		check(guide._s01_terminal_glow(board) > 0.0, "S01 phase two retains the C terminal highlight")
	# Both settled pages backfill E. Inject its fully clipped intermediate projection
	# without changing the deck, then exercise the off-page branch at 320.
	board._settle_page(board.page_count - 1)
	var e_rect: Rect2 = board._tray_card_rects.E
	board.tray_slots.erase("E")
	board.tray_peeks.E = {"rect": e_rect, "clip": Rect2()}
	var hidden: bool = not board.tray_slots.has("E")
	_advance(0.0)
	check(hidden, "S01 fixture finds a real paging projection with E clipped")
	check(guide.copy == "看末端两枚图案，挑一张拖来接上" and not guide.hand,
		"S01 phase two degrades to observation copy while E is off-page")
	board.page = 0
	board._page_shift = 0.0
	board._project_tray_cards()
	board._refresh()
	_advance(0.0)
	check(guide.copy == "把高亮卡向上拖，贴到末端两格" and guide.hand,
		"S01 high-card guidance resumes when E is visible")
	if check(guide.has_method("_s01_terminal_glow"), "S01 exposes its terminal highlight state"):
		check(guide._s01_terminal_glow(board) > 0.0, "S01 C highlight remains after paging")


func _s06_empty_paper_guidance() -> void:
	var attempt = _begin(6)
	var guide = _guide()
	check(guide != null and guide.eligible, "Unfinished formal S06 enables coaching")
	_advance(0.62)
	check(guide.stage == 1 and guide.copy == "从空纸开始，先放两张能对上的卡", "S06 empty-paper invitation appears at 0.6 seconds")
	var actions: Array = attempt.level.hintActions
	var first: Dictionary = actions[0]
	var second: Dictionary = actions[1]
	board._press_pointer(board.tray_slots.B.get_center(), 0)
	board._move_pointer(board.tray_slots.B.get_center() - Vector2(0, 15))
	_advance(0.05)
	check(guide.alpha == 0.0, "Dragging the first S06 card immediately hides the empty-paper invitation")
	board._cancel_gesture()
	_apply_opening_placement(attempt, first)
	board._update_after_move(str(first.id))
	check(attempt.state.poses.size() == 1 and guide.cause.is_empty(),
		"S06 first card never produces the isolated-card error")
	_advance(2.45)
	check(guide.copy.is_empty(), "S06 second-card invitation waits 2.5 seconds")
	_advance(0.10)
	check(guide.stage == 2 and guide.copy == "再挑一张贴上来，对齐两格相同图案",
		"S06 gently invites the second card (stage=%d, copy=%s, wait=%.3f)" % [guide.stage, guide.copy, guide._phase_time])
	_apply_opening_placement(attempt, second)
	board._update_after_move(str(second.id))
	check(guide.done, "S06 first legal seam retires coaching")
	board._undo()
	_advance(0.5)
	check(guide.done and guide.copy.is_empty(), "S06 undo never revives retired coaching")
	var other = _begin(3)
	check(not guide.eligible and other.level.id == "signal:03", "S03 receives no proactive opening coach")


func _apply_opening_placement(attempt: RefCounted, placement: Dictionary) -> void:
	var id := str(placement.id)
	var target_turn := int(placement.get("r", attempt.state.turns[id]))
	while int(attempt.state.turns[id]) != target_turn:
		check(attempt.act({"type": "rotate", "id": id}), "Opening placement rotates " + id)
	check(attempt.act({"type": "place", "id": id, "x": int(placement.x), "y": int(placement.y)}),
		"Opening placement places " + id)


func _s13_contact_brackets() -> void:
	for count in [1, 3]:
		var attempt = _begin(13)
		var action := _find_drop(attempt, "contacts", count)
		if not check(not action.is_empty(), "S13 has a real %d-contact bad drop" % count) or action.is_empty():
			continue
		_apply_drop(attempt, action)
		var guide = _guide()
		check(guide.cause.get("kind", "") == "length", "S13 %d-contact drop uses length feedback" % count)
		var expected := "只贴了 1 格，需对齐两格" if count == 1 else "贴了 3 格太多，只能恰好贴 2 格"
		check(guide.cause.get("copy", "") == expected, "S13 %d-contact copy is exact" % count)
		check(guide.cause.get("brackets", []).size() == 1
			and guide.cause.brackets[0].contacts.size() == count,
			"S13 %d-contact feedback draws one pure bracket" % count)
		check(guide.cause.get("crosses", []).is_empty(), "S13 %d-contact bracket has no symbol cross or number capsule" % count)
		_advance(1.75)
		check(not guide.cause.is_empty(), "Ordinary causal bubble remains at 1.75 seconds")
		_advance(0.10)
		check(guide.cause.is_empty(), "Ordinary causal bubble expires at 1.8 seconds")


func _s14_side_seam_and_blocked_rotation() -> void:
	var attempt = _begin(14)
	var action := _find_drop(attempt, "side")
	if check(not action.is_empty(), "S14 has a legal main seam plus a bad side seam") and not action.is_empty():
		_apply_drop(attempt, action)
		var guide = _guide()
		check(guide.cause.get("kind", "") == "side", "S14 specializes the bad side seam")
		check(guide.cause.get("copy", "") == "侧边碰到邻卡，这里图案不合", "S14 side-seam copy is exact")
		var crosses: Array = guide.cause.get("crosses", [])
		check(not crosses.is_empty() and crosses.all(func(contact: Dictionary): return not contact.match),
			"S14 marks only mismatched side-seam cells")
		check(guide.cause.get("brackets", []).is_empty(), "S14 side mismatch uses crosses, not a length bracket")
	attempt = _begin(14)
	board._select("D")
	board._rotate()
	var guide = _guide()
	check(guide.cause.get("kind", "") == "rotate_blocked", "S14 D exposes blocked in-place rotation")
	check(guide.cause.get("copy", "") == "旁边卡住了，移开一点再转", "Blocked rotation uses the signed nearby copy")
	check(int(guide.cause.get("target_turn", -1)) == 1 and not guide.cause.get("overlap_cells", []).is_empty(),
		"Blocked rotation stores the clockwise target and actual overlap cells")
	check(not board.has_method("_show_status"), "Blocked rotation has no duplicate 0.8 second footer strip")


func _isolated_overlap_and_edge_feedback() -> void:
	var attempt = _begin(1)
	check(attempt.act({"type": "place", "id": "A", "x": 20, "y": 20}), "Isolated A is geometrically legal")
	board._update_after_move("A")
	var guide = _guide()
	check(guide.cause.get("kind", "") == "isolated", "An isolated card is reported with at least two cards on paper")
	check(guide.cause.get("copy", "") == "还没接上，贴到纸卡边上对齐两格", "Isolated-card copy is exact")
	_advance(1.9)
	check(guide.stage == 2 and guide.hand, "One isolated drop escalates S01 before 6 seconds")
	attempt = _begin(1)
	board._grab_id = "A"
	board._drop_cell = Vector2i(attempt.state.poses.C.x, attempt.state.poses.C.y)
	board._drop_rect = board.paper_rect("C")
	board._drop_valid = false
	board._finish_drop("A", board.paper_rect("C").get_center(), board.tray_slots.A.get_center(), false)
	check(guide.cause.get("kind", "") == "overlap" and guide.cause.get("copy", "").is_empty(),
		"Ordinary overlap shows local red cells without a duplicate bubble")
	check(not guide.cause.get("overlap_cells", []).is_empty(), "Overlap feedback retains the actual overlapping cells")
	attempt = _begin(1)
	board._grab_id = "A"
	board._drop_cell = Vector2i(30, 30)
	board._drop_rect = Rect2(board.paper.end - Vector2(4, 60), Vector2(32, 48))
	board._drop_valid = false
	board._finish_drop("A", board.paper.end - Vector2(6, 40), board.tray_slots.A.get_center(), false)
	check(guide.cause.get("kind", "") == "edge_clip", "Paper-edge clipping gets its own causal feedback")
	check(guide.cause.get("copy", "") == "靠纸边停一下，或拖空白处移纸", "Paper-edge copy is exact")


func _group_and_excess_feedback() -> void:
	var attempt = _begin(3)
	for action in attempt.level.hintActions:
		check(attempt.act(attempt._native_action(action)), "S03 fixture follows its authored solution")
	check(attempt.act({"type": "place", "id": "D", "x": 20, "y": 20}), "S03 seventh card moves into a second legal group")
	board._update_after_move("D")
	var guide = _guide()
	_advance(0.20)
	check(guide.cause.is_empty(), "Seven-card group feedback waits for 0.35 seconds")
	_advance(0.20)
	check(guide.cause.get("kind", "") == "groups", "S03 two valid groups trigger group feedback")
	check(guide.cause.get("copy", "") == "7 张已齐但分成 2 组，连成一整组", "S03 group copy reports the real group count")
	check(guide.cause.get("group", []).size() == 1 and guide.cause.get("duration", 0.0) == 2.2,
		"S03 outlines only the smaller group for 2.2 seconds")
	_advance(2.3)
	check(guide.cause.is_empty() and not board._has_board_motion(),
		"S03 group feedback leaves no legacy reminder clock after expiring")
	attempt = _begin(1)
	for action in attempt.level.hintActions:
		check(attempt.act(attempt._native_action(action)), "S01 fixture reaches seven connected cards")
	check(attempt.act({"type": "place", "id": "A", "x": 20, "y": 20}), "S01 accepts an eighth geometrically legal card")
	board._update_after_move("A")
	check(guide.cause.get("kind", "") == "excess", "The eighth card triggers return-to-tray feedback")
	check(guide.cause.get("copy", "") == "只需选 7 张，把多余的拖回托盘", "Eighth-card copy is exact")
	check(guide.cause.get("tray_rim", false), "Eighth-card feedback lights the tray return rim")


func _apply_drop(attempt: RefCounted, action: Dictionary) -> void:
	var id := str(action.id)
	while int(attempt.state.turns[id]) != int(action.get("r", 0)):
		check(attempt.act({"type": "rotate", "id": id}), "Causal fixture rotates " + id)
	check(attempt.act({"type": "place", "id": id, "x": int(action.x), "y": int(action.y)}),
		"Causal fixture places " + id)
	board._update_after_move(id)
	board._refresh()
	_check_tray_disjoint()


func _find_drop(attempt: RefCounted, mode: String, contact_count := 0, excluded_id := "", only_id := "", excluded_pose := {}) -> Dictionary:
	var base: Dictionary = attempt.state.duplicate(true)
	var points: Dictionary = {}
	for pose in base.poses.values():
		for x in range(int(pose.x) - 3, int(pose.x) + 4):
			for y in range(int(pose.y) - 3, int(pose.y) + 4):
				points[Vector2i(x, y)] = true
	for id in attempt.level.deck:
		if base.poses.has(id) or id == excluded_id or (not only_id.is_empty() and id != only_id):
			continue
		for rotation in 4:
			for point in points:
				var pose := {"x": point.x, "y": point.y, "r": rotation}
				if pose == excluded_pose:
					continue
				if not attempt.fits(id, pose, base):
					continue
				var layout: Dictionary = base.duplicate(true)
				layout.turns[id] = rotation
				layout.poses[id] = pose
				var own: Array = attempt.inspect(layout).edges.filter(func(edge: Dictionary): return id in [edge.a, edge.b])
				var good: Array = own.filter(func(edge: Dictionary): return edge.ok)
				var bad: Array = own.filter(func(edge: Dictionary): return not edge.ok)
				var matched: Array = []
				match mode:
					"contacts": matched = bad.filter(func(edge: Dictionary): return edge.contacts.size() == contact_count)
					"side":
						if not good.is_empty():
							for edge in bad:
								if edge.contacts.size() == 2 and edge.contacts.any(func(contact: Dictionary): return not contact.match):
									matched.append(edge)
					"clean": matched = good if bad.is_empty() else []
					"bad": matched = bad
				if not matched.is_empty():
					return {"id": id, "x": point.x, "y": point.y, "r": rotation, "edge": matched[0]}
	return {}


func _apply_seventh_drop(attempt: RefCounted, action: Dictionary) -> void:
	var id := str(action.id)
	while int(attempt.state.turns[id]) != int(action.get("r", 0)):
		check(attempt.act({"type": "rotate", "id": id}), "Seventh-card fixture rotates " + id)
	board._update_after_move(id, false)
	board._grab_id = id
	board._drop_cell = Vector2i(int(action.x), int(action.y))
	board._drop_rect = board._pose_rect({"x": int(action.x), "y": int(action.y), "r": int(action.get("r", 0))})
	board._finish_drop(id, board.paper.get_center(), board.tray_slots[id].get_center(), true)
	board._refresh()


func _old_seam_routing() -> void:
	var attempt = _begin(1)
	_apply_drop(attempt, attempt._native_action(attempt.level.hintActions[0]))
	var wrong := _find_drop(attempt, "bad")
	if not check(not wrong.is_empty(), "S01 fixture creates an old bad seam at six cards") or wrong.is_empty():
		return
	_apply_drop(attempt, wrong)
	var clean := _find_drop(attempt, "clean")
	if not check(not clean.is_empty(), "S01 seventh card can be clean while an old seam is bad") or clean.is_empty():
		return
	_apply_seventh_drop(attempt, clean)
	var guide = _guide()
	_advance(0.20)
	check(guide.cause.is_empty(), "Old-seam Read reminder waits 0.35 seconds")
	_advance(0.20)
	check(guide.cause.get("kind", "") == "read_reminder", "A clean seventh card routes hidden old faults to Read")
	check(guide.cause.get("copy", "") == "7 张已齐但有错缝，点译读查看", "Old-seam Read reminder copy is exact")
	check(guide.dims_paper_caption() and guide.read_highlight(), "Old-seam reminder dims the paper caption and lights Read")
	check(guide.cause.get("duration", 0.0) == 2.2, "Old-seam reminder lasts 2.2 seconds")
	attempt = _begin(1)
	_apply_drop(attempt, attempt._native_action(attempt.level.hintActions[0]))
	_apply_drop(attempt, wrong)
	var seventh_bad := _find_drop(attempt, "bad")
	if check(not seventh_bad.is_empty(), "S01 fixture can place a seventh card with its own fault") and not seventh_bad.is_empty():
		_apply_seventh_drop(attempt, seventh_bad)
		_advance(0.45)
		check(guide.cause.get("kind", "") in ["length", "symbols", "side"],
			"A faulty seventh card keeps its immediate seam feedback")
		check(not guide.dims_paper_caption() and not guide.read_highlight(),
			"A faulty seventh card does not trigger the old-seam Read reminder")


func _read_reminder_reentry() -> void:
	for mode in ["return", "move_rotate", "undo"]:
		var attempt = _begin(14 if mode != "return" else 1)
		if mode != "return":
			_apply_drop(attempt, _find_drop(attempt, "side"))
			_apply_drop(attempt, _find_drop(attempt, "clean"))
		else:
			_apply_drop(attempt, attempt._native_action(attempt.level.hintActions[0]))
			var wrong := _find_drop(attempt, "bad")
			_apply_drop(attempt, wrong)
			_apply_drop(attempt, _find_drop(attempt, "clean"))
		check(attempt.state.poses.size() == 7 and not attempt.inspect().bad.is_empty(),
			"Read-reminder reentry fixture keeps an old bad seam in " + mode)
		if mode == "return":
			check(attempt.act({"type": "place", "id": "D", "x": 5, "y": 1}), "Eighth-card setup is legal")
			board._update_after_move("D")
			check(attempt.act({"type": "return", "id": "D"}), "Eighth card returns to tray")
			board._update_after_move("D")
		else:
			var moved := _find_clean_move(attempt, "C")
			if not check(not moved.is_empty(), "Seven-card fixture has a clean internal adjustment") or moved.is_empty():
				continue
			_apply_drop(attempt, moved)
			if mode == "undo":
				var clean_state: Dictionary = attempt.state.duplicate(true)
				var second := _find_clean_move(attempt, "C")
				if not check(not second.is_empty(), "Undo fixture has a second clean adjustment") or second.is_empty():
					continue
				_apply_drop(attempt, second)
				for step in 8:
					if attempt.state == clean_state:
						break
					board._undo()
				check(attempt.state == clean_state, "Undo returns to the verified clean snapshot")
		_advance(0.45)
		var guide = _guide()
		check(guide.cause.get("kind", "") == "read_reminder", "Old-seam reminder follows %s into seven cards (cause=%s, pending=%s, bad=%s)" % [mode, guide.cause, guide.pending, board._report.bad])
		check(guide.read_highlight(), "Read rim lights after %s into seven cards" % mode)


func _find_clean_move(attempt: RefCounted, id: String) -> Dictionary:
	var saved: Dictionary = attempt.state.poses[id].duplicate()
	attempt.state.poses.erase(id)
	var action := _find_drop(attempt, "clean", 0, "", id, saved)
	attempt.state.poses[id] = saved
	return action


func _lantern_priority() -> void:
	var attempt = _begin(1)
	var guide = _guide()
	_advance(0.75)
	check(guide.alpha > 0.0, "S01 coach is visible before the lantern")
	_hint_touch(true, true)
	_advance(0.0)
	check(guide.alpha == 0.0 and not board._gesture_paint.visible and attempt.gesture.total_used == 0,
		"Holding Hint hides coaching without spending quota")
	_hint_touch(false, true)
	_advance(0.25)
	check(attempt.gesture.total_used == 0 and guide.alpha > 0.0, "Canceling Hint restores coaching without a charge")
	board._onboarding.show_isolated(board, "A")
	check(not guide.cause.is_empty(), "A causal bubble precedes the explicit lantern")
	_hint_touch(true)
	_hint_touch(false)
	await process_frame
	check(board._gesture_paint.visible and guide.cause.is_empty() and guide.alpha == 0.0,
		"An explicit lantern owns the layer and clears the causal bubble")
	check(attempt.gesture.total_used == 1 and attempt.assisted, "Only the explicit lantern charges and marks assistance")
	board._dismiss_hint()
	_advance(0.03)
	check(not board._gesture_paint.visible and guide.cause.is_empty() and guide.alpha > 0.0,
		"Dismissing the lantern refreshes coaching without replaying stale causal feedback")


func _hint_touch(pressed: bool, outside := false) -> void:
	var event := InputEventScreenTouch.new()
	event.index = 0
	event.pressed = pressed
	event.position = Vector2.ONE if outside else board._targets.Hint.get_global_rect().get_center()
	view.push_input(event, true)


func _interruptions_idle_and_cleared_replay() -> void:
	var attempt = _begin(1)
	var guide = _guide()
	_advance(0.75)
	check(guide.alpha > 0.0, "S01 coach is visible before interruption")
	board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
	_advance(0.0)
	check(guide.alpha == 0.0 and not board.wechat_has_motion(), "Focus loss immediately hides coaching and sleeps the board")
	var elapsed: float = guide._elapsed
	_advance(1.0)
	check(guide._elapsed == elapsed, "Focus loss pauses the coaching clock")
	board.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	_advance(0.1)
	check(guide._elapsed > elapsed, "Focus resume continues rather than restarting the coaching clock")
	board.set_active(false)
	_advance(0.0)
	check(guide.alpha == 0.0 and not board.wechat_has_motion(), "Menu suspension hides coaching immediately")
	elapsed = guide._elapsed
	_advance(1.0)
	check(guide._elapsed == elapsed, "Menu suspension pauses the coaching clock")
	board.set_active(true)
	attempt = _begin(2)
	guide = _guide()
	_advance(6.2)
	check(guide.stage == 2 and guide.hand, "Reduced S02 reaches its static fallback hand")
	for frame in 120:
		if not board._read_prewarm_running:
			break
		await process_frame
	check(not board._read_prewarm_running, "Read prewarm settles before measuring static idle")
	for frame in 40:
		await process_frame
		check(not board.is_processing() and not board.wechat_has_motion(),
			"Stable reduced S02 remains at 0 Hz for frame %d/40" % (frame + 1))
	check(attempt.gesture.total_used == 0 and not attempt.assisted and attempt.assistance == "independent",
		"Proactive coaching preserves quota and independent completion")
	attempt.tutorial_step = 1
	board.begin(attempt)
	check(guide.eligible and not guide.done, "Legacy tutorial_step does not gate the new coaching session")
	for number in [1, 2, 6]:
		attempt = _begin(number)
		guide = _guide()
		check(guide.eligible, "S%02d starts unfinished coaching" % number)
		for action in attempt.level.hintActions:
			check(attempt.act(attempt._native_action(action)), "Cleared replay fixture follows S%02d authored actions" % number)
		var result: Dictionary = attempt.read()
		check(result.get("saved", false) and attempt.cleared, "S%02d persists its first clear" % number)
		var receipt: Dictionary = attempt.close_letter()
		check(not receipt.is_empty() and attempt.consume_receipt(str(receipt.completionId)), "S%02d signs its receipt" % number)
		check(attempt.restart(), "Cleared S%02d can restart from the menu" % number)
		board.begin(attempt)
		check(not guide.eligible and guide.copy.is_empty(), "S%02d cleared replay and menu restart skip coaching" % number)


func _layout_and_glyph_contract() -> void:
	for pixels in [Vector2i(320, 568), Vector2i(390, 844)]:
		view.size = pixels
		board.size = pixels
		_begin(1)
		var guide = _guide()
		_advance(0.62)
		var expected_tail := "right" if pixels.x == 320 else "bottom"
		check(guide.bubble.get("tail", "") == expected_tail,
			"S01 phase one uses the signed side avoidance at %d (layout=%s)" % [pixels.x, guide.bubble])
		_check_bubble_bounds(guide.bubble, pixels)
		check(guide.bubble.get("lines", []).size() == (2 if pixels.x == 320 else 1),
			"S01 phase one follows the signed line count at %d" % pixels.x)
		_advance(5.5)
		check(guide.bubble.get("tail", "") == "right", "S01 phase two keeps the C landing clear at %d" % pixels.x)
		_check_bubble_bounds(guide.bubble, pixels)
		check(guide.bubble.get("lines", []).size() == 2, "S01 phase two stays on two balanced lines at %d" % pixels.x)
		_begin(2)
		_advance(0.62)
		check(guide.bubble.get("tail", "") == "none", "S02 tray invitation has no tail at %d (layout=%s)" % [pixels.x, guide.bubble])
		_check_bubble_bounds(guide.bubble, pixels)
		board._select("B")
		_advance(0.0)
		check(guide.bubble.get("tail", "") == "top", "S02 selection relays above the real knob at %d (layout=%s)" % [pixels.x, guide.bubble])
		_check_bubble_bounds(guide.bubble, pixels)
		check(not guide.bubble.get("box", Rect2()).intersects(board.turn_tab)
			and not guide.bubble.get("box", Rect2()).intersects(board._tray_label),
			"S02 relay clears the knob and tray plaque at %d" % pixels.x)
		_begin(6)
		_advance(0.62)
		check(guide.bubble.get("tail", "") not in ["top", "bottom", "left", "right"],
			"S06 empty-paper invitation has no tail at %d" % pixels.x)
		_check_bubble_bounds(guide.bubble, pixels)
		var first_attempt: RefCounted = board.attempt
		_apply_opening_placement(first_attempt, first_attempt.level.hintActions[0])
		board._update_after_move("B")
		board._refresh()
		_advance(2.6)
		check(guide.bubble.get("lines", []).size() == 2, "S06 first-card invitation stays on two lines at %d" % pixels.x)
		_check_bubble_bounds(guide.bubble, pixels)
		var attempt = _begin(13)
		var action := _find_drop(attempt, "contacts", 3)
		if check(not action.is_empty(), "S13 layout fixture exists at %d" % pixels.x) and not action.is_empty():
			_apply_drop(attempt, action)
			if check(guide.has_method("feedback_layout"), "Causal feedback exposes its real layout at %d" % pixels.x):
				_check_bubble_bounds(guide.feedback_layout(board), pixels)
			check(guide.has_method("paint_marks"), "Causal brackets and crosses use the dynamic paper layer at %d" % pixels.x)
	var copy := "看末端两枚图案，挑一张拖来接上把高亮卡向上拖，贴到末端两格点一下纸卡，可以转动方向点旋钮顺转 90°，换边比比图案从空纸开始，先放两张能对上的卡再挑一张贴上来，对齐两格相同图案只贴了 1 格，需对齐两格贴了 3 格太多，只能恰好贴 2 格有格图案不同，两对都要吻合侧边碰到邻卡，这里图案不合还没接上，贴到纸卡边上对齐两格旁边卡住了，移开一点再转7 张已齐但分成 2 组，连成一整组7 张已齐但有错缝，点译读查看只需选 7 张，把多余的拖回托盘靠纸边停一下，或拖空白处移纸向上拖卡，对齐两格图案轻点选卡转向，横滑翻页"
	for character in copy:
		check(FONT.has_char(character.unicode_at(0)), "Missing signed coaching glyph: " + character)


func _check_bubble_bounds(layout: Dictionary, pixels: Vector2i) -> void:
	var box: Rect2 = layout.get("box", Rect2())
	check(box.has_area(), "Bubble has a real layout at %d (kind=%s)" % [pixels.x, board._onboarding.cause.get("kind", "")])
	if not box.has_area():
		return
	check(board.paper.encloses(box), "Bubble stays inside the paper frame at %d" % pixels.x)
	check(not box.intersects(board._title) and not box.intersects(board._tray_label) and not box.intersects(board.tray),
		"Bubble clears title, tray plaque and tray cards at %d" % pixels.x)
	var font_size := float(layout.get("font_size", 0.0))
	check(font_size >= (12.0 if pixels.x == 320 else 13.5) and font_size <= (13.0 if pixels.x == 320 else 14.5),
		"Bubble type stays in the signed phone range at %d" % pixels.x)
	_check_caption_contract(layout, pixels)
	_check_line_breaks(layout, pixels)


func _paper_caption_rect() -> Rect2:
	var compact: bool = board._compact
	var center := Vector2(board.paper.get_center().x, board.paper.end.y - (11.8 if compact else 20.0))
	var copy := "拖空白处，移动纸面"
	var width: float = board._art.ink_width(copy, 9 if compact else 11, board._art.text_raster(board._base)) + 38.0
	return Rect2(center - Vector2(width * 0.5, 8.0), Vector2(width, 16.0))


func _check_caption_contract(layout: Dictionary, pixels: Vector2i) -> void:
	var box: Rect2 = layout.get("box", Rect2())
	if not box.has_area():
		return
	var overlaps := box.intersects(_paper_caption_rect())
	check(not overlaps or board._onboarding.dims_paper_caption(),
		"Any bubble over the paper caption dims it at %d" % pixels.x)
	check(board._chrome_cache_key.size() > 5 and board._chrome_cache_key[5] == board._onboarding.dims_paper_caption(),
		"Chrome cache key tracks caption dimming at %d" % pixels.x)


func _tray_caption_rect() -> Rect2:
	var compact: bool = board._compact
	var center := Vector2(board.tray.get_center().x, board.tray.end.y - (12.0 if compact else 14.0))
	var width: float = board._art.ink_width(board._tray_caption(), 9 if compact else 11, board._art.text_raster(board._base)) + 38.0
	return Rect2(center - Vector2(width * 0.5, 8.0), Vector2(width, 16.0))


func _check_hand_inside_card(hand_target: Dictionary, card: Rect2) -> void:
	var tip: Vector2 = hand_target.get("tip", Vector2.INF)
	var unit := float(hand_target.get("unit", 1.0))
	var hand_bounds := Rect2(tip + Vector2(-3.0, -1.2) * unit, Vector2(31.0, 35.2) * unit)
	check(card.grow(-2.0).encloses(hand_bounds), "Fallback hand stays inside the F card face")
	check(not hand_bounds.intersects(_tray_caption_rect()), "Fallback hand clears the tray instruction line")


func _check_line_breaks(layout: Dictionary, pixels: Vector2i) -> void:
	var lines: Array = layout.get("lines", [])
	check(lines.size() <= 3, "Bubble never exceeds three lines at %d" % pixels.x)
	var protected := ["错缝", "多余", "可以", "图案", "纸卡", "译读", "两格", "末端", "旋钮", "顺转", "方向", "对齐", "拖回", "托盘", "邻卡", "移动", "接上", "接通", "分组", "一张", "两张", "相同", "高亮"]
	for index in lines.size():
		var line := str(lines[index])
		check(not line.begins_with("，") and not line.begins_with("。") and not line.begins_with("、"),
			"Bubble has no leading punctuation at %d: %s" % [pixels.x, line])
		check(line.length() > 1, "Bubble has no orphan one-character line at %d: %s" % [pixels.x, line])
		if index == 0:
			continue
		var boundary := str(lines[index - 1]).right(1) + line.left(1)
		check(boundary not in protected, "Bubble does not split a word at %d: %s" % [pixels.x, boundary])


func _causal_layout_contract() -> void:
	for pixels in [Vector2i(320, 568), Vector2i(390, 844)]:
		view.size = pixels
		board.size = pixels
		var side_attempt = _begin(14)
		var side := _find_drop(side_attempt, "side")
		_apply_drop(side_attempt, side)
		_check_bubble_bounds(_guide().feedback_layout(board), pixels)
		var grouped = _begin(3)
		for action in grouped.level.hintActions:
			grouped.act(grouped._native_action(action))
		check(_place_visible_isolated(grouped, "D"), "Group layout keeps the smaller card visible")
		_advance(0.45)
		_check_bubble_bounds(_guide().feedback_layout(board), pixels)
		var excess = _begin(1)
		for action in excess.level.hintActions:
			excess.act(excess._native_action(action))
		excess.act({"type": "place", "id": "A", "x": 5, "y": 1})
		board._update_after_move("A")
		_check_bubble_bounds(_guide().feedback_layout(board), pixels)
		var old_seam = _begin(1)
		_apply_drop(old_seam, old_seam._native_action(old_seam.level.hintActions[0]))
		var wrong := _find_drop(old_seam, "bad")
		_apply_drop(old_seam, wrong)
		var clean := _find_drop(old_seam, "clean")
		_apply_seventh_drop(old_seam, clean)
		_advance(0.45)
		_focus_capture_cards([str(wrong.id), str(clean.id)])
		var read_layout: Dictionary = _guide().feedback_layout(board)
		_check_bubble_bounds(read_layout, pixels)
		check(read_layout.get("box", Rect2()).get_center().x >= board.paper.get_center().x,
			"Old-seam reminder stays on the lower-right side at %d" % pixels.x)


func _coach_repaints() -> void:
	_begin(1, false)
	_advance(0.65)
	await process_frame
	var draws := [0]
	board._front.draw.connect(func(): draws[0] += 1)
	_advance(5.55)
	await process_frame
	check(draws[0] > 0, "S01 phase transition repaints the dynamic front layer")


func _capture_states() -> void:
	if DisplayServer.get_name() == "headless":
		check(false, "Native capture requires a real Compatibility display")
		return
	capture_records.clear()
	for pixels in [Vector2i(320, 568), Vector2i(390, 844)]:
		view.size = pixels
		board.size = pixels
		_begin(1, false)
		_advance(0.65)
		await _capture_shot("s01-phase1")
		_advance(5.55)
		await _capture_shot("s01-phase2")
		_begin(2, false)
		_advance(0.65)
		await _capture_shot("s02-phase1")
		board._select("B")
		_advance(0.05)
		await _capture_shot("s02-knob-relay")
		_advance(6.0)
		await _capture_shot("s02-fallback")
		_begin(6)
		_advance(0.65)
		await _capture_shot("s06-empty")
		var empty_attempt: RefCounted = board.attempt
		_apply_opening_placement(empty_attempt, empty_attempt.level.hintActions[0])
		board._update_after_move("B")
		board._refresh()
		_advance(2.6)
		await _capture_shot("s06-first-card")
		var s13 = _begin(13)
		var three := _find_drop(s13, "contacts", 3)
		check(not three.is_empty(), "Capture S13 three-contact fixture exists")
		if not three.is_empty():
			_apply_drop(s13, three)
			_focus_capture_card(str(three.id))
			await _capture_shot("s13-three-contact")
		var one_attempt = _begin(13)
		var one := _find_drop(one_attempt, "contacts", 1)
		check(not one.is_empty(), "Capture S13 one-contact fixture exists")
		if not one.is_empty():
			_apply_drop(one_attempt, one)
			_focus_capture_card(str(one.id))
			await _capture_shot("s13-one-contact")
		var isolated = _begin(1)
		check(_place_visible_isolated(isolated, "A"), "Capture isolated card stays visible")
		_advance(0.10)
		await _capture_shot("s01-isolated")
		var s14 = _begin(14)
		var side := _find_drop(s14, "side")
		check(not side.is_empty(), "Capture S14 side-seam fixture exists")
		if not side.is_empty():
			_apply_drop(s14, side)
			_focus_capture_card(str(side.id))
			await _capture_shot("s14-side-seam")
		_begin(14)
		board._select("D")
		board._rotate()
		_focus_capture_card("D")
		await _capture_shot("s14-blocked-rotation")
		var grouped = _begin(3)
		for action in grouped.level.hintActions:
			check(grouped.act(grouped._native_action(action)), "Capture S03 follows authored solution")
		check(_place_visible_isolated(grouped, "D"), "Capture S03 keeps its smaller group visible")
		_advance(0.45)
		await _capture_shot("s03-two-groups")
		var old_seam = _begin(1)
		_apply_drop(old_seam, old_seam._native_action(old_seam.level.hintActions[0]))
		var wrong := _find_drop(old_seam, "bad")
		_apply_drop(old_seam, wrong)
		var clean := _find_drop(old_seam, "clean")
		check(not clean.is_empty(), "Capture old-seam seventh fixture exists")
		if not clean.is_empty():
			_apply_seventh_drop(old_seam, clean)
			_advance(0.45)
			_focus_capture_cards([str(wrong.id), str(clean.id)])
			await _capture_shot("s01-old-seam-read")
		var excess = _begin(1)
		for action in excess.level.hintActions:
			check(excess.act(excess._native_action(action)), "Capture eighth-card fixture reaches seven")
		check(excess.act({"type": "place", "id": "A", "x": 5, "y": 1}), "Capture eighth card is legal")
		board._update_after_move("A")
		board._refresh()
		await _capture_shot("s01-eighth-card")
		_begin(2)
		_advance(6.2)
		for frame in 120:
			if not board._read_prewarm_running:
				break
			await process_frame
		var idle_samples: Array[Dictionary] = []
		for frame in 40:
			await process_frame
			idle_samples.append({"frame": frame + 1, "processing": board.is_processing(), "wechatMotion": board.wechat_has_motion()})
		var idle_file := FileAccess.open(capture_dir.path_join("%d-idle-40.json" % view.size.x), FileAccess.WRITE)
		check(idle_file != null and idle_samples.all(func(sample: Dictionary): return not sample.processing and not sample.wechatMotion),
			"Native reduced board stays at 0 Hz for 40 frames at %d" % view.size.x)
		if idle_file != null:
			idle_file.store_string(JSON.stringify(idle_samples, "\t"))
		await _capture_shot("s02-reduced-static")
	var manifest := FileAccess.open(capture_dir.path_join("manifest.json"), FileAccess.WRITE)
	check(manifest != null, "Capture manifest opens in the isolated output directory")
	if manifest != null:
		manifest.store_string(JSON.stringify({"engine": "Godot 4.7.2", "renderer": "Compatibility",
			"saves": sandbox.get_current_dir(), "captures": capture_records}, "\t"))


func _check_tray_disjoint() -> void:
	for id in board.tray_slots:
		check(not board.attempt.state.poses.has(id), "Tray and paper are disjoint for card " + str(id))


func _capture_shot(label: String) -> void:
	_check_tray_disjoint()
	if not board._onboarding.bubble.is_empty():
		_check_caption_contract(board._onboarding.bubble, view.size)
	if not board._onboarding.cause.is_empty():
		_check_caption_contract(board._onboarding.feedback_layout(board), view.size)
	if board.attempt.level.id == "signal:02" and board._onboarding.stage == 2 and board.selected.is_empty() and board.tray_slots.has("F"):
		_check_hand_inside_card(board._onboarding._s02_hand_target(board), board.tray_slots.F)
	if not board._reduced and board._onboarding.alpha > 0.0 and board._onboarding.alpha < 1.0:
		_advance(0.25)
	await process_frame
	await process_frame
	RenderingServer.force_draw(false)
	RenderingServer.force_sync()
	var image := view.get_texture().get_image()
	var filename := "%d-%s.png" % [view.size.x, label]
	check(image != null and image.save_png(capture_dir.path_join(filename)) == OK, "Capture " + filename)
	capture_records.append({"file": filename, "viewport": [view.size.x, view.size.y],
		"level": board.attempt.level.localId, "cause": board._onboarding.cause.get("kind", ""),
		"coach": board._onboarding.copy, "reduced": board._reduced})


func _focus_capture_card(id: String) -> void:
	var union := Rect2()
	for other in board.attempt.state.poses:
		var card: Rect2 = board.paper_rect(other)
		union = union.merge(card) if union.has_area() else card
	var pane: Rect2 = board._paper_window.get_rect().grow(-6.0)
	if union.has_area() and union.size.x <= pane.size.x and union.size.y <= pane.size.y:
		_focus_capture_cards(board.attempt.state.poses.keys())
		return
	_focus_capture_cards([id])


func _focus_capture_cards(ids: Array) -> void:
	var bounds := Rect2()
	for id in ids:
		var card: Rect2 = board.paper_rect(str(id))
		bounds = bounds.merge(card) if bounds.has_area() else card
	var pane: Rect2 = board._paper_window.get_rect().grow(-6.0)
	if bounds.has_area() and not pane.encloses(bounds):
		board._camera += (bounds.get_center() - pane.get_center()) / board._cell()
		board._camera = board._camera.round()
		board._refresh()


func _place_visible_isolated(attempt: RefCounted, id: String) -> bool:
	for x in range(-4, 15):
		for y in range(-8, 22):
			var pose := {"x": x, "y": y, "r": int(attempt.state.turns[id])}
			if not attempt.fits(id, pose):
				continue
			var layout: Dictionary = attempt.state.duplicate(true)
			layout.poses[id] = pose
			var touching: bool = attempt.inspect(layout).edges.any(func(edge: Dictionary): return id in [edge.a, edge.b])
			if touching or not board._paper_window.get_rect().encloses(board._pose_rect(pose)):
				continue
			board._drop_cell = Vector2i(x, y)
			board._drop_rect = board._pose_rect(pose)
			check(attempt.act({"type": "place", "id": id, "x": x, "y": y}), "Visible isolated capture card places")
			board._update_after_move(id)
			board._refresh()
			_check_tray_disjoint()
			return true
	return false
