extends SceneTree
## Real cut contours, glyphs, selection, paging and input bounds; no user saves.
const Scene := preload("res://scenes/star-chart-puzzle/chart_board.tscn")
const Attempt := preload("res://scenes/star-chart-puzzle/chart_attempt.gd")
const Layout := preload("res://scenes/star-chart-puzzle/chart_layout.gd")
var failures: Array[String] = []
var measured := 0
var max_center_error := 0.0

func _initialize() -> void:
	_run.call_deferred()

func check(ok: bool, label: String) -> void:
	if not ok and failures.size() < 30:
		failures.append(label)

func gap(a: Rect2, b: Rect2) -> float:
	return maxf(maxf(a.position.x-b.end.x,b.position.x-a.end.x),maxf(a.position.y-b.end.y,b.position.y-a.end.y))

func _run() -> void:
	var catalog: Dictionary = preload("res://assets/chart-play/catalog.tres").data.puzzles
	for size in [Vector2i(320,568),Vector2i(390,844)]:
		var view := SubViewport.new()
		view.size = size * 2
		view.size_2d_override = size
		view.size_2d_override_stretch = true
		root.add_child(view)
		var board := Scene.instantiate()
		view.add_child(board)
		board.set_anchors_preset(Control.PRESET_TOP_LEFT)
		board.size = size
		board.set_sound_enabled(false)
		board.set_reduced_motion(true)
		for inset in [0,34]:
			for puzzle: Dictionary in catalog.values():
				board.begin(Attempt.new("",puzzle,puzzle.key))
				board.fit(Rect2(0,0,size.x,size.y-inset))
				for page in range(1,board.attempt.page_count()+1):
					board._turn_page(page)
					_measure(board)
					for id: String in board.attempt.page_pieces():
						board._select(id,false)
						var anchor: Vector2 = board.rotate_center(board.slot(id))
						for turn in 4:
							check(board.rotate_center(board.slot(id)) == anchor, "four turns keep the same anchor")
							_measure(board)
							board._rotate()
				# Exercise centered 1/2/3 remaining candidates through domain placements.
				board._turn_page(1)
				for step in 30:
					if board.attempt.completed:
						break
					var id: String = board.attempt.page_pieces()[0]
					board._select(id,false)
					if board.attempt.candidates().size() <= 3:
						_measure(board)
						var ids: Array[String] = board.attempt.page_pieces()
						check(is_equal_approx((board.slot_rect(0).get_center().x+board.slot_rect(ids.size()-1).get_center().x)*.5,board.layout.tray.get_center().x),"single-page group centers")
						check(board.peeks().is_empty() and Layout.dots(board.layout,board.attempt.page_count()).is_empty(),"single page has no dots/peeks")
					for turn in posmod(-int(board.attempt.turns[id]),4):
						board.attempt.rotate()
					var cell: Vector2i = board.piece_cell(id)
					board.attempt.release_piece(id,cell.y,cell.x)
					board._refresh()
				check(board.tray_action_copy().is_empty() and board.peeks().is_empty(),"empty tray has no instruction or peeks")
		view.free()
	for failure in failures:
		printerr("FAIL: ",failure)
	print("Chart tray: %d states; silhouette center max error %.5f; %d failures" % [measured,max_center_error,failures.size()])
	quit(int(not failures.is_empty()))

func _measure(board: Control) -> void:
	measured += 1
	var l: Dictionary = board.layout
	var a = board.attempt
	var expected := "- 拖拼片入图框，横滑翻页 -" if a.page_count()>1 else "- 拖拼片入图框 -"
	check(board.tray_action_copy()==expected and board.tray_note_alpha==1,"persistent exact action line")
	var extent: Vector2 = board.art.ink_extent(board._canvas,expected,11)
	var ink := Rect2(l.note.get_center()-extent*.5,extent)
	check(l.tray.encloses(ink) and l.tray.end.y-8-ink.end.y>=7,"action line on paper with bottom clearance")
	var ids: Array[String] = a.page_pieces()
	for i in ids.size():
		var id := ids[i]
		var origin: Vector2 = board.slot_point(id)
		var points: PackedVector2Array = board.art.trace(id,origin,l.piece_unit,PI*.5*float(a.turns[id]))
		var bounds := Rect2(points[0],Vector2.ZERO)
		for point in points:
			bounds = bounds.expand(point)
		var error := absf(bounds.get_center().y-l.tray.get_center().y)
		max_center_error=maxf(error,max_center_error)
		check(error<.001,"every rotated silhouette centered on entire paper")
		check(gap(bounds.grow(2.5),ink)>=2,"piece halo clears action glyphs")
		if id == a.selected:
			var face_bottom: float = board.rotate_center(i).y + l.rotate_d * .5
			var face_gap := bounds.position.y - face_bottom
			check(face_gap >= 2 and face_gap <= l.piece_unit * .30,
				"knob stays close above the silhouette without covering a tab: %s %s" % [id, face_gap])
		check(board.slot_rect(i).has_point(origin),"silhouette body pivot remains inside pickup target")
		for dot in Layout.dots(l,a.page_count()):
			var radius := 2.25 if l.compact else 2.65
			var circle := Rect2(dot-Vector2.ONE*radius,Vector2.ONE*radius*2)
			check(l.tray.grow(-13).encloses(circle) and gap(circle,l.plaque)>=8,"whole page dot clears paper edge/plaque")
			check(gap(circle,bounds.grow(2.5))>=2,"page dot clears real cut")
	if not a.selected.is_empty():
		var selected: int = board.slot(a.selected)
		var hit: Rect2 = board.rotate_rect(selected)
		check(hit.size==Vector2(44,44) and gap(hit,ink)>=8,"44px knob does not catch instruction taps")
		for i in ids.size():
			check(gap(hit,board.slot_rect(i))>=8,"knob clears every candidate touch")
		check(gap(hit,l.reference_tool)>=8 and gap(hit,l.hint)>=8,"knob clears both footer controls")
		check(hit.get_center().x == board.slot_rect(selected).get_center().x and hit.end.y <= board.slot_rect(selected).position.y - 8, "knob aligns above the selected piece")
		check(not hit.intersects(l.plaque) and not hit.intersects(l.board_outer), "tapping the title or board cannot rotate")
		var face_center: Vector2 = board.rotate_center(selected)
		var face := Rect2(face_center - Vector2.ONE * l.rotate_d * .5, Vector2.ONE * l.rotate_d)
		check(hit.encloses(face), "enamel face stays inside the touch target")
		for dot in Layout.dots(l, a.page_count()):
			var radius := 2.25 if l.compact else 2.65
			check(gap(hit, Rect2(dot - Vector2.ONE * radius, Vector2.ONE * radius * 2)) >= 1, "page dots stay outside the rotate target")
