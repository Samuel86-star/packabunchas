extends SceneTree

var failures := 0


func _initialize() -> void:
	call_deferred("run")


func check(value: bool, message: String) -> void:
	if not value:
		failures += 1
		push_error(message)


func run() -> void:
	var source := load("res://assets/storybook-display.ttf") as FontFile
	var a := WechatFonts.create(source)
	var b := WechatFonts.create(source)
	check(a != b, "Each painter owns its own font")
	check(a.fallbacks.size() == 1 and b.fallbacks.size() == 1, "Exactly one explicit fallback")
	check(a.fallbacks[0] != b.fallbacks[0], "Fallback raster caches are not global")
	check(a.fallbacks[0].fallbacks.is_empty(), "Fallback chain is acyclic")
	check(not a.allow_system_fallback and not (a.fallbacks[0] as FontFile).allow_system_fallback,
		"No OS font dependency")
	for glyph in "设置未能保存取消前往陨石立交星港编队↻①②×·":
		check(a.has_char(glyph.unicode_at(0)), "Actual runtime coverage: " + glyph)
	var weak: WeakRef = weakref(a.fallbacks[0])
	a = null
	check(weak.get_ref() == null, "Releasing a painter releases its fallback")
	var args := OS.get_cmdline_user_args()
	var corpus := FileAccess.get_file_as_string(args[0] if not args.is_empty() else "res://font-corpus.txt")
	check(corpus.length() > 750, "Full non-ASCII UI and printable ASCII corpus is supplied")
	for retired in ["packing-play/journal.ttf", "chart-play/journal.ttf", "convoy-play/starport-journal.ttf"]:
		check(not ResourceLoader.exists("res://assets/" + retired), "Retired station font is not exported: " + retired)
	for path in ["arrival.ttf", "dock-display.ttf", "star-journal.ttf", "storybook-display.ttf"]:
		var face := WechatFonts.create(load("res://assets/" + path))
		for glyph in corpus:
			check(face.has_char(glyph.unicode_at(0)), path + " misses " + glyph)
		var line := TextLine.new()
		line.add_string(corpus, face, 24)
		for shaped in TextServerManager.get_primary_interface().shaped_text_get_glyphs(line.get_rid()):
			check(shaped.index != 0 and shaped.font_rid.is_valid(), path + " shapes a missing-glyph box")
	var packed := load("res://scenes/loading/loading.tscn") as PackedScene
	var first := packed.instantiate()
	var second := packed.instantiate()
	var one := find_label_font(first)
	var two := find_label_font(second)
	check(one != null and two != null, "Loading scene has a font")
	if one != null and two != null:
		check(one != two, "Scene font resources are localized")
		check(one.has_char("序".unicode_at(0)), "Scene wrapper installs the complete fallback")
	var scene_face: WeakRef = weakref(one.base_font.base_font)
	var scene_fallback: WeakRef = weakref(one.fallbacks[0].base_font)
	one = null
	two = null
	first.free()
	second.free()
	check(scene_face.get_ref() == null and scene_fallback.get_ref() == null,
		"Scene teardown releases localized primary and fallback faces")
	var canvas := Node2D.new()
	var owned := WechatFonts.for_canvas(canvas, source)
	check(owned == WechatFonts.for_canvas(canvas, source), "Static painter reuses its canvas-owned face")
	weak = weakref(owned)
	owned = null
	canvas.free()
	check(weak.get_ref() == null, "Canvas destruction releases font atlas ownership")
	print("Wechat font runtime: ", "PASS" if failures == 0 else "FAIL", " (", failures, " failures)")
	quit(0 if failures == 0 else 1)


func find_label_font(node: Node) -> Font:
	if node is Label:
		return node.get_theme_font("font")
	for child in node.get_children():
		var found := find_label_font(child)
		if found != null:
			return found
	return null
