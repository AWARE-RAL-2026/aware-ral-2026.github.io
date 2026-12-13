(function () {
  'use strict';
  const stage = document.querySelector('#showcase');
  const toggle = stage.querySelector('.toggle');
  const links = Array.from(document.querySelectorAll('#menu a'));
  const sections = links.map(link => document.querySelector(link.hash));
  // Keep the active section in view beneath the fixed-height navigation.
  let queued = false;
  function markSection() {
    queued = false;
    let current = -1;
    sections.forEach((el, i) => {
      if (el.getBoundingClientRect().top <= 108) current = i;
    });
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 3)
      current = links.length - 1;
    links.forEach((link, i) => {
      if (i === current) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }
  function scheduleMark() {
    if (!queued) {
      queued = true;
      requestAnimationFrame(markSection);
    }
  }
  window.addEventListener('scroll', scheduleMark, {passive:true});
  window.addEventListener('resize', scheduleMark);
  markSection();

  Array.from(stage.querySelectorAll('video')).forEach(video => {
    video.addEventListener('click', () => toggle.click());
  });
  // Start the silent teaser once, only when it is visible and playback is welcome.
  if (!('IntersectionObserver' in window) ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      (navigator.connection && navigator.connection.saveData)) return;
  const preview = new IntersectionObserver(entries => {
    if (entries[0].intersectionRatio >= 0.4 && !document.hidden) {
      preview.disconnect();
      if (!stage.classList.contains('is-playing') && document.querySelector('#viewer').hidden)
        toggle.click();
    }
  }, {threshold:0.4});
  preview.observe(stage.querySelector('.teaser-media'));
  ['click', 'input'].forEach(event => stage.addEventListener(event, () => preview.disconnect()));
}());
