/* ============================================================================
 * SINTAXIS G MUSIC — Comunidad (Giscus bajo demanda) + Comentarios privados
 * - Cero llamadas externas hasta que el visitante hace clic en "Cargar".
 * - Lee ?v=&android=&model=&skin= enviados de forma transparente desde la app.
 * ============================================================================ */
(function () {
  'use strict';

  var giscusLoaded = false;

  function loadGiscus(btn) {
    if (giscusLoaded) return;
    var mount = document.getElementById('sgm-giscus-mount');
    var gate = document.getElementById('sgm-giscus-gate');
    if (!mount) return;

    giscusLoaded = true;
    var lang = btn.getAttribute('data-lang') || 'es';
    var script = document.createElement('script');
    script.src = 'https://giscus.app/client.js';
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.setAttribute('data-repo', 'SINTAXIS-G/sintaxis-g.github.io');
    script.setAttribute('data-repo-id', 'R_kgDOUNra2g');
    script.setAttribute('data-category', 'General');
    script.setAttribute('data-category-id', 'DIC_kwDOUNra2s4DOn5b');
    script.setAttribute('data-mapping', 'specific');
    script.setAttribute('data-term', 'Sintaxis G Music — Comunidad');
    script.setAttribute('data-strict', '0');
    script.setAttribute('data-reactions-enabled', '1');
    script.setAttribute('data-emit-metadata', '0');
    script.setAttribute('data-input-position', 'top');
    script.setAttribute('data-theme', 'transparent_dark');
    script.setAttribute('data-lang', lang);
    script.setAttribute('data-loading', 'lazy');

    mount.innerHTML = '';
    mount.appendChild(script);
    if (gate) gate.hidden = true;
  }

  var loadBtn = document.getElementById('sgm-load-giscus');
  if (loadBtn) {
    loadBtn.addEventListener('click', function () {
      loadGiscus(loadBtn);
    });
  }

  // --------------------------------------------------------------------------
  // Formulario privado (sin cuenta de GitHub) con lectura transparente de query
  // --------------------------------------------------------------------------
  var form = document.getElementById('sgm-feedback-form');
  if (!form) return;

  var isEn = (document.documentElement.lang || '').toLowerCase().indexOf('en') === 0;
  var typeInput = document.getElementById('sgm-fb-type');
  var typeBtns = Array.prototype.slice.call(form.querySelectorAll('.sgm-fb-type-btn'));
  typeBtns.forEach(function (b) {
    b.addEventListener('click', function () {
      typeBtns.forEach(function (x) {
        x.setAttribute('aria-pressed', x === b ? 'true' : 'false');
      });
      if (typeInput) typeInput.value = b.getAttribute('data-type') || 'Opinión';
    });
  });

  // Leer contexto opcional transparente de la URL (?v=...&android=...&model=...&skin=...)
  var params = new URLSearchParams(window.location.search);
  var techParts = [];
  if (params.get('v')) techParts.push('App v' + params.get('v'));
  if (params.get('android')) techParts.push('Android ' + params.get('android'));
  if (params.get('model')) techParts.push(params.get('model'));
  if (params.get('skin')) techParts.push('Skin: ' + params.get('skin'));

  var techSummary = techParts.join(' · ');
  var techWrap = document.getElementById('sgm-fb-tech-wrap');
  var techPreview = document.getElementById('sgm-fb-tech-preview');
  var techCheckbox = document.getElementById('sgm-fb-include-tech');
  if (techSummary && techWrap && techPreview) {
    techPreview.textContent = techSummary;
    techWrap.hidden = false;
  }

  var statusEl = document.getElementById('sgm-fb-status');
  var submitBtn = document.getElementById('sgm-fb-submit');

  function showStatus(msg, isError) {
    if (!statusEl) return;
    statusEl.textContent = msg;
    statusEl.hidden = false;
    statusEl.classList.toggle('is-error', !!isError);
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();

    // Antispam honeypot
    var honey = form.querySelector('input[name="_honey"]');
    if (honey && honey.value) return;

    var msgEl = document.getElementById('sgm-fb-message');
    var contactEl = document.getElementById('sgm-fb-contact');
    var message = msgEl ? msgEl.value.trim() : '';
    if (message.length < 4) {
      showStatus(
        isEn
          ? 'Please write a short message before sending.'
          : 'Por favor escribe un breve mensaje antes de enviar.',
        true
      );
      if (msgEl) msgEl.focus();
      return;
    }

    var category = typeInput ? typeInput.value : (isEn ? 'Feedback' : 'Opinión');
    var contact = contactEl ? contactEl.value.trim() : '';
    var includeTech = !!(techSummary && techCheckbox && techCheckbox.checked);

    var endpoint = (form.getAttribute('data-form-endpoint') || '').trim();
    if (endpoint) {
      if (submitBtn) submitBtn.disabled = true;
      var payload = {
        access_key: form.getAttribute('data-access-key') || undefined,
        subject: '[Sintaxis G Music · ' + category + ']',
        category: category,
        message: message,
        contact: contact || 'Anónimo',
        device_context: includeTech ? techSummary : 'No incluido'
      };
      fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload)
      })
        .then(function (res) {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          form.reset();
          showStatus(
            isEn
              ? 'Thank you! Your message was sent directly to the developer.'
              : '¡Gracias! Tu mensaje se envió directamente al desarrollador.',
            false
          );
        })
        .catch(function () {
          showStatus(
            isEn
              ? 'Could not send right now. You can also post publicly in GitHub Discussions.'
              : 'No se pudo enviar en este momento. También puedes participar en GitHub Discussions.',
            true
          );
        })
        .finally(function () {
          if (submitBtn) submitBtn.disabled = false;
        });
      return;
    }

    // Modo listo-para-usar sin endpoint externo todavía: copia el reporte estructurado y abre el canal elegido
    var bodyLines = [
      '[' + category + '] Sintaxis G Music',
      '',
      message
    ];
    if (includeTech) {
      bodyLines.push('', 'Contexto técnico: ' + techSummary);
    }
    if (contact) {
      bodyLines.push('Contacto opcional: ' + contact);
    }
    var fullText = bodyLines.join('\n');

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(fullText).catch(function () {});
    }

    var discUrl =
      'https://github.com/SINTAXIS-G/sintaxis-g.github.io/discussions/new?category=general&title=' +
      encodeURIComponent('[' + category + '] Comentario sobre Sintaxis G Music') +
      '&body=' +
      encodeURIComponent(fullText);

    showStatus(
      isEn
        ? 'Message formatted & copied! Opening GitHub Discussions (or paste it directly on LinkedIn / your preferred channel).'
        : '¡Mensaje formateado y copiado! Abriendo el canal de comentarios (también puedes pegarlo directo en LinkedIn si no usas GitHub).',
      false
    );
    window.open(discUrl, '_blank', 'noopener');
  });
})();
