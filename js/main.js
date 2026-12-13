function markMissing(img) {
  if (img.dataset.fallback) {
    const text = document.createElement('span');
    text.className = 'text-fallback';
    text.textContent = img.dataset.fallback;
    img.replaceWith(text);
    return;
  }
  const box = img.closest('.media');
  if (!box) return;
  box.classList.add('missing');
  box.textContent = box.dataset.label;
}
document.querySelectorAll('img').forEach((img) => {
  if (img.complete && img.naturalWidth === 0) markMissing(img);
  else img.addEventListener('error', () => markMissing(img), { once: true });
});

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const hero = document.querySelector('.table-hero');
const scenes = [...hero.querySelectorAll('.scene')];
const dots = [...hero.querySelectorAll('.carousel-dot')];
const prevButton = hero.querySelector('.carousel-prev');
const nextButton = hero.querySelector('.carousel-next');
let current = 0;
let timer = null;
let autoEnabled = !reduceMotion;
let visibleView = (() => {
  const name = decodeURIComponent(location.hash.slice(1));
  return ['games', 'web', 'apps', 'contacto'].includes(name) ? name : 'games';
})();

function isGamesView() {
  const view = document.getElementById('games');
  return Boolean(view && view.classList.contains('active'));
}

function loadVideo(video) {
  if (!video || video.dataset.loaded) return;
  video.dataset.loaded = 'true';
  video.addEventListener('playing', () => video.classList.add('ready'), { once: true });
  video.addEventListener('error', () => video.classList.remove('ready'), { once: true });
  video.src = video.dataset.src;
  video.removeAttribute('data-src');
  video.preload = 'auto';
  video.load();
}

function playVideo(scene) {
  if (reduceMotion) return;
  const video = scene.querySelector('video');
  if (!video) return;
  loadVideo(video);
  const playback = video.play();
  if (playback && typeof playback.catch === 'function') playback.catch(() => {});
}

function pauseVideo(scene) {
  const video = scene.querySelector('video');
  if (video && !video.paused) video.pause();
}

function show(index, userAction = false) {
  current = (index + scenes.length) % scenes.length;
  scenes.forEach((scene, i) => {
    const active = i === current;
    scene.classList.toggle('active', active);
    scene.inert = !active;
    scene.setAttribute('aria-hidden', String(!active));
    if (active) {
      hero.style.setProperty('--accent', scene.style.getPropertyValue('--accent'));
      if (visibleView === 'games') playVideo(scene);
    } else {
      pauseVideo(scene);
    }
  });
  dots.forEach((dot, i) => {
    dot.classList.toggle('active', i === current);
    dot.setAttribute('aria-pressed', String(i === current));
  });
  if (userAction) stopAuto();
}

function stopAuto() {
  pauseAuto();
  autoEnabled = false;
}

function pauseAuto() {
  if (timer) clearInterval(timer);
  timer = null;
}

function startAuto() {
  if (!autoEnabled || reduceMotion || timer || document.hidden || !isGamesView()) return;
  timer = setInterval(() => show(current + 1), 8000);
}

prevButton.addEventListener('click', () => show(current - 1, true));
nextButton.addEventListener('click', () => show(current + 1, true));
dots.forEach((dot, i) => dot.addEventListener('click', () => show(i, true)));
hero.addEventListener('pointerenter', pauseAuto);
hero.addEventListener('pointerleave', startAuto);
hero.addEventListener('focusin', pauseAuto);
hero.addEventListener('focusout', (event) => {
  if (!hero.contains(event.relatedTarget)) startAuto();
});

let touchStartX = null;
hero.addEventListener('touchstart', (event) => { touchStartX = event.touches[0].clientX; }, { passive: true });
hero.addEventListener('touchend', (event) => {
  if (touchStartX === null) return;
  const distance = event.changedTouches[0].clientX - touchStartX;
  touchStartX = null;
  if (Math.abs(distance) > 48) show(current + (distance < 0 ? 1 : -1), true);
}, { passive: true });

