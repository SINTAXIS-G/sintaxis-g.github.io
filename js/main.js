// ============================================================
// SINTAXIS G — interacciones del sitio
// Todo aquí es opcional/progresivo: si un elemento no existe
// en la página actual, ese bloque simplemente no hace nada.
// ============================================================

// ---------- 0. Saludo de bienvenida (hora local + visita recurrente) ----------
// No es "bienvenido" genérico para todo el mundo: cambia según la hora del
// que está mirando la pantalla ahora mismo, y reconoce si ya estuvo acá
// antes (localStorage, nada de cookies ni tracking real — vive solo en
// este navegador). Vocabulario físico (entropía, energía, disipación) en
// vez de la metáfora de forja — coherente con lo que el sitio ya cita
// (Shannon, Prigogine) en vez de ser una postal de herrería. Varias
// frases por franja, elegidas al azar en cada carga para que no se
// sienta siempre igual entre visitas.
const heroGreeting = document.getElementById('hero-greeting');
if (heroGreeting) {
  const GREETINGS = {
    madrugada: [
      'Sistema en reposo térmico — mínima entropía, máxima calma.',
      'A esta hora el sistema disipa poca energía. Como vos, seguramente.',
      'Baja entropía, pocas señales — casi en equilibrio.',
      'El ruido de fondo baja a esta hora. Se nota la diferencia.',
    ],
    manana: [
      'El sistema empieza a ganar energía.',
      'Arranca el ciclo — la entropía vuelve a subir.',
      'Primeras señales del día: el sistema se reactiva.',
      'Energía en aumento, como cualquier sistema al amanecer.',
    ],
    tarde: [
      'Sistema en régimen estable — alta actividad, bajo control.',
      'Máxima disipación de energía del ciclo.',
      'El sistema corre a régimen pleno.',
      'Punto de mayor actividad del ciclo diario.',
    ],
    noche: [
      'El sistema se enfría, pero nunca llega a cero absoluto.',
      'Menor energía, mismo sistema — nunca realmente en reposo.',
      'De noche el sistema disipa menos, pero sigue vivo.',
      'Entropía descendiendo, proceso sin detenerse del todo.',
    ],
  };
  const RETURNING_SUFFIXES = [
    ' El sistema te reconoce — estado repetido, no aleatorio.',
    ' Segunda medición, mismo observador.',
    ' El patrón se repite: volviste.',
    ' No es ruido, es una señal repetida: volviste.',
  ];
  const pickRandom = (arr) => arr[Math.floor(Math.random() * arr.length)];

  const hour = new Date().getHours();
  let pool;
  if (hour < 6) pool = GREETINGS.madrugada;
  else if (hour < 12) pool = GREETINGS.manana;
  else if (hour < 19) pool = GREETINGS.tarde;
  else pool = GREETINGS.noche;

  let greeting = pickRandom(pool);

  try {
    if (localStorage.getItem('sg_visited')) {
      greeting += pickRandom(RETURNING_SUFFIXES);
    } else {
      localStorage.setItem('sg_visited', '1');
    }
  } catch (e) {
    // Storage bloqueado (modo privado, permisos) — el saludo normal
    // igual se muestra, solo sin la parte de "visita recurrente".
  }

  heroGreeting.textContent = greeting;
}

// ---------- 1. Nav activo según sección visible ----------
const sections = document.querySelectorAll('section[id], header[id]');
const navLinks = document.querySelectorAll('.nav-links a');

if (sections.length && navLinks.length) {
  const navObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        const id = entry.target.getAttribute('id');
        navLinks.forEach((link) => {
          link.style.color = link.getAttribute('href') === `#${id}` ? 'var(--accent)' : '';
        });
      }
    });
  }, { rootMargin: '-40% 0px -50% 0px' });

  sections.forEach((section) => navObserver.observe(section));
}

// ---------- 2. Scroll reveal ----------
// Marca como "reveal" cualquier bloque de sección que no sea el hero,
// y lo anima al entrar en viewport.
const revealTargets = document.querySelectorAll(
  'section .wrap > *, .proj-block .wrap > *'
);
revealTargets.forEach((el) => el.classList.add('reveal'));

if (revealTargets.length) {
  // threshold bajo + rootMargin negativo abajo: el elemento empieza a
  // aparecer apenas asoma en el viewport, no cuando ya el 15% de un
  // bloque alto (párrafos largos) quedó visible — eso era lo que dejaba
  // la sección en blanco 1-2s al llegar a ella.
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.01, rootMargin: '0px 0px -5% 0px' });

  revealTargets.forEach((el) => revealObserver.observe(el));
}

// ---------- 2b. Scroll reveal lateral (lista de ecosistema) ----------
// Cada fila de .eco-item entra desde un costado alterno -- impares desde
// la izquierda, pares desde la derecha -- convergiendo al centro, en vez
// de aparecer de golpe junto con el resto del bloque. Si el usuario pide
// menos movimiento, no se agrega la clase: las filas ya están visibles.
const ecoItems = document.querySelectorAll('.eco-item');
if (ecoItems.length && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  ecoItems.forEach((el, i) => {
    el.classList.add(i % 2 === 0 ? 'reveal-left' : 'reveal-right');
  });

  const ecoObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        ecoObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.15 });

  ecoItems.forEach((el) => ecoObserver.observe(el));
}

// ---------- 2.5 Peso tipográfico bajo estrés ----------
// Los títulos de proyecto (.stress-title) ganan peso de fuente a
// medida que se acercan al centro del viewport — metáfora de tensión
// mecánica aplicada a la tipografía. Usa font-variation-settings sobre
// una variable font real (Space Grotesk 300..700), por eso no corre
// en el compositor como transform/opacity: se limita a 1-2 títulos
// por página y se desactiva con prefers-reduced-motion.
const stressTitles = document.querySelectorAll('.stress-title');
const hasNativeScrollTimeline = typeof CSS !== 'undefined' && CSS.supports && CSS.supports('animation-timeline', 'view()');
if (stressTitles.length && !hasNativeScrollTimeline && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const MIN_WEIGHT = 350;
  const MAX_WEIGHT = 700;
  let stressTicking = false;

  const updateStress = () => {
    const vh = window.innerHeight;
    const viewportCenter = vh / 2;
    stressTitles.forEach((el) => {
      const r = el.getBoundingClientRect();
      const elCenter = r.top + r.height / 2;
      const dist = Math.abs(elCenter - viewportCenter);
      const t = Math.max(0, 1 - dist / (vh * 0.6));
      const weight = Math.round(MIN_WEIGHT + t * (MAX_WEIGHT - MIN_WEIGHT));
      el.style.fontVariationSettings = `'wght' ${weight}`;
    });
    stressTicking = false;
  };

  window.addEventListener('scroll', () => {
    if (!stressTicking) {
      requestAnimationFrame(updateStress);
      stressTicking = true;
    }
  }, { passive: true });

  updateStress();
}

// ---------- 2.6 Física de arrastre en los stats del hero ----------
// "Software tratado como un sistema físico" tomado literal: estos bloques
// son masas con resorte (spring-mass-damper) hacia su posición de reposo,
// no un transition: ease de CSS. Se arrastran con inercia real y se
// asientan con un rebote amortiguado, como un objeto físico de verdad.
const physicsEls = document.querySelectorAll('.hero-meta > div');
if (physicsEls.length && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const SPRING_K = 0.012;
  const DAMPING = 0.18;

  physicsEls.forEach((el) => {
    el.classList.add('physics-drag');
    let x = 0, y = 0, vx = 0, vy = 0;
    let dragging = false, lastX = 0, lastY = 0, lastT = 0;
    let rafId = null;

    const render = () => { el.style.transform = `translate(${x}px, ${y}px)`; };

    const step = () => {
      const ax = -SPRING_K * x - DAMPING * vx;
      const ay = -SPRING_K * y - DAMPING * vy;
      vx += ax;
      vy += ay;
      x += vx;
      y += vy;
      render();
      if (Math.abs(vx) > 0.02 || Math.abs(vy) > 0.02 || Math.abs(x) > 0.05 || Math.abs(y) > 0.05) {
        rafId = requestAnimationFrame(step);
      } else {
        x = 0; y = 0; vx = 0; vy = 0;
        render();
        rafId = null;
      }
    };

    el.addEventListener('pointerdown', (e) => {
      dragging = true;
      if (rafId) cancelAnimationFrame(rafId);
      el.setPointerCapture(e.pointerId);
      lastX = e.clientX;
      lastY = e.clientY;
      lastT = performance.now();
      el.classList.add('is-dragging');
    });

    el.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const now = performance.now();
      const dt = Math.max(now - lastT, 1);
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      x += dx;
      y += dy;
      vx = (dx / dt) * 16;
      vy = (dy / dt) * 16;
      lastX = e.clientX;
      lastY = e.clientY;
      lastT = now;
      render();
    });

    const release = () => {
      if (!dragging) return;
      dragging = false;
      el.classList.remove('is-dragging');
      rafId = requestAnimationFrame(step);
    };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
  });
}

// ---------- 3. Barra de progreso de scroll ----------
const progressBar = document.querySelector('.scroll-progress');
if (progressBar) {
  window.addEventListener('scroll', () => {
    const scrolled = document.documentElement.scrollTop;
    const height = document.documentElement.scrollHeight - document.documentElement.clientHeight;
    progressBar.style.width = height > 0 ? `${(scrolled / height) * 100}%` : '0%';
  }, { passive: true });
}

// ---------- 4. Números animados en el hero ----------
const statEls = document.querySelectorAll('.hero-meta strong, .stat b');
function animateNumber(el) {
  const raw = el.textContent.trim();
  const match = raw.match(/^([~]?)(\d+)(.*)$/);
  if (!match) return; // no es numérico (ej. "Local-first"), se deja tal cual
  const [, prefix, numStr, suffix] = match;
  const target = parseInt(numStr, 10);
  const duration = 900;
  const start = performance.now();

  function tick(now) {
    const progress = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const current = Math.round(target * eased);
    el.textContent = `${prefix}${current}${suffix}`;
    if (progress < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

if (statEls.length) {
  const statObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        animateNumber(entry.target);
        statObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.6 });
  statEls.forEach((el) => statObserver.observe(el));
}

// ---------- 5. Revelado tipo "typing" del finding de taint ----------
const finding = document.querySelector('.finding');
if (finding) {
  const findingObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        const rows = finding.querySelectorAll('div');
        rows.forEach((row, i) => {
          setTimeout(() => row.style.transitionDelay = `${i * 90}ms`, 0);
        });
        finding.classList.add('is-typed');
        findingObserver.unobserve(finding);
      }
    });
  // 0.1 y no 0.4: en móvil la lista mide más que la pantalla, y con 0.4 nunca
  // llegaba a ser visible el 40 % a la vez, así que los hallazgos no aparecían.
  }, { threshold: 0.1 });
  findingObserver.observe(finding);
}

