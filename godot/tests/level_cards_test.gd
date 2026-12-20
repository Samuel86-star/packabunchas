extends SceneTree
## Compare the offline guide with fresh native attempts, including the real hint ledgers.
const Packing := preload("res://scenes/packing/packing_attempt.gd")
const SignalAttempt := preload("res://scenes/star-letter-weaving/signal_attempt.gd")
const Convoy := preload("res://scenes/starport-convoy/convoy_attempt.gd")
const Chart := preload("res://scenes/star-chart-puzzle/chart_attempt.gd")
const Bridge := preload("res://scenes/bridge-workshop/bridge_attempt.gd")
const Home := preload("res://scenes/home/home.gd")
const DATA := '<script id="data" type="application/json">'
var failures: Array[String] = []


func _initialize() -> void:
	_run.call_deferred()


func _run() -> void:
	var path := ProjectSettings.globalize_path("res://").path_join("../docs/game-design/gameplay/level-book.html")
	var source := FileAccess.get_file_as_string(path)
	var cards: Variant = JSON.parse_string(source.get_slice(DATA, 1).get_slice("</script>", 0))
	if not cards is Array or cards.size() != 180:
		printerr("FAIL: Missing or invalid level book")
		quit(1)
		return
	var index := {}
	for card in cards:
		index[card.code] = card
	var puzzles: Dictionary = preload("res://assets/chart-play/catalog.tres").data.puzzles
	for n in range(1, 61):
		_compare(index, "C%02d" % n, Convoy.open("", n), &"convoy")
		if n <= 30:
			var id := "J%02d" % n
			_compare(index, id, Chart.new("", puzzles[id], puzzles[id].key), &"chart")
			_compare(index, "P%02d" % n, Packing.new("", n), &"packing")
			_compare(index, "S%02d" % n, SignalAttempt.open("", n), &"signal")
			_compare(index, "B%02d" % n, Bridge.open("", n), &"bridge")
	for failure in failures:
		printerr("FAIL: ", failure)
	if failures.is_empty():
		print("PASS: 180 native level identities and titles, packing save IDs, route visibility and 150 formal hint budgets")
	quit(0 if failures.is_empty() else 1)


func _compare(index: Dictionary, code: String, attempt, station: StringName) -> void:
	if not index.has(code):
		failures.append(code + " missing")
		return
	var card: Dictionary = index[code]
	var level: Dictionary = attempt.puzzle if station == &"chart" else attempt.level
	if card.source != level.localId or card.key != level.key or card.title != level.title or card.chapter != level.chapterId:
		failures.append(code + " does not match native level")
	if card.hidden != (station in Home.HIDDEN_ROUTES):
		failures.append(code + " visibility")
	if station == &"packing" and card.saveId != Packing.save_id(int(level.id)):
		failures.append(code + " save identity")
	if station == &"bridge":
		if card.budget != null:
			failures.append(code + " has no commercial hint budget")
	elif (card.steps != attempt.gesture.steps or card.budget.free != attempt.gesture_status().free_remaining
			or card.budget.sharePerEntry != 1 or card.budget.video != 0):
		failures.append(code + " gesture ledger")