document.addEventListener('visibilitychange', () => {
  if (document.hidden || !isGamesView()) {
    pauseAuto();
    pauseVideo(scenes[current]);
  } else {
    playVideo(scenes[current]);
    startAuto();
  }
});

show(0);

const revealItems = document.querySelectorAll('[data-reveal]');
if (reduceMotion || !('IntersectionObserver' in window)) {
  revealItems.forEach((item) => item.classList.add('in'));
} else {
  const reveal = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('in');
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.1, rootMargin: '0px 0px 8% 0px' });
  revealItems.forEach((item) => reveal.observe(item));
}

const views = [...document.querySelectorAll('.view')];
const navLinks = [...document.querySelectorAll('.navbar-nav .nav-link')];
const brandLink = document.querySelector('.navbar-brand');
const viewTitles = { games: 'Our games', web: 'Web games', apps: 'Apps', contacto: 'Contact' };
const viewFocusTargets = {
  games: '.scene.active .scene-content h2',
  web: '#web-title',
  apps: '#apps-title',
  contacto: '#contacto-title'
};
let activeView = null;
let navigationSequence = 0;
let cancelPageScroll = null;

function focusView(name) {
  const target = document.querySelector(viewFocusTargets[name]);
  if (!target) return;
  target.tabIndex = -1;
  target.focus({ preventScroll: true });
}

function viewNameFromHash() {
  const name = decodeURIComponent(location.hash.slice(1));
  return views.some((view) => view.dataset.view === name) ? name : 'games';
}

function scrollPageTop() {
  const html = document.documentElement;
  const previous = html.style.scrollBehavior;
  html.style.scrollBehavior = 'auto';
  window.scrollTo(0, 0);
  html.style.scrollBehavior = previous;
}

function smoothScrollPageTop() {
  if (cancelPageScroll) cancelPageScroll();
  const html = document.documentElement;
  const previous = html.style.scrollBehavior;
  const startY = window.scrollY;
  const startTime = performance.now();
  const duration = 320;
  html.style.scrollBehavior = 'auto';
  return new Promise((resolve) => {
    let frame = 0;
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(frame);
      html.style.scrollBehavior = previous;
      if (cancelPageScroll === finish) cancelPageScroll = null;
      resolve();
    };
    const animate = (time) => {
      const progress = Math.min((time - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      window.scrollTo(0, Math.round(startY * (1 - eased)));
      if (progress === 1) {
        finish();
        return;
      }
      frame = requestAnimationFrame(animate);
    };
    cancelPageScroll = finish;
    frame = requestAnimationFrame(animate);
  });
}

function waitForViewExit(view) {
  return new Promise((resolve) => {
    let timer;
    const finish = () => {
      clearTimeout(timer);
      view.removeEventListener('animationend', onAnimationEnd);
      resolve();
    };
    const onAnimationEnd = (event) => {
      if (event.target === view && event.animationName === 'view-exit') finish();
    };
    timer = setTimeout(finish, 280);
    view.addEventListener('animationend', onAnimationEnd);
  });
}

function clearViewExit(view) {
  view.classList.remove('leaving');
  view.style.removeProperty('--view-exit-opacity');
  view.style.removeProperty('--view-exit-transform');
}

function beginViewExit(view) {
  const style = getComputedStyle(view);
  view.style.setProperty('--view-exit-opacity', style.opacity);
  view.style.setProperty('--view-exit-transform', style.transform);
  view.getAnimations().filter((animation) => animation.effect?.target === view).forEach((animation) => animation.cancel());
  view.classList.add('leaving');
}

function mountStage(stage) {
  const frame = stage.querySelector('iframe[data-src]');
  if (!frame) return;
  stage.classList.add('loading');
  frame.addEventListener('load', () => {
    stage.classList.remove('loading');
    stage.classList.add('ready');
  }, { once: true });
  frame.src = frame.dataset.src;
  frame.removeAttribute('data-src');
}

document.querySelectorAll('[data-play]').forEach((button) => {
  button.addEventListener('click', () => {
    const stage = document.getElementById(button.dataset.play);
    if (stage) mountStage(stage);
  });
});

function setView(name, scroll = true, focus = false) {
  navigationSequence += 1;
  if (cancelPageScroll) cancelPageScroll();
  views.forEach(clearViewExit);
  if (!views.some((view) => view.dataset.view === name)) name = 'games';
  const changed = name !== activeView;

  if (name !== 'games') {
    pauseAuto();
    pauseVideo(scenes[current]);
  }

  views.forEach((view) => {
    const active = view.dataset.view === name;
    view.classList.toggle('active', active);
    view.setAttribute('aria-hidden', String(!active));
  });

  navLinks.forEach((link) => {
    const active = link.getAttribute('href') === '#' + name;
    link.classList.toggle('active', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });

  activeView = name;
  visibleView = name;
  document.title = (viewTitles[name] || 'Our games') + ' — Lex Studios';
  if (name === 'games' && changed) {
    if (!document.hidden) playVideo(scenes[current]);
    startAuto();
  }
  if (scroll) scrollPageTop();
  if (focus || (scroll && changed)) focusView(name);
}

async function goToView(name) {
  if (!views.some((view) => view.dataset.view === name)) return;
  const sequence = ++navigationSequence;
  views.forEach(clearViewExit);
  if (location.hash !== '#' + name) {
    try {
      history.pushState(null, '', '#' + name);
    } catch {
      location.hash = name;
    }
  }
  if (!reduceMotion && window.scrollY > 1) await smoothScrollPageTop();
  if (sequence !== navigationSequence) return;
  if (window.scrollY > 1) scrollPageTop();
  const outgoingView = views.find((view) => view.classList.contains('active'));
  if (!reduceMotion && outgoingView && outgoingView.dataset.view !== name) {
    if (outgoingView.dataset.view === 'games') pauseAuto();
    beginViewExit(outgoingView);
    await waitForViewExit(outgoingView);
    if (sequence !== navigationSequence) return;
  }
  setView(name, false, true);
  if (name === 'games') startAuto();
}

navLinks.forEach((link) => {
  link.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    goToView(link.getAttribute('href').slice(1));
  });
});

