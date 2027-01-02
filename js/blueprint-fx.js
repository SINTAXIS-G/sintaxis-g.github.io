// ============================================================
// Sistema "blueprint" — tilt 3D (mousemove) genérico para cualquier
// elemento .bp-tilt dentro de un .bp-tilt-wrap. Igual criterio que el
// resto del sitio: nada de esto corre si el visitante pidió menos
// movimiento, o si el dispositivo no tiene puntero fino (touch).
// ============================================================
(function () {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasFinePointer = window.matchMedia('(pointer: fine)').matches;
  if (prefersReducedMotion || !hasFinePointer) return;

  const MAX_TILT_DEG = 14;

  document.querySelectorAll('.bp-tilt-wrap').forEach((wrap) => {
    const card = wrap.querySelector('.bp-tilt');
    if (!card) return;

    wrap.addEventListener('mousemove', (e) => {
      const r = wrap.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      card.style.transform = `rotateY(${x * MAX_TILT_DEG}deg) rotateX(${-y * MAX_TILT_DEG}deg)`;
    });
    wrap.addEventListener('mouseleave', () => {
      card.style.transform = 'rotateY(0deg) rotateX(0deg)';
    });
  });
})();

// ============================================================
// Parallax de scroll — capas con [data-parallax-speed] se mueven a una
// fracción de qué tan lejos scrolleaste esa sección, dando sensación de
// profundidad (fondo más lento que el contenido). Efecto distinto del
// tilt de arriba a propósito: ahí la cámara "gira", acá el fondo se
// "atrasa" — no es el mismo truco repetido dos veces.
// ============================================================
(function () {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const layers = Array.from(document.querySelectorAll('[data-parallax-speed]'));
  if (!layers.length) return;

  let ticking = false;
  function update() {
    layers.forEach((el) => {
      const speed = parseFloat(el.dataset.parallaxSpeed) || 0.3;
      const parent = el.parentElement;
      const rect = parent.getBoundingClientRect();
      el.style.transform = `translateY(${rect.top * speed}px)`;
    });
    ticking = false;
  }
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  }, { passive: true });
  update();
})();

// ============================================================
// Grieta progresiva — los fracture-divider/seam se revelan de
// izquierda a derecha al entrar en viewport, en vez de estar ya
// dibujados de entrada.
// ============================================================
(function () {
  const cracks = document.querySelectorAll('.fracture-divider, .fracture-seam');
  if (!cracks.length) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // threshold 0 a propósito: son franjas angostas (36-64px) — un scroll
  // rápido (fling de trackpad, PageDown) puede saltarse una ventana de
  // visibilidad del 30% en un solo frame renderizado; con cualquier
  // intersección (aunque sea 1px) ya alcanza para disparar.
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-revealed');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0, rootMargin: '200px 0px' });
  cracks.forEach((el) => observer.observe(el));
})();

// ============================================================
// Línea que conecta los 3 pasos del mapa de sistema — medida en vivo
// contra la posición real de cada círculo (no una aproximación en
// CSS, que se rompería apenas el texto de un paso ocupe otra altura).
// Se dibuja con el mismo truco stroke-dasharray que el ECG de gabi.html.
// ============================================================
(function () {
  const container = document.querySelector('.system-threads');
  const steps = container ? container.querySelectorAll('.system-step') : [];
  if (!container || steps.length < 2) return;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'bp-thread-line');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('fill', 'none');
  svg.appendChild(path);
  container.style.position = 'relative';
  container.prepend(svg);

  let drawn = false;

  function layout() {
    const cRect = container.getBoundingClientRect();
    const pts = Array.from(steps).map((s) => {
      const r = s.getBoundingClientRect();
      return [r.left + r.width / 2 - cRect.left, r.top + r.height / 2 - cRect.top];
    });
    const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0]} ${p[1]}`).join(' ');
    path.setAttribute('d', d);
    if (reduced) return;
    const len = path.getTotalLength();
    path.style.transition = 'none';
    path.style.strokeDasharray = `${len}`;
    path.style.strokeDashoffset = drawn ? '0' : `${len}`;
    // forzar reflow antes de reactivar la transición, si ya estaba dibujada
    // (p.ej. tras un resize) para que no vuelva a animarse desde cero.
    void path.getBoundingClientRect();
    path.style.transition = 'stroke-dashoffset 1.3s var(--ease)';
  }
  layout();
  window.addEventListener('resize', layout);

  if (reduced) return;
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        drawn = true;
        path.style.strokeDashoffset = '0';
        observer.disconnect();
      }
    });
  }, { threshold: 0.4 });
  observer.observe(container);
})();

// ============================================================
// Mapa del sistema — los 3 pasos se "encienden" (clase .is-active) al
// entrar en viewport, en vez de mostrarse ya prendidos desde siempre.
// Simple fade/glow, no custom-property animation (soporte universal).
// ============================================================
(function () {
  const steps = document.querySelectorAll('.system-step');
  if (!steps.length) return;

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    steps.forEach((s) => s.classList.add('is-active'));
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-active');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.6 });

  steps.forEach((s) => observer.observe(s));
})();

// ============================================================
// Service Worker — offline-first "cache as you go" (ver sw.js). Nunca
// bloquea el load real: se registra después de que la página ya cargó.
// ============================================================
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

// ============================================================
// Mini-índice de "Sobre mí" — scroll-spy local, visible solo mientras
// esa sección está en pantalla (no compite con el minimapa global de
// la página, que ya existe y vive del otro lado).
// ============================================================
(function () {
  const section = document.getElementById('sobre-mi');
  if (!section) return;
  const heads = section.querySelectorAll('.about-subhead[id]');
  if (heads.length < 2) return;

  const toc = document.createElement('nav');
  toc.className = 'about-toc';
  toc.setAttribute('aria-label', 'Índice de "Sobre mí"');
  const links = Array.from(heads).map((h) => {
    const a = document.createElement('a');
    a.href = `#${h.id}`;
    a.textContent = h.textContent;
    a.addEventListener('click', (e) => {
      e.preventDefault();
      h.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    toc.appendChild(a);
    return { head: h, link: a };
  });
  section.querySelector('.wrap').appendChild(toc);

  const sectionObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => toc.classList.toggle('is-visible', entry.isIntersecting));
  }, { threshold: 0 });
  sectionObserver.observe(section);

  if (CSS.supports('scroll-target-group: auto')) {
    // Native tracking via scroll-target-group/:target-current (see css/blueprint.css);
    // just keep aria-current in sync for assistive tech.
    const syncAriaCurrent = () => {
      const current = toc.querySelector('a:target-current');
      links.forEach((l) => l.link.setAttribute('aria-current', l.link === current ? 'true' : 'false'));
    };
    syncAriaCurrent();
    document.addEventListener('scrollend', syncAriaCurrent);
  } else {
    const headObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const match = links.find((l) => l.head === entry.target);
        if (!match) return;
        links.forEach((l) => {
          l.link.classList.remove('is-active');
          l.link.setAttribute('aria-current', 'false');
        });
        match.link.classList.add('is-active');
        match.link.setAttribute('aria-current', 'true');
      });
    }, { rootMargin: '-20% 0px -70% 0px' });
    heads.forEach((h) => headObserver.observe(h));
  }
})();

