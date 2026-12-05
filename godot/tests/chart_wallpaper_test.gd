extends SceneTree
## Pure image checks never touch saves. --platform additionally requires an isolated
## project named ChartWallpaperIsolatedTest; its user:// holds only disposable exports.

const Wallpaper := preload("res://scenes/star-chart-puzzle/chart_wallpaper.gd")
const Platform := preload("res://shared/platform.gd")
const CATALOG := preload("res://assets/chart-play/catalog.tres")
var failures: Array[String] = []


func _initialize() -> void:
	_run.call_deferred()


func check(ok: bool, detail: String) -> void:
	if not ok:
		failures.append(detail)


func _run() -> void:
	var painting := load("res://assets/chart-play/j07.png") as Texture2D
	var original_size := painting.get_image().get_size()
	var original_paper := Wallpaper.PAPER.get_image().get_data()
	var title: String = CATALOG.data.puzzles.J07.title
	var plain := Wallpaper.compose(painting, "J07", title, false)
	var signed := Wallpaper.compose(painting, "J07", title, true)
	check(painting.get_image().get_size() == original_size and Wallpaper.PAPER.get_image().get_data() == original_paper,
		"composition never mutates shared imported artwork or paper")
	check(plain.get_size() == Vector2i(1080, 2340), "full-resolution output")
	var paper := Image.create(1080, 2340, false, Image.FORMAT_RGB8)
	Wallpaper._paper(paper)
	_verify_composition(painting, "J07", title, plain, signed, paper)
	for level: Dictionary in CATALOG.data.puzzles.values():
		for character in level.id + " · " + level.title:
			check(Wallpaper.CAPTION_FONT.has_char(character.unicode_at(0)), "bundled serif covers " + character)
	_non_square(paper)
	for id in ["J01", "J12"]:
		var puzzle: Dictionary = CATALOG.data.puzzles[id]
		var texture := load("res://assets/chart-play/" + str(puzzle.image)) as Texture2D
		var unsigned := Wallpaper.compose(texture, id, puzzle.title, false)
		var with_caption := Wallpaper.compose(texture, id, puzzle.title, true)
		_verify_composition(texture, id, puzzle.title, unsigned, with_caption, paper)
		_save_sample(id, unsigned, with_caption)
	_save_sample("J07", plain, signed)
	var jpg := signed.save_jpg_to_buffer(0.9)
	var decoded := Image.new()
	check(decoded.load_jpg_from_buffer(jpg) == OK and decoded.get_size() == Vector2i(1080, 2340), "JPEG bytes decode at requested dimensions")
	check(jpg.size() > 100000 and jpg.size() < 2000000, "reasonable high-quality JPG size")
	check(Wallpaper.compose(null, "J07", title, true) == null, "missing source fails explicitly")
	check(not Platform.save_wallpaper_jpg(jpg, "../outside.jpg").ok, "path traversal rejected before writing")
	check(not Platform.save_wallpaper_jpg(PackedByteArray(), "empty.jpg").ok, "empty output rejected")
	check(Platform.share_postcard({"id": "J07", "title": title}).status == "preview", "native sharing only confirms postcard preview")
	if "--platform" in OS.get_cmdline_user_args():
		_platform(jpg)
	for failure in failures:
		print("FAIL: ", failure)
	if failures.is_empty():
		print("PASS: wallpaper dimensions, exact full artwork, pristine clock/safe zones, optional caption, 30 titles, equal-width square/portrait/wide mats, JPG round-trip, platform boundaries; JPG bytes=", jpg.size())
	quit(int(not failures.is_empty()))


func _non_square(paper: Image) -> void:
	for extent in [Vector2i(120, 60), Vector2i(60, 120)]:
		var source := Image.create(extent.x, extent.y, false, Image.FORMAT_RGB8)
		source.fill(Color.GREEN)
		source.fill_rect(Rect2i(0, 0, extent.x / 2, extent.y / 2), Color.RED)
		source.fill_rect(Rect2i(extent.x / 2, extent.y / 2, extent.x / 2, extent.y / 2), Color.BLUE)
		var result := Wallpaper.compose(ImageTexture.create_from_image(source), "test", "", false)
		var texture := ImageTexture.create_from_image(source)
		_verify_composition(texture, "synthetic", "", result, Wallpaper.compose(texture, "synthetic", "", true), paper)


