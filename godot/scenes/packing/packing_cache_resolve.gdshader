shader_type canvas_item;
render_mode blend_disabled, unshaded;

void fragment() {
	vec4 pixel = texture(TEXTURE, UV);
	COLOR = vec4(pixel.rgb / max(pixel.a, 0.000001), pixel.a);
}