brandLink.addEventListener('click', (event) => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
  event.preventDefault();
  goToView('games');
});

window.addEventListener('popstate', () => setView(viewNameFromHash()));
window.addEventListener('hashchange', () => {
  const name = viewNameFromHash();
  if (name !== activeView) setView(name);
});

document.querySelectorAll('[data-fullscreen]').forEach((button) => {
  button.addEventListener('click', () => {
    const stage = document.getElementById(button.dataset.fullscreen);
    if (!stage) return;
    if (document.fullscreenElement) {
      document.exitFullscreen();
      return;
    }
    if (!stage.requestFullscreen) return;
    if (!stage.classList.contains('ready')) mountStage(stage);
    const request = stage.requestFullscreen();
    if (request && typeof request.catch === 'function') request.catch(() => {});
  });
});

setView(viewNameFromHash(), false);

const address = () => atob('bGV4dHJhY2tzdHVkaW9zQGdtYWlsLmNvbQ==');
const showButton = document.getElementById('show-mail');
const copyButton = document.getElementById('copy');
const copyStatus = document.getElementById('copy-status');

showButton.addEventListener('click', () => {
  const link = document.getElementById('mail');
  link.textContent = address();
  link.href = 'mailto:' + address();
  document.getElementById('mail-box').hidden = false;
  showButton.hidden = true;
  link.focus();
});

copyButton.addEventListener('click', async () => {
  copyStatus.textContent = '';
  try {
    await navigator.clipboard.writeText(address());
  } catch {
    copyStatus.textContent = 'Could not copy. Select the email above.';
    return;
  }
  copyStatus.textContent = 'Email copied.';
  setTimeout(() => { copyStatus.textContent = ''; }, 2000);
});

document.documentElement.classList.add('app-ready');

