extends SceneTree
const Replay := preload("res://scenes/starport-convoy/convoy_replay.gd")
const Layout := preload("res://scenes/starport-convoy/convoy_layout.gd")
const Model := preload("res://scenes/starport-convoy/convoy_model.gd")
const Attempt := preload("res://scenes/starport-convoy/convoy_attempt.gd")
const Fixtures := preload("res://tests/ch1_fixtures.gd")
const Paint := preload("res://scenes/starport-convoy/convoy_paint.gd")
var art := Paint.new()
var failures: Array[String] = []

func check(ok: bool, message: String) -> void:
	if not ok:
		failures.append(message)
		printerr(message)

func _initialize() -> void:
	for spec in [[Vector2(390,844), Rect2(16,220,358,358), Rect2(20,299,350,200), Rect2(16,598,358,56),702.0], [Vector2(320,568),Rect2(4,124,312,312),Rect2(6,192,308,176),Rect2(4,442,312,38),483.0]]:
		var full := Layout.build(spec[0],34,7,7,44,64 if spec[0].x==320 else 100)
		var short := Layout.build(spec[0],34,7,4)
		check(full.well == spec[1] and short.well == full.well, "Full/short boards retain identical approved copper frame")
		check(short.grid == spec[2] and full.canvas == short.canvas, "C02 playable rows centered in fixed canvas")
		check(full.guide == spec[3] and short.guide == full.guide and full.tray.position.y == spec[4], "Paper/footer use exact approved coordinates")
		check(short.receipt == full.guide and short.return.position.y == full.actions[0].position.y, "Result reuses note and action row")
		for rect in full.actions:
			check(rect.size.x >= 44 and rect.size.y >= 44 and rect.end.y <= spec[0].y-34, "44px controls clear system safe bottom")
		check(full.actions[1].position.x-full.actions[0].end.x>=8 and full.actions[2].position.x-full.actions[1].end.x>=8, "Independent controls separated by 8px")
		check(not short.grid.has_point(Vector2(short.grid.get_center().x, short.canvas.position.y+2)), "Blank paper above short level is not editable")
	var wide_factor := minf(430.0/390.0,932.0/844.0)
	var wide_full := Layout.build(Layout.LARGE,ceilf(34.0/wide_factor),7,7,44.0/wide_factor,100.0/wide_factor)
	var wide_short := Layout.build(Layout.LARGE,ceilf(34.0/wide_factor),7,4,44.0/wide_factor,100.0/wide_factor)
	check(wide_full.well==wide_short.well and wide_full.canvas==wide_short.canvas and wide_full.guide==wide_short.guide and wide_full.tray==wide_short.tray,"430 host uses one scaled geometry for full and short boards")
	for action in wide_full.actions:
		check(action.size.y*wide_factor>=44 and action.end.y*wide_factor<=932-34,"430 physical action targets clear the 34px system inset")
	_failure_notes()
	_legacy_reference()
	var replay_count := 0
	var exact_collision := 0
	var exact_order := 0
	var cases: Array = []
	for level in Attempt.levels():
		cases.append({"level":level, "examples":Fixtures.audit("convoy", level.id).counterexamples})
	var legacy: Dictionary = Fixtures.normalize(JSON.parse_string(FileAccess.get_file_as_string("res://tests/fixtures/legacy/convoy-replay-cases.json")))
	var first_chapter: Array = Fixtures.normalize(JSON.parse_string(FileAccess.get_file_as_string("res://tests/fixtures/legacy/convoy-ch1-levels.json")))
	cases.append({"level":first_chapter[2], "examples":legacy.timingCases})
	cases.append({"level":legacy.enclosed.level, "examples":[legacy.enclosed.case]})
	cases.append({"level":legacy.cycle.level, "examples":legacy.cycle.audit.counterexamples})
	for item in cases:
		var level: Dictionary = item.level
		for fixture in item.examples:
			if fixture.phase in ["edit", "budget"]:
				continue
			var tracks: Dictionary = level.initial.duplicate()
			for operation in fixture.routes:
				var edit := Model.apply_stroke(level, tracks, operation.cells, operation.get("erase",false))
				check(edit.ok, "Counterexample route accepted")
				tracks = edit.tracks
			var run := Model.simulate(level, tracks)
			var before := run.duplicate(true)
			var data := Replay.build(level, run)
			replay_count += 1
			check(run == before, "Replay never mutates committed run")
			_check_failure(level, run, data)
			if data.code == "order":
				var expected: String = level.order[run.arrivals.size()]
				var entry: Dictionary = run.error.attempts.filter(func(step): return step.to == [level.exit.x,level.exit.y])[0]
				check(data.title == "该%s先进站，%s抢先到了门口。" % [Replay._label(level,expected),Replay._label(level,entry.id)] and data.detail == "点轨道就能改。", "Order names the required boat and the actual early boat")
				check(data.cells == [[level.exit.x,level.exit.y]], "Order retains the blocked exit")
				_check_dizzy_stars(level, tracks, entry)
			if int(level.id) == 3 and level.revision == 1 and run.error.code == "collision":
				exact_collision += 1
				check(run.frames.back().tick == 3 and run.error.tick == 4 and run.error.boats == ["a","b"] and data.cells == [[3,2]], "C03 collision retains the legal stop-3 frame and actual attempt-4 junction")
			if int(level.id) == 3 and level.revision == 1 and run.error.code == "order":
				exact_order += 1
				_check_order_reference(run, data)
	check(exact_collision > 0 and exact_order > 0, "Original C03 still reproduces both exact timing reference frames")
	print("Replay cases: %d" % replay_count)
	if failures.is_empty():
		print("PASS: exact fixed frames, safe three controls, all authored failures, actual collision cells and short failure notes")
	quit(int(not failures.is_empty()))