func _verify_composition(texture: Texture2D, id: String, title: String, plain: Image, signed: Image, paper: Image) -> void:
	var source := texture.get_image().duplicate() as Image
	source.clear_mipmaps()
	if source.is_compressed():
		source.decompress()
	source.convert(Image.FORMAT_RGB8)
	var geometry := Wallpaper.layout(source.get_size())
	var frame: Rect2i = geometry.frame
	var art: Rect2i = geometry.art
	var caption: Vector2 = geometry.caption_center
	# Validate the pixels on every physical edge as well as declared geometry.
	check(art.position - frame.position == Vector2i.ONE * 32 and frame.end - art.end == Vector2i.ONE * 32,
		id + " has a 32px mat on all four sides of its actual painting")
	check(frame.position.y >= ceili(Wallpaper.SIZE.y * 0.28) and caption.y + 22 < 1989,
		id + " leaves top 28 percent and caption/system safety areas clear")
	check(absi(art.size.x * source.get_height() - art.size.y * source.get_width()) <= maxi(source.get_width(), source.get_height()),
		id + " maintains source aspect ratio within one raster pixel")
	source.resize(art.size.x, art.size.y, Image.INTERPOLATE_LANCZOS)
	check(plain.get_region(art).get_data() == source.get_data(), id + " preserves complete original pixels, all four edges included")
	for point in [Vector2i(art.position.x - 1, art.get_center().y), Vector2i(art.end.x, art.get_center().y),
		Vector2i(art.get_center().x, art.position.y - 1), Vector2i(art.get_center().x, art.end.y)]:
		check(plain.get_pixelv(point).is_equal_approx(Wallpaper.CARD), id + " card immediately touches actual artwork edge")
	check(plain.get_pixelv(frame.position).is_equal_approx(Wallpaper.CARD), id + " physical mat origin")
	check(plain.get_pixelv(frame.end - Vector2i.ONE).is_equal_approx(Wallpaper.CARD), id + " physical mat extent")
	for zone in [Rect2i(0, 0, 1080, 656), Rect2i(0, 1989, 1080, 351)]:
		check(signed.get_region(zone).get_data() == paper.get_region(zone).get_data(), id + " clock and system zones contain only paper, never clock ink")
	var caption_zone := Rect2i(0, roundi(caption.y) - 25, 1080, 50)
	check(signed.get_region(caption_zone).get_data() != plain.get_region(caption_zone).get_data(), id + " optional caption produces ink below this mat")
	var masked := signed.duplicate() as Image
	masked.blit_rect(plain, caption_zone, caption_zone.position)
	check(masked.get_data() == plain.get_data(), id + " toggling caption modifies only its own zone")
	var decoded := Image.new()
	check(decoded.load_jpg_from_buffer(signed.save_jpg_to_buffer(0.9)) == OK and decoded.get_size() == Wallpaper.SIZE,
		id + " real JPEG decodes at full resolution")
	# Round-trip samples prove the real JPEG retains distinct corner artwork and frame pixels.
	for point in [art.position + Vector2i(8, 8), art.end - Vector2i(9, 9), frame.position + Vector2i(20, 20)]:
		var expected := signed.get_pixelv(point)
		var actual := decoded.get_pixelv(point)
		check(Vector3(expected.r - actual.r, expected.g - actual.g, expected.b - actual.b).length() < 0.19,
			id + " JPEG corner sample retains original color")
	check(not title.is_empty() or id == "synthetic", "production sample uses real title")


func _save_sample(id: String, unsigned: Image, signed: Image) -> void:
	var output := OS.get_environment("CHART_WALLPAPER_SAMPLE_DIR")
	if output.is_empty():
		return
	check(output.begins_with("/tmp/") or output.begins_with("/private/tmp/"), "samples stay in explicit temporary directory")
	if not (output.begins_with("/tmp/") or output.begins_with("/private/tmp/")):
		return
	DirAccess.make_dir_recursive_absolute(output)
	check(signed.save_jpg(output.path_join(id + "-signed.jpg"), 0.9) == OK, "sample JPEG saved")
	check(unsigned.save_jpg(output.path_join(id + "-plain.jpg"), 0.9) == OK, "unsigned sample JPEG saved")


func _platform(jpg: PackedByteArray) -> void:
	if ProjectSettings.get_setting("application/config/name") != "ChartWallpaperIsolatedTest":
		check(false, "platform writes require isolated project; refusing real user directory")
		return
	var path := "user://wallpapers/wallpaper-test.jpg"
	var saved := Platform.save_wallpaper_jpg(jpg, "wallpaper-test.jpg")
	check(saved.ok and saved.status == "saved" and saved.path == ProjectSettings.globalize_path(path), "native save returns queryable absolute path")
	check(FileAccess.get_file_as_bytes(path) == jpg, "native file exactly matches JPEG buffer")
	var smaller := Image.create(10, 10, false, Image.FORMAT_RGB8).save_jpg_to_buffer(0.9)
	check(Platform.save_wallpaper_jpg(smaller, "wallpaper-test.jpg").ok, "repeat save replaces atomically")
	check(FileAccess.get_file_as_bytes(path) == smaller, "replacement contains only latest bytes")
	# A directory at the temp-file destination forces a recoverable write error.
	var temporary := path + ".tmp"
	DirAccess.make_dir_absolute(temporary)
	var blocked := Platform.save_wallpaper_jpg(jpg, "wallpaper-test.jpg")
	check(not blocked.ok and blocked.status in ["failed", "denied"], "write failure is observable")
	check(FileAccess.get_file_as_bytes(path) == smaller, "failed write preserves earlier export")
	DirAccess.remove_absolute(temporary)
	check(Platform.save_wallpaper_jpg(jpg, "wallpaper-test.jpg").ok, "save retries after write failure")
	check(not FileAccess.file_exists(temporary), "no intermediate file after save")
	DirAccess.remove_absolute(path)