// ---------- 6. Terminal falsa: revelado línea por línea ----------
// Antes solo animaba el elemento con id="fake-terminal" — como ahora
// hay varias terminales en la página, se anima cada .terminal por
// separado con su propio observer.
document.querySelectorAll('.terminal').forEach((terminal) => {
  const termObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        const lines = terminal.querySelectorAll('.terminal-line');
        lines.forEach((line, i) => {
          setTimeout(() => line.classList.add('is-shown'), i * 450);
        });
        // Si esta terminal trae barras de Health Score, las anima
        // en el mismo momento en que arranca el "typing" de las líneas.
        const bars = terminal.querySelector('.health-bars');
        if (bars) setTimeout(() => bars.classList.add('is-filled'), 300);

        // Gauge circular del score general: circunferencia real de r=50
        // (2πr ≈ 314.16), dashoffset objetivo = circunferencia × (1 - pct/100).
        const gaugeFill = terminal.querySelector('.health-gauge-fill');
        const gaugeScoreText = terminal.querySelector('.health-gauge-score');
        if (gaugeFill) {
          const pct = parseFloat(gaugeFill.dataset.pct) || 0;
          const circumference = 2 * Math.PI * 50;
          const targetOffset = circumference * (1 - Math.min(pct, 100) / 100);
          setTimeout(() => { gaugeFill.style.strokeDashoffset = String(targetOffset); }, 300);
          if (gaugeScoreText) {
            setTimeout(() => {
              const start = performance.now();
              const duration = 1200;
              function tick(now) {
                const progress = Math.min((now - start) / duration, 1);
                const eased = 1 - Math.pow(1 - progress, 3);
                gaugeScoreText.textContent = (pct * eased).toFixed(1);
                if (progress < 1) requestAnimationFrame(tick);
              }
              requestAnimationFrame(tick);
            }, 300);
          }
        }
        termObserver.unobserve(terminal);
      }
    });
  }, { threshold: 0.4 });
  termObserver.observe(terminal);
});

// ---------- 7. Easter egg de consola ----------
console.log(
  '%c⬡ SINTAXIS G',
  'color:#3DDAD7; font-family:monospace; font-size:20px; font-weight:bold;'
);
console.log(
  '%c"No instalo sistemas. Forjo arquitecturas."',
  'color:#8B95A5; font-family:monospace; font-size:13px; font-style:italic;'
);
console.log(
  '%c¿Fisgoneando el código? Buena señal. Hablemos: linkedin.com/company/sintaxis-g',
  'color:#3DDAD7; font-family:monospace; font-size:12px;'
);

const heroCanvas = document.getElementById('hero-canvas');
if (heroCanvas) {
  const ctx = heroCanvas.getContext('2d');
  let nodes = [];
  const NODE_COUNT = 36;
  const LINK_DIST = 140;

  // Mismo acento único de día y de noche — de noche baja la energía
  // (opacidad), no cambia de color. Mismo criterio de hora que el shader
  // de fondo, coordinado por la hora local del visitante.
  //
  // FIX (quedó hardcodeado en rojo-cobre '216,103,46' cuando el resto del
  // sitio ya vive en variables.css): leído ahora de --accent en vivo, así
  // sigue al acento real (incluido --accent2 de bunker-mode) en vez de
  // quedar desincronizado la próxima vez que cambie la paleta.
  const heroHourNow = new Date().getHours();
  const heroIsNight = heroHourNow < 6 || heroHourNow >= 19;
  function hexToRgbStr(hex, fallback) {
    const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec((hex || '').trim());
    return m ? `${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)}` : fallback;
  }
  const NODE_RGB = hexToRgbStr(
    getComputedStyle(document.documentElement).getPropertyValue('--accent'),
    '77, 240, 224'
  );
  const NODE_ENERGY = heroIsNight ? 0.45 : 1.0;

  // isAnimating + rafId: antes el bucle corría para siempre vía
  // requestAnimationFrame recursivo, incluso con el hero fuera de
  // pantalla (scrolleado) o la pestaña en segundo plano — CPU/GPU
  // gastados en dibujar algo que nadie puede ver. Ahora se pausa en
  // ambos casos y se reanuda solo si de verdad está visible en el
  // viewport Y la pestaña está activa.
  let isAnimating = false;
  let rafId = null;
  let heroMouseX = -1000;
  let heroMouseY = -1000;
  let isOverdriveActive = false;

  window.setHeroOverdrive = function (active) {
    isOverdriveActive = active;
    if (window.shaderSetOverdrive) window.shaderSetOverdrive(active);
  };

  function resize() {
    if (!heroCanvas.parentElement) return;
    heroCanvas.width = heroCanvas.parentElement.offsetWidth;
    heroCanvas.height = heroCanvas.parentElement.offsetHeight;
    heroCanvas.style.width = '100%';
    heroCanvas.style.height = '100%';
  }

  function initNodes() {
    nodes = Array.from({ length: NODE_COUNT }, () => ({
      x: Math.random() * heroCanvas.width,
      y: Math.random() * heroCanvas.height,
      vx: (Math.random() - 0.5) * 0.22,
      vy: (Math.random() - 0.5) * 0.22,
    }));
  }

  window.repelHeroParticles = function (cx, cy, strength = 8.5) {
    const rect = heroCanvas.getBoundingClientRect();
    const localX = cx - rect.left;
    const localY = cy - rect.top;
    nodes.forEach((n) => {
      const angle = Math.atan2(n.y - localY, n.x - localX);
      const dist = Math.max(25, Math.hypot(n.x - localX, n.y - localY));
      const force = (strength * 260) / dist;
      n.vx += Math.cos(angle) * Math.min(force, 14);
      n.vy += Math.sin(angle) * Math.min(force, 14);
    });
  };

  function draw() {
    if (!isAnimating) return;

    ctx.clearRect(0, 0, heroCanvas.width, heroCanvas.height);

    const currentEnergy = isOverdriveActive ? 1.85 : NODE_ENERGY;
    const speedMult = isOverdriveActive ? 2.2 : 1.0;

    nodes.forEach((n) => {
      n.x += n.vx * speedMult;
      n.y += n.vy * speedMult;
      n.vx *= 0.985;
      n.vy *= 0.985;
      if (Math.abs(n.vx) < 0.08) n.vx = (Math.random() - 0.5) * 0.22;
      if (Math.abs(n.vy) < 0.08) n.vy = (Math.random() - 0.5) * 0.22;

      if (n.x < 0 || n.x > heroCanvas.width) n.vx *= -1;
      if (n.y < 0 || n.y > heroCanvas.height) n.vy *= -1;

      // Atracción gravitatoria e interconexión con el puntero táctico
      if (heroMouseX >= 0) {
        const dMouse = Math.hypot(n.x - heroMouseX, n.y - heroMouseY);
        if (dMouse < 180 && dMouse > 4) {
          const pull = (1 - dMouse / 180) * 0.035;
          n.x += (heroMouseX - n.x) * pull;
          n.y += (heroMouseY - n.y) * pull;
          ctx.strokeStyle = `rgba(${NODE_RGB}, ${(1 - dMouse / 180) * 0.38 * currentEnergy})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(n.x, n.y);
          ctx.lineTo(heroMouseX, heroMouseY);
          ctx.stroke();
        }
      }
    });

    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const dx = nodes[i].x - nodes[j].x;
        const dy = nodes[i].y - nodes[j].y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < LINK_DIST) {
          ctx.strokeStyle = `rgba(${NODE_RGB}, ${0.14 * currentEnergy * (1 - dist / LINK_DIST)})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(nodes[i].x, nodes[i].y);
          ctx.lineTo(nodes[j].x, nodes[j].y);
          ctx.stroke();
        }
      }
    }

    nodes.forEach((n) => {
      ctx.fillStyle = `rgba(${NODE_RGB}, ${0.65 * currentEnergy})`;
      ctx.beginPath();
      ctx.arc(n.x, n.y, isOverdriveActive ? 2.2 : 1.6, 0, Math.PI * 2);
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

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!prefersReducedMotion) {
    requestAnimationFrame(() => {
      resize();
      initNodes();
    });
    window.addEventListener('resize', () => { resize(); initNodes(); });

    heroCanvas.parentElement.addEventListener('mousemove', (e) => {
      const rect = heroCanvas.getBoundingClientRect();
      heroMouseX = e.clientX - rect.left;
      heroMouseY = e.clientY - rect.top;
    });
    heroCanvas.parentElement.addEventListener('mouseleave', () => {
      heroMouseX = -1000;
      heroMouseY = -1000;
    });

    // Pausa/reanuda según si el canvas está dentro del viewport —
    // scrollear a #ecosistema, #sobre-mi, etc. detiene el gasto de
    // CPU/GPU de dibujar un fondo que ya no se ve.
    const heroObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting && document.visibilityState === 'visible') {
          startAnimation();
        } else {
          stopAnimation();
        }
      });
    }, { threshold: 0 });
    heroObserver.observe(heroCanvas);

    // Pausa/reanuda según si la PESTAÑA está activa — cambiar de tab
    // también debe detener el loop, independientemente de si el hero
    // sigue "visible" en el DOM (el navegador no renderiza pestañas
    // en segundo plano, pero el JS seguiría corriendo sin esto).
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        stopAnimation();
        return;
      }
      const rect = heroCanvas.getBoundingClientRect();
      const inViewport = rect.bottom > 0 && rect.top < window.innerHeight;
      if (inViewport) startAnimation();
    });
  }
}

