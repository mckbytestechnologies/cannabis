/* js/accessibility.js — accessibility dialog + text scaling */
(() => {
  'use strict';
  const root = document.documentElement, key = 'cr-accessibility-v1';
  const defaults = { size: 100, contrast: 'normal', gray: false, links: false, spacing: false, motion: false };
  let state = { ...defaults };
  try { const saved = JSON.parse(localStorage.getItem(key) || '{}'); state = { ...defaults, ...saved }; } catch (e) {}
  state.size = Math.min(200, Math.max(100, Number(state.size) || 100));

  const dialog = document.createElement('dialog');
  dialog.className = 'cr-a11y-dialog';
  dialog.id = 'cr-accessibility-dialog';
  dialog.setAttribute('aria-labelledby', 'cr-a11y-title');
  dialog.innerHTML = `<div class="cr-head"><h2 id="cr-a11y-title">Accessibility settings</h2><button type="button" class="cr-close" data-close-a11y aria-label="Close accessibility settings">×</button></div><div class="cr-content"><p>Customize the appearance of this website.</p><p role="status" aria-live="polite" data-size-label></p><div class="cr-a11y-options"><button type="button" data-action="minus">A− Decrease text</button><button type="button" data-action="plus">A+ Increase text</button><button type="button" data-contrast="dark">High contrast</button><button type="button" data-contrast="light">Light contrast</button><button type="button" data-action="gray">Grayscale</button><button type="button" data-action="links">Highlight links</button><button type="button" data-action="spacing">Text spacing</button><button type="button" data-action="motion">Reduce motion</button></div><button type="button" data-action="reset">Reset all settings</button></div>`;

  const launch = document.getElementById('realm-accessibility-launch');
  launch.type = 'button';
  launch.className = 'cr-a11y-launch';
  launch.setAttribute('aria-label', 'Open accessibility settings');
  launch.setAttribute('aria-haspopup', 'dialog');
  launch.setAttribute('aria-controls', dialog.id);
  launch.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="4" r="2"/><path d="M4 8h16M12 7v7m0 0-5 8m5-8 5 8"/></svg>';
  document.body.append(dialog);

  document.querySelectorAll('a[href="#accessibility-statement"]').forEach(a => a.addEventListener('click', () => { document.getElementById('accessibility-statement').open = true; }));

  let opener;
  function open(e) { e.preventDefault(); opener = e.currentTarget; if (!dialog.open) dialog.showModal(); }
  launch.addEventListener('click', open);
  document.querySelectorAll('[data-cr-open]').forEach(b => b.addEventListener('click', open));
  dialog.querySelector('[data-close-a11y]').onclick = () => dialog.close();
  dialog.addEventListener('close', () => opener?.focus());

  const main = document.querySelector('main');
  if (main) {
    if (!main.id) main.id = 'main-content';
    main.tabIndex = -1;
    const skip = document.createElement('a');
    skip.className = 'cr-skip';
    skip.href = '#' + main.id;
    skip.textContent = 'Skip to main content';
    document.body.prepend(skip);
  }

  const original = new Map(); let frame;
  function scale() {
    for (const [el, old] of original) { if (!el.isConnected) { original.delete(el); continue; } el.style.setProperty('font-size', old.value, old.priority); }
    original.clear();
    if (state.size === 100) return;
    const nodes = [...document.body.querySelectorAll('*')].filter(el => el instanceof HTMLElement && !el.matches('script,style') && !el.closest('svg,.cr-a11y-dialog,.cr-a11y-launch'));
    const sizes = nodes.map(el => [el, parseFloat(getComputedStyle(el).fontSize)]);
    for (const [el, size] of sizes) {
      if (!Number.isFinite(size)) continue;
      original.set(el, { value: el.style.getPropertyValue('font-size'), priority: el.style.getPropertyPriority('font-size') });
      el.style.setProperty('font-size', size * state.size / 100 + 'px', 'important');
    }
  }
  function queue() { cancelAnimationFrame(frame); frame = requestAnimationFrame(scale); }
  function apply() {
    root.classList.toggle('cr-large', state.size > 100);
    root.classList.toggle('cr-dark', state.contrast === 'dark');
    root.classList.toggle('cr-light', state.contrast === 'light');
    root.classList.toggle('cr-gray', !!state.gray);
    for (const k of ['links', 'spacing', 'motion']) root.classList.toggle(k === 'links' ? 'cr-links-on' : 'cr-' + k, !!state[k]);
    dialog.querySelector('[data-size-label]').textContent = 'Text size: ' + state.size + '%';
    dialog.querySelectorAll('[data-contrast]').forEach(b => b.setAttribute('aria-pressed', String(state.contrast === b.dataset.contrast)));
    for (const k of ['gray', 'links', 'spacing', 'motion']) dialog.querySelector('[data-action=' + k + ']').setAttribute('aria-pressed', String(!!state[k]));
    dialog.querySelector('[data-action=minus]').disabled = state.size <= 100;
    dialog.querySelector('[data-action=plus]').disabled = state.size >= 200;
    if (state.motion) document.querySelectorAll('video').forEach(v => v.pause());
    try { localStorage.setItem(key, JSON.stringify(state)); } catch (e) {}
    queue();
  }
  dialog.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const a = b.dataset.action, c = b.dataset.contrast;
    if (c) state.contrast = state.contrast === c ? 'normal' : c;
    else if (a === 'plus') state.size = Math.min(200, state.size + 25);
    else if (a === 'minus') state.size = Math.max(100, state.size - 25);
    else if (a === 'reset') state = { ...defaults };
    else if (['gray', 'links', 'spacing', 'motion'].includes(a)) state[a] = !state[a];
    else return;
    apply();
  });
  new MutationObserver(() => {
    if (state.size > 100) queue();
    if (state.motion) document.querySelectorAll('video[autoplay]').forEach(v => v.pause());
  }).observe(document.body, { childList: true, subtree: true });
  window.addEventListener('resize', queue);
  document.querySelectorAll('[data-cr-year]').forEach(el => el.textContent = new Date().getFullYear());
  apply();
})();