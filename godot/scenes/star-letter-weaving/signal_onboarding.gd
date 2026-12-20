extends RefCounted
## Pure in-memory coaching for the formal signal opening levels.

const GesturePaint := preload("res://shared/gesture_paint.gd")
const GOLD := Color("#e7b96d")
const PAPER := Color("#f4e4c2")
const EDGE := Color("#9d7546")
const INK := Color("#463324")
const WORD_BREAKS := ["错缝", "多余", "可以", "图案", "纸卡", "译读", "两格", "末端", "旋钮", "顺转", "方向", "对齐", "拖回", "托盘", "邻卡", "移动", "接上", "接通", "分组", "一张", "两张", "相同", "高亮"]

var eligible := false
var done := false
var stage := 0
var copy := ""
var hand := false
var hand_id := ""
var alpha := 0.0
var bubble: Dictionary = {}
var cause: Dictionary = {}
var pending: Dictionary = {}
var _escalated := false

var _elapsed := 0.0
var _phase_time := 0.0
var _last_poses := 0
var _wrap_cache: Dictionary = {}
var _bubble_shadow := StyleBoxFlat.new()
var _bubble_paper := StyleBoxFlat.new()
var _tray_rim := StyleBoxFlat.new()
var _board_ref: WeakRef
var _last_dim_caption := false


func _init() -> void:
	_bubble_shadow.set_corner_radius_all(7)
	_bubble_paper.set_corner_radius_all(7)
	_bubble_paper.set_border_width_all(1)
	_tray_rim.set_corner_radius_all(10)
	_tray_rim.set_border_width_all(1)


func begin(attempt: RefCounted, board: Control = null) -> void:
	_board_ref = weakref(board) if board != null else null
	_last_dim_caption = false
	eligible = attempt != null and str(attempt.level.id) in ["signal:01", "signal:02", "signal:06"] and not attempt.cleared
	done = false
	stage = 0
	copy = ""
	hand = false
	hand_id = ""
	alpha = 0.0
	bubble = {}
	cause = {}
	pending = {}
	_escalated = false
	_elapsed = 0.0
	_phase_time = 0.0
	_last_poses = 0


func retire(board: Control) -> void:
	if done:
		return
	done = true
	stage = 0
	copy = ""
	hand = false
	hand_id = ""
	alpha = 0.0
	bubble = {}
	cause = {}
	pending = {}
	_escalated = false
	board._front.queue_redraw()
	board._paper_paint.queue_redraw()
	_sync_caption_state(board)


func note_seam(board: Control) -> void:
	if eligible and str(board.attempt.level.id) in ["signal:01", "signal:06"]:
		retire(board)


func note_rotation(board: Control, _id: String) -> void:
	if eligible and board.attempt.level.id == "signal:02":
		retire(board)


func note_input(board: Control) -> void:
	clear_causal(board)


func show_landing(board: Control, id: String, edge: Dictionary, side: bool) -> void:
	var contacts: Array = edge.get("contacts", [])
	var kind := "symbols"
	var message := "有格图案不同，两对都要吻合"
	var brackets: Array = []
	var crosses: Array = []
	if side:
		kind = "side"
		message = "侧边碰到邻卡，这里图案不合"
	elif contacts.size() != 2:
		kind = "length"
		brackets = [edge]
		message = "只贴了 1 格，需对齐两格" if contacts.size() == 1 else "贴了 3 格太多，只能恰好贴 2 格"
	if kind in ["symbols", "side"]:
		crosses = contacts.filter(func(contact: Dictionary): return not contact.match)
	_show_cause(board, {"kind": kind, "copy": message, "id": id, "edge": edge,
		"brackets": brackets, "crosses": crosses, "duration": 1.8})
	if eligible and not done and ((board.attempt.level.id == "signal:01") or (board.attempt.level.id == "signal:02")):
		_escalated = true


func show_isolated(board: Control, id: String) -> void:
	_show_cause(board, {"kind": "isolated", "copy": "还没接上，贴到纸卡边上对齐两格", "id": id, "duration": 1.8})
	if eligible and not done and board.attempt.level.id == "signal:01":
		_escalated = true


func show_overlap(board: Control, cells: Array) -> void:
	_show_cause(board, {"kind": "overlap", "copy": "", "overlap_cells": cells, "duration": 1.8})


func show_edge_clip(board: Control, target: Rect2) -> void:
	_show_cause(board, {"kind": "edge_clip", "copy": "靠纸边停一下，或拖空白处移纸",
		"target_rect": target, "duration": 1.8})


func show_blocked_rotation(board: Control, id: String, target_pose: Dictionary, cells: Array) -> void:
	_show_cause(board, {"kind": "rotate_blocked", "copy": "旁边卡住了，移开一点再转", "id": id,
		"target_pose": target_pose, "target_turn": int(target_pose.r), "overlap_cells": cells, "duration": 1.8})


