/* Scroll effects for the home page (and any page that opts in). No library.
 *
 * Opt in with classes:
 *   .fx-up              fades and rises into place the first time it comes into view
 *   [data-fx-group]     each child does the same, one after another
 *   .fx-scene           a tall section whose .fx-stage stays in place while its .fx-step blocks scroll past;
 *                       the step in the middle of the screen sets data-step on the scene (CSS swaps the screens)
 *                       and --fx-p (0 to 1, progress through the scene) for gentle turning and scaling
 *   [data-fx-speed]     moves a little slower than the page (parallax), e.g. data-fx-speed=".15"
 *
 * With "reduce motion" on, nothing moves: everything is shown at once and the scene still changes screen.
 */
(function () {
  'use strict';
  const root = document.documentElement, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.classList.add(still ? 'fx-still' : 'fx-on');

  // 1. Fade up, once
  const ups = [...document.querySelectorAll('.fx-up')];
  document.querySelectorAll('[data-fx-group]').forEach(g => [...g.children].forEach((c, i) => {
    c.classList.add('fx-up'); c.style.setProperty('--fx-d', Math.min(i, 6) * 70 + 'ms'); ups.push(c);
  }));
  if (!still && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(list => list.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('fx-in'); io.unobserve(e.target); }
    }), {rootMargin: '0px 0px -8% 0px', threshold: .12});
    ups.forEach(el => io.observe(el));
  } else ups.forEach(el => el.classList.add('fx-in'));

  // 2. Scenes and parallax, worked out once per frame while scrolling
  const scenes = [...document.querySelectorAll('.fx-scene')], slow = still ? [] : [...document.querySelectorAll('[data-fx-speed]')];
  const narrow = matchMedia('(max-width: 800px)');
  let ticking = false;
  function frame() {
    ticking = false;
    const vh = innerHeight;
    scenes.forEach(s => {
      const r = s.getBoundingClientRect(), steps = s.querySelectorAll('.fx-step');
      const p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - vh)));
      s.style.setProperty('--fx-p', p.toFixed(3));
      let on = 0;
      // On phones the stage sits above the text, so a step counts once its heading is in the lower part of the screen
      const line = narrow.matches ? vh * .82 : vh * .6;
      steps.forEach((st, i) => { const b = st.getBoundingClientRect(); if (b.top < line) on = i; });
      if (s.dataset.step !== String(on)) {
        s.dataset.step = on;
        steps.forEach((st, i) => st.classList.toggle('is-on', i === on));
      }
    });
    slow.forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) return;
      el.style.transform = `translate3d(0, ${(-(r.top + r.height / 2 - vh / 2) * parseFloat(el.dataset.fxSpeed || .1)).toFixed(1)}px, 0)`;
    });
  }
  const ask = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
  if (scenes.length || slow.length) {
    addEventListener('scroll', ask, {passive: true}); addEventListener('resize', ask); frame();
  }
  // A tap on a step's dot jumps to that step
  scenes.forEach(s => s.querySelectorAll('[data-fx-go]').forEach(b => b.addEventListener('click', () => {
    const st = s.querySelectorAll('.fx-step')[+b.dataset.fxGo];
    if (st) st.scrollIntoView({behavior: still ? 'auto' : 'smooth', block: 'center'});
  })));
})();
