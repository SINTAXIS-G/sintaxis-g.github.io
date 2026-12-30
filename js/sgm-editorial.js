/* Product page navigation and disclosure behavior. */
(() => {
  const toggle = document.getElementById('toc-toggle');
  const menu = document.getElementById('toc-menu');
  if (!toggle || !menu) return;
  const closeMenu = () => {
    menu.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
  };
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.classList.contains('is-open')) {
      closeMenu();
      toggle.focus();
    }
  });
  // Shader Studio initially measures its canvas while its disclosure is closed.
  // Recompute once it is exposed; the existing studio owns the resize handler.
  document.querySelectorAll('.sgm-editorial-drawer').forEach(drawer => {
    if (!drawer.querySelector('canvas')) return;
    drawer.addEventListener('toggle', () => {
      if (drawer.open) requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
    });
  });
  const nav = document.querySelector('.sgm-editorial-nav .sgm-quick-nav');
  if (nav && 'IntersectionObserver' in window) {
    const links = [...nav.querySelectorAll('a[href^="#"]')];
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        for (const link of links) {
          if (link.hash === '#' + entry.target.id) link.setAttribute('aria-current', 'location');
          else link.removeAttribute('aria-current');
        }
      }
    }, { rootMargin: '-15% 0px -65% 0px' });
    links.forEach(link => {
      const target = document.getElementById(link.hash.slice(1));
      if (target) observer.observe(target);
    });
  }
})();