func _legacy_reference() -> void:
	# Approved C02 art refers to the original seven-column two-boat board,
	# whose geometry remains frozen independently of the campaign revision.
	var level := {"id": 0, "w": 7, "h": 4, "ships": [{"id":"a","x":0,"y":2},{"id":"b","x":4,"y":0}], "order":["a","b"], "exit":{"x":6,"y":2}, "blocks":[], "fixed":{"1,2":10,"2,2":10,"3,2":10,"5,2":10}, "junctions":{"4,2":{"inputs":["N","W"],"output":"E"}}, "initial":{}, "budget":null}
	var a_path := [[0,2],[1,2],[2,2],[3,2],[4,2],[5,2],[6,2]]
	var variants := [
		[[4,0],[5,0],[5,1],[4,1],[4,2],[5,2],[6,2]],
		[[4,0],[3,0],[3,1],[4,1],[4,2],[5,2],[6,2]],
		[[4,0],[4,1],[4,2],[5,2],[6,2]],
	]
	for index in variants.size():
		var tracks: Dictionary = {}
		for path in [a_path,variants[index]]:
			var edit := Model.apply_stroke(level,tracks,path)
			check(edit.ok,"Approved C02 comparison remains a legal fixture")
			tracks = edit.tracks
		var run := Model.simulate(level,tracks)
		var data := Replay.build(level,run)
		_check_failure(level, run, data)
		if index < 2:
			check(run.error.code == "collision" and run.error.tick == 4 and run.frames.back().tick == 3 and data.cells == [[4,2]], "Both left/right C02 approaches preserve actual-3 versus attempted-4 at the real junction")
			check(data.title == "①和②在汇口撞到一起啦！", "Both C02 collision variants identify the actual pair")
		else:
			_check_order_reference(run, data)


