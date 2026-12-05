extends "res://scenes/packing/packing_attempt.gd"

class TimedOutSolver extends "res://scenes/packing/packing_hint_solver.gd":
	func solve(preferred: Dictionary = {}, _search_usec := SEARCH_USEC, _repair_usec := REPAIR_USEC,
			_search_nodes := SEARCH_NODES) -> Dictionary:
		return super.solve(preferred, 0, 0, 0)


var force_timeout := false


func _gesture_solver() -> RefCounted:
	if force_timeout:
		return TimedOutSolver.new(self)
	return super._gesture_solver()
