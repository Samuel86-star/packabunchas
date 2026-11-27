shader_type canvas_item;

varying float glyph_y;

void vertex() {
	glyph_y = VERTEX.y;
}

void fragment() {
	float face_y = clamp((glyph_y - 16.0) / 80.0, 0.0, 1.0);
	vec3 brass = mix(vec3(1.0, 0.907, 0.692), vec3(0.754, 0.537, 0.309), face_y);
	COLOR.rgb *= brass;
}
