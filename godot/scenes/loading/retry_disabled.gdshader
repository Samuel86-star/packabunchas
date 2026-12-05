shader_type canvas_item;

// Exact RGB transform of the approved retry-disabled source. Keep it on the
// background only: the Button still owns its text color, hitbox, and press sink.
varying vec4 canvas_tint;

void vertex() {
	canvas_tint = COLOR;
}

void fragment() {
	vec4 face = texture(TEXTURE, UV);
	float luma = dot(face.rgb, vec3(0.2126, 0.7152, 0.0722));
	vec3 disabled = clamp(0.12 * face.rgb + vec3(0.63 * luma) + vec3(-2.0, 4.0, 2.0) / 255.0, vec3(0.0), vec3(1.0));
	COLOR = vec4(disabled, face.a) * canvas_tint;
}