func sync_after_move(board: Control) -> void:
	var report: Dictionary = board._report
	var count := int(report.get("count", 0))
	if count > 7:
		_show_cause(board, {"kind": "excess", "copy": "只需选 7 张，把多余的拖回托盘",
			"tray_rim": true, "duration": 1.8})
	elif count == 7 and report.get("bad", []).is_empty() and report.get("groups", []).size() >= 2:
		var groups: Array = report.groups
		_schedule_cause(board, {"kind": "groups", "copy": "7 张已齐但分成 %d 组，连成一整组" % groups.size(),
			"group": groups.back().duplicate(), "duration": 2.2}, 0.35)


func note_seventh(board: Control, seventh_has_fault: bool) -> void:
	var report: Dictionary = board._report
	if int(report.get("count", 0)) != 7 or report.get("bad", []).is_empty() or seventh_has_fault:
		return
	_schedule_cause(board, {"kind": "read_reminder", "copy": "7 张已齐但有错缝，点译读查看",
		"read_rim": true, "dim_caption": true, "duration": 2.2}, 0.35)


func _show_cause(board: Control, data: Dictionary) -> void:
	clear_causal(board)
	cause = data.duplicate(true)
	cause["left"] = float(cause.get("duration", 1.8))
	cause["age"] = 0.0
	_sync_feedback(board)


func _schedule_cause(board: Control, data: Dictionary, delay: float) -> void:
	clear_causal(board)
	pending = data.duplicate(true)
	pending["delay"] = delay
	_sync_feedback(board)


func clear_causal(board: Control) -> void:
	if cause.is_empty() and pending.is_empty():
		return
	cause = {}
	pending = {}
	_sync_feedback(board)


func _sync_feedback(board: Control) -> void:
	if is_instance_valid(board._front):
		board._front.queue_redraw()
		board._paper_paint.queue_redraw()
		board._footer_view.queue_redraw()
		board._sync_static_caches()
		_last_dim_caption = dims_paper_caption()
		board._sync_process()


func _causal_blocked(board: Control) -> bool:
	return (not board._active or not board.is_visible_in_tree() or not board._gesture_focused or board._gesture_paused
		or board._reading != &"" or board.is_level_handoff_active() or board._pointer != -2
		or not board._extra_touches.is_empty() or board._gesture_paint.visible
		or not board._gesture_page_pause.is_stopped() or board._hint_note_visible() or board._targets.Hint.is_pressed())


func _causal_settled(board: Control) -> bool:
	return (board._sweep.is_empty() and board._return_flight.is_empty()
		and (board._page_tween == null or not board._page_tween.is_running())
		and (board._locate_tween == null or not board._locate_tween.is_running()))


func _advance_causal(board: Control, delta: float) -> void:
	if cause.is_empty() and pending.is_empty():
		return
	if _causal_blocked(board):
		clear_causal(board)
		return
	if not pending.is_empty():
		if not _causal_settled(board):
			return
		pending.delay = maxf(0.0, float(pending.delay) - delta)
		if pending.delay > 0.0:
			return
		cause = pending.duplicate(true)
		cause["left"] = float(cause.get("duration", 1.8))
		cause["age"] = 0.0
		pending = {}
		_sync_feedback(board)
	if cause.is_empty():
		return
	cause.age = float(cause.get("age", 0.0)) + delta
	cause.left = maxf(0.0, float(cause.left) - delta)
	if cause.left <= 0.0:
		clear_causal(board)
	else:
		board._front.queue_redraw()
		board._paper_paint.queue_redraw()


func cause_alpha(board: Control) -> float:
	if cause.is_empty():
		return 0.0
	var fade_out := smoothstep(0.0, 0.35, float(cause.left))
	if board._reduced:
		return fade_out
	return minf(smoothstep(0.0, 0.14, float(cause.age)), fade_out)


func dims_paper_caption() -> bool:
	if bool(cause.get("dim_caption", false)):
		return true
	var board: Control = _board_ref.get_ref() if _board_ref != null else null
	if board == null:
		return false
	var caption := _paper_caption_rect(board)
	if not cause.is_empty():
		var feedback := feedback_layout(board)
		return feedback.get("box", Rect2()).intersects(caption)
	if not bubble.is_empty() and alpha > 0.0:
		return bubble.get("box", Rect2()).intersects(caption)
	return false


func _paper_caption_rect(board: Control) -> Rect2:
	var center := Vector2(board.paper.get_center().x, board.paper.end.y - (11.8 if board._compact else 20.0))
	var width: float = board._art.ink_width("拖空白处，移动纸面", 9 if board._compact else 11,
		board._art.text_raster(board._base)) + 38.0
	return Rect2(center - Vector2(width * 0.5, 8.0), Vector2(width, 16.0))


