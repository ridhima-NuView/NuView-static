// The only script on the site: the looping card sliders, the accreditation logo slider and click-to-play videos.
// Without it the sliders still work as plain swipe/scroll rows (their HTML uses scroll-snap).

// Seamless carousels. Each row gets a copy of its items before and after the real ones and
// is moved with a CSS transform. When a move ends on a copy, the row is reset (without
// animation) to the identical real item, so the loop never shows a seam, rewind or end.
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
// assets/ folder, found from this script's own URL so pages in subfolders (e.g. insurance/) work too
const ASSETS = (document.currentScript ? document.currentScript.src.replace(/js\/sliders\.js(?:[?#].*)?$/, '') : '') + 'assets/';
const SPEED = 600, EASE = 'cubic-bezier(0.4, 0, 0.2, 1)';
const makeCarousel = (viewport, row, onChange) => {
  const items = [...row.children];
  const n = items.length;
  const cloneOf = el => {
    const c = el.cloneNode(true);
    c.setAttribute('aria-hidden', 'true');
    c.inert = true;
    c.querySelectorAll('[id]').forEach(x => x.removeAttribute('id'));
    return c;
  };
  items.forEach(el => row.appendChild(cloneOf(el)));
  [...items].reverse().forEach(el => row.insertBefore(cloneOf(el), row.firstChild));
  row.querySelectorAll('img').forEach(img => img.loading = 'eager'); // no blank copies
  [viewport, row].forEach(el => el.classList.remove('overflow-x-auto', 'snap-x', 'snap-mandatory', 'scroll-smooth'));
  row.style.overflow = 'visible';
  viewport.style.overflow = 'hidden';
  viewport.style.touchAction = 'pan-y';
  row.style.willChange = 'transform';

  const kids = row.children;
  const offset = i => kids[i].getBoundingClientRect().left - kids[0].getBoundingClientRect().left;
  const visible = () => Math.max(1, Math.round(viewport.clientWidth / (offset(1) - offset(0))));
  let idx = n, moving = false, settleT;
  const apply = (x, animate) => {
    row.style.transition = animate && !reduceMotion ? `transform ${SPEED}ms ${EASE}` : 'none';
    row.style.transform = `translate3d(${-x}px,0,0)`;
  };
  const real = () => ((idx - n) % n + n) % n;
  const settle = () => {
    clearTimeout(settleT);
    moving = false;
    if (idx >= 2 * n || idx < n) idx = n + real();
    apply(offset(idx), false);
    row.offsetWidth; // commit the reset before any next animation
  };
  row.addEventListener('transitionend', e => { if (e.target === row && e.propertyName === 'transform') settle(); });
  const go = (to, animate = true) => {
    // keep the row filled: never run past the copies on either side
    to = Math.max(0, Math.min(3 * n - visible(), to));
    idx = to;
    moving = animate && !reduceMotion;
    apply(offset(idx), animate);
    clearTimeout(settleT);
    if (!moving) settle();
    else settleT = setTimeout(settle, SPEED + 80); // fallback if transitionend never fires
    onChange && onChange(real());
  };

  // Drag / swipe
  let startX = 0, startY = 0, base = 0, dx = 0, dragging = false, decided = false, horizontal = false;
  viewport.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    // pick up from wherever the row is on screen, even mid-animation
    base = -new DOMMatrix(getComputedStyle(row).transform).m41;
    dragging = true; decided = false; horizontal = false; dx = 0;
    startX = e.clientX; startY = e.clientY;
  });
  viewport.addEventListener('pointermove', e => {
    if (!dragging) return;
    const mx = e.clientX - startX, my = e.clientY - startY;
    if (!decided && Math.hypot(mx, my) > 6) {
      decided = true; horizontal = Math.abs(mx) > Math.abs(my);
      if (horizontal) viewport.setPointerCapture(e.pointerId); else dragging = false;
    }
    if (horizontal) { dx = mx; moving = false; apply(base - dx, false); }
  });
  const endDrag = () => {
    if (!dragging) return;
    dragging = false;
    if (!horizontal) return;
    const step = offset(1) - offset(0);
    let target = Math.round((base - dx) / step);
    if (target === Math.round(base / step) && Math.abs(dx) > 40) target += dx < 0 ? 1 : -1; // a short flick still moves one
    go(target);
  };
  viewport.addEventListener('pointerup', endDrag);
  viewport.addEventListener('pointercancel', endDrag);
  // a drag should not also click a link or button inside a card
  viewport.addEventListener('click', e => { if (Math.abs(dx) > 6) { e.preventDefault(); e.stopPropagation(); dx = 0; } }, true);
  viewport.addEventListener('dragstart', e => e.preventDefault());
  // keyboard focus on an off-screen card brings that card into view
  viewport.addEventListener('scroll', () => { viewport.scrollLeft = 0; });
  viewport.addEventListener('focusin', e => {
    const i = [...kids].findIndex(k => k.contains(e.target));
    if (i >= 0 && (i < idx || i >= idx + visible())) go(i);
  });
  // re-align whenever sizes change (window resize, fonts, Tailwind styles arriving late)
  const realign = () => { if (!dragging && !moving) apply(offset(idx), false); };
  const ro = new ResizeObserver(realign);
  ro.observe(viewport); ro.observe(items[0]);
  window.addEventListener('load', realign);
  go(n, false);
  return { next: () => go(idx + 1), prev: () => go(idx - 1), to: i => go(n + i), count: n };
};

// Card sliders (recovery paths, gallery, testimonials): arrows move one card.
document.querySelectorAll('[data-slider]').forEach(slider => {
  const track = slider.querySelector('[data-track]');
  const carousel = makeCarousel(track, track.querySelector('[data-card]').parentElement);
  slider.querySelector('[data-prev]').addEventListener('click', carousel.prev);
  slider.querySelector('[data-next]').addEventListener('click', carousel.next);
});

// Mobile-only card sliders: below sm the cards are a native scroll-snap row (swipe works without JS);
// the arrows scroll one card and wrap around at either end. From sm up the row is a grid and the arrows are hidden.
document.querySelectorAll('[data-mobile-slider]').forEach(slider => {
  const track = slider.querySelector('[data-track]');
  const step = () => { const c = track.children; return c.length > 1 ? c[1].offsetLeft - c[0].offsetLeft : track.clientWidth; };
  const max = () => track.scrollWidth - track.clientWidth;
  const to = left => track.scrollTo({ left, behavior: reduceMotion ? 'auto' : 'smooth' });
  slider.querySelector('[data-prev]').addEventListener('click', () => to(track.scrollLeft <= 2 ? max() : track.scrollLeft - step()));
  slider.querySelector('[data-next]').addEventListener('click', () => to(track.scrollLeft >= max() - 2 ? 0 : track.scrollLeft + step()));
});

// Accreditation logo slider: seamless, one dot per logo, auto-advances one logo at a time,
// pauses on hover/touch/focus.
document.querySelectorAll('[data-logo-slider]').forEach(slider => {
  const dots = slider.parentElement.querySelector('[data-dots]');
  let carousel, paused = false;
  const render = (active) => {
    dots.innerHTML = '';
    for (let i = 0; i < carousel.count; i++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-label', `Show logo ${i + 1}`);
      b.className = i === active ? 'h-2 w-[72px] rounded-full bg-[#212321] transition-all duration-300' : 'size-2 transition-all duration-300';
      if (i !== active) b.innerHTML = `<img src="${ASSETS}dot-grey.svg" alt="" class="size-2" />`;
      b.addEventListener('click', () => carousel.to(i));
      dots.appendChild(b);
    }
  };
  carousel = makeCarousel(slider, slider.querySelector('[data-track]'), i => carousel && render(i));
  render(0);
  ['mouseenter', 'touchstart', 'focusin'].forEach(ev => slider.addEventListener(ev, () => paused = true, { passive: true }));
  ['mouseleave', 'touchend', 'focusout'].forEach(ev => slider.addEventListener(ev, () => paused = false, { passive: true }));
  if (!reduceMotion) setInterval(() => { if (!paused && !document.hidden) carousel.next(); }, 2500);
});

// Blog search: filters the post cards on the page as you type (or on submit) by title and date.
// Without JavaScript the form submits to the live blog's search instead.
document.querySelectorAll('[data-blog]').forEach(blog => {
  const form = blog.querySelector('[data-blog-search]');
  const input = form && form.querySelector('input');
  const posts = [...blog.querySelectorAll('[data-post]')];
  const empty = blog.querySelector('[data-blog-empty]');
  const more = blog.querySelector('[data-blog-more]');
  if (!input) return;
  const filter = () => {
    const q = input.value.trim().toLowerCase();
    let shown = 0;
    posts.forEach(p => { const hit = !q || p.textContent.toLowerCase().includes(q); p.style.display = hit ? '' : 'none'; if (hit) shown++; });
    if (empty) empty.classList.toggle('hidden', shown > 0);
    if (more) more.parentElement.style.display = q ? 'none' : '';
  };
  input.addEventListener('input', filter);
  form.addEventListener('submit', e => { e.preventDefault(); filter(); });
});

// Load more: a [data-load-more] button reveals the hidden [data-more-item] cards in its
// [data-more] block, then removes itself. Without JavaScript it is a plain link.
document.querySelectorAll('[data-more]').forEach(box => {
  const btn = box.querySelector('[data-load-more]');
  if (!btn) return;
  btn.addEventListener('click', e => {
    e.preventDefault();
    const items = box.querySelectorAll('[data-more-item]');
    items.forEach(c => c.classList.remove('hidden'));
    btn.parentElement.remove();
    if (items[0]) items[0].focus();
  });
});

// Click-to-play video: a [data-video] box shows its thumbnail until its [data-play] button is
// clicked, then the video plays inside the same frame.
//   data-video-src="assets/x.mp4" -> the site's own video file (plays anywhere, even offline)
//   data-video="<YouTube ID>"     -> YouTube player; also the fallback if the file is missing.
// YouTube blocks its player on pages opened straight from disk (file://, "Error 153").
document.querySelectorAll('[data-video]').forEach(box => {
  const btn = box.querySelector('[data-play]');
  if (!btn) return;
  const id = encodeURIComponent(box.dataset.video || '');
  const file = box.dataset.videoSrc;
  const label = btn.getAttribute('aria-label') || 'Video';

  function playYouTube() {
    if (!id) return;
    const iframe = document.createElement('iframe');
    iframe.src = 'https://www.youtube.com/embed/' + id + '?autoplay=1&rel=0&playsinline=1';
    iframe.title = label;
    iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    iframe.allowFullscreen = true;
    iframe.className = 'absolute inset-0 size-full border-0';
    box.appendChild(iframe);
    iframe.focus();
  }

  btn.addEventListener('click', () => {
    btn.remove();
    if (!file) return playYouTube();
    const video = document.createElement('video');
    video.src = file;
    video.controls = true;
    video.autoplay = true;
    video.playsInline = true;
    video.setAttribute('aria-label', label);
    video.className = 'absolute inset-0 size-full bg-black object-contain';
    video.addEventListener('error', () => { video.remove(); playYouTube(); }, { once: true });
    box.appendChild(video);
    video.play().catch(() => {});
    video.focus();
  });
});
