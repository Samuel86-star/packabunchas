shader_type canvas_item;
render_mode unshaded, blend_add;
uniform sampler2D painting : hint_screen_texture, repeat_disable, filter_nearest;

void fragment() {
	// Leave space for adjacent seam strokes to overlap without losing the paper highlights.
	vec3 source = texture(painting, SCREEN_UV).rgb;
	vec3 headroom = max(vec3(0.0), vec3(0.97, 0.95, 0.92) - source);
	COLOR = vec4(min(COLOR.rgb * COLOR.a, headroom * 0.78), 1.0);
}
