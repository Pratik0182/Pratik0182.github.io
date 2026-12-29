(() => {
  const root = document.documentElement;
  const toggle = document.getElementById('themeToggle');
  const label = document.getElementById('themeLabel');
  const storageKey = 'pks-theme';

  const resolvedTheme = () => {
    const forced = root.dataset.theme;
    if (forced === 'light' || forced === 'dark') return forced;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  };

  const syncThemeButton = () => {
    const current = resolvedTheme();
    const next = current === 'dark' ? 'light' : 'dark';
    label.textContent = next === 'dark' ? 'Dark theme' : 'Light theme';
    toggle.setAttribute('aria-label', `Switch to ${next} theme`);
  };

  syncThemeButton();

  toggle.addEventListener('click', () => {
    const next = resolvedTheme() === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try {
      localStorage.setItem(storageKey, next);
    } catch {}
    syncThemeButton();
  });

  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
    if (!root.dataset.theme) syncThemeButton();
  });

  // Highlight active section in left navigation rail.
  const links = [...document.querySelectorAll('.toc a[href^="#"]')];
  const sections = links
    .map(link => document.querySelector(link.getAttribute('href')))
    .filter(Boolean);

  if ('IntersectionObserver' in window && sections.length) {
    const setActive = id => {
      for (const link of links) {
        const match = link.getAttribute('href') === `#${id}`;
        if (match) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      }
    };

    const observer = new IntersectionObserver(entries => {
      const visible = entries
        .filter(entry => entry.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible[0]) setActive(visible[0].target.id);
    }, {
      rootMargin: '-12% 0px -65% 0px',
      threshold: 0
    });

    for (const section of sections) observer.observe(section);
  }

  // Project area filter.
  const filterBtns = [...document.querySelectorAll('.filter-btn[data-filter]')];
  const projects = [...document.querySelectorAll('.project[data-tags]')];
  if (filterBtns.length && projects.length) {
    for (const btn of filterBtns) {
      btn.addEventListener('click', () => {
        const chosen = btn.dataset.filter;
        for (const other of filterBtns) {
          other.setAttribute('aria-pressed', String(other === btn));
        }
        let shown = 0;
        for (const project of projects) {
          const tags = (project.dataset.tags || '').split(/\s+/);
          const visible = chosen === 'all' || tags.includes(chosen);
          project.hidden = !visible;
          project.style.borderTop = visible && shown > 0 ? '' : '0';
          project.style.paddingTop = visible && shown > 0 ? '' : '0';
          if (visible) shown += 1;
        }
      });
    }
  }

  // One-click email copy with timer guard.
  const copyBtn = document.getElementById('copyEmail');
  if (copyBtn) {
    let timer = null;
    copyBtn.addEventListener('click', async () => {
      const email = copyBtn.dataset.email;
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      try {
        await navigator.clipboard.writeText(email);
        copyBtn.textContent = 'Copied';
      } catch {
        copyBtn.textContent = email;
      }
      timer = setTimeout(() => {
        timer = null;
        copyBtn.textContent = 'Copy email';
      }, 1800);
    });
  }
})();
