shader_type canvas_item;
render_mode unshaded;

uniform sampler2D opening : filter_linear, repeat_disable;
uniform sampler2D upper_opening : filter_linear, repeat_disable;
uniform bool upper_layer = false;
uniform float upper_height = 0.0;
varying vec2 stage_position;

void vertex() {
	// All geometry is submitted in the authored 942 × 1670 stage space.
	// The parent's screen transform never changes the mask lookup.
	stage_position = VERTEX;
}

void fragment() {
	float opening_height = 825.0 / 2560.0 * 1670.0;
	float mask_alpha = 0.0;
	if (stage_position.x >= 0.0 && stage_position.x <= 942.0) {
		if (upper_layer && stage_position.y < 0.0 && upper_height > 0.0) {
			if (stage_position.y >= -upper_height) {
				mask_alpha = texture(upper_opening, vec2(stage_position.x / 942.0,
					(stage_position.y + upper_height) / upper_height)).a;
			}
		} else if (stage_position.y >= 0.0 && stage_position.y < opening_height) {
			if (!upper_layer || stage_position.y < 288.0 / 2560.0 * 1670.0) {
				mask_alpha = texture(opening, vec2(stage_position.x / 942.0,
					stage_position.y / opening_height)).a;
			}
		}
	}
	COLOR.a *= mask_alpha;
}
