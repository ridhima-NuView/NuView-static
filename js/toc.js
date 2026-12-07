/* Blog "Contents" card: marks the link of the section being read with aria-current="true"
   (styled in the markup to match Figma's active item). The first item is active by default. */
(function () {
  document.querySelectorAll('[data-toc]').forEach(function (toc) {
    var links = Array.prototype.slice.call(toc.querySelectorAll('a[href^="#"]'));
    var targets = links.map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); });
    if (!links.length || targets.indexOf(null) !== -1) return;

    function setActive(i) {
      links.forEach(function (a, j) {
        if (j === i) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
      });
    }

    // Active = the last heading that has passed a line 35% down the viewport.
    var ticking = false;
    function update() {
      ticking = false;
      var line = window.innerHeight * 0.35;
      var active = 0;
      targets.forEach(function (el, i) { if (el.getBoundingClientRect().top <= line) active = i; });
      // At the very bottom of the page, the last section is active even if its heading never reaches the line.
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) active = targets.length - 1;
      setActive(active);
    }
    function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    links.forEach(function (a, i) { a.addEventListener('click', function () { setActive(i); }); });
    update();
  });
})();