// ---------- 8b. Campo de entropía: shader WebGL reactivo al cursor ----------
// Capa detrás de la red de partículas (z-index: -1) — si WebGL falla por
// cualquier motivo (navegador viejo, contexto perdido, GPU sin soporte),
// esto no rompe nada: el catch silencioso deja el hero exactamente como
// se veía antes de este bloque.
(function () {
  const shaderCanvas = document.getElementById('hero-shader-canvas');
  if (!shaderCanvas) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const gl = shaderCanvas.getContext('webgl') || shaderCanvas.getContext('experimental-webgl');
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

  const VERTEX_SRC = `
    attribute vec2 aPosition;
    void main() {
      gl_Position = vec4(aPosition, 0.0, 1.0);
    }
  `;

  // Celdas de convección de Rayleigh-Bénard — la imagen clásica de las
  // "estructuras disipativas" de Prigogine que ya se nombran en el copy
  // del sitio: orden hexagonal que emerge de un fluido disipando energía.
  // Reemplaza al fbm genérico anterior por algo que es una referencia
  // física real, no una nebulosa decorativa sin significado.
  // Celdas de Voronoi en vez de la retícula hexagonal perfecta de
  // antes — mismo espíritu "celular/disipativo", pero con semillas
  // random en vez de una grilla periódica. Reemplazada a pedido: la
  // retícula perfecta del hex causaba bandas visibles en algún
  // hardware real que no pudimos reproducir ni diagnosticar del todo;
  // Voronoi no tiene ese período regular para que una GPU rara haga
  // aliasing contra él.
  const FRAGMENT_SRC = `
    precision highp float;
    uniform vec2 uResolution;
    uniform vec2 uMouse;
    uniform float uTime;
    uniform vec3 uColorLow;
    uniform vec3 uColorHigh;
    uniform float uEnergy;

    vec2 hash2(vec2 p) {
      p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
      return fract(sin(p) * 43758.5453);
    }

    void main() {
      vec2 uv = gl_FragCoord.xy / uResolution.xy;
      vec2 mouseUv = uMouse / uResolution.xy;

      float scale = 7.0;
      vec2 p = uv * vec2(scale * (uResolution.x / uResolution.y), scale);

      // Mismo acotamiento de tiempo que ya llevaba el hex -- nunca dejar
      // que la coordenada se aleje del origen sin límite.
      float t = mod(uTime, 2000.0) * 0.05 * uEnergy;
      p += vec2(t * 0.4, t * 0.25);

      vec2 pi = floor(p);
      vec2 pf = fract(p);

      float d1 = 10.0;
      float d2 = 10.0;
      vec2 cellId = vec2(0.0);
      for (int y = -1; y <= 1; y++) {
        for (int x = -1; x <= 1; x++) {
          vec2 nb = vec2(float(x), float(y));
          vec2 pt = hash2(pi + nb);
          pt = 0.5 + 0.5 * sin(t * 0.6 + 6.2831 * pt);
          float d = length(nb + pt - pf);
          if (d < d1) { d2 = d1; d1 = d; cellId = pi + nb; }
          else if (d < d2) { d2 = d; }
        }
      }
      float edge = d2 - d1;
      float wall = 1.0 - smoothstep(0.0, 0.05, edge);

      // Cada celda respira a su propio ritmo (fase distinta por id) — una
      // convección real no pulsa sincronizada, cada celda es su propio
      // mini-sistema disipando energía.
      float cellSeed = fract(sin(dot(cellId, vec2(12.9898, 78.233))) * 43758.5453);
      float pulse = 0.5 + 0.5 * sin(uTime * (0.4 + cellSeed * 0.5) * uEnergy + cellSeed * 6.283);

      float dist = distance(uv, mouseUv);
      float mouseInfluence = smoothstep(0.4, 0.0, dist) * 0.6;

      float n = clamp(pulse * 0.6 + wall * 0.9 + mouseInfluence, 0.0, 1.0);
      n *= mix(0.45, 1.0, uEnergy);

      vec3 color = mix(uColorLow, uColorHigh, n);

      float vignette = smoothstep(1.1, 0.2, length(uv - 0.5) * 1.3);
      // Fondo ambiental real: tiene que perder contra cualquier texto
      // encima, no ser el protagonista de la pantalla.
      float a = clamp((0.04 + n * 0.22) * vignette, 0.0, 1.0);
      // El canvas usa premultiplied alpha por defecto — sin multiplicar
      // el color acá, el navegador compone mal y bajar el alpha no
      // cambia nada visualmente.
      gl_FragColor = vec4(color * a, a);
    }
  `;

  function compileShader(type, src) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.warn('[hero-shader] error de compilación:', gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  const vertexShader = compileShader(gl.VERTEX_SHADER, VERTEX_SRC);
  const fragmentShader = compileShader(gl.FRAGMENT_SHADER, FRAGMENT_SRC);
  if (!vertexShader || !fragmentShader) return;

  const program = gl.createProgram();
  gl.attachShader(program, vertexShader);
  gl.attachShader(program, fragmentShader);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('[hero-shader] error de link:', gl.getProgramInfoLog(program));
    return;
  }
  gl.useProgram(program);

  // Un solo triángulo que cubre toda la pantalla — más barato que dos.
  const positionBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
    -1, -1, 3, -1, -1, 3,
  ]), gl.STATIC_DRAW);

  const aPosition = gl.getAttribLocation(program, 'aPosition');
  gl.enableVertexAttribArray(aPosition);
  gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);

  const uResolution = gl.getUniformLocation(program, 'uResolution');
  const uMouse = gl.getUniformLocation(program, 'uMouse');
  const uTime = gl.getUniformLocation(program, 'uTime');
  const uColorLow = gl.getUniformLocation(program, 'uColorLow');
  const uColorHigh = gl.getUniformLocation(program, 'uColorHigh');
  const uEnergy = gl.getUniformLocation(program, 'uEnergy');

  // Un solo acento en todo el sitio — de noche no cambia de color, cambia
  // de energía: celdas más lentas y atenuadas, nunca apagadas del todo.
  // Mismo criterio de hora que la red de partículas 2D (heroIsNight, más
  // abajo); cada capa calcula la suya porque viven en closures separados,
  // pero ambas leen la misma hora real.
  //
  // FIX (quedó hardcodeado en floats de cobre/bg viejos cuando el resto
  // del sitio ya vive en variables.css): un uniform de WebGL no puede leer
  // un custom property de CSS directo, así que se lee --bg/--accent en JS
  // y se convierten a floats acá — sigue al acento real en vez de quedar
  // una tercera copia desincronizada (ya van dos: esta y NODE_RGB arriba).
  function cssVarToFloat3(name, fallback) {
    const hex = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return m
      ? [parseInt(m[1], 16) / 255, parseInt(m[2], 16) / 255, parseInt(m[3], 16) / 255]
      : fallback;
  }
  const hourNow = new Date().getHours();
  const isNight = hourNow < 6 || hourNow >= 19;
  const [lowR, lowG, lowB] = cssVarToFloat3('--bg', [0.0784, 0.0627, 0.1098]);
  const [hiR, hiG, hiB] = cssVarToFloat3('--accent', [0.302, 0.9412, 0.8784]);
  gl.uniform3f(uColorLow, lowR, lowG, lowB);
  gl.uniform3f(uColorHigh, hiR, hiG, hiB);
  gl.uniform1f(uEnergy, isNight ? 0.45 : 1.0);

  window.shaderSetOverdrive = function (active) {
    if (!gl || !uEnergy) return;
    const energyVal = active ? 2.4 : (isNight ? 0.45 : 1.0);
    gl.uniform1f(uEnergy, energyVal);
  };

  let mouseX = 0;
  let mouseY = 0;
  let shaderAnimating = false;
  let shaderRafId = null;
  const startTime = performance.now();

  function resizeShaderCanvas() {
    const parent = shaderCanvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const dpr = isSoftwareGl ? 0.5 : Math.max(0.5, Math.min(window.devicePixelRatio || 1, 0.85));
    shaderCanvas.width = Math.round(rect.width * dpr);
    shaderCanvas.height = Math.round(rect.height * dpr);
    shaderCanvas.style.width = '100%';
    shaderCanvas.style.height = '100%';
    gl.viewport(0, 0, shaderCanvas.width, shaderCanvas.height);
    mouseX = shaderCanvas.width / 2;
    mouseY = shaderCanvas.height / 2;
  }

  let lastShaderFrame = 0;
  function renderShader(now) {
    if (!shaderAnimating) return;
    if (isSoftwareGl || (now - lastShaderFrame >= 33)) {
      lastShaderFrame = now;
      gl.uniform2f(uResolution, shaderCanvas.width, shaderCanvas.height);
      gl.uniform2f(uMouse, mouseX, shaderCanvas.height - mouseY);
      gl.uniform1f(uTime, (now - startTime) / 1000);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (isSoftwareGl) {
      shaderAnimating = false;
      shaderRafId = null;
      return;
    }
    shaderRafId = requestAnimationFrame(renderShader);
  }

  function startShader() {
    if (shaderAnimating) return;
    shaderAnimating = true;
    shaderRafId = requestAnimationFrame(renderShader);
  }

  function stopShader() {
    shaderAnimating = false;
    if (shaderRafId !== null) cancelAnimationFrame(shaderRafId);
    shaderRafId = null;
  }

  resizeShaderCanvas();
  window.addEventListener('resize', resizeShaderCanvas);

  shaderCanvas.parentElement.addEventListener('mousemove', (e) => {
    const rect = shaderCanvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    mouseX = (e.clientX - rect.left) * dpr;
    mouseY = (e.clientY - rect.top) * dpr;
  });

  // Mismo criterio de pausa que la red de partículas: sin gastar GPU en un
  // shader que nadie ve (fuera de viewport o pestaña en segundo plano).
  const shaderObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting && document.visibilityState === 'visible') startShader();
      else stopShader();
    });
  }, { threshold: 0 });
  shaderObserver.observe(shaderCanvas);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      stopShader();
      return;
    }
    const rect = shaderCanvas.getBoundingClientRect();
    const inViewport = rect.bottom > 0 && rect.top < window.innerHeight;
    if (inViewport) startShader();
  });
})();

// ---------- 8.5. Hero Kinetic Engine: Reactor, Sobrecarga, Tickers y Frecuencia ----------
(function () {
  const overdriveBtn = document.getElementById('heroOverdriveBtn');
  const greetingEl = document.getElementById('hero-greeting');
  const reactorEl = document.getElementById('heroReactor');
  const reactorFreqEl = document.getElementById('reactorFreq');
  const heroMeta = document.getElementById('heroMeta');

  // Jitter realista de frecuencia de reloj en el reactor (59.7Hz - 60.3Hz)
  if (reactorFreqEl) {
    setInterval(() => {
      const freq = (59.7 + Math.random() * 0.6).toFixed(1);
      reactorFreqEl.textContent = `${freq}Hz`;
    }, 1200);
  }

  // Click en el Reactor del Logo: Pulso Gravitatorio + Onda Expansiva
  if (reactorEl) {
    reactorEl.addEventListener('click', () => {
      const rect = reactorEl.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;

      // Repele partículas del canvas 2D violentamente hacia afuera
      if (window.repelHeroParticles) {
        window.repelHeroParticles(cx, cy, 14);
      }
      if (window.SGSound) {
        window.SGSound.pulse();
      }

      reactorEl.style.transform = 'scale(0.92)';
      setTimeout(() => { reactorEl.style.transform = ''; }, 180);
    });
  }

  // Botón de Sobrecarga de Energía (Overdrive ⚡)
  let isOverdrive = false;
  if (overdriveBtn) {
    overdriveBtn.addEventListener('click', () => {
      isOverdrive = !isOverdrive;
      overdriveBtn.classList.toggle('is-active', isOverdrive);

      if (window.setHeroOverdrive) {
        window.setHeroOverdrive(isOverdrive);
      }
      if (window.SGSound) {
        window.SGSound.pulse();
      }

      const spark = overdriveBtn.querySelector('.btn-spark');
      const label = overdriveBtn.querySelector('.btn-label');

      if (isOverdrive) {
        if (label) label.textContent = 'SOBRECARGA ACTIVA';
        if (greetingEl) {
          greetingEl.dataset.original = greetingEl.textContent;
          greetingEl.textContent = '⚡ RÉGIMEN FORZADO — MÁXIMA DISIPACIÓN CUÁNTICA ACTIVA';
          greetingEl.style.borderColor = 'var(--accent)';
          greetingEl.style.color = '#FFFFFF';
          greetingEl.style.boxShadow = '0 0 16px var(--accent)';
        }
      } else {
        if (label) label.textContent = 'SOBRECARGA';
        if (greetingEl) {
          greetingEl.textContent = greetingEl.dataset.original || greetingEl.textContent;
          greetingEl.style.borderColor = '';
          greetingEl.style.color = '';
          greetingEl.style.boxShadow = '';
        }
      }
    });
  }

  // Calibración animada de tickers (Rolling Numbers)
  function runHeroTickers() {
    const tickers = document.querySelectorAll('.hero-ticker');
    tickers.forEach((t) => {
      const target = parseFloat(t.dataset.val || t.textContent);
      const suffix = t.dataset.suffix || '';
      const duration = 750;
      const startTime = performance.now();

      function update(now) {
        const p = Math.min((now - startTime) / duration, 1);
        const ease = p === 1 ? 1 : 1 - Math.pow(2, -10 * p);
        const cur = Math.round(target * ease);
        t.textContent = `${cur}${suffix}`;
        if (p < 1) requestAnimationFrame(update);
        else t.textContent = `${target}${suffix}`;
      }
      requestAnimationFrame(update);
    });
  }

  if (heroMeta) {
    heroMeta.addEventListener('mouseenter', runHeroTickers);
    setTimeout(runHeroTickers, 400);
  }
})();