func _sync_caption_state(board: Control) -> void:
	var current := dims_paper_caption()
	if current == _last_dim_caption:
		return
	_last_dim_caption = current
	board._sync_static_caches()


func read_highlight() -> bool:
	return bool(cause.get("read_rim", false))


func _suppressed(board: Control) -> bool:
	return (not board._active or not board.is_visible_in_tree() or not board._gesture_focused or board._gesture_paused
		or board._reading != &"" or board.is_level_handoff_active() or board._gesture_paint.visible
		or not board._gesture_page_pause.is_stopped() or board._hint_note_visible()
		or board._targets.Hint.is_pressed() or not board._extra_touches.is_empty()
		or not cause.is_empty() or not pending.is_empty())


func sync(board: Control, delta: float) -> void:
	if board.attempt == null:
		return
	_advance_causal(board, delta)
	if not eligible or done:
		return
	var repaint := stage > 0 or not copy.is_empty() or not bubble.is_empty() or alpha > 0.0
	if _suppressed(board):
		alpha = 0.0
		copy = ""
		hand = false
		bubble = {}
		if repaint:
			board._front.queue_redraw()
		_sync_caption_state(board)
		return
	if board._pointer != -2:
		alpha = 0.0 if board._reduced else maxf(0.0, alpha - delta / 0.15)
		if alpha <= 0.0:
			copy = ""
			hand = false
		board._front.queue_redraw()
		_sync_caption_state(board)
		return
	_elapsed += delta
	_phase_time += delta
	match str(board.attempt.level.id):
		"signal:01": _sync_s01(board)
		"signal:02": _sync_s02(board)
		"signal:06": _sync_s06(board)
	if stage > 0:
		alpha = 1.0 if board._reduced else minf(1.0, alpha + delta / 0.22)
		bubble = _layout(board)
	else:
		copy = ""
		hand = false
		bubble = {}
	if repaint or stage > 0 or not copy.is_empty() or not bubble.is_empty():
		board._front.queue_redraw()
	_sync_caption_state(board)


func _sync_s01(board: Control) -> void:
	var next_stage := 2 if _escalated or _elapsed >= 6.0 else (1 if _elapsed >= 0.6 else 0)
	_change_stage(next_stage, board)
	var show_high_card: bool = stage == 2 and board.tray_slots.has("E")
	copy = "把高亮卡向上拖，贴到末端两格" if show_high_card else "看末端两枚图案，挑一张拖来接上"
	hand = show_high_card
	hand_id = "E"


func _s01_terminal_glow(board: Control) -> float:
	return 0.85 if board._reduced else 0.67 + 0.18 * sin(TAU * _phase_time / 2.4)


func _sync_s02(board: Control) -> void:
	var next_stage := 2 if _escalated or _elapsed >= 6.0 else (1 if _elapsed >= 0.6 or not board.selected.is_empty() else 0)
	_change_stage(next_stage, board)
	hand_id = board.selected if not board.selected.is_empty() else "F"
	copy = "点旋钮顺转 90°，换边比比图案" if not board.selected.is_empty() else "点一下纸卡，可以转动方向"
	hand = stage == 2


func _sync_s06(board: Control) -> void:
	var count: int = board.attempt.state.poses.size()
	if count != _last_poses:
		_last_poses = count
		_phase_time = 0.0
		_change_stage(0, board)
	if count == 0:
		_change_stage(1 if _elapsed >= 0.6 else 0, board, false)
		copy = "从空纸开始，先放两张能对上的卡"
	elif count == 1:
		_change_stage(2 if _phase_time >= 2.5 else 0, board, false)
		copy = "再挑一张贴上来，对齐两格相同图案"
	else:
		_change_stage(0, board, false)
	hand = false
	hand_id = ""


func _change_stage(next_stage: int, board: Control, reset_clock := true) -> void:
	if stage == next_stage:
		return
	stage = next_stage
	if stage > 0 and reset_clock:
		_phase_time = 0.0
	if not board._reduced:
		alpha = 0.0


func clock_running(board: Control) -> bool:
	if board.attempt == null:
		return false
	if (not cause.is_empty() or not pending.is_empty()) and not _causal_blocked(board):
		return true
	if not eligible or done or _suppressed(board):
		return false
	if board._pointer != -2:
		return alpha > 0.0
	var level := str(board.attempt.level.id)
	if level in ["signal:01", "signal:02"] and stage < 2:
		return true
	if level == "signal:06":
		var count: int = board.attempt.state.poses.size()
		if (count == 0 and _elapsed < 0.6) or (count == 1 and _phase_time < 2.5):
			return true
	if not board._reduced and alpha < 1.0:
		return true
	if board._reduced:
		return false
	return (level == "signal:01" and stage > 0) or (level == "signal:02" and stage == 2)


