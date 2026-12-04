/* ==========================================================================
   Theme scripts, rewritten without jQuery.
   ========================================================================== */

(() => {
  'use strict';

  const root = document.documentElement;
  const isEnglish = (root.lang || '').toLowerCase().startsWith('en');
  const copyLabels = isEnglish
    ? { idle: 'Copy', copied: 'Copied', failed: 'Copy failed', aria: 'Copy code' }
    : { idle: '复制', copied: '已复制', failed: '复制失败', aria: '复制代码' };

  /* Theme: follow the OS until the reader picks a theme. -------------------- */

  const themeIcon = document.getElementById('theme-icon');
  const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
  const savedTheme = () => {
    try {
      return localStorage.getItem('theme');
    } catch (error) {
      return null;
    }
  };

  const setTheme = (theme) => {
    const useTheme =
      theme ||
      savedTheme() ||
      root.getAttribute('data-theme') ||
      (darkQuery.matches ? 'dark' : 'light');

    if (useTheme !== 'dark' && useTheme !== 'light') return;

    if (useTheme === 'dark') root.setAttribute('data-theme', 'dark');
    else root.removeAttribute('data-theme');

    if (themeIcon) {
      themeIcon.classList.toggle('fa-moon', useTheme === 'dark');
      themeIcon.classList.toggle('fa-sun', useTheme !== 'dark');
    }
  };

  const toggleTheme = () => {
    const newTheme = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem('theme', newTheme);
    } catch (error) {
      /* Keep the in-page toggle working when storage is unavailable. */
    }
    setTheme(newTheme);
  };

  setTheme();

  const onSchemeChange = (event) => {
    if (!savedTheme()) setTheme(event.matches ? 'dark' : 'light');
  };
  if (typeof darkQuery.addEventListener === 'function') darkQuery.addEventListener('change', onSchemeChange);
  else if (typeof darkQuery.addListener === 'function') darkQuery.addListener(onSchemeChange);

  const themeToggle = document.getElementById('theme-toggle');
  if (themeToggle) themeToggle.addEventListener('click', toggleTheme);

  /* Reading time: mixed Chinese/Latin, measured from the rendered article. -- */

  const readingContent = document.querySelector('.page__content');
  const readingTime = document.querySelector('.reading-time[data-reading-time]');
  if (readingContent && readingTime) {
    const readableCopy = readingContent.cloneNode(true);
    readableCopy.querySelectorAll('pre, code, nav, script, style, mjx-container').forEach((element) => element.remove());
    const readableText = readableCopy.textContent.replace(/\s+/g, ' ').trim();
    const cjkPattern = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g;
    const cjkCharacters = (readableText.match(cjkPattern) || []).length;
    const latinText = readableText.replace(cjkPattern, ' ');
    const latinWords = latinText.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) || [];
    const readingMinutes = Math.max(1, Math.ceil(cjkCharacters / 450 + latinWords.length / 220));
    readingTime.textContent = isEnglish
      ? `About ${readingMinutes} min read`
      : `约 ${readingMinutes} 分钟阅读`;
  }

  /* Heading permalinks ------------------------------------------------------ */

  document.querySelectorAll('.page__content h2[id], .page__content h3[id]').forEach((heading) => {
    if (heading.querySelector('.heading-permalink')) return;
    const permalink = document.createElement('a');
    permalink.className = 'heading-permalink';
    permalink.href = `#${heading.id}`;
    permalink.setAttribute(
      'aria-label',
      isEnglish ? `Link to “${heading.textContent.trim()}”` : `链接到“${heading.textContent.trim()}”`
    );
    permalink.title = isEnglish ? 'Link to this section' : '此节链接';
    permalink.textContent = '#';
    heading.append(permalink);
  });

  /* Table of contents, built outside the reading column --------------------- */

  const pageToc = document.querySelector('[data-page-toc]');
  const pageTocNav = pageToc && pageToc.querySelector('.page__toc-nav');
  const pageTocToggle = pageToc && pageToc.querySelector('.page__toc-toggle');
  const articleHeadings = Array.from(document.querySelectorAll('.page__content h2[id]'));

  if (pageToc && pageTocNav && pageTocToggle && articleHeadings.length > 1) {
    document.querySelectorAll('.page__content > .article-toc').forEach((inlineToc) => inlineToc.remove());

    const tocList = document.createElement('ol');
    tocList.className = 'page__toc-list';
    const tocLinks = new Map();

    articleHeadings.forEach((heading) => {
      const item = document.createElement('li');
      const link = document.createElement('a');
      const headingCopy = heading.cloneNode(true);
      headingCopy.querySelectorAll('.heading-permalink').forEach((permalink) => permalink.remove());

      item.className = 'page__toc-item';
      link.href = `#${heading.id}`;
      link.textContent = headingCopy.textContent.trim();
      link.className = 'page__toc-link';
      item.append(link);
      tocList.append(item);
      tocLinks.set(heading.id, link);
    });

    pageTocNav.append(tocList);
    pageToc.hidden = false;
    pageToc.closest('.page__post-layout').classList.add('has-toc');
    pageToc.closest('.page--with-toc').classList.add('has-toc');

    const mobileToc = window.matchMedia('(max-width: 1350px)');
    const syncTocState = () => {
      const isOpen = pageToc.classList.contains('is-open');
      pageTocToggle.setAttribute('aria-expanded', String(isOpen));
    };

    pageTocToggle.addEventListener('click', () => {
      pageToc.classList.toggle('is-open');
      syncTocState();
    });

    tocLinks.forEach((link) => {
      link.addEventListener('click', () => {
        if (!mobileToc.matches) return;
        pageToc.classList.remove('is-open');
        pageTocToggle.setAttribute('aria-expanded', 'false');
      });
    });

    if (typeof mobileToc.addEventListener === 'function') {
      mobileToc.addEventListener('change', syncTocState);
    } else {
      mobileToc.addListener(syncTocState);
    }
    syncTocState();

    let activeHeadingId = '';
    let tocScrollQueued = false;
    const updateActiveTocLink = () => {
      tocScrollQueued = false;
      const activationLine = 112;
      let currentHeading = articleHeadings[0];

      articleHeadings.forEach((heading) => {
        if (heading.getBoundingClientRect().top <= activationLine) currentHeading = heading;
      });

      if (!currentHeading || currentHeading.id === activeHeadingId) return;
      activeHeadingId = currentHeading.id;
      tocLinks.forEach((link, headingId) => {
        const isActive = headingId === activeHeadingId;
        link.classList.toggle('is-active', isActive);
        if (isActive) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });

      const activeLink = tocLinks.get(activeHeadingId);
      const scrollContainer = pageToc.querySelector('.page__toc-inner');
      if (!activeLink || !scrollContainer || mobileToc.matches || !pageToc.classList.contains('is-open')) return;
      const linkBounds = activeLink.getBoundingClientRect();
      const containerBounds = scrollContainer.getBoundingClientRect();
      if (linkBounds.top < containerBounds.top + 44) {
        scrollContainer.scrollTop -= containerBounds.top + 44 - linkBounds.top;
      } else if (linkBounds.bottom > containerBounds.bottom - 12) {
        scrollContainer.scrollTop += linkBounds.bottom - containerBounds.bottom + 12;
      }
    };

    const queueActiveTocUpdate = () => {
      if (tocScrollQueued) return;
      tocScrollQueued = true;
      window.requestAnimationFrame(updateActiveTocLink);
    };

    window.addEventListener('scroll', queueActiveTocUpdate, { passive: true });
    window.addEventListener('resize', queueActiveTocUpdate);
    updateActiveTocLink();
  }

  /* Copy buttons for source-code blocks only -------------------------------- */

  document.querySelectorAll('.page__content pre').forEach((pre) => {
    const code = pre.querySelector('code');
    if (!code || code.matches('.language-mermaid, .language-plotly')) return;

    let container = pre.closest('div.highlighter-rouge, figure.highlight');
    if (!container) {
      container = document.createElement('div');
      container.className = 'code-block';
      pre.replaceWith(container);
      container.append(pre);
    }

    if (container.querySelector('.code-copy-button')) return;
    container.classList.add('has-copy-button');

    const copyButton = document.createElement('button');
    copyButton.className = 'code-copy-button';
    copyButton.type = 'button';
    copyButton.textContent = copyLabels.idle;
    copyButton.setAttribute('aria-label', copyLabels.aria);

    copyButton.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(code.textContent);
        copyButton.textContent = copyLabels.copied;
        copyButton.classList.add('is-copied');
      } catch (error) {
        copyButton.textContent = copyLabels.failed;
      }

      window.setTimeout(() => {
        copyButton.textContent = copyLabels.idle;
        copyButton.classList.remove('is-copied');
      }, 1600);
    });

    container.append(copyButton);
  });

  /* Article images: keep the first one eager, defer the rest --------------- */

  const articleContent = document.querySelector('.page__content');
  if (articleContent) {
    Array.from(articleContent.querySelectorAll('img')).forEach((image, index) => {
      image.decoding = 'async';
      if (index === 0 || image.hasAttribute('loading')) return;
      image.loading = 'lazy';
    });
  }

  /* Back to top ------------------------------------------------------------- */

  const backToTop = document.querySelector('.back-to-top');
  if (backToTop) {
    const updateBackToTop = () => backToTop.classList.toggle('is-visible', window.scrollY > 720);
    window.addEventListener('scroll', updateBackToTop, { passive: true });
    updateBackToTop();

    backToTop.addEventListener('click', () => {
      backToTop.classList.remove('is-visible');
      window.scrollTo(0, 0);
    });
  }

  /* Sticky footer: reserve its height without polling ----------------------- */

  const footer = document.querySelector('.page__footer');
  if (footer) {
    const syncFooterSpace = () => {
      const style = window.getComputedStyle(footer);
      const margins = (parseFloat(style.marginTop) || 0) + (parseFloat(style.marginBottom) || 0);
      document.body.style.marginBottom = `${Math.ceil(footer.getBoundingClientRect().height + margins)}px`;
    };

    syncFooterSpace();
    if ('ResizeObserver' in window) new ResizeObserver(syncFooterSpace).observe(footer);
    else window.addEventListener('resize', syncFooterSpace);
  }

  /* Same-page anchors: smooth scroll, tolerant of percent-encoded CJK ids --- */

  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', (event) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) return;

      const encodedId = link.hash.slice(1);
      if (!encodedId) return;

      let targetId;
      try {
        targetId = decodeURIComponent(encodedId);
      } catch (error) {
        return;
      }

      const target = document.getElementById(targetId);
      if (!target) return;

      event.preventDefault();
      const mastheadHeight = document.querySelector('.masthead')?.offsetHeight || 70;
      const novelToolbarHeight = document.querySelector('.novel-reader__toolbar')?.offsetHeight || 0;
      const targetTop = target.getBoundingClientRect().top + window.scrollY - mastheadHeight - novelToolbarHeight;
      window.scrollTo({ top: targetTop, behavior: 'smooth' });
      window.history.pushState(null, '', link.hash);
    });
  });
})();
