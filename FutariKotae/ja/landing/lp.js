// Link straight to the appropriate store when the platform is recognizable.
// Desktop and unknown browsers keep the normal link to both choices.
const platform = navigator.userAgentData?.platform || navigator.platform || '';
const ua = navigator.userAgent;
const android = /Android/i.test(ua) || platform === 'Android';
const ios = /iPhone|iPad|iPod/i.test(ua) || platform === 'iOS' ||
  (/Mac/i.test(platform) && navigator.maxTouchPoints > 1);
const store = android ? 'Google Play' : ios ? 'App Store' : null;
const download = document.querySelector('.download');
if (store) {
  download.href = document.querySelector('[data-store="' + store + '"]').href;
  download.setAttribute('aria-label', download.textContent.trim() + ' (' + store + ')');
  document.body.classList.add('direct-store');
}
// Store pages cannot be displayed inside the comparison frames.
if (window.self !== window.top) {
  for (const link of document.querySelectorAll('a[href^="https://"]')) {
    link.target = '_blank';
    link.rel = 'noopener';
  }
}

const screenView = document.querySelector('#screen-view');
for (const link of document.querySelectorAll('.phone')) {
  link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const image = screenView.querySelector('img');
    image.src = link.href;
    image.alt = link.querySelector('img').alt;
    screenView.showModal();
  });
}
screenView?.addEventListener('click', event => {
  if (event.target !== screenView) return;
  const bounds = screenView.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom) screenView.close();
});

// Let each reveal finish, then leave the answers readable for about 7 seconds.
const motion = window.matchMedia('(prefers-reduced-motion: no-preference)');
for (const figure of document.querySelectorAll('.demo')) {
  const button = figure.querySelector('.motion');
  const pauseLabel = button.getAttribute('aria-label');
  const trigger = figure.querySelector('.score') || figure;
  let visible = !('IntersectionObserver' in window);
  let stopped = false;
  let started = false;
  let timer;

  function reveal() {
    figure.classList.remove('play', 'dealt');
    void figure.offsetWidth;
    figure.classList.add('play');
    started = true;
    timer = window.setTimeout(reveal, 10000);
  }

  function sync() {
    window.clearTimeout(timer);
    button.hidden = !motion.matches;
    if (!motion.matches || stopped) {
      figure.classList.remove('play', 'dealt');
      return;
    }
    if (!visible || document.hidden) {
      if (!started) figure.classList.add('play', 'dealt');
      return;
    }
    if (started && figure.classList.contains('play')) {
      timer = window.setTimeout(reveal, 10000);
    } else {
      reveal();
    }
  }

  button.addEventListener('click', () => {
    stopped = !stopped;
    button.classList.toggle('stopped', stopped);
    button.setAttribute('aria-label', stopped ? (button.dataset.resume || '自動再生を再開') : pauseLabel);
    sync();
  });
  motion.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      visible = entries[entries.length - 1].intersectionRatio >= 0.16;
      sync();
    }, {threshold: 0.16});
    observer.observe(trigger);
  }
  sync();
}

// Use the footer as the single source of language links and as a no-script fallback.
const languageLink = document.querySelector('header .locale-link');
const languages = document.getElementById('languages');
if (languageLink && languages) {
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = languageLink.className;
  toggle.title = languageLink.title;
  toggle.setAttribute('aria-label', languageLink.getAttribute('aria-label'));
  toggle.setAttribute('aria-expanded', 'false');
  toggle.append(...languageLink.childNodes);

  const panel = document.createElement('div');
  panel.id = 'language-options';
  panel.className = 'language-options';
  panel.hidden = true;
  panel.setAttribute('role', 'group');
  panel.setAttribute('aria-label', languages.getAttribute('aria-label'));
  for (const link of languages.querySelectorAll('a')) panel.append(link.cloneNode(true));
  toggle.setAttribute('aria-controls', panel.id);
  languageLink.replaceWith(toggle, panel);

  function setOpen(open) {
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (open) {
      const current = panel.querySelector('[aria-current]');
      panel.scrollTop = current ? current.offsetTop - panel.clientHeight / 2 : 0;
    }
  }
  toggle.addEventListener('click', () => setOpen(panel.hidden));
  panel.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link) return;
    if (link.hasAttribute('aria-current')) {
      event.preventDefault();
      toggle.focus({preventScroll: true});
    }
    setOpen(false);
  });
  function closeOutside(event) {
    if (!panel.hidden && !toggle.contains(event.target) && !panel.contains(event.target)) setOpen(false);
  }
  document.addEventListener('click', closeOutside);
  document.addEventListener('focusin', closeOutside);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !panel.hidden) {
      setOpen(false);
      toggle.focus({preventScroll: true});
    }
  });
}
