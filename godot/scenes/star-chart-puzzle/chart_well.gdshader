shader_type canvas_item;
render_mode unshaded;

void fragment() {
	vec4 paper = texture(TEXTURE, UV);
	vec2 margin = min(UV, vec2(1.0) - UV);
	float recess = 1.0 - smoothstep(0.0, 0.16, min(margin.x, margin.y));
	vec3 caramel = paper.rgb * vec3(0.96, 0.89, 0.78);
	caramel -= vec3(0.16, 0.13, 0.095) * recess;
	caramel -= vec3(0.042, 0.041, 0.025) * UV.y;
	COLOR = vec4(caramel, paper.a);
}
