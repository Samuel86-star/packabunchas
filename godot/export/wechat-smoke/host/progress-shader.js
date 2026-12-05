'use strict';

// Common GLSL for the host and the Godot overlay. Coordinates refer to the
// 720×1656 plate; the JPEG is 480×1128 with glyphs below its 1104-row artwork.
module.exports = `
vec2 plate_uv(vec2 p) { return p * (2.0 / 3.0) / vec2(480.0, 1128.0); }

float slot_edge(vec2 p, vec2 half_size, float radius) {
  vec2 q = abs(p) - half_size + radius;
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - radius;
}

vec4 smoke_progress(sampler2D plate, vec2 uv, float progress, bool full_plate) {
  vec2 p = uv * vec2(720.0, 1656.0);
  // Measured well. Center (360,1220), 368×24, including the formerly exposed top.
  vec2 slot = p - vec2(360.0, 1220.0);
  float well = 1.0 - smoothstep(-0.7, 0.7, slot_edge(slot, vec2(184.0, 12.0), 10.0));
  float half_fill = progress * 184.0;
  float fill = 0.0;
  if (progress > 0.0 && well > 0.0) {
    float edge = slot_edge(slot + vec2(184.0 - half_fill, 0.0), vec2(half_fill, 12.0), min(10.0, half_fill));
    fill = well * (1.0 - smoothstep(-0.7, 0.7, edge));
  }
  vec3 brass = mix(vec3(0.99, 0.78, 0.43), vec3(0.68, 0.34, 0.12), clamp((slot.y + 12.0) / 24.0, 0.0, 1.0));

  int value = int(clamp(floor(progress * 100.0 + 0.001), 0.0, 100.0));
  int digits = value == 100 ? 3 : value >= 10 ? 2 : 1;
  vec2 label = (p - vec2(360.0 - 15.0 * float(digits + 1), 1249.0)) * (2.0 / 3.0);
  float ink = 0.0;
  if (label.x >= 0.0 && label.x < 20.0 * float(digits + 1) && label.y >= 0.0 && label.y < 24.0) {
    int index = int(label.x / 20.0);
    int glyph = index == digits ? 10 : index == digits - 1 ? value % 10 : index == digits - 2 ? (value / 10) % 10 : value / 100;
    vec2 sample_px = vec2(float(glyph) * 20.0 + mod(label.x, 20.0), 1104.0 + label.y);
    ink = smoothstep(0.06, 0.9, texture(plate, sample_px / vec2(480.0, 1128.0)).r);
  }
  if (!full_plate && (abs(slot.x) > 222.0 || abs(slot.y) > 30.0)) {
    return vec4(vec3(0.96, 0.89, 0.76), ink);
  }
  vec3 base = texture(plate, plate_uv(p)).rgb;
  vec3 color = mix(mix(base, brass, fill), vec3(0.96, 0.89, 0.76), ink);
  return vec4(color, 1.0);
}
`;
