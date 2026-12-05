shader_type canvas_item;
render_mode unshaded;

#include "res://smoke/boot_progress.gdshaderinc"

uniform sampler2D plate : filter_linear, repeat_disable;
uniform float progress = 0.72;
uniform bool full_plate = true;

void fragment() {
	vec4 overlay = smoke_progress(plate, UV, progress, full_plate);
	COLOR = vec4(overlay.rgb, overlay.a * COLOR.a);
}
