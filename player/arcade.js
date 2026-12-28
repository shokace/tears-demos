import { openSkybreak } from './canvas.js?v=tears-f88cde2a';

const el = id => document.getElementById(id);
const arcade = el('arcade'), screen = el('screen'), stage = el('stage');
const guide = el('guide'), action = el('action'), pause = el('pause');
const pad = el('pad'), stick = el('stick'), roll = el('roll');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const touch = matchMedia('(pointer: coarse)');
const names = ['title', 'fly', 'pause', 'over'];
const labels = ['Launch', '', 'Resume', 'Retry'];
const directions = { ArrowLeft: 1, ArrowRight: 2, ArrowUp: 4, ArrowDown: 8, KeyW: 32, KeyS: 64, KeyA: 128, KeyD: 256 };
const held = new Set();
const SPACE = 16, ENTER = 512, dt = 1000 / 60;
let guest, image, ctx, previous = 0, credit = 0, raf = 0, lastPulse = 0, nextPulse = 0;
let touchMask = 0, drag = null, endFrames = 0;
const mode = () => guest ? guest.mode : -1;

function frame() {
  ctx.putImageData(image, 0, 0);
}

function updateUI() {
  const state = mode();
  arcade.dataset.mode = names[state];
  action.hidden = state === 1 || (state === 3 && endFrames < 36);
  pause.hidden = el('touch-pause').hidden = state !== 1;
  if (state !== 1) {
    el('action-text').textContent = labels[state];
    action.setAttribute('aria-label', labels[state]);
    clearInput();
  }
  el('status').textContent = [
    'Ready. Press Space to launch.', 'Flying.', 'Paused. Press Enter to resume.', 'Flight over. Press Space to retry.'
  ][state];
}

function advance(pulse) {
  const before = mode();
  let mask = touchMask | pulse;
  for (const code of held) mask |= directions[code];
  guest.step(mask);
  lastPulse = pulse;
  if (mode() !== before) {
    endFrames = 0;
    updateUI();
  } else if (mode() === 3 && ++endFrames === 36) updateUI();
}

function wake() {
  if (guest && !raf && !document.hidden && !guide.open) raf = requestAnimationFrame(tick);
}

function tick(now) {
  raf = 0;
  if (!guest || document.hidden || guide.open) return;
  try {
    credit = previous ? Math.min(credit + (now - previous), dt * 2) : dt;
    previous = now;
    let steps = 0;
    // Rounded display timestamps can put a frame a fraction of a millisecond
    // early. Carry that debt forward instead of skipping and then doubling up.
    while (credit >= dt - 1) {
      credit -= dt;
      if (nextPulse && nextPulse === lastPulse) advance(0);
      else {
        const pulse = nextPulse;
        nextPulse = 0;
        advance(pulse);
      }
      steps++;
      if (mode() === 2 || (mode() === 3 && endFrames >= 36)) break;
    }
    if (steps) frame();
    if (nextPulse || mode() === 1 || (mode() === 0 && !reduced.matches) ||
        (mode() === 3 && endFrames < 36)) wake();
    else previous = credit = 0;
  } catch (error) { failure(error); }
}

function press(pulse) {
  if (!guest || guide.open || (mode() === 3 && endFrames < 36)) return;
  nextPulse = pulse;
  screen.focus({ preventScroll: true });
  wake();
}

function clearDrag() {
  drag = null;
  touchMask = 0;
  pad.classList.remove('moving');
  stick.firstElementChild.style.transform = '';
}

function clearInput() {
  held.clear();
  nextPulse = 0;
  clearDrag();
}

function suspend() {
  clearInput();
  cancelAnimationFrame(raf);
  raf = previous = credit = 0;
  if (mode() === 1) {
    // A second Enter must have a key-up in between, even across focus loss.
    if (lastPulse === ENTER) advance(0);
    if (mode() === 1) advance(ENTER);
    frame();
  }
}

function onSizeChanged() {
  const full = !!document.fullscreenElement;
  for (const button of document.querySelectorAll('.size-button')) {
    button.setAttribute('aria-label', full ? 'Exit fullscreen' : 'Fullscreen');
    button.title = full ? 'Exit fullscreen (F)' : 'Fullscreen (F)';
    button.querySelector('use').setAttribute('href',full ? '#shrink' : '#expand');
  }
  clearDrag();
}

async function toggleSize() {
  if (!document.fullscreenEnabled) return;
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await arcade.requestFullscreen();
  } catch {
    el('status').textContent = 'Fullscreen is unavailable in this browser.';
  }
  screen.focus({ preventScroll: true });
}