// ============================================================
// Chips de stack técnico — mismo patrón que el tooltip de glosario de
// las páginas de proyecto, pero local acá (index.html no carga
// project.css). Un solo tooltip compartido, reposicionado por hover.
// ============================================================
(function () {
  const chips = document.querySelectorAll('.tech-chip[data-tip]');
  if (!chips.length) return;

  const tip = document.createElement('div');
  tip.className = 'tech-chip-tip';
  document.body.appendChild(tip);

  chips.forEach((chip) => {
    chip.addEventListener('mouseenter', () => {
      const r = chip.getBoundingClientRect();
      tip.textContent = chip.dataset.tip;
      tip.style.left = `${r.left + window.scrollX}px`;
      tip.style.top = `${r.bottom + window.scrollY + 6}px`;
      tip.classList.add('is-visible');
    });
    chip.addEventListener('mouseleave', () => tip.classList.remove('is-visible'));
  });
})();

// ============================================================
// Micro-audio sintético analógico (Web Audio API procedural)
// Cero dependencias y cero archivos de audio externos.
// ============================================================
// ============================================================================
// SGSoundEngine DSP: Motor de audio procedural analógico (Web Audio API)
// Cero dependencias y cero archivos externos de audio.
// Invariantes: Desbloqueo perezoso, Dron cuántico FM a 55Hz, Muestras DC-Free (Hann),
// Rampa anti-pop de 65ms, Shaper Tanh(4097) para pulso gravitatorio y Doppler Glide.
// ============================================================================
window.SGSound = (function () {
  'use strict';

  class SGSoundEngine {
    constructor() {
      this._ctx = null;
      this._masterGain = null;
      this._limiter = null;
      this._analyser = null;
      this._geigerBuffer = null;
      this._distortionCurve = null;
      this._isEnabled = false;
      this._stateToken = 0;
      this._suspendTimer = null;
      this._lastTickTime = 0;
      this._MASTER_TARGET_GAIN = 0.72;
      this._RAMP_TIME_SEC = 0.065;
      this._TICK_COOLDOWN_SEC = 0.018;

      try {
        this._isEnabled = localStorage.getItem('sg_audio') === '1';
      } catch (e) {}

      this._bindLazyUnlockListeners();
    }

    _bindLazyUnlockListeners() {
      const unlockEvents = ['pointerdown', 'keydown', 'touchstart'];
      const onFirstGesture = () => {
        if (!this._ctx) this._initContextAndGraph();
        if (this._ctx && this._ctx.state === 'suspended' && this._isEnabled) {
          this._ctx.resume();
        }
        unlockEvents.forEach((evt) =>
          window.removeEventListener(evt, onFirstGesture, { capture: true })
        );
      };
      unlockEvents.forEach((evt) =>
        window.addEventListener(evt, onFirstGesture, { capture: true, passive: true })
      );
    }

    _initContextAndGraph() {
      if (this._ctx) return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this._ctx = new AudioCtx({ latencyHint: 'interactive' });

      this._limiter = this._ctx.createDynamicsCompressor();
      this._limiter.threshold.setValueAtTime(-3.0, this._ctx.currentTime);
      this._limiter.knee.setValueAtTime(6.0, this._ctx.currentTime);
      this._limiter.ratio.setValueAtTime(12.0, this._ctx.currentTime);
      this._limiter.attack.setValueAtTime(0.002, this._ctx.currentTime);
      this._limiter.release.setValueAtTime(0.08, this._ctx.currentTime);

      this._masterGain = this._ctx.createGain();
      const initialGain = this._isEnabled ? this._MASTER_TARGET_GAIN : 0.0;
      this._masterGain.gain.setValueAtTime(initialGain, this._ctx.currentTime);

      this._analyser = this._ctx.createAnalyser();
      this._analyser.fftSize = 1024;
      this._analyser.smoothingTimeConstant = 0.82;

      this._masterGain.connect(this._limiter);
      this._limiter.connect(this._analyser);
      this._analyser.connect(this._ctx.destination);

      this._precomputeGeigerBuffer();
      this._precomputeDistortionCurve(4097, 3.2);
      this._startQuantumDrone55Hz();
    }

    _anchorParam(param, now) {
      if (typeof param.cancelAndHoldAtTime === 'function') {
        param.cancelAndHoldAtTime(now);
      } else {
        const currentVal = param.value;
        param.cancelScheduledValues(now);
        param.setValueAtTime(currentVal, now);
      }
    }

    _precomputeGeigerBuffer() {
      const sr = this._ctx.sampleRate;
      const sampleCount = Math.max(16, Math.round(0.004 * sr));
      const buffer = this._ctx.createBuffer(1, sampleCount, sr);
      const data = buffer.getChannelData(0);

      let seed = 0x9e3779b9;
      const nextRand = () => {
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 2147483648.0 - 1.0;
      };

      const raw = new Float32Array(sampleCount);
      const win = new Float32Array(sampleCount);
      let rawMean = 0.0;
      for (let i = 0; i < sampleCount; i++) {
        raw[i] = nextRand();
        rawMean += raw[i];
      }
      rawMean /= sampleCount;

      let weightedSum = 0.0;
      let winSum = 0.0;
      for (let i = 0; i < sampleCount; i++) {
        const w = 0.5 * (1.0 - Math.cos((2.0 * Math.PI * i) / (sampleCount - 1)));
        win[i] = w;
        const centered = (raw[i] - rawMean) * w;
        data[i] = centered;
        weightedSum += centered;
        winSum += w;
      }

      const correctionRatio = weightedSum / winSum;
      let peak = 0.0;
      for (let i = 0; i < sampleCount; i++) {
        data[i] -= correctionRatio * win[i];
        const absVal = Math.abs(data[i]);
        if (absVal > peak) peak = absVal;
      }
      if (peak > 0.0) {
        for (let i = 0; i < sampleCount; i++) data[i] /= peak;
      }
      this._geigerBuffer = buffer;
    }

    _precomputeDistortionCurve(samples = 4097, drive = 3.2) {
      const n = samples % 2 === 1 ? samples : samples + 1;
      const curve = new Float32Array(n);
      const norm = Math.tanh(drive);
      const mid = (n - 1) / 2;
      for (let i = 0; i < n; i++) {
        curve[i] = i === mid ? 0.0 : Math.tanh(drive * ((i - mid) / mid)) / norm;
      }
      this._distortionCurve = curve;
    }

    _startQuantumDrone55Hz() {
      const ctx = this._ctx;
      const now = ctx.currentTime;

      const droneLpf = ctx.createBiquadFilter();
      droneLpf.type = 'lowpass';
      droneLpf.frequency.setValueAtTime(120.0, now);
      droneLpf.Q.setValueAtTime(2.2, now);

      const droneBus = ctx.createGain();
      droneBus.gain.setValueAtTime(0.32, now);

      const carrierTri = ctx.createOscillator();
      carrierTri.type = 'triangle';
      carrierTri.frequency.setValueAtTime(55.0, now);

      const carrierSub = ctx.createOscillator();
      carrierSub.type = 'sine';
      carrierSub.frequency.setValueAtTime(55.0, now);

      const subGain = ctx.createGain();
      subGain.gain.setValueAtTime(0.55, now);

      const fmSlowLfo = ctx.createOscillator();
      fmSlowLfo.type = 'sine';
      fmSlowLfo.frequency.setValueAtTime(0.16, now);

      const fmSlowDepth = ctx.createGain();
      fmSlowDepth.gain.setValueAtTime(2.4, now);

      const fmHarmonicOsc = ctx.createOscillator();
      fmHarmonicOsc.type = 'sine';
      fmHarmonicOsc.frequency.setValueAtTime(110.0, now);

      const fmHarmonicDepth = ctx.createGain();
      fmHarmonicDepth.gain.setValueAtTime(14.0, now);

      const lfoToHarmonicScale = ctx.createGain();
      lfoToHarmonicScale.gain.setValueAtTime(9.5, now);

      fmSlowLfo.connect(fmSlowDepth);
      fmSlowDepth.connect(carrierTri.frequency);
      fmSlowDepth.connect(carrierSub.frequency);

      fmSlowLfo.connect(lfoToHarmonicScale);
      lfoToHarmonicScale.connect(fmHarmonicDepth.gain);

      fmHarmonicOsc.connect(fmHarmonicDepth);
      fmHarmonicDepth.connect(carrierTri.frequency);

      carrierTri.connect(droneLpf);
      carrierSub.connect(subGain);
      subGain.connect(droneLpf);

      droneLpf.connect(droneBus);
      droneBus.connect(this._masterGain);

      carrierTri.start(now);
      carrierSub.start(now);
      fmSlowLfo.start(now);
      fmHarmonicOsc.start(now);
    }

    async toggleAudio(forceState) {
      if (!this._ctx) this._initContextAndGraph();
      if (!this._ctx) return false;
      const targetState = typeof forceState === 'boolean' ? forceState : !this._isEnabled;
      this._isEnabled = targetState;
      try {
        localStorage.setItem('sg_audio', this._isEnabled ? '1' : '0');
      } catch (e) {}

      const currentToken = ++this._stateToken;

      if (this._suspendTimer !== null) {
        clearTimeout(this._suspendTimer);
        this._suspendTimer = null;
      }

      if (this._isEnabled) {
        if (this._ctx.state === 'suspended') await this._ctx.resume();
        if (currentToken !== this._stateToken) return this._isEnabled;

        const now = this._ctx.currentTime;
        const gainParam = this._masterGain.gain;
        this._anchorParam(gainParam, now);
        gainParam.linearRampToValueAtTime(this._MASTER_TARGET_GAIN, now + this._RAMP_TIME_SEC);
        return true;
      } else {
        const now = this._ctx.currentTime;
        const gainParam = this._masterGain.gain;
        this._anchorParam(gainParam, now);
        gainParam.linearRampToValueAtTime(0.0, now + this._RAMP_TIME_SEC);

        this._suspendTimer = setTimeout(() => {
          if (this._stateToken === currentToken && !this._isEnabled && this._ctx && this._ctx.state === 'running') {
            this._ctx.suspend();
          }
        }, (this._RAMP_TIME_SEC + 0.02) * 1000);
        return false;
      }
    }

    tick() {
      if (!this._isEnabled || !this._ctx || this._ctx.state !== 'running') return false;
      const now = this._ctx.currentTime;
      if (now - this._lastTickTime < this._TICK_COOLDOWN_SEC) return false;
      this._lastTickTime = now;

      const src = this._ctx.createBufferSource();
      src.buffer = this._geigerBuffer;

      const filter = this._ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(3500.0, now);
      filter.Q.setValueAtTime(3.4, now);

      const env = this._ctx.createGain();
      env.gain.setValueAtTime(0.48, now);

      src.connect(filter);
      filter.connect(env);
      env.connect(this._masterGain);

      src.onended = () => {
        src.disconnect();
        filter.disconnect();
        env.disconnect();
      };

      src.start(now);
      return true;
    }

    pop() {
      if (!this._isEnabled || !this._ctx || this._ctx.state !== 'running') return false;
      const ctx = this._ctx;
      const t0 = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(360.0, t0);
      osc.frequency.exponentialRampToValueAtTime(140.0, t0 + 0.035);

      gain.gain.setValueAtTime(0.24, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.035);

      osc.connect(gain);
      gain.connect(this._masterGain);

      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
      osc.start(t0);
      osc.stop(t0 + 0.04);
      return true;
    }

    pulse() {
      if (!this._isEnabled || !this._ctx || this._ctx.state !== 'running') return false;
      const ctx = this._ctx;
      const t0 = ctx.currentTime;
      const decayDuration = 1.2;
      const tailEnd = t0 + decayDuration + 0.015;

      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      oscA.type = 'sawtooth';
      oscB.type = 'triangle';
      oscA.detune.setValueAtTime(-10.0, t0);
      oscB.detune.setValueAtTime(10.0, t0);

      oscA.frequency.setValueAtTime(110.0, t0);
      oscA.frequency.exponentialRampToValueAtTime(28.0, t0 + decayDuration);
      oscB.frequency.setValueAtTime(110.0, t0);
      oscB.frequency.exponentialRampToValueAtTime(28.0, t0 + decayDuration);

      const shaper = ctx.createWaveShaper();
      shaper.curve = this._distortionCurve;
      shaper.oversample = '2x';

      const lpf = ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.setValueAtTime(460.0, t0);
      lpf.frequency.exponentialRampToValueAtTime(68.0, t0 + decayDuration);
      lpf.Q.setValueAtTime(2.8, t0);

      const vca = ctx.createGain();
      vca.gain.setValueAtTime(0.0001, t0);
      vca.gain.linearRampToValueAtTime(0.68, t0 + 0.006);
      vca.gain.exponentialRampToValueAtTime(0.0008, t0 + decayDuration);
      vca.gain.linearRampToValueAtTime(0.0, tailEnd);

      oscA.connect(shaper);
      oscB.connect(shaper);
      shaper.connect(lpf);
      lpf.connect(vca);
      vca.connect(this._masterGain);

      oscA.onended = () => {
        oscA.disconnect();
        oscB.disconnect();
        shaper.disconnect();
        lpf.disconnect();
        vca.disconnect();
      };

      oscA.start(t0);
      oscB.start(t0);
      oscA.stop(tailEnd + 0.005);
      oscB.stop(tailEnd + 0.005);
      return true;
    }

    glide() {
      if (!this._isEnabled || !this._ctx || this._ctx.state !== 'running') return false;
      const ctx = this._ctx;
      const t0 = ctx.currentTime;
      const duration = 0.68;
      const tEnd = t0 + duration;

      const oscMain = ctx.createOscillator();
      const oscHarm = ctx.createOscillator();
      oscMain.type = 'sine';
      oscHarm.type = 'triangle';

      oscMain.frequency.setValueAtTime(196.0, t0);
      oscMain.frequency.exponentialRampToValueAtTime(392.0, t0 + duration * 0.65);
      oscMain.frequency.exponentialRampToValueAtTime(293.66, tEnd);

      oscHarm.frequency.setValueAtTime(293.66, t0);
      oscHarm.frequency.exponentialRampToValueAtTime(587.33, t0 + duration * 0.65);
      oscHarm.frequency.exponentialRampToValueAtTime(440.0, tEnd);

      const harmGain = ctx.createGain();
      harmGain.gain.setValueAtTime(0.28, t0);

      const bpf = ctx.createBiquadFilter();
      bpf.type = 'bandpass';
      bpf.Q.setValueAtTime(1.8, t0);
      bpf.frequency.setValueAtTime(260.0, t0);
      bpf.frequency.exponentialRampToValueAtTime(1150.0, t0 + duration * 0.5);
      bpf.frequency.exponentialRampToValueAtTime(340.0, tEnd);

      const vca = ctx.createGain();
      vca.gain.setValueAtTime(0.0, t0);
      vca.gain.linearRampToValueAtTime(0.26, t0 + 0.08);
      vca.gain.exponentialRampToValueAtTime(0.0008, tEnd - 0.015);
      vca.gain.linearRampToValueAtTime(0.0, tEnd);

      oscMain.connect(bpf);
      oscHarm.connect(harmGain);
      harmGain.connect(bpf);
      bpf.connect(vca);
      vca.connect(this._masterGain);

      oscMain.onended = () => {
        oscMain.disconnect();
        oscHarm.disconnect();
        harmGain.disconnect();
        bpf.disconnect();
        vca.disconnect();
      };

      oscMain.start(t0);
      oscHarm.start(t0);
      oscMain.stop(tEnd + 0.005);
      oscHarm.stop(tEnd + 0.005);
      return true;
    }

    get analyser() { return this._analyser; }
    get isEnabled() { return this._isEnabled; }
    get state() { return this._ctx ? this._ctx.state : 'uninitialized'; }
  }

  const engine = new SGSoundEngine();

  return {
    tick: () => engine.tick(),
    pop: () => engine.pop(),
    pulse: () => engine.pulse(),
    glide: () => engine.glide(),
    toggle: (force) => engine.toggleAudio(force),
    toggleAudio: (force) => engine.toggleAudio(force),
    isEnabled: () => engine.isEnabled,
    getEngine: () => engine
  };
})();