// ---------- 9. Puntero táctico HUD 2.0 (Lerp + High-Contrast Reticle + Inspector) ----------
if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
  const cursor = document.createElement('div');
  cursor.className = 'bp-cursor';
  cursor.setAttribute('aria-hidden', 'true');
  cursor.innerHTML =
    '<div class="bp-cursor-dot"></div>' +
    '<div class="bp-cursor-reticle">' +
      '<span class="reticle-tick t-top"></span>' +
      '<span class="reticle-tick t-right"></span>' +
      '<span class="reticle-tick t-bottom"></span>' +
      '<span class="reticle-tick t-left"></span>' +
      '<span class="reticle-corner c-tl"></span>' +
      '<span class="reticle-corner c-tr"></span>' +
      '<span class="reticle-corner c-bl"></span>' +
      '<span class="reticle-corner c-br"></span>' +
      '<span class="shutter"></span>' +
    '</div>' +
    '<div class="bp-cursor-hud">' +
      '<span class="hud-tag"></span>' +
    '</div>';
  document.body.appendChild(cursor);

  const dotEl = cursor.querySelector('.bp-cursor-dot');
  const reticleEl = cursor.querySelector('.bp-cursor-reticle');
  const hudEl = cursor.querySelector('.bp-cursor-hud');
  const tagEl = cursor.querySelector('.hud-tag');
  const shutterEl = cursor.querySelector('.shutter');

  let mouseX = -100, mouseY = -100;
  let reticleX = -100, reticleY = -100;
  let started = false;
  let currentMode = 'default';

  window.addEventListener('mousemove', (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;

    if (!started) {
      started = true;
      reticleX = mouseX;
      reticleY = mouseY;
      document.body.classList.add('has-custom-cursor');
    }

    // El punto central responde al instante (0ms lag) con máxima precisión
    dotEl.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0)`;
  }, { passive: true });

  // Bucle de física suave (lerp) para el retículo seguidor y micro-HUD
  function renderLoop() {
    if (started) {
      const ease = currentMode === 'action' ? 0.32 : 0.20;
      reticleX += (mouseX - reticleX) * ease;
      reticleY += (mouseY - reticleY) * ease;

      reticleEl.style.transform = `translate3d(${reticleX}px, ${reticleY}px, 0)`;
      hudEl.style.transform = `translate3d(${reticleX + 18}px, ${reticleY + 14}px, 0)`;
    }
    requestAnimationFrame(renderLoop);
  }
  requestAnimationFrame(renderLoop);

  // Micro-obturador táctico de click
  window.addEventListener('mousedown', () => {
    shutterEl.classList.remove('is-firing');
    void shutterEl.offsetWidth;
    shutterEl.classList.add('is-firing');
    if (window.SGSound) window.SGSound.pop();
  });

  // Gestor inteligente de modos del puntero
  function setCursorMode(mode, tagText) {
    currentMode = mode;
    cursor.classList.remove('mode-inspect', 'mode-action', 'mode-drag');
    if (mode !== 'default') {
      cursor.classList.add(`mode-${mode}`);
    }
    if (tagText) {
      tagEl.textContent = tagText;
      hudEl.classList.add('is-visible');
    } else {
      hudEl.classList.remove('is-visible');
    }
  }
  window.setCursorMode = setCursorMode;

  // Interacción asombrosa al entrar y moverse por tarjetas de sistema (.eco-card)
  const idle = window.requestIdleCallback || ((cb) => setTimeout(cb, 1));
  idle(() => {
    document.querySelectorAll('.eco-card').forEach((card) => {
      card.addEventListener('mouseenter', () => {
        const sysId = card.querySelector('.eco-sys-id')?.textContent.trim() || 'SYS';
        const sysName = card.querySelector('.name')?.textContent.trim() || 'SISTEMA';

        setCursorMode('inspect', `${sysId} // ${sysName}`);

        // Gatillar barrido láser radar en la tarjeta
        card.classList.remove('card-scanned');
        void card.offsetWidth;
        card.classList.add('card-scanned');

        // Audio táctico de adquisición de objetivo
        if (window.SGSound) window.SGSound.tick();
      });

      card.addEventListener('mouseleave', (e) => {
        // Si el puntero se mueve inmediatamente a otra tarjeta adyacente,
        // el mouseenter de la siguiente tarjeta tomará el control sin parpadeo.
        const nextCard = e.relatedTarget?.closest?.('.eco-card');
        if (!nextCard) {
          setCursorMode('default');
        }
        card.classList.remove('card-scanned');
      });
    });

    // Interacción con los badges de fundamentos físicos (Shannon, Griffith, Reynolds, etc.)
    document.querySelectorAll('.archangel-badge').forEach((badge) => {
      badge.addEventListener('mouseenter', () => {
        const sym = badge.querySelector('.badge-sym')?.textContent.trim() || '';
        const title = badge.querySelector('.badge-title')?.textContent.trim() || 'FÍSICA';
        setCursorMode('inspect', `${sym} // ${title}`);
        if (window.SGSound) window.SGSound.tick();
      });
      badge.addEventListener('mouseleave', () => setCursorMode('default'));
    });

    // Interacción con el osciloscopio interactivo de Ebbinghaus
    const ebBox = document.querySelector('.eb-demo');
    if (ebBox) {
      ebBox.addEventListener('mouseenter', () => {
        setCursorMode('inspect', 'OSC // R(t) = e^(-t/S)');
      });
      ebBox.addEventListener('mouseleave', () => setCursorMode('default'));
    }

    // Interacción con el reactor central del hero
    const reactor = document.getElementById('heroReactor');
    if (reactor) {
      reactor.addEventListener('mouseenter', () => {
        setCursorMode('inspect', 'REACTOR // PULSO CUÁNTICO');
        if (window.SGSound) window.SGSound.tick();
      });
      reactor.addEventListener('mouseleave', () => setCursorMode('default'));
    }

    // Interacción con controles interactivos (enlaces, botones, sliders)
    document.querySelectorAll('a, button, .mode-btn, input[type="range"]').forEach((el) => {
      el.addEventListener('mouseenter', () => {
        if (el.tagName === 'INPUT') {
          setCursorMode('drag', 'SLIDER ◄►');
        } else if (el.tagName === 'A') {
          const text = el.textContent.trim().slice(0, 16);
          setCursorMode('action', text ? `IR → ${text}` : 'ENLACE →');
        } else {
          const text = el.textContent.trim().slice(0, 16);
          setCursorMode('action', text ? `[ ${text} ]` : 'EJECUTAR');
        }
      });
      el.addEventListener('mouseleave', () => {
        const parentCard = el.closest('.eco-card');
        if (parentCard) {
          const sysId = parentCard.querySelector('.eco-sys-id')?.textContent.trim() || 'SYS';
          const sysName = parentCard.querySelector('.name')?.textContent.trim() || 'SISTEMA';
          setCursorMode('inspect', `${sysId} // ${sysName}`);
        } else {
          setCursorMode('default');
        }
      });
    });
  });
}

// ---------- 9b. Menú móvil (hamburguesa) ----------
const navToggle = document.getElementById('nav-toggle');
const navLinksEl = document.querySelector('.nav-links');
if (navToggle && navLinksEl) {
  navToggle.addEventListener('click', () => {
    const isOpen = navLinksEl.classList.toggle('is-open');
    navToggle.classList.toggle('is-open', isOpen);
    navToggle.setAttribute('aria-expanded', String(isOpen));
  });
  navLinksEl.querySelectorAll('a').forEach((a) => {
    a.addEventListener('click', () => {
      navLinksEl.classList.remove('is-open');
      navToggle.classList.remove('is-open');
      navToggle.setAttribute('aria-expanded', 'false');
    });
  });
}

// ---------- 10. Modo búnker (alto contraste) ----------
const bunkerBtn = document.getElementById('bunker-toggle');
if (bunkerBtn) {
  bunkerBtn.addEventListener('click', () => {
    document.body.classList.toggle('bunker-mode');
    bunkerBtn.classList.toggle('is-active');
  });
}

// ---------- 11. Modo desarrollador ----------
const devBtn = document.getElementById('dev-toggle');
if (devBtn) {
  devBtn.addEventListener('click', () => {
    document.body.classList.toggle('dev-mode');
    devBtn.classList.toggle('is-active');
  });
}

// ---------- 12. Skeleton loaders para imágenes (decorativo) ----------
document.querySelectorAll('.img-skeleton img').forEach((img) => {
  const markLoaded = () => img.parentElement.classList.add('is-loaded');
  if (img.complete) markLoaded();
  else img.addEventListener('load', markLoaded);
});
// ---------- 13. Lightbox para imágenes de diagramas ----------
const galleryImgs = document.querySelectorAll('.proj-split-figure img');
if (galleryImgs.length) {
  const overlay = document.createElement('div');
  overlay.className = 'lightbox-overlay';
  overlay.innerHTML = '<button class="lightbox-close">cerrar ✕</button><img alt="">';
  document.body.appendChild(overlay);
  const overlayImg = overlay.querySelector('img');
  const closeBtn = overlay.querySelector('.lightbox-close');

  function openLightbox(src, alt) {
    overlayImg.src = src;
    overlayImg.alt = alt || '';
    overlay.classList.add('is-open');
  }
  function closeLightbox() {
    overlay.classList.remove('is-open');
  }

  galleryImgs.forEach((img) => {
    img.addEventListener('click', () => openLightbox(img.src, img.alt));
  });
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay || e.target === overlayImg || e.target === closeBtn) closeLightbox();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeLightbox();
  });
}

// ---------- 14. Índice desplegable (TOC) ----------
const tocToggle = document.getElementById('toc-toggle');
const tocMenu = document.getElementById('toc-menu');
if (tocToggle && tocMenu) {
  tocToggle.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = tocMenu.classList.toggle('is-open');
    tocToggle.setAttribute('aria-expanded', String(isOpen));
  });
  tocMenu.querySelectorAll('a').forEach((a) => {
    a.addEventListener('click', () => {
      tocMenu.classList.remove('is-open');
      tocToggle.setAttribute('aria-expanded', 'false');
    });
  });
  document.addEventListener('click', (e) => {
    if (!tocMenu.contains(e.target) && e.target !== tocToggle) {
      tocMenu.classList.remove('is-open');
      tocToggle.setAttribute('aria-expanded', 'false');
    }
  });
}

