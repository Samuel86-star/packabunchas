#version 300 es
precision highp float;

uniform sampler2D uBase;
uniform sampler2D uMask;
uniform sampler2D uForeground;
uniform sampler2D uPlanets;
uniform vec2 uSize;
uniform float uTime;
uniform float uMotion;
uniform float uStars;
uniform float uStarGain;
uniform float uFlightDepth;
uniform bool uSeparatePlanets;
uniform float uTailGain;
in vec2 vUV;
out vec4 fragment;

float hash(float value) {
  return fract(sin(value * 78.233 + 4.93) * 43758.5453);
}

void main() {
  vec2 pixel = vUV * uSize;
  float time = uTime * uMotion;
  vec2 heading = vec2(480.0, 250.0);
  // Progress into the painted depth while staying inside the overscan.
  // Approach the painted cloud bank continuously. Bound the extra travel so
  // the opening push does not magnify the background indefinitely on idle.
  float approach = uFlightDepth * 0.15 * (1.0 - exp(-time / 6.0));
  vec2 farPixel = heading + (pixel - heading) / (1.0 + 0.008 * time + approach);
  farPixel += vec2(-2.4, 1.1) * time / (1.0 + time * 0.04);
  vec3 sky = texture(uBase, (farPixel + 96.0) / (uSize + 192.0)).rgb;

  for (int i = 0; i < 46; i++) {
    if(float(i)>=uStars)break;
    float seed = float(i) * 5.0;
    float angle = hash(seed) * 6.2831853;
    float speed = mix(0.045, 0.08, hash(seed + 1.0));
    float depth = fract(hash(seed + 2.0) + time * speed * (1.0 + 0.50 * uFlightDepth));
    float radial = mix(115.0, 620.0, depth * depth);
    vec2 direction = vec2(cos(angle), sin(angle) * 0.64);
    vec2 position = heading + direction * radial;
    vec2 distance = pixel - position;
    float radius = mix(1.6, 2.8, depth);
    float dotLight = exp(-dot(distance, distance) / (radius * radius));
    vec2 tangent = normalize(direction);
    float along = dot(distance, tangent);
    float across = dot(distance, vec2(-tangent.y, tangent.x));
    float tail = exp(-across * across / 1.0)
      * exp(-abs(along) / (2.0 + depth * 5.0)) * step(along, 0.0) * 0.25;
    float fade = smoothstep(0.0, 0.1, depth) * (1.0 - smoothstep(0.88, 1.0, depth));
    sky += vec3(0.65, 0.74, 0.84) * (dotLight + tail*uTailGain) * fade * uStarGain * uMotion;
  }

  vec4 planets = texture(uPlanets, vUV);
  if (!uSeparatePlanets) sky = mix(sky, planets.rgb, planets.a);
  vec4 foreground = texture(uForeground, vUV);
  float opening = texture(uMask, vUV).a;
  // Foreground pixels come from the approved painting and keep fixed geometry.
  fragment = vec4(mix(sky, foreground.rgb, foreground.a), max(opening, foreground.a));
}