func _layout(board: Control) -> Dictionary:
	var target := Rect2()
	var directions: Array = []
	var level := str(board.attempt.level.id)
	match level:
		"signal:01":
			target = board.paper_rect("C")
			if stage == 2:
				directions = ["right", "left", "top"]
			else:
				directions = ["right", "left", "bottom", "top"] if board._compact else ["bottom", "right", "left", "top"]
		"signal:02":
			if not board.selected.is_empty() and board.turn_tab.has_area():
				target = board.turn_tab
				target.position.y = minf(target.position.y, board._tray_label.position.y - 2.0)
				directions = ["top", "right", "left", "bottom"]
			elif stage == 2 and board.tray_slots.has("F"):
				target = board.tray_slots.F
				directions = ["top", "right", "left"]
			else:
				target = board._tray_label
				directions = ["none"]
		"signal:06":
			if board.attempt.state.poses.is_empty():
				target = Rect2(board.paper.get_center(), Vector2.ZERO)
				directions = ["center"]
			else:
				target = board.paper_rect(board.attempt.state.poses.keys()[0])
				directions = ["right", "left", "bottom", "top"]
	return _layout_for(board, target, directions, copy, 0.0 if level == "signal:02" else 15.0)


func feedback_layout(board: Control) -> Dictionary:
	if cause.is_empty() or str(cause.get("copy", "")).is_empty():
		return {}
	if str(cause.get("kind", "")) == "read_reminder":
		return _read_reminder_layout(board)
	var target := Rect2()
	var directions: Array = ["bottom", "right", "left", "top"]
	match str(cause.get("kind", "")):
		"excess":
			target = board._tray_label
			directions = ["none"]
		"groups":
			for id in cause.get("group", []):
				var card: Rect2 = board.paper_rect(id)
				target = target.merge(card) if target.has_area() else card
			directions = ["top", "bottom", "right", "left"]
		"edge_clip":
			target = cause.get("target_rect", Rect2())
		_:
			target = board.paper_rect(str(cause.get("id", "")))
	return _layout_for(board, target, directions, str(cause.copy), 0.0 if str(cause.get("kind", "")) == "excess" else 15.0)


func _read_reminder_layout(board: Control) -> Dictionary:
	var font_size := 12.5 if board._compact else 14.0
	var raster: float = board._art.text_raster(board._front)
	var max_width := minf(board.paper.size.x - 16.0, 224.0 if board._compact else 284.0)
	var bounds: Rect2 = board.paper.grow(-6.0)
	bounds.size.y -= 15.0
	var text := str(cause.copy)
	for width_limit in [max_width, minf(160.0, max_width), minf(128.0, max_width), minf(112.0, max_width), minf(100.0, max_width), minf(96.0, max_width)]:
		var limit := float(width_limit)
		var lines := _wrap(board, text, font_size, raster, limit - 4.0)
		var height := lines.size() * (font_size + 3.0) + 11.0
		var width := 0.0
		for line in lines:
			width = maxf(width, board._art.ink_width(line, font_size, raster))
		width = minf(limit, ceilf(width) + 4.0)
		var x := bounds.end.x - width
		for step in 12:
			var box := Rect2(x, bounds.end.y - height - step * 10.0, width, height)
			if bounds.encloses(box) and not _blocked(board, box):
				return {"box": box, "tip": box.get_center(), "tail": "none", "lines": lines, "font_size": font_size}
	return {}


