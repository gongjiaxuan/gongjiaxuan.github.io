(() => {
  const video = document.querySelector('#clarify-video');
  const chapters = [...document.querySelectorAll('.cl-chapters button[data-time]')];
  const status = document.querySelector('#video-status');
  if (!video || !chapters.length) return;

  chapters.forEach(button => {
    button.addEventListener('click', async () => {
      video.scrollIntoView({block: 'center', behavior: 'instant'});
      video.currentTime = Number(button.dataset.time);
      try { await video.play(); }
      catch { status.textContent = 'Use the video play control to continue from this chapter.'; }
    });
  });
  video.addEventListener('timeupdate', () => {
    let active = chapters[0];
    for (const button of chapters) if (video.currentTime >= Number(button.dataset.time)) active = button;
    for (const button of chapters) button.setAttribute('aria-pressed', String(button === active));
  });
})();
