/* ============================================================================
 * SINTAXIS G MUSIC — Live WebGL 1.0 Sinestesia Shader Studio + Modularizador
 * Ejecuta en el navegador los mismos 31 shaders GLSL ES 1.00 HDR + anillo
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
      cat: 'classic',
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
      cat: 'classic',
      name: '✦ Pulso Cyber',
      tag: 'Rejilla hexagonal cuántica HDR',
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
      cat: 'classic',
      name: '✦ Cromado Líquido',
      tag: 'Mercurio 3D + normales analíticas + Fresnel',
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
      cat: 'classic',
      name: '✦ Horizonte Synth',
      tag: 'Rejilla Outrun analítica + cordillera FFT',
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
      cat: 'classic',
      name: '✦ Corona Solar',
      tag: 'Eclipse 360° + llamaradas FFT',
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
      cat: 'classic',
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
      cat: 'classic',
      name: '✦ Caleidoscopio',
      tag: 'Mandala espejo 8× estilo MilkDrop',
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
      cat: 'classic',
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
      cat: 'classic',
      name: '✦ Nebulosa Plasma',
      tag: 'Domain warping 3 capas + campo estelar',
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
      cat: 'classic',
      name: '✦ Túnel 3D',
      tag: 'Túnel polar continuo + deriva Lissajous',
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
      cat: 'classic',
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
      cat: 'classic',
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
    },
    {
      id: 'chladni_plate',
      cat: 'elegant',
      name: '✦ Placa de Chladni',
      tag: 'Modos nodales acústicos de Chladni',
      body: `
float chladniMode(vec2 q, float n, float m) {
    return cos(n * PI * q.x) * cos(m * PI * q.y) - cos(m * PI * q.x) * cos(n * PI * q.y);
}
void main() {
    Ctx c = initCtx();
    float t = mod(uAudioTime * 0.30 + uTime * 0.14, TAU * 64.0), r = length(c.p);
    float zm = exp(-(0.008 + c.bt * 0.011) * c.dt);
    vec2 tg = vec2(-c.p.y, c.p.x) / (r + 0.14);
    vec3 prev = samplePrevChroma(pToUv(rot2(0.0022 * c.dt) * c.p * zm, c.sc), (tg / c.sc) * (0.0010 + c.fx * 0.0016) * c.e);

    vec2 q = rot2(sin(t * 0.22) * 0.28 + mod(uTime * 0.04, TAU)) * c.p * (1.58 - c.bs * 0.12);
    vec4 sR = specSmooth(clamp(r * 1.45, 0.02, 0.98));
    float ph = 0.5 + 0.5 * sin(t * 0.42 + c.v * 0.45);
    float ph2 = 0.5 + 0.5 * cos(t * 0.27);
    float zA = mix(chladniMode(q, 2.0, 5.0), chladniMode(q, 3.0, 6.0), ph);
    float zB = mix(chladniMode(q, 4.0, 7.0), chladniMode(q, 2.0, 7.0), ph);
    float ch = mix(zA, zB, ph2) + (sR.g - 0.25) * 0.22 * cos(r * 10.0 - t * 2.2);

    float lineSharp = max(24.0 - c.bt * 5.0, 12.0);
    float node = exp(-abs(ch) * lineSharp);
    float halo = exp(-abs(ch) * 6.5);
    float grain = 0.72 + 0.28 * sin(q.x * 58.0 + t * 2.0) * cos(q.y * 58.0 - t * 1.7);
    float plateMask = smoothstep(0.56, 0.40, r);
    float rim = exp(-abs(r - (0.45 + c.bs * 0.025)) * 46.0) * (0.45 + c.bt * 0.65);

    vec3 cGold = mix(c.cP, vec3(1.0, 0.92, 0.76), 0.42);
    vec3 sandCol = mix(cGold, c.cS, clamp(r * 1.6 + 0.2 * sin(t + r * 6.0), 0.0, 1.0));
    vec3 spk = vec3(1.0, 0.98, 0.94) * starLayer(q * 1.35, 22.0, t, 0.78) * node * (0.55 + c.h * 1.25 + sR.b * 0.85);
    vec3 fresh = (mix(sandCol, vec3(1.0, 0.97, 0.92), 0.48) * node * grain * (0.68 + sR.r * 0.85 + c.bt * 0.52)
                + sandCol * halo * (0.14 + c.v * 0.26)
                + spk) * plateMask
               + mix(c.cS, cGold, 0.5) * rim * (0.55 + sR.r * 0.55);
    gl_FragColor = blendFb(prev, fresh, 0.83 + c.e * 0.03, 0.19 + c.e * 0.36, c.dt);
}`
    },
    {
      id: 'iridescent_film',
      cat: 'elegant',
      name: '✦ Membrana Iridiscente',
      tag: 'Interferencia óptica de película delgada',
      body: `
void main() {
    Ctx c = initCtx();
    float t = mod(uAudioTime * 0.34 + uTime * 0.16, TAU * 64.0), r = length(c.p);
    vec2 flow = vec2(sin(c.p.y * 3.4 + t * 0.8), cos(c.p.x * 3.2 - t * 0.7)) * (0.0024 + c.v * 0.0020) * c.dt;
    vec3 prev = samplePrevChroma(pToUv(c.p - flow, c.sc), (flow / c.sc) * (0.65 + c.fx * 0.8));

    vec2 q = c.p * 2.25;
    q += vec2(sin(q.y * 1.9 + t * 0.90 + c.bs * 0.75), cos(q.x * 1.7 - t * 0.80)) * (0.46 + c.v * 0.30);
    q += vec2(cos(q.y * 2.7 - t * 1.20), sin(q.x * 2.5 + t * 1.00)) * (0.24 + c.bs * 0.22);
    vec4 sR = specSmooth(clamp(r * 1.30, 0.02, 0.98));

    float h1 = sin(q.x * 2.1 + t * 0.7) * cos(q.y * 1.9 - t * 0.6);
    float h2 = sin(length(q) * 3.0 - t * 1.35 + c.bs * 1.5);
    float thick = 1.15 + h1 * 0.72 + h2 * (0.45 + sR.g * 0.50) + r * 0.90;
    // Interferencia óptica física de película delgada con valles oscuros OLED
    vec3 thinFilm = 0.5 + 0.5 * cos(TAU * (thick * 0.85 + vec3(0.0, 0.31, 0.64)));
    vec3 palTint = mix(c.cP, c.cS, 0.5 + 0.5 * h1);
    vec3 irid = mix(thinFilm * 0.85, thinFilm * palTint * 1.25, 0.45);

    // Crestas esculpidas + profundidad oscura entre pliegues
    float valley = smoothstep(-0.35, 0.65, h1 * 0.7 + h2 * 0.45);
    float ridge = pow(max(abs(sin(q.x * 3.1 - q.y * 2.6 + t * 0.85)), 0.0001), 4.5);
    float spec = pow(max(0.5 + 0.5 * cos(q.x * 4.4 + q.y * 3.7 - t * 1.7), 0.0001), 22.0);
    float bubbleRim = exp(-abs(r - (0.37 + c.bs * 0.035 + sR.r * 0.035)) * 28.0);
    float vig = smoothstep(1.22, 0.18, r);

    vec3 fresh = (irid * (valley * 0.24 + ridge * 0.62) * (0.38 + sR.r * 0.52 + c.v * 0.28)
                + mix(irid, vec3(1.0, 0.97, 0.95), 0.55) * spec * (0.28 + c.h * 0.72 + c.bt * 0.40)
                + mix(thinFilm, vec3(1.0), 0.35) * bubbleRim * (0.32 + c.bt * 0.48 + sR.b * 0.35)) * vig;
    gl_FragColor = blendFb(prev, fresh, 0.82 + c.e * 0.025, 0.16 + c.e * 0.26, c.dt);
}`
    },
    {
      id: 'spectral_prism',
      cat: 'elegant',
      name: '✦ Prisma Espectral',
      tag: 'Dispersión cromática + espectro de 7 haces',
      body: `
float sdEqTri(vec2 p, float r) {
    const float k = 1.7320508;
    p.x = abs(p.x) - r;
    p.y = p.y + r / k;
    if (p.x + k * p.y > 0.0) p = vec2(p.x - k * p.y, -k * p.x - p.y) * 0.5;
    p.x -= clamp(p.x, -2.0 * r, 0.0);
    return -length(p) * sign(p.y);
}
void main() {
    Ctx c = initCtx();
    float t = mod(uAudioTime * 0.42 + uTime * 0.18, TAU * 64.0);
    vec3 prev = samplePrevChroma(vUv - vec2(0.0014 * c.dt, 0.0), vec2(0.0012 + c.fx * 0.0016, 0.0) * c.e);

    vec2 pc = c.p - vec2(-0.07, -0.02);
    float triR = 0.215 + c.bt * 0.012;
    float dTri = sdEqTri(pc, triR);
    float inTri = smoothstep(0.008, -0.008, dTri);
    float triEdge = exp(-abs(dTri) * 85.0);
    float triGlow = exp(-abs(dTri) * 18.0);

    // 1. Haz incidente blanco-plata desde la izquierda
    float beamInY = -0.045 + (pc.x + 0.11) * 0.24;
    float inSide = smoothstep(0.03, -0.09, pc.x) * (1.0 - inTri * 0.85);
    float dIn = abs(pc.y - beamInY);
    float inBeam = (exp(-dIn * 95.0) * 1.15 + exp(-dIn * 20.0) * 0.32) * inSide;
    vec3 fresh = mix(vec3(0.95, 0.97, 1.0), c.cP, 0.16) * inBeam * (0.72 + c.e * 0.58 + c.bt * 0.55);

    // 2. Caústica interna refractada dentro del triángulo
    float intSlope = mix(0.24, -0.14, clamp((pc.x + 0.12) / 0.24, 0.0, 1.0));
    float intW = 0.014 + clamp((pc.x + 0.12) * 0.22, 0.0, 0.07);
    float intCone = exp(-abs(pc.y - (-0.045 + (pc.x + 0.11) * intSlope)) / max(intW, 0.008)) * inTri;
    fresh += mix(vec3(1.0, 0.96, 0.92), mix(c.cP, c.cS, 0.5), clamp((pc.x + 0.08) * 4.5, 0.0, 1.0))
           * intCone * (0.65 + c.v * 0.55 + c.bt * 0.35);

    // 3. Abanico de 7 rayos dispersados en espectro real ligado a FFT
    float outMask = smoothstep(-0.02, 0.09, pc.x) * (1.0 - inTri);
    if (outMask > 0.001) {
        float ox = max(pc.x - 0.06, 0.0);
        for (int i = 0; i < 7; i++) {
            float fi = float(i), ni = fi / 6.0;
            vec4 b = specSmooth(0.06 + ni * 0.88);
            float slope = mix(0.06, -0.44, ni) + sin(t * 1.3 + fi * 0.8) * 0.012 * (0.4 + c.v);
            float startY = mix(-0.005, -0.055, ni);
            float rayY = startY + ox * slope + sin(ox * 16.0 - t * 3.8 + fi) * (0.003 + b.b * 0.010);
            float spread = 0.009 + ox * (0.042 + b.r * 0.022);
            float dRay = abs(pc.y - rayY);
            float core = exp(-dRay / max(spread * 0.38, 0.003));
            float haze = exp(-dRay / max(spread * 1.85, 0.012)) * 0.34;
            vec3 specCol = 0.55 + 0.45 * cos(TAU * (ni * 0.78 + vec3(0.0, 0.33, 0.67)));
            vec3 rayCol = mix(specCol, mix(c.cP, c.cS, ni), 0.24);
            fresh += (mix(rayCol, vec3(1.0), 0.25) * core + rayCol * haze) * outMask
                   * (0.28 + b.r * 0.92 + b.b * 0.42 + c.bt * 0.22);
        }
    }

    // 4. Bordes cristalinos del prisma + destello en el vértice de entrada
    vec3 glassCol = mix(vec3(0.88, 0.95, 1.0), c.cS, 0.32);
    fresh += glassCol * (triEdge * (0.95 + c.h * 0.65) + triGlow * (0.18 + c.v * 0.22));
    fresh += vec3(1.0, 0.98, 0.95) * exp(-length(pc - vec2(-0.105, -0.042)) * 18.0) * (0.45 + c.bt * 0.75 + c.fx * 0.35);
    fresh += mix(c.cP, vec3(0.9, 0.95, 1.0), 0.5) * starLayer(c.p + vec2(t * 0.01, 0.0), 18.0, t, 0.87) * (0.25 + c.h * 0.75);
    gl_FragColor = blendFb(prev, fresh, 0.80 + c.e * 0.03, 0.22 + c.e * 0.40, c.dt);
}`
    },
    {
      id: 'water_caustics',
      cat: 'elegant',
      name: '✦ Cáusticas de Agua',
      tag: 'Red refractiva de cáusticas submarinas',
      body: `
float causticNet(vec2 p, float t) {
    vec2 w = p;
    w += vec2(sin(p.y * 1.6 + t * 0.85), cos(p.x * 1.5 - t * 0.72)) * 0.62;
    w += vec2(cos(w.y * 2.1 - t * 1.05), sin(w.x * 2.0 + t * 0.92)) * 0.38;
    float f1 = exp(-abs(sin(w.x * 2.4 + t * 0.6) + cos(w.y * 2.4 - t * 0.5)) * 5.2);
    vec2 w2 = rot2(0.78) * p * 1.35;
    w2 += vec2(cos(w2.y * 1.8 - t * 0.95), sin(w2.x * 1.7 + t * 0.82)) * 0.55;
    float f2 = exp(-abs(sin(w2.x * 2.6 - t * 0.7) + cos(w2.y * 2.6 + t * 0.65)) * 5.8);
    return clamp(f1 * 0.75 + f2 * 0.65 + f1 * f2 * 0.90, 0.0, 1.8);
}
void main() {
    Ctx c = initCtx();
    float t = mod(uAudioTime * 0.40 + uTime * 0.22, TAU * 64.0), r = length(c.p);
    vec2 drift = vec2(sin(c.p.y * 3.0 + t * 0.7), cos(c.p.x * 2.8 - t * 0.6)) * (0.0020 + c.v * 0.0016) * c.dt;
    vec3 prev = samplePrevChroma(pToUv(c.p - drift, c.sc), vec2(0.0010 + c.h * 0.0012, 0.0006) * c.e);

    vec4 sR = specSmooth(clamp(r * 1.35, 0.02, 0.98));
    vec2 wp = c.p * (2.6 - c.bs * 0.18) + vec2(t * 0.14, -t * 0.09);
    // Dispersión prismática real de luz solar refractada en agua cristalina
    float disp = 0.040 + c.fx * 0.042;
    float cR = causticNet(wp + vec2(disp, 0.0), t);
    float cG = causticNet(wp, t + 0.04);
    float cB = causticNet(wp - vec2(disp, disp * 0.5), t + 0.08);
    vec3 caust = vec3(cR, cG, cB);

    // Onda concéntrica suave al beat sobre la superficie del agua
    float ripR = fract(uAudioTime * 0.34 + 0.15) * 0.85;
    float ripple = exp(-abs(r - ripR) * 32.0) * (1.0 - smoothstep(0.15, 0.85, ripR)) * (c.bt * 0.65 + c.bs * 0.28);
    vec3 deepCol = mix(c.cP * 0.10, vec3(0.01, 0.10, 0.18), 0.60);
    vec3 lightCol = mix(c.cP, mix(c.cS, vec3(0.68, 0.96, 1.0), 0.58), 0.55);
    vec3 fresh = deepCol * (0.40 + c.e * 0.25)
               + caust * lightCol * (0.48 + sR.r * 0.62 + c.h * 0.35)
               + mix(lightCol, vec3(1.0), 0.60) * ripple * (0.35 + caust.g * 0.85);
    gl_FragColor = blendFb(prev, fresh, 0.78 + c.e * 0.025, 0.20 + c.e * 0.30, c.dt);
}`
    },
    {
      id: 'velvet_ribbon',
      cat: 'elegant',
      name: '✦ Seda Velour',
      tag: 'Cintas de seda velour con luz lateral',
      body: `
void main() {
    Ctx c = initCtx();
    float t = mod(uAudioTime * 0.32 + uTime * 0.16, TAU * 64.0);
    vec3 prev = samplePrev(pToUv(c.p - vec2(0.0012 * sin(c.p.y * 3.0 + t), 0.0020 + c.v * 0.0015) * c.dt, c.sc));

    vec4 sX = specSmooth(0.05 + vUv.x * 0.90);
    vec3 cGold = mix(c.cS, vec3(1.0, 0.88, 0.68), 0.38);
    vec3 col = vec3(0.0);

    for (int i = 0; i < 4; i++) {
        float fi = float(i), ni = fi / 3.0;
        float fr = 2.1 + fi * 0.78;
        float ph = t * (0.62 + fi * 0.16) + fi * 1.55;
        float wave = 0.13 * sin(c.p.x * fr + ph) + 0.065 * cos(c.p.x * (fr * 1.85) - ph * 0.75)
                   + (sX.g - 0.24) * (0.12 + c.v * 0.10) * (1.0 - ni * 0.35);
        float slope = 0.13 * fr * cos(c.p.x * fr + ph) - 0.065 * fr * 1.85 * sin(c.p.x * (fr * 1.85) - ph * 0.75);
        float cy = (-0.32 + ni * 0.64) * mix(1.0, c.sc.y, 0.42) + wave;
        float dy = c.p.y - cy;

        // Sombra aterciopelada profunda debajo del pliegue + brillo rasante satinado en la cresta
        float drape = exp(-abs(dy) * (13.0 - c.v * 2.0)) * smoothstep(-0.14, 0.03, dy);
        float crest = exp(-abs(dy) * (58.0 - c.bt * 10.0));
        float sheen = clamp(0.42 + 0.58 * (1.0 / sqrt(1.0 + slope * slope)) + 0.22 * sin(c.p.x * 6.0 - t + fi), 0.0, 1.25);
        vec3 foldTint = mix(c.cP, c.cS, clamp(ni * 0.85 + 0.15 * sin(c.p.x * 2.5 + t * 0.5), 0.0, 1.0));
        col += foldTint * drape * sheen * (0.20 + sX.r * 0.30 + c.bs * 0.16)
             + mix(cGold, vec3(1.0, 0.96, 0.90), 0.26) * crest * sheen * (0.34 + c.h * 0.55 + sX.b * 0.40 + c.bt * 0.28);
    }
    gl_FragColor = blendFb(prev, col, 0.82 + c.e * 0.022, 0.16 + c.e * 0.24, c.dt);
}`
    },
    {
      id: 'prism_glass',
      cat: 'elegant',
      name: '✦ Vidrio Estriado',
      tag: 'Refracción en vidrio arquitectónico estriado',
      body: `
vec3 glassScene(vec2 p, float t, Ctx c) {
    vec3 acc = vec3(0.0);
    for (int i = 0; i < 4; i++) {
        float fi = float(i);
        vec2 cen = vec2(sin(t * (0.52 + fi * 0.17) + fi * 1.75) * 0.62,
                        cos(t * (0.42 + fi * 0.19) + fi * 2.15) * 0.32);
        vec4 b = specSample(0.08 + fi * 0.26);
        float falloff = max(13.5 - b.g * 3.0 - c.bs * 1.5, 6.5);
        float g = exp(-dot(p - cen, p - cen) * falloff);
        vec3 col = mix(c.cP, c.cS, fi / 3.0);
        if (i == 3) col = hueShift(c.cS, 0.95);
        acc += col * g * (0.34 + b.r * 0.52 + c.bt * 0.22);
    }
    float diag = exp(-abs(p.y - sin(p.x * 3.0 + t * 0.9) * 0.24) * (20.0 - c.v * 3.5));
    acc += mix(c.cS, c.cP, 0.5) * diag * (0.20 + c.v * 0.36);
    return acc;
}
void main() {
    Ctx c = initCtx();
    float t = mod(uAudioTime * 0.36 + uTime * 0.18, TAU * 64.0);
    vec3 prev = samplePrev(vUv);

    // 22 acanaladuras cilíndricas arquitectónicas (fluted glass) con refracción 1D + dispersión RGB
    float flutes = 22.0;
    float fxPos = (c.p.x / max(c.sc.x, 1.0) + 0.5) * flutes;
    float cell = fract(fxPos) - 0.5;
    float normalX = sin(cell * PI);
    float bend = (0.095 + c.bs * 0.032) * normalX;
    float disp = 0.024 + c.fx * 0.024;

    vec3 refr;
    refr.r = glassScene(c.p + vec2(bend + disp, bend * 0.18), t, c).r;
    refr.g = glassScene(c.p + vec2(bend, 0.0), t, c).g;
    refr.b = glassScene(c.p + vec2(bend - disp, -bend * 0.18), t, c).b;

    // Brillo especular fino en la arista del vidrio + contraste oscuro entre acanaladuras
    float ridgeSpec = pow(max(1.0 - abs(cell - 0.22) * 6.0, 0.0001), 8.0);
    float seamDark = smoothstep(0.50, 0.34, abs(cell));
    vec3 fresh = refr * (0.25 + 0.80 * seamDark)
               + mix(mix(c.cP, c.cS, 0.5), vec3(1.0, 0.98, 0.96), 0.45) * ridgeSpec * (0.09 + c.h * 0.34 + c.bt * 0.18);
    gl_FragColor = blendFb(prev, fresh, 0.74 + c.e * 0.025, 0.22 + c.e * 0.28, c.dt);
}`
    },
    {
      id: 'bokeh_rain',
      cat: 'elegant',
      name: '✦ Lluvia Bokeh',
      tag: 'Lluvia nocturna y círculos bokeh HDR',
      body: `
float bokehLayer(vec2 p, float scale, float t, float beat, float seed, out float hVal) {
    vec2 g = p * scale;
    vec2 id = floor(g);
    vec2 f = fract(g) - 0.5;
    float r = hash21(id + seed);
    hVal = r;
    if (r < 0.54) return 0.0;
    vec2 off = vec2(fract(r * 13.7) - 0.5, fract(r * 29.3) - 0.5) * 0.44;
    off.y += sin(t * (0.7 + r * 0.8) + r * TAU) * 0.08;
    float rad = (0.14 + fract(r * 41.1) * 0.18) * (1.0 + beat * 0.16);
    float d = length(f - off);
    // Disco bokeh real de cámara: interior suave + aro óptico ligeramente más brillante
    float disc = smoothstep(rad + 0.04, rad - 0.05, d);
    float rim = exp(-abs(d - rad * 0.86) * 28.0) * 0.52;
    float pulse = 0.62 + 0.38 * sin(t * (1.4 + r * 2.2) + r * TAU);
    return (disc * 0.58 + rim) * pulse;
}
void main() {
    Ctx c = initCtx();
    float t = mod(uAudioTime * 0.32 + uTime * 0.18, TAU * 64.0);
    vec3 prev = samplePrev(vUv + vec2(0.0, 0.0014 * c.dt));

    vec3 cWarm = mix(c.cS, vec3(1.0, 0.78, 0.52), 0.45);
    vec3 fresh = mix(c.cP * 0.06, c.cS * 0.04, clamp(vUv.y, 0.0, 1.0));
    float hv1 = 0.0, hv2 = 0.0, hv3 = 0.0;

    float b1 = bokehLayer(c.p + vec2(t * 0.025, -t * 0.015), 3.2, t, c.bt, 1.7, hv1);
    float b2 = bokehLayer(c.p + vec2(-t * 0.035, -t * 0.025), 5.6, t, c.bt, 9.3, hv2);
    float b3 = bokehLayer(c.p + vec2(t * 0.018, -t * 0.042), 9.0, t, c.bt, 23.1, hv3);

    vec4 s1 = specSample(0.10 + hv1 * 0.75);
    vec4 s2 = specSample(0.15 + hv2 * 0.75);
    fresh += mix(c.cP, cWarm, hv1) * b1 * (0.40 + c.bs * 0.42 + s1.g * 0.52);
    fresh += mix(c.cS, cWarm, fract(hv2 * 3.1)) * b2 * (0.34 + c.v * 0.44 + s2.r * 0.48);
    fresh += mix(c.cP, vec3(1.0, 0.96, 0.92), 0.48) * b3 * (0.26 + c.h * 0.62);

    // Gotas discretas de lluvia resbalando por el cristal (cortas y delicadas)
    vec2 rg = vec2(c.p.x * 22.0, c.p.y * 5.0 + t * 2.2);
    vec2 rCell = floor(rg);
    float rRnd = hash21(rCell + vec2(4.2, 1.9));
    vec2 rf = fract(rg);
    float dropHead = smoothstep(0.10, 0.015, length((rf - vec2(0.5, 0.14)) * vec2(1.0, 2.2)));
    float dropTail = smoothstep(0.08, 0.01, abs(rf.x - 0.5)) * smoothstep(0.14, 0.22, rf.y) * smoothstep(0.46, 0.18, rf.y) * 0.45;
    float drop = (dropHead + dropTail) * step(0.74, rRnd);
    fresh += mix(c.cS, vec3(0.92, 0.97, 1.0), 0.65) * drop * (0.26 + c.h * 0.65 + c.fx * 0.35);
    gl_FragColor = blendFb(prev, fresh, 0.83 + c.e * 0.025, 0.19 + c.e * 0.32, c.dt);
}`
    },
    {
      id: 'topo_contour',
      cat: 'elegant',
      name: '✦ Curvas Topográficas',
      tag: 'Curvas de nivel topográficas dinámicas',
      body: `
float topoHeight(vec2 p, float t, float bs, float v) {
    float h = 0.48 * sin(p.x * 2.2 + t * 0.55) * cos(p.y * 2.0 - t * 0.42);
    h += 0.30 * sin((p.x * 0.8 + p.y * 0.6) * 3.8 - t * 0.75 + bs * 0.9);
    h += 0.18 * cos(length(p) * 5.2 - t * 0.95 + v * 1.1);
    return h;
}
void main() {
    Ctx c = initCtx();
    float t = mod(uAudioTime * 0.34 + uTime * 0.16, TAU * 64.0), r = length(c.p);
    vec3 prev = samplePrev(pToUv(c.p - vec2(0.0, 0.0018 * c.dt), c.sc));

    vec2 q = c.p * 1.55;
    vec4 sR = specSmooth(clamp(0.04 + vUv.x * 0.92, 0.02, 0.98));
    float e = 0.012;
    float h0 = topoHeight(q, t, c.bs, c.v) + sR.g * 0.34 * exp(-abs(c.p.y) * 2.6);
    float hx = topoHeight(q + vec2(e, 0.0), t, c.bs, c.v) - topoHeight(q - vec2(e, 0.0), t, c.bs, c.v);
    float hy = topoHeight(q + vec2(0.0, e), t, c.bs, c.v) - topoHeight(q - vec2(0.0, e), t, c.bs, c.v);
    float grad = max(length(vec2(hx, hy)) / (2.0 * e), 0.18);

    // Curvas de nivel normalizadas por |∇H| -> grosor uniforme y cero aliasing sin derivadas
    float levels = 8.5;
    float f = fract(h0 * levels);
    float distMinor = min(f, 1.0 - f) / (grad * levels);
    float lineMinor = exp(-distMinor * 95.0);

    float idxF = fract(h0 * (levels * 0.25));
    float distMajor = min(idxF, 1.0 - idxF) / (grad * levels * 0.25);
    float lineMajor = exp(-distMajor * 62.0);

    float elev = clamp(h0 * 0.55 + 0.5, 0.0, 1.0);
    vec3 contourCol = mix(c.cP, c.cS, elev);
    vec3 majorCol = mix(contourCol, vec3(1.0, 0.97, 0.92), 0.52);
    float vig = smoothstep(1.18, 0.18, r);

    vec3 fresh = (contourCol * (0.045 * elev + lineMinor * (0.50 + sR.r * 0.55 + c.v * 0.30))
                + majorCol * lineMajor * (0.68 + c.bt * 0.72 + c.h * 0.45 + sR.b * 0.40)) * vig;
    gl_FragColor = blendFb(prev, fresh, 0.80 + c.e * 0.03, 0.24 + c.e * 0.42, c.dt);
}`
    },
    {
      id: 'ember_drift',
      cat: 'elegant',
      name: '✦ Brasa y Humo',
      tag: 'Brasas ascendentes y chispas reactivas',
      body: `
float sparkLayer(vec2 p, float dens, float t, float rise) {
    vec2 g = vec2(p.x * dens, p.y * dens - t * rise);
    vec2 id = floor(g);
    vec2 f = fract(g) - 0.5;
    float r = hash21(id);
    if (r < 0.76) return 0.0;
    vec2 o = vec2(sin(t * (1.8 + r * 2.5) + r * TAU) * 0.28, fract(r * 19.7) - 0.5) * 0.65;
    float tw = 0.55 + 0.45 * sin(t * (4.0 + r * 6.0) + r * 12.0);
    return smoothstep(0.11, 0.014, length(f - o)) * tw;
}
void main() {
    Ctx c = initCtx();
    float t = mod(uAudioTime * 0.42 + uTime * 0.24, TAU * 64.0);
    // Convección térmica ascendente en feedback
    vec2 conv = vec2(sin(c.p.y * 5.2 + t * 1.4) * (0.0028 + c.v * 0.0018),
                     0.0052 + c.bt * 0.0042 + c.bs * 0.0022) * c.dt;
    vec3 prev = samplePrevChroma(pToUv(c.p - conv, c.sc), vec2(0.0, 0.0012 + c.fx * 0.0014) * c.e);

    vec4 sX = specSmooth(0.04 + vUv.x * 0.92);
    float yB = c.p.y + c.sc.y * 0.5;
    float waveBed = 0.08 + sX.r * 0.16 + c.bs * 0.08 + 0.04 * sin(c.p.x * 6.0 + t * 1.8) * cos(c.p.x * 3.1 - t * 1.2);
    float bed = exp(-max(yB - waveBed, 0.0) * (7.2 - c.bs * 1.8));
    float smoke = 0.5 + 0.5 * sin(c.p.x * 4.5 + sin(c.p.y * 3.8 - t * 1.6) * 1.4 + t * 0.8);

    float sp1 = sparkLayer(c.p, 10.0, t, 1.8 + c.bt * 0.6);
    float sp2 = sparkLayer(c.p + vec2(0.37, 0.12), 18.0, t, 2.7 + c.h * 0.6);
    float fadeTop = smoothstep(c.sc.y * 0.54, -c.sc.y * 0.15, c.p.y);

    vec3 emberDeep = mix(c.cP, vec3(0.95, 0.22, 0.04), 0.64);
    vec3 emberHot = mix(c.cS, vec3(1.0, 0.72, 0.18), 0.68);
    vec3 fresh = emberDeep * bed * (0.28 + smoke * 0.45) * (0.32 + sX.r * 0.55 + c.bs * 0.35)
               + mix(emberHot, vec3(1.0, 0.94, 0.72), 0.52) * (sp1 * (1.45 + c.bt * 1.45) + sp2 * (1.20 + c.h * 1.35)) * (0.50 + 0.50 * fadeTop)
               + emberHot * exp(-abs(yB - waveBed) * 38.0) * (0.40 + sX.b * 0.68 + c.fx * 0.38);
    gl_FragColor = blendFb(prev, fresh, 0.81 + c.e * 0.028, 0.18 + c.e * 0.32, c.dt);
}`
    },
    {
      id: 'spectral_radar',
      cat: 'techno',
      name: '✦ Radar Espectral',
      tag: 'Sonar táctico 360° + contactos por transientes',
      body: `
void main() {
    Ctx c = initCtx();
    float r = length(c.p), ang = safeAtan(c.p);
    // Persistencia real de fósforo CRT (estela larga para los contactos detectados)
    vec3 prev = samplePrev(vUv);

    float maxR = 0.46;
    float inScope = smoothstep(maxR + 0.008, maxR - 0.004, r);

    // Retícula táctica fina y nítida (sin saturar ni en modo Supernova)
    float ringPos = r / (maxR * 0.25);
    float rings = exp(-abs(fract(ringPos + 0.5) - 0.5) * 72.0) * inScope * smoothstep(0.03, 0.06, r);
    float outerRim = exp(-abs(r - maxR) * 110.0);
    float crossHair = (exp(-abs(c.p.x) * 140.0) + exp(-abs(c.p.y) * 140.0)) * inScope;
    // Marcas de grados cada 15° en el borde del radar
    float degTicks = pow(max(abs(cos(ang * 12.0)), 0.0001), 42.0)
                   * smoothstep(maxR - 0.028, maxR - 0.018, r) * smoothstep(maxR + 0.004, maxR - 0.004, r);

    // Haz giratorio suave (borde amplio sin rayos escalonados en el feedback)
    float sweepPhase = mod(uAudioTime * 0.95 + uTime * 0.58, TAU);
    float sweepAng = sweepPhase - PI;
    float dAng = mod(sweepAng - ang + TAU, TAU);
    float sweepWedge = exp(-dAng * 5.2) * inScope * smoothstep(0.012, 0.035, r);
    float sweepBeam = exp(-dAng * 14.0) * inScope * smoothstep(0.010, 0.025, r);

    // Contactos tácticos (puntos redondos reales) que el haz marca al detectar cambios musicales
    // Se estampan con leve dispersión angular y permanecen brillando casi toda la vuelta en el fósforo
    vec3 radCol = mix(c.cP, vec3(0.16, 0.98, 0.64), 0.48);
    vec3 contactCol = mix(c.cS, vec3(1.0, 0.88, 0.42), 0.48);
    vec3 alertCol = mix(c.cS, vec3(1.0, 0.30, 0.24), 0.55);
    vec3 blips = vec3(0.0);

    float sectorIdx = floor(sweepPhase * 5.729578); // 36 sectores discretos (~10° cada uno)
    float sectorGate = exp(-pow((fract(sweepPhase * 5.729578) - 0.5) * 4.2, 2.0));
    for (int i = 0; i < 4; i++) {
        float fi = float(i);
        vec4 sB = specSample(0.07 + fi * 0.27);
        float rnd = hash21(vec2(sectorIdx + fi * 13.7, floor(uTime * 0.9) + fi * 5.3));
        float rnd2 = hash21(vec2(sectorIdx * 3.1 + fi * 7.9, floor(uTime * 0.5) + 2.7));
        // Cambio / transiente real de esa banda + beat/flux global
        float change = sB.b * 1.45 + c.fx * (0.45 + fi * 0.12) + c.bt * (0.65 - fi * 0.12);
        float trigger = smoothstep(0.30, 0.75, change) * step(0.32, rnd) * sectorGate;

        float rTarget = (0.085 + fi * 0.090) + (rnd - 0.35) * 0.090 + (sB.r - 0.35) * 0.035;
        rTarget = clamp(rTarget, 0.072, maxR - 0.035);
        float bAng = sweepAng - (rnd2 * 0.22);
        vec2 bPos = vec2(cos(bAng), sin(bAng)) * rTarget;
        float dDot = length(c.p - bPos);

        // Punto central sólido HDR + halo de fósforo + aro táctico alrededor del contacto fuerte
        float dotCore = smoothstep(0.012, 0.0035, dDot) * 1.8 + exp(-dDot * 95.0) * 1.1;
        float dotHalo = exp(-dDot * 36.0) * 0.38;
        float dotRing = exp(-abs(dDot - 0.022) * 135.0) * 0.55 * step(0.52, change);
        vec3 bTint = (i == 0) ? alertCol : mix(radCol, contactCol, fi / 3.0);
        blips += (mix(bTint, vec3(1.0, 0.99, 0.94), 0.55) * dotCore + bTint * (dotHalo + dotRing)) * trigger * 4.4;
    }

    // Pulso concéntrico sutil de sonar al golpe fuerte del kick
    float pingR = fract(uAudioTime * 0.48) * maxR;
    float ping = exp(-abs(r - pingR) * 72.0) * (1.0 - pingR / maxR) * smoothstep(0.35, 0.95, c.bt) * inScope;

    vec3 graticule = radCol * (rings * 0.11 + crossHair * 0.08 + degTicks * 0.22 + outerRim * (0.28 + c.bt * 0.18))
                   + radCol * sweepWedge * (0.14 + c.e * 0.10)
                   + mix(radCol, vec3(0.95, 1.0, 0.98), 0.45) * sweepBeam * (0.30 + c.bt * 0.16)
                   + mix(radCol, vec3(1.0), 0.35) * ping * 0.42;
    // baseDec 0.955 -> los contactos permanecen visibles casi una vuelta entera rodeándote en el sonar
    gl_FragColor = blendFb(prev, graticule + blips, 0.955, 0.14 + c.e * 0.10, c.dt);
}`
    },
    {
      id: 'led_matrix',
      cat: 'techno',
      name: '✦ Muro LED Club',
      tag: 'Muro LED club con espectro y estrobo suave',
      body: `
void main() {
    Ctx c = initCtx();
    float t = mod(uAudioTime * 0.68 + uTime * 0.30, TAU * 64.0);
    vec3 prev = samplePrev(vUv);

    // Rejilla física de diodos LED circulares sobre negro puro OLED
    float rows = 18.0;
    vec2 grid = (vUv - 0.5) * vec2(rows * (c.sc.x / max(c.sc.y, 0.001)), rows);
    vec2 id = floor(grid) + 0.5;
    vec2 f = fract(grid) - 0.5;
    float diode = smoothstep(0.42, 0.24, length(f));
    float halo = exp(-length(f) * 3.8) * 0.26;

    // Coordenadas normalizadas del diodo para evaluación limpia por celda
    vec2 normCell = id / vec2(rows * 0.5 * (c.sc.x / max(c.sc.y, 0.001)), rows * 0.5);
    float ax = abs(normCell.x), ay = abs(normCell.y);
    float rCell = length(normCell * vec2(c.sc.x / max(c.sc.y, 0.001), 1.0));
    vec4 sCol = specSmooth(clamp(ax * 0.94 + 0.03, 0.02, 0.98));

    // Capa 1: Ecualizador simétrico central de escenario
    float barH = 0.08 + sCol.r * 0.78 + sCol.a * 0.14;
    float barLit = smoothstep(barH + 0.12, barH - 0.08, ay);
    float peakDot = exp(-abs(ay - min(barH + 0.08, 0.96)) * 18.0) * (0.55 + sCol.b * 0.85);

    // Capa 2: Onda geométrica en diamante / anillo al golpe del beat
    float manh = ax * 0.85 + ay * 0.85;
    float waveP = fract(uAudioTime * 0.62);
    float shock = exp(-abs(manh - waveP * 1.65) * 9.5) * (0.45 + c.bt * 1.15);

    // Capa 3: Escáner estroboscópico vertical en transientes
    float scanX = sin(t * 1.6) * 0.95;
    float scan = exp(-abs(normCell.x - scanX) * 14.0) * (0.25 + c.fx * 0.90 + c.h * 0.45);

    vec3 eqCol = mix(c.cP, c.cS, clamp(ay * 1.15, 0.0, 1.0));
    vec3 shockCol = mix(c.cS, hueShift(c.cP, 1.05), 0.5);
    vec3 ledEnergy = eqCol * barLit * (0.55 + sCol.r * 0.65)
                   + mix(eqCol, vec3(1.0, 0.97, 0.95), 0.65) * peakDot
                   + shockCol * shock * (0.55 + c.bs * 0.50)
                   + mix(c.cS, vec3(1.0), 0.55) * scan
                   + c.cP * 0.035;
    // Pequeño brillo central HDR dentro de cada LED activo
    vec3 fresh = ledEnergy * (diode + halo) + ledEnergy * smoothstep(0.18, 0.0, length(f)) * 0.35;
    gl_FragColor = blendFb(prev, fresh, 0.74 + c.e * 0.035, 0.32 + c.e * 0.52, c.dt);
}`
    },
    {
      id: 'acid_vortex',
      cat: 'techno',
      name: '✦ Vórtice Ácido',
      tag: 'Espiral psicodélica hipnótica reactiva',
      body: `
void main() {
    Ctx c = initCtx();
    float t = mod(uAudioTime * 0.68 + uTime * 0.28, TAU * 64.0);
    float r = max(length(c.p), 0.018), ang = safeAtan(c.p);
    float spin = (0.014 + c.bt * 0.018 + c.fx * 0.008) * c.dt;
    float zm = exp(-(0.016 + c.bt * 0.014) * c.dt);
    vec3 prev = samplePrevChroma(pToUv(rot2(spin) * c.p * zm, c.sc),
                                 (c.p / (r + 0.08) / c.sc) * (0.0016 + c.bt * 0.0028 + c.fx * 0.0016) * c.e);

    float logR = log(r + 0.02);
    vec4 sA = specSmooth(0.03 + (0.5 - 0.5 * cos(ang * 3.0)) * 0.94);
    float arm = sin(ang * 6.0 + logR * (5.2 + c.bs * 1.4) - t * 3.4);
    float arm2 = cos(ang * 12.0 - logR * 7.5 + t * 2.6 + sA.g * 2.8);
    float rings = pow(max(abs(sin(logR * 6.5 - t * 3.2 + c.bt * 1.8)), 0.0001), 9.0);

    float rib = pow(max(abs(arm), 0.0001), 8.5);
    float detail = pow(max(abs(arm * arm2), 0.0001), 7.0);
    float fade = smoothstep(0.02, 0.14, r) * smoothstep(1.12, 0.18, r);

    vec3 cAcid = hueShift(c.cS, 1.35 + sin(t * 0.6) * 0.45);
    vec3 baseCol = mix(c.cP, cAcid, 0.5 + 0.5 * sin(logR * 3.2 - t * 1.8));
    vec3 fresh = (baseCol * rib * (0.52 + sA.r * 0.85 + c.bs * 0.40)
                + mix(c.cS, cAcid, 0.5) * detail * (0.36 + c.h * 0.72 + sA.b * 0.48)
                + mix(baseCol, vec3(1.0, 0.97, 0.94), 0.35) * rings * (0.38 + c.bt * 0.80)) * fade
               + mix(cAcid, vec3(1.0), 0.42) * exp(-r * 13.0) * (0.24 + c.bt * 0.52);
    gl_FragColor = blendFb(prev, fresh, 0.78 + c.e * 0.03, 0.15 + c.e * 0.26, c.dt);
}`
    },
    {
      id: 'vector_scope',
      cat: 'techno',
      name: '✦ Vector CRT',
      tag: 'Osciloscopio CRT fósforo + trazas vectoriales',
      body: `
void main() {
    Ctx c = initCtx();
    float t = mod(uAudioTime * 0.72 + uTime * 0.32, TAU * 64.0), r = length(c.p);
    // Persistencia real de fósforo CRT sin distorsión excesiva
    vec3 prev = samplePrev(pToUv(c.p * exp(-0.004 * c.dt), c.sc));

    // Retícula graduada de osciloscopio de laboratorio
    float gridX = exp(-abs(fract(c.p.x * 6.0 + 0.5) - 0.5) * 48.0);
    float gridY = exp(-abs(fract(c.p.y * 6.0 + 0.5) - 0.5) * 48.0);
    float axis = max(exp(-abs(c.p.x) * 85.0), exp(-abs(c.p.y) * 85.0));
    float ringScale = exp(-abs(r - 0.38) * 68.0);
    vec3 phosCol = mix(c.cP, vec3(0.28, 1.0, 0.72), 0.35);

    // Trazo vectorial Lissajous analítico + barrido armónico en 2 trazos entrelazados
    float ang = safeAtan(c.p);
    vec4 sA = specSmooth(0.04 + (abs(ang) / PI) * 0.92);
    float kx = 2.0 + floor(mod(t * 0.14, 3.0));
    float ky = 3.0;
    float amp = 0.24 + c.bs * 0.08 + sA.g * 0.09;

    // Aproximación implícita ultraligera de curva Lissajous + onda de osciloscopio X/Y
    float ph1 = sin(c.p.x * 9.5 + t * 2.2) * cos(c.p.y * 9.5 - t * 1.7 + c.v * 2.2);
    float liss1 = abs(r - (amp * (0.78 + 0.28 * cos(ang * kx + t * 2.4 + c.bs * 1.8) + 0.18 * sin(ang * ky - t * 3.1) + sA.r * 0.32)));
    float liss2 = abs(r - (amp * (0.72 + 0.26 * sin(ang * (kx + 1.0) - t * 2.8 + c.v * 2.0) + 0.14 * ph1)));

    float beam1 = exp(-liss1 * (56.0 - c.bt * 12.0)) + exp(-liss1 * 16.0) * 0.26;
    float beam2 = exp(-liss2 * (52.0 - c.v * 10.0)) + exp(-liss2 * 15.0) * 0.22;

    // Onda horizontal CRT sincronizada al espectro
    vec4 sX = specSmooth(0.03 + vUv.x * 0.94);
    float yWave = (sX.r - 0.28) * 0.24 * sin(c.p.x * 14.0 + t * 4.0) + (sX.b) * 0.08 * cos(c.p.x * 28.0 - t * 6.0);
    float waveBeam = exp(-abs(c.p.y - yWave) * 64.0) * exp(-c.p.x * c.p.x * 2.2);

    float scan = 0.88 + 0.12 * sin(vUv.y * uResolution.y * 1.2);
    vec3 fresh = phosCol * ((gridX + gridY) * 0.045 + axis * 0.14 + ringScale * 0.18)
               + mix(phosCol, vec3(1.0, 0.99, 0.96), 0.52) * beam1 * (0.75 + c.bt * 0.65 + sA.r * 0.55)
               + mix(c.cS, vec3(1.0), 0.45) * beam2 * (0.55 + c.v * 0.58 + c.h * 0.45)
               + mix(phosCol, c.cS, 0.5) * waveBeam * (0.48 + c.h * 0.65 + sX.b * 0.55);
    gl_FragColor = blendFb(prev, fresh * scan, 0.83 + c.e * 0.03, 0.22 + c.e * 0.36, c.dt);
}`
    },
    {
      id: 'signal_glitch',
      cat: 'techno',
      name: '✦ Señal Glitch',
      tag: 'Scanlines analógicas + aberración cromática',
      body: `
void main() {
    Ctx c = initCtx();
    float t = mod(uAudioTime * 0.72 + uTime * 0.35, TAU * 64.0);
    // Motor glitch disparado SOLO por transientes reales (c.fx / c.bt) -> elegante en pasajes suaves
    float glitchAmt = clamp((c.fx * 0.85 + c.bt * 0.70) - 0.32, 0.0, 1.4);
    float sliceRow = floor(vUv.y * 22.0);
    float sliceRnd = hash21(vec2(sliceRow, floor(t * 14.0)));
    float tear = (step(0.76, sliceRnd) * (sliceRnd - 0.76) * 4.2) * glitchAmt * 0.12 * sign(hash21(vec2(sliceRow, 3.1)) - 0.5);

    vec2 gUv = vec2(fract(vUv.x + tear), vUv.y);
    vec3 prev = samplePrevChroma(gUv, vec2(0.0014 + glitchAmt * 0.011, 0.0));

    vec2 gp = c.p + vec2(tear * c.sc.x, 0.0);
    vec4 sX = specSmooth(0.03 + gUv.x * 0.94);

    // Forma de onda de telemetría central + envolvente dual
    float wAmp = 0.06 + sX.r * 0.24 + c.bs * 0.08;
    float ySig = sin(gp.x * 16.0 + t * 5.0) * wAmp + cos(gp.x * 34.0 - t * 8.5) * (sX.b * 0.09);
    float sigCore = exp(-abs(gp.y - ySig) * (58.0 - c.bt * 14.0));
    float sigFill = smoothstep(abs(ySig) + 0.015, 0.0, abs(gp.y)) * 0.22;

    // Barras de sincronía horizontal y bloques digitales en drops
    float blockId = hash21(vec2(floor(gp.x * 10.0), sliceRow + floor(t * 10.0)));
    float glitchBlock = step(0.91 - glitchAmt * 0.12, blockId) * glitchAmt;
    float tick = exp(-abs(fract(gp.x * 8.0) - 0.5) * 40.0) * exp(-abs(gp.y) * 24.0);
    float scan = 0.84 + 0.16 * sin(vUv.y * uResolution.y * 1.4);

    vec3 cCyan = mix(c.cP, vec3(0.22, 0.94, 1.0), 0.35);
    vec3 cMag = mix(c.cS, vec3(1.0, 0.22, 0.68), 0.35);
    vec3 fresh = cCyan * (sigFill + tick * 0.35)
               + mix(cCyan, vec3(1.0), 0.55) * sigCore * (0.78 + c.bt * 0.72 + sX.r * 0.65)
               + mix(cMag, vec3(1.0, 0.96, 0.98), 0.4) * glitchBlock * (0.65 + c.h * 0.75)
               + cMag * exp(-abs(gp.y - (fract(t * 0.45) - 0.5) * c.sc.y) * 48.0) * (0.28 + c.fx * 0.55);
    gl_FragColor = blendFb(prev, fresh * scan, 0.76 + c.e * 0.03, 0.26 + c.e * 0.48, c.dt);
}`
    },
    {
      id: 'fusion_core',
      cat: 'techno',
      name: '✦ Reactor Giroscópico',
      tag: 'Reactor giroscópico de 3 anillos de plasma',
      body: `
float gyroRing(vec2 p, float rotA, float tiltY, float rad) {
    vec2 rp = rot2(rotA) * p;
    float d = length(vec2(rp.x, rp.y / max(tiltY, 0.22)));
    return abs(d - rad);
}
void main() {
    Ctx c = initCtx();
    float t = mod(uAudioTime * 0.62 + uTime * 0.26, TAU * 64.0), r = length(c.p), ang = safeAtan(c.p);
    float zm = exp(-(0.011 + c.bt * 0.012) * c.dt);
    vec3 prev = samplePrevChroma(pToUv(c.p * zm, c.sc), (c.p / (r + 0.08) / c.sc) * (0.0012 + c.bt * 0.0020) * c.e);

    vec4 sA = specSmooth(0.04 + (abs(ang) / PI) * 0.92);
    float baseR = 0.35 + c.bs * 0.032;

    // 3 anillos giroscópicos 3D analíticos grandes y nítidos gobernados por bajos, voz y agudos
    float d1 = gyroRing(c.p, t * 0.78, 0.42 + 0.20 * sin(t * 0.7 + c.bs), baseR);
    float d2 = gyroRing(c.p, -t * 1.05 + 1.05, 0.38 + 0.22 * cos(t * 0.9 + c.v), baseR * 0.82);
    float d3 = gyroRing(c.p, t * 1.32 + 2.10, 0.44 + 0.22 * sin(t * 1.2 + c.h), baseR * 1.14);

    float r1 = exp(-d1 * 72.0) + exp(-d1 * 20.0) * 0.22;
    float r2 = exp(-d2 * 72.0) + exp(-d2 * 20.0) * 0.22;
    float r3 = exp(-d3 * 68.0) + exp(-d3 * 18.0) * 0.20;

    // Núcleo de fusión compacto + arcos eléctricos discretos mapeados al FFT
    float coreR = 0.068 + c.bt * 0.018 + c.bs * 0.012;
    float core = exp(-r * (21.0 - c.bt * 4.0)) * (0.85 + c.bt * 0.95) + smoothstep(coreR + 0.008, coreR - 0.008, r) * 0.55;
    float arcSpoke = pow(max(abs(sin(ang * 10.0 + sin(r * 22.0 - t * 5.0) * 0.65)), 0.0001), 18.0)
                   * smoothstep(coreR, coreR + 0.03, r) * smoothstep(baseR * 0.62 + sA.r * 0.14, coreR + 0.02, r);
    float pulseR = coreR + fract(uAudioTime * 0.52) * 0.48;
    float shock = exp(-abs(r - pulseR) * 42.0) * (1.0 - smoothstep(coreR, coreR + 0.48, pulseR)) * (c.bt * 0.80 + c.fx * 0.35);

    vec3 cHot = vec3(1.0, 0.97, 0.92);
    vec3 c3 = hueShift(c.cS, 0.95);
    vec3 fresh = mix(c.cP, cHot, 0.48) * core
               + mix(c.cP, cHot, 0.32) * r1 * (0.78 + c.bs * 0.85)
               + mix(c.cS, cHot, 0.32) * r2 * (0.78 + c.v * 0.85)
               + mix(c3, cHot, 0.35) * r3 * (0.70 + c.h * 0.88)
               + mix(c.cS, cHot, 0.35) * arcSpoke * (0.32 + sA.r * 0.72 + sA.b * 0.40)
               + mix(c.cP, cHot, 0.45) * shock;
    gl_FragColor = blendFb(prev, fresh, 0.79 + c.e * 0.03, 0.21 + c.e * 0.34, c.dt);
}`
    },
    {
      id: 'cyber_rain',
      cat: 'techno',
      name: '✦ Lluvia Neón',
      tag: 'Cascada digital vertical sincronizada al beat',
      body: `
float rainPass(vec2 uv, float cols, float t, float energy, out float isHead, out float colId) {
    float cx = uv.x * cols;
    float id = floor(cx);
    colId = hash21(vec2(id, cols));
    float fx = abs(fract(cx) - 0.5);
    float spd = (0.55 + colId * 1.15) * (0.75 + energy * 0.55);
    float yPos = fract(uv.y * (1.4 + fract(colId * 7.3) * 1.2) + t * spd + colId * 13.0);
    // Cabeza luminosa en yPos cerca de 0 (cae hacia abajo) + cola exponencial arriba
    float head = smoothstep(0.055, 0.0, yPos);
    float tail = exp(-yPos * (5.2 + fract(colId * 19.1) * 3.5)) * smoothstep(0.0, 0.015, yPos);
    // Segmentos discretos tipo glifos digitales
    float seg = 0.55 + 0.45 * step(0.28, hash21(vec2(id, floor((uv.y + t * spd) * cols * 0.85))));
    float widthMask = smoothstep(0.34, 0.08, fx);
    isHead = head * widthMask;
    return (head * 1.45 + tail * seg) * widthMask;
}
void main() {
    Ctx c = initCtx();
    float t = mod(uAudioTime * 0.58 + uTime * 0.34, TAU * 64.0);
    vec3 prev = samplePrev(vUv + vec2(0.0, (0.0032 + c.bt * 0.0022) * c.dt));

    float h1 = 0.0, id1 = 0.0, h2 = 0.0, id2 = 0.0;
    float r1 = rainPass(vUv, 34.0, t, c.e, h1, id1);
    float r2 = rainPass(vUv + vec2(0.017, 0.31), 56.0, t * 0.72, c.e, h2, id2);
    vec4 s1 = specSample(0.04 + id1 * 0.92);
    vec4 s2 = specSample(0.04 + id2 * 0.92);

    vec3 col1 = mix(c.cP, c.cS, id1);
    vec3 col2 = mix(c.cS, hueShift(c.cP, 0.9), id2);
    vec3 headCol = vec3(0.95, 0.99, 1.0);

    vec3 fresh = col1 * r1 * (0.42 + s1.r * 0.85 + c.bs * 0.32)
               + headCol * h1 * (0.65 + c.bt * 0.85 + c.h * 0.55)
               + col2 * r2 * (0.28 + s2.r * 0.65 + c.v * 0.25)
               + headCol * h2 * (0.40 + c.h * 0.75 + s2.b * 0.45);
    gl_FragColor = blendFb(prev, fresh, 0.80 + c.e * 0.03, 0.24 + c.e * 0.44, c.dt);
}`
    },
    {
      id: 'moire_weave',
      cat: 'techno',
      name: '✦ Interferencia Moiré',
      tag: 'Interferencia óptica geométrica Moiré',
      body: `
void main() {
    Ctx c = initCtx();
    float t = mod(uAudioTime * 0.48 + uTime * 0.22, TAU * 64.0), r = length(c.p);
    float spin = (0.004 + c.bt * 0.008) * c.dt;
    vec3 prev = samplePrevChroma(pToUv(rot2(spin) * c.p * exp(-0.008 * c.dt), c.sc),
                                 (c.p / (r + 0.12) / c.sc) * (0.0012 + c.fx * 0.0018) * c.e);

    // Dos focos concéntricos en órbita opuesta + tercera trama lineal rotando -> Moiré puro O(1)
    float sep = 0.15 + 0.09 * sin(t * 0.75) + c.bs * 0.06;
    vec2 o1 = vec2(cos(t * 0.55), sin(t * 0.68)) * sep;
    vec2 o2 = -o1;
    float d1 = length(c.p - o1), d2 = length(c.p - o2);
    vec4 sR = specSmooth(clamp(r * 1.40, 0.02, 0.98));

    float k = 34.0 + c.v * 6.0;
    float w1 = sin(d1 * k - t * 3.4);
    float w2 = sin(d2 * k - t * 3.4 + c.bt * 1.4);
    vec2 rp = rot2(t * 0.32) * c.p;
    float w3 = sin(rp.x * (24.0 + c.bs * 5.0) + sin(rp.y * 5.0 - t) * 1.2);

    float interf = w1 * w2;
    float crisp = pow(max(abs(interf), 0.0001), 2.8);
    float beatMoire = pow(max(0.5 + 0.5 * (interf * 0.75 + w3 * 0.25), 0.0001), 5.0);
    float vig = smoothstep(1.16, 0.14, r);

    vec3 mCol = mix(c.cP, c.cS, 0.5 + 0.5 * sin((d1 - d2) * 12.0 + t));
    vec3 fresh = (mCol * crisp * (0.48 + sR.r * 0.78 + c.bs * 0.38)
                + mix(mCol, vec3(1.0, 0.98, 0.96), 0.52) * beatMoire * (0.40 + c.bt * 0.75 + c.h * 0.45 + sR.b * 0.40)) * vig;
    gl_FragColor = blendFb(prev, fresh, 0.79 + c.e * 0.032, 0.22 + c.e * 0.40, c.dt);
}`
    },
    {
      id: 'magnetic_field',
      cat: 'techno',
      name: '✦ Campo Magnético',
      tag: 'Líneas dipolares de campo magnético',
      body: `
void main() {
    Ctx c = initCtx();
    float t = mod(uAudioTime * 0.46 + uTime * 0.22, TAU * 64.0), r = length(c.p);
    vec3 prev = samplePrevChroma(pToUv(c.p * exp(-(0.008 + c.bt * 0.008) * c.dt), c.sc),
                                 (c.p / (r + 0.10) / c.sc) * (0.0012 + c.fx * 0.0018) * c.e);

    // Dos polos magnéticos orbitando en contrafase -> función de flujo dipolar analítica exacta
    float sep = 0.22 + 0.07 * sin(t * 0.8) + c.bs * 0.055;
    vec2 p1 = vec2(cos(t * 0.48), sin(t * 0.62)) * sep;
    vec2 p2 = -p1;
    vec2 v1 = c.p - p1, v2 = c.p - p2;
    float d1 = max(length(v1), 0.025), d2 = max(length(v2), 0.025);

    // Función de flujo dipolar exacta de polo N a polo S (diferencia angular)
    float psi = safeAtan(v1) - safeAtan(v2);
    float pot = log(d1 / d2);
    vec4 sR = specSmooth(clamp(abs(pot) * 0.35 + 0.06, 0.02, 0.98));

    float fieldMag = clamp(0.18 / (d1 * d2 + 0.04), 0.15, 2.5);
    float lines = pow(max(abs(sin(psi * 9.0 + sR.g * 1.4)), 0.0001), 10.0);
    float flowPulse = 0.55 + 0.45 * sin(pot * 7.5 - t * 4.8 + c.bt * 2.0);
    float spark = pow(max(abs(sin(psi * 18.0 - t * 3.5 + pot * 4.0)), 0.0001), 16.0) * (c.h * 0.95 + c.fx * 0.75);

    float poles = exp(-d1 * 18.0) + exp(-d2 * 18.0);
    float vig = smoothstep(1.18, 0.15, r);
    vec3 lineCol = mix(c.cP, c.cS, clamp(0.5 + 0.5 * sin(pot * 1.6), 0.0, 1.0));
    vec3 fresh = (lineCol * lines * flowPulse * (0.48 + sR.r * 0.88 + c.bs * 0.42) * min(fieldMag, 1.6)
                + mix(lineCol, vec3(1.0, 0.98, 0.96), 0.62) * spark * min(fieldMag, 1.4)
                + mix(c.cP, vec3(1.0), 0.55) * exp(-d1 * 18.0) * (0.95 + c.bt * 0.95)
                + mix(c.cS, vec3(1.0), 0.55) * exp(-d2 * 18.0) * (0.95 + c.bt * 0.95)
                + lineCol * poles * 0.25) * vig;
    gl_FragColor = blendFb(prev, fresh, 0.82 + c.e * 0.032, 0.20 + c.e * 0.36, c.dt);
}`
    },
    {
      id: 'starfield_warp',
      cat: 'techno',
      name: '✦ Hiperespacio',
      tag: 'Salto hiperespacial de 4 capas estelares',
      body: `
void main() {
    Ctx c = initCtx();
    float t = mod(uAudioTime * 0.62 + uTime * 0.24, TAU * 64.0);
    vec2 van = vec2(sin(t * 0.35), cos(t * 0.42)) * (0.035 + c.v * 0.020);
    vec2 tp = c.p - van;
    float r = max(length(tp), 0.012), ang = safeAtan(tp);

    // Zoom radial en feedback -> estelas reales de salto hiperespacial al golpe del beat
    float warpPull = exp(-(0.028 + c.bt * 0.036 + c.e * 0.016) * c.dt);
    vec3 prev = samplePrevChroma(pToUv(van + tp * warpPull, c.sc),
                                 (tp / (r + 0.05) / c.sc) * (0.0020 + c.bt * 0.0042 + c.fx * 0.0022) * c.e);

    vec4 sA = specSmooth(0.04 + (abs(ang) / PI) * 0.92);
    vec3 stars = vec3(0.0);
    // 4 capas de profundidad analíticas en coordenadas polares (0 raymarching)
    for (int i = 0; i < 4; i++) {
        float fi = float(i);
        float sectors = 20.0 + fi * 12.0;
        float angCell = (ang + PI) / TAU * sectors;
        float sId = floor(angCell);
        float aFrac = fract(angCell) - 0.5;
        float rnd = hash21(vec2(sId, fi * 17.3 + 2.1));

        float speed = (0.52 + fi * 0.26) * (0.68 + c.e * 0.78 + c.bt * 0.35);
        float z = fract(rnd * 7.13 - (uAudioTime * 0.46 + uTime * 0.18) * speed);
        float projR = (0.030 + (1.0 - z) * (1.0 - z) * 0.95);
        float streakLen = 0.022 + (1.0 - z) * (0.068 + c.bt * 0.095 + c.e * 0.045);

        float dR = abs(r - projR);
        float dA = abs(aFrac - (fract(rnd * 13.7) - 0.5) * 0.42) * (r * sectors * 0.82);
        float star = exp(-dR / max(streakLen, 0.008)) * exp(-dA * 13.5) * smoothstep(0.98, 0.58, z) * smoothstep(0.028, 0.11, r);
        vec3 sCol = mix(mix(c.cP, c.cS, fract(rnd * 5.3)), vec3(0.94, 0.98, 1.0), 0.38 + c.h * 0.22);
        stars += sCol * star * (0.95 + sA.r * 0.95 + c.bt * 0.65);
    }
    // Halo cósmico sutil en el punto de fuga sin quemar el centro
    float warpRing = exp(-abs(r - (0.15 + c.bs * 0.08 + sA.g * 0.05)) * 28.0) * (0.20 + c.bt * 0.42);
    stars += mix(c.cP, c.cS, 0.5) * exp(-r * 9.5) * (0.14 + c.bt * 0.30 + c.fx * 0.18)
           + mix(c.cS, vec3(0.92, 0.97, 1.0), 0.35) * warpRing;
    gl_FragColor = blendFb(prev, stars, 0.80 + c.e * 0.032, 0.20 + c.e * 0.32, c.dt);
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
    quantum_wave: { name: '✦ Quantum Wave', tag: '5 braided 3D ribbons + HDR nodes' },
    chladni_plate: { name: '✦ Chladni Plate', tag: 'Acoustic Chladni standing-wave nodes' },
    iridescent_film: { name: '✦ Iridescent Film', tag: 'Thin-film soap optical interference' },
    spectral_prism: { name: '✦ Spectral Prism', tag: 'Glass prism + 7-band chromatic dispersion' },
    water_caustics: { name: '✦ Water Caustics', tag: 'Dual-layer refractive underwater caustics' },
    velvet_ribbon: { name: '✦ Velvet Ribbon', tag: 'Flowing velvet silk ribbons + rim light' },
    prism_glass: { name: '✦ Fluted Glass', tag: 'Architectural fluted glass refraction' },
    bokeh_rain: { name: '✦ Bokeh Rain', tag: 'Night rain streaks + soft HDR bokeh' },
    topo_contour: { name: '✦ Topo Contours', tag: 'Dynamic topographic elevation isolines' },
    ember_drift: { name: '✦ Ember Drift', tag: 'Rising glowing embers + transient sparks' },
    spectral_radar: { name: '✦ Spectral Radar', tag: '360° tactical sonar + transient blips' },
    led_matrix: { name: '✦ LED Club Wall', tag: 'Club LED matrix wall + beat strobes' },
    acid_vortex: { name: '✦ Acid Vortex', tag: 'Hypnotic reactive spiral vortex' },
    vector_scope: { name: '✦ Vector CRT', tag: 'Phosphor CRT vector oscilloscope' },
    signal_glitch: { name: '✦ Signal Glitch', tag: 'Analog scanlines + chromatic glitch' },
    fusion_core: { name: '✦ Gyro Reactor', tag: '3-ring gyroscopic plasma reactor' },
    cyber_rain: { name: '✦ Cyber Rain', tag: 'Beat-synced vertical digital rain' },
    moire_weave: { name: '✦ Moiré Weave', tag: 'Geometric optical Moiré interference' },
    magnetic_field: { name: '✦ Magnetic Field', tag: 'Dipole magnetic flux field lines' },
    starfield_warp: { name: '✦ Warp Starfield', tag: '4-layer hyperspace warp starfield' }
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

    let activeCat = 'all';
    const catDefs = IS_EN ? [
      { id: 'all',     label: `All (${SHADERS.length})` },
      { id: 'elegant', label: `✨ Elegant (${SHADERS.filter(s => s.cat === 'elegant').length})` },
      { id: 'techno',  label: `⚡ Techno (${SHADERS.filter(s => s.cat === 'techno').length})` },
      { id: 'classic', label: `✦ Classics (${SHADERS.filter(s => s.cat === 'classic').length})` }
    ] : [
      { id: 'all',     label: `Todos (${SHADERS.length})` },
      { id: 'elegant', label: `✨ Elegantes (${SHADERS.filter(s => s.cat === 'elegant').length})` },
      { id: 'techno',  label: `⚡ Tecno (${SHADERS.filter(s => s.cat === 'techno').length})` },
      { id: 'classic', label: `✦ Clásicos (${SHADERS.filter(s => s.cat === 'classic').length})` }
    ];

    let catBar = null;
    if (chipsWrap && chipsWrap.parentElement) {
      catBar = document.createElement('div');
      catBar.className = 'sgm-cat-row';
      catBar.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px;';
      chipsWrap.style.maxHeight = '196px';
      chipsWrap.style.overflowY = 'auto';
      chipsWrap.style.paddingRight = '4px';
      catDefs.forEach((c) => {
        const cb = document.createElement('button');
        cb.type = 'button';
        cb.className = 'sgm-preset-btn' + (c.id === activeCat ? ' is-active' : '');
        cb.style.cssText = 'font-size:0.72rem;padding:0.28rem 0.62rem;';
        cb.textContent = c.label;
        cb.dataset.shaderCat = c.id;
        cb.addEventListener('click', () => {
          activeCat = c.id;
          catBar.querySelectorAll('button').forEach((b) => b.classList.toggle('is-active', b === cb));
          renderShaderChips();
        });
        catBar.appendChild(cb);
      });
      chipsWrap.parentElement.insertBefore(catBar, chipsWrap);
    }

    const syncShaderUI = () => {
      const lbl = getShaderLabel(SHADERS[studio.shaderIdx]);
      if (titleEl) titleEl.textContent = lbl.name;
      if (tagEl) tagEl.textContent = lbl.tag;
      if (chipsWrap) {
        chipsWrap.querySelectorAll('.sgm-chip').forEach((el) => {
          const idx = parseInt(el.dataset.shaderIdx || '-1', 10);
          el.classList.toggle('is-active', idx === studio.shaderIdx);
          el.setAttribute('aria-pressed', idx === studio.shaderIdx ? 'true' : 'false');
        });
      }
    };

    const renderShaderChips = () => {
      if (!chipsWrap) return;
      chipsWrap.replaceChildren();
      SHADERS.forEach((sh, i) => {
        if (activeCat !== 'all' && sh.cat !== activeCat) return;
        const lbl = getShaderLabel(sh);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'sgm-chip' + (i === studio.shaderIdx ? ' is-active' : '');
        btn.dataset.shaderIdx = String(i);
        btn.textContent = lbl.name;
        btn.setAttribute('aria-pressed', i === studio.shaderIdx ? 'true' : 'false');
        btn.addEventListener('click', () => {
          studio.setShader(i);
          syncShaderUI();
        });
        chipsWrap.appendChild(btn);
      });
    };

    renderShaderChips();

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

  // Interactividad de filtros de estilos + inspector de 7 etapas DSP + lightbox de capturas
  function initPageWidgets() {
    // 1. Filtros de los estilos (Visual Studio + máscaras Hi-Fi)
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
        desc: 'Reads REPLAYGAIN_TRACK/ALBUM_GAIN tags (or estimates RMS loudness) with a 10 ms exponential anti-zipper ramp and automatic dynamic headroom to help reduce clipping risk when applying EQ boosts or SSL fader adjustments.'
      },
      '2': {
        title: '02 · 10-Band PEQ + AutoEQ (54 profiles) + SSL Console',
        tech: '64-bit Cytomic TPT SVF · Nyquist De-Cramping / Natural Phase 2× HIIR · M/S/L/R',
        desc: 'Double-precision 10-band parametric EQ with AutoEq/EqualizerAPO (.txt) import, per-output automatic device profiles, and non-destructive overlay from the 4 tactile faders of the SSL-4000 Console skin.'
      },
      '3': {
        title: '03 · BS2B Binaural Crossfeed + ISO 226 Loudness',
        tech: 'BS2B presets + Studio Woodworth ITD · Sample-rate invariant',
        desc: 'Reconstructs natural speaker crossfeed to help reduce listening fatigue with closed-back headphones and IEMs, preserving phase accuracy at any sample rate.'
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
        desc: 'Extracts 28 logarithmic bands, 4 musical stems (Kick, Vocal, Snare, Hi-Hat), and L/R Lissajous scope without modifying the audio path, for synchronized visualization in the HDR shaders, MilkDrop 2, ISF/GLSL Studio and player styles.'
      }
    } : {
      '1': {
        title: '01 · Preamp + ReplayGain + Auto-Headroom',
        tech: 'double 64-bit · Anti-zipper 10 ms · Target -14 dBFS',
        desc: 'Lee tags REPLAYGAIN_TRACK/ALBUM_GAIN (o estima sonoridad RMS) con rampa exponencial anti-zipper de 10 ms y reserva automática de margen dinámico para reducir el riesgo de saturación al aplicar realces de EQ o ajustar los faders SSL.'
      },
      '2': {
        title: '02 · PEQ 10 Bandas + AutoEQ (54 perfiles) + Consola SSL',
        tech: 'Cytomic TPT SVF 64-bit · De-Cramping / Natural Phase 2× HIIR · M/S/L/R',
        desc: 'Ecualizador paramétrico de 10 bandas en doble precisión con importador AutoEq/EqualizerAPO (.txt), perfiles automáticos por dispositivo de salida y superposición no destructiva de los 4 faders táctiles de la Consola SSL-4000.'
      },
      '3': {
        title: '03 · Crossfeed Binaural BS2B + Compensación ISO 226',
        tech: 'BS2B 1/2/3/5 + Studio Woodworth ITD · SR-invariante',
        desc: 'Reconstruye el cruce acústico natural entre altavoces para ayudar a reducir la fatiga al escuchar con audífonos cerrados e IEMs, manteniendo precisión de fase a cualquier frecuencia de muestreo.'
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
        desc: 'Extrae sin modificar el audio 28 bandas logarítmicas, 4 canales musicales (Bombo, Voz, Tarola, Platillos) y osciloscopio estéreo L/R para visualización sincronizada en los shaders HDR, MilkDrop 2, Estudio ISF/GLSL y los estilos del reproductor.'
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

    // 3. Compact screenshot gallery: category filters and horizontal scrolling.
    const gallery = document.querySelector('.sgm-gallery-section');
    const rail = gallery?.querySelector('.sgm-gallery-rail');
    const shotBtns = Array.from(gallery?.querySelectorAll('[data-shot-filter]') || []);
    const shotCards = Array.from(gallery?.querySelectorAll('[data-shot-cat]') || []);
    const countLabel = document.getElementById('sgm-gallery-count');
    const navButtons = [...(gallery?.querySelectorAll('[data-gallery-nav]') || [])];
    function updateGalleryNav() {
      if (!rail) return;
      const max = Math.max(0, rail.scrollWidth - rail.clientWidth);
      navButtons.forEach(btn => { btn.disabled = Number(btn.dataset.galleryNav) < 0 ? rail.scrollLeft <= 2 : rail.scrollLeft >= max - 2; });
    }
    function selectGallery(cat) {
      if (!shotBtns.some(btn => btn.dataset.shotFilter === cat)) return;
      shotBtns.forEach(btn => {
        const active = btn.dataset.shotFilter === cat;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
      let count = 0;
      shotCards.forEach(card => {
        const visible = cat === 'all' ? card.dataset.shotCat !== 'archive' : card.dataset.shotCat === cat;
        card.style.display = visible ? '' : 'none';
        if (visible) count++;
      });
      if (countLabel) countLabel.textContent = count + (IS_EN ? ' screenshots' : ' capturas');
      if (rail) { rail.scrollLeft = 0; requestAnimationFrame(updateGalleryNav); }
    }
    shotBtns.forEach(btn => btn.addEventListener('click', () => selectGallery(btn.dataset.shotFilter)));
    document.querySelectorAll('[data-gallery-select]').forEach(link => link.addEventListener('click', () => selectGallery(link.dataset.gallerySelect)));
    navButtons.forEach(btn => btn.addEventListener('click', () => {
      if (rail) rail.scrollBy({left: Number(btn.dataset.galleryNav) * Math.max(160, rail.clientWidth * 0.82), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
    }));
    rail?.addEventListener('scroll', updateGalleryNav, {passive:true});
    window.addEventListener('resize', updateGalleryNav);
    selectGallery('all');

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
      let opener = null;

      const getVisibleImgs = (openerImg) =>
        Array.from((openerImg.closest('.sgm-shots-grid, .sgm-desktop-grid') || openerImg.closest('section') || document).querySelectorAll('.sgm-shot-card'))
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
        opener = img;
        visibleImgs = getVisibleImgs(img);
        currentIdx = Math.max(0, visibleImgs.indexOf(img));
        renderLightbox();
        lb.hidden = false;
        lbClose?.focus({ preventScroll: true });
      };

      const stepLb = (delta) => {
        if (!visibleImgs.length) return;
        currentIdx = (currentIdx + delta + visibleImgs.length) % visibleImgs.length;
        renderLightbox();
      };

      document.querySelectorAll('.sgm-shot-card img').forEach((img) => {
        img.style.cursor = 'zoom-in';
        img.tabIndex = 0;
        img.setAttribute('role', 'button');
        img.setAttribute('aria-label', (IS_EN ? 'Enlarge: ' : 'Ampliar: ') + img.alt);
        img.addEventListener('click', () => openLb(img));
        img.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openLb(img);
          }
        });
      });
      const closeLb = () => {
        lb.hidden = true;
        opener?.focus({ preventScroll: true });
        opener = null;
      };
      if (lbClose) lbClose.addEventListener('click', closeLb);
      if (lbPrev) lbPrev.addEventListener('click', () => stepLb(-1));
      if (lbNext) lbNext.addEventListener('click', () => stepLb(1));
      lb.addEventListener('click', (e) => { if (e.target === lb) closeLb(); });
      document.addEventListener('keydown', (e) => {
        if (lb.hidden) return;
        if (e.key === 'Escape') { e.preventDefault(); closeLb(); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); stepLb(-1); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); stepLb(1); }
        else if (e.key === 'Tab') {
          const controls = [...lb.querySelectorAll('button:not([disabled])')].filter(el => el.getClientRects().length);
          if (!controls.length) return;
          const first = controls[0], last = controls[controls.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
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
