extends SceneTree
## Runs only inside the disposable project created by chart_art_batch.py.
const Art := preload("res://scenes/star-chart-puzzle/chart_art.gd")
const Layout := preload("res://scenes/star-chart-puzzle/chart_layout.gd")

class Plate extends Node2D:
	var art: RefCounted
	var layout: Dictionary
	var puzzle: Dictionary
	var ids: Array
	func _draw() -> void:
		draw_rect(Rect2(0, 0, 320, 568), Color("#31443f"))
		art.plate(self, "goal_paper_card", layout.goal, 0.5)
		# Full reference, with no answer slots, numbering or preset markings.
		var extent: Vector2 = art.picture.get_size()
		var thumb: Rect2 = layout.thumb.grow(-2)
		var scaled := extent * minf(thumb.size.x / extent.x, thumb.size.y / extent.y)
		draw_texture_rect(art.picture, Rect2(thumb.get_center() - scaled / 2, scaled), false)
		var reference := Rect2(62, layout.goal.end.y + 14, 196, layout.tray.position.y - layout.goal.end.y - 28)
		scaled = extent * minf(reference.size.x / extent.x, reference.size.y / extent.y)
		draw_texture_rect(art.picture, Rect2(reference.get_center() - scaled / 2, scaled), false)
		art.shadow(self, layout.tray, 11, 0.66, 2)
		art.plate(self, "tray_linen_inlay", layout.tray, 0.5)
		for i in ids.size():
			var piece: Dictionary
			for candidate in puzzle.pieces:
				if candidate.id == ids[i]:
					piece = candidate
			art.piece(self, ids[i], layout.slots[i].get_center(), layout.piece_unit,
				PI * 0.5 * float(piece.initialTurn), 1.0, Color("#795b3e"), 0.75, Rect2(), true)
		art.plate(self, "tray_box_frame", layout.tray, 0.5)

func _initialize() -> void:
	call_deferred("run")

func run() -> void:
	var job: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://job.json"))
	var viewport := SubViewport.new()
	viewport.size = Vector2i(320, 568)
	viewport.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	viewport.canvas_item_default_texture_filter = Viewport.DEFAULT_CANVAS_ITEM_TEXTURE_FILTER_LINEAR
	root.add_child(viewport)
	var plate := Plate.new()
	viewport.add_child(plate)
	var geometry := {}
	for entry in job.entries:
		var puzzle: Dictionary = entry.puzzle
		plate.art = Art.new()
		var picture := Image.load_from_file("res://assets/chart-play/" + puzzle.image)
		if picture == null or picture.is_empty():
			push_error("Missing net artwork")
			quit(1)
			return
		plate.art._textures["res://assets/chart-play/" + puzzle.image] = ImageTexture.create_from_image(picture)
		plate.art.configure(puzzle)
		plate.layout = Layout.build(Vector2(320, 568), puzzle, 34)
		plate.puzzle = puzzle
		var paths := {}
		for piece in puzzle.pieces:
			var points := []
			for point in plate.art.trace(piece.id, Vector2.ZERO, 1.0):
				points.append([point.x, point.y])
			paths[piece.id] = points
		var slots := []
		for slot in plate.layout.slots:
			slots.append([slot.position.x, slot.position.y, slot.size.x, slot.size.y])
		geometry[puzzle.id] = {"paths": paths, "pieceUnit": plate.layout.piece_unit, "slots": slots,
			"safeBottom": plate.layout.safe_bottom, "view": [320, 568]}
		for page in entry.pages:
			plate.ids = page.ids
			plate.queue_redraw()
			await process_frame
			await RenderingServer.frame_post_draw
			var error := viewport.get_texture().get_image().save_png(page.file)
			if error != OK:
				push_error("Cannot save blind plate: " + page.file)
				quit(1)
				return
	var file := FileAccess.open(job.geometryFile, FileAccess.WRITE)
	if file == null:
		quit(1)
		return
	file.store_string(JSON.stringify(geometry, "\t"))
	file.close()
	quit(0)