func _layout_for(board: Control, target: Rect2, directions: Array, text: String, caption_clearance := 15.0) -> Dictionary:
	if text.is_empty():
		return {}
	var font_size := 12.5 if board._compact else 14.0
	var raster: float = board._art.text_raster(board._front)
	var max_width := minf(board.paper.size.x - 16.0, 224.0 if board._compact else 284.0)
	var bounds: Rect2 = board.paper.grow(-6.0)
	bounds.size.y -= caption_clearance
	for direction in directions:
		var allowed := max_width
		match direction:
			"right": allowed = minf(allowed, bounds.end.x - target.end.x - 8.0)
			"left": allowed = minf(allowed, target.position.x - bounds.position.x - 8.0)
		if allowed < 76.0:
			continue
		var lines := _wrap(board, text, font_size, raster, allowed - 12.0)
		var height := lines.size() * (font_size + 3.0) + 11.0
		var width := 0.0
		for line in lines:
			width = maxf(width, board._art.ink_width(line, font_size, raster))
		width = minf(allowed, ceilf(width) + 12.0)
		var box := Rect2()
		match direction:
			"center":
				box = Rect2(target.get_center() - Vector2(width, height) * 0.5, Vector2(width, height))
			"none":
				box = Rect2(target.get_center().x - width * 0.5, target.position.y - height - 5.0, width, height)
			"bottom":
				box = Rect2(target.get_center().x - width * 0.5, target.end.y + 7.0, width, height)
			"right":
				box = Rect2(target.end.x + 8.0, target.get_center().y - height * 0.5, width, height)
			"left":
				box = Rect2(target.position.x - width - 8.0, target.get_center().y - height * 0.5, width, height)
			"top":
				box = Rect2(target.get_center().x - width * 0.5, target.position.y - height - 7.0, width, height)
		if direction in ["center", "right", "left"]:
			box.position.y = clampf(box.position.y, bounds.position.y, bounds.end.y - height)
		if direction in ["center", "bottom", "top", "none"]:
			box.position.x = clampf(box.position.x, bounds.position.x, bounds.end.x - width)
		var accepted := false
		var x_offsets: Array = [0.0]
		if direction in ["top", "bottom", "none"]:
			x_offsets = [0.0, -width * 0.65, width * 0.65, -width, width]
		for offset in x_offsets:
			var candidate := box
			candidate.position.x = clampf(box.position.x + float(offset), bounds.position.x, bounds.end.x - width)
			if bounds.encloses(candidate) and not _blocked(board, candidate):
				box = candidate
				accepted = true
				break
		if not accepted:
			continue
		var tip := target.get_center()
		match direction:
			"bottom": tip = Vector2(clampf(target.get_center().x, box.position.x + 12, box.end.x - 12), box.position.y - 5)
			"right": tip = Vector2(box.position.x - 5, clampf(target.get_center().y, box.position.y + 10, box.end.y - 10))
			"left": tip = Vector2(box.end.x + 5, clampf(target.get_center().y, box.position.y + 10, box.end.y - 10))
			"top": tip = Vector2(clampf(target.get_center().x, box.position.x + 12, box.end.x - 12), box.end.y + 5)
		return {"box": box, "tip": tip, "tail": direction, "lines": lines, "font_size": font_size}
	return _fallback_layout(board, bounds, target, text, font_size, raster, max_width)


func _fallback_layout(board: Control, bounds: Rect2, target: Rect2, text: String,
		font_size: float, raster: float, max_width: float) -> Dictionary:
	for width in [max_width, minf(160.0, max_width), minf(128.0, max_width), minf(112.0, max_width)]:
		var layout := _fallback_layout_single(board, bounds, target, text, font_size, raster, float(width))
		if not layout.is_empty():
			return layout
	return {}


func _fallback_layout_single(board: Control, bounds: Rect2, target: Rect2, text: String,
		font_size: float, raster: float, max_width: float) -> Dictionary:
	var lines := _wrap(board, text, font_size, raster, max_width - 12.0)
	var height := lines.size() * (font_size + 3.0) + 11.0
	var width := 0.0
	for line in lines:
		width = maxf(width, board._art.ink_width(line, font_size, raster))
	width = minf(max_width, ceilf(width) + 12.0)
	var xs: Array = [clampf(target.get_center().x - width * 0.5, bounds.position.x, bounds.end.x - width),
		bounds.position.x, bounds.end.x - width, bounds.get_center().x - width * 0.5]
	var ys: Array = [target.end.y + 6.0, target.position.y - height - 6.0,
		bounds.end.y - height, bounds.position.y]
	for id in board.attempt.state.poses:
		var card: Rect2 = board.paper_rect(id)
		xs.append(card.end.x + 6.0)
		xs.append(card.position.x - width - 6.0)
		ys.append(card.end.y + 6.0)
		ys.append(card.position.y - height - 6.0)
	var best := Rect2()
	var distance := INF
	var seen := {}
	for raw_x in xs:
		for raw_y in ys:
			var box := Rect2(clampf(float(raw_x), bounds.position.x, bounds.end.x - width),
				clampf(float(raw_y), bounds.position.y, bounds.end.y - height), width, height)
			var key := str([roundi(box.position.x), roundi(box.position.y)])
			if seen.has(key):
				continue
			seen[key] = true
			if not bounds.encloses(box) or _blocked(board, box):
				continue
			var next := box.get_center().distance_squared_to(target.get_center())
			if next < distance:
				distance = next
				best = box
	if best.has_area():
		return {"box": best, "tip": target.get_center(), "tail": "none", "lines": lines, "font_size": font_size}
	return {}


func _wrap(board: Control, text: String, font_size: float, raster: float, width: float) -> Array[String]:
	var key := str([text, font_size, raster, width])
	if _wrap_cache.has(key):
		return _wrap_cache[key]
	var lines := _wrap_uncached(board, text, font_size, raster, width)
	_wrap_cache[key] = lines
	return lines


