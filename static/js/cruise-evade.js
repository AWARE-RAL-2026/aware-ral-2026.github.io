/* Keep the playback controls outside the video so zoom only affects the footage. */
function setupVideoControls(video, cruise) {
  const frame = video.parentElement;
  frame.classList.add('video-player');
  if (cruise) frame.classList.add('cruise-player');
  const controls = document.createElement('div');
  controls.className = 'video-controls';
  const icon = path => '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="' + path + '"/></svg>';
  const play = document.createElement('button');
  play.type = 'button';
  const seek = document.createElement('input');
  seek.type = 'range';
  seek.min = 0;
  seek.max = 1000;
  seek.value = 0;
  seek.setAttribute('aria-label', 'Video progress');
  seek.setAttribute('aria-valuetext', '0 percent');
  controls.appendChild(play);
  controls.appendChild(seek);

  function toggle() {
    if (video.paused) {
      const request = video.play();
      if (request) request.catch(updateButton);
    } else video.pause();
  }
  function updateButton() {
    play.setAttribute('aria-label', video.paused ? 'Play' : 'Pause');
    play.innerHTML = icon(video.paused ? 'M6 3v18l14-9Z' : 'M5 3h5v18H5zM14 3h5v18h-5z');
  }
  function scrub() {
    seek.setAttribute('aria-valuetext', Math.round(seek.value / 10) + ' percent');
    if (video.duration) video.currentTime = video.duration * seek.value / 1000;
    else video.preload = 'auto';
  }
  seek.addEventListener('input', scrub);
  video.addEventListener('loadedmetadata', () => { if (+seek.value) scrub(); });
  video.addEventListener('timeupdate', () => {
    if (!video.duration) return;
    seek.value = Math.round(1000 * video.currentTime / video.duration);
    seek.setAttribute('aria-valuetext', Math.round(seek.value / 10) + ' percent');
  });
  play.addEventListener('click', toggle);
  video.addEventListener('click', toggle);
  video.addEventListener('play', updateButton);
  video.addEventListener('pause', updateButton);
  updateButton();

  if (frame.requestFullscreen && document.fullscreenEnabled) {
    const expand = document.createElement('button');
    expand.type = 'button';
    expand.setAttribute('aria-label', 'Toggle fullscreen');
    expand.innerHTML = icon('M3 3h7v2H5v5H3zm11 0h7v7h-2V5h-5zM3 14h2v5h5v2H3zm16 0h2v7h-7v-2h5z');
    expand.addEventListener('click', () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else frame.requestFullscreen();
    });
    controls.appendChild(expand);
  }
  frame.appendChild(controls);
}

Array.from(document.querySelectorAll('.cruise-evade-video-grid video')).forEach(video => setupVideoControls(video, true));