func _check_dizzy_stars(level: Dictionary, tracks: Dictionary, entry: Dictionary) -> void:
	for view in [Layout.SMALL, Layout.LARGE]:
		var layout := Layout.build(view, 34, level.w, level.h)
		var cell: float = layout.cell
		var tile := "%d,%d" % entry.from
		var center := Vector2(entry.from[0]+.5,entry.from[1]+.5)
		var cart := art.cart_on_rail(layout.grid.position + center*cell,cell,int(level.fixed.get(tile,tracks.get(tile,0))))
		# Include a top-row cart on a bend at either edge of a full board.
		var canvas: Rect2 = layout.canvas
		for at: Vector2 in [cart, canvas.position+Vector2(.35,.35)*cell,Vector2(canvas.end.x-.35*cell,canvas.position.y+.35*cell)]:
			var orbit := Paint.dizzy_orbit(canvas, entry.id, at, cell)
			check(canvas.encloses(orbit.grow(cell*Paint.DIZZY_STAR_RADIUS+1)), "C%d all three orbiting stars stay inside the copper rim at %s" % [level.id,view])
			check(orbit.get_center().y < at.y and absf(orbit.get_center().x-at.x) < cell*.20, "Stars stay over the early cart")
			check(orbit.size.is_equal_approx(Vector2(.56,.18)*cell), "The orbit retains its perspective at both sizes")
		var above := cart - Vector2.DOWN * cell
		var stacked := Paint.dizzy_orbit(canvas, entry.id, cart, cell, [{"id": "neighbor", "at": above}])
		var upper_plate := Rect2(above + Vector2(-.17, .06) * cell, Vector2(.34, .24) * cell)
		check(stacked.size.x < cell * .56 and not stacked.grow(cell * Paint.DIZZY_STAR_RADIUS).intersects(upper_plate), "In a vertical queue, even the front star clears the upper cart's number plate")


func _check_order_reference(run: Dictionary, data: Dictionary) -> void:
	var approaches: Dictionary = run.error.approaches
	check(approaches.a.size()-1 == 4 and approaches.b.size()-1 == 2 and run.frames.back().tick == 3, "Reference model still distinguishes predicted 4 from recorded 2")
	check(data.title == "该①先进站，②抢先到了门口。", "Reference order presents the two queue roles without predicted timing on the board")


func _check_failure(level: Dictionary, run: Dictionary, data: Dictionary) -> void:
	_check_note_language(data)
	check(data.size() == 4 and data.has_all(["code","cells","title","detail"]), "Failures expose only diagnosis cells and paper text, without board annotations")
	check(not data.title.is_empty() and not data.detail.is_empty(), "Every failure has two diagnostic lines")
	check(data.code == run.error.code and data.cells == run.error.cells, "Red markers preserve every real failure cell, including secondary collisions")
	check(run.frames.back().tick == run.error.tick-1, "Failure stays on the last legal frame")
	var attempts: Array = run.error.get("attempts", [])
	for step in attempts:
		var stopped: Array = run.frames.back().boats.filter(func(boat): return boat.id == step.id)
		check(stopped.size() == 1 and step.from == [stopped[0].x,stopped[0].y], "Every attempted move starts at its actual stopped cart")
	if data.code == "collision":
		var pair: Array = []
		var place: Array = []
		var swap := false
		for i in attempts.size():
			for j in range(i+1, attempts.size()):
				var a: Dictionary = attempts[i]
				var b: Dictionary = attempts[j]
				if pair.is_empty() and (a.to == b.to or (a.to == b.from and b.to == a.from)):
					pair = [a.id,b.id]
					place = a.to
					swap = a.to != b.to
		check(pair.size() == 2, "A collision note has a real colliding pair among simultaneous attempts")
		if pair.size() == 2:
			var who := Replay._label(level,pair[0])+"和"+Replay._label(level,pair[1])
			var where := "出口" if place == [level.exit.x,level.exit.y] else "汇口" if level.junctions.has("%d,%d" % place) else "这格"
			var waiting: Array = attempts.filter(func(step): return step.get("wait", false) and step.id in pair and step.to in data.cells)
			if not waiting.is_empty():
				check(level.get("stops", {}).has("%d,%d" % waiting[0].to), "Rear-end diagnosis identifies a real occupied stop")
				check(data.title == Replay._label(level,waiting[0].id)+"还在停靠，后车追上啦！"
					and data.detail == "让后车晚一点到这里。", "Stop collision explains the occupied waiting beat")
			else:
				check(data.title == who+"迎头撞上啦！" if swap else data.title == who+"在"+where+"撞到一起啦！", "Collision text names the actual pair, location and head-on/same-cell kind")
				check(data.detail == "点轨道就能直接改。", "Collision invites editing without removed route overlays")
	if data.code == "cycle":
		check(data.title == "小车在这儿兜起圈子啦。" and data.detail == "拆开一处，往出口接。", "Cycle suggests opening the loop without route overlays")
	var original_cells: Array = run.error.cells.duplicate(true)
	if not data.cells.is_empty():
		data.cells[0][0] += 1
		check(run.error.cells == original_cells, "Presentation markers own their cell arrays")
		data.cells = original_cells


