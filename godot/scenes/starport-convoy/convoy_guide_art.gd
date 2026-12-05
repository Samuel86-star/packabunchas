extends "res://scenes/starport-convoy/convoy_paint.gd"
## Two panels demonstrate successive states of the same miniature layout.
## The synchronous example has two arrivals, on ticks 3 (b) and 4 (a).
const Model := preload("res://scenes/starport-convoy/convoy_model.gd")
const EXAMPLE := {
	"w":5, "h":2, "exit":{"x":4,"y":1}, "blocks":[], "fixed":{}, "budget":null,
	"junctions":{"2,1":{"inputs":["N","W"],"output":"E"}},
	"ships":[{"id":"a","x":0,"y":1},{"id":"b","x":2,"y":0}],"order":["b","a"],
}
const TRACKS := {"0,1":2,"1,1":10,"2,0":4,"3,1":10,"4,1":8}
var _frames: Array = []


func draw_page(c: CanvasItem, box: Rect2, page: int) -> void:
	var cell := minf((box.size.y - 39.0) / 4.0, (box.size.x - 16.0) / 5.0)
	var extent := Vector2(5, 2) * cell
	var wide := box.size.x > 280
	var titles: Array = [
		["沿格子横竖划，松手就铺好", "点一下轨道，再沿路划着拆"], ["同时出发 · 第0拍", "各走一格 · 第1拍"],
		["②先归队 · 第3拍", "①随后到站 · 第4拍"],
	][page]
	if _frames.is_empty():
		_frames = Model.simulate(EXAMPLE, TRACKS).frames
	for i in 2:
		var top := box.position.y + i * box.size.y * 0.5
		var panel := Rect2(Vector2(box.get_center().x - extent.x * 0.5, top + 17), extent)
		words(c, titles[i], Vector2(box.get_center().x, top + 5.8), 13.5 if wide else 11.0, INK)
		_pill(c, panel.grow(2.2), Color("#ba9054"), Color("#6c5034"), 4, 1)
		image(c, "convoy_board_stone", panel)
		for x in range(1, 5):
			var at := panel.position + Vector2(x * cell, 0)
			c.draw_line(at, at + Vector2(0, extent.y), Color("#9bb9a05c"), 0.8, true)
		c.draw_line(panel.position + Vector2(0,cell), panel.position + Vector2(extent.x,cell), Color("#9bb9a05c"), 0.8, true)
		if page == 0:
			_laying(c, panel.position, cell, i == 0)
		else:
			_running(c, panel.position, cell, i if page == 1 else 3 + i)


func _laying(c: CanvasItem, top: Vector2, cell: float, preview: bool) -> void:
	var tiles := [[0,1,2], [1,1,9], [1,0,6], [2,0,10], [3,0,10], [4,0,8]]
	for tile in tiles:
		var at := top + (Vector2(tile[0],tile[1]) + Vector2.ONE * .5) * cell
		var targeted: bool = tile[1] == 0 and tile[0] in [2,3]
		if not preview and targeted:
			_pill(c, _box(at, cell-3, cell-3), Color("#c7874944"), CREAM, 3, 1)
		_rails(c, at, _sides(tile[2]), cell, false, preview and targeted, 0)
		if not preview and targeted:
			c.draw_line(at-Vector2(-.23,.23)*cell,at+Vector2(-.23,.23)*cell,CREAM,2,true)
			for side in [-1,1]:
				var cut := at+Vector2(side*.38,0)*cell
				c.draw_line(cut-Vector2(0,.14)*cell,cut+Vector2(0,.14)*cell,Color("#e9bd8c"),2.5,true)
	image(c, "convoy_crate", _box(top + Vector2(2.5,1.5)*cell, cell*.85,cell*.85))
	_cart(c, "a", top + Vector2(.5,1.5)*cell, cell*.9)
	_gate(c, top + Vector2(4.5,.5)*cell, cell)


func _running(c: CanvasItem, top: Vector2, cell: float, tick: int) -> void:
	for key: String in TRACKS:
		var pair := key.split(",")
		var at := top + (Vector2(int(pair[0]),int(pair[1])) + Vector2.ONE * .5)*cell
		_rails(c, at, _sides(TRACKS[key]), cell, false, false, 0)
	_junction(c, top + Vector2(2.5,1.5)*cell, EXAMPLE.junctions["2,1"], cell, 0)
	var frame: Dictionary = _frames[tick]
	for boat: Dictionary in frame.boats:
		if not boat.arrived:
			var at := top + (Vector2(boat.x, boat.y) + Vector2.ONE * .5)*cell
			_cart(c, boat.id, at, cell*.9)
	_gate(c, top + Vector2(4.5,1.5)*cell, cell, tick == 4, 1.0 if tick == 3 else 0.0)
	for i in frame.arrivals.size():
		_cart(c, frame.arrivals[i], top + Vector2(3.3 + i * .85, .46)*cell, cell*.70, true)
