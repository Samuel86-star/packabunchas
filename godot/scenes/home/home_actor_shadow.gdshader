shader_type canvas_item;
render_mode blend_mul;

void fragment() {
	COLOR = vec4(mix(vec3(1.0), COLOR.rgb, COLOR.a), 1.0);
}