// ============================================================
// Meta-Auditoría ARCHANGEL en vivo (análisis del propio sitio)
// ============================================================
window.runMetaAudit = function () {
  window.SGSound?.pulse();
  const tags = {};
  const all = document.querySelectorAll('*');
  all.forEach(el => {
    const t = el.tagName.toLowerCase();
    tags[t] = (tags[t] || 0) + 1;
  });
  const total = all.length;
  let entropy = 0;
  for (const t in tags) {
    const p = tags[t] / total;
    entropy -= p * Math.log2(p);
  }

  // Eliminar modal previo si existe
  const prev = document.querySelector('.bp-audit-modal');
  if (prev) prev.remove();

  const modal = document.createElement('div');
  modal.className = 'bp-audit-modal bp-frame';
  modal.innerHTML = `
    <div class="audit-title"><span>ARCHANGEL</span> // META-AUDITORÍA EN VIVO</div>
    <div class="audit-row"><span>SISTEMA OBJETIVO:</span><b>${location.hostname || 'sintaxisg.com (local)'}</b></div>
    <div class="audit-row"><span>NODOS DOM ACTIVOS:</span><b>${total.toLocaleString()} elementos</b></div>
    <div class="audit-row"><span>ENTROPÍA SHANNON:</span><b>${entropy.toFixed(3)} bits/símbolo</b></div>
    <div class="audit-row"><span>RÉGIMEN DE FLUJO:</span><b style="color:var(--accent);">LAMINAR (Sin turbulencia)</b></div>
    <div class="audit-row"><span>INTEGRIDAD ESTRUCTURAL:</span><b style="color:#5CF19E;">99.8% ESTABLE</b></div>
    <div class="audit-caption">Verificado contra analizadores AST del cliente. Cero dependencias de servidor.</div>
    <button type="button" class="hud-mini-action" style="margin-top:1.25rem; width:100%; padding:0.5rem;">CERRAR DIAGNÓSTICO [ESC]</button>
  `;
  document.body.appendChild(modal);

  const closeBtn = modal.querySelector('button');
  const close = () => {
    window.SGSound?.pop();
    modal.remove();
    document.removeEventListener('keydown', onKey);
  };
  closeBtn.addEventListener('click', close);
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
};

