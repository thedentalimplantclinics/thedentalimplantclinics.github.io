// ------------------------------------------------------------
// Carousel plugin: one script, several layouts
//
// <div class="carousel carousel--slide" data-carousel="slide" aria-label="...">
//   <div class="carousel__track">
//     <div class="carousel__slide">...</div>
//     <div class="carousel__slide">...</div>
//   </div>
//   <button data-carousel-prev> <button data-carousel-next> <button data-carousel-toggle>
//   <div class="carousel__dots" data-carousel-dots></div>
//   <div class="carousel__thumbs" data-carousel-thumbs> one <button> per slide </div>
// </div>
//
// data-carousel     "slide"   one at a time, moves sideways (swipe works)
//                   "fade"    one at a time, cross-fades
//                   "feature" one large box, the others small (team section)
// data-autoplay     seconds per slide. Leave out for no autoplay. Always include the toggle button with it.
// data-autoplay-from  smallest screen width that autoplays, e.g. "1024"
// Buttons, dots and thumbs are all optional. data-carousel-go="2" on any button jumps to the third slide.
//
// From other scripts: element.carousel.next(), .prev(), .go(2), and the "carousel:change" event.
// ------------------------------------------------------------
(() => {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

  function setup(root) {
    const track = root.querySelector('.carousel__track');
    const slides = track ? [...track.children] : [];
    if (slides.length < 2) return;

    const effect = root.dataset.carousel || 'slide';
    const toggle = root.querySelector('[data-carousel-toggle]');
    const dots = root.querySelector('[data-carousel-dots]');
    const thumbs = root.querySelector('[data-carousel-thumbs]');
    const seconds = Number(root.dataset.autoplay) || 0;
    const wideEnough = window.matchMedia(`(min-width: ${Number(root.dataset.autoplayFrom) || 0}px)`);
    let active = 0;
    let held = false; // mouse over it, or keyboard focus inside
    let playing = seconds > 0 && !calm.matches;
    let timer;

    if (!root.hasAttribute('role')) root.setAttribute('role', 'group');
    root.setAttribute('aria-roledescription', 'carousel');
    if (dots) {
      slides.forEach((_, i) => {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.dataset.carouselGo = i;
        dot.setAttribute('aria-label', `Show ${i + 1} of ${slides.length}`);
        dots.append(dot);
      });
    }
    if (thumbs) [...thumbs.children].forEach((thumb, i) => { thumb.dataset.carouselGo = i; });

    // Marks the active slide, dot and thumbnail
    function mark() {
      slides.forEach((slide, i) => {
        slide.classList.toggle('is-active', i === active);
        if (effect !== 'feature') slide.inert = i !== active; // hidden slides cannot be tabbed into
      });
      [dots, thumbs].forEach((list) => {
        if (!list) return;
        [...list.children].forEach((button, i) => {
          if (i === active) button.setAttribute('aria-current', 'true');
          else button.removeAttribute('aria-current');
        });
      });
      if (thumbs) {
        const thumb = thumbs.children[active];
        if (thumb) thumbs.scrollTo({ left: thumb.offsetLeft - (thumbs.clientWidth - thumb.offsetWidth) / 2, behavior: calm.matches ? 'auto' : 'smooth' });
      }
    }

    const effects = {
      slide(animate) {
        track.scrollTo({ left: slides[active].offsetLeft - slides[0].offsetLeft, behavior: animate && !calm.matches ? 'smooth' : 'instant' });
      },
      fade() {}, // CSS does it, from .is-active
      feature(animate) {
        slides.forEach((slide, i) => {
          const position = (i - active + slides.length) % slides.length;
          slide.dataset.position = position;
          slide.style.setProperty('--position', position);
          if (animate && !calm.matches) slide.animate([{ opacity: position ? 0.2 : 0 }, { opacity: 1 }], { duration: 500, easing: 'ease-out' });
        });
      },
    };

    function go(n, animate = true) {
      const next = (n + slides.length) % slides.length;
      if (next === active && animate) return;
      active = next;
      mark();
      effects[effect](animate);
      schedule();
      root.dispatchEvent(new CustomEvent('carousel:change', { bubbles: true, detail: { index: active } }));
    }

    function schedule() {
      clearTimeout(timer);
      if (playing && !held && wideEnough.matches && !document.hidden) timer = setTimeout(() => go(active + 1), seconds * 1000);
    }

    function setPlaying(value) {
      playing = value;
      root.classList.toggle('is-paused', !playing);
      track.setAttribute('aria-live', playing ? 'off' : 'polite');
      if (toggle) toggle.setAttribute('aria-label', playing ? 'Pause the slideshow' : 'Play the slideshow');
      schedule();
    }

    root.addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button === toggle) { held = false; setPlaying(!playing); return; }
      if (button.getAttribute('command') === 'show-modal') { setPlaying(false); return; } // reading a popup
      const { carouselGo } = button.dataset;
      const target = button.hasAttribute('data-carousel-prev') ? active - 1
        : button.hasAttribute('data-carousel-next') ? active + 1
        : carouselGo !== undefined ? Number(carouselGo) : null;
      if (target === null) return;
      setPlaying(false); // the visitor has taken over
      go(target);
    });

    root.addEventListener('keydown', (event) => {
      if (effect === 'feature' || event.target.matches('input, textarea, select')) return;
      const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
      if (!step) return;
      event.preventDefault();
      setPlaying(false);
      go(active + step);
    });

    // Swipe. "slide" scrolls natively, so it only needs to know where the visitor stopped.
    if (effect === 'slide') {
      let settle;
      track.addEventListener('scroll', () => {
        clearTimeout(settle);
        settle = setTimeout(() => {
          const nearest = Math.round(track.scrollLeft / slides[0].offsetWidth);
          if (nearest === active || !slides[nearest]) return;
          active = nearest;
          mark();
          schedule();
          root.dispatchEvent(new CustomEvent('carousel:change', { bubbles: true, detail: { index: active } }));
        }, 120);
      }, { passive: true });
      track.addEventListener('pointerdown', () => setPlaying(false));
      window.addEventListener('resize', () => effects.slide(false));
    }
    if (effect === 'fade') {
      let startX = null;
      track.addEventListener('touchstart', (event) => { startX = event.touches[0].clientX; }, { passive: true });
      track.addEventListener('touchend', (event) => {
        const moved = startX === null ? 0 : event.changedTouches[0].clientX - startX;
        startX = null;
        if (Math.abs(moved) < 40) return;
        setPlaying(false);
        go(active + (moved < 0 ? 1 : -1));
      });
    }

    // Autoplay waits while someone is looking at or using it
    const hold = (value) => { held = value; schedule(); };
    root.addEventListener('mouseenter', () => hold(true));
    root.addEventListener('mouseleave', () => hold(false));
    root.addEventListener('focusin', (event) => { if (!toggle || !toggle.contains(event.target)) hold(true); });
    root.addEventListener('focusout', () => hold(false));
    document.addEventListener('visibilitychange', schedule);
    wideEnough.addEventListener('change', schedule);

    root.carousel = { go: (n) => go(n), next: () => go(active + 1), prev: () => go(active - 1) };
    root.classList.add('is-ready');
    setPlaying(playing);
    go(0, false);
  }

  document.querySelectorAll('[data-carousel]').forEach(setup);
})();