func _wrap_uncached(board: Control, text: String, font_size: float, raster: float, width: float) -> Array[String]:
	if board._art.ink_width(text, font_size, raster) <= width:
		return [text]
	var best: Array[String] = []
	var score := INF
	for index in range(1, text.length()):
		if not _break_allowed(text, index):
			continue
		var left := text.left(index)
		var right := text.substr(index)
		var left_width: float = board._art.ink_width(left, font_size, raster)
		var right_width: float = board._art.ink_width(right, font_size, raster)
		if left_width > width or right_width > width:
			continue
		var next := maxf(left_width, right_width) + absf(left_width - right_width) * 0.08 + _break_penalty(text, index)
		if next < score:
			score = next
			best = [left, right]
	if not best.is_empty():
		return best
	for first in range(1, text.length() - 1):
		for second in range(first + 1, text.length()):
			if not _break_allowed(text, first) or not _break_allowed(text, second):
				continue
			var one := text.left(first)
			var two := text.substr(first, second - first)
			var three := text.substr(second)
			var one_width: float = board._art.ink_width(one, font_size, raster)
			var two_width: float = board._art.ink_width(two, font_size, raster)
			var three_width: float = board._art.ink_width(three, font_size, raster)
			if one_width > width or two_width > width or three_width > width:
				continue
			var next := maxf(one_width, maxf(two_width, three_width)) + (maxf(one_width, maxf(two_width, three_width)) - minf(one_width, minf(two_width, three_width))) * 0.08
			next += _break_penalty(text, first) + _break_penalty(text, second)
			if next < score:
				score = next
				best = [one, two, three]
	if not best.is_empty():
		return best
	var lines: Array[String] = [""]
	for character in text:
		if not lines.back().is_empty() and board._art.ink_width(lines.back() + character, font_size, raster) > width and character not in ["，", "。", "、"]:
			lines.append(character)
		else:
			lines[lines.size() - 1] += character
	return lines


func _break_allowed(text: String, index: int) -> bool:
	var following := text.substr(index, 1)
	var previous := text.substr(index - 1, 1)
	# Line-breaking classes only. 『 』 （ are not rendered coaching text.
	return (following not in ["，", "。", "、", "；", "！", "？", "：", "」", String.chr(0x300F)]
			and previous not in ["「", String.chr(0x300E), String.chr(0xFF08), "("])


func _break_penalty(text: String, index: int) -> float:
	var pair := text.substr(index - 1, 2)
	var penalty := 500.0 if pair in WORD_BREAKS else 0.0
	if text.substr(index - 1, 1) in ["，", "。", "、", "；"]:
		penalty -= 12.0
	return penalty


func _blocked(board: Control, box: Rect2) -> bool:
	if box.intersects(board._tray_label) or box.intersects(board._title):
		return true
	for id in board.attempt.state.poses:
		if box.intersects(board.paper_rect(id).grow(2.0)):
			return true
		var label := Rect2(board._card_label_position(id) - Vector2(6, 7), Vector2(12, 14))
		if box.intersects(label):
			return true
	return false


func paint(canvas: Control, board: Control) -> void:
	if not cause.is_empty():
		_paint_cause_hud(canvas, board)
		return
	if not pending.is_empty():
		return
	if not eligible or done or alpha <= 0.0 or copy.is_empty():
		return
	var level := str(board.attempt.level.id)
	if level == "signal:02":
		_paint_s02(canvas, board)
		if not bubble.is_empty():
			_draw_bubble(canvas, board, bubble, alpha)
		return
	if level == "signal:06":
		if not bubble.is_empty():
			_draw_bubble(canvas, board, bubble, alpha)
		return
	if level != "signal:01":
		return
	var target: Rect2 = board.paper_rect("C")
	if not target.has_area():
		return
	var cell: float = board._cell()
	if stage in [1, 2]:
		var breath := _s01_terminal_glow(board)
		for column in 2:
			var tile := Rect2(target.position + Vector2(column * cell, target.size.y - cell), Vector2.ONE * cell)
			canvas.draw_rect(tile.grow(-0.8), Color(GOLD, 0.10 * alpha))
			canvas.draw_rect(tile.grow(-0.8), Color(GOLD, breath * alpha), false, 1.2, true)
	if stage == 2 and board.tray_slots.has("E"):
		var source: Rect2 = board.tray_slots.E
		canvas.draw_rect(source.grow(1.5), Color(GOLD, 0.9 * alpha), false, 1.4, true)
		var from := source.get_center() + Vector2(source.size.x * 0.34, -source.size.y * 0.22)
		var to := Vector2(target.get_center().x, target.end.y + cell * 0.25)
		var control := (from + to) * 0.5 + Vector2(44.0 if board._compact else 56.0, -18.0)
		for index in range(1, 8):
			var t := index / 8.0
			var point := from * (1.0 - t) * (1.0 - t) + control * 2.0 * (1.0 - t) * t + to * t * t
			var radius := 1.8 + 0.8 * t
			canvas.draw_circle(point, radius + 0.7, Color(PAPER, 0.48 * alpha), true, -1, true)
			canvas.draw_circle(point, radius, Color("#c6832c", 0.96 * alpha), true, -1, true)
		var cycle := fposmod(_phase_time, 2.0)
		var travel := 0.0 if board._reduced else smoothstep(0.36, 1.30, cycle)
		var hand_alpha := alpha if board._reduced else alpha * smoothstep(0.0, 0.12, cycle) * (1.0 - smoothstep(1.32, 1.62, cycle))
		var hand_t := travel * 0.82
		var hand_at := from * (1.0 - hand_t) * (1.0 - hand_t) + control * 2.0 * (1.0 - hand_t) * hand_t + to * hand_t * hand_t
		GesturePaint.draw_hand(canvas, hand_at, 0.62 if board._compact else 0.82, 0.95 * hand_alpha, 0.0)
	if not bubble.is_empty():
		_draw_bubble(canvas, board, bubble, alpha)