for (const button of document.querySelectorAll('.size-button')) {
  button.hidden = !document.fullscreenEnabled;
  button.onclick = toggleSize;
}
document.querySelector('.size-hint').hidden = !document.fullscreenEnabled;
document.addEventListener('fullscreenchange',onSizeChanged);
window.addEventListener('resize', clearDrag);
el('help').onclick = () => {
  suspend();
  // Native dialog dismissal restores this focus before any queued Space press.
  screen.focus({ preventScroll: true });
  guide.showModal();
};
el('close').onclick = () => guide.close();
guide.onclose = wake;
guide.onclick = event => {
  if (event.target !== guide) return;
  const rect = guide.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right ||
      event.clientY < rect.top || event.clientY > rect.bottom) guide.close();
};
action.onclick = () => press(SPACE);
pause.onclick = el('touch-pause').onclick = () => { if (mode() === 1) press(ENTER); };
el('again').onclick = () => location.reload();

window.addEventListener('keydown', e => {
  if (guide.open || e.ctrlKey || e.metaKey || e.altKey || !guest) return;
  if (e.target.closest?.('button,a') && ['Space','Enter','NumpadEnter'].includes(e.code)) return;
  if (directions[e.code]) {
    e.preventDefault();
    if (mode() === 1) held.add(e.code);
    return;
  }
  if (e.repeat) return;
  if (e.code === 'Space') { e.preventDefault(); press(SPACE); }
  else if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); press(ENTER); }
  else if (e.code === 'Escape' && mode() === 1) press(ENTER);
  else if (e.code === 'KeyF') toggleSize();
  else if (e.key === '?') el('help').click();
});
window.addEventListener('keyup', e => { held.delete(e.code); });
window.addEventListener('blur', suspend);
window.addEventListener('focus', wake);
window.addEventListener('pagehide', suspend);
window.addEventListener('pageshow', wake);
document.addEventListener('visibilitychange', () => document.hidden ? suspend() : wake());
reduced.addEventListener('change', wake);

function steer(e) {
  if (e.pointerId !== drag?.id) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  const radius = Math.hypot(dx,dy);
  const scale = Math.min(1, drag.max / Math.max(1, radius));
  stick.firstElementChild.style.transform = 'translate(' + dx*scale + 'px,' + dy*scale + 'px)';
  const dead = Math.max(6, Math.min(12, radius * .3));
  touchMask = (dx < -dead ? 1 : dx > dead ? 2 : 0) | (dy < -dead ? 4 : dy > dead ? 8 : 0);
}

function startSteer(e) {
  if (!guest || e.button !== 0 || drag || guide.open) return;
  if (e.pointerType !== 'mouse') arcade.setAttribute('data-touch','');
  if (mode() !== 1) { press(SPACE); return; }
  if (!arcade.hasAttribute('data-touch')) return;
  e.preventDefault();
  e.currentTarget.setPointerCapture(e.pointerId);
  const b = stick.getBoundingClientRect();
  const center = e.currentTarget === stick;
  drag = {
    id: e.pointerId, max: (b.width - 38) / 2,
    x: center ? b.x + b.width/2 : e.clientX, y: center ? b.y + b.height/2 : e.clientY
  };
  pad.classList.add('moving');
  steer(e);
}

arcade.toggleAttribute('data-touch', touch.matches);
touch.addEventListener('change', () => arcade.toggleAttribute('data-touch',touch.matches));
for (const zone of [screen,stick]) {
  zone.addEventListener('pointerdown',startSteer);
  zone.addEventListener('pointermove',steer);
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    zone.addEventListener(type, e => { if (drag?.id === e.pointerId) clearDrag(); });
  }
}
roll.addEventListener('pointerdown', e => {
  e.preventDefault();
  if (mode() === 1) press(SPACE);
});
roll.addEventListener('click', e => { if (!e.detail && mode() === 1) press(SPACE); });

function failure(error) {
  console.error(error);
  guest = null;
  clearInput();
  arcade.dataset.mode = 'error';
  action.hidden = pause.hidden = el('touch-pause').hidden = true;
  el('message').textContent = 'Skybreak could not start. Try again or download the Linux game from Controls.';
  el('again').hidden = el('loading').hidden = false;
}
async function boot() {
  const response = await fetch('./Skybreak?v=tears-f88cde2a', { credentials: 'omit', redirect: 'error' });
  if (!response.ok) throw new Error('Game download failed');
  const bytes = await response.arrayBuffer();
  guest = await openSkybreak(bytes);
  // Offer exactly the verified file that is playing, without downloading it twice.
  const file = new Blob([bytes], {type: 'application/octet-stream'});
  document.querySelector('.download').href = URL.createObjectURL(file);
  ctx = screen.getContext('2d', { alpha: false });
  image = new ImageData(guest.pixels, guest.width, guest.height);
  guest.step(0);
  frame();
  el('loading').hidden = true;
  updateUI();
  if (!reduced.matches) wake();
}
boot().catch(failure);
