extends RefCounted
## A single letter-to-board exchange. Boot owns signing and opening the level.
const Attempt := preload("res://scenes/star-letter-weaving/signal_attempt.gd")
const PRESS_END := 0.08
const TRAY_BAKE := 0.40

var target: Attempt
var short: bool
var elapsed := 0.0
var swap_at: float
var duration: float
var opening := false
var swapped := false
var _open_next: Callable


func _init(next_attempt: Attempt, open_next: Callable, reduced: bool) -> void:
	target = next_attempt
	_open_next = open_next
	short = reduced
	swap_at = 0.06 if short else 0.30
	duration = 0.12 if short else 0.95


func open() -> bool:
	if not _open_next.is_valid():
		return false
	# begin/fit/activity can re-enter synchronously. Consume the action first.
	var callback := _open_next
	_open_next = Callable()
	opening = true
	swapped = callback.call()
	opening = false
	return swapped


func reveal(start: float, end: float) -> float:
	if short:
		return smoothstep(swap_at, duration, elapsed) if swapped else 0.0
	return smoothstep(start, end, elapsed)