func _paint_cause_hud(canvas: Control, board: Control) -> void:
	var opacity := cause_alpha(board)
	if bool(cause.get("tray_rim", false)):
		_tray_rim.bg_color = Color(GOLD, 0.06 * opacity)
		_tray_rim.border_color = Color(GOLD, 0.82 * opacity)
		canvas.draw_style_box(_tray_rim, board.tray.grow(-3))
	var layout := feedback_layout(board)
	if not layout.is_empty():
		_draw_bubble(canvas, board, layout, opacity)


func paint_marks(canvas: Control, board: Control) -> void:
	if cause.is_empty():
		return
	var opacity := cause_alpha(board)
	if opacity <= 0.0:
		return
	var cell: float = board._cell()
	for edge in cause.get("brackets", []):
		_draw_bracket(canvas, board, edge, opacity)
	for contact in cause.get("crosses", []):
		_draw_cross(canvas, board._point_on_contact(contact), opacity)
	if str(cause.get("kind", "")) == "isolated":
		var card: Rect2 = board.paper_rect(str(cause.get("id", "")))
		canvas.draw_rect(card.grow(1.0), Color(GOLD, 0.74 * opacity), false, 1.3, true)
	if cause.has("target_pose"):
		var target: Rect2 = board._pose_rect(cause.target_pose)
		_dashed_rect(canvas, target.grow(2.0), Color("#e0b468", 0.86 * opacity), 1.6)
	for point in cause.get("overlap_cells", []):
		var tile := Rect2(board._origin() + (Vector2(point) + Vector2(0.08, 0.08)) * cell, Vector2.ONE * cell * 0.84)
		canvas.draw_rect(tile, Color("#bf3f30", 0.16 * opacity))
		canvas.draw_rect(tile, Color("#bf3f30", 0.86 * opacity), false, 1.1, true)
	if not cause.get("group", []).is_empty():
		var bounds := Rect2()
		for id in cause.group:
			var card: Rect2 = board.paper_rect(id)
			bounds = bounds.merge(card) if bounds.has_area() else card
		if bounds.has_area():
			_dashed_rect(canvas, bounds.grow(2.0), Color("#5f9d94", 0.88 * opacity))


func _draw_bracket(canvas: Control, board: Control, edge: Dictionary, opacity: float) -> void:
	var contacts: Array = edge.get("contacts", [])
	if contacts.is_empty():
		return
	var vertical: bool = contacts[0].a.x != contacts[0].b.x
	var points: Array[Vector2] = []
	for contact in contacts:
		points.append(board._point_on_contact(contact))
	var low := points[0]
	var high := points[0]
	for point in points:
		low.y = minf(low.y, point.y)
		high.y = maxf(high.y, point.y)
		low.x = minf(low.x, point.x)
		high.x = maxf(high.x, point.x)
	var axis := Vector2.DOWN if vertical else Vector2.RIGHT
	var normal := Vector2.RIGHT if vertical else Vector2.DOWN
	var center := (low + high) * 0.5
	var half: float = (high - low).dot(axis) * 0.5 + board._cell() * 0.38
	var from: Vector2 = center - axis * half
	var to: Vector2 = center + axis * half
	canvas.draw_line(from, to, Color(PAPER, 0.80 * opacity), 3.4, true)
	canvas.draw_line(from, to, Color("#bf3f30", opacity), 1.35, true)
	var details := PackedVector2Array()
	for endpoint in [from, to]:
		details.append(endpoint - normal * 3.2)
		details.append(endpoint + normal * 3.2)
	for point in points:
		details.append(point - normal * 2.0)
		details.append(point + normal * 2.0)
	canvas.draw_multiline(details, Color("#bf3f30", 0.92 * opacity), 1.0, true)


