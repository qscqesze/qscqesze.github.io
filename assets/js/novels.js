(() => {
  'use strict';
  const key = (id) => `qscq:novel:${id}`;
  const read = (name) => {
    try { return JSON.parse(localStorage.getItem(name)); } catch (_) { return null; }
  };
  const write = (name, value) => {
    try { localStorage.setItem(name, JSON.stringify(value)); } catch (_) { /* Reading works without storage. */ }
  };

  document.querySelectorAll('[data-novel]').forEach((element) => {
    const saved = read(key(element.dataset.novel));
    let urls;
    try { urls = JSON.parse(element.dataset.chapterUrls); } catch (_) { return; }
    if (!saved || !Array.isArray(urls) || !urls.includes(saved.chapter)) return;
    const link = element.querySelector('[data-novel-resume]');
    if (!link) return;
    link.href = `${saved.chapter}?resume=1`;
    link.textContent = '继续阅读 →';
    const note = element.querySelector('[data-resume-note]');
    if (note) {
      note.textContent = `上次读到第 ${urls.indexOf(saved.chapter) + 1} ${element.dataset.novelUnit || '节'} · 也可以从目录重新开始`;
      note.hidden = false;
    }
  });

  const reader = document.querySelector('[data-novel-reader]');
  if (!reader) return;
  const text = reader.querySelector('[data-novel-text]');
  const progress = reader.querySelector('progress');
  const fontTools = reader.querySelector('[data-font-tools]');
  const storageKey = key(reader.dataset.novelReader);
  const saved = read(storageKey);
  const masthead = document.querySelector('.masthead');
  const toolbar = reader.querySelector('.novel-reader__toolbar');
  const updateHeader = () => {
    reader.style.setProperty('--novel-nav-height', `${Math.ceil(masthead?.getBoundingClientRect().height || 70)}px`);
  };
  updateHeader();
  if (masthead && 'ResizeObserver' in window) new ResizeObserver(updateHeader).observe(masthead);
  let fontSize = read('qscq:novel:font-size');
  if (!Number.isInteger(fontSize) || fontSize < 16 || fontSize > 26) {
    fontSize = window.matchMedia('(max-width: 650px)').matches ? 18 : 19;
  }
  const applyFont = () => {
    text.style.setProperty('--novel-font-size', `${fontSize}px`);
    fontTools.querySelectorAll('button').forEach((button) => {
      button.disabled = Number(button.dataset.fontChange) < 0 ? fontSize <= 16 : fontSize >= 26;
    });
  };
  applyFont();
  fontTools.hidden = false;
  progress.hidden = false;

  const geometry = () => ({
    top: text.getBoundingClientRect().top + window.scrollY - (masthead?.offsetHeight || 70) - toolbar.offsetHeight - 20,
    distance: Math.max(1, text.offsetHeight - window.innerHeight / 2)
  });
  const fraction = () => {
    const { top, distance } = geometry();
    return Math.max(0, Math.min(1, (window.scrollY - top) / distance));
  };
  const saveProgress = () => {
    const position = fraction();
    progress.value = Math.round(position * 100);
    write(storageKey, { chapter: reader.dataset.chapterUrl, position });
  };

  fontTools.addEventListener('click', (event) => {
    const button = event.target.closest('[data-font-change]');
    if (!button) return;
    const position = fraction();
    const inText = window.scrollY >= geometry().top;
    fontSize = Math.max(16, Math.min(26, fontSize + Number(button.dataset.fontChange)));
    applyFont();
    write('qscq:novel:font-size', fontSize);
    if (inText) {
      const { top, distance } = geometry();
      window.scrollTo(0, top + distance * position);
    }
    saveProgress();
  });

  const contents = reader.querySelector('details');
  document.addEventListener('click', (event) => {
    if (!contents.contains(event.target)) contents.open = false;
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && contents.open) {
      contents.open = false;
      contents.querySelector('summary').focus();
    }
  });

  // Restore only after clicking Continue; direct chapter links always start at the top.
  const shouldResume = new URLSearchParams(window.location.search).get('resume') === '1';
  if (shouldResume && saved && saved.chapter === reader.dataset.chapterUrl && Number.isFinite(saved.position)) {
    const { top, distance } = geometry();
    window.scrollTo(0, top + distance * Math.max(0, Math.min(1, saved.position)));
  }
  saveProgress();
  let timer;
  window.addEventListener('scroll', () => {
    if (timer) return;
    timer = window.setTimeout(() => { timer = null; saveProgress(); }, 250);
  }, { passive: true });
  window.addEventListener('pagehide', saveProgress);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') saveProgress();
  });
})();
