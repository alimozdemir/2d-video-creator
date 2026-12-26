/** The valley floor in fine detail: snow in real light, lakes, the platform, the track. The net it is drawn on is the flight's own (`groundVertex`). */
import { dither } from '../../../fx/shared.ts';
import { air, fromTrain, noise } from '../shaders.ts';
import { snowCode } from './snow.ts';
import { moonOn } from './solid.ts';

export const fineGround = `
  varying vec3 w; varying vec4 v; varying vec3 rel; varying vec3 slope; varying vec2 about;
  uniform vec3 snow; uniform vec3 shade; uniform float sight; uniform float time; uniform float second; uniform float road; uniform float moonlight; uniform sampler2D aurora; uniform float ruffled; uniform vec3 eyeRight; uniform vec3 eyeUp; uniform vec3 rayAhead; uniform vec3 rayRight; uniform vec3 rayUp; ${noise} ${air} ${fromTrain} ${dither} ${moonOn} ${snowCode}
  // the northern lights in the water: where the mirrored look meets the picture they are taken from it, beyond it only their glow is left
  vec3 lightsIn(vec3 m, vec3 glow) {
    float a = dot(m, cross(eyeUp, eyeRight)); if (a < 0.05) return glow; vec2 p = vec2((dot(m, eyeRight) / a - dot(rayAhead, eyeRight)) / dot(rayRight, eyeRight), (dot(m, eyeUp) / a - dot(rayAhead, eyeUp)) / dot(rayUp, eyeUp));
    float inside = smoothstep(1.0, 0.72, abs(p.x)) * smoothstep(1.0, 0.62, p.y); return mix(glow, textureLod(aurora, clamp(p * 0.5 + 0.5, 0.0, 1.0), 0.0).rgb * 0.95, inside);
  }
  float rail(float y, float px) { float d = abs(abs(y) - 0.72); return 1.0 - smoothstep(0.045, 0.045 + px, d); }
  void main() {
    float z = length(rel), X = w.x, Y = w.y, away = abs(Y), px = z / 1300.0 * clamp(z / max(-rel.z, 0.5), 1.0, 9.0), fine = clamp(70.0 / z, 0.0, 1.0); vec3 d = rel / z; vec2 P = vec2(X, Y), Q = w.zy, qx = dFdx(Q), qy = dFdy(Q);
    bool platform = v.x < -0.5; float water = clamp(v.x, 0.0, 1.0), brush = (fbm(P * vec2(0.55, 0.80) + 9.0) - 0.47) * fine;
    // paths and streets between the houses, and the road over the line: trodden and driven flat
    float street = about.x > 0.06 ? (1.0 - smoothstep(2.4, 3.6, abs(away - about.y))) * smoothstep(0.06, 0.2, about.x) : 0.0; street = max(street, (1.0 - smoothstep(2.0, 3.0, abs(w.z - road))) * smoothstep(690.0, 560.0, away) * step(1.6, away));
    // the wind works on open land in stretches; new snow makes it soft again. Beside the rails lies what the plough threw there
    float open = smoothstep(0.36, 0.60, fbm(P * 0.0165 + 5.0)), rough = mix(0.42, 1.10, open) * (1.0 - 0.4 * strewn) * smoothstep(1.4, 5.0, away) * (1.0 - 0.8 * street) * (platform ? 0.0 : 1.0) * mix(1.0, 0.45, water), thrown = smoothstep(1.7, 2.4, away) * smoothstep(5.2, 3.2, away) * (platform ? 0.0 : 1.0);
    vec4 form = drifts(Q, qx, qy, rough); float crumb = crumbs(Q, qx, qy) * mix(0.50, 0.85, open) * (1.0 + 0.7 * thrown + 0.4 * street);
    // the moon: how the land lies to it, what stands before it, the drifts, the crumbs
    float seen = moonlight > 0.02 ? moonOn(rel + slope * 0.12) : 1.0, direct = clamp(dot(slope, moon) / max(moon.z, 0.1), 0.0, 2.2) * form.x * max(1.0 + 0.95 * crumb, 0.05) * seen;
    vec3 mirror = reflect(d, normalize(vec3(slope.xy - form.zw * 0.8, slope.z))); float sheen = pow(max(dot(mirror, moon), 0.0), 9.0) * seen;
    float sky = form.y * (0.80 + 0.20 * slope.z) * (1.0 + 0.42 * crumb) * (0.94 + 0.12 * fbm(P * 0.05));
    vec3 lin = moonOnSnow * (direct * 0.97 + 0.55 * sheen + 0.03) + skyOnSnow * sky, c = eye(lin), white = c;
    float yard = smoothstep(0.1, 0.5, about.x) * smoothstep(9.0, 20.0, away) * smoothstep(420.0, 260.0, away), lit = mix(1.0, 0.45 + 0.55 * seen, moonlight);
    c *= 1.0 - 0.10 * yard * (0.5 + brush); float r = abs(w.z - road) < 3.0 ? w.z - road : away - about.y, wheel = exp(-pow((abs(r) - 0.85) / 0.28, 2.0)); c = mix(c, c * mix(0.86, 0.60, clamp(wheel + brush, 0.0, 1.0)), street * 0.8);
    // single crystals that throw the moon back
    float near = clamp(34.0 / z - 0.3, 0.0, 1.0); if (near > 0.0 && moonlight > 0.02 && !platform) { vec2 q = P * 21.0, i = floor(q); float k = h21(i + 0.5); if (k > 0.982) { vec3 n = normalize(vec3(h21(i + 3.0) - 0.5, h21(i + 7.0) - 0.5, 0.9)); c += moonTone * seen * near * (1.0 - water) * smoothstep(0.42, 0.1, length(fract(q) - 0.5)) * (0.5 + 1.1 * h21(i + 11.0)) * pow(max(dot(reflect(d, n), moon), 0.0), 18.0); } }
    if (v.x > 0.01) {
      vec2 q = P * vec2(0.10, 0.10); float calm = clamp(140.0 / z, 0.05, 1.0); vec3 n = normalize(vec3((vec2(fbm(q + time * 0.11), fbm(q + 31.0 - time * 0.09)) - 0.47) * 0.13 * calm, 1.0)), m = reflect(d, n); m.z = abs(m.z);
      // a light wind stretches what stands high in the sky down over open water, the way a lamp's gleam grows long
      if (ruffled > 0.0) m = normalize(vec3(m.xy, m.z * (1.0 + ruffled * (1.0 - v.y))));
      float fresnel = 0.34 + 0.62 * pow(1.0 - clamp(-d.z, 0.0, 1.0), 3.0), hill = smoothstep(0.20, 0.03, m.z);
      vec3 deep = mix(vec3(0.022, 0.036, 0.075), airOf(m) * (1.0 - 0.45 * hill) + lightsIn(m, auroraTone * (0.55 + 1.5 * (n.x + n.y)) * 0.55) * (1.0 - hill), fresnel);
      deep += moonTone * moonlight * (0.9 * pow(max(dot(reflect(d, normalize(vec3(n.xy * 2.2, 1.0))), moon), 0.0), 220.0) + 0.30 * pow(max(dot(m, moon), 0.0), 26.0));
      // ice the wind swept: dark and smooth, with thin tongues of snow over it
      float swept = fbm(P * vec2(0.016, 0.026) + 40.0) + 0.10 * (fbm(P * vec2(0.09, 0.30)) - 0.47) - 0.05 * (form.x - 1.0), bare = smoothstep(0.53, 0.60, swept);
      vec3 ice = mix(white, mix(deep * 0.95 + vec3(0.030, 0.042, 0.060), white, 0.16 + 0.22 * smoothstep(0.70, 0.52, swept)), bare * 0.92);
      float e = smoothstep(0.35, 0.65, v.x + 0.25 * (fbm(P * 0.13) - 0.5)); c = mix(c, mix(deep, ice, v.y), e);
      c = mix(c, white * 1.06, (1.0 - v.y) * smoothstep(0.12, 0.40, v.x) * smoothstep(0.75, 0.45, v.x) * 0.5);
    }
    bool wall = Y > -6.4205 && Y < -6.3995 && v.x < -0.001;
    if (platform || wall) { // the platform: trodden snow, a gritted path, the pale line at the edge
      float bits = fbm(P * vec2(5.5, 7.0)) - 0.47, worn = fbm(P * vec2(0.32, 0.7)) - 0.47, grit = fbm(P * vec2(2.6, 3.6)) - 0.47;
      vec3 stone = mix(vec3(0.150, 0.155, 0.180), vec3(0.285, 0.295, 0.330), clamp(0.5 + grit * 1.1 * fine, 0.0, 1.0)) * lit, trod = c * (0.90 + bits * 0.45 * fine);
      c = mix(stone, trod, clamp(0.70 + worn * 2.2 + grit * 0.5 * fine, 0.0, 1.0)); c = mix(c, vec3(0.80, 0.82, 0.86) * lit, smoothstep(-2.42, -2.36, Y) * smoothstep(-2.18, -2.24, Y) * 0.6);
      if (Y < -6.37) c = vec3(0.27, 0.285, 0.33) * (0.80 + 0.5 * fbm(vec2(X * 1.8, v.w * 3.0))) * lit;
    } else if (away < 9.0 && v.x < 0.3) {
      float raised = smoothstep(-1.3, -0.6, v.w), t = second > 0.5 ? min(away, abs(Y - 4.6)) : away, bed = raised * (1.0 - smoothstep(1.25, 1.75, t)), grown = smoothstep(380.0, 460.0, z);
      c = mix(c, mix(vec3(0.13, 0.14, 0.175) * lit, c, clamp(0.52 + (fbm(P * vec2(1.7, 2.6)) - 0.47) * fine * 1.7, 0.0, 1.0)), bed * 0.72);
      float rails = raised * max(rail(Y, px * 0.7), second > 0.5 ? rail(Y - 4.6, px * 0.7) : 0.0) * clamp(0.09 / px, 0.0, 1.0) * grown; c = mix(c, vec3(0.46, 0.50, 0.60) * lit + moonTone * 0.5 * moonlight * pow(max(dot(reflect(d, vec3(0.0, 0.0, 1.0)), moon), 0.0), 14.0), rails * 0.82);
      float under = step(w.z, train.x) * smoothstep(train.x - train.y - 1.0, train.x - train.y, w.z); c *= 1.0 - 0.66 * under * raised * (1.0 - smoothstep(1.1, 2.4, away));
    }
    // light from the train grazes the snow: from the windows across the line, from the lamp along it
    float ahead = step(train.x, w.z), graze = max(1.0 + 1.5 * mix(form.w * sign(Y), -form.z, ahead) + 0.55 * crumb * (1.0 - water), 0.1);
    vec3 lamp = trainLight(w.z, Y) * graze * smoothstep(-7.0, -2.0, v.w); c += lamp * (0.26 + 0.90 * c);
    c = mix(airOf(normalize(vec3(d.xy, max(d.z, 0.0) + 0.015))), c, exp(-z / sight)); gl_FragColor = vec4(c + dither(), 1.0);
  }`;
