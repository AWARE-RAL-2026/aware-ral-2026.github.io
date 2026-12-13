/* AWARE project pages. All source paths are relative to the HTML page. */
(function () {
  'use strict';
  const one = (selector, root) => (root || document).querySelector(selector);
  const all = (selector, root) => Array.from((root || document).querySelectorAll(selector));
  const action = (root, key) => one('[data-action="' + key + '"]', root);
  const on = (el, type, fn) => el.addEventListener(type, fn);
  const pad = n => n < 10 ? '0' + n : String(n);
  const press = (items, current) => items.forEach(el => el.setAttribute('aria-pressed', String(el === current)));
  const clips = all('.clip');
  const findClip = id => clips.find(clip => clip.dataset.id === id);
  const nav = one('.nav');
  const menu = one('.mobile');
  const viewer = one('#viewer');
  const stage = one('#showcase');
  const stopPlayers = [];
  let activeClip = null;

  function setMenu(open) {
    nav.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', String(open));
  }
  on(menu, 'click', () => setMenu(!nav.classList.contains('open')));
  on(document, 'click', e => {
    if (!menu.contains(e.target)) setMenu(false);
  });

  // Keep the source value in the document so it can also be copied manually.
  const copy = one('#copy-citation');
  const code = one('#bibtex-code');
  let resetCopy;
  function manualCopy() {
    const range = document.createRange();
    const selection = window.getSelection();
    range.selectNodeContents(code);
    selection.removeAllRanges();
    selection.addRange(range);
    try {
      if (document.execCommand('copy')) {
        selection.removeAllRanges();
        return true;
      }
    } catch (err) { /* The selection is available even without clipboard access. */ }
    return false;
  }
  function copyReport(ok) {
    const label = one('span', copy);
    label.textContent = ok ? 'Copied!' : 'Text selected';
    clearTimeout(resetCopy);
    resetCopy = setTimeout(() => { label.textContent = 'Copy BibTeX'; }, 2600);
  }
  on(copy, 'click', () => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code.textContent).then(() => copyReport(true), () => copyReport(manualCopy()));
    } else copyReport(manualCopy());
  });

  const bars = all('.bar');
  bars.forEach(bar => on(bar, 'click', () => {
    press(bars, bar);
    one('#ci').textContent = bar.dataset.ci + '%';
    one('#distance').textContent = bar.dataset.dist + ' m';
  }));

  const filters = all('.filters button');
  const more = one('.more');
  let matching = clips;
  let expanded = false;
  function updateLibrary() {
    restorePreview();
    clips.forEach(c => { c.hidden = true; });
    matching.forEach((c, i) => { c.hidden = Boolean(more) && !expanded && i >= 6; });
    if (!more) return;
    more.hidden = matching.length <= 6;
    more.textContent = expanded ? 'Show fewer videos' : 'Show all ' + matching.length + ' videos';
  }
  filters.forEach(btn => on(btn, 'click', () => {
    const filter = btn.dataset.filter;
    matching = clips.filter(c => filter === 'all' || c.dataset.tags.split(' ').indexOf(filter) !== -1);
    press(filters, btn);
    expanded = filter !== 'all';
    updateLibrary();
  }));
  if (more) on(more, 'click', () => {
    expanded = !expanded;
    updateLibrary();
    if (!expanded) one('.archive').scrollIntoView();
    else matching[6].focus();
  });
  if (more || filters.length) updateLibrary();

  // The viewer is reserved for figures and the teaser's explicit expand controls.
  const screen = one('.viewer-screen');
  const closeButton = action(viewer, 'close');
  const zoom = one('#zoom');
  const slow = one('#slow');
  const original = one('#original');
  let sequence = [];
  let index = 0;
  let opener = null;
  let modalRate = 1;
  const nextSpeed = s => s === 1 ? 0.5 : s === 0.5 ? 0.25 : 1;
  function releaseVideo(v) {
    v.pause();
    v.removeAttribute('src');
    v.load();
  }
  function clearScreen() {
    const v = one('video', screen);
    if (v) releaseVideo(v);
    screen.innerHTML = '';
    screen.classList.remove('zoomed');
    screen.scrollTop = screen.scrollLeft = 0;
  }
  function tryPlay(v, failed) {
    const request = v.play();
    if (request && request.catch) request.catch(err => {
      if (err.name !== 'AbortError' && failed) failed();
    });
  }
  function mountVideo(item, frame) {
    const v = document.createElement('video');
    const cruise = item.matches('.clip[href*="/cruise-evade/"]');
    v.controls = !cruise && !document.body.classList.contains('publication');
    v.loop = v.muted = true;
    v.setAttribute('playsinline', '');
    v.setAttribute('aria-label', item.dataset.name);
    const cover = one('img', item);
    v.poster = cover.currentSrc || cover.src;
    v.src = item.href;
    frame.appendChild(v);
    if (!v.controls) window.setupVideoControls(v, cruise);
    return v;
  }
  function restorePreview() {
    if (!activeClip) return;
    const {card, item, video} = activeClip;
    activeClip = null;
    releaseVideo(video);
    card.parentNode.replaceChild(item, card);
  }
  function playInline(item) {
    stopPlayers.forEach(fn => fn());
    restorePreview();
    // Replace the link in its grid cell so native controls aren't inside a link.
    const card = document.createElement('div');
    card.className = 'clip inline-clip';
    card.dataset.id = item.dataset.id;
    const frame = document.createElement('div');
    frame.className = 'shot';
    card.appendChild(frame);
    all('.clip-name, .clip-group', item).forEach(label => card.appendChild(label.cloneNode(true)));
    const focused = document.activeElement === item;
    item.parentNode.replaceChild(card, item);
    const video = mountVideo(item, frame);
    activeClip = {card, item, video};
    const speedButton = document.createElement('button');
    speedButton.type = 'button';
    speedButton.className = 'inline-speed';
    speedButton.setAttribute('aria-label', 'Change playback speed');
    speedButton.textContent = '1×';
    on(speedButton, 'click', () => { video.playbackRate = nextSpeed(video.playbackRate); });
    on(video, 'ratechange', () => { speedButton.textContent = video.playbackRate + '×'; });
    frame.appendChild(speedButton);
    if (focused) (one('.video-controls button', frame) || video).focus({preventScroll:true});
    tryPlay(video);
  }
  function showItem(n) {
    clearScreen();
    index = (n + sequence.length) % sequence.length;
    const item = sequence[index];
    const isVideo = item.dataset.type === 'video';
    const name = item.dataset.name;
    one('#viewer-name').textContent = name;
    one('#view-count').textContent = pad(index + 1) + ' / ' + pad(sequence.length);
    original.href = item.href;
    original.firstChild.nodeValue = isVideo ? 'MP4 ' : 'PDF ';
    zoom.hidden = isVideo;
    slow.hidden = !isVideo;
    if (isVideo) {
      const frame = document.createElement('div');
      screen.appendChild(frame);
      const v = mountVideo(item, frame);
      v.playbackRate = modalRate;
      slow.textContent = modalRate + '×';
      slow.setAttribute('aria-label', 'Change playback speed');
      tryPlay(v);
    } else {
      const img = document.createElement('img');
      img.src = one('img', item).src;
      img.alt = one('img', item).alt;
      zoom.textContent = 'Zoom in';
      screen.appendChild(img);
      on(img, 'click', toggleZoom);
    }
  }
  function toggleZoom(e) {
    const enlarged = screen.classList.toggle('zoomed');
    zoom.textContent = enlarged ? 'Zoom out' : 'Zoom in';
    const x = e.target.tagName === 'IMG' ? e.offsetX / screen.clientWidth : 0.5;
    const y = e.target.tagName === 'IMG' ? e.offsetY / screen.clientHeight : 0.5;
    screen.scrollLeft = enlarged ? (screen.scrollWidth - screen.clientWidth) * x : 0;
    screen.scrollTop = enlarged ? (screen.scrollHeight - screen.clientHeight) * y : 0;
  }
  function openViewer(item, trigger) {
    stopPlayers.forEach(fn => fn());
    restorePreview();
    opener = trigger;
    const group = item.closest('.video-section .clips');
    if (item.dataset.type === 'figure') sequence = all('.figure-link');
    else if (group) sequence = all('.clip', group);
    else sequence = trigger === item ? matching : clips;
    modalRate = 1;
    viewer.hidden = false;
    document.body.classList.add('lock');
    showItem(sequence.indexOf(item));
    closeButton.focus();
  }
  function closeViewer() {
    clearScreen();
    viewer.hidden = true;
    document.body.classList.remove('lock');
    if (opener) opener.focus();
  }
  all('.media').forEach(item => on(item, 'click', e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (item.dataset.type === 'video') playInline(item);
    else openViewer(item, item);
  }));
  on(closeButton, 'click', closeViewer);
  on(viewer, 'click', e => { if (e.target === viewer) closeViewer(); });
  on(action(viewer, 'previous'), 'click', () => showItem(index - 1));
  on(action(viewer, 'next'), 'click', () => showItem(index + 1));
  on(zoom, 'click', toggleZoom);
  on(slow, 'click', () => {
    modalRate = nextSpeed(modalRate);
    one('video', screen).playbackRate = modalRate;
    slow.textContent = modalRate + '×';
  });
  on(document, 'keydown', e => {
    if (document.fullscreenElement) return;
    if (viewer.hidden) {
      if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menu.focus(); }
      return;
    }
    if (e.key === 'Escape') closeViewer();
    if (e.key === 'Tab') {
      const focusables = all('button:not([hidden]),video,a', viewer);
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === closeButton) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); closeButton.focus(); }
    }
    if (e.target.tagName === 'VIDEO' || e.target.tagName === 'INPUT' || screen.classList.contains('zoomed')) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      showItem(index + (e.key === 'ArrowRight' ? 1 : -1));
    }
  });

  const toggle = action(stage, 'play');
  const speed = action(stage, 'speed');
  const range = one('.seek', stage);
  const videos = all('video', stage);
  videos.forEach(v => on(v, 'play', restorePreview));
  const primary = videos[0];
  let rate = 1;
  function setPlaying(playing) {
    stage.classList.toggle('is-playing', playing);
    toggle.setAttribute('aria-label', playing ? 'Pause video' : 'Play video');
  }
  function progress(fraction) {
    const percent = Math.round(fraction * 100);
    range.value = Math.round(fraction * 1000);
    range.setAttribute('aria-valuetext', percent + ' percent');
    const base = range.closest('.deck') ? '#d6deeb' : 'rgba(255,255,255,.35)';
    range.style.backgroundImage = 'linear-gradient(to right, currentColor ' + percent + '%, ' + base + ' ' + percent + '%)';
    if (videos.length === 2) one('output', stage).textContent = percent + '%';
  }
  function source(v, id, still) {
    const clip = findClip(id);
    v.dataset.id = id;
    v.setAttribute('aria-label', clip.dataset.name);
    v.poster = './static/editions/stills/' + still + '.webp';
    v.src = clip.href;
    v.load();
    return clip.dataset.name;
  }
  function rateLabel() {
    speed.textContent = rate + '×';
    speed.setAttribute('aria-label', 'Playback speed ' + rate + '×. Change speed');
  }
  all('[data-action="expand"]', stage).forEach((btn, i) => {
    on(btn, 'click', () => openViewer(findClip(videos[i].dataset.id), btn));
  });
  on(document, 'visibilitychange', () => {
    if (document.hidden) {
      stopPlayers.forEach(fn => fn());
      if (activeClip) activeClip.video.pause();
      const v = one('video', screen);
      if (v) v.pause();
    }
  });
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (!entries[0].isIntersecting) stopPlayers.forEach(fn => fn());
    });
    observer.observe(stage);
  }

  if (videos.length === 1) {
    const scenes = all('[data-scene]', stage);
    let current = 0;
    let pendingSeek = null;
    const play = () => { primary.playbackRate = rate; tryPlay(primary); };
    const select = n => {
      current = (n + scenes.length) % scenes.length;
      const selected = scenes[current];
      pendingSeek = null;
      primary.pause();
      const title = source(primary, selected.dataset.scene, selected.dataset.still);
      one('.feature-caption', stage).textContent = title;
      one('.plate-number', stage).textContent = pad(current+1) + ' / ' + pad(scenes.length);
      press(scenes, selected);
      progress(0);
      play();
    };
    scenes.forEach((btn,i) => on(btn, 'click', () => select(i)));
    if (action(stage, 'next')) {
      on(action(stage, 'next'), 'click', () => select(current + 1));
      on(action(stage, 'prev'), 'click', () => select(current - 1));
    }
    primary.loop = true;
    on(toggle, 'click', () => { if (primary.paused) play(); else primary.pause(); });
    on(primary, 'play', () => setPlaying(true));
    on(primary, 'pause', () => setPlaying(false));
    on(primary, 'timeupdate', () => {
      if (primary.duration && pendingSeek === null) progress(primary.currentTime / primary.duration);
    });
    on(primary, 'loadedmetadata', () => {
      primary.playbackRate = rate;
      if (pendingSeek !== null) { primary.currentTime = pendingSeek * primary.duration; pendingSeek = null; }
    });
    on(speed, 'click', () => { rate = nextSpeed(rate); rateLabel(); primary.playbackRate = rate; });
    on(range, 'input', () => {
      const f = Number(range.value) / 1000;
      if (primary.duration) primary.currentTime = f * primary.duration;
      else {
        if (pendingSeek === null) primary.preload = 'auto';
        pendingSeek = f;
      }
      progress(f);
    });
    stopPlayers.push(() => primary.pause());
    progress(0);
    return;
  }

  // V2.0 uses the full simulation and the portion of the hardware trial
  // that matches its approach, evasive movement and recovery.
  const pairs = all('[data-pair]', stage);
  let hardwareWindow = null;
  function selectWindow(btn) {
    const timing = btn.dataset.hardwareWindow;
    hardwareWindow = timing ? timing.split(',').map(Number) : null;
  }
  selectWindow(pairs.find(btn => btn.getAttribute('aria-pressed') === 'true'));
  function interval(v) {
    if (hardwareWindow && v === videos[1]) return hardwareWindow;
    return [0, v.duration];
  }
  function clipTime(v, position) {
    const [start, end] = interval(v);
    return Math.min(start + (end - start) * position, v.duration - 0.001);
  }
  const labels = all('.pane-label', stage);
  const notes = [
    'Watch how the wheels accelerate the robot out of the obstacle’s path.',
    'Look for the feet lifting and landing as the robot moves sideways.',
    'Follow the transition from steady motion to evasion and back.'
  ];
  let fraction = 0;
  let playing = false;
  let frame = 0;
  let master = null;
  let pending = false;
  function ready() { return videos.every(v => v.readyState >= 1 && isFinite(v.duration) && v.duration > 0); }
  function applyRates() {
    master = (hardwareWindow || primary.duration >= videos[1].duration) ? primary : videos[1];
    videos.forEach(v => {
      const [start, end] = interval(v);
      const ratio = (end - start) / master.duration;
      const target = Math.abs(ratio - 1) < 0.00001 ? rate : Math.max(0.0625, rate * ratio);
      if (v.playbackRate !== target) v.playbackRate = target;
    });
  }
  function align() {
    if (!ready()) return;
    applyRates();
    // A second seek to the same frame can stall a decoder during a rate change.
    videos.forEach(v => {
      const target = clipTime(v, fraction);
      if (Math.abs(v.currentTime - target) > 0.005) v.currentTime = target;
    });
    pending = false;
    startTogether();
  }
  // Wait for both cue points, including when one file loads more slowly.
  function startTogether() {
    if (!playing || pending || frame || videos.some(v => v.seeking || v.readyState < 2)) return;
    videos.forEach(v => tryPlay(v, pause));
    frame = requestAnimationFrame(tick);
  }
  function pause() {
    playing = false;
    cancelAnimationFrame(frame);
    frame = 0;
    videos.forEach(v => v.pause());
    setPlaying(false);
  }
  function tick() {
    if (!playing) return;
    if (ready() && !pending && master && !master.seeking) {
      fraction = master.currentTime / master.duration;
      progress(fraction);
      videos.forEach(v => {
        if (v === master || v.seeking) return;
        const target = clipTime(v, fraction);
        if (Math.abs(v.currentTime - target) > 0.045) v.currentTime = target;
      });
    }
    frame = requestAnimationFrame(tick);
  }
  function play() {
    if (fraction >= 0.999) fraction = 0;
    cancelAnimationFrame(frame);
    frame = 0;
    playing = true;
    pending = true;
    setPlaying(true);
    videos.forEach(v => {
      v.pause();
      v.preload = 'auto';
    });
    align();
  }
  videos.forEach(v => {
    on(v, 'loadedmetadata', () => { if (pending) align(); });
    on(v, 'seeked', startTogether);
    on(v, 'canplay', startTogether);
    on(v, 'ended', () => {
      if (v === master && playing) {
        if (stage.hasAttribute('data-loop')) {
          fraction = 0;
          play();
          return;
        }
        pause();
        fraction = 1;
        progress(1);
      }
    });
    on(v, 'error', pause);
  });
  on(action(stage, 'restart'), 'click', () => { pause(); fraction = 0; progress(0); play(); });
  on(toggle, 'click', () => playing ? pause() : play());
  on(speed, 'click', () => { rate = nextSpeed(rate); rateLabel(); if (ready()) applyRates(); });
  on(range, 'input', () => {
    if (playing) pause();
    fraction = Number(range.value) / 1000;
    progress(fraction);
    pending = true;
    videos.forEach(v => { v.preload = 'auto'; });
    align();
  });
  pairs.forEach((btn, n) => on(btn, 'click', () => {
    if (btn.getAttribute('aria-pressed') === 'true') return;
    const resume = playing;
    pause();
    pending = false;
    master = null;
    selectWindow(btn);
    press(pairs, btn);
    const stills = btn.dataset.stills.split(',');
    btn.dataset.pair.split(',').forEach((id,i) => {
      labels[i].textContent = source(videos[i], id, stills[i]);
    });
    one('#pair-note').textContent = notes[n];
    fraction = 0;
    progress(fraction);
    if (resume) play();
  }));
  progress(fraction);
  stopPlayers.push(pause);
}());
