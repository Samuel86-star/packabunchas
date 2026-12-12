shader_type canvas_item;
render_mode unshaded, blend_add;

void fragment() {
	// Additive light needs no framebuffer read. Keep the original absolute cap.
	vec3 light = min(COLOR.rgb * COLOR.a, vec3(0.97, 0.95, 0.92) * 0.78);
	COLOR = vec4(light, 1.0);
}
