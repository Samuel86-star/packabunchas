extends SceneTree
## Settled results use real catalog art and confirmed saves. Optional argument:
## -- /tmp/chart-album-slice2/result captures three native sizes at 2x.
const Attempt := preload("res://scenes/star-chart-puzzle/chart_attempt.gd")
const Board := preload("res://scenes/star-chart-puzzle/chart_board.tscn")
const Catalog := preload("res://assets/chart-play/catalog.tres")
const InputFixture := preload("res://tests/home_interaction_test.gd")
var failures: Array[String] = []
var events: Array[String] = []
var output := ""
var fixture := "/tmp/chart-result-%d-%d" % [OS.get_process_id(), Time.get_ticks_usec()]

func _initialize() -> void:
	call_deferred("_run")

func check(ok: bool, label: String) -> void:
	if not ok:
		failures.append(label)
		printerr("FAIL: ", label)

func _run() -> void:
	DirAccess.make_dir_recursive_absolute(fixture)
	var args := OS.get_cmdline_user_args()
	if not args.is_empty() and args[0].begins_with("/tmp/"):
		output = args[0]
		DirAccess.make_dir_recursive_absolute(output)
	for dimensions in [Vector2i(320, 568), Vector2i(390, 844), Vector2i(430, 932)]:
		var view := SubViewport.new()
		view.size = dimensions * 2
		view.size_2d_override = dimensions
		view.size_2d_override_stretch = true
		view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
		root.add_child(view)
		var board = Board.instantiate()
		view.add_child(board)
		board.set_anchors_preset(Control.PRESET_TOP_LEFT)
		board.size = dimensions
		board.set_sound_enabled(false)
		board.wallpaper_requested.connect(func(): events.append("wallpaper"))
		board.postcard_requested.connect(func(): events.append("postcard"))
		board.back_requested.connect(func(_receipt): events.append("back"))
		board.continue_requested.connect(func(_receipt): events.append("continue"))
		for inset in [0, 34]:
			var safe := Rect2(0, 0, dimensions.x, dimensions.y - inset)
			var puzzle: Dictionary = Catalog.data.puzzles.J07
			var attempt := Attempt.new(fixture.path_join("j07-%d-%d.cfg" % [dimensions.x, inset]), puzzle, "7")
			board.begin(attempt)
			board.fit(safe)
			board.set_active(true)
			var editing: Dictionary = board.layout.duplicate(true)
			check(not board.target("Wallpaper").visible and not board.target("Postcard").visible,
				"No result actions leak into editing")
			_solve(attempt)
			board.motion.begin("A")
			board.motion.sample_finish(.2)
			board._refresh()
			events.clear()
			board.request_wallpaper()
			board.request_postcard()
			check(events.is_empty(), "The ceremony blocks export even with a durable receipt")
			board.motion.settle()
			board._refresh()
			check(board.layout == editing, "Settled furniture never changes any authored edit geometry")
			check(board.result_export_ready() and attempt.persisted_clear, "A durable completed painting opens export")
			check(board.next_level() == 8 and board.next_picture() == Catalog.data.puzzles.J08,
				"Numeric production session ID resolves the real J08 title and image")
			check(board.return_label() == "继续第8关", "Continue label uses catalog ordinal")
			var result: Dictionary = board.result_layout()
			check(result.receipt.position.y > result.frame.end.y, "Receipt clears the full settled picture")
			check(result.title.end.y < result.frame.position.y,
				"The settled title clears the full picture")
			if dimensions.x == 320 and inset == 0:
				check(result.picture == Rect2(59.5, 93, 201, 268) and result.next == Rect2(31, 468, 258, 44), "Compact result matches the signed painting and primary geometry")
				board.fit(Rect2(0, 64, 320, 504))
				var primary: Rect2 = board.target("Return").get_global_rect()
				for tag in ["Postcard", "Wallpaper"]:
					var hit: Rect2 = board.target(tag).get_global_rect()
					check(hit.size.y >= 43.99 and primary.size.y >= 43.99 and hit.end.y < primary.position.y,
						"Compact safe area separates Continue and " + tag)
				board.fit(safe)
			if dimensions.x == 390:
				check(result.picture == Rect2(39, 137, 312, 416) and result.title == Rect2(58.5, 78, 273, 32), "Standard result matches the signed painting and title geometry")
			check(board._picture.texture_filter == CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS, "Settled full painting uses existing mipmaps for clean downsampling")
			check(is_equal_approx(result.picture.size.x / result.picture.size.y, .75), "Settled painting keeps its complete 3:4 aspect")
			check(board.result_subtitle() == "%d/%d 完整拼合 · 已入画册" % [puzzle.pieces.size(), puzzle.pieces.size()], "Ordinary result uses actual complete piece count")
			check(board.result_reveal() == 0 and board.target("Return").visible, "Entrance never locks input")
			for frame in 3:
				check(board.result_reveal(true) == 0 or board.next_picture_preview() != null,
					"The first visible continue button already has its real painting")
				await process_frame
			var preview: Texture2D = board.next_picture_preview()
			check(preview != null and preview.resource_path.ends_with("j08.png"), "Preview uses J08's shipped painting")
			if dimensions.x == 320 and inset == 0:
				await create_timer(.4).timeout
				check(board.result_reveal(true) == 1 and board.return_glint_active()
						and board._return_glint.visible and not board.wechat_has_motion(),
					"Continue uses the quiet rim after the natural reveal")
				var settled: float = board.result_elapsed
				var rim: float = board._glint_elapsed
				await create_timer(board.EdgeGlint.PERIOD + .1).timeout
				check(board.result_elapsed == settled and board._glint_elapsed >= rim + board.EdgeGlint.PERIOD,
					"Only the rim advances after a full loop")
				board.hide()
				check(not board.return_glint_active() and not board.is_processing(), "Hidden result sleeps")
				board.show()
				check(board.return_glint_active() and board.is_processing(), "Visible result resumes its rim")
				var center: Vector2 = board.target("Return").get_global_rect().get_center()
				InputFixture.mouse(view, center, true)
				check(not board.return_glint_active() and not board._return_glint.visible, "Holding Continue suspends its rim")
				InputFixture.mouse(view, Vector2.ZERO, false)
				check(board.return_glint_active() and board.is_processing() and events.is_empty(),
					"Releasing outside resumes the sweep without continuing")
			# Sample the curves independently of natural playback.
			board.result_elapsed = .08
			check(board.result_reveal() == 0, "Paper tags begin after 80 ms")
			board.result_elapsed = .24
			check(board.result_reveal() == 1 and board.result_reveal(true) > 0, "Tags settle in 160 ms with delayed primary")
			board.result_elapsed = .28
			check(board.result_reveal(true) == 1 and board.result_offset(true) == 0, "All actions settle by 280 ms")
			board._process(0.0)
			check(board.return_glint_active() and board._return_glint.visible, "Settled continue shows a rim")
			board.set_reduced_motion(true)
			board.result_elapsed = .08
			board._process(0.0)
			check(board.result_reveal() == 1 and board.result_offset() == 0 and not board._return_glint.visible
					and not board.is_processing(), "Reduced motion settles without sweep or travel")
			board.set_reduced_motion(false)
			check(not board.target("Reference").visible and not board.target("ToolReference").visible,
				"Settled results do not retain edit-only reference affordances")
			check(result.wallpaper.size.x < result.next.size.x * .5 and result.postcard.size.x < result.next.size.x * .5,
				"Export actions remain secondary to the single continue action")
			check(not board._targets.has("RouteReturn") and not result.has("exit"),
				"The duplicate footer leaves no hit target or layout slot")
			var back_hit: Rect2 = view.get_stretch_transform() * board.target("Back").get_global_rect()
			check(board.target("Back").visible and back_hit.size.x >= 43.9999 and back_hit.size.y >= 43.9999
					and not back_hit.intersects(view.get_stretch_transform() * board.target("Settings").get_global_rect()),
				"Shared Back keeps its physical 44px minimum clear of Settings")
			var keys := ["Wallpaper", "Postcard", "Return"]
			for i in keys.size():
				var target: Button = board.target(keys[i])
				check(target.visible and target.size.y >= 43.9999, "Result target remains visible and at least 44 pixels: %s size=%s visible=%s screen=%s inset=%s" % [keys[i],target.size,target.visible,dimensions,inset])
				check(safe.encloses(target.get_global_rect()), "Result target stays in the real safe area: " + keys[i])
				for j in range(i + 1, keys.size()):
					check(not target.get_rect().intersects(board.target(keys[j]).get_rect()), "Result targets do not overlap")
			_click(view, board.target("Wallpaper"))
			_click(view, board.target("Postcard"))
			check(events == ["wallpaper", "postcard"] and not attempt.receipt_consumed,
				"Native buttons emit separate export intents without consuming or changing the receipt")
			board.set_active(false)
			board.request_wallpaper()
			check(events.size() == 2, "Suspended result rejects export reentry")
			board.set_active(true)
			var confirmed: Dictionary = attempt.confirmed.duplicate(true)
			attempt.confirmed.clear()
			board._refresh()
			board.request_wallpaper()
			board.request_postcard()
			check(board.target("Wallpaper").disabled and board.target("Postcard").disabled and events.size() == 2,
				"Missing write confirmation blocks both export paths")
			attempt.confirmed = confirmed
			board._refresh()
			if inset == 34:
				await _shot(view, "j07-result-%d" % dimensions.x)
			board.set_album_origin(true)
			check(board.exit_label() == "返回画册" and board.target("Back").accessibility_name == "返回画册",
				"Album context names the top-left destination")
			_click(view, board.target("Back"))
			check(events.back() == "back", "Top-left Back emits the real back signal")
			board.request_postcard()
			check(events.back() == "back", "Exited result cannot export")
		var j12 := Attempt.new(fixture.path_join("j12-%d.cfg" % dimensions.x), Catalog.data.puzzles.J12, "12")
		_solve(j12)
		board.begin(j12)
		board.fit(Rect2(0, 0, dimensions.x, dimensions.y - 34))
		board.set_active(true)
		check(board.next_level() == 13 and board.next_picture() == Catalog.data.puzzles.J13
			and board.next_picture_texture().resource_path.ends_with("j13.png"),
			"J12 result keeps J13's real name and painting in the continue badge")
		check(board.result_subtitle() == "第二章完成 · 12/12 已入画册", "J12 chapter receipt uses the chapter ID and actual 12-piece completion")
		check(board.return_label() == "继续第13关", "J12 primary uses the actual next level")
		await _shot(view, "j12-result-%d" % dimensions.x)
		events.clear()
		_click(view, board.target("Return"))
		check(events == ["continue"], "J12 continue keeps its production continuation signal")
		var retry_path := fixture.path_join("retry-%d.cfg" % dimensions.x)
		var retry_attempt := Attempt.new(retry_path, Catalog.data.puzzles.J07, "7")
		DirAccess.make_dir_absolute(retry_path + ".tmp")
		_solve(retry_attempt)
		board.begin(retry_attempt)
		board.fit(Rect2(0, 0, dimensions.x, dimensions.y - 34))
		board.set_active(true)
		events.clear()
		board.request_wallpaper()
		board.request_postcard()
		check(not retry_attempt.save_ok and retry_attempt.completion_receipt().is_empty() and events.is_empty(),
			"A real atomic-write failure never opens either export route")
		check(not "已入画册" in board.result_subtitle(), "Write failure never claims a saved album entry")
		_click(view, board.target("Back"))
		check(not board._returned and board.return_label() == "继续第8关", "Failed Back save leaves the original continue action available")
		await create_timer(.2).timeout
		check(board.target("Back").visible and board._nav_view.visible and not board._ceremony_nav.visible,
			"Failed Back save restores visible navigation after the press animation")
		await _shot(view, "save-failed-result-%d" % dimensions.x)
		DirAccess.remove_absolute(retry_path + ".tmp")
		check(retry_attempt.save(), "Repairing the temporary-path fault can durably save the same result")
		board._refresh()
		board.request_wallpaper()
		check(events == ["wallpaper"], "Confirmed retry unlocks export without replaying or consuming the result")
		var final_attempt := Attempt.new(fixture.path_join("j30-%d.cfg" % dimensions.x), Catalog.data.puzzles.J30, "30")
		_solve(final_attempt)
		board.begin(final_attempt)
		board.fit(Rect2(0, 0, dimensions.x, dimensions.y - 34))
		board.set_active(true)
		events.clear()
		check(board.target("Back").visible and board.target("Back").accessibility_name == "返回航线"
				and not board.target("Return").visible, "Route-origin J30 has just the top-left Back")
		_click(view, board.target("Return"))
		board.target("Return").pressed.emit()
		check(events.is_empty() and not board._returned, "J30 ignores stale input at the removed exit")
		board.set_album_origin(true)
		check(board.next_level() == 0 and board.next_picture().is_empty() and board.next_picture_texture() == null,
			"J30 does not load an invented next painting")
		check(board.target("Return").visible and board.return_label() == "返回航线"
				and board.target("Back").accessibility_name == "返回画册" and not board.return_glint_active(),
			"J30 keeps the route ending and a separate album-origin exit")
		await _shot(view, "j30-result-%d" % dimensions.x)
		events.clear()
		_click(view, board.target("Return"))
		check(events == ["continue"], "J30 primary emits continuation for the route epilogue")
		view.queue_free()
		await process_frame
	print("PASS: chart result real J08/J13 art, J30, separate export intents, durable-save and ceremony gates, album exit, 320/390/430 safe areas" if failures.is_empty() else "FAIL: chart result actions")
	quit(int(not failures.is_empty()))

func _solve(attempt) -> void:
	while not attempt.completed:
		var id: String = attempt.page_pieces()[0]
		attempt.select(id)
		while attempt.turns[id] != 0:
			attempt.rotate()
		var piece: Dictionary = attempt.piece(id)
		check(attempt.release_piece(id, piece.row, piece.col).ok, "Fixture solves through legitimate placements")

func _click(view: Viewport, button: Button) -> void:
	InputFixture.mouse(view, button.get_global_rect().get_center(), true)
	InputFixture.mouse(view, button.get_global_rect().get_center(), false)

func _shot(view: SubViewport, label: String) -> void:
	if output.is_empty() or DisplayServer.get_name() == "headless":
		return
	for child in view.get_children():
		if child.has_method("result_layout"):
			var deadline := Time.get_ticks_msec() + 3000
			while child.result_reveal(true) < 1.0 and Time.get_ticks_msec() < deadline:
				await process_frame
			check(child.result_reveal(true) == 1 and child.target("Back").visible, "Ready for result capture " + label)
	await RenderingServer.frame_post_draw
	RenderingServer.force_draw(false)
	RenderingServer.force_sync()
	check(view.get_texture().get_image().save_png(output.path_join(label + ".png")) == OK, "Capture " + label)
