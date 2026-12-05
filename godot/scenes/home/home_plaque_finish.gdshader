shader_type canvas_item;
render_mode unshaded;

uniform sampler2D face_mask : repeat_disable, filter_linear;
uniform float sweep = -1.0;
uniform float press : hint_range(0.0, 1.0) = 0.0;

varying float press_alpha;

void vertex() {
	press_alpha = COLOR.a;
}

void fragment() {
	vec4 baked = texture(TEXTURE, UV);
	float face = texture(face_mask, UV).r;
	vec3 color = baked.rgb;
	color += (vec3(1.0) - color) * vec3(0.12, 0.08, 0.044) * press * face;
	if (sweep >= 0.0) {
		float ray = 1.0 - smoothstep(0.01, 0.12,
			abs(UV.x + (UV.y - 0.5) * 0.15 - mix(-0.18, 0.97, sweep)));
		color += (vec3(1.0) - color) * vec3(0.40, 0.27, 0.15) * ray * face;
	}
	COLOR = vec4(color, baked.a * press_alpha);
}