func _failure_notes() -> void:
	var level := {"w":7,"h":7,"ships":[{"id":"c","x":2,"y":0},{"id":"a","x":0,"y":0},{"id":"b","x":1,"y":0}],"order":["c","a","b"],"exit":{"x":6,"y":6},"junctions":{"3,3":{}},"fixed":{},"blocks":[],"budget":null}
	var examples := [
		[{"code":"order","kind":"order","boats":["c","a"],"cells":[[6,6]]}, "该③先进站，①抢先到了门口。", "点轨道就能改。"],
		[{"code":"collision","kind":"collision","boats":["b","c"],"cells":[[3,3]],"attempts":[{"id":"a","from":[0,0],"to":[0,1]},{"id":"b","from":[2,3],"to":[3,3]},{"id":"c","from":[3,2],"to":[3,3]}]}, "②和③在汇口撞到一起啦！", "点轨道就能直接改。"],
		[{"code":"collision","kind":"collision","cells":[[3,3]]}, "小车在汇口撞到一起啦！", "点轨道就能直接改。"],
		[{"code":"collision","kind":"swap","boats":["a","c"],"cells":[[2,2],[2,3]]}, "①和③迎头撞上啦！", "点轨道就能直接改。"],
		[{"code":"broken","kind":"broken","cells":[[2,2]]}, "这段轨道还没接上。", "补上一段，再试试。"],
		[{"code":"broken","kind":"reverse","cells":[[3,3]]}, "小车走反了，汇口进不去。", "换个入口接上。"],
		[{"code":"broken","kind":"broken","cells":[[7,2]]}, "轨道伸到棋盘外啦。", "往棋盘里接回来。"],
		[{"code":"budget","kind":"budget","cells":[]}, "轨道不够用啦。", "拆掉用不上的轨道试试。"],
	]
	for example in examples:
		var run := {"error":example[0]}
		var before := run.duplicate(true)
		var data := Replay.build(level,run)
		_check_note_language(data)
		check(data.title == example[1] and data.detail == example[2], "Failure note distinguishes its cause and actual cart numbers")
		check(data.size() == 4 and data.has_all(["code","cells","title","detail"]), "No failure variant carries layout or drawing fields")
		check(run == before and data.cells == run.error.cells, "Note generation preserves supplied failure evidence")
	var success := Replay.build(level,{"error":null})
	_check_note_language(success)
	check(success.code.is_empty() and success.cells.is_empty() and success.size() == 4, "Success has no failure annotations")


func _check_note_language(data: Dictionary) -> void:
	var text: String = data.title + data.detail
	for term in ["端口", "接口", "轨道坐标", "固定设施", "撤草稿", "目标签", "手里的额度", "轨料", "独用支线", "共用尾段", "共用尾线", "临港支路", "到达拍", "同拍相遇", "安全长度后超额", "已经吻合", "小艇", "两辆车"]:
		check(not text.contains(term), "Paper notes avoid technical terms and inconsistent cart names: " + term)
	var coordinates := RegEx.new()
	coordinates.compile("第[0-9一二三四五六七八九十]+列第?[0-9一二三四五六七八九十]+行")
	check(coordinates.search(text) == null, "Paper notes describe the problem without numbered grid coordinates")
