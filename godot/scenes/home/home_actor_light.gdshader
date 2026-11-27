shader_type canvas_item;
render_mode blend_add;

void fragment() {
	// The original warm plate supplies the other half of the visible bloom.
	COLOR.rgb *= 0.45;
}
