/* Home: the CompliVerse film. Plays muted while it is in view (not under reduced motion or data saver), stops when
   it leaves; "Play with sound" starts it from the top. The ring round the button shows how far it has played. */
const root = document.querySelector('[data-film]'), $ = (s) => root.querySelector(s);
const video = $('video'), play = $('.fm-play'), sound = $('.fm-sound'), ring = $('.fm-ring-fill'), time = $('.fm-time');
const still = matchMedia('(prefers-reduced-motion: reduce)');
let withSound = false, inView = false; // once the visitor chooses sound, the page never mutes or pauses it by itself

video.controls = false;
play.hidden = false;
const state = (s) => { root.dataset.state = s; };
state('idle');

const tick = () => {
  const d = video.duration || 64, left = Math.max(0, d - video.currentTime);
  ring.style.strokeDashoffset = 1 - video.currentTime / d;
  time.textContent = `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`;
};
video.addEventListener('timeupdate', tick);
video.addEventListener('loadedmetadata', tick);
video.addEventListener('play', () => { if (withSound) play.hidden = true; state(withSound ? 'sound' : 'muted'); });
video.addEventListener('pause', () => { if (!withSound) state('idle'); });
video.addEventListener('ended', () => { state('idle'); play.hidden = false; if (!withSound) video.currentTime = 0; });

const start = () => {
  withSound = true;
  video.muted = false;
  video.currentTime = 0;
  video.controls = true;
  play.hidden = sound.hidden = true;
  state('sound');
  video.play().catch(() => { video.muted = true; video.play().catch(() => {}); }); // sound blocked: muted, with the controls
  video.focus({ preventScroll: true });
};
play.addEventListener('click', start);
sound.addEventListener('click', start);

const preview = () => {
  if (withSound) return;
  if (inView && !still.matches && !document.hidden && !navigator.connection?.saveData) {
    video.muted = true;
    video.play().then(() => { if (!withSound) sound.hidden = false; }).catch(() => {});
  } else video.pause();
};
new IntersectionObserver(([e]) => { inView = e.intersectionRatio > .35; preview(); }, { threshold: [0, .35, .6] }).observe(root);
document.addEventListener('visibilitychange', preview);
still.addEventListener('change', preview);