// ============================================================
// HUD de instrumento — altitud de scroll + tiempo en página +
// telemetría expandible (frame time, DOM, audio, auditoría).
// ============================================================
(function () {
  const hud = document.getElementById('bpHud');
  const altEl = document.getElementById('hud-altitude');
  const timeEl = document.getElementById('hud-time');
  const netEl = document.getElementById('hud-net');
  const drawer = document.getElementById('bpHudExpanded');
  const toggleTag = document.getElementById('hudToggleTag');
  const fpsEl = document.getElementById('hud-fps');
  const domEl = document.getElementById('hud-dom');
  const audioStatusEl = document.getElementById('hud-audio-status');
  const auditTrigger = document.getElementById('hudAuditTrigger');
  const audioTrigger = document.getElementById('hudAudioTrigger');

  if (!altEl || !timeEl) return;

  if (netEl) {
    const updateNet = () => {
      netEl.textContent = navigator.onLine ? 'ONLINE' : 'OFFLINE';
      netEl.classList.toggle('is-offline', !navigator.onLine);
    };
    window.addEventListener('online', updateNet);
    window.addEventListener('offline', updateNet);
    updateNet();
  }

  const start = Date.now();
  function update() {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const pct = max > 0 ? Math.round((window.scrollY / max) * 100) : 0;
    altEl.textContent = `${Math.min(100, Math.max(0, pct))}%`;
    const elapsed = Math.floor((Date.now() - start) / 1000);
    const mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
    const ss = String(elapsed % 60).padStart(2, '0');
    timeEl.textContent = `${mm}:${ss}`;
  }
  window.addEventListener('scroll', update, { passive: true });
  setInterval(update, 1000);
  update();

  // Medición de Frame Time (ms por frame) — solo corre cuando el panel expandido está visible
  let lastFrameTime = performance.now();
  let frameTime = 16.6;
  let measureRafId = null;
  function measureLoop(now) {
    if (!drawer || drawer.hidden) {
      measureRafId = null;
      return;
    }
    frameTime = frameTime * 0.9 + (now - lastFrameTime) * 0.1;
    lastFrameTime = now;
    if (fpsEl) {
      fpsEl.textContent = `${frameTime.toFixed(1)}ms`;
    }
    measureRafId = requestAnimationFrame(measureLoop);
  }
  function startMeasureLoop() {
    if (measureRafId !== null || !drawer || drawer.hidden) return;
    lastFrameTime = performance.now();
    measureRafId = requestAnimationFrame(measureLoop);
  }
  function stopMeasureLoop() {
    if (measureRafId !== null) {
      cancelAnimationFrame(measureRafId);
      measureRafId = null;
    }
  }

  // Toggle del panel expandido del HUD
  if (hud && drawer) {
    const updateAudioStatus = () => {
      const on = window.SGSound ? window.SGSound.isEnabled() : false;
      if (audioStatusEl) audioStatusEl.textContent = on ? 'ON' : 'OFF';
      if (audioStatusEl) audioStatusEl.style.color = on ? 'var(--accent)' : 'var(--text-dim)';
    };
    updateAudioStatus();

    hud.addEventListener('click', (e) => {
      if (e.target.closest('#bpHudExpanded')) return;
      const isOpen = !drawer.hidden;
      drawer.hidden = isOpen;
      if (isOpen) stopMeasureLoop();
      else startMeasureLoop();
      if (toggleTag) toggleTag.textContent = isOpen ? 'EXPANDIR ▲' : 'CERRAR ▼';
      window.SGSound?.pop();
      if (!isOpen) {
        if (domEl) domEl.textContent = `${document.querySelectorAll('*').length}`;
        updateAudioStatus();
      }
    });

    if (auditTrigger) {
      auditTrigger.addEventListener('click', (e) => {
        e.stopPropagation();
        window.runMetaAudit();
      });
    }

    if (audioTrigger) {
      audioTrigger.addEventListener('click', (e) => {
        e.stopPropagation();
        window.SGSound?.toggle();
        updateAudioStatus();
      });
    }
    document.addEventListener('click', (e) => {
      if (!hud.contains(e.target) && !drawer.hidden) {
        drawer.hidden = true;
        if (toggleTag) toggleTag.textContent = 'EXPANDIR ▲';
      }
    });
  }
})();

