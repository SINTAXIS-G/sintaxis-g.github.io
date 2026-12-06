/* ============================================================================
 * SINTAXIS G MUSIC — Live WebGL 1.0 Sinestesia Shader Studio + Modularizador
 * Ejecuta en el navegador los mismos 12 shaders GLSL ES 1.00 HDR + anillo
 * triple Ping-Pong FBO + tone-mapper L2/AgX/IGN de la app Android real.
 * ============================================================================ */
(function () {
  'use strict';

  const VERTEX_SRC = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
    vUv = aPos * 0.5 + 0.5;
    gl_Position = vec4(aPos, 0.0, 1.0);
}`;

  const PRESENT_SRC = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vUv;
uniform sampler2D uTexture;
uniform float uOpacity;
uniform float uExposure;

float ignDither(vec2 p) {
    vec3 m = vec3(0.06711056, 0.00583715, 52.9829189);
    return fract(m.z * fract(dot(p, m.xy)));
}

void main() {
    float expGain = (uExposure > 0.001) ? clamp(uExposure, 0.35, 2.50) : 1.0;
    vec3 col = max(texture2D(uTexture, vUv).rgb, vec3(0.0)) * expGain;
    float peak = max(col.r, max(col.g, col.b));
    float ex = max(peak - 1.0, 0.0);
    col = mix(col, vec3(peak), (ex / (ex + 3.2)) * 0.28);
    col *= inversesqrt(vec3(1.0) + col * col);

    vec2 d = vUv - vec2(0.5);
    float vig = clamp(1.0 - dot(d, d) * 0.48, 0.48, 1.0);
    vec3 outCol = col * vig * clamp(uOpacity, 0.0, 1.0);
    float gate = smoothstep(0.0, 0.015, max(outCol.r, max(outCol.g, outCol.b)));
    float dither = ((ignDither(gl_FragCoord.xy) - 0.5) / 255.0) * gate;
    gl_FragColor = vec4(clamp(outCol + dither, 0.0, 1.0), 1.0);
}`;

  const HEADER_SRC = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vUv;
uniform sampler2D uPrevFrame;
uniform sampler2D uSpectrum;
uniform vec2 uResolution;
uniform float uTime, uDt, uAudioTime, uEnergy, uBeat, uBass, uVocal, uHigh, uFlux, uGain, uTrail;
uniform vec3 uPrimary, uSecondary;

const float PI = 3.14159265;
const float TAU = 6.28318530;

vec3 vividColor(vec3 c) {
    vec3 sc = max(c, vec3(0.0));
    float l = dot(sc, vec3(0.2126, 0.7152, 0.0722));
    return clamp(mix(vec3(l), sc, 1.15) + vec3(max(0.28 - l, 0.0) * 0.75), 0.0, 1.35);
}

struct Ctx {
    vec2 sc, p;
    vec3 cP, cS;
    float e, bt, bs, v, h, fx, dt;
};

Ctx initCtx() {
    vec2 res = max(uResolution, vec2(1.0));
    float g = (uGain > 0.001) ? clamp(uGain, 0.35, 2.2) : 1.0;
    Ctx c;
    c.sc = res / min(res.x, res.y);
    c.p = (vUv - 0.5) * c.sc;
    c.cP = vividColor(uPrimary);
    c.cS = vividColor(uSecondary);
    c.e = clamp(uEnergy, 0.0, 1.5);
    c.bt = clamp(uBeat * g, 0.0, 1.8);
    c.bs = clamp(uBass * g, 0.0, 1.8);
    c.v = clamp(uVocal * g, 0.0, 1.8);
    c.h = clamp(uHigh * g, 0.0, 1.8);
    c.fx = clamp(uFlux * g, 0.0, 1.8);
    c.dt = clamp(uDt, 0.20, 3.0);
    return c;
}

vec4 specSample(float x) { return texture2D(uSpectrum, vec2(clamp(x, 0.018, 0.982), 0.5)); }

vec4 specSmooth(float x) {
    float cx = clamp(x, 0.018, 0.982);
    return texture2D(uSpectrum, vec2(clamp(cx - 0.022, 0.018, 0.982), 0.5)) * 0.25
         + texture2D(uSpectrum, vec2(cx, 0.5)) * 0.50
         + texture2D(uSpectrum, vec2(clamp(cx + 0.022, 0.018, 0.982), 0.5)) * 0.25;
}

vec2 pToUv(vec2 p, vec2 sc) { return p / sc + vec2(0.5); }
float safeAtan(vec2 p) { return atan(p.y, (abs(p.x) < 0.00001) ? 0.00001 : p.x); }
mat2 rot2(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

vec3 samplePrev(vec2 uv) {
    vec2 e = smoothstep(vec2(0.0), vec2(0.014), uv) * smoothstep(vec2(1.0), vec2(0.986), uv);
    return max(texture2D(uPrevFrame, clamp(uv, 0.001, 0.999)).rgb, vec3(0.0)) * (e.x * e.y);
}

vec3 samplePrevChroma(vec2 uv, vec2 sh) {
    vec2 e = smoothstep(vec2(0.0), vec2(0.016), uv) * smoothstep(vec2(1.0), vec2(0.984), uv);
    if (dot(sh, sh) < 0.00000025) {
        return max(texture2D(uPrevFrame, clamp(uv, 0.001, 0.999)).rgb, vec3(0.0)) * (e.x * e.y);
    }
    float r = texture2D(uPrevFrame, clamp(uv + sh, 0.001, 0.999)).r;
    float g = texture2D(uPrevFrame, clamp(uv, 0.001, 0.999)).g;
    float b = texture2D(uPrevFrame, clamp(uv - sh, 0.001, 0.999)).b;
    return max(vec3(r, g, b), vec3(0.0)) * (e.x * e.y);
}

vec3 hueShift(vec3 col, float a) {
    const vec3 k = vec3(0.57735027);
    float c = cos(a);
    return max(col * c + cross(k, col) * sin(a) + k * dot(k, col) * (1.0 - c), vec3(0.0));
}

float hash21(vec2 p) {
    vec2 h = fract(p * vec2(123.34, 456.21));
    h += dot(h, h + 45.32);
    return fract(h.x * h.y);
}

float starLayer(vec2 p, float dens, float t, float th) {
    vec2 g = p * dens;
    float r = hash21(floor(g));
    vec2 o = vec2(fract(r * 17.3) - 0.5, fract(r * 31.7) - 0.5) * 0.56;
    float tw = 0.55 + 0.45 * sin(t * (2.8 + r * 5.2) + r * TAU);
    return smoothstep(0.10, 0.012, length(fract(g) - 0.5 - o)) * step(th, r) * tw;
}

vec4 blendFb(vec3 prev, vec3 fresh, float baseDec, float gain, float dt) {
    float bd = clamp(baseDec, 0.50, 0.96);
    float tr = (uTrail > 0.001) ? clamp(uTrail, 0.35, 1.40) : 1.0;
    float al = pow(bd, dt / tr);
    float inj = (1.0 - al) / max(1.0 - bd, 0.001);
    return vec4(min(max(prev * al + fresh * gain * inj, vec3(0.0)), vec3(4.5)), 1.0);
}
`;

  const SHADERS = [
    {
      id: 'black_hole',
      name: '✦ Gargantua',
      tag: 'Lente gravitacional + disco Doppler',
      body: `
void main() {
    Ctx c = initCtx();
    float t = mod(uAudioTime * 0.45 + uTime * 0.22, TAU * 64.0), r = length(c.p), ehR = 0.145 + c.bs * 0.022;
    float om = (0.014 + c.bt * 0.016) / (r + 0.16) * c.dt, pull = exp(-(0.008 + c.bt * 0.008) / (r + 0.35) * c.dt);
    vec2 tg = vec2(-c.p.y, c.p.x) / (r + 0.12);
    vec3 prev = samplePrevChroma(pToUv(rot2(-om) * c.p * pull, c.sc), (tg / c.sc) * (0.0012 + c.fx * 0.0020) * c.e);

    vec2 tP = rot2(0.24 + sin(t * 0.2) * 0.08) * c.p;
    float ang = safeAtan(tP), dR = length(vec2(tP.x, tP.y * 3.8));
    vec4 sA = specSmooth(0.05 + (0.5 - 0.5 * cos(ang * 2.0)) * 0.90);
    float sw = sin(dR * 28.0 - t * 4.0 + ang * 3.0 + sA.r * 2.4) * 0.5 + 0.5;
    float dBand = exp(-abs(dR - (0.24 + c.bs * 0.05 + sA.g * 0.09)) * 12.5) * (0.55 + 0.65 * sw);
    float dop = clamp(0.75 + 0.45 * (tP.x / (r + 0.12)), 0.35, 1.45), lR = r - ehR;

    vec3 cHot = vec3(1.0, 0.95, 0.86);
    vec3 dCol = mix(c.cP, mix(c.cS, cHot, 0.45), clamp(sw * 0.7 + sA.b * 0.4, 0.0, 1.0)) * dop;
    float st = starLayer(c.p * (1.0 - 0.022 / (r * r + 0.025)), 16.0, t, 0.87) * (0.4 + c.h * 0.9);
    vec3 fresh = dCol * dBand * (0.65 + sA.r * 0.85)
               + mix(c.cS, cHot, 0.55) * exp(-abs(lR - 0.012) * 58.0) * (0.85 + c.bt * 1.15 + c.fx * 0.55)
               + mix(c.cP, c.cS, 0.5 + 0.5 * sin(ang * 2.0 - t)) * exp(-abs(lR - (0.045 + sA.r * 0.07)) * 16.0) * (0.42 + c.v * 0.55) * (0.45 + sA.b * 0.6)
               + mix(vec3(0.85, 0.92, 1.0), c.cS, 0.3) * st * smoothstep(ehR, ehR + 0.12, r);

    float hM = smoothstep(ehR - 0.008, ehR + 0.010, r);
    float front = smoothstep(0.06, 0.0, abs(tP.y)) * smoothstep(0.045, -0.015, tP.y) * dBand * (1.0 - hM);
    vec4 res = blendFb(prev * hM, fresh * hM, 0.84 + c.e * 0.035, 0.28 + c.e * 0.58, c.dt);
    gl_FragColor = vec4(min(res.rgb + dCol * front * (0.85 + c.bt * 0.65), vec3(4.5)), 1.0);
}`
    },
    {
      id: 'cyber_pulse',
      name: '✦ Pulso Cyber',
      tag: 'Red hexagonal cuántica HDR',
      body: `
float hexDist(vec2 p) { vec2 a = abs(p); return max(a.x * 0.5 + a.y * 0.8660254, a.x); }
void main() {
    Ctx c = initCtx();
    float t = mod(uAudioTime * 0.65 + uTime * 0.25, TAU * 64.0), r = length(c.p);
    float zm = exp(-(0.014 + c.bt * 0.014) * c.dt);
    vec3 prev = samplePrevChroma(pToUv(c.p * zm, c.sc), (c.p / (r + 0.08) / c.sc) * (0.0014 + c.bt * 0.0022 + c.fx * 0.0012) * c.e);

    vec2 hp = rot2(sin(t * 0.14) * 0.12) * c.p * (7.2 - c.bs * 0.6), rep = vec2(1.0, 1.7320508), h = rep * 0.5;
    vec2 ga = mod(hp, rep) - h, gb = mod(hp - h, rep) - h;
    vec2 gv = (dot(ga, ga) < dot(gb, gb)) ? ga : gb, id = hp - gv;
    float edge = 0.5 - hexDist(gv), cR = length(id) * 0.14, rnd = hash21(floor(id * 2.0 + 0.5));
    vec4 sC = specSmooth(clamp(cR * 1.15, 0.03, 0.97));

    float pls = pow(max(sin(cR * 14.0 - t * 4.5 + c.bs * 2.2) * 0.5 + 0.5, 0.0001), 4.0) * (0.45 + c.bt * 0.95 + sC.r * 0.85);
    float fl = step(0.62, fract(rnd + floor(t * 2.0) * 0.37)) * (sC.b * 0.9 + c.h * 0.55);
    vec3 wC = mix(c.cP, c.cS, clamp(cR * 0.9 + 0.25 * sin(t + rnd * TAU), 0.0, 1.0));
    vec3 hot = mix(wC, vec3(1.0, 0.97, 0.95), clamp(0.35 + c.fx * 0.4, 0.0, 0.85));
    vec3 fresh = (hot * smoothstep(0.048, 0.008, edge) * (0.50 + pls * 1.10)
                + wC * exp(-edge * 16.0) * (0.28 + c.v * 0.45 + sC.g * 0.55)
                + mix(c.cS, hueShift(c.cS, 0.9), rnd) * smoothstep(0.06, 0.38, edge) * (pls * 0.42 + fl * 0.35)) * smoothstep(1.15, 0.12, r);
    gl_FragColor = blendFb(prev, fresh, 0.82 + c.e * 0.035, 0.22 + c.e * 0.44, c.dt);
}`
    },
    {
      id: 'liquid_chrome',
      name: '✦ Cromado Líquido',
      tag: 'Mercurio 3D + normales + Fresnel',
      body: `
void main() {
    Ctx c = initCtx();
    float t = mod(uAudioTime * 0.58 + uTime * 0.26, TAU * 64.0), r = length(c.p);
    vec4 sR = specSmooth(clamp(r * 1.4, 0.03, 0.97));

    float a1 = c.p.x * 4.4 + t * 1.35 + c.bs * 1.6, b1 = c.p.y * 4.0 - t * 1.10;
    float a2 = (c.p.x * 0.707 + c.p.y * 0.707) * 7.2 - t * 2.0 + c.v * 1.5;
    float a3 = (c.p.x * 0.6 - c.p.y * 0.8) * 9.6 + t * 1.75;
    vec2 gr = vec2(4.4 * cos(a1) * cos(b1) + 2.77 * cos(a2) - 2.02 * sin(a3),
                  -4.0 * sin(a1) * sin(b1) + 2.77 * cos(a2) + 2.69 * sin(a3)) * (0.28 + c.e * 0.20)
            + (c.p / (r + 0.04)) * (0.9 + sR.r * 2.2 + c.bt * 1.4) * exp(-r * 2.2) * cos(r * 18.0 - t * 3.8 + c.bs * 2.0) * 0.45;

    vec3 N = normalize(vec3(-gr.x, -gr.y, 1.35)), V = vec3(0.0, 0.0, 1.0), R = reflect(-V, N);
    vec3 prev = samplePrevChroma(pToUv(c.p - N.xy * (0.012 + c.bt * 0.010) * c.dt, c.sc), (N.xy / c.sc) * (0.0020 + c.fx * 0.0025) * c.e);

    vec3 L1 = normalize(vec3(cos(t * 0.8), sin(t * 0.65), 0.78)), L2 = normalize(vec3(-sin(t * 0.55), cos(t * 0.9), 0.65));
    float sp1 = pow(max(dot(R, L1), 0.0001), 22.0), sp2 = pow(max(dot(R, L2), 0.0001), 16.0);
    float fr = pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 2.6);
    vec3 cIr = hueShift(mix(c.cP, c.cS, 0.5), dot(N.xy, vec2(2.4, -1.8)) + t * 0.4);
    vec3 met = mix(c.cP * 0.35, c.cS * 0.55, 0.5 + 0.5 * sin(R.x * 5.0 + R.y * 4.0 + t)) * (0.35 + 0.65 * max(dot(N, L1), 0.0))
             + cIr * fr * (0.85 + c.v * 0.75 + sR.b * 0.55)
             + mix(c.cP, vec3(1.0, 0.98, 0.95), 0.65) * sp1 * (0.95 + c.bt * 1.15)
             + mix(c.cS, vec3(1.0), 0.55) * sp2 * (0.70 + c.h * 0.95 + c.fx * 0.55);
    gl_FragColor = blendFb(prev, met, 0.75 + c.e * 0.045, 0.26 + c.e * 0.46, c.dt);
}`
    },
    {
      id: 'synth_horizon',
      name: '✦ Horizonte Synth',
      tag: 'Rejilla Outrun analítica + 2×FFT',
      body: `
float gridInt(float x, float w) { float fl = floor(x); return w * fl + min(x - fl, w); }
float fGrid(float u, float du, float w) {
    float uc = u + 0.5 * w, fw = max(du, 0.0001) * 1.30;
    return clamp((gridInt(uc + 0.5 * fw, w) - gridInt(uc - 0.5 * fw, w)) / fw, 0.0, 1.0);
}
void main() {
    Ctx c = initCtx();
    float px = 1.0 / max(min(uResolution.x, uResolution.y), 1.0), t = mod(uTime, TAU * 64.0), hor = 0.02;
    vec3 prev = samplePrev(vUv + vec2(0.0, (0.0028 + c.bt * 0.0020) * smoothstep(hor, hor - 0.09, c.p.y) * c.dt));
    vec3 fresh = vec3(0.0);
    float flM = smoothstep(hor + px * 1.5, hor - px * 1.5, c.p.y), skM = 1.0 - flM;

    if (flM > 0.001) {
        float z = 1.05 / max(hor - c.p.y, 0.014), fx = 2.35, fz = 0.82;
        float ph = fract((uAudioTime * 1.45 + uTime * 0.55) * fz);
        float gr = max(fGrid(c.p.x * z * fx, z * px * fx, 0.036), fGrid(z * fz - ph, (z * z / 1.05) * px * fz, 0.036));
        float df = exp(-z * 0.068);
        vec3 fc = mix(c.cS, c.cP, clamp(df, 0.0, 1.0)) * gr * df * (0.85 + c.bt * 0.72 + c.fx * 0.34);
        fc += mix(c.cP, vec3(1.0, 0.85, 0.55), 0.45) * exp(-abs(c.p.x) * (6.5 + z * 0.25)) * exp(-z * 0.10) * (0.15 + c.bt * 0.14);
        fresh += (fc + c.cP * 0.14 * exp(-abs(c.p.y - hor) * 18.0)) * flM;
    }
    if (skM > 0.001) {
        vec3 sc = mix(c.cP * 0.10, c.cS * 0.04, clamp((c.p.y - hor) * 2.2, 0.0, 1.0));
        sc += mix(vec3(0.85, 0.92, 1.0), c.cS, 0.35) * starLayer(c.p, 26.0, t, 0.86) * smoothstep(hor + 0.05, hor + 0.28, c.p.y) * (0.35 + c.h * 0.85);
        vec2 sPos = vec2(0.0, 0.22);
        float sR = 0.165 + c.bt * 0.028, sd = length(c.p - sPos), sly = clamp((sPos.y - c.p.y) / max(sR, 0.001), 0.0, 1.0);
        float cutW = mix(-0.85, 0.55, sly * sly);
        float str = (c.p.y < sPos.y + 0.015) ? smoothstep(cutW - 0.18, cutW + 0.18, sin((c.p.y - hor) * 78.0 - t * 2.0)) : 1.0;
        sc += mix(c.cP, vec3(1.0, 0.90, 0.52), clamp((c.p.y - hor) * 2.5, 0.0, 1.0)) * smoothstep(sR + px * 2.0, sR - px * 2.0, sd) * str * 1.35;
        sc += c.cP * exp(-sd * 4.2) * (0.38 + c.bt * 0.44 + c.fx * 0.22);

        vec4 sM = specSmooth(abs(vUv.x - 0.5) * 1.88);
        float bH = hor + 0.032 + sM.a * (0.20 + c.bs * 0.08), fH = hor + 0.018 + mix(sM.r, sM.g, 0.35) * (0.16 + c.bs * 0.08);
        sc = mix(sc, sc * 0.42 + c.cP * 0.10, smoothstep(bH + px * 2.0, bH - px * 2.0, c.p.y) * 0.75);
        sc += mix(c.cP, c.cS, 0.5) * exp(-abs(c.p.y - bH) * 65.0) * (0.35 + c.h * 0.45);
        sc = mix(sc, sc * 0.14 + c.cS * 0.15 * smoothstep(hor, max(fH, hor + 0.001), c.p.y), smoothstep(fH + px * 2.0, fH - px * 2.0, c.p.y));
        sc += mix(c.cS, vec3(1.0), 0.38 + sM.b * 0.35) * exp(-abs(c.p.y - fH) * 52.0) * (0.85 + c.h * 0.68);
        fresh += sc * skM;
    }
    fresh += mix(c.cP, vec3(1.0), 0.48) * exp(-abs(c.p.y - hor) * 56.0) * (0.82 + c.bt * 0.68 + c.fx * 0.32);
    gl_FragColor = blendFb(prev, fresh, 0.72, 0.34 + c.e * 0.66, c.dt);
}`
    },
    {
      id: 'solar_corona',
      name: '✦ Corona Solar',
      tag: 'Eclipse 360° + viento solar FFT',
      body: `
void main() {
    Ctx c = initCtx();
    float t = mod(uAudioTime * 0.52 + uTime * 0.26, TAU * 64.0), r = length(c.p), ang = safeAtan(c.p);
    float wZ = exp(-(0.016 + c.bt * 0.016 + c.bs * 0.008) * c.dt);
    vec3 prev = samplePrevChroma(pToUv(rot2(0.0035 * c.dt) * c.p * wZ, c.sc), (c.p / (r + 0.08) / c.sc) * (0.0014 + c.bt * 0.0022) * c.e);

    vec4 sA = specSmooth(0.03 + (abs(ang) / PI) * 0.94);
    float fN = sin(ang * 8.0 - t * 2.2) * 0.5 + 0.5 + 0.45 * cos(ang * 17.0 + t * 3.1 - r * 12.0) + 0.25 * sin(ang * 29.0 - t * 4.5);
    float sR = 0.205 + c.bt * 0.028 + c.bs * 0.018;
    float rch = sR + 0.035 + (sA.r * 0.145 + sA.b * 0.075) * (0.55 + 0.45 * fN);

    float rim = exp(-abs(r - sR) * 44.0) * (0.85 + c.bt * 0.95 + c.v * 0.45);
    float flm = smoothstep(rch + 0.055, sR - 0.01, r) * smoothstep(sR - 0.018, sR + 0.012, r);
    float rys = pow(max(0.5 + 0.5 * sin(ang * 14.0 + sin(r * 10.0 - t * 2.0) * 1.4), 0.0001), 3.0);
    float cGl = exp(-max(r - sR, 0.0) * max(7.5 - c.bs * 2.2, 3.0)) * (0.35 + rys * 0.65);
    float shR = sR + fract(uAudioTime * 0.45) * 0.34;
    float shk = exp(-abs(r - shR) * 34.0) * (1.0 - smoothstep(sR, sR + 0.34, shR)) * (c.bt * 0.85 + c.fx * 0.45);

    float inM = smoothstep(sR - 0.016, sR + 0.006, r);
    vec3 fCol = mix(c.cP, mix(c.cS, vec3(1.0, 0.94, 0.78), 0.55), clamp((r - sR) * 4.5 + sA.b * 0.4, 0.0, 1.0));
    vec3 fresh = mix(c.cS, vec3(1.0, 0.96, 0.88), 0.60 + c.fx * 0.25) * rim
               + fCol * flm * (0.55 + sA.r * 0.95 + c.h * 0.40) * (0.65 + 0.35 * rys)
               + mix(c.cP, hueShift(c.cP, 0.65), 0.4) * cGl * (0.32 + sA.g * 0.55) * inM
               + mix(c.cS, vec3(1.0), 0.45) * shk;
    gl_FragColor = blendFb(prev * mix(0.28, 1.0, inM), fresh, 0.84 + c.e * 0.035, 0.26 + c.e * 0.56, c.dt);
}`
    },
    {
      id: 'laser_stage',
      name: '✦ Escenario Láser',
      tag: '6 haces volumétricos + barras LED',
      body: `
void main() {
    Ctx c = initCtx();
    float t = mod(uAudioTime * 0.75 + uTime * 0.32, TAU * 64.0);
    vec3 prev = samplePrev(pToUv(c.p - vec2(sin(c.p.y * 3.5 + t * 0.6) * 0.0014, 0.0024) * c.dt, c.sc));
    vec3 cA = hueShift(c.cP, 1.1), stg = vec3(0.0);
    float topY = c.sc.y * 0.52, halfX = c.sc.x * 0.46;
    float haze = 0.62 + 0.38 * sin(c.p.x * 3.6 + t * 0.9) * cos(c.p.y * 3.2 - t * 0.7);

    for (int i = 0; i < 6; i++) {
        float fi = float(i), ni = fi / 5.0;
        vec2 rel = c.p - vec2(mix(-halfX, halfX, ni), topY);
        float sw = -PI * 0.5 + sin(t * (0.95 + mod(fi, 3.0) * 0.28) + fi * 1.15) * (0.58 + c.bs * 0.14);
        vec2 dir = vec2(cos(sw), sin(sw));
        float pr = dot(rel, dir), pp = abs(rel.x * dir.y - rel.y * dir.x), cw = 0.006 + max(pr, 0.0) * (0.022 + c.v * 0.012);
        vec4 b = specSample(0.06 + ni * 0.88);
        vec3 lC = mix(mix(c.cP, c.cS, ni), cA, step(0.65, b.b) * 0.5);
        float fwd = smoothstep(-0.02, 0.08, pr) * exp(-length(rel) * 0.75);
        stg += (mix(lC, vec3(1.0), 0.55) * exp(-pp / max(cw * 0.32, 0.002)) + lC * exp(-pp / max(cw * 1.9, 0.006)) * 0.55 * haze)
             * fwd * (0.24 + b.r * 0.85 + b.b * 0.45 + c.bt * 0.35);
    }
    vec4 sB = specSample(vUv.x);
    float bB = -c.sc.y * 0.48, bH = bB + (0.04 + sB.r * 0.36 + sB.a * 0.08) * c.sc.y;
    float inB = smoothstep(bH + 0.015, bH - 0.015, c.p.y) * smoothstep(bB - 0.01, bB + 0.02, c.p.y);
    float gap = 1.0 - smoothstep(0.30, 0.44, abs(fract(vUv.x * 28.0) - 0.5)) * 0.72;
    stg += mix(c.cS, c.cP, clamp((c.p.y - bB) * 2.5, 0.0, 1.0)) * inB * gap * (0.75 + 0.25 * sin(c.p.y * 120.0)) * (0.28 + sB.r * 0.45);
    float strb = pow(max(c.bt * 0.7 + c.fx * 0.5, 0.0001), 2.5) * exp(-length(vec2(abs(c.p.x) - halfX * 0.7, c.p.y - topY * 0.9)) * 4.5);
    stg += vec3(1.0, 0.96, 0.92) * strb * (0.45 + c.h * 0.55);
    gl_FragColor = blendFb(prev, stg, 0.80 + c.e * 0.04, 0.28 + c.e * 0.56, c.dt);
}`
    },
    {
      id: 'kaleido_mandala',
      name: '✦ Caleidoscopio',
      tag: 'Mandala MilkDrop 8 pliegues',
      body: `
void main() {
    Ctx c = initCtx();
    float r = length(c.p), spin = (0.010 + c.bt * 0.015 + c.fx * 0.0055) * c.dt, zoom = exp(-(0.015 + c.bt * 0.013) * c.dt);
    vec2 tg = vec2(-c.p.y, c.p.x) / (r + 0.10);
    vec3 prev = samplePrevChroma(pToUv(rot2(spin) * c.p * zoom, c.sc), (tg / c.sc) * (0.0014 + c.bt * 0.0024 + c.fx * 0.0014) * c.e);

    float seg = PI * 0.25, ang = abs(mod(safeAtan(c.p) + mod(uAudioTime * 0.16 + uTime * 0.08, TAU), seg) - seg * 0.5);
    vec2 kp = vec2(cos(ang), sin(ang)) * r, fp = rot2(0.45 + c.v * 0.18) * abs(kp * 1.45 - vec2(0.18, 0.08));
    float t = mod(uAudioTime * 0.52 + uTime * 0.25, TAU * 64.0), rM = smoothstep(0.88, 0.06, r);
    vec4 sR = specSmooth(clamp(r * 1.55, 0.02, 0.98));

    float pet = exp(-abs(sin(kp.x * 14.0 - t * 2.2 + c.bs * 2.8) * cos(kp.y * 14.0 + t * 1.7)) * max(5.5 - c.v * 1.6, 1.8));
    float fil = exp(-abs(sin(fp.x * 18.0 + t * 1.9) * cos(fp.y * 18.0 - t * 1.4)) * 8.5) * (0.35 + c.h * 0.65);
    vec3 cA = hueShift(c.cP, 0.95 + sin(t * 0.35) * 0.4);
    vec3 fresh = mix(c.cP, c.cS, 0.5 + 0.5 * sin(r * 9.5 - t)) * pet * (0.28 + sR.r * 0.62 + sR.b * 0.26) * rM
               + cA * fil * (0.20 + c.h * 0.48) * rM
               + mix(c.cS, vec3(1.0, 0.96, 0.98), clamp(0.30 + c.fx * 0.24, 0.0, 0.85)) * exp(-abs(r - (0.14 + sR.g * 0.20 + c.bt * 0.06)) * 26.0) * (0.36 + c.bt * 0.52 + c.fx * 0.26)
               + mix(cA, vec3(1.0), 0.25) * exp(-abs(r - (0.28 + sR.a * 0.16 + c.fx * 0.05)) * 30.0) * (0.22 + sR.b * 0.55 + c.h * 0.30)
               + mix(c.cP, vec3(1.0), 0.40) * exp(-r * 12.0) * (0.20 + c.bt * 0.45);
    gl_FragColor = blendFb(prev, fresh, 0.81 + c.e * 0.03, 0.14 + c.e * 0.26, c.dt);
}`
    },
    {
      id: 'fluid_ink',
      name: '✦ Tinta Líquida',
      tag: 'Curl-2D incompresible (div=0) + RK2',
      body: `
vec2 curlF(vec2 p, float t, float bs, float v) {
    float a = p.x * 2.6 - t * 0.80 + bs * 1.15, b = p.y * 2.8 + t * 1.05 + v * 1.35;
    return (vec2(-2.8 * sin(a) * sin(b), -2.6 * cos(a) * cos(b))
          + vec2(1.71, -1.89) * cos(p.x * 4.2 + p.y * 3.8 - t * 1.30)
          + vec2(1.61, 1.225) * sin(p.x * 3.5 - p.y * 4.6 + t * 0.95)) * 0.34;
}
void main() {
    Ctx c = initCtx();
    float t = mod(uAudioTime * 0.34 + uTime * 0.14, TAU * 64.0);
    float spd = (0.0044 + c.bt * 0.0052 + c.fx * 0.0022) * max(c.e, 0.16) * c.dt;
    vec2 v0 = curlF(c.p, t, c.bs, c.v), vM = curlF(c.p - v0 * (spd * 0.5), t, c.bs, c.v);
    float rZ = exp(-(0.0062 + c.bt * 0.0085) * c.dt);
    vec3 prev = samplePrevChroma(pToUv(c.p * rZ - vM * spd, c.sc), (vM / c.sc) * (0.0011 + c.fx * 0.0018 + c.bt * 0.0010) * c.e);
    vec3 cA = hueShift(mix(c.cP, c.cS, 0.5), 0.75 + sin(t * 0.4) * 0.35), ink = vec3(0.0);

    for (int i = 0; i < 4; i++) {
        float fi = float(i), ang = t * (0.82 + fi * 0.31) + fi * 1.5708;
        vec2 orb = vec2(cos(ang), sin(ang * 1.25)) * (0.13 + 0.11 * sin(t * 1.05 + fi * 1.6) + c.bs * 0.075);
        vec4 b = specSample(0.08 + fi * 0.26);
        float glow = (0.011 + b.r * 0.028 + b.b * 0.018 + c.bt * 0.016) / (dot(c.p - orb, c.p - orb) + 0.011);
        vec3 baseT = mix(c.cP, c.cS, clamp(fi * 0.42 + 0.18 * sin(t + fi), 0.0, 1.0));
        ink += mix(baseT, mix(c.cS, cA, 0.65), step(2.5, fi)) * glow * 0.095;
    }
    vec4 sM = specSmooth(vUv.x);
    float wY = (sM.r - 0.30) * 0.26 * sin(c.p.x * 10.5 + t * 2.3) + (sM.g - 0.25) * 0.08 * cos(c.p.x * 5.2 - t * 1.5);
    float rib = exp(-abs(c.p.y - wY) * max(24.0 - c.v * 7.5, 6.0));
    ink += mix(c.cS, mix(cA, vec3(1.0, 0.96, 0.92), 0.55), clamp(0.32 + c.fx * 0.30, 0.0, 0.9))
         * rib * (0.16 + c.v * 0.32 + c.h * 0.20 + sM.b * 0.26);
    gl_FragColor = blendFb(prev, ink, 0.85 + c.e * 0.025, 0.18 + c.e * 0.40, c.dt);
}`
    },
    {
      id: 'plasma_nebula',
      name: '✦ Nebulosa Plasma',
      tag: 'Domain-warping 3 capas + estrellas',
      body: `
void main() {
    Ctx c = initCtx();
    float t = mod(uAudioTime * 0.38 + uTime * 0.18, TAU * 64.0), r = length(c.p);
    float spin = (0.0048 + c.bt * 0.0085 + c.fx * 0.0032) * (0.65 + 0.35 * sin(mod(uTime * 0.16, TAU))) * c.dt;
    float zoom = exp(-(0.012 + c.bt * 0.011) * c.dt);
    vec3 prev = samplePrevChroma(pToUv(rot2(spin) * c.p * zoom, c.sc), (c.p / (r + 0.08) / c.sc) * (0.0014 + c.bt * 0.0024 + c.fx * 0.0012) * c.e);

    vec2 q = c.p * 2.45;
    q += vec2(sin(q.y * 1.9 + t), cos(q.x * 1.7 - t * 0.8)) * (0.52 + c.v * 0.42);
    q += vec2(cos(q.y * 2.5 - t * 1.2), sin(q.x * 2.3 + t * 1.1)) * (0.34 + c.bs * 0.36);
    float n1 = sin(q.x * 2.1 + q.y * 1.6 + t) * 0.5 + 0.5;
    float n2 = cos(length(q) * 2.3 - t * 1.45 + c.bt * 1.65) * 0.5 + 0.5;
    float pl = pow(max(n1 * n2, 0.0001), 1.55) * (1.0 + 0.18 * sin(q.x * 3.8 - q.y * 3.1 + t * 1.4));

    vec4 sR = specSmooth(clamp(r * 1.35, 0.02, 0.98));
    float ring = exp(-abs(r - (0.18 + c.bs * 0.14 + sR.g * 0.11)) * 20.0);
    float spk = starLayer(rot2(t * 0.07) * c.p, 18.0, t, 0.84) * (0.25 + c.h * 1.15 + c.fx * 0.85);
    vec3 bCol = mix(c.cP, c.cS, n2), hCol = mix(mix(bCol, hueShift(c.cS, 0.85), 0.35), vec3(1.0, 0.94, 0.98), clamp(c.h * 0.45 + c.fx * 0.35, 0.0, 0.85));
    vec3 fresh = bCol * pl * (0.44 + c.bs * 0.56) + hCol * ring * (0.30 + c.bt * 0.54 + sR.b * 0.34) + hCol * spk * (0.45 + pl * 0.95);
    gl_FragColor = blendFb(prev, fresh, 0.845 + c.e * 0.028, 0.19 + c.e * 0.38, c.dt);
}`
    },
    {
      id: 'hyper_tunnel',
      name: '✦ Túnel 3D',
      tag: 'Túnel sin costuras + sway Lissajous',
      body: `
void main() {
    Ctx c = initCtx();
    float tS = mod(uTime * 0.45, TAU * 64.0), tG = mod(uAudioTime * 0.55 + uTime * 0.22, TAU * 64.0);
    vec2 van = vec2(sin(tG * 0.9), cos(tG * 1.25)) * (0.042 + c.bs * 0.025), tp = c.p - van;
    float tZ = exp(-(0.024 + c.bt * 0.018 + c.fx * 0.008) * c.dt);
    vec3 prev = samplePrevChroma(pToUv(van + tp * tZ, c.sc), (tp / (length(tp) + 0.12) / c.sc) * (0.0018 + c.bt * 0.0032 + c.fx * 0.0016) * c.e);

    float r = max(length(tp), 0.022), ang = safeAtan(tp), depth = 0.52 / r;
    vec4 sA = specSmooth(0.04 + (0.5 - 0.5 * cos(ang * 2.0)) * 0.92);
    float tw = ang + depth * 0.22 * sin(tS) + mod(uTime * 0.28, TAU);
    float tr = depth * 0.5 - fract(uAudioTime * 0.72 + uTime * 0.28);

    float rings = pow(max(abs(sin(tr * TAU)), 0.0001), 6.0) * smoothstep(0.025, 0.14, r);
    float ribs = pow(max(abs(sin(tw * 6.0)), 0.0001), 8.0);
    float warp = pow(max(abs(sin(tw * 12.0 + sA.b * 1.5)), 0.0001), 16.0) * (0.35 + c.h * 0.85);
    float fade = smoothstep(0.028, 0.26, r) * (1.0 - smoothstep(0.55, 1.15, r) * 0.30);

    vec3 rCol = mix(c.cP, c.cS, 0.5 + 0.5 * sin(tr * 2.2));
    vec3 core = mix(rCol, vec3(1.0, 0.97, 0.95), 0.35 + c.fx * 0.22) * exp(-r * 9.5) * (0.26 + c.bt * 0.48 + c.fx * 0.28);
    vec3 fresh = (rCol * rings * (0.42 + sA.r * 0.92 + sA.b * 0.42) + c.cS * ribs * (0.24 + c.h * 0.58) + hueShift(c.cP, 1.05) * warp * 0.32) * fade + core;
    gl_FragColor = blendFb(prev, fresh, 0.80 + c.e * 0.035, 0.14 + c.e * 0.28, c.dt);
}`
    },
    {
      id: 'aurora_silk',
      name: '✦ Aurora Seda',
      tag: 'Cortinas boreales asimétricas',
      body: `
void main() {
    Ctx c = initCtx();
    float t = mod(uAudioTime * 0.34 + uTime * 0.22, TAU * 64.0);
    vec3 prev = samplePrev(pToUv(c.p - vec2(sin(c.p.y * 4.8 + t * 0.9) * 0.0020, 0.0036 + c.v * 0.0026) * c.dt, c.sc));
    vec3 cA = hueShift(c.cS, 0.65), aur = vec3(0.0);
    vec4 sX = specSmooth(0.06 + vUv.x * 0.88);
    float ySpr = mix(1.0, c.sc.y, 0.52);

    for (int i = 0; i < 4; i++) {
        float fi = float(i), fr = 2.4 + fi * 1.05;
        float cur = (-0.25 + fi * 0.155) * ySpr + 0.13 * sin(c.p.x * fr + t * (0.85 + fi * 0.24) + fi * 1.45)
                  + 0.065 * cos(c.p.x * (fr * 1.75) - t * 1.25) + (sX.g - 0.24) * (0.18 + c.v * 0.14);
        float dy = c.p.y - cur;
        float ct = (dy < 0.0) ? exp(dy * max(22.0 - c.bt * 4.0, 10.0))
                              : exp(-dy * max((5.2 - c.v * 1.1 - c.bt * 0.8) / max(ySpr, 1.0), 2.0));
        float ry = (0.68 + 0.32 * sin(c.p.x * (18.0 + fi * 4.5) - t * 2.6 + fi * 2.1) * cos(c.p.x * 9.0 + t * 1.3 - fi))
                 * (0.80 + 0.20 * sin(c.p.x * 34.0 + t * 4.2 + dy * 4.0));
        vec3 tn = mix(mix(c.cP, c.cS, clamp(dy * 2.6 + fi * 0.25, 0.0, 1.0)), cA, clamp(dy * 1.6, 0.0, 0.55) * (0.35 + c.h * 0.65));
        aur += tn * ct * ry * (0.22 + sX.r * 0.38 + sX.b * 0.20 + c.bt * 0.22 + c.fx * 0.12);
    }
    gl_FragColor = blendFb(prev, aur, 0.84 + c.e * 0.025, 0.16 + c.e * 0.34, c.dt);
}`
    },
    {
      id: 'quantum_wave',
      name: '✦ Onda Cuántica',
      tag: '5 cintas de seda 3D + nodos HDR',
      body: `
void main() {
    Ctx c = initCtx();
    float t = mod(uAudioTime * 0.70 + uTime * 0.30, TAU * 64.0), zZ = exp(-(0.008 + c.bt * 0.008) * c.dt);
    vec3 prev = samplePrevChroma(pToUv(vec2(c.p.x, c.p.y * zZ), c.sc), vec2(0.0, (0.0014 + c.fx * 0.0018) / c.sc.y) * c.e);

    vec3 cA = hueShift(c.cP, 0.85), wv = vec3(0.0);
    float xN = c.p.x / max(c.sc.x * 0.5, 0.5), env = exp(-xN * xN * 2.1);
    vec4 sX = specSmooth(0.04 + vUv.x * 0.92);

    for (int i = 0; i < 5; i++) {
        float fi = float(i), lyr = fi / 4.0, fr = 3.2 + fi * 1.45, sp = 1.6 + fi * 0.38;
        float amp = (0.09 + sX.r * 0.16 + c.bs * 0.07 + c.v * 0.06) * env * (1.0 - abs(lyr - 0.5) * 0.45);
        float yW = amp * sin(c.p.x * fr + t * sp + fi * 1.25) + amp * 0.42 * cos(c.p.x * (fr * 1.9) - t * (sp * 0.85) + sX.g * 2.5);
        float d = abs(c.p.y - yW), sh = max(56.0 - fi * 6.0 - c.bt * 12.0, 16.0);
        float nd = pow(max(abs(cos(c.p.x * fr + t * sp + fi * 1.25)), 0.0001), 10.0) * (c.h * 0.75 + sX.b * 0.85);
        vec3 wC = mix(mix(c.cP, c.cS, lyr), cA, clamp(nd * 0.7, 0.0, 0.7));
        wv += mix(wC, vec3(1.0, 0.97, 0.98), 0.52) * exp(-d * sh) * (0.45 + c.bt * 0.48 + nd * 0.85)
            + wC * exp(-d * (sh * 0.34)) * (0.11 + sX.r * 0.22 + c.v * 0.16);
    }
    wv += mix(c.cS, vec3(1.0), 0.45) * exp(-abs(c.p.y) * 95.0) * env * (0.10 + c.bt * 0.32 + c.fx * 0.22);
    gl_FragColor = blendFb(prev, wv, 0.81 + c.e * 0.03, 0.13 + c.e * 0.25, c.dt);
}`
    }
  ];

  const PALETTES = [
    { name: 'Cian Obsidiana', primary: [0.22, 0.74, 0.97], secondary: [0.66, 0.33, 0.97] },
    { name: 'Fuego Gargantua', primary: [0.98, 0.55, 0.18], secondary: [0.96, 0.82, 0.32] },
    { name: 'Esmeralda Cyber', primary: [0.16, 0.88, 0.58], secondary: [0.22, 0.72, 0.98] },
    { name: 'Synthwave 84', primary: [0.96, 0.26, 0.62], secondary: [0.22, 0.82, 0.98] },
    { name: 'Ámbar Vinilo', primary: [0.94, 0.64, 0.18], secondary: [0.88, 0.28, 0.42] },
    { name: 'Aurora Nórdica', primary: [0.24, 0.94, 0.72], secondary: [0.58, 0.38, 0.98] }
  ];

  const PRESETS = {
    subtle: { exposure: 0.68, reactivity: 0.72, trail: 0.78, speed: 0.75 },
    studio: { exposure: 1.00, reactivity: 1.00, trail: 1.00, speed: 1.00 },
    rave: { exposure: 1.38, reactivity: 1.42, trail: 1.16, speed: 1.25 },
    supernova: { exposure: 1.92, reactivity: 1.78, trail: 1.28, speed: 1.42 }
  };

  function expFactor(dt, rate) {
    return 1.0 - Math.exp(-dt * rate);
  }

  // Sintetizador WebAudio ligero (0 archivos externos) para probar los 12 shaders con música real
  class SynthBeatDriver {
    constructor() {
      this.ctx = null;
      this.analyser = null;
      this.freqData = null;
      this.timer = null;
      this.step = 0;
      this.active = false;
    }

    start() {
      if (this.active) return true;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 1024;
      this.analyser.smoothingTimeConstant = 0.72;
      this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

      this.master = this.ctx.createGain();
      this.master.gain.value = 0.24;
      this.master.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);

      this.active = true;
      this.step = 0;
      const bpm = 122;
      const stepMs = (60 / bpm / 4) * 1000;
      this.playStep();
      this.timer = window.setInterval(() => this.playStep(), stepMs);
      return true;
    }

    stop() {
      this.active = false;
      if (this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
      if (this.ctx) {
        this.ctx.close().catch(() => {});
        this.ctx = null;
        this.analyser = null;
      }
    }

    playStep() {
      if (!this.ctx || !this.active) return;
      const now = this.ctx.currentTime;
      const s = this.step % 16;
      const bar = Math.floor(this.step / 16) % 4;
      this.step++;

      // Bombo 4-on-the-floor
      if (s % 4 === 0) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(145, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
        g.gain.setValueAtTime(0.95, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        osc.connect(g);
        g.connect(this.master);
        osc.start(now);
        osc.stop(now + 0.25);
      }

      // Bajo cálido tipo synthwave
      const bassRoots = [55.0, 48.99, 65.41, 61.74]; // A1, G1, C2, B1
      if (s % 2 === 0) {
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        const f = bassRoots[bar] * (s % 4 === 2 ? 2.0 : 1.0);
        osc.frequency.setValueAtTime(f, now);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(520, now);
        filter.frequency.exponentialRampToValueAtTime(140, now + 0.18);
        g.gain.setValueAtTime(0.26, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
        osc.connect(filter);
        filter.connect(g);
        g.connect(this.master);
        osc.start(now);
        osc.stop(now + 0.20);
      }

      // Arpegio melódico en banda vocal/media
      const arpNotes = [
        [220, 261.63, 329.63, 440],
        [196, 246.94, 293.66, 392],
        [261.63, 329.63, 392, 523.25],
        [246.94, 293.66, 369.99, 493.88]
      ][bar];
      if (s % 2 === 1) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(arpNotes[(s >> 1) % 4], now);
        g.gain.setValueAtTime(0.18, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.connect(g);
        g.connect(this.master);
        osc.start(now);
        osc.stop(now + 0.23);
      }

      // Hi-hat en contratiempo
      if (s % 2 === 1) {
        const bufSize = Math.floor(this.ctx.sampleRate * 0.045);
        const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.25));
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 6800;
        const g = this.ctx.createGain();
        g.gain.value = (s % 4 === 2) ? 0.22 : 0.14;
        src.connect(hp);
        hp.connect(g);
        g.connect(this.master);
        src.start(now);
      }
    }

    sampleInto(out28) {
      if (!this.active || !this.analyser) return null;
      this.analyser.getByteFrequencyData(this.freqData);
      const bins = this.freqData.length;
      for (let i = 0; i < 28; i++) {
        const f0 = Math.floor(Math.pow(bins, i / 28));
        const f1 = Math.max(f0 + 1, Math.floor(Math.pow(bins, (i + 1) / 28)));
        let peak = 0;
        for (let b = f0; b < Math.min(f1, bins); b++) {
          const v = this.freqData[b] / 255;
          if (v > peak) peak = v;
        }
        out28[i] = Math.min(1, peak * (1.0 + i * 0.018));
      }
      const bass = (out28[0] + out28[1] + out28[2] + out28[3]) * 0.25;
      const vocal = (out28[7] + out28[9] + out28[11] + out28[13]) * 0.25;
      const high = (out28[20] + out28[22] + out28[24] + out28[26]) * 0.25;
      const beat = Math.min(1, bass * 1.25);
      return { beat, bass, vocal, high };
    }
  }

  class SinestesiaWebGLStudio {
    constructor(canvas) {
      this.canvas = canvas;
      const glOpts = {
        alpha: false,
        depth: false,
        stencil: false,
        antialias: false,
        preserveDrawingBuffer: false,
        powerPreference: 'high-performance'
      };
      this.gl = canvas.getContext('webgl', glOpts)
        || canvas.getContext('experimental-webgl', glOpts)
        || canvas.getContext('webgl2', glOpts);
      this.ctx2d = null;
      this.mode = 'none';
      this.contextLost = false;

      if (this.gl) {
        this.mode = 'webgl';
      } else {
        this.ctx2d = canvas.getContext('2d', { alpha: false }) || canvas.getContext('2d');
        if (this.ctx2d) {
          this.mode = '2d';
        }
      }

      if (this.mode === 'none') {
        this.supported = false;
        return;
      }
      this.supported = true;

      this.shaderIdx = 0;
      this.paletteIdx = 1; // Fuego Gargantua
      this.tuning = { ...PRESETS.studio };
      this.curP = [...PALETTES[this.paletteIdx].primary];
      this.curS = [...PALETTES[this.paletteIdx].secondary];
      this.targetP = [...this.curP];
      this.targetS = [...this.curS];

      this.timeSec = 0;
      this.audioTimeSec = 0;
      this.smoothBeat = 0;
      this.smoothBass = 0;
      this.smoothVocal = 0;
      this.smoothHigh = 0;
      this.smoothFlux = 0;
      this.barsFast = new Float32Array(28);
      this.barsSlow = new Float32Array(28);
      this.barsPeak = new Float32Array(28);
      this.rawBars = new Float32Array(28);
      this.specBytes = new Uint8Array(28 * 4);

      this.readIdx = 0;
      this.writeIdx = 1;
      this.spareIdx = 2;
      this.hasRendered = false;
      this.transition = 1.0;

      this.programs = new Map();
      this.visible = true;
      this.paused = false;
      this.reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.synth = new SynthBeatDriver();
      this.fpsEma = 60;
      this.fboW = 0;
      this.fboH = 0;
      this.isHdr16F = false;

      if (this.mode === 'webgl') {
        this.initGL();
        canvas.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          this.contextLost = true;
        });
        canvas.addEventListener('webglcontextrestored', () => {
          this.contextLost = false;
          this.programs.clear();
          this.fboW = 0;
          this.fboH = 0;
          this.initGL();
          this.resize();
        });
      }
      this.resize();
      this.lastTs = performance.now();
      this.raf = requestAnimationFrame((ts) => this.loop(ts));
    }

    initGL() {
      const gl = this.gl;
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.STENCIL_TEST);
      gl.disable(gl.CULL_FACE);
      gl.disable(gl.BLEND);
      gl.disable(gl.DITHER);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.clearColor(0.015, 0.018, 0.03, 1.0);

      // Half-float HDR FBO si la GPU/navegador lo soporta, con fallback automático a RGBA8
      const extHalf = gl.getExtension('OES_texture_half_float');
      const extHalfLin = gl.getExtension('OES_texture_half_float_linear');
      this.halfFloatType = (extHalf && extHalfLin) ? extHalf.HALF_FLOAT_OES : null;

      this.vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

      this.presentProg = this.link(VERTEX_SRC, PRESENT_SRC);
      this.presentLoc = {
        aPos: gl.getAttribLocation(this.presentProg, 'aPos'),
        uTexture: gl.getUniformLocation(this.presentProg, 'uTexture'),
        uOpacity: gl.getUniformLocation(this.presentProg, 'uOpacity'),
        uExposure: gl.getUniformLocation(this.presentProg, 'uExposure')
      };

      this.specTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.specTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 28, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.specBytes);

      this.fbos = [null, null, null];
      this.fboTexs = [null, null, null];
      this.fboW = 0;
      this.fboH = 0;
    }

    compile(type, src) {
      const gl = this.gl;
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.error('GLSL compile error:', gl.getShaderInfoLog(sh));
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    }

    link(vsSrc, fsSrc) {
      const gl = this.gl;
      const vs = this.compile(gl.VERTEX_SHADER, vsSrc);
      const fs = this.compile(gl.FRAGMENT_SHADER, fsSrc);
      if (!vs || !fs) return null;
      const p = gl.createProgram();
      gl.attachShader(p, vs);
      gl.attachShader(p, fs);
      gl.linkProgram(p);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        console.error('GLSL link error:', gl.getProgramInfoLog(p));
        gl.deleteProgram(p);
        return null;
      }
      return p;
    }

    getProgram(idx) {
      if (this.programs.has(idx)) return this.programs.get(idx);
      const gl = this.gl;
      const p = this.link(VERTEX_SRC, HEADER_SRC + SHADERS[idx].body);
      if (!p) return null;
      const h = {
        program: p,
        aPos: gl.getAttribLocation(p, 'aPos'),
        uPrevFrame: gl.getUniformLocation(p, 'uPrevFrame'),
        uSpectrum: gl.getUniformLocation(p, 'uSpectrum'),
        uResolution: gl.getUniformLocation(p, 'uResolution'),
        uTime: gl.getUniformLocation(p, 'uTime'),
        uDt: gl.getUniformLocation(p, 'uDt'),
        uAudioTime: gl.getUniformLocation(p, 'uAudioTime'),
        uEnergy: gl.getUniformLocation(p, 'uEnergy'),
        uBeat: gl.getUniformLocation(p, 'uBeat'),
        uBass: gl.getUniformLocation(p, 'uBass'),
        uVocal: gl.getUniformLocation(p, 'uVocal'),
        uHigh: gl.getUniformLocation(p, 'uHigh'),
        uFlux: gl.getUniformLocation(p, 'uFlux'),
        uGain: gl.getUniformLocation(p, 'uGain'),
        uTrail: gl.getUniformLocation(p, 'uTrail'),
        uPrimary: gl.getUniformLocation(p, 'uPrimary'),
        uSecondary: gl.getUniformLocation(p, 'uSecondary')
      };
      this.programs.set(idx, h);
      return h;
    }

    allocateFbos(w, h) {
      const gl = this.gl;
      const tryAlloc = (pixelType) => {
        const fbos = [];
        const texs = [];
        for (let i = 0; i < 3; i++) {
          const tex = gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, pixelType, null);

          const fbo = gl.createFramebuffer();
          gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
          if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
            fbos.forEach((f) => gl.deleteFramebuffer(f));
            texs.forEach((t) => gl.deleteTexture(t));
            gl.deleteFramebuffer(fbo);
            gl.deleteTexture(tex);
            return null;
          }
          gl.clear(gl.COLOR_BUFFER_BIT);
          fbos.push(fbo);
          texs.push(tex);
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        return { fbos, texs };
      };

      for (let i = 0; i < 3; i++) {
        if (this.fbos[i]) gl.deleteFramebuffer(this.fbos[i]);
        if (this.fboTexs[i]) gl.deleteTexture(this.fboTexs[i]);
      }

      let allocated = this.halfFloatType ? tryAlloc(this.halfFloatType) : null;
      this.isHdr16F = !!allocated;
      if (!allocated) {
        this.halfFloatType = null;
        allocated = tryAlloc(gl.UNSIGNED_BYTE);
      }
      if (allocated) {
        this.fbos = allocated.fbos;
        this.fboTexs = allocated.texs;
        this.fboW = w;
        this.fboH = h;
      }
    }

    resize() {
      if (!this.supported) return;
      const rect = this.canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const cw = Math.max(160, Math.round(rect.width * dpr));
      const ch = Math.max(160, Math.round(rect.height * dpr));
      if (this.canvas.width !== cw || this.canvas.height !== ch) {
        this.canvas.width = cw;
        this.canvas.height = ch;
      }
      if (this.mode === '2d') {
        this.fboW = cw;
        this.fboH = ch;
        if (this.ctx2d) {
          this.ctx2d.fillStyle = '#04050a';
          this.ctx2d.fillRect(0, 0, cw, ch);
        }
        return;
      }
      if (!this.gl || this.contextLost) return;
      const maxSide = Math.max(cw, ch);
      const scale = Math.min(1.0, 680 / maxSide);
      const fw = Math.max(64, Math.round(cw * scale));
      const fh = Math.max(64, Math.round(ch * scale));
      if (fw !== this.fboW || fh !== this.fboH) {
        this.allocateFbos(fw, fh);
        this.hasRendered = false;
      }
    }

    setShader(idx) {
      const next = ((idx % SHADERS.length) + SHADERS.length) % SHADERS.length;
      if (next === this.shaderIdx) return;
      this.shaderIdx = next;
      if (this.mode === '2d') {
        if (this.ctx2d) {
          this.ctx2d.save();
          this.ctx2d.globalCompositeOperation = 'source-over';
          this.ctx2d.fillStyle = 'rgba(4, 5, 10, 0.55)';
          this.ctx2d.fillRect(0, 0, this.canvas.width, this.canvas.height);
          this.ctx2d.restore();
        }
        return;
      }
      if (this.hasRendered && this.gl && !this.contextLost) {
        const latest = this.readIdx;
        this.readIdx = this.spareIdx;
        this.spareIdx = latest;
        const gl = this.gl;
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbos[this.readIdx]);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbos[this.writeIdx]);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        this.transition = 0.0;
      }
    }

    setPalette(idx) {
      const p = PALETTES[idx % PALETTES.length];
      this.paletteIdx = idx % PALETTES.length;
      this.targetP = [...p.primary];
      this.targetS = [...p.secondary];
    }

    drawTri(aPos) {
      if (aPos < 0) return;
      const gl = this.gl;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disableVertexAttribArray(aPos);
    }

    rgba(c, a, mul) {
      const m = mul === undefined ? 1 : mul;
      const r = Math.max(0, Math.min(255, Math.round(c[0] * 255 * m)));
      const g = Math.max(0, Math.min(255, Math.round(c[1] * 255 * m)));
      const b = Math.max(0, Math.min(255, Math.round(c[2] * 255 * m)));
      const al = Math.max(0, Math.min(1, a));
      return `rgba(${r},${g},${b},${al.toFixed(3)})`;
    }

    mixColor(a, b, t) {
      const k = Math.max(0, Math.min(1, t));
      return [
        a[0] + (b[0] - a[0]) * k,
        a[1] + (b[1] - a[1]) * k,
        a[2] + (b[2] - a[2]) * k
      ];
    }

    render2D(dt) {
      const ctx = this.ctx2d;
      if (!ctx) return;
      const w = this.canvas.width;
      const h = this.canvas.height;
      if (w < 4 || h < 4) return;

      const cx = w * 0.5;
      const cy = h * 0.5;
      const minD = Math.min(w, h);
      const t = this.timeSec;
      const at = this.audioTimeSec;
      const g = Math.max(0.35, Math.min(2.2, this.tuning.reactivity || 1.0));
      const exp = Math.max(0.45, Math.min(2.2, this.tuning.exposure || 1.0));
      const trail = Math.max(0.35, Math.min(1.4, this.tuning.trail || 1.0));
      const beat = Math.min(1.6, this.smoothBeat * g);
      const bass = Math.min(1.6, this.smoothBass * g);
      const vocal = Math.min(1.6, this.smoothVocal * g);
      const high = Math.min(1.6, this.smoothHigh * g);
      const cP = this.curP;
      const cS = this.curS;
      const cM = this.mixColor(cP, cS, 0.5);
      const id = SHADERS[this.shaderIdx].id;

      // Estelas / persistencia modulada por tuning.trail
      const fade = Math.max(0.055, Math.min(0.45, 1.0 - Math.pow(0.76, (dt * 60) / trail)));
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = `rgba(4, 5, 10, ${fade.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      if (id === 'black_hole') {
        // Campo de estrellas
        for (let i = 0; i < 42; i++) {
          const sx = ((Math.sin(i * 127.1 + 1.3) * 43758.5453) % 1 + 1) % 1;
          const sy = ((Math.sin(i * 269.5 + 4.7) * 28461.1234) % 1 + 1) % 1;
          const tw = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(t * (1.8 + (i % 5)) + i), 2);
          ctx.fillStyle = this.rgba(i % 2 ? cS : cP, tw * 0.45 * exp, 1.25);
          ctx.fillRect(sx * w, sy * h, 1.8, 1.8);
        }
        // Halo gravitacional
        const rCore = minD * (0.145 + beat * 0.014);
        const halo = ctx.createRadialGradient(cx, cy, rCore * 0.85, cx, cy, minD * (0.44 + bass * 0.08));
        halo.addColorStop(0, this.rgba(cS, 0.55 * exp, 1.25));
        halo.addColorStop(0.35, this.rgba(cP, 0.28 * exp, 1.1));
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(cx, cy, minD * 0.52, 0, Math.PI * 2);
        ctx.fill();

        // Lente gravitacional (arcos superior e inferior)
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(Math.sin(t * 0.28) * 0.14 - 0.16);
        for (let k = 0; k < 2; k++) {
          ctx.beginPath();
          ctx.ellipse(0, 0, rCore * (1.28 + k * 0.16 + vocal * 0.08), rCore * (1.06 + k * 0.14 + bass * 0.1), 0, 0, Math.PI * 2);
          ctx.strokeStyle = this.rgba(k === 0 ? cS : cP, (0.55 - k * 0.2) * exp, 1.2);
          ctx.lineWidth = Math.max(2, minD * (0.016 - k * 0.005));
          ctx.stroke();
        }
        // Disco de acreción Doppler
        for (let i = 0; i < 6; i++) {
          const frac = i / 5;
          const rx = minD * (0.24 + frac * 0.21 + bass * 0.04);
          const ry = minD * (0.045 + frac * 0.032 + beat * 0.012);
          const grad = ctx.createLinearGradient(-rx, 0, rx, 0);
          grad.addColorStop(0, this.rgba(cS, 0.72 * (1 - frac * 0.45) * exp, 1.35));
          grad.addColorStop(0.5, this.rgba(cP, 0.52 * (1 - frac * 0.4) * exp, 1.15));
          grad.addColorStop(1, this.rgba(cP, 0.18 * exp, 0.85));
          ctx.beginPath();
          ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
          ctx.strokeStyle = grad;
          ctx.lineWidth = Math.max(1.5, minD * (0.018 - frac * 0.002));
          ctx.stroke();
        }
        // Partículas orbitales
        for (let i = 0; i < 28; i++) {
          const ang = at * (0.85 + (i % 4) * 0.22) + (i / 28) * Math.PI * 2;
          const rad = minD * (0.21 + (i % 7) * 0.035 + this.barsFast[i] * 0.05);
          const px = Math.cos(ang) * rad;
          const py = Math.sin(ang) * rad * 0.24;
          ctx.fillStyle = this.rgba(Math.cos(ang) < 0 ? cS : cP, (0.4 + this.barsFast[i] * 0.6) * exp, 1.3);
          ctx.beginPath();
          ctx.arc(px, py, 1.6 + this.barsFast[i] * 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
        // Horizonte de sucesos negro + anillo fotónico
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#020307';
        ctx.beginPath();
        ctx.arc(0, 0, rCore, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = this.rgba(cS, 0.88 * exp, 1.4);
        ctx.lineWidth = Math.max(1.5, minD * 0.009);
        ctx.beginPath();
        ctx.arc(0, 0, rCore * 1.02, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (id === 'cyber_pulse') {
        const hexR = minD * 0.068;
        const dx = hexR * 1.5;
        const dy = hexR * Math.sqrt(3);
        const waveR = ((at * 0.42) % 1.0) * minD * 0.85;
        for (let gx = -6; gx <= 6; gx++) {
          for (let gy = -5; gy <= 5; gy++) {
            const hx = cx + gx * dx;
            const hy = cy + gy * dy + ((gx & 1) ? dy * 0.5 : 0);
            if (hx < -hexR || hx > w + hexR || hy < -hexR || hy > h + hexR) continue;
            const dist = Math.hypot(hx - cx, hy - cy);
            const band = Math.min(27, Math.floor((dist / (minD * 0.72)) * 27));
            const amp = this.barsFast[band] * g;
            const pulse = Math.exp(-Math.pow((dist - waveR) / (minD * 0.12), 2)) * (0.45 + beat * 0.9);
            const intensity = Math.min(1.4, (0.14 + amp * 0.55 + pulse * 0.9) * exp);
            const col = this.mixColor(cP, cS, Math.min(1, pulse + band / 28));
            ctx.beginPath();
            for (let s = 0; s < 6; s++) {
              const a = (Math.PI / 3) * s;
              const rr = hexR * (0.82 + pulse * 0.14);
              const px = hx + Math.cos(a) * rr;
              const py = hy + Math.sin(a) * rr;
              if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.strokeStyle = this.rgba(col, intensity * 0.72, 1.2);
            ctx.lineWidth = 1.2 + pulse * 2.2;
            ctx.stroke();
            if (pulse > 0.35) {
              ctx.fillStyle = this.rgba(col, pulse * 0.18 * exp, 1.3);
              ctx.fill();
            }
          }
        }
      } else if (id === 'liquid_chrome') {
        for (let i = 0; i < 8; i++) {
          const ang = at * (0.42 + i * 0.08) + i * 1.1;
          const rad = minD * (0.16 + 0.14 * Math.sin(t * 0.9 + i) + bass * 0.07);
          const bx = cx + Math.cos(ang) * rad * 1.15;
          const by = cy + Math.sin(ang * 1.25) * rad * 0.8;
          const br = minD * (0.11 + this.barsFast[(i * 3) % 28] * 0.11 * g);
          const col = this.mixColor(cP, cS, 0.5 + 0.5 * Math.sin(t + i));
          const grd = ctx.createRadialGradient(bx - br * 0.3, by - br * 0.3, br * 0.06, bx, by, br);
          grd.addColorStop(0, `rgba(248, 252, 255, ${(0.62 * exp).toFixed(3)})`);
          grd.addColorStop(0.35, this.rgba(col, 0.45 * exp, 1.15));
          grd.addColorStop(0.82, this.rgba(cS, 0.24 * exp, 0.95));
          grd.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grd;
          ctx.beginPath();
          ctx.arc(bx, by, br, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = this.rgba([0.92, 0.96, 1.0], (0.28 + vocal * 0.3) * exp, 1.0);
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(bx, by, br * 0.72, ang, ang + Math.PI * 0.85);
          ctx.stroke();
        }
      } else if (id === 'synth_horizon') {
        const horiz = h * 0.54;
        const sunR = minD * (0.19 + beat * 0.025);
        const sunY = horiz - sunR * 0.55;
        const sunGrd = ctx.createLinearGradient(cx, sunY - sunR, cx, sunY + sunR);
        sunGrd.addColorStop(0, this.rgba(cS, 0.92 * exp, 1.3));
        sunGrd.addColorStop(1, this.rgba(cP, 0.85 * exp, 1.15));
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, sunY, sunR, 0, Math.PI * 2);
        ctx.clip();
        ctx.fillStyle = sunGrd;
        ctx.fillRect(cx - sunR, sunY - sunR, sunR * 2, sunR * 2);
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#04050a';
        for (let s = 0; s < 6; s++) {
          const sy = sunY + sunR * (0.08 + s * 0.155);
          ctx.fillRect(cx - sunR, sy, sunR * 2, sunR * (0.024 + s * 0.012));
        }
        ctx.restore();

        // Barras 2xFFT en el horizonte
        const barW = (w * 0.48) / 28;
        for (let i = 0; i < 28; i++) {
          const bh = this.barsFast[i] * g * minD * 0.24;
          const col = this.mixColor(cP, cS, i / 27);
          ctx.fillStyle = this.rgba(col, 0.72 * exp, 1.2);
          ctx.fillRect(cx + i * barW, horiz - bh, Math.max(1.5, barW * 0.7), bh);
          ctx.fillRect(cx - (i + 1) * barW, horiz - bh, Math.max(1.5, barW * 0.7), bh);
        }
        // Rejilla Outrun en perspectiva
        ctx.strokeStyle = this.rgba(cP, (0.48 + bass * 0.32) * exp, 1.15);
        ctx.lineWidth = 1.3;
        for (let i = -9; i <= 9; i++) {
          ctx.beginPath();
          ctx.moveTo(cx + i * (w * 0.028), horiz);
          ctx.lineTo(cx + i * (w * 0.17), h);
          ctx.stroke();
        }
        const phase = (at * 0.75) % 1.0;
        for (let r = 0; r < 11; r++) {
          const u = (r + phase) / 11;
          const y = horiz + Math.pow(u, 2.25) * (h - horiz);
          ctx.strokeStyle = this.rgba(cS, (0.18 + u * 0.6) * exp, 1.15);
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }
      } else if (id === 'solar_corona') {
        const rBase = minD * (0.17 + beat * 0.018);
        const corona = ctx.createRadialGradient(cx, cy, rBase * 0.9, cx, cy, minD * 0.48);
        corona.addColorStop(0, this.rgba(cS, 0.7 * exp, 1.3));
        corona.addColorStop(0.4, this.rgba(cP, 0.34 * exp, 1.1));
        corona.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = corona;
        ctx.beginPath();
        ctx.arc(cx, cy, minD * 0.48, 0, Math.PI * 2);
        ctx.fill();

        const rays = 56;
        for (let i = 0; i < rays; i++) {
          const ang = (i / rays) * Math.PI * 2 + t * 0.22;
          const bin = i % 28;
          const amp = this.barsFast[bin] * g;
          const len = rBase + minD * (0.04 + amp * 0.23 + 0.03 * Math.sin(t * 3 + i));
          const col = this.mixColor(cP, cS, bin / 27);
          ctx.strokeStyle = this.rgba(col, (0.38 + amp * 0.58) * exp, 1.25);
          ctx.lineWidth = Math.max(1.6, minD * 0.008);
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(ang) * rBase, cy + Math.sin(ang) * rBase);
          ctx.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
          ctx.stroke();
        }
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#030409';
        ctx.beginPath();
        ctx.arc(cx, cy, rBase * 0.96, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = this.rgba(cS, 0.9 * exp, 1.35);
        ctx.lineWidth = Math.max(2, minD * 0.01);
        ctx.beginPath();
        ctx.arc(cx, cy, rBase, 0, Math.PI * 2);
        ctx.stroke();
      } else if (id === 'laser_stage') {
        for (let i = 0; i < 6; i++) {
          const ox = w * (0.1 + (i / 5) * 0.8);
          const sweep = Math.sin(at * (0.95 + i * 0.17) + i * 1.3) * 0.62;
          const tx = ox + Math.sin(sweep) * h * 0.95;
          const spread = minD * (0.06 + beat * 0.04);
          const col = i % 2 === 0 ? cP : cS;
          const beamGrd = ctx.createLinearGradient(ox, 0, tx, h);
          beamGrd.addColorStop(0, this.rgba(col, 0.58 * exp, 1.35));
          beamGrd.addColorStop(1, this.rgba(col, 0.02, 1.0));
          ctx.fillStyle = beamGrd;
          ctx.beginPath();
          ctx.moveTo(ox, 0);
          ctx.lineTo(tx - spread, h);
          ctx.lineTo(tx + spread, h);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = this.rgba([1, 1, 1], (0.35 + high * 0.45) * exp, 1.0);
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(ox, 0);
          ctx.lineTo(tx, h);
          ctx.stroke();
        }
        // 28 barras LED en el piso
        const bw = (w * 0.86) / 28;
        const bx0 = w * 0.07;
        for (let i = 0; i < 28; i++) {
          const bh = Math.max(4, this.barsFast[i] * g * h * 0.34);
          const pk = this.barsPeak[i] * g * h * 0.34;
          const col = this.mixColor(cP, cS, i / 27);
          ctx.fillStyle = this.rgba(col, 0.78 * exp, 1.2);
          ctx.fillRect(bx0 + i * bw, h - bh - 12, Math.max(2, bw * 0.68), bh);
          ctx.fillStyle = this.rgba(cS, 0.95 * exp, 1.4);
          ctx.fillRect(bx0 + i * bw, h - pk - 16, Math.max(2, bw * 0.68), 3);
        }
      } else if (id === 'kaleido_mandala') {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(at * 0.25);
        const folds = 8;
        for (let f = 0; f < folds; f++) {
          ctx.save();
          ctx.rotate((f / folds) * Math.PI * 2);
          for (let ring = 0; ring < 4; ring++) {
            const amp = this.barsFast[(ring * 6 + f) % 28] * g;
            const r1 = minD * (0.08 + ring * 0.085 + bass * 0.03);
            const r2 = r1 + minD * (0.07 + amp * 0.12);
            const col = this.mixColor(cP, cS, ring / 3);
            ctx.strokeStyle = this.rgba(col, (0.36 + amp * 0.5) * exp, 1.25);
            ctx.lineWidth = 1.6 + beat * 1.4;
            ctx.beginPath();
            ctx.moveTo(r1, 0);
            ctx.quadraticCurveTo((r1 + r2) * 0.55, minD * (0.06 + vocal * 0.06), r2, 0);
            ctx.quadraticCurveTo((r1 + r2) * 0.55, -minD * (0.06 + vocal * 0.06), r1, 0);
            ctx.stroke();
          }
          ctx.restore();
        }
        ctx.restore();
      } else if (id === 'fluid_ink') {
        for (let s = 0; s < 7; s++) {
          const col = this.mixColor(cP, cS, s / 6);
          ctx.beginPath();
          let px = cx + Math.cos(at * 0.55 + s * 0.9) * minD * 0.26;
          let py = cy + Math.sin(at * 0.48 + s * 1.2) * minD * 0.22;
          ctx.moveTo(px, py);
          for (let k = 1; k <= 18; k++) {
            const ang = Math.sin(px * 0.008 + t * 0.9 + s) * 2.4 + Math.cos(py * 0.008 - at * 0.7) * 2.4;
            const step = minD * (0.022 + this.barsFast[(s * 3 + k) % 28] * 0.015 * g);
            px += Math.cos(ang) * step;
            py += Math.sin(ang) * step;
            ctx.lineTo(px, py);
          }
          ctx.strokeStyle = this.rgba(col, (0.34 + bass * 0.35) * exp, 1.2);
          ctx.lineWidth = Math.max(2.5, minD * (0.014 + beat * 0.012));
          ctx.lineCap = 'round';
          ctx.stroke();
        }
      } else if (id === 'plasma_nebula') {
        for (let i = 0; i < 6; i++) {
          const x = cx + Math.sin(at * (0.35 + i * 0.07) + i * 1.7) * w * 0.32;
          const y = cy + Math.cos(at * (0.28 + i * 0.09) + i * 2.1) * h * 0.28;
          const rad = minD * (0.24 + this.barsSlow[(i * 4) % 28] * 0.18 * g + bass * 0.06);
          const col = this.mixColor(cP, cS, (i % 3) / 2);
          const grd = ctx.createRadialGradient(x, y, 0, x, y, rad);
          grd.addColorStop(0, this.rgba(col, 0.38 * exp, 1.25));
          grd.addColorStop(0.55, this.rgba(cM, 0.16 * exp, 1.05));
          grd.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grd;
          ctx.beginPath();
          ctx.arc(x, y, rad, 0, Math.PI * 2);
          ctx.fill();
        }
        for (let i = 0; i < 45; i++) {
          const sx = ((Math.sin(i * 91.7) * 43758.5453) % 1 + 1) % 1;
          const sy = ((Math.sin(i * 173.3) * 19283.7465) % 1 + 1) % 1;
          const tw = 0.2 + 0.8 * Math.pow(0.5 + 0.5 * Math.sin(t * (2.5 + (i % 4)) + i), 2);
          ctx.fillStyle = this.rgba(i % 2 ? cS : [1, 1, 1], tw * (0.38 + high * 0.45) * exp, 1.2);
          ctx.fillRect(sx * w, sy * h, 2, 2);
        }
      } else if (id === 'hyper_tunnel') {
        const swayX = cx + Math.sin(at * 0.72) * minD * 0.14;
        const swayY = cy + Math.cos(at * 0.54) * minD * 0.11;
        for (let i = 0; i < 16; i++) {
          const z = ((i / 16) + (at * 0.38)) % 1.0;
          const rad = Math.pow(z, 2.15) * minD * 0.82;
          const ox = cx + (swayX - cx) * (1 - z);
          const oy = cy + (swayY - cy) * (1 - z);
          const bin = Math.min(27, Math.floor(z * 27));
          const col = this.mixColor(cP, cS, z);
          ctx.strokeStyle = this.rgba(col, Math.min(1, z * (0.45 + this.barsFast[bin] * 0.65 * g) * exp), 1.25);
          ctx.lineWidth = 1.2 + z * (2.8 + beat * 2.2);
          ctx.beginPath();
          const sides = 10;
          for (let s = 0; s <= sides; s++) {
            const a = (s / sides) * Math.PI * 2 + t * 0.35 + z * 1.4;
            const rr = rad * (1 + 0.08 * Math.sin(a * 3 + t * 2) * (0.4 + bass));
            const px = ox + Math.cos(a) * rr;
            const py = oy + Math.sin(a) * rr;
            if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
      } else if (id === 'aurora_silk') {
        for (let layer = 0; layer < 4; layer++) {
          const baseY = h * (0.28 + layer * 0.14);
          const col = this.mixColor(cP, cS, layer / 3);
          const segs = 28;
          for (let i = 0; i < segs; i++) {
            const x = (i / (segs - 1)) * w;
            const amp = this.barsFast[i] * g;
            const wave = Math.sin(i * 0.32 + at * (0.7 + layer * 0.18) + layer * 1.4) * h * 0.085;
            const yTop = baseY + wave - h * (0.14 + amp * 0.18);
            const yBot = baseY + wave + h * (0.1 + vocal * 0.08);
            const grd = ctx.createLinearGradient(x, yTop, x, yBot);
            grd.addColorStop(0, 'rgba(0,0,0,0)');
            grd.addColorStop(0.55, this.rgba(col, (0.26 + amp * 0.42) * exp, 1.25));
            grd.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = grd;
            ctx.fillRect(x - (w / segs) * 0.65, yTop, (w / segs) * 1.35, yBot - yTop);
          }
        }
      } else {
        // quantum_wave (5 cintas de seda + nodos HDR)
        for (let rib = 0; rib < 5; rib++) {
          const col = this.mixColor(cP, cS, rib / 4);
          const yMid = h * (0.26 + rib * 0.12);
          ctx.beginPath();
          for (let i = 0; i < 28; i++) {
            const x = (i / 27) * w;
            const env = Math.sin((i / 27) * Math.PI);
            const amp = (0.35 + this.barsFast[i] * 0.95 * g) * env;
            const y = yMid + Math.sin(i * 0.48 + at * (1.2 + rib * 0.25) + rib) * h * 0.11 * amp;
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            if (i % 4 === (rib % 4) && this.barsFast[i] > 0.32) {
              ctx.fillStyle = this.rgba(col, (0.45 + beat * 0.45) * exp, 1.35);
              ctx.fillRect(x - 2.5, y - 2.5, 5, 5);
            }
          }
          ctx.strokeStyle = this.rgba(col, (0.42 + vocal * 0.38) * exp, 1.25);
          ctx.lineWidth = 2.0 + beat * 1.6;
          ctx.stroke();
        }
      }

      ctx.restore();
      this.hasRendered = true;
    }

    loop(ts) {
      this.raf = requestAnimationFrame((n) => this.loop(n));
      if (!this.visible || this.paused) {
        this.lastTs = ts;
        return;
      }
      const rawDt = (ts - this.lastTs) / 1000;
      this.lastTs = ts;
      const dt = Math.max(0.004, Math.min(0.05, rawDt || 0.0167));
      if (rawDt > 0.002 && rawDt < 0.25) {
        this.fpsEma += (1 / rawDt - this.fpsEma) * 0.08;
      }

      if (this.mode === 'webgl' && (this.contextLost || !this.fboW)) return;

      const effSpeed = (this.reducedMotion ? 0.35 : 1.0) * this.tuning.speed;
      this.timeSec = (this.timeSec + dt * effSpeed * 1.05) % (Math.PI * 2 * 600);

      // Mezcla de colores en espacio lineal RGB (idéntico a Android)
      const pLerp = expFactor(dt, 4.8);
      for (let k = 0; k < 3; k++) {
        this.curP[k] += (this.targetP[k] - this.curP[k]) * pLerp;
        this.curS[k] += (this.targetS[k] - this.curS[k]) * pLerp;
      }

      // Audio real WebAudio si está activo, o groove sintético musical 122 BPM
      const realAudio = this.synth.sampleInto(this.rawBars);
      let tBeat, tBass, tVocal, tHigh;
      if (realAudio) {
        tBeat = realAudio.beat;
        tBass = realAudio.bass;
        tVocal = realAudio.vocal;
        tHigh = realAudio.high;
      } else {
        const beatPhase = (this.timeSec * 2.03) % 1.0;
        const kickEnv = Math.exp(-beatPhase * 6.5);
        const snarePhase = ((this.timeSec * 2.03) + 0.5) % 1.0;
        const snareEnv = Math.exp(-snarePhase * 9.0) * 0.72;
        const groove = 0.5 + 0.5 * Math.sin(this.timeSec * 0.65);
        tBeat = Math.min(1, kickEnv * (0.68 + 0.32 * groove));
        tBass = Math.min(1, 0.30 + kickEnv * 0.56 + 0.12 * Math.sin(this.timeSec * 4.06));
        tVocal = Math.min(1, 0.28 + 0.36 * (0.5 + 0.5 * Math.sin(this.timeSec * 2.7)) * (0.6 + 0.4 * Math.cos(this.timeSec * 1.15)));
        tHigh = Math.min(1, snareEnv * 0.65 + 0.28 * Math.pow(0.5 + 0.5 * Math.sin(this.timeSec * 8.12), 3.0));
        for (let i = 0; i < 28; i++) {
          const frac = i / 27;
          const lowPart = (1 - frac) * (1 - frac) * tBass * 1.15;
          const midPart = Math.exp(-Math.pow((frac - 0.42) * 4.2, 2)) * tVocal * (0.7 + 0.3 * Math.sin(this.timeSec * 3.8 + i * 0.7));
          const hiPart = frac * frac * tHigh * (0.65 + 0.35 * Math.cos(this.timeSec * 6.2 - i * 0.9));
          this.rawBars[i] = Math.max(0, Math.min(1, lowPart + midPart + hiPart));
        }
      }

      this.smoothBeat += (tBeat - this.smoothBeat) * expFactor(dt, tBeat > this.smoothBeat ? 22 : 6.5);
      this.smoothBass += (tBass - this.smoothBass) * expFactor(dt, tBass > this.smoothBass ? 18 : 7.5);
      this.smoothVocal += (tVocal - this.smoothVocal) * expFactor(dt, tVocal > this.smoothVocal ? 20 : 8.0);
      this.smoothHigh += (tHigh - this.smoothHigh) * expFactor(dt, tHigh > this.smoothHigh ? 26 : 10.0);

      this.audioTimeSec = (this.audioTimeSec + dt * effSpeed * (0.74 + this.smoothBass * 1.05 + this.smoothBeat * 0.85)) % (Math.PI * 2 * 600);

      // Empaquetado 4 canales uSpectrum RGBA
      const fa = expFactor(dt, 48), fr = expFactor(dt, 16.5);
      const sa = expFactor(dt, 8), sr = expFactor(dt, 2.2);
      const pr = expFactor(dt, 1.8);
      let fluxAcc = 0;
      for (let i = 0; i < 28; i++) {
        const tb = this.rawBars[i];
        const pf = this.barsFast[i];
        const nf = Math.max(0, Math.min(1, pf + (tb - pf) * (tb > pf ? fa : fr)));
        this.barsFast[i] = nf;

        const ps = this.barsSlow[i];
        const ns = Math.max(0, Math.min(1, ps + (tb - ps) * (tb > ps ? sa : sr)));
        this.barsSlow[i] = ns;

        const fl = Math.max(0, Math.min(1, (tb - ps) * 2.4));
        fluxAcc += fl;

        const pk = nf >= this.barsPeak[i] ? nf : Math.max(0, Math.min(1, this.barsPeak[i] + (nf - this.barsPeak[i]) * pr));
        this.barsPeak[i] = pk;

        const o = i * 4;
        this.specBytes[o] = (nf * 255) | 0;
        this.specBytes[o + 1] = (ns * 255) | 0;
        this.specBytes[o + 2] = (fl * 255) | 0;
        this.specBytes[o + 3] = (pk * 255) | 0;
      }
      const rawFlux = Math.min(1, fluxAcc / (28 * 0.32));
      this.smoothFlux += (rawFlux - this.smoothFlux) * expFactor(dt, rawFlux > this.smoothFlux ? 32 : 9);

      if (this.mode === '2d') {
        this.render2D(dt);
        return;
      }

      const gl = this.gl;
      const h = this.getProgram(this.shaderIdx);
      if (!h) return;

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.specTex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 28, 1, gl.RGBA, gl.UNSIGNED_BYTE, this.specBytes);

      if (this.transition < 1.0) {
        this.transition = Math.min(1.0, this.transition + dt / 0.55);
      }

      // PASS 1: Feedback ping-pong
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbos[this.writeIdx]);
      gl.viewport(0, 0, this.fboW, this.fboH);
      gl.useProgram(h.program);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.fboTexs[this.readIdx]);

      if (h.uPrevFrame) gl.uniform1i(h.uPrevFrame, 0);
      if (h.uSpectrum) gl.uniform1i(h.uSpectrum, 1);
      if (h.uResolution) gl.uniform2f(h.uResolution, this.fboW, this.fboH);
      if (h.uTime) gl.uniform1f(h.uTime, this.timeSec);
      if (h.uDt) gl.uniform1f(h.uDt, Math.max(0.25, Math.min(3.0, dt * 60)));
      if (h.uAudioTime) gl.uniform1f(h.uAudioTime, this.audioTimeSec);
      if (h.uEnergy) gl.uniform1f(h.uEnergy, 1.0);
      if (h.uBeat) gl.uniform1f(h.uBeat, this.smoothBeat);
      if (h.uBass) gl.uniform1f(h.uBass, this.smoothBass);
      if (h.uVocal) gl.uniform1f(h.uVocal, this.smoothVocal);
      if (h.uHigh) gl.uniform1f(h.uHigh, this.smoothHigh);
      if (h.uFlux) gl.uniform1f(h.uFlux, this.smoothFlux);
      if (h.uGain) gl.uniform1f(h.uGain, this.tuning.reactivity);
      if (h.uTrail) gl.uniform1f(h.uTrail, this.tuning.trail);
      if (h.uPrimary) gl.uniform3f(h.uPrimary, this.curP[0], this.curP[1], this.curP[2]);
      if (h.uSecondary) gl.uniform3f(h.uSecondary, this.curS[0], this.curS[1], this.curS[2]);
      this.drawTri(h.aPos);

      // PASS 2: Presentación L2/AgX/IGN + crossfade MilkDrop
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.useProgram(this.presentProg);
      gl.activeTexture(gl.TEXTURE0);
      if (this.presentLoc.uTexture) gl.uniform1i(this.presentLoc.uTexture, 0);
      if (this.presentLoc.uOpacity) gl.uniform1f(this.presentLoc.uOpacity, 1.0);
      if (this.presentLoc.uExposure) gl.uniform1f(this.presentLoc.uExposure, this.tuning.exposure);

      const t = this.transition;
      const alpha = t < 1.0 ? t * t * (3 - 2 * t) : 1.0;
      if (alpha < 0.999 && this.hasRendered) {
        gl.disable(gl.BLEND);
        gl.bindTexture(gl.TEXTURE_2D, this.fboTexs[this.spareIdx]);
        this.drawTri(this.presentLoc.aPos);

        gl.enable(gl.BLEND);
        gl.blendColor(0, 0, 0, alpha);
        gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
        gl.bindTexture(gl.TEXTURE_2D, this.fboTexs[this.writeIdx]);
        this.drawTri(this.presentLoc.aPos);
        gl.disable(gl.BLEND);
      } else {
        gl.bindTexture(gl.TEXTURE_2D, this.fboTexs[this.writeIdx]);
        this.drawTri(this.presentLoc.aPos);
      }

      const prevWrite = this.writeIdx;
      this.writeIdx = this.readIdx;
      this.readIdx = prevWrite;
      this.hasRendered = true;
    }
  }

  const IS_EN = (document.documentElement.lang || '').toLowerCase().startsWith('en');

  const SHADERS_EN = {
    black_hole: { name: '✦ Gargantua', tag: 'Gravitational lensing + Doppler disk' },
    cyber_pulse: { name: '✦ Cyber Pulse', tag: 'Quantum hexagonal HDR grid' },
    liquid_chrome: { name: '✦ Liquid Chrome', tag: '3D mercury + analytic normals + Fresnel' },
    synth_horizon: { name: '✦ Synth Horizon', tag: 'Analytic Outrun grid + dual FFT range' },
    solar_corona: { name: '✦ Solar Corona', tag: '360° eclipse + FFT solar flares' },
    laser_stage: { name: '✦ Laser Stage', tag: '6 volumetric beams + LED bars' },
    kaleido_mandala: { name: '✦ Kaleidoscope', tag: '8-fold MilkDrop mirror mandala' },
    fluid_ink: { name: '✦ Liquid Ink', tag: 'Incompressible Curl-2D (div=0) + RK2' },
    plasma_nebula: { name: '✦ Plasma Nebula', tag: '3-layer domain warping + starfield' },
    hyper_tunnel: { name: '✦ 3D Tunnel', tag: 'Seamless polar tunnel + Lissajous sway' },
    aurora_silk: { name: '✦ Aurora Silk', tag: 'Asymmetric boreal curtains' },
    quantum_wave: { name: '✦ Quantum Wave', tag: '5 braided 3D ribbons + HDR nodes' }
  };

  function getShaderLabel(sh) {
    return (IS_EN && SHADERS_EN[sh.id]) ? SHADERS_EN[sh.id] : { name: sh.name, tag: sh.tag };
  }

  function initPage() {
    const canvas = document.getElementById('sgm-studio-canvas');
    if (!canvas) return;
    const studio = new SinestesiaWebGLStudio(canvas);

    const chipsWrap = document.getElementById('sgm-shader-chips');
    const titleEl = document.getElementById('sgm-active-shader-name');
    const tagEl = document.getElementById('sgm-active-shader-tag');
    const hudModeEl = document.getElementById('sgm-gl-hud');
    const paletteWrap = document.getElementById('sgm-palette-swatches');
    const audioBtn = document.getElementById('sgm-audio-toggle');
    const pauseBtn = document.getElementById('sgm-pause-toggle');
    const prevBtn = document.getElementById('sgm-prev-shader');
    const nextBtn = document.getElementById('sgm-next-shader');

    if (!studio.supported) {
      if (hudModeEl) hudModeEl.textContent = IS_EN ? 'Canvas unavailable in this browser' : 'Canvas no disponible en este navegador';
      return;
    }

    const modeBadgeEl = hudModeEl ? hudModeEl.nextElementSibling : null;
    if (studio.mode === '2d') {
      if (hudModeEl) hudModeEl.textContent = IS_EN ? 'Canvas 2D (no WebGL) · Groove 122 BPM' : 'Canvas 2D (sin WebGL) · Groove 122 BPM';
      if (modeBadgeEl) modeBadgeEl.textContent = 'CANVAS 2D FALLBACK';
    }

    const syncShaderUI = () => {
      const lbl = getShaderLabel(SHADERS[studio.shaderIdx]);
      if (titleEl) titleEl.textContent = lbl.name;
      if (tagEl) tagEl.textContent = lbl.tag;
      if (chipsWrap) {
        chipsWrap.querySelectorAll('.sgm-chip').forEach((el, i) => {
          el.classList.toggle('is-active', i === studio.shaderIdx);
          el.setAttribute('aria-pressed', i === studio.shaderIdx ? 'true' : 'false');
        });
      }
    };

    if (chipsWrap) {
      SHADERS.forEach((sh, i) => {
        const lbl = getShaderLabel(sh);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'sgm-chip' + (i === studio.shaderIdx ? ' is-active' : '');
        btn.textContent = lbl.name;
        btn.setAttribute('aria-pressed', i === studio.shaderIdx ? 'true' : 'false');
        btn.addEventListener('click', () => {
          studio.setShader(i);
          syncShaderUI();
        });
        chipsWrap.appendChild(btn);
      });
    }

    if (prevBtn) prevBtn.addEventListener('click', () => { studio.setShader(studio.shaderIdx - 1); syncShaderUI(); });
    if (nextBtn) nextBtn.addEventListener('click', () => { studio.setShader(studio.shaderIdx + 1); syncShaderUI(); });

    if (paletteWrap) {
      PALETTES.forEach((pal, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'sgm-swatch' + (i === studio.paletteIdx ? ' is-active' : '');
        btn.title = pal.name;
        btn.setAttribute('aria-label', (IS_EN ? 'Palette ' : 'Paleta ') + pal.name);
        const c1 = `rgb(${Math.round(pal.primary[0] * 255)},${Math.round(pal.primary[1] * 255)},${Math.round(pal.primary[2] * 255)})`;
        const c2 = `rgb(${Math.round(pal.secondary[0] * 255)},${Math.round(pal.secondary[1] * 255)},${Math.round(pal.secondary[2] * 255)})`;
        btn.style.background = `linear-gradient(135deg, ${c1}, ${c2})`;
        btn.addEventListener('click', () => {
          studio.setPalette(i);
          paletteWrap.querySelectorAll('.sgm-swatch').forEach((el, j) => el.classList.toggle('is-active', j === i));
        });
        paletteWrap.appendChild(btn);
      });
    }

    const sliders = {
      exposure: { el: document.getElementById('sgm-sl-exposure'), val: document.getElementById('sgm-val-exposure') },
      reactivity: { el: document.getElementById('sgm-sl-reactivity'), val: document.getElementById('sgm-val-reactivity') },
      trail: { el: document.getElementById('sgm-sl-trail'), val: document.getElementById('sgm-val-trail') },
      speed: { el: document.getElementById('sgm-sl-speed'), val: document.getElementById('sgm-val-speed') }
    };

    const presetBtns = document.querySelectorAll('[data-sgm-preset]');
    const syncTuningUI = () => {
      Object.keys(sliders).forEach((k) => {
        const v = studio.tuning[k];
        if (sliders[k].el) sliders[k].el.value = v.toFixed(2);
        if (sliders[k].val) sliders[k].val.textContent = Math.round(v * 100) + '%';
      });
      presetBtns.forEach((b) => {
        const p = PRESETS[b.dataset.sgmPreset];
        const match = p &&
          Math.abs(studio.tuning.exposure - p.exposure) < 0.03 &&
          Math.abs(studio.tuning.reactivity - p.reactivity) < 0.03 &&
          Math.abs(studio.tuning.trail - p.trail) < 0.03 &&
          Math.abs(studio.tuning.speed - p.speed) < 0.03;
        b.classList.toggle('is-active', !!match);
      });
    };

    Object.keys(sliders).forEach((k) => {
      if (!sliders[k].el) return;
      sliders[k].el.addEventListener('input', (e) => {
        studio.tuning[k] = parseFloat(e.target.value);
        syncTuningUI();
      });
    });

    presetBtns.forEach((b) => {
      b.addEventListener('click', () => {
        const p = PRESETS[b.dataset.sgmPreset];
        if (p) {
          studio.tuning = { ...p };
          syncTuningUI();
        }
      });
    });

    if (audioBtn) {
      audioBtn.addEventListener('click', () => {
        if (studio.synth.active) {
          studio.synth.stop();
          audioBtn.classList.remove('is-active');
          audioBtn.textContent = IS_EN ? '▶ Enable WebAudio Pulse' : '▶ Activar pulso WebAudio';
        } else if (studio.synth.start()) {
          audioBtn.classList.add('is-active');
          audioBtn.textContent = IS_EN ? '■ Stop WebAudio Pulse' : '■ Detener pulso WebAudio';
        }
      });
    }

    if (pauseBtn) {
      pauseBtn.addEventListener('click', () => {
        studio.paused = !studio.paused;
        pauseBtn.textContent = studio.paused
          ? (IS_EN ? '▶ Resume' : '▶ Reanudar')
          : (IS_EN ? '❚❚ Pause' : '❚❚ Pausar');
      });
    }

    // Pausa automática fuera del viewport (0% GPU al leer el resto de la página)
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        studio.visible = entries[0].isIntersecting;
      }, { threshold: 0.05 });
      io.observe(canvas);
    }

    window.addEventListener('resize', () => studio.resize());
    window.setInterval(() => {
      if (!hudModeEl || !studio.visible || studio.paused) return;
      const src = studio.synth.active ? 'WebAudio FFT' : 'Groove 122 BPM';
      if (studio.mode === '2d') {
        hudModeEl.textContent = `${Math.round(studio.fpsEma)} FPS · Canvas 2D (${IS_EN ? 'no WebGL' : 'sin WebGL'}) · ${src}`;
        return;
      }
      if (studio.contextLost) {
        hudModeEl.textContent = IS_EN ? 'WebGL paused (GPU context lost)' : 'WebGL pausado (contexto GPU perdido)';
        return;
      }
      const fmt = studio.isHdr16F ? 'RGBA16F HDR' : 'RGBA8';
      hudModeEl.textContent = `${Math.round(studio.fpsEma)} FPS · ${studio.fboW}×${studio.fboH} ${fmt} · ${src}`;
    }, 600);

    syncShaderUI();
    syncTuningUI();
  }

  // Interactividad de filtros de 16 estilos + inspector de 7 etapas DSP + lightbox de capturas
  function initPageWidgets() {
    // 1. Filtros de los 16 estilos (Visual Studio + máscaras Hi-Fi)
    const skinBtns = document.querySelectorAll('[data-skin-filter]');
    const skinCards = document.querySelectorAll('[data-skin-cat]');
    skinBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const cat = btn.dataset.skinFilter;
        skinBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
        skinCards.forEach((card) => {
          card.style.display = (cat === 'all' || card.dataset.skinCat === cat) ? '' : 'none';
        });
      });
    });

    // 2. Inspector interactivo de las 7 etapas DSP C++17
    const stageBtns = document.querySelectorAll('[data-dsp-stage]');
    const stageDetail = document.getElementById('sgm-dsp-detail');
    const DSP_INFO = IS_EN ? {
      '1': {
        title: '01 · Preamp + ReplayGain + Auto-Headroom',
        tech: '64-bit double · 10 ms anti-zipper ramp · -14 dBFS target',
        desc: 'Reads REPLAYGAIN_TRACK/ALBUM_GAIN tags (or estimates RMS loudness) with a 10 ms exponential anti-zipper ramp and automatic dynamic headroom so no EQ boost or SSL fader ever clips the chain.'
      },
      '2': {
        title: '02 · 10-Band PEQ + AutoEQ (54 profiles) + SSL Console',
        tech: '64-bit Cytomic TPT SVF · Nyquist De-Cramping / Natural Phase 2× HIIR · M/S/L/R',
        desc: 'Double-precision 10-band parametric EQ with AutoEq/EqualizerAPO (.txt) import, per-output automatic device profiles, and non-destructive overlay from the 4 tactile faders of the SSL-4000 Console skin.'
      },
      '3': {
        title: '03 · BS2B Binaural Crossfeed + ISO 226 Loudness',
        tech: 'BS2B presets + Studio Woodworth ITD · Sample-rate invariant',
        desc: 'Reconstructs natural speaker crossfeed to eliminate closed-back headphone and IEM listening fatigue, preserving phase accuracy at any sample rate.'
      },
      '4': {
        title: '04 · Stereo Width, Mono/Balance & STFT Vocal Isolator',
        tech: 'M/S Width + Mono-Maker HP + real-time HPSS (0% CPU at 0)',
        desc: 'Continuous L–R balance, mono folddown, stereo width, and instant classic DSP vocal isolator (-1.0 Karaoke to +1.0 Vocals Only) with zero CPU overhead when neutral.'
      },
      '5': {
        title: '05 · FIR Convolver + 64-bit Reverb + 4× True-Peak + TPDF',
        tech: 'ITU-R BS.1770-5 · StereoFreeverb64 · O(1) Look-ahead · .wav IR Convolver',
        desc: 'Partitioned Overlap-Save Impulse Response convolution (.wav IRs or 3 presets), 64-bit Stereo Reverb (StereoFreeverb64), 4× oversampled True-Peak limiter, and TPDF noise-shaped dithering for wired DACs and Bluetooth codecs (LDAC/AAC).'
      },
      '6': {
        title: '06 · Smart Silence Trim + Dual-Deck Gapless / Crossfade',
        tech: '0 samples silence · Equal-Power cos/sin · SincResampler',
        desc: 'Intelligent leading/trailing silence trimming (SilenceTrimAnalyzer) and sample-accurate Deck A ↔ Deck B transitions directly inside the Oboe/AAudio real-time callback: 0-sample gapless, deterministic Repeat-One, and equal-power crossfade.'
      },
      '7': {
        title: '07 · Read-Only FFT Telemetry PCM Tap',
        tech: '1024-pt Radix-2 FFT · 28 log bands · 3 AGCs · playAtMs sync',
        desc: 'Extracts 28 logarithmic bands, 4 musical stems (Kick, Vocal, Snare, Hi-Hat), and L/R Lissajous scope without modifying the audio path, latency-aligned to the 12 HDR shaders, MilkDrop 2, ISF/GLSL Studio, and all 16 skins.'
      }
    } : {
      '1': {
        title: '01 · Preamp + ReplayGain + Auto-Headroom',
        tech: 'double 64-bit · Anti-zipper 10 ms · Target -14 dBFS',
        desc: 'Lee tags REPLAYGAIN_TRACK/ALBUM_GAIN (o estima sonoridad RMS) con rampa exponencial anti-zipper de 10 ms y reserva automática de margen dinámico para que ninguna banda EQ o fader SSL sature la cadena.'
      },
      '2': {
        title: '02 · PEQ 10 Bandas + AutoEQ (54 perfiles) + Consola SSL',
        tech: 'Cytomic TPT SVF 64-bit · De-Cramping / Natural Phase 2× HIIR · M/S/L/R',
        desc: 'Ecualizador paramétrico de 10 bandas en doble precisión con importador AutoEq/EqualizerAPO (.txt), perfiles automáticos por dispositivo de salida y superposición no destructiva de los 4 faders táctiles de la Consola SSL-4000.'
      },
      '3': {
        title: '03 · Crossfeed Binaural BS2B + Compensación ISO 226',
        tech: 'BS2B 1/2/3/5 + Studio Woodworth ITD · SR-invariante',
        desc: 'Reconstruye el cruce acústico natural entre altavoces para eliminar la fatiga de audífonos cerrados e IEMs, manteniendo precisión de fase a cualquier frecuencia de muestreo.'
      },
      '4': {
        title: '04 · Imagen Estéreo, Mono/Balance y Aislador Vocal STFT',
        tech: 'M/S Width + Mono-Maker HP + HPSS en tiempo real (0% CPU en 0)',
        desc: 'Control continuo de balance L–R, modo mono, anchura estéreo y aislador vocal clásico (-1.0 Karaoke a +1.0 Solo Voz) sin costo de CPU cuando permanece neutro.'
      },
      '5': {
        title: '05 · Convolver FIR + Reverb 64-bit + True-Peak 4× + TPDF',
        tech: 'ITU-R BS.1770-5 · StereoFreeverb64 · Look-ahead O(1) · Convolver .wav IR',
        desc: 'Convolución de Impulse Responses (.wav propios o 3 presets), Reverb Estéreo 64-bit (StereoFreeverb64), limitador True-Peak con oversampling 4× y dithering TPDF con noise-shaping para proteger DACs cableados y códecs Bluetooth (LDAC/AAC).'
      },
      '6': {
        title: '06 · Smart Silence Trim + Dual-Deck Gapless / Crossfade',
        tech: '0 muestras de silencio · Equal-Power cos/sin · SincResampler',
        desc: 'Omisión inteligente de silencios en cabecera/cola (SilenceTrimAnalyzer) y transición directa dentro del mismo callback RT de Oboe/AAudio entre Deck A y Deck B: gapless exacto de 0 muestras, Repeat-One determinista y crossfade de potencia constante.'
      },
      '7': {
        title: '07 · Tap PCM de Telemetría FFT (Solo Lectura)',
        tech: 'FFT Radix-2 1024-pt · 28 bandas · 3 AGCs · playAtMs',
        desc: 'Extrae sin modificar el audio 28 bandas logarítmicas, 4 canales musicales (Bombo, Voz, Tarola, Platillos) y osciloscopio estéreo L/R sellados con latencia exacta hacia los 12 shaders HDR, MilkDrop 2, Estudio ISF/GLSL y los 16 estilos.'
      }
    };
    stageBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const info = DSP_INFO[btn.dataset.dspStage];
        if (!info || !stageDetail) return;
        stageBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
        stageDetail.innerHTML =
          `<div class="sgm-dsp-head"><span class="sgm-dsp-title">${info.title}</span><span class="sgm-dsp-tech">${info.tech}</span></div><p>${info.desc}</p>`;
      });
    });

    // 3. Filtro de galería de 15 capturas + Lightbox con navegación (‹ / › / teclado)
    const shotBtns = document.querySelectorAll('[data-shot-filter]');
    const shotCards = Array.from(document.querySelectorAll('[data-shot-cat]'));
    shotBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const cat = btn.dataset.shotFilter;
        shotBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
        shotCards.forEach((card) => {
          card.style.display = (cat === 'all' || card.dataset.shotCat === cat) ? '' : 'none';
        });
      });
    });

    const lb = document.getElementById('sgm-lightbox');
    const lbImg = document.getElementById('sgm-lightbox-img');
    const lbCap = document.getElementById('sgm-lightbox-cap');
    const lbCount = document.getElementById('sgm-lightbox-count');
    const lbClose = document.getElementById('sgm-lightbox-close');
    const lbPrev = document.getElementById('sgm-lightbox-prev');
    const lbNext = document.getElementById('sgm-lightbox-next');
    if (lb && lbImg) {
      let visibleImgs = [];
      let currentIdx = 0;

      const getVisibleImgs = () =>
        Array.from(document.querySelectorAll('.sgm-shot-card'))
          .filter((card) => card.style.display !== 'none')
          .map((card) => card.querySelector('img'))
          .filter(Boolean);

      const renderLightbox = () => {
        const img = visibleImgs[currentIdx];
        if (!img) return;
        lbImg.src = img.src;
        lbImg.alt = img.alt;
        if (lbCount) lbCount.textContent = `${currentIdx + 1} / ${visibleImgs.length}`;
        if (lbCap) {
          const cap = img.closest('figure')?.querySelector('figcaption');
          lbCap.textContent = cap ? cap.textContent.replace(/\s+/g, ' ').trim() : img.alt;
        }
      };

      const openLb = (img) => {
        visibleImgs = getVisibleImgs();
        currentIdx = Math.max(0, visibleImgs.indexOf(img));
        renderLightbox();
        lb.hidden = false;
      };

      const stepLb = (delta) => {
        if (!visibleImgs.length) return;
        currentIdx = (currentIdx + delta + visibleImgs.length) % visibleImgs.length;
        renderLightbox();
      };

      document.querySelectorAll('.sgm-shot-card img').forEach((img) => {
        img.style.cursor = 'zoom-in';
        img.addEventListener('click', () => openLb(img));
      });
      const closeLb = () => { lb.hidden = true; };
      if (lbClose) lbClose.addEventListener('click', closeLb);
      if (lbPrev) lbPrev.addEventListener('click', () => stepLb(-1));
      if (lbNext) lbNext.addEventListener('click', () => stepLb(1));
      lb.addEventListener('click', (e) => { if (e.target === lb) closeLb(); });
      document.addEventListener('keydown', (e) => {
        if (lb.hidden) return;
        if (e.key === 'Escape') closeLb();
        else if (e.key === 'ArrowLeft') stepLb(-1);
        else if (e.key === 'ArrowRight') stepLb(1);
      });
    }

    // 4. Video promo oficial: overlay click-to-play + capítulos interactivos (preload="none" safe)
    const promoVideo = document.getElementById('sgm-promo-video');
    const promoOverlay = document.getElementById('sgm-reel-play');
    const chapterBtns = Array.from(document.querySelectorAll('[data-reel-seek]'));
    if (promoVideo) {
      if (promoOverlay) {
        promoVideo.controls = false;
      }
      const hideOverlay = () => {
        promoVideo.controls = true;
        if (promoOverlay) promoOverlay.classList.add('is-hidden');
      };
      const showOverlay = () => {
        if (promoOverlay) promoOverlay.classList.remove('is-hidden');
      };
      if (promoOverlay) {
        promoOverlay.addEventListener('click', () => {
          hideOverlay();
          promoVideo.play().catch(() => {});
        });
      }
      promoVideo.addEventListener('play', hideOverlay);
      promoVideo.addEventListener('ended', showOverlay);

      const syncActiveChapter = (sec) => {
        let activeBtn = chapterBtns[0] || null;
        for (const btn of chapterBtns) {
          const t = parseFloat(btn.dataset.reelSeek || '0');
          if (sec + 0.35 >= t) activeBtn = btn;
        }
        chapterBtns.forEach((b) => b.classList.toggle('is-active', b === activeBtn));
      };

      chapterBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          const sec = parseFloat(btn.dataset.reelSeek || '0');
          hideOverlay();
          syncActiveChapter(sec);
          const seekAndPlay = () => {
            try { promoVideo.currentTime = sec; } catch (_) {}
            promoVideo.play().catch(() => {});
          };
          if (promoVideo.readyState >= 1) {
            seekAndPlay();
          } else {
            promoVideo.addEventListener('loadedmetadata', () => {
              seekAndPlay();
              if (sec > 0) {
                promoVideo.addEventListener('canplay', () => {
                  if (promoVideo.currentTime < sec - 1) {
                    try { promoVideo.currentTime = sec; } catch (_) {}
                  }
                }, { once: true });
              }
            }, { once: true });
            promoVideo.load();
          }
        });
      });

      promoVideo.addEventListener('timeupdate', () => {
        if (!chapterBtns.length) return;
        syncActiveChapter(promoVideo.currentTime);
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { initPage(); initPageWidgets(); });
  } else {
    initPage();
    initPageWidgets();
  }
})();