// ---------- 15. Demo: extractor de mapa arquitectónico (simplificado) ----------
// Aproximación por patrones de línea, NO un parser AST real — la versión
// real de ARCHANGEL usa el módulo `ast` de Python. Esto solo demuestra
// el concepto (firmas sin cuerpo, docstrings, redacción de secretos,
// listado de TODOs) corriendo 100% en el navegador de quien lo prueba.
const demoRunBtn = document.getElementById('demo-run');
if (demoRunBtn) {
  const demoInput = document.getElementById('demo-input');
  const demoOutput = document.getElementById('demo-output');

  const SECRET_NAMES = /(password|passwd|pwd|secret|token|api_key|apikey|access_key|private_key|conn(?:ection)?_?str)/i;
  const TODO_RE = /#\s*(TODO|FIXME|HACK|XXX)[:\s](.*)$/;
  const SIG_RE = /^(\s*)(async\s+def|def|class)\s+([A-Za-z_]\w*)/;

  function escapeHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function redactSignature(line) {
    // Redacta valores por default de parámetros con nombre sospechoso:
    // password: str = "changeme123"  →  password: str = ***REDACTED***
    return line.replace(
      /([A-Za-z_]\w*)(\s*:\s*[\w\[\], ]+)?\s*=\s*(".*?"|'.*?'|[\w.]+)/g,
      (full, name, typeHint, value) => {
        if (SECRET_NAMES.test(name)) {
          return `${name}${typeHint || ''}=***REDACTED***`;
        }
        return full;
      }
    );
  }

  function extractSkeleton(source) {
    const lines = source.split('\n');
    const skeletonLines = [];
    const todos = [];
    let i = 0;

    while (i < lines.length) {
      const rawLine = lines[i];
      const todoMatch = rawLine.match(TODO_RE);
      if (todoMatch) todos.push(`${todoMatch[1]}: ${todoMatch[2].trim()}`);

      const sigMatch = rawLine.match(SIG_RE);
      if (sigMatch) {
        // Junta líneas si la firma no cierra sus paréntesis en la misma línea
        let full = rawLine;
        let depth = (full.match(/\(/g) || []).length - (full.match(/\)/g) || []).length;
        let j = i;
        while (depth > 0 && j + 1 < lines.length) {
          j++;
          full += ' ' + lines[j].trim();
          depth += (lines[j].match(/\(/g) || []).length - (lines[j].match(/\)/g) || []).length;
        }
        skeletonLines.push(redactSignature(full.trimEnd()));

        // Docstring inmediatamente después, si existe
        let k = j + 1;
        while (k < lines.length && lines[k].trim() === '') k++;
        const docMatch = k < lines.length && lines[k].trim().match(/^("""|''')/);
        if (docMatch) {
          const quote = docMatch[1];
          let docLine = lines[k];
          skeletonLines.push('    '.repeat(0) + docLine);
          if (!docLine.trim().slice(3).includes(quote)) {
            k++;
            while (k < lines.length && !lines[k].includes(quote)) {
              skeletonLines.push(lines[k]);
              k++;
            }
            if (k < lines.length) skeletonLines.push(lines[k]);
          }
        }
        i = j + 1;
        continue;
      }
      i++;
    }

    return { skeleton: skeletonLines.join('\n'), todos };
  }

  demoRunBtn.addEventListener('click', () => {
    const source = demoInput.value;
    if (!source.trim()) {
      demoOutput.textContent = '// pega algo de código Python arriba primero';
      return;
    }
    const { skeleton, todos } = extractSkeleton(source);
    let html = escapeHtml(skeleton || '// no se detectaron clases ni funciones');
    if (todos.length) {
      html += '\n\n// ── deuda técnica detectada ──\n';
      html += todos.map((t) => `// ${escapeHtml(t)}`).join('\n');
    }
    demoOutput.innerHTML = html;
  });

  // ---- Mapa de calor: cada línea coloreada según riesgo (misma demo, otra vista) ----
  const heatmapBtn = document.getElementById('demo-heatmap');
  const heatmapOutput = document.getElementById('demo-heatmap-output');
  if (heatmapBtn && heatmapOutput) {
    const RISK_PATTERNS = [
      { re: /\b(eval|exec)\s*\(/, level: 'critical' },
      { re: /os\.system\s*\(|subprocess\.\w+\([^)]*shell\s*=\s*True/, level: 'critical' },
      { re: /pickle\.loads?\s*\(/, level: 'critical' },
      { re: new RegExp(`${SECRET_NAMES.source}\\s*[=:]\\s*["']`, 'i'), level: 'high' },
      { re: /(["'])(?:(?!\1).)*?(?:SELECT|INSERT|UPDATE|DELETE)(?:(?!\1).)*?\1\s*\+/i, level: 'high' },
      { re: /except\s*:\s*$/, level: 'medium' },
      { re: TODO_RE, level: 'medium' },
      { re: /\bglobal\s+\w+/, level: 'medium' },
    ];

    function scoreLine(line) {
      for (const { re, level } of RISK_PATTERNS) {
        if (re.test(line)) return level;
      }
      return 'none';
    }

    heatmapBtn.addEventListener('click', () => {
      const source = demoInput.value;
      demoOutput.hidden = true;
      heatmapOutput.hidden = false;
      if (!source.trim()) {
        heatmapOutput.innerHTML = '<div class="heat-line">// pega algo de código Python arriba primero</div>';
        return;
      }
      const lines = source.split('\n');
      heatmapOutput.innerHTML = lines.map((line) => {
        const level = scoreLine(line);
        const cls = level === 'none' ? 'heat-line' : `heat-line heat-${level}`;
        return `<div class="${cls}">${escapeHtml(line) || '&nbsp;'}</div>`;
      }).join('');
    });

    demoRunBtn.addEventListener('click', () => {
      heatmapOutput.hidden = true;
      demoOutput.hidden = false;
    });
  }
}

// ---------- 16. Spotlight: brillo que sigue el cursor en tarjetas ----------
if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
  document.querySelectorAll('.pillar, .eco-item, .forensic-node, .stat').forEach((card) => {
    card.classList.add('spotlight');
    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
      card.style.setProperty('--my', `${e.clientY - rect.top}px`);
    });
  });
}

// ---------- 18. FAQ acordeón ----------
document.querySelectorAll('.faq-list').forEach((list) => {
  const items = list.querySelectorAll('.faq-item');
  items.forEach((item) => {
    const q = item.querySelector('.faq-q');
    if (!q) return;
    q.addEventListener('click', () => {
      const willOpen = !item.classList.contains('is-open');
      items.forEach((i) => {
        i.classList.remove('is-open');
        const btn = i.querySelector('.faq-q');
        if (btn) btn.setAttribute('aria-expanded', 'false');
      });
      if (willOpen) {
        item.classList.add('is-open');
        q.setAttribute('aria-expanded', 'true');
      }
    });
  });
});

// ---------- 19. Explorador de analizadores (filtro por categoría) ----------
const analyzerFilters = document.querySelectorAll('.analyzer-chip');
const analyzerCards = document.querySelectorAll('.analyzer-card');
if (analyzerFilters.length && analyzerCards.length) {
  analyzerFilters.forEach((chip) => {
    chip.setAttribute('aria-pressed', chip.classList.contains('is-active') ? 'true' : 'false');
    chip.addEventListener('click', () => {
      analyzerFilters.forEach((c) => {
        c.classList.remove('is-active');
        c.setAttribute('aria-pressed', 'false');
      });
      chip.classList.add('is-active');
      chip.setAttribute('aria-pressed', 'true');
      const cat = chip.dataset.cat;
      analyzerCards.forEach((card) => {
        card.classList.toggle('is-visible', cat === 'all' || card.dataset.cat === cat);
      });
    });
  });
}

// ---------- 19b. Calculadora de plan ----------
const calcBtn = document.getElementById('calc-btn');
if (calcBtn) {
  const tierInfo = {
    starter: { name: 'Starter', desc: '50 análisis/mes, hasta 5.000 líneas por archivo, sin batch.' },
    team: { name: 'Team', desc: '500 análisis/mes, hasta 50.000 líneas por archivo, batch de hasta 50 archivos.' },
    business: { name: 'Business', desc: 'Análisis ilimitados, hasta 200.000 líneas por archivo, batch de hasta 200 archivos.' },
    enterprise: { name: 'Enterprise', desc: 'Análisis y líneas ilimitados, batch de hasta 500 archivos, SLA de 3s.' },
  };
  calcBtn.addEventListener('click', () => {
    const analyses = Number(document.getElementById('calc-analyses').value) || 0;
    const lines = Number(document.getElementById('calc-lines').value) || 0;
    const batch = Number(document.getElementById('calc-batch').value) || 0;

    let tier = 'starter';
    if (lines > 200000 || batch > 200) tier = 'enterprise';
    else if (analyses > 500 || lines > 50000 || batch > 50) tier = 'business';
    else if (analyses > 50 || lines > 5000 || batch > 0) tier = 'team';

    const info = tierInfo[tier];
    const resultEl = document.getElementById('calc-result');
    resultEl.innerHTML = `<div class="tier-name">${info.name}</div><p>${info.desc}</p>`;
    resultEl.hidden = false;
  });
}

// ---------- 20. Minimapa de scroll ----------
// Se genera solo si la página tiene 4+ secciones con id — en páginas
// cortas (como index.html) no aporta y estorba.
const mmSections = document.querySelectorAll('section[id]');
if (mmSections.length >= 6) {
  const minimap = document.createElement('div');
  minimap.className = 'minimap';
  const dots = [];
  mmSections.forEach((section) => {
    const dot = document.createElement('div');
    dot.className = 'minimap-dot';
    dot.title = section.id;
    dot.addEventListener('click', () => {
      section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    minimap.appendChild(dot);
    dots.push({ section, dot });
  });
  document.body.appendChild(minimap);

  const mmObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      const match = dots.find((d) => d.section === entry.target);
      if (!match) return;
      if (entry.isIntersecting) {
        dots.forEach((d) => d.dot.classList.remove('is-active'));
        match.dot.classList.add('is-active');
      }
    });
  }, { rootMargin: '-45% 0px -45% 0px' });
  mmSections.forEach((s) => mmObserver.observe(s));
}

// ---------- 21. Artículos: tiempo de lectura + navegador con scrollspy ----------
const posts = document.querySelectorAll('article.post[id]');
if (posts.length >= 2) {
  // Tiempo de lectura estimado (≈200 palabras/min en español), agregado
  // a la misma línea de fecha que ya trae cada post ("Bitácora · fecha").
  posts.forEach((post) => {
    const body = post.querySelector('.post-body');
    const label = post.querySelector('.section-label');
    if (!body || !label) return;
    const words = body.textContent.trim().split(/\s+/).filter(Boolean).length;
    const minutes = Math.max(1, Math.round(words / 200));
    label.textContent = `${label.textContent} · ${minutes} min de lectura`;
  });

  // Navegador flotante de artículos: lista desplegable que resalta
  // el post actual a medida que se scrollea (scrollspy).
  const artNav = document.createElement('div');
  artNav.className = 'article-nav';
  artNav.innerHTML = `
    <button class="article-nav-toggle" aria-expanded="false" aria-controls="article-nav-list">Índice de artículos ▾</button>
    <div class="article-nav-list" id="article-nav-list"></div>`;
  document.body.appendChild(artNav);

  const artNavToggle = artNav.querySelector('.article-nav-toggle');
  const artNavList = artNav.querySelector('.article-nav-list');
  const artLinks = [];

  // Progreso de lectura persistente — un post se marca "leído" cuando el
  // usuario lo scrollea POR COMPLETO (su borde inferior sale por arriba
  // del viewport), no solo con abrirlo. Sin backend ni cuenta: vive en
  // localStorage de este navegador. Si el storage no está disponible
  // (modo privado estricto, cuota llena), se degrada a "no persiste" sin
  // romper nada — el resto de la UI funciona igual.
  function loadReadPosts() {
    try {
      return new Set(JSON.parse(localStorage.getItem('archangel_read_posts') || '[]'));
    } catch (e) {
      return new Set();
    }
  }
  function saveReadPosts(set) {
    try {
      localStorage.setItem('archangel_read_posts', JSON.stringify([...set]));
    } catch (e) { /* modo privado o cuota llena — no persiste, no rompe */ }
  }
  const readPosts = loadReadPosts();

  posts.forEach((post) => {
    const titleEl = post.querySelector('.post-title');
    const a = document.createElement('a');
    a.href = `#${post.id}`;
    a.textContent = titleEl ? titleEl.textContent : post.id;
    if (readPosts.has(post.id)) a.classList.add('is-read');
    a.addEventListener('click', (e) => {
      e.preventDefault();
      post.scrollIntoView({ behavior: 'smooth', block: 'start' });
      artNavList.classList.remove('is-open');
      artNavToggle.setAttribute('aria-expanded', 'false');
    });
    artNavList.appendChild(a);
    artLinks.push({ post, a });
  });

  const readObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting || entry.boundingClientRect.top >= 0) return;
      const match = artLinks.find((l) => l.post === entry.target);
      if (!match || readPosts.has(match.post.id)) return;
      readPosts.add(match.post.id);
      match.a.classList.add('is-read');
      saveReadPosts(readPosts);
    });
  }, { threshold: 0 });
  posts.forEach((p) => readObserver.observe(p));

  artNavToggle.addEventListener('click', () => {
    const isOpen = artNavList.classList.toggle('is-open');
    artNavToggle.setAttribute('aria-expanded', String(isOpen));
  });
  document.addEventListener('click', (e) => {
    if (!artNav.contains(e.target)) {
      artNavList.classList.remove('is-open');
      artNavToggle.setAttribute('aria-expanded', 'false');
    }
  });

  const postObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      const match = artLinks.find((l) => l.post === entry.target);
      if (!match) return;
      if (entry.isIntersecting) {
        artLinks.forEach((l) => l.a.classList.remove('is-active'));
        match.a.classList.add('is-active');
      }
    });
  }, { rootMargin: '-20% 0px -70% 0px' });
  posts.forEach((p) => postObserver.observe(p));
}

// Artículos con URL propia (/articulos/<slug>.html): el tiempo de lectura ya
// viene en el HTML. Se conserva el progreso "leído" con la misma clave de
// localStorage que usaba la bitácora cuando todo vivía en una sola página,
// y el índice de la bitácora marca las tarjetas de los artículos leídos.
function readPostsSet() {
  try {
    return new Set(JSON.parse(localStorage.getItem('archangel_read_posts') || '[]'));
  } catch (e) {
    return new Set();
  }
}
if (posts.length === 1) {
  const soloPost = posts[0];
  const soloObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting || entry.boundingClientRect.top >= 0) return;
      const set = readPostsSet();
      set.add(soloPost.id);
      try {
        localStorage.setItem('archangel_read_posts', JSON.stringify([...set]));
      } catch (e) { /* modo privado o cuota llena — no persiste, no rompe */ }
      soloObserver.disconnect();
    });
  });
  soloObserver.observe(soloPost);
}
const readCards = document.querySelectorAll('.post-card[data-slug]');
if (readCards.length) {
  const set = readPostsSet();
  readCards.forEach((card) => {
    if (set.has(card.dataset.slug)) card.classList.add('is-read');
  });
}

// ---------- 22. Chandrasekhar Playground: simulación de colapso ----------
// Heurística educativa (NO el motor real de masa cognitiva de ARCHANGEL,
// que corre en Python sobre AST + entropía de Shannon — ver disclaimer
// en la propia sección). Cada método es una partícula con gravedad
// proporcional a su masa; si la masa total de la clase supera 1.44× lo
// que N métodos "sanos" deberían pesar, colapsa.
const chandraRunBtn = document.getElementById('chandra-run');
if (chandraRunBtn) {
  const chandraInput = document.getElementById('chandra-input');
  const chandraCanvas = document.getElementById('chandra-canvas');
  const chandraVerdict = document.getElementById('chandra-verdict');
  const ctx = chandraCanvas.getContext('2d');

  const HEALTHY_MASS_PER_METHOD = 20; // calibrado a mano contra 2 clases de referencia
  const CF_RE = /\b(if|elif|else|for|while|except|and|or|try)\b/g;

  function parseMethods(source) {
    const lines = source.split('\n');
    const methods = [];
    let current = null;
    for (const line of lines) {
      const m = line.match(/^(\s*)def\s+([A-Za-z_]\w*)\s*\(/);
      if (m && m[1].length > 0 && m[1].length <= 4) {
        if (current) methods.push(current);
        current = { name: m[2], lines: 0, cf: 0 };
        continue;
      }
      if (current && line.trim() !== '') {
        current.lines++;
        const matches = line.match(CF_RE);
        if (matches) current.cf += matches.length;
      }
    }
    if (current) methods.push(current);
    return methods;
  }

  function computeMass(m) {
    return 8 + m.lines * 1.5 + m.cf * 6;
  }

  // ---- Masa en vivo mientras se tipea (debounced) ----
  const chandraLiveMass = document.getElementById('chandra-live-mass');
  if (chandraLiveMass) {
    let liveMassTimer = null;
    function updateLiveMass() {
      const methods = parseMethods(chandraInput.value);
      if (!methods.length) {
        chandraLiveMass.textContent = 'masa: — / límite: —';
        chandraLiveMass.classList.remove('is-over');
        return;
      }
      const total = methods.map(computeMass).reduce((a, b) => a + b, 0);
      const mCrit = 1.44 * methods.length * HEALTHY_MASS_PER_METHOD;
      chandraLiveMass.textContent = `masa: ${total.toFixed(0)} / límite: ${mCrit.toFixed(0)}`;
      chandraLiveMass.classList.toggle('is-over', total > mCrit);
    }
    chandraInput.addEventListener('input', () => {
      clearTimeout(liveMassTimer);
      liveMassTimer = setTimeout(updateLiveMass, 250);
    });
    updateLiveMass(); // estado inicial con el ejemplo ya cargado
  }

  let particles = [];
  let rafId = null;
  let state = 'idle'; // idle | orbiting | collapsing | collapsed | stable
  let stateStart = 0;
  let centroid = { x: 0, y: 0 };

  function resizeCanvas() {
    const rect = chandraCanvas.parentElement.getBoundingClientRect();
    chandraCanvas.width = rect.width;
    chandraCanvas.height = rect.height || 320;
  }

  function initParticles(methods) {
    resizeCanvas();
    const w = chandraCanvas.width;
    const h = chandraCanvas.height;
    const cx = w / 2;
    const cy = h / 2;
    centroid = { x: cx, y: cy };

    particles = methods.map((m, i) => {
      const mass = computeMass(m);
      const angle = (i / methods.length) * Math.PI * 2;
      const dist = Math.min(w, h) * 0.32;
      return {
        name: m.name,
        mass,
        radius: Math.max(6, Math.sqrt(mass) * 1.6),
        x: cx + Math.cos(angle) * dist,
        y: cy + Math.sin(angle) * dist,
        vx: -Math.sin(angle) * 0.35,
        vy: Math.cos(angle) * 0.35,
      };
    });
  }

  function step() {
    const w = chandraCanvas.width;
    const h = chandraCanvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const collapsing = state === 'collapsing';
    const G = collapsing ? 0.9 : 0.045;

    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const a = particles[i];
        const b = particles[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        const distSq = Math.max(dx * dx + dy * dy, 100);
        const dist = Math.sqrt(distSq);
        const force = (G * a.mass * b.mass) / distSq;
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;
        a.vx += fx / a.mass;
        a.vy += fy / a.mass;
        b.vx -= fx / b.mass;
        b.vy -= fy / b.mass;
      }
    }

    particles.forEach((p) => {
      if (!collapsing) {
        // Fuerza de contención suave hacia el centro para que no se escapen del canvas
        const dxc = cx - p.x;
        const dyc = cy - p.y;
        p.vx += dxc * 0.00008;
        p.vy += dyc * 0.00008;
        p.vx *= 0.995;
        p.vy *= 0.995;
      } else {
        p.vx *= 0.98;
        p.vy *= 0.98;
      }
      p.x += p.vx;
      p.y += p.vy;
    });
  }

  function draw() {
    const w = chandraCanvas.width;
    const h = chandraCanvas.height;
    ctx.clearRect(0, 0, w, h);

    // Líneas de acoplamiento entre partículas cercanas
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const a = particles[i];
        const b = particles[j];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        const maxDist = Math.min(w, h) * 0.55;
        if (dist < maxDist) {
          ctx.strokeStyle = state === 'collapsing'
            ? `rgba(248, 113, 113, ${0.25 * (1 - dist / maxDist)})`
            : `rgba(61, 218, 215, ${0.18 * (1 - dist / maxDist)})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
    }

    particles.forEach((p) => {
      let color = state === 'collapsing' || state === 'collapsed' ? '248,113,113' : '61,218,215';
      if (p.bisectGroup === 'a') color = '61,218,215';
      if (p.bisectGroup === 'b') color = '167,139,250';
      const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.radius * 2);
      grad.addColorStop(0, `rgba(${color}, 0.9)`);
      grad.addColorStop(1, `rgba(${color}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(${color}, 0.95)`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function loop(now) {
    step();
    draw();

    if (state === 'orbiting' && now - stateStart > 1800) {
      state = 'stable';
      showVerdict(false);
    } else if (state === 'collapsing' && now - stateStart > 1600) {
      state = 'collapsed';
      showVerdict(true);
    }

    // 'stable'/'collapsed' son estados finales: se dibuja el último frame y se
    // corta el loop — nada de requestAnimationFrame corriendo para siempre
    // por una simulación que el usuario ya no está mirando.
    if (state === 'orbiting' || state === 'collapsing') {
      rafId = requestAnimationFrame(loop);
    } else {
      rafId = null;
    }
  }

  function showVerdict(collapsed) {
    chandraVerdict.hidden = false;
    if (collapsed) {
      chandraVerdict.className = 'chandra-verdict is-critical';
      chandraVerdict.textContent = `🔴 GOD OBJECT — colapsó bajo su propia masa (${totalMassLabel})`;
    } else {
      chandraVerdict.className = 'chandra-verdict is-clean';
      chandraVerdict.textContent = `✓ Saludable — masa total dentro del límite (${totalMassLabel})`;
    }
    if (chandraBisectBtn) chandraBisectBtn.hidden = !collapsed;
  }

  let totalMassLabel = '';

  // ---- Bisección visual: separa las partículas colapsadas en 2 grupos ----
  // Honestidad: esto NO es el vector de Fiedler real (eso exige un grafo de
  // cohesión con aristas reales entre símbolos — estado/llamadas
  // compartidas). Acá solo partimos por posición X respecto a la mediana,
  // como aproximación visual de "esto se puede separar en 2 piezas" — el
  // texto de la sección ya lo aclara.
  const chandraBisectBtn = document.getElementById('chandra-bisect');
  if (chandraBisectBtn) {
    chandraBisectBtn.addEventListener('click', () => {
      if (!particles.length) return;
      const xs = particles.map((p) => p.x).toSorted((a, b) => a - b);
      const medianX = xs[Math.floor(xs.length / 2)];
      particles.forEach((p) => { p.bisectGroup = p.x <= medianX ? 'a' : 'b'; });
    });
  }

  chandraRunBtn.addEventListener('click', () => {
    if (rafId) cancelAnimationFrame(rafId);
    chandraVerdict.hidden = true;

    const methods = parseMethods(chandraInput.value);
    if (methods.length === 0) {
      chandraVerdict.hidden = false;
      chandraVerdict.className = 'chandra-verdict';
      chandraVerdict.textContent = 'No se detectaron métodos — pegá una clase con al menos un def';
      return;
    }

    const masses = methods.map(computeMass);
    const total = masses.reduce((a, b) => a + b, 0);
    const expected = methods.length * HEALTHY_MASS_PER_METHOD;
    const mCrit = 1.44 * expected;
    const willCollapse = total > mCrit;
    totalMassLabel = `masa: ${total.toFixed(0)} / límite: ${mCrit.toFixed(0)}`;

    initParticles(methods);
    state = 'orbiting'; // siempre orbita un momento antes del veredicto
    stateStart = performance.now();

    // Si va a colapsar, programamos el cambio de estado tras la órbita inicial
    if (willCollapse) {
      setTimeout(() => {
        state = 'collapsing';
        stateStart = performance.now();
      }, 1800);
    }

    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(loop);
  });

  window.addEventListener('resize', () => {
    if (particles.length) resizeCanvas();
  });
}

// ---------- 23. CascadeAnalyzer clickeable ----------
// Posiciones en FRACCIONES del canvas (no píxeles fijos) — a propósito,
// después de un bug real en producción donde el grafo 3D de Three.js
// quedaba fuera de cuadro por usar una escala fija que no coincidía con
// el contenedor real. Acá las coordenadas son fijas por diseño (no hay
// simulación de física), así que no hay escala emergente que calibrar.
const cascadeCanvas = document.getElementById('cascade-canvas');
if (cascadeCanvas) {
  const cctx = cascadeCanvas.getContext('2d');
  const cascadeResult = document.getElementById('cascade-result');

  const CASCADE_NODES = [
    { id: 'api_gateway', fx: 0.08, fy: 0.50 },
    { id: 'auth', fx: 0.26, fy: 0.20 },
    { id: 'auth_cache', fx: 0.26, fy: 0.80 },
    { id: 'user_service', fx: 0.46, fy: 0.12 },
    { id: 'billing_service', fx: 0.46, fy: 0.50 },
    { id: 'notification_service', fx: 0.46, fy: 0.88 },
    { id: 'db_primary', fx: 0.68, fy: 0.30, firewall: true },
    { id: 'db_replica', fx: 0.68, fy: 0.70 },
    { id: 'analytics', fx: 0.90, fy: 0.28 },
    { id: 'email_provider', fx: 0.90, fy: 0.82 },
  ];
  const CASCADE_EDGES = [
    ['api_gateway', 'auth'], ['api_gateway', 'user_service'], ['api_gateway', 'billing_service'],
    ['auth', 'auth_cache'],
    ['user_service', 'db_primary'], ['billing_service', 'db_primary'],
    ['billing_service', 'notification_service'],
    ['db_primary', 'db_replica'],
    ['db_replica', 'analytics'],
    ['notification_service', 'email_provider'],
  ];
  const DAMPING = 0.65;
  const NODE_R = 16;

  const adjacency = new Map(CASCADE_NODES.map((n) => [n.id, []]));
  CASCADE_EDGES.forEach(([a, b]) => {
    adjacency.get(a).push(b);
    adjacency.get(b).push(a);
  });

  let intensities = new Map(CASCADE_NODES.map((n) => [n.id, 0]));
  let waveTimeouts = [];
  let width = 0;
  let height = 0;

  function resizeCascade() {
    const rect = cascadeCanvas.parentElement.getBoundingClientRect();
    width = rect.width;
    height = rect.height || 260;
    cascadeCanvas.width = width;
    cascadeCanvas.height = height;
    draw();
  }

  function nodePos(n) {
    return { x: n.fx * width, y: n.fy * height };
  }

  function draw() {
    cctx.clearRect(0, 0, width, height);

    // Aristas
    CASCADE_EDGES.forEach(([a, b]) => {
      const na = CASCADE_NODES.find((n) => n.id === a);
      const nb = CASCADE_NODES.find((n) => n.id === b);
      const pa = nodePos(na);
      const pb = nodePos(nb);
      cctx.strokeStyle = 'rgba(61, 218, 215, 0.25)';
      cctx.lineWidth = 1.5;
      cctx.beginPath();
      cctx.moveTo(pa.x, pa.y);
      cctx.lineTo(pb.x, pb.y);
      cctx.stroke();
    });

    // Nodos
    CASCADE_NODES.forEach((n) => {
      const p = nodePos(n);
      const intensity = intensities.get(n.id);
      let color = '61, 218, 215'; // sano
      if (n.firewall) color = '74, 222, 128';
      if (intensity > 0 && !n.firewall) color = '248, 113, 113';

      cctx.beginPath();
      cctx.arc(p.x, p.y, NODE_R, 0, Math.PI * 2);
      cctx.fillStyle = `rgba(${color}, ${0.25 + intensity * 0.6})`;
      cctx.fill();
      cctx.strokeStyle = `rgba(${color}, 0.9)`;
      cctx.lineWidth = 2;
      cctx.stroke();

      cctx.fillStyle = 'rgba(228, 231, 235, 0.85)';
      cctx.font = '10px "JetBrains Mono", monospace';
      cctx.textAlign = 'center';
      cctx.fillText(n.id, p.x, p.y + NODE_R + 14);
    });
  }

  function runCascade(originId) {
    waveTimeouts.forEach((t) => clearTimeout(t));
    waveTimeouts = [];
    intensities = new Map(CASCADE_NODES.map((n) => [n.id, 0]));

    const visited = new Set([originId]);
    let wave = [{ id: originId, intensity: 1.0 }];
    let waveNum = 0;
    let totalWeighted = 0;
    const nonFirewallCount = CASCADE_NODES.filter((n) => !n.firewall).length;

    function processWave(currentWave, num) {
      if (!currentWave.length) {
        const riskPct = Math.min(100, (totalWeighted / nonFirewallCount) * 100);
        cascadeResult.innerHTML = `Cascada desde <strong style="color:var(--text)">${originId}</strong>: `
          + `${visited.size} de ${CASCADE_NODES.length} módulos alcanzados — `
          + `<strong style="color:${riskPct > 40 ? '#F87171' : 'var(--accent)'}">riesgo de extinción ≈ ${riskPct.toFixed(0)}%</strong>`;
        return;
      }

      currentWave.forEach(({ id, intensity }) => {
        intensities.set(id, intensity);
        const node = CASCADE_NODES.find((n) => n.id === id);
        if (!node.firewall) totalWeighted += intensity;
      });
      draw();
      cascadeResult.textContent = `Ola ${num + 1}: propagando desde ${originId}…`;

      const nextWave = [];
      currentWave.forEach(({ id, intensity }) => {
        const node = CASCADE_NODES.find((n) => n.id === id);
        // Un firewall node absorbe: no propaga más allá de sí mismo.
        if (node.firewall) return;
        adjacency.get(id).forEach((neighborId) => {
          if (visited.has(neighborId)) return;
          visited.add(neighborId);
          nextWave.push({ id: neighborId, intensity: intensity * DAMPING });
        });
      });

      const t = setTimeout(() => processWave(nextWave, num + 1), 550);
      waveTimeouts.push(t);
    }

    processWave(wave, waveNum);
  }

  cascadeCanvas.addEventListener('click', (e) => {
    const rect = cascadeCanvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;
    const hit = CASCADE_NODES.find((n) => {
      const p = nodePos(n);
      return Math.hypot(p.x - clickX, p.y - clickY) <= NODE_R + 4;
    });
    if (hit) runCascade(hit.id);
  });

  resizeCascade();
  window.addEventListener('resize', resizeCascade);
}

// ---------- 22b. Percolación: grafo aleatorio real (Erdős–Rényi) en vivo ----------
const percolationSlider = document.getElementById('percolation-slider');
if (percolationSlider) {
  const percolationVal = document.getElementById('percolation-val');
  const percolationCanvas = document.getElementById('percolation-canvas');
  const percolationStatus = document.getElementById('percolation-status');
  const pctx = percolationCanvas.getContext('2d');

  const N = 30;
  // Posiciones fijas en fracciones del canvas (grilla + jitter fijo, generado
  // una sola vez) — mismo criterio que el CascadeAnalyzer: nada de escala
  // emergente que dependa de una simulación, para no repetir el bug del
  // grafo 3D.
  const PERC_NODES = [];
  (function seedPositions() {
    let seed = 42;
    function rand() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
    const cols = 6;
    const rows = Math.ceil(N / cols);
    for (let i = 0; i < N; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      PERC_NODES.push({
        fx: (col + 0.5) / cols + (rand() - 0.5) * 0.08,
        fy: (row + 0.5) / rows + (rand() - 0.5) * 0.12,
      });
    }
  })();

  function findComponents(edges) {
    const parent = Array.from({ length: N }, (_, i) => i);
    function find(x) { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; }
    function union(a, b) { const ra = find(a); const rb = find(b); if (ra !== rb) parent[ra] = rb; }
    edges.forEach(([a, b]) => union(a, b));
    const sizes = new Map();
    for (let i = 0; i < N; i++) {
      const root = find(i);
      sizes.set(root, (sizes.get(root) || 0) + 1);
    }
    let giantRoot = -1;
    let giantSize = 0;
    sizes.forEach((size, root) => { if (size > giantSize) { giantSize = size; giantRoot = root; } });
    const inGiant = new Array(N).fill(false);
    for (let i = 0; i < N; i++) if (find(i) === giantRoot) inGiant[i] = true;
    return { giantSize, inGiant };
  }

  function renderPercolation() {
    const avgDegree = Number(percolationSlider.value);
    percolationVal.textContent = avgDegree.toFixed(1);

    const p = avgDegree / (N - 1);
    const edges = [];
    for (let i = 0; i < N; i++) {
      for (let j = i + 1; j < N; j++) {
        if (Math.random() < p) edges.push([i, j]);
      }
    }
    const { giantSize, inGiant } = findComponents(edges);

    const rect = percolationCanvas.parentElement.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height || 220;
    percolationCanvas.width = width;
    percolationCanvas.height = height;
    pctx.clearRect(0, 0, width, height);

    const pos = PERC_NODES.map((n) => ({ x: n.fx * width, y: n.fy * height }));

    edges.forEach(([a, b]) => {
      const bothGiant = inGiant[a] && inGiant[b];
      pctx.strokeStyle = bothGiant ? 'rgba(61, 218, 215, 0.5)' : 'rgba(139, 149, 165, 0.2)';
      pctx.lineWidth = bothGiant ? 1.4 : 1;
      pctx.beginPath();
      pctx.moveTo(pos[a].x, pos[a].y);
      pctx.lineTo(pos[b].x, pos[b].y);
      pctx.stroke();
    });

    pos.forEach((p2, i) => {
      pctx.beginPath();
      pctx.arc(p2.x, p2.y, 5, 0, Math.PI * 2);
      pctx.fillStyle = inGiant[i] ? '#3ddad7' : '#8b95a5';
      pctx.fill();
    });

    const percolated = giantSize / N > 0.4;
    percolationStatus.textContent = percolated
      ? `PERCOLADA — componente gigante: ${giantSize}/${N} nodos conectados`
      : `FRAGMENTADA — componente más grande: ${giantSize}/${N} nodos`;
    percolationStatus.classList.toggle('is-percolated', percolated);
  }

  percolationSlider.addEventListener('input', renderPercolation);
  renderPercolation();
  window.addEventListener('resize', renderPercolation);
}

// ---------- 23b. MCKP Playground: DP real de mochila de múltiple elección ----------
const mckpSlider = document.getElementById('mckp-budget');
if (mckpSlider) {
  const mckpBudgetVal = document.getElementById('mckp-budget-val');
  const mckpFilesEl = document.getElementById('mckp-files');

  // (costo_tokens, valor_semántico) por estado — fijados a mano para la demo.
  const STATE_NAMES = ['omitido', 'esqueleto', 'minificado', 'completo'];
  const MCKP_FILES = [
    { name: 'catalog.py', states: [[0, 0], [60, 35], [140, 65], [340, 100]] },
    { name: 'dag_engine.py', states: [[0, 0], [55, 32], [130, 62], [300, 95]] },
    { name: 'workers.py', states: [[0, 0], [45, 28], [100, 55], [250, 85]] },
    { name: 'archangel_contexto.py', states: [[0, 0], [40, 30], [90, 55], [220, 90]] },
    { name: 'test_utils.py', states: [[0, 0], [15, 8], [30, 15], [60, 25]] },
    { name: 'README.md', states: [[0, 0], [10, 12], [20, 18], [40, 22]] },
  ];

  // DP exacto: dp[i][b] = valor máximo usando los primeros i archivos con
  // presupuesto b. Verificado por separado en Node que es monótono
  // (más presupuesto nunca da menos valor) — misma propiedad que describe
  // el texto sobre el solver real.
  function solveMCKP(files, budget) {
    const cap = Math.max(0, Math.floor(budget));
    const n = files.length;
    const dp = Array.from({ length: n + 1 }, () => new Array(cap + 1).fill(0));
    for (let i = 1; i <= n; i++) {
      const states = files[i - 1].states;
      for (let b = 0; b <= cap; b++) {
        let best = dp[i - 1][b];
        for (const [cost, val] of states) {
          if (cost <= b) best = Math.max(best, val + dp[i - 1][b - cost]);
        }
        dp[i][b] = best;
      }
    }
    const choices = [];
    let b = cap;
    for (let i = n; i >= 1; i--) {
      const states = files[i - 1].states;
      for (let s = states.length - 1; s >= 0; s--) {
        const [cost, val] = states[s];
        if (cost <= b && dp[i][b] === val + dp[i - 1][b - cost]) {
          choices.unshift(s);
          b -= cost;
          break;
        }
      }
    }
    return { totalValue: dp[n][cap], choices };
  }

  function renderMCKP() {
    const budget = Number(mckpSlider.value);
    mckpBudgetVal.textContent = budget;
    const { choices } = solveMCKP(MCKP_FILES, budget);
    mckpFilesEl.innerHTML = MCKP_FILES.map((f, i) => {
      const stateIdx = choices[i];
      const stateName = STATE_NAMES[stateIdx];
      return `<div class="mckp-file">
        <span class="mckp-file-name">${f.name}</span>
        <span class="mckp-file-state mckp-state-${stateIdx}">${stateName}</span>
      </div>`;
    }).join('');
  }

  mckpSlider.addEventListener('input', renderMCKP);
  renderMCKP();
}

// ---------- 24. Antes/después: el fix "DESPUÉS" se escribe solo ----------
const typewriterEl = document.getElementById('typewriter-after');
if (typewriterEl && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const fullText = typewriterEl.textContent;
  typewriterEl.textContent = '';
  typewriterEl.classList.add('is-typing');

  const twObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      twObserver.unobserve(typewriterEl);
      let i = 0;
      const CHARS_PER_TICK = 2; // ~2 caracteres cada 20ms: rápido pero legible, no instantáneo
      const timer = setInterval(() => {
        i += CHARS_PER_TICK;
        typewriterEl.textContent = fullText.slice(0, i);
        if (i >= fullText.length) {
          clearInterval(timer);
          typewriterEl.textContent = fullText;
          typewriterEl.classList.remove('is-typing');
        }
      }, 20);
    });
  }, { threshold: 0.5 });
  twObserver.observe(typewriterEl);
}

// ---------- 25. Reporte forense: filtros de severidad + contador 28→3 ----------
const severityFilters = document.querySelectorAll('.severity-filters .analyzer-chip');
const forensicNodes = document.querySelectorAll('.forensic-node');
if (severityFilters.length && forensicNodes.length) {
  severityFilters.forEach((chip) => {
    chip.addEventListener('click', () => {
      severityFilters.forEach((c) => c.classList.remove('is-active'));
      chip.classList.add('is-active');
      const sev = chip.dataset.sev;
      forensicNodes.forEach((node) => {
        const matches = sev === 'all' || node.classList.contains(sev);
        node.style.display = matches ? '' : 'none';
      });
    });
  });
}

const noiseCounter = document.getElementById('noise-counter');
if (noiseCounter) {
  const noiseObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      noiseObserver.unobserve(noiseCounter);
      const start = 28;
      const end = 3;
      const duration = 1400;
      const startTime = performance.now();
      function tick(now) {
        const progress = Math.min((now - startTime) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = Math.round(start - (start - end) * eased);
        noiseCounter.textContent = current;
        if (progress < 1) requestAnimationFrame(tick);
        else noiseCounter.classList.add('is-settled');
      }
      requestAnimationFrame(tick);
    });
  }, { threshold: 0.6 });
  noiseObserver.observe(noiseCounter);
}

// ---------- 25a. Modo lectura enfocada ----------
// Inyectado por JS (no en cada HTML) para no repetir el mismo botón en 3+
// páginas y arriesgar otro desbalance de tags como el del bloque de
// percolación más arriba en la sesión.
(function () {
  const toggles = document.querySelector('.mode-toggles');
  if (!toggles) return; // index.html no tiene esta barra — no aplica ahí

  // El botón ya viene en el HTML de las páginas de proyecto (así la barra no
  // cambia de tamaño tras cargar el JS); si falta, se crea como antes.
  let btn = document.getElementById('focus-toggle');
  if (!btn) {
    btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mode-btn';
    btn.id = 'focus-toggle';
    btn.textContent = 'modo lectura';
    toggles.appendChild(btn);
  }

  btn.addEventListener('click', () => {
    const active = document.body.classList.toggle('focus-mode');
    btn.classList.toggle('is-active', active);
  });
})();

// ---------- 25b. Nav que se oculta al bajar, reaparece al subir ----------
const navEl = document.querySelector('.nav');
if (navEl) {
  let lastScrollY = window.scrollY;
  let ticking = false;
  const HIDE_THRESHOLD = 80; // no ocultar hasta pasar el hero, evita parpadeo cerca del top

  function updateNavVisibility() {
    const y = window.scrollY;
    const scrollingDown = y > lastScrollY;
    const menuOpen = document.querySelector('.nav-links.is-open, .toc-menu.is-open');
    if (y < HIDE_THRESHOLD || menuOpen) {
      navEl.classList.remove('is-hidden');
    } else if (scrollingDown) {
      navEl.classList.add('is-hidden');
    } else {
      navEl.classList.remove('is-hidden');
    }
    lastScrollY = y;
    ticking = false;
  }

  window.addEventListener('scroll', () => {
    if (!ticking) {
      requestAnimationFrame(updateNavVisibility);
      ticking = true;
    }
  }, { passive: true });
}

// ---------- 26. Botón de copiar en bloques de código ----------
// FIX: si el botón se inyecta COMO HIJO del .code-block, cualquier código
// que después haga `block.innerHTML = ...` (la demo de #demo-output lo
// hace cada vez que corrés "extraer mapa") lo borra sin darse cuenta.
// Se envuelve el .code-block en un contenedor y el botón va como HERMANO,
// no hijo — así ninguna reescritura futura de contenido lo puede tocar.
document.querySelectorAll('.code-block').forEach((block) => {
  const wrapper = document.createElement('div');
  wrapper.className = 'code-block-wrap';
  block.parentNode.insertBefore(wrapper, block);
  wrapper.appendChild(block);

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'code-copy-btn';
  btn.textContent = 'copiar';
  btn.setAttribute('aria-label', 'Copiar código');
  wrapper.appendChild(btn);

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const text = block.textContent.trim();

    const done = (ok) => {
      btn.textContent = ok ? '✓ copiado' : 'error';
      btn.classList.toggle('is-copied', ok);
      setTimeout(() => {
        btn.textContent = 'copiar';
        btn.classList.remove('is-copied');
      }, 1500);
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => done(true)).catch(() => done(false));
    } else {
      done(false); // sin Clipboard API (http sin TLS, navegador viejo) — no rompe, solo no copia
    }
  });
});

// ---------- 27. Tooltips inline sobre términos ya definidos en el glosario ----------
// La definición SIEMPRE se lee del propio <dl> del glosario en tiempo real
// (no está duplicada a mano acá) — si el glosario cambia, el tooltip lo
// sigue automáticamente. Solo el keyword de matcheo por término es manual,
// porque el <dt> completo ("Límite de Chandrasekhar") casi nunca aparece
// literal en la prosa.
const glossaryDl = document.querySelector('.glossary dl');
if (glossaryDl) {
  const glossaryDefs = new Map();
  const dts = glossaryDl.querySelectorAll('dt');
  dts.forEach((dt) => {
    const dd = dt.nextElementSibling;
    if (dd && dd.tagName === 'DD') glossaryDefs.set(dt.textContent.trim(), dd.textContent.trim());
  });

  const KEYWORD_TO_TERM = [
    ['Chandrasekhar', 'Límite de Chandrasekhar'],
    ['Griffith', 'Fractura de Griffith'],
    ['Módulo de Young', 'Módulo de Young (E = σ/ε)'],
    ['Percolación', 'Percolación (Molloy-Reed)'],
    ['Bellman', 'Ecuación de Bellman'],
    ['Selección clonal', 'Selección clonal'],
    ['Filtro de Maxwell', 'Filtro de Maxwell'],
    ['Prigogine', 'Estructuras disipativas (Prigogine)'],
    ['Panarchy', 'Panarchy (ciclo adaptativo de Holling)'],
    ['Entropía de Shannon', 'Entropía de Shannon'],
    ['nodos? de convergencia', 'Nodo de convergencia'],
    ['Correlator bayesiano', 'Correlator bayesiano'],
  ].filter(([, term]) => glossaryDefs.has(term));

  const usedTerms = new Set();
  // Prosa real solamente — nunca dentro de código, el propio glosario,
  // botones, inputs o el TOC, para no duplicar ni romper nada interactivo.
  const proseSelectors = 'p.lede, .proj-split-text p, .pillar p, .note-box p';
  const containers = document.querySelectorAll(proseSelectors);

  containers.forEach((container) => {
    if (container.closest('.glossary')) return;
    KEYWORD_TO_TERM.forEach(([keyword, term]) => {
      if (usedTerms.has(term)) return;
      const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
      const re = new RegExp(`(${keyword})`, 'i');
      let node;
      while ((node = walker.nextNode())) {
        const match = node.textContent.match(re);
        if (!match) continue;
        const idx = match.index;
        const matchedText = match[1];
        const before = node.textContent.slice(0, idx);
        const after = node.textContent.slice(idx + matchedText.length);

        const span = document.createElement('span');
        span.className = 'glossary-term';
        span.tabIndex = 0;
        span.textContent = matchedText;
        span.dataset.def = glossaryDefs.get(term);

        const afterNode = document.createTextNode(after);
        node.textContent = before;
        node.parentNode.insertBefore(span, node.nextSibling);
        node.parentNode.insertBefore(afterNode, span.nextSibling);

        usedTerms.add(term);
        break; // una sola aparición de este término en toda la página
      }
    });
  });

  // Tooltip único y reutilizado (igual patrón que el del grafo 3D).
  const glossaryTooltip = document.createElement('div');
  glossaryTooltip.className = 'glossary-tooltip';
  document.body.appendChild(glossaryTooltip);

  function showGlossaryTooltip(el) {
    glossaryTooltip.textContent = el.dataset.def;
    const rect = el.getBoundingClientRect();
    glossaryTooltip.style.left = `${rect.left + window.scrollX}px`;
    glossaryTooltip.style.top = `${rect.bottom + window.scrollY + 6}px`;
    glossaryTooltip.classList.add('is-visible');
  }
  function hideGlossaryTooltip() {
    glossaryTooltip.classList.remove('is-visible');
  }

  document.querySelectorAll('.glossary-term').forEach((span) => {
    span.addEventListener('mouseenter', () => showGlossaryTooltip(span));
    span.addEventListener('mouseleave', hideGlossaryTooltip);
    span.addEventListener('focus', () => showGlossaryTooltip(span));
    span.addEventListener('blur', hideGlossaryTooltip);
  });
}