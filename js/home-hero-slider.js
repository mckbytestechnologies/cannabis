/* js/home-hero-slider.js — hero banner carousel */
(function () {
  'use strict';
  const banners = [
    { src: 'assest/hero.png', alt: 'Cannabis Realm homepage banner' },
    { src: 'assest/rockland.avif', alt: 'Rockland store banner' },
    { src: 'assest/white-plains.avif', alt: 'White Plains store banner' },
    { src: 'assest/queens.avif', alt: 'Queens store banner' }
  ];
  const hero = document.getElementById('hero'), host = document.getElementById('homeHeroSlides');
  const pause = hero.querySelector('.home-hero-pause');
  const prev = hero.querySelector('.home-hero-prev'), next = hero.querySelector('.home-hero-next'), controls = hero.querySelector('.home-hero-controls');
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  let slides = [], index = 0, timer = 0, paused = false, hover = false, focus = false, visible = true, touch = null;

  function reduced() { return media.matches || document.documentElement.classList.contains('cr-motion'); }
  function schedule() {
    clearInterval(timer); timer = 0;
    if (!paused && !hover && !focus && visible && !document.hidden && !reduced() && slides.length > 1) timer = setInterval(() => show(index + 1), 5000);
    pause.textContent = paused || reduced() ? '▶' : 'Ⅱ';
    pause.setAttribute('aria-label', paused || reduced() ? 'Play slideshow' : 'Pause slideshow');
    pause.disabled = reduced();
  }
  function show(n) {
    if (!slides.length) return;
    index = (n + slides.length) % slides.length;
    slides.forEach((im, i) => { im.classList.toggle('active', i === index); im.setAttribute('aria-hidden', String(i !== index)); });
  }
  function fit(w, h) { if (!w || !h) return; const r = Math.min(4, Math.max(1.2, w / h)).toFixed(4); if (hero.style.getPropertyValue('--hero-ar') !== r) hero.style.setProperty('--hero-ar', r); }
  function setup(items) {
    host.replaceChildren(); slides = [];
    items.forEach((b, i) => {
      const im = document.createElement('img');
      im.className = 'home-hero-slide';
      im.alt = b.alt; im.draggable = false;
      if (i === 0) im.addEventListener('load', () => fit(im.naturalWidth, im.naturalHeight));
      im.src = b.src;
      host.append(im); slides.push(im);
      if (i === 0 && im.complete) fit(im.naturalWidth, im.naturalHeight);
    });
    prev.hidden = next.hidden = controls.hidden = slides.length < 2;
    show(0); schedule();
  }
  setup(banners.slice(0, 1));
  function load(list) {
    return Promise.all(list.map(b => new Promise(resolve => {
      const img = new Image();
      img.onload = () => resolve(b);
      img.onerror = () => resolve(null);
      img.src = b.src;
    }))).then(items => { const valid = items.filter(Boolean); if (valid.length) { setup(valid); return true; } return false; });
  }
  load(banners);
  window.HeroSlider = { set: function (list) { return list && list.length ? load(list) : Promise.resolve(false); } };
  prev.onclick = () => { show(index - 1); schedule(); };
  next.onclick = () => { show(index + 1); schedule(); };
  pause.onclick = () => { paused = !paused; schedule(); };
  hero.addEventListener('mouseenter', () => { hover = true; schedule(); });
  hero.addEventListener('mouseleave', () => { hover = false; schedule(); });
  hero.addEventListener('focusin', () => { focus = true; paused = true; schedule(); });
  hero.addEventListener('focusout', e => { if (!hero.contains(e.relatedTarget)) { focus = false; schedule(); } });
  hero.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); show(index + (e.key === 'ArrowRight' ? 1 : -1)); schedule(); } });
  hero.addEventListener('touchstart', e => { touch = e.target.closest('button') ? null : [e.touches[0].clientX, e.touches[0].clientY]; }, { passive: true });
  hero.addEventListener('touchend', e => {
    if (!touch) return;
    const dx = e.changedTouches[0].clientX - touch[0], dy = e.changedTouches[0].clientY - touch[1]; touch = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) { show(index + (dx < 0 ? 1 : -1)); schedule(); }
  }, { passive: true });
  hero.addEventListener('touchcancel', () => { touch = null; });
  document.addEventListener('visibilitychange', schedule);
  media.addEventListener('change', schedule);
  new MutationObserver(schedule).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  if ('IntersectionObserver' in window) new IntersectionObserver(entries => { visible = entries[0].isIntersecting; schedule(); }).observe(hero);
})();