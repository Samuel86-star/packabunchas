shader_type canvas_item;
render_mode unshaded;

uniform vec2 source_size = vec2(1440.0, 3116.0);
uniform vec2 view_size = vec2(390.0, 844.0);
uniform bool compact = false;
uniform vec2 transition_rows = vec2(156.0, 392.0);
uniform float core_offset = 280.0;

void fragment() {
	vec2 scale = source_size / view_size;
	float cover = min(scale.x, scale.y);
	vec2 at = (UV - vec2(0.5)) * view_size * cover + source_size * 0.5;
	if (compact) {
		float fraction = smoothstep(transition_rows.x, transition_rows.y, UV.y * 1136.0);
		at.y = (UV.y * view_size.y) * scale.x + core_offset * fraction;
	}
	COLOR = texture(TEXTURE, at / source_size);
}