func _draw_cross(canvas: Control, at: Vector2, opacity: float) -> void:
	canvas.draw_circle(at, 4.5, Color(PAPER, 0.86 * opacity), true, -1, true)
	for flip in [-1, 1]:
		canvas.draw_line(at - Vector2(2.7, flip * 2.7), at + Vector2(2.7, flip * 2.7),
			Color("#bf3f30", opacity), 1.4, true)


func _dashed_rect(canvas: Control, box: Rect2, color: Color, width := 1.1) -> void:
	var points := PackedVector2Array([box.position, Vector2(box.end.x, box.position.y), box.end,
		Vector2(box.position.x, box.end.y), box.position])
	GesturePaint.draw_dashes(canvas, points, color, width, 4.0, 2.5)


func _s02_hand_target(board: Control) -> Dictionary:
	var unit := 0.62 if board._compact else 0.80
	if not board.selected.is_empty() and board.turn_tab.has_area():
		return {"tip": board.turn_tab.end - Vector2(7, 5), "unit": unit, "knob": true}
	if board.tray_slots.has("F"):
		var card: Rect2 = board.tray_slots.F
		return {"tip": card.get_center() + Vector2(card.size.x * 0.04, card.size.y * 0.02), "unit": unit, "knob": false}
	return {}


func _paint_s02(canvas: Control, board: Control) -> void:
	if stage != 2:
		return
	var target := Rect2()
	if not board.selected.is_empty() and board.turn_tab.has_area():
		target = board.turn_tab
	elif board.tray_slots.has("F"):
		target = board.tray_slots.F
		canvas.draw_rect(target.grow(1.5), Color(GOLD, 0.88 * alpha), false, 1.4, true)
	if not target.has_area():
		return
	var press := 0.45
	var lift := 0.0
	if not board._reduced:
		var t := fposmod(_phase_time, 2.2)
		press = 0.65 * smoothstep(0.0, 0.30, t) * (1.0 - smoothstep(0.90, 1.25, t))
		lift = -3.0 * (1.0 - press / 0.65)
	var hand_target := _s02_hand_target(board)
	if hand_target.is_empty():
		return
	var tip: Vector2 = hand_target.tip + Vector2(0, lift)
	if press > 0.25:
		canvas.draw_arc(tip, 7.0, 0.0, TAU, 32, Color(GOLD, press * alpha), 1.2, true)
	GesturePaint.draw_hand(canvas, tip, float(hand_target.unit), 0.95 * alpha, press)


func _draw_bubble(canvas: Control, board: Control, layout: Dictionary, opacity: float) -> void:
	var box: Rect2 = layout.box
	_bubble_shadow.bg_color = Color("#23170d", 0.26 * opacity)
	canvas.draw_style_box(_bubble_shadow, Rect2(box.position + Vector2(0, 1.8), box.size))
	_bubble_paper.bg_color = Color(PAPER, opacity)
	_bubble_paper.border_color = Color(EDGE, opacity)
	canvas.draw_style_box(_bubble_paper, box)
	var direction: String = layout.tail
	var tip: Vector2 = layout.tip
	var points := PackedVector2Array()
	match direction:
		"bottom": points = PackedVector2Array([Vector2(tip.x - 5, box.position.y), tip, Vector2(tip.x + 5, box.position.y)])
		"top": points = PackedVector2Array([Vector2(tip.x - 5, box.end.y), tip, Vector2(tip.x + 5, box.end.y)])
		"right": points = PackedVector2Array([Vector2(box.position.x, tip.y - 5), tip, Vector2(box.position.x, tip.y + 5)])
		"left": points = PackedVector2Array([Vector2(box.end.x, tip.y - 5), tip, Vector2(box.end.x, tip.y + 5)])
	if points.size() == 3:
		canvas.draw_colored_polygon(points, Color(PAPER, opacity))
		points.append(points[0])
		canvas.draw_polyline(points, Color(EDGE, opacity), 1.0, true)
	canvas.draw_line(box.position + Vector2(9, 2.2), box.position + Vector2(minf(34, box.size.x * 0.35), 2.2),
		Color("#fff8e0", 0.58 * opacity), 0.8, true)
	var font_size: float = layout.font_size
	var lines: Array = layout.lines
	for index in lines.size():
		var center := Vector2(box.get_center().x, box.get_center().y + (index - (lines.size() - 1) * 0.5) * (font_size + 3.0))
		board._art.ink(canvas, lines[index], center, font_size, Color(INK, opacity))