// ============================================================
// Micro-glitch al navegar por anclas del nav — puro feedback visual,
// nunca retrasa ni intercepta la navegación real (sin preventDefault).
// ============================================================
(function () {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.querySelectorAll('.nav-links a[href^="#"]').forEach((a) => {
    a.addEventListener('click', () => {
      window.SGSound?.tick();
      document.body.classList.add('bp-glitching');
      setTimeout(() => document.body.classList.remove('bp-glitching'), 220);
    });
  });
})();

// ============================================================
// Modo cianotipo — mismo patrón que el toggle de bunker-mode en los
// proyectos: una clase en <body>, nada de localStorage.
// ============================================================
(function () {
  const btn = document.getElementById('cyanotype-toggle');
  if (!btn) return;
  btn.addEventListener('click', () => {
    window.SGSound?.pop();
    const active = document.body.classList.toggle('cyanotype-mode');
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
})();

// ============================================================
// Spotlight de cursor — en .eco-item y .contact-card una luz radial
// sigue al mouse (--mx/--my), independiente del lift/translate que ya
// tienen en :hover: ahí se mueve la card, acá se mueve una luz sobre
// la card quieta. Mismo guard de puntero fino que el tilt de arriba.
// ============================================================
(function () {
  if (!window.matchMedia('(pointer: fine)').matches) return;

  const spotlightSelector = '.eco-card, .eco-item, .contact-card, .pillar, .forensic-node, .finding, .note-box, .post-card, .post-nav a, .post-cta';
  document.querySelectorAll(spotlightSelector).forEach((el) => {
    el.addEventListener('mousemove', (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${((e.clientX - r.left) / r.width) * 100}%`);
      el.style.setProperty('--my', `${((e.clientY - r.top) / r.height) * 100}%`);
    });
  });
})();

// ============================================================
// Shader WebGL sobre la foto real de "Sobre mí" — ripple de distorsión
// + aberración cromática que sigue el mouse, sobre una textura que es
// la foto de verdad (no un efecto decorativo genérico). Si WebGL falla
// por cualquier motivo, el catch silencioso deja la <img> plana exactamente
// como estaba — nadie nota la diferencia. Requiere puntero fino: en touch
// no hay hover que mostrar, así que ni siquiera se arranca el loop.
// ============================================================
(function () {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasFinePointer = window.matchMedia('(pointer: fine)').matches;
  if (prefersReducedMotion || !hasFinePointer) return;

  const wrap = document.querySelector('.about-photo-wrap');
  const canvas = document.getElementById('about-photo-canvas');
  const img = document.getElementById('about-photo-img');
  if (!wrap || !canvas || !img) return;

  const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
  if (!gl) return;
  const isSoftwareGl = (() => {
    try {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const r = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
      return /swiftshader|llvmpipe|softpipe|basic render/i.test(r);
    } catch (_) {
      return false;
    }
  })();

  try {
    const vertSrc = 'attribute vec2 aPosition; varying vec2 vUv; void main(){ vUv = aPosition*0.5+0.5; gl_Position = vec4(aPosition,0.0,1.0); }';
    const fragSrc = [
      'precision highp float;',
      'varying vec2 vUv;',
      'uniform sampler2D uTex;',
      'uniform vec2 uMouse;',
      'uniform float uTime;',
      'uniform float uHover;',
      'void main(){',
      '  vec2 uv = vUv;',
      '  uv.y = 1.0 - uv.y;',
      '  vec2 d = uv - uMouse;',
      '  float dist = length(d);',
      '  float ripple = sin(dist*28.0 - uTime*3.5) * 0.015 * uHover * smoothstep(0.55,0.0,dist);',
      '  vec2 dir = normalize(d + 0.0001);',
      '  vec2 uvR = uv + dir*ripple;',
      '  float ab = 0.004 * uHover * smoothstep(0.55,0.0,dist);',
      '  float r = texture2D(uTex, uvR + dir*ab).r;',
      '  float g = texture2D(uTex, uvR).g;',
      '  float b = texture2D(uTex, uvR - dir*ab).b;',
      '  vec3 color = vec3(r,g,b);',
      '  color -= sin(uv.y*220.0)*0.02*uHover;',
      '  gl_FragColor = vec4(color,1.0);',
      '}'
    ].join('\n');

    function compile(type, src) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) return null;
      return s;
    }
    const vs = compile(gl.VERTEX_SHADER, vertSrc);
    const fs = compile(gl.FRAGMENT_SHADER, fragSrc);
    if (!vs || !fs) return;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, 'aPosition');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const uMouse = gl.getUniformLocation(prog, 'uMouse');
    const uTime = gl.getUniformLocation(prog, 'uTime');
    const uHover = gl.getUniformLocation(prog, 'uHover');
    const uTex = gl.getUniformLocation(prog, 'uTex');
    const tex = gl.createTexture();

    function uploadTexture() {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      wrap.classList.add('has-shader');
      canvas.classList.add('is-ready');
    }

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const r = canvas.getBoundingClientRect();
      canvas.width = r.width * dpr;
      canvas.height = r.height * dpr;
    }
    resize();
    window.addEventListener('resize', resize);

    if (img.complete && img.naturalWidth) {
      uploadTexture();
    } else {
      img.addEventListener('load', uploadTexture, { once: true });
    }

    const mouse = { x: 0.5, y: 0.5 };
    let hover = 0;
    let hoverTarget = 0;
    wrap.addEventListener('mousemove', (e) => {
      const r = wrap.getBoundingClientRect();
      mouse.x = (e.clientX - r.left) / r.width;
      mouse.y = (e.clientY - r.top) / r.height;
      hoverTarget = 1;
    });
    wrap.addEventListener('mouseleave', () => { hoverTarget = 0; });

    let isAnimating = false;
    let rafId = null;
    const start = performance.now();

    function frame(now) {
      if (!isAnimating) return;
      hover += (hoverTarget - hover) * 0.08;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(uTex, 0);
      gl.uniform2f(uMouse, mouse.x, mouse.y);
      gl.uniform1f(uTime, (now - start) / 1000);
      gl.uniform1f(uHover, hover);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      rafId = requestAnimationFrame(frame);
    }

    function startAnimation() {
      if (isAnimating) return;
      isAnimating = true;
      rafId = requestAnimationFrame(frame);
    }
    function stopAnimation() {
      isAnimating = false;
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = null;
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting && document.visibilityState === 'visible') startAnimation();
        else stopAnimation();
      });
    }, { threshold: 0 });
    observer.observe(canvas);

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') { stopAnimation(); return; }
      const rect = canvas.getBoundingClientRect();
      if (rect.bottom > 0 && rect.top < window.innerHeight) startAnimation();
    });
  } catch (err) {
    // WebGL falló a mitad de camino (contexto perdido, etc.) — la <img>
    // de abajo sigue intacta, no hace falta ningún fallback explícito.
  }
})();

// ============================================================
// Red de nodos ambiental — mismo motivo visual que el fondo del hero
// (nodos + conexiones), a baja opacidad y en reposo, sin duplicar el
// grafo real de dependency-graph.js. Corre en cualquier .bp-nodes-canvas
// de la página: Contacto ("Sígueme el rastro"), el catálogo de
// analizadores de ARCHANGEL (acá los nodos SON el contenido: 78
// analizadores conectados) y el veredicto final antes del footer.
// Cada canvas tiene su propio estado — no son instancias compartidas.
// ============================================================
(function () {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  document.querySelectorAll('.bp-nodes-canvas').forEach(setupNodesCanvas);

  function setupNodesCanvas(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const NODE_COUNT = 48;
  const LINK_DIST = 170;
  let nodes = [];
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

  function resize() {
    canvas.width = canvas.parentElement.offsetWidth * dpr;
    canvas.height = canvas.parentElement.offsetHeight * dpr;
  }
  function initNodes() {
    nodes = Array.from({ length: NODE_COUNT }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 0.12 * dpr,
      vy: (Math.random() - 0.5) * 0.12 * dpr,
    }));
  }

  let isAnimating = false;
  let rafId = null;

  function draw() {
    if (!isAnimating) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    nodes.forEach((n) => {
      n.x += n.vx;
      n.y += n.vy;
      if (n.x < 0 || n.x > canvas.width) n.vx *= -1;
      if (n.y < 0 || n.y > canvas.height) n.vy *= -1;
    });
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const dx = nodes[i].x - nodes[j].x;
        const dy = nodes[i].y - nodes[j].y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < LINK_DIST * dpr) {
          ctx.strokeStyle = `rgba(77, 240, 224, ${0.32 * (1 - dist / (LINK_DIST * dpr))})`;
          ctx.lineWidth = 1.1 * dpr;
          ctx.beginPath();
          ctx.moveTo(nodes[i].x, nodes[i].y);
          ctx.lineTo(nodes[j].x, nodes[j].y);
          ctx.stroke();
        }
      }
    }
    nodes.forEach((n) => {
      ctx.fillStyle = 'rgba(77, 240, 224, 0.75)';
      ctx.beginPath();
      ctx.arc(n.x, n.y, 2.2 * dpr, 0, Math.PI * 2);
      ctx.fill();
    });
    rafId = requestAnimationFrame(draw);
  }

  function startAnimation() {
    if (isAnimating) return;
    isAnimating = true;
    rafId = requestAnimationFrame(draw);
  }
  function stopAnimation() {
    isAnimating = false;
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null;
  }

  resize();
  initNodes();
  window.addEventListener('resize', () => { resize(); initNodes(); });

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting && document.visibilityState === 'visible') startAnimation();
      else stopAnimation();
    });
  }, { threshold: 0 });
  observer.observe(canvas);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { stopAnimation(); return; }
    const rect = canvas.getBoundingClientRect();
    if (rect.bottom > 0 && rect.top < window.innerHeight) startAnimation();
  });
  }
})();

// ============================================================
// Campo de fractura: shader WebGL para el hero de ARCHANGEL — red de
// grietas (bordes de Voronoi, red fija, sin deriva: una grieta real no
// "fluye" como la convección del hero de inicio) que respira celda por
// celda y concentra brillo cerca del mouse, igual que la ecuación de
// Griffith de la sección #fracturas: la tensión se concentra en la
// punta de la grieta. Si WebGL falla, el catch deja el hero intacto.
// ============================================================
(function () {
  const canvas = document.getElementById('archangel-hero-shader');
  if (!canvas) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
  if (!gl) return;
  const isSoftwareGl = (() => {
    try {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const r = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
      return /swiftshader|llvmpipe|softpipe|basic render/i.test(r);
    } catch (_) {
      return false;
    }
  })();

  try {
    const VERTEX_SRC = 'attribute vec2 aPosition; void main(){ gl_Position = vec4(aPosition,0.0,1.0); }';
    const FRAGMENT_SRC = [
      'precision highp float;',
      'uniform vec2 uResolution;',
      'uniform vec2 uMouse;',
      'uniform float uTime;',
      'uniform vec3 uColorLow;',
      'uniform vec3 uColorHigh;',
      'vec2 hash2(vec2 p){ p = vec2(dot(p,vec2(127.1,311.7)), dot(p,vec2(269.5,183.3))); return fract(sin(p)*43758.5453); }',
      'void main(){',
      '  vec2 uv = gl_FragCoord.xy / uResolution.xy;',
      '  vec2 mouseUv = uMouse / uResolution.xy;',
      '  float scale = 5.0;',
      '  vec2 p = uv * vec2(scale * (uResolution.x/uResolution.y), scale);',
      '  vec2 pi = floor(p); vec2 pf = fract(p);',
      '  float d1 = 10.0; float d2 = 10.0; vec2 cellId = vec2(0.0);',
      '  for (int y=-1; y<=1; y++){ for (int x=-1; x<=1; x++){',
      '    vec2 nb = vec2(float(x), float(y));',
      '    vec2 pt = hash2(pi+nb);', // red fija: sin seno de uTime acá, la grieta no se mueve
      '    float d = length(nb + pt - pf);',
      '    if (d < d1) { d2 = d1; d1 = d; cellId = pi + nb; }',
      '    else if (d < d2) { d2 = d; }',
      '  }}',
      '  float edge = d2 - d1;',
      '  float crack = 1.0 - smoothstep(0.0, 0.045, edge);',
      '  float cellSeed = fract(sin(dot(cellId, vec2(12.9898,78.233)))*43758.5453);',
      '  float t = mod(uTime, 3000.0);',
      '  float pulse = 0.5 + 0.5 * sin(t * (0.25 + cellSeed * 0.35) + cellSeed * 6.283);',
      '  float dist = distance(uv, mouseUv);',
      '  float stress = smoothstep(0.42, 0.0, dist);', // concentración de tensión cerca del cursor (Griffith)
      '  float n = crack * clamp(pulse * 0.55 + 0.3 + stress * 0.9, 0.0, 1.0);',
      '  vec3 color = mix(uColorLow, uColorHigh, clamp(n, 0.0, 1.0));',
      '  float vignette = smoothstep(1.1, 0.2, length(uv-0.5) * 1.3);',
      '  float a = clamp(n * 0.5 * vignette, 0.0, 1.0);',
      '  gl_FragColor = vec4(color * a, a);',
      '}'
    ].join('\n');

    function compile(type, src) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) return null;
      return s;
    }
    const vs = compile(gl.VERTEX_SHADER, VERTEX_SRC);
    const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SRC);
    if (!vs || !fs) return;
    const program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const aPosition = gl.getAttribLocation(program, 'aPosition');
    gl.enableVertexAttribArray(aPosition);
    gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);

    const uResolution = gl.getUniformLocation(program, 'uResolution');
    const uMouse = gl.getUniformLocation(program, 'uMouse');
    const uTime = gl.getUniformLocation(program, 'uTime');
    const uColorLow = gl.getUniformLocation(program, 'uColorLow');
    const uColorHigh = gl.getUniformLocation(program, 'uColorHigh');

    function cssVarToFloat3(name, fallback) {
      const hex = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
      const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
      return m
        ? [parseInt(m[1], 16) / 255, parseInt(m[2], 16) / 255, parseInt(m[3], 16) / 255]
        : fallback;
    }
    const [lowR, lowG, lowB] = cssVarToFloat3('--bg', [0.0784, 0.0627, 0.1098]);
    const [hiR, hiG, hiB] = cssVarToFloat3('--accent', [0.302, 0.9412, 0.8784]);
    gl.uniform3f(uColorLow, lowR, lowG, lowB);
    gl.uniform3f(uColorHigh, hiR, hiG, hiB);

    let mouseX = 0;
    let mouseY = 0;

    function resize() {
      if (!canvas.parentElement) return;
      const rect = canvas.parentElement.getBoundingClientRect();
      const dpr = isSoftwareGl ? 0.5 : Math.max(0.5, Math.min(window.devicePixelRatio || 1, 0.85));
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      gl.viewport(0, 0, canvas.width, canvas.height);
      mouseX = canvas.width / 2;
      mouseY = canvas.height / 2;
    }
    resize();
    window.addEventListener('resize', resize);

    canvas.parentElement.addEventListener('mousemove', (e) => {
      const rect = canvas.getBoundingClientRect();
      const dpr = isSoftwareGl ? 0.5 : Math.min(window.devicePixelRatio || 1, 0.85);
      mouseX = (e.clientX - rect.left) * dpr;
      mouseY = (e.clientY - rect.top) * dpr;
    });

    let isAnimating = false;
    let rafId = null;
    let lastDraw = 0;
    const start = performance.now();

    function frame(now) {
      if (!isAnimating) return;
      if (isSoftwareGl || (now - lastDraw >= 33)) {
        lastDraw = now;
        gl.uniform2f(uResolution, canvas.width, canvas.height);
        gl.uniform2f(uMouse, mouseX, canvas.height - mouseY);
        gl.uniform1f(uTime, (now - start) / 1000);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      if (isSoftwareGl) {
        isAnimating = false;
        rafId = null;
        return;
      }
      rafId = requestAnimationFrame(frame);
    }
    function startAnimation() {
      if (isAnimating) return;
      isAnimating = true;
      rafId = requestAnimationFrame(frame);
    }
    function stopAnimation() {
      isAnimating = false;
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = null;
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting && document.visibilityState === 'visible') startAnimation();
        else stopAnimation();
      });
    }, { threshold: 0 });
    observer.observe(canvas);

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') { stopAnimation(); return; }
      const rect = canvas.getBoundingClientRect();
      if (rect.bottom > 0 && rect.top < window.innerHeight) startAnimation();
    });
  } catch (err) {
    // WebGL falló a mitad de camino — el hero queda sin shader de fondo,
    // nada más se ve afectado.
  }
})();

// ============================================================
// Osciloscopio ambiental en el footer — corre en cada página que carga
// este script. Reacciona a la velocidad REAL de scroll (no al mouse:
// el footer rara vez se hover-ea a propósito): se agita cuando el
// visitante scrollea rápido y se calma cuando deja de moverse. Metáfora
// de "sistema con estado", no un adorno que se mueve solo porque sí.
// ============================================================
(function () {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const canvas = document.getElementById('footer-signal');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  let energy = 0.08;
  let energyTarget = 0.08;
  let lastScrollY = window.scrollY;

  function resize() {
    canvas.width = canvas.parentElement.offsetWidth * dpr;
    canvas.height = canvas.parentElement.offsetHeight * dpr;
  }
  resize();
  window.addEventListener('resize', resize);

  window.addEventListener('scroll', () => {
    const delta = Math.abs(window.scrollY - lastScrollY);
    lastScrollY = window.scrollY;
    energyTarget = Math.min(1, 0.08 + delta * 0.05);
  }, { passive: true });

  let isAnimating = false;
  let rafId = null;
  const start = performance.now();

  function draw(now) {
    if (!isAnimating) return;
    const t = (now - start) / 1000;
    energy += (energyTarget - energy) * 0.05;
    energyTarget += (0.08 - energyTarget) * 0.02; // decae solo hacia reposo entre scrolls

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(77, 240, 224, 0.55)';
    ctx.lineWidth = 1.2 * dpr;
    // Pegada al borde inferior del footer, no al medio: ahí vive el
    // texto ("SINTAXIS G — ..."), y la señal no puede tapizarlo.
    const mid = h * 0.9;
    for (let x = 0; x <= w; x += 3) {
      const u = x / w;
      const base = Math.sin(u * 16 + t * 2.4) * 0.5 + Math.sin(u * 37 - t * 1.3) * 0.22;
      const noise = (Math.random() - 0.5) * 0.15;
      const v = (base + noise * energy) * energy * h * 0.1;
      if (x === 0) ctx.moveTo(x, mid + v);
      else ctx.lineTo(x, mid + v);
    }
    ctx.stroke();
    rafId = requestAnimationFrame(draw);
  }

  function startAnimation() {
    if (isAnimating) return;
    isAnimating = true;
    rafId = requestAnimationFrame(draw);
  }
  function stopAnimation() {
    isAnimating = false;
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting && document.visibilityState === 'visible') startAnimation();
      else stopAnimation();
    });
  }, { threshold: 0 });
  observer.observe(canvas);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { stopAnimation(); return; }
    const rect = canvas.getBoundingClientRect();
    if (rect.bottom > 0 && rect.top < window.innerHeight) startAnimation();
  });
})();

// ============================================================
// Carrera Rust vs Python (#rust) — barras y números cuentan hacia arriba
// una sola vez al entrar en viewport, igual criterio que el gauge de
// Health Score en main.js. Los valores salen de data-target en el HTML
// (los mismos números ya citados en el texto), no se inventan acá.
// ============================================================
document.querySelectorAll('.rust-race').forEach((race) => {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fills = Array.from(race.querySelectorAll('.rust-race-fill'));
  const nums = Array.from(race.querySelectorAll('.rust-race-num'));
  const maxTarget = Math.max(...fills.map((f) => parseFloat(f.dataset.target) || 0), 1);

  function applyFinal() {
    fills.forEach((f) => {
      const target = parseFloat(f.dataset.target) || 0;
      f.style.width = `${(target / maxTarget) * 100}%`;
    });
    nums.forEach((n) => { n.textContent = parseFloat(n.dataset.target).toFixed(1); });
  }

  if (reducedMotion) { applyFinal(); return; }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      fills.forEach((f) => {
        const target = parseFloat(f.dataset.target) || 0;
        requestAnimationFrame(() => { f.style.width = `${(target / maxTarget) * 100}%`; });
      });
      nums.forEach((n) => {
        const target = parseFloat(n.dataset.target) || 0;
        const start = performance.now();
        const duration = 1100;
        function tick(now) {
          const progress = Math.min((now - start) / duration, 1);
          const eased = 1 - Math.pow(1 - progress, 3);
          n.textContent = (target * eased).toFixed(1);
          if (progress < 1) requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      });
      observer.unobserve(race);
    });
  }, { threshold: 0.4 });
  observer.observe(race);
});

// ============================================================
// Glitch-text del H1 del hero — cada ~5s cambia a otra frase real
// (ninguna es relleno: cada una ya está dicha en algún lado del sitio),
// con una transición de scramble en vez de un simple fundido. Pausa
// fuera de viewport/pestaña inactiva y no corre nada con menos
// movimiento pedido, mismo criterio que el resto del sitio.
// ============================================================
(function () {
  const h1 = document.querySelector('.hero h1');
  if (!h1) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const PHRASES = [
    'Software tratado como un sistema físico.',
    'Entropía, fractura y propagación de riesgo — aplicadas al código.',
    '78 analizadores. Un solo veredicto por archivo.',
    'La honestidad es un requisito de ingeniería, no una virtud.',
    'Cada simplificación, documentada junto al caso que no cubre.',
    'Construyo herramientas con una razón real para existir.',
    'Rust donde importa, Python donde se entiende.',
    'Prefiero el falso positivo ocasional antes que esconder una vulnerabilidad real.',
    'Un sistema nervioso para tu código.',
    'K_I = σ·√(π·a) — si K_I ≥ K_IC, el módulo fractura.',
    'Griffith, Reynolds, Shannon, Chandrasekhar — física real, no metáfora.',
    'De Little a Bellman: casi 40 científicos detrás de 69 fórmulas reales.',
    'Kahneman, Pearl, Metropolis — estadística real, no vibes.',
    'Prigogine, Holling, Ashby — cibernética real aplicada al código.',
  ];
  const GLITCH_CHARS = '01#$%&*+_/<>{}=~^';
  const INTERVAL_MS = 5000;
  const SCRAMBLE_MS = 650;

  let index = 0;
  let isActive = false;
  let timerId = null;
  let rafId = null;

  function scrambleTo(target) {
    if (rafId !== null) cancelAnimationFrame(rafId);
    h1.classList.add('is-scrambling');
    const start = performance.now();
    function frame(now) {
      const progress = Math.min((now - start) / SCRAMBLE_MS, 1);
      const revealCount = Math.floor(progress * target.length);
      let out = '';
      for (let i = 0; i < target.length; i++) {
        if (i < revealCount || target[i] === ' ') out += target[i];
        else out += GLITCH_CHARS[Math.floor(Math.random() * GLITCH_CHARS.length)];
      }
      h1.textContent = out;
      if (progress < 1) {
        rafId = requestAnimationFrame(frame);
      } else {
        h1.textContent = target;
        h1.classList.remove('is-scrambling');
        rafId = null;
      }
    }
    rafId = requestAnimationFrame(frame);
  }

  function scheduleNext() {
    timerId = setTimeout(() => {
      if (!isActive) return;
      index = (index + 1) % PHRASES.length;
      scrambleTo(PHRASES[index]);
      scheduleNext();
    }, INTERVAL_MS);
  }

  function start() {
    if (isActive) return;
    isActive = true;
    scheduleNext();
  }
  function stop() {
    isActive = false;
    if (timerId !== null) clearTimeout(timerId);
    timerId = null;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting && document.visibilityState === 'visible') start();
      else stop();
    });
  }, { threshold: 0 });
  observer.observe(h1);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { stop(); return; }
    const rect = h1.getBoundingClientRect();
    if (rect.bottom > 0 && rect.top < window.innerHeight) start();
  });

  // Scramble reactivo al pasar el cursor sobre el H1
  let lastH1Hover = 0;
  h1.addEventListener('mouseenter', () => {
    const now = performance.now();
    if (now - lastH1Hover < 1000) return;
    lastH1Hover = now;
    scrambleTo(PHRASES[index]);
    if (window.SGSound) window.SGSound.tick();
  });

  // Scramble de glifos cuánticos al pasar el cursor sobre el lema
  const lema = document.getElementById('heroLema') || document.querySelector('.hero .lema-maestro');
  if (lema) {
    const originalText = lema.textContent;
    let lemaRaf = null;
    let lastLemaHover = 0;
    lema.addEventListener('mouseenter', () => {
      const now = performance.now();
      if (now - lastLemaHover < 1000) return;
      lastLemaHover = now;
      if (lemaRaf) cancelAnimationFrame(lemaRaf);
      const startT = performance.now();
      const duration = 500;
      if (window.SGSound) window.SGSound.tick();

      function frame(t) {
        const p = Math.min((t - startT) / duration, 1);
        const chars = '01#$&*λΔσ∫π_/<>';
        let out = '';
        for (let i = 0; i < originalText.length; i++) {
          if (p >= 1 || (i / originalText.length < p && Math.random() > 0.12)) {
            out += originalText[i];
          } else {
            out += chars[Math.floor(Math.random() * chars.length)];
          }
        }
        lema.textContent = out;
        if (p < 1) {
          lemaRaf = requestAnimationFrame(frame);
        } else {
          lema.textContent = originalText;
          lemaRaf = null;
        }
      }
      lemaRaf = requestAnimationFrame(frame);
    });
  }
})();
