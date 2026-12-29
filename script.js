(() => {
  const root = document.documentElement;
  const header = document.getElementById('siteHeader');
  const scrollBar = document.getElementById('scrollBar');
  const themeToggle = document.getElementById('themeToggle');
  const themeLabel = document.getElementById('themeLabel');
  const storageKey = 'pks-theme';
  const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  // Theme toggle (follows OS by default, remembers explicit choice).
  const resolvedTheme = () => {
    const forced = root.dataset.theme;
    if (forced === 'light' || forced === 'dark') return forced;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  };

  const syncTheme = () => {
    const next = resolvedTheme() === 'dark' ? 'light' : 'dark';
    themeLabel.textContent = next === 'dark' ? 'Dark' : 'Light';
    themeToggle.setAttribute('aria-label', `Switch to ${next} theme`);
  };

  syncTheme();

  themeToggle.addEventListener('click', () => {
    const next = resolvedTheme() === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try {
      localStorage.setItem(storageKey, next);
    } catch {}
    syncTheme();
  });

  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
    if (!root.dataset.theme) syncTheme();
  });

  // Scroll hairline border + compositor-only reading progress.
  let rafId = null;
  const updateScroll = () => {
    rafId = null;
    const y = window.scrollY || 0;
    header?.classList.toggle('scrolled', y > 8);
    if (scrollBar) {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const progress = Math.min(1, Math.max(0, y / max));
      scrollBar.style.transform = `scaleX(${progress})`;
    }
  };
  const onScroll = () => {
    if (rafId === null) rafId = requestAnimationFrame(updateScroll);
  };
  updateScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });

  // Scroll-spy active state in top nav.
  const navLinks = [...document.querySelectorAll('.site-nav a[href^="#"]')];
  const sections = navLinks
    .map(link => document.querySelector(link.getAttribute('href')))
    .filter(Boolean);

  if ('IntersectionObserver' in window && sections.length) {
    const setActive = id => {
      for (const link of navLinks) {
        if (link.getAttribute('href') === `#${id}`) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      }
    };
    const observer = new IntersectionObserver(entries => {
      const visible = entries
        .filter(entry => entry.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible[0]) setActive(visible[0].target.id);
    }, {
      rootMargin: '-18% 0px -65% 0px',
      threshold: 0
    });
    for (const section of sections) observer.observe(section);
  }

  // Sliding filter pill with interruptible WAAPI animation.
  const filterTrack = document.getElementById('filterTrack');
  const filterPill = document.getElementById('filterPill');
  const filterBtns = [...document.querySelectorAll('.filter-btn[data-filter]')];
  const projects = [...document.querySelectorAll('.project[data-tags]')];
  let pillAnim = null;

  const moveFilterPill = (target, animate) => {
    if (!filterTrack || !filterPill || !target) return;
    const tr = filterTrack.getBoundingClientRect();
    const br = target.getBoundingClientRect();
    if (!tr.width || !br.width) return;

    const borderX = filterTrack.clientLeft || 0;
    const toX = br.left - tr.left - borderX;
    const toW = br.width;

    if (!animate || reducedMotion() || !filterPill.animate) {
      pillAnim?.cancel();
      filterTrack.style.setProperty('--fp-x', `${toX}px`);
      filterTrack.style.setProperty('--fp-w', `${toW}px`);
      return;
    }

    const cur = filterPill.getBoundingClientRect();
    const fromX = cur.left - tr.left - borderX;
    const fromW = cur.width || toW;
    pillAnim?.cancel();
    filterTrack.style.setProperty('--fp-x', `${toX}px`);
    filterTrack.style.setProperty('--fp-w', `${toW}px`);
    pillAnim = filterPill.animate([
      { transform: `translateX(${fromX}px)`, width: `${fromW}px` },
      { transform: `translateX(${toX}px)`, width: `${toW}px` }
    ], {
      duration: 240,
      easing: 'cubic-bezier(0.77, 0, 0.175, 1)'
    });
  };

  if (filterBtns.length && projects.length) {
    const activeBtn = filterBtns.find(b => b.getAttribute('aria-pressed') === 'true') || filterBtns[0];
    moveFilterPill(activeBtn, false);
    document.fonts?.ready?.then(() => {
      const current = filterBtns.find(b => b.getAttribute('aria-pressed') === 'true') || filterBtns[0];
      moveFilterPill(current, false);
    });
    window.addEventListener('resize', () => {
      const current = filterBtns.find(b => b.getAttribute('aria-pressed') === 'true') || filterBtns[0];
      moveFilterPill(current, false);
    }, { passive: true });

    for (const btn of filterBtns) {
      btn.addEventListener('click', () => {
        const chosen = btn.dataset.filter;
        for (const other of filterBtns) {
          other.setAttribute('aria-pressed', String(other === btn));
        }
        moveFilterPill(btn, true);

        let shown = 0;
        for (const project of projects) {
          const tags = (project.dataset.tags || '').split(/\s+/);
          const visible = chosen === 'all' || tags.includes(chosen);
          project.hidden = !visible;
          project.style.borderTop = visible && shown > 0 ? '' : '0';
          project.style.paddingTop = visible && shown > 0 ? '' : '0';
          if (visible) {
            if (!reducedMotion() && project.animate) {
              project.animate([
                { opacity: 0.4, transform: 'translateY(8px)' },
                { opacity: 1, transform: 'none' }
              ], {
                duration: 220,
                delay: Math.min(shown * 40, 120),
                easing: 'cubic-bezier(0.23, 1, 0.32, 1)'
              });
            }
            shown += 1;
          }
        }
      });
    }
  }

  // Smooth expandable engineering notes per project.
  for (const toggle of document.querySelectorAll('.notes-toggle[aria-controls]')) {
    const panel = document.getElementById(toggle.getAttribute('aria-controls'));
    if (!panel) continue;
    toggle.addEventListener('click', () => {
      const open = toggle.getAttribute('aria-expanded') === 'true';
      if (open) {
        toggle.setAttribute('aria-expanded', 'false');
        panel.classList.remove('is-open');
        const finish = () => {
          if (toggle.getAttribute('aria-expanded') === 'false') panel.hidden = true;
        };
        if (reducedMotion()) finish();
        else setTimeout(finish, 240);
      } else {
        toggle.setAttribute('aria-expanded', 'true');
        panel.hidden = false;
        requestAnimationFrame(() => panel.classList.add('is-open'));
      }
    });
  }

  // One-click email copy with timer guard.
  const copyBtn = document.getElementById('copyEmail');
  if (copyBtn) {
    const textEl = copyBtn.querySelector('.copy-text') || copyBtn;
    let timer = null;
    copyBtn.addEventListener('click', async () => {
      const email = copyBtn.dataset.email;
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      try {
        await navigator.clipboard.writeText(email);
        textEl.textContent = 'Copied';
        copyBtn.classList.add('is-copied');
      } catch {
        textEl.textContent = email;
        copyBtn.classList.remove('is-copied');
      }
      timer = setTimeout(() => {
        timer = null;
        textEl.textContent = 'Copy email';
        copyBtn.classList.remove('is-copied');
      }, 1800);
    });
  }
})();
