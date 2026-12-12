extends RefCounted
## One native handoff. Boot owns the destination and input policy. Only the
## current handoff can cross the fully covered cut, including after a slice.
signal _fade_ended

const HALF_FADE := 0.11

var _fade: Tween
var _cancelled := false
var _suspended := false


func run(shade: ColorRect, reduced: bool, change: Callable, prepare: Callable) -> void:
	if reduced and not prepare.is_valid():
		change.call()
		return
	var duration := 0.0 if reduced else HALF_FADE
	shade.show()
	# The sliced convoy previously used symmetric easing in both directions.
	await _fade_to(shade, 1.0, duration, Tween.EASE_IN_OUT if prepare.is_valid() else Tween.EASE_OUT)
	if _cancelled:
		return
	var ready := true
	if prepare.is_valid():
		ready = await prepare.call()
	if _cancelled:
		return
	if ready:
		change.call()
	if not _cancelled:
		await _fade_to(shade, 0.0, duration, Tween.EASE_IN_OUT if prepare.is_valid() else Tween.EASE_IN)


func _fade_to(shade: ColorRect, alpha: float, duration: float, easing: Tween.EaseType) -> void:
	_fade = shade.create_tween().set_trans(Tween.TRANS_SINE).set_ease(easing)
	_fade.tween_property(shade, "color:a", alpha, duration)
	if _suspended:
		_fade.pause()
	_fade.finished.connect(_fade_ended.emit, CONNECT_ONE_SHOT)
	await _fade_ended
	_fade = null


func suspend(paused: bool) -> void:
	_suspended = paused
	if _fade != null and _fade.is_valid():
		if paused:
			_fade.pause()
		else:
			_fade.play()


func cancel() -> void:
	_cancelled = true
	if _fade != null:
		_fade.kill()
		# A killed Tween never emits finished. Release its suspended caller now.
		_fade_ended.emit()
