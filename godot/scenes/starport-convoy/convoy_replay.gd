extends RefCounted
## The committed failure's board markers and two-line paper note.


static func _label(level: Dictionary, id: String) -> String:
	var fixed_index := "abc".find(id)
	if fixed_index >= 0:
		return ["①", "②", "③"][fixed_index]
	for i in level.ships.size():
		if level.ships[i].id == id:
			return ["①", "②", "③", "④", "⑤", "⑥"][i]
	return id


static func _location(level: Dictionary, cell: Array) -> String:
	if cell == [level.exit.x, level.exit.y]:
		return "出口"
	return "汇口" if level.junctions.has("%d,%d" % cell) else "这格"


static func build(level: Dictionary, run: Dictionary) -> Dictionary:
	var result := {"code": "", "cells": [], "title": "大家都到站了。", "detail": ""}
	if run.get("error") == null:
		return result
	var error: Dictionary = run.error
	var code: String = error.get("code", "broken")
	var ids: Array = error.get("boats", [])
	result.code = code
	result.cells = error.get("cells", []).duplicate(true)
	if code == "order":
		result.title = "该%s先进站，%s抢先到了门口。" % [_label(level, ids[0]), _label(level, ids[1])]
		result.detail = "点轨道就能改。"
	elif code == "collision":
		var who := "小车" if ids.size() < 2 else _label(level, ids[0]) + "和" + _label(level, ids[1])
		var place := "同一格" if result.cells.is_empty() else _location(level, result.cells[0])
		result.title = "%s在%s撞到一起啦！" % [who, place]
		if error.get("kind") == "swap":
			result.title = "%s迎头撞上啦！" % who
		result.detail = "点轨道就能直接改。"
		for step in error.get("attempts", []):
			if step.get("wait", false) and step.id in ids and step.to in result.cells:
				result.title = "%s还在停靠，后车追上啦！" % _label(level, step.id)
				result.detail = "让后车晚一点到这里。"
				break
	elif code == "cycle":
		result.title = "小车在这儿兜起圈子啦。"
		result.detail = "拆开一处，往出口接。"
	elif code == "budget":
		result.title = "轨道不够用啦。"
		result.detail = "拆掉用不上的轨道试试。"
	else:
		result.title = "这段轨道还没接上。"
		result.detail = "补上一段，再试试。"
		if error.get("kind") == "reverse":
			result.title = "小车走反了，汇口进不去。"
			result.detail = "换个入口接上。"
		for cell in result.cells:
			if not Rect2i(0, 0, level.w, level.h).has_point(Vector2i(cell[0], cell[1])):
				result.title = "轨道伸到棋盘外啦。"
				result.detail = "往棋盘里接回来。"
				break
	return result
