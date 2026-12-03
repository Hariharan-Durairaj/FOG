(() => {
  'use strict';

  const root = new URL(document.documentElement.dataset.root || './', location.href).href;
  const $ = (selector, el = document) => el.querySelector(selector);
  const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const ICON_CLOSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const ICON_SHARE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V4"/><path d="M8 8l4-4 4 4"/><path d="M6 12v7a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-7"/></svg>';

  // ---------- Messages ----------
  const toastEl = $('#toast');
  let toastTimer;
  function toast(message, { keep = false } = {}) {
    if (!toastEl) return;
    clearTimeout(toastTimer);
    toastEl.textContent = message;
    toastEl.hidden = false;
    if (!keep) toastTimer = setTimeout(() => (toastEl.hidden = true), 7000);
  }

  // ---------- Offline notice ----------
  const offlineEl = $('#offline');
  const showConnection = () => offlineEl && (offlineEl.hidden = navigator.onLine);
  addEventListener('online', showConnection);
  addEventListener('offline', showConnection);
  showConnection();

  // ---------- Offline copy and updates ----------
  const UPDATED = 'The guide has been updated with the latest information.';
  let swRegistration = null;
  if ('serviceWorker' in navigator) {
    const sw = navigator.serviceWorker;
    const firstVisit = !sw.controller;
    const here = decodeURIComponent(location.href.split(/[?#]/)[0].slice(root.length)).replace(/(^|\/)$/, '$1index.html');

    try {
      if (sessionStorage.getItem('fog-updated')) {
        sessionStorage.removeItem('fog-updated');
        toast(UPDATED);
      }
    } catch {}

    sw.addEventListener('message', (event) => {
      const data = event.data || {};
      if (data.type === 'progress' && firstVisit) {
        toast(`Saving the guide to this device… ${Math.round((data.done / data.total) * 100)}%`, { keep: true });
      } else if (data.type === 'ready') {
        if (firstVisit) return toast('Saved to this device. The guide now works without a connection.');
        const affectsPage = data.changed.some((file) => file === here || file.startsWith('assets/'));
        if (!affectsPage) return toast(UPDATED);
        try {
          sessionStorage.setItem('fog-updated', '1');
        } catch {}
        location.reload();
      }
    });

    sw.register(`${root}sw.js`, { scope: root, updateViaCache: 'none' })
      .then((registration) => {
        swRegistration = registration;
        const check = () => navigator.onLine && registration.update().catch(() => {});
        addEventListener('online', check);
        document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check());
        setInterval(check, 15 * 60 * 1000);
      })
      .catch(() => {});
    navigator.storage?.persist?.().catch(() => {});
  }

  // ---------- Add to phone (card on Home and an item in the menu) ----------
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const phone = ios || /Android/.test(ua) || navigator.userAgentData?.mobile === true;
  const standalone = matchMedia('(display-mode: standalone)');
  const installed = () => standalone.matches || navigator.standalone === true;
  const canInstall = () => phone && !installed();
  let installPrompt = null;
  addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installPrompt = event;
  });
  async function openInstall() {
    if (installPrompt) {
      installPrompt.prompt();
      await installPrompt.userChoice.catch(() => {});
      installPrompt = null;
      return;
    }
    const steps = ios
      ? [`Tap <strong>Share</strong> ${ICON_SHARE}`, 'Choose <strong>Add to Home Screen</strong>', 'Tap <strong>Add</strong>']
      : ['Open the browser menu <strong>⋮</strong>', 'Choose <strong>Install app</strong> or <strong>Add to Home screen</strong>', 'Tap <strong>Install</strong>'];
    const sheet = document.createElement('dialog');
    sheet.className = 'sheet';
    sheet.innerHTML = `<h2>Add the guide to your phone</h2><ol>${steps.map((s) => `<li>${s}</li>`).join('')}</ol><form method="dialog"><button>Close</button></form>`;
    sheet.addEventListener('close', () => sheet.remove());
    sheet.addEventListener('click', (event) => event.target === sheet && sheet.close());
    document.body.append(sheet);
    sheet.showModal();
  }

  const installBtn = $('#install');
  const installCard = $('#install-card');
  if (installBtn && installCard) {
    const DISMISSED = 'fog-install-closed';
    const closed = () => {
      try {
        return localStorage.getItem(DISMISSED) === '1';
      } catch {
        return false;
      }
    };
    const show = (visible) => {
      installCard.hidden = !visible;
      installBtn.hidden = !visible;
    };
    const refresh = () => show(canInstall() && !closed());
    addEventListener('appinstalled', () => show(false));
    $('#install-close')?.addEventListener('click', () => {
      try {
        localStorage.setItem(DISMISSED, '1');
      } catch {}
      show(false);
    });
    standalone.addEventListener?.('change', refresh);
    refresh();
    installBtn.addEventListener('click', openInstall);
  }

  // ---------- Theme: light unless the user picks Dark or Match phone in the menu ----------
  const THEME = 'fog-theme';
  const darkQuery = matchMedia('(prefers-color-scheme: dark)');
  const themeChoice = () => {
    try {
      return localStorage.getItem(THEME) || 'light';
    } catch {
      return 'light';
    }
  };
  const applyTheme = () => {
    const choice = themeChoice();
    const dark = choice === 'dark' || (choice === 'auto' && darkQuery.matches);
    if (dark) document.documentElement.dataset.theme = 'dark';
    else delete document.documentElement.dataset.theme;
    // Phone browser bar follows the header navy (darker in dark mode)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--ink').trim());
  };
  darkQuery.addEventListener?.('change', applyTheme);
  applyTheme();

  // ---------- Text size (menu): Normal, Large, Larger ----------
  const TEXT_SIZE = 'fog-text-size';
  const sizeChoice = () => {
    try {
      return localStorage.getItem(TEXT_SIZE) || 'normal';
    } catch {
      return 'normal';
    }
  };
  const applySize = () => {
    const size = sizeChoice();
    if (size === 'large' || size === 'larger') document.documentElement.dataset.textSize = size;
    else delete document.documentElement.dataset.textSize;
  };
  applySize();

  // ---------- Recently viewed: the last 5 documents opened on this device ----------
  const RECENT = 'fog-recent';
  const readRecent = () => {
    try {
      const list = JSON.parse(localStorage.getItem(RECENT) || '[]');
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  };
  if (document.body.classList.contains('doc')) {
    const title = $('main h1')?.textContent.trim();
    const where = [...document.querySelectorAll('.crumbs a')].pop()?.textContent.trim() || '';
    const path = location.pathname;
    if (title) {
      const list = [{ path, title, where }, ...readRecent().filter((item) => item.path !== path)].slice(0, 5);
      try {
        localStorage.setItem(RECENT, JSON.stringify(list));
      } catch {}
    }
  }

  // ---------- Menu ----------
  const menu = $('#menu');
  if (menu) {
    const status = $('#menu-status');
    const menuInstall = $('#menu-install');
    const showStatus = () => {
      if (!('serviceWorker' in navigator)) status.textContent = 'This browser cannot keep a copy for use without signal.';
      else if (navigator.serviceWorker.controller) status.textContent = 'Saved on this device. Works without signal.';
      else status.textContent = 'Not saved yet. Keep the guide open with signal for a minute to save it.';
    };
    const recentList = $('#recent-list');
    const recentEmpty = $('#recent-empty');
    const showRecent = () => {
      const list = readRecent().filter((item) => item.path !== location.pathname || !document.body.classList.contains('doc'));
      recentList.innerHTML = list
        .map((item) => `<li><a href="${escapeHtml(item.path)}"><b>${escapeHtml(item.title)}</b>${item.where ? `<small>${escapeHtml(item.where)}</small>` : ''}</a></li>`)
        .join('');
      recentList.hidden = !list.length;
      recentEmpty.hidden = !!list.length;
    };
    const report = $('#menu-report');
    $('#menu-btn')?.addEventListener('click', () => {
      const choice = themeChoice();
      for (const radio of menu.querySelectorAll('input[name="theme"]')) radio.checked = radio.value === choice;
      const size = sizeChoice();
      for (const radio of menu.querySelectorAll('input[name="text-size"]')) radio.checked = radio.value === size;
      showRecent();
      if (report) {
        const page = $('main h1')?.textContent.trim() || document.title;
        const subject = `FOG: problem with "${page}"`;
        const body = `Page: ${location.href.split('#')[0]}\n\nWhat is wrong or missing:\n\n`;
        report.href = `mailto:${report.dataset.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      }
      showStatus();
      menuInstall.hidden = !canInstall();
      menu.showModal();
    });
    $('#menu-close').addEventListener('click', () => menu.close());
    // A tap outside the panel closes it
    menu.addEventListener('click', (event) => event.target === menu && menu.close());
    // Swiping the panel to the left closes it: it follows the finger and springs back if the swipe is short.
    // Up and down movements are left to scrolling.
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
    let startX = 0;
    let startY = 0;
    let shift = 0;
    let swipe = null; // null = undecided, true = sideways swipe, false = scroll
    const resetSwipe = () => {
      menu.style.transition = '';
      menu.style.transform = '';
    };
    menu.addEventListener(
      'touchstart',
      (event) => {
        if (event.touches.length !== 1) return;
        startX = event.touches[0].clientX;
        startY = event.touches[0].clientY;
        shift = 0;
        swipe = null;
        menu.style.transition = 'none';
      },
      { passive: true },
    );
    menu.addEventListener(
      'touchmove',
      (event) => {
        if (swipe === false || event.touches.length !== 1) return;
        const dx = event.touches[0].clientX - startX;
        const dy = event.touches[0].clientY - startY;
        if (swipe === null) {
          if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
          swipe = Math.abs(dx) > Math.abs(dy) && dx < 0;
          if (!swipe) return;
        }
        shift = Math.min(0, dx);
        menu.style.transform = `translateX(${shift}px)`;
      },
      { passive: true },
    );
    const endSwipe = () => {
      if (!swipe) return resetSwipe();
      swipe = null;
      const width = menu.offsetWidth;
      if (shift < -Math.min(90, width * 0.3)) {
        menu.style.transition = reduceMotion.matches ? 'none' : 'transform .16s ease-out';
        menu.style.transform = `translateX(${-width}px)`;
        setTimeout(() => {
          menu.close();
          resetSwipe();
        }, reduceMotion.matches ? 0 : 160);
      } else {
        menu.style.transition = reduceMotion.matches ? 'none' : 'transform .16s ease-out';
        menu.style.transform = '';
      }
    };
    menu.addEventListener('touchend', endSwipe);
    menu.addEventListener('touchcancel', endSwipe);
    menu.addEventListener('change', (event) => {
      const { name, value } = event.target;
      if (name !== 'theme' && name !== 'text-size') return;
      try {
        localStorage.setItem(name === 'theme' ? THEME : TEXT_SIZE, value);
      } catch {}
      if (name === 'theme') applyTheme();
      else applySize();
    });
    $('#menu-update').addEventListener('click', async () => {
      if (!navigator.onLine) return toast('Needs signal to check for updates.');
      if (!swRegistration) return toast('Updates are not available in this browser.');
      toast('Checking for updates…', { keep: true });
      try {
        await swRegistration.update();
        if (swRegistration.installing || swRegistration.waiting) toast('Downloading the latest version…', { keep: true });
        else toast('The guide is up to date.');
      } catch {
        toast('Could not check for updates. Try again with better signal.');
      }
    });
    menuInstall.addEventListener('click', () => {
      menu.close();
      openInstall();
    });
  }

  // ---------- Search (every page) ----------
  const searchForm = $('#search');
  if (searchForm) {
    const input = $('#q');
    const clear = $('#q-clear');
    const results = $('#results');
    const resultsWrap = $('#results-wrap');
    const content = $('#content');
    const toggle = $('#search-toggle');
    const phone = matchMedia('(max-width: 699px)');
    const setOpen = (open) => {
      document.body.classList.toggle('search-open', open);
      toggle?.setAttribute('aria-expanded', String(open));
    };
    const show = (showResults) => {
      resultsWrap.hidden = !showResults;
      content.hidden = showResults;
    };
    toggle?.addEventListener('click', () => {
      const open = !document.body.classList.contains('search-open');
      setOpen(open);
      if (open) input.focus();
      else if (input.value) {
        input.value = '';
        run();
      }
    });
    const WORD = /[\p{L}\p{N}]+/gu;
    let engine;
    let latest = 0;

    const loadScript = (src) =>
      new Promise((resolve, reject) => {
        const el = document.createElement('script');
        el.src = src;
        el.onload = resolve;
        el.onerror = reject;
        document.head.append(el);
      });

    function load() {
      engine ||= Promise.all([fetch(`${root}search.json`).then((r) => r.json()), loadScript(`${root}assets/minisearch.js`)])
        .then(([items]) => {
          const index = new MiniSearch({
            idField: 'id',
            fields: ['title', 'where', 'text'],
            searchOptions: { boost: { title: 6, where: 2 }, prefix: true, fuzzy: (term) => (term.length > 3 ? 0.2 : 0), combineWith: 'AND' },
          });
          index.addAll(items.map((item, id) => ({ id, ...item })));
          return { index, items };
        })
        .catch((error) => {
          engine = null;
          throw error;
        });
      return engine;
    }

    function highlight(text, terms) {
      let out = '';
      let last = 0;
      for (const match of text.matchAll(WORD)) {
        if (!terms.has(match[0].toLowerCase())) continue;
        out += `${escapeHtml(text.slice(last, match.index))}<mark>${escapeHtml(match[0])}</mark>`;
        last = match.index + match[0].length;
      }
      return out + escapeHtml(text.slice(last));
    }

    function snippet(text, terms) {
      if (!text) return '';
      let at = -1;
      for (const match of text.matchAll(WORD)) {
        if (terms.has(match[0].toLowerCase())) {
          at = match.index;
          break;
        }
      }
      let start = Math.max(0, (at < 0 ? 0 : at) - 70);
      if (start > 0) start = text.indexOf(' ', start) + 1 || start;
      let end = Math.min(text.length, start + 180);
      if (end < text.length) end = text.lastIndexOf(' ', end) > start ? text.lastIndexOf(' ', end) : end;
      return `${start > 0 ? '… ' : ''}${highlight(text.slice(start, end), terms)}${end < text.length ? ' …' : ''}`;
    }

    async function run() {
      const query = input.value.trim();
      const ticket = ++latest;
      clear.hidden = !input.value;
      history.replaceState(null, '', query ? `#q=${encodeURIComponent(query)}` : location.pathname + location.search);
      if (!query) {
        show(false);
        return;
      }
      let found;
      try {
        const { index, items } = await load();
        if (ticket !== latest) return;
        let hits = index.search(query);
        if (!hits.length) hits = index.search(query, { combineWith: 'OR' });
        found = hits.slice(0, 50).map((hit) => ({ item: items[hit.id], terms: new Set(hit.terms) }));
      } catch {
        results.innerHTML = '<p class="empty">Search is not available right now.</p>';
        show(true);
        return;
      }
      results.innerHTML = found.length
        ? `<p class="results-count">${found.length} result${found.length === 1 ? '' : 's'}</p>` +
          found
            .map(({ item, terms }) => {
              const text = snippet(item.text, terms);
              return `<a class="result" href="${escapeHtml(root + item.url)}"><span class="result-title">${highlight(item.title, terms)}</span>${
                item.where ? `<span class="result-where">${highlight(item.where, terms)}</span>` : ''
              }${text ? `<span class="result-text">${text}</span>` : ''}</a>`;
            })
            .join('')
        : `<div class="empty empty-help"><p><strong>Nothing found for “${escapeHtml(query)}”.</strong></p><p>Check the spelling, or try fewer or shorter words, for example “burn” or “chainsaw”.</p><p><a href="${escapeHtml(root)}sections/">Browse all sections</a></p></div>`;
      show(true);
      if (ticket === latest) scrollTo(0, 0);
    }

    let timer;
    input.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(run, 90);
    });
    input.addEventListener('focus', () => load().catch(() => {}), { once: true });
    searchForm.addEventListener('submit', (event) => {
      event.preventDefault();
      run();
      input.blur();
    });
    clear.addEventListener('click', () => {
      input.value = '';
      run();
      input.focus();
    });

    const fromAddress = () => {
      const hash = location.hash;
      if (hash === '#search') {
        history.replaceState(null, '', location.pathname + location.search);
        setOpen(true);
        input.focus();
      } else if (hash.startsWith('#q=')) {
        let query = '';
        try {
          query = decodeURIComponent(hash.slice(3));
        } catch {}
        if (query !== input.value.trim()) input.value = query;
        if (query && phone.matches) setOpen(true);
        run();
      } else if (input.value) {
        run();
      }
    };
    addEventListener('hashchange', fromAddress);
    addEventListener('pageshow', fromAddress);
    // The Search page opens ready to type
    if (document.body.classList.contains('search-page')) {
      setOpen(true);
      if (!location.hash) input.focus();
    }
  }

  // ---------- Bottom bar: hide it while the on-screen keyboard is open ----------
  if (window.visualViewport) {
    const keyboard = () => document.body.classList.toggle('kb-open', window.innerHeight - visualViewport.height > 150);
    visualViewport.addEventListener('resize', keyboard);
  }

  // ---------- My location ----------
  const locate = $('#locate');
  if (locate) {
    const result = $('#loc-result');
    const coords = $('#loc-coords');
    const acc = $('#loc-acc');
    const error = $('#loc-error');
    const share = $('#loc-share');
    const map = $('#loc-map');
    const w3wLine = $('#loc-w3w');
    const w3wStatus = $('#loc-w3w-status');
    const w3wKey = $('#pos-card')?.dataset.key || '';
    let text = '';
    let coordText = '';
    let words = '';
    let fix = 0;
    const setText = () => {
      text = words ? `///${words} (${coordText})` : coordText;
    };
    // Turn the position into a what3words address. Needs signal; the key's plan must
    // include convert-to-3wa.
    const toWords = async (lat, lon, mine) => {
      w3wLine.hidden = true;
      words = '';
      setText();
      if (!navigator.onLine) {
        w3wStatus.textContent = 'No signal: the what3words address will appear when you are back online. The coordinates below work too.';
        return;
      }
      if (!w3wKey) {
        w3wStatus.textContent = '';
        return;
      }
      w3wStatus.textContent = 'Getting the what3words address…';
      try {
        const url = `https://api.what3words.com/v3/convert-to-3wa?coordinates=${lat},${lon}&language=en&key=${encodeURIComponent(w3wKey)}`;
        const data = await (await fetch(url)).json();
        if (mine !== fix) return;
        if (!data.words) throw new Error(data.error?.code || 'no words');
        words = data.words;
        $('#loc-words').textContent = words;
        $('#loc-near').textContent = data.nearestPlace ? `Near ${data.nearestPlace}` : '';
        w3wLine.hidden = false;
        w3wStatus.textContent = '';
        setText();
      } catch {
        if (mine === fix) w3wStatus.textContent = 'The what3words address is not available right now. Use the coordinates below.';
      }
    };
    let last = null;
    window.addEventListener('online', () => {
      if (last && !words) toWords(last.lat, last.lon, fix);
    });
    const fail = (message) => {
      error.textContent = message;
      error.hidden = false;
      locate.disabled = false;
      $('span', locate).textContent = 'Try again';
    };
    locate.addEventListener('click', () => {
      if (!('geolocation' in navigator)) return fail('This phone or browser cannot share its location.');
      error.hidden = true;
      locate.disabled = true;
      $('span', locate).textContent = 'Finding your location…';
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = pos.coords.latitude.toFixed(5);
          const lon = pos.coords.longitude.toFixed(5);
          coordText = `${lat}, ${lon}`;
          coords.textContent = coordText;
          last = { lat, lon };
          toWords(lat, lon, ++fix);
          const time = new Date(pos.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          acc.textContent = `Accurate to about ${Math.round(pos.coords.accuracy)} m · ${time}`;
          map.href = `https://www.google.com/maps/search/?api=1&query=${lat},${lon}`;
          share.hidden = !navigator.share;
          result.hidden = false;
          locate.disabled = false;
          $('span', locate).textContent = 'Update my location';
        },
        (err) => {
          if (err.code === 1) fail('Location is turned off for this app. Allow location in your phone settings, then try again.');
          else if (err.code === 3) fail('Could not get a GPS fix in time. Move into the open and try again.');
          else fail('Your location is not available right now. Try again in a moment.');
        },
        { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
      );
    });
    $('#loc-copy').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(text);
        toast('Location copied.');
      } catch {
        toast(text, { keep: false });
      }
    });
    share.addEventListener('click', () => navigator.share?.({ title: 'My location', text: `My location: ${text}` }).catch(() => {}));
  }

  // ---------- Find a what3words address ----------
  const w3wBox = $('#w3w-find');
  if (w3wBox) {
    const input = $('#w3w');
    const list = $('#w3w-results');
    const status = $('#w3w-status');
    let timer;
    let ticket = 0;
    const clean = (v) => v.trim().toLowerCase().replace(/^(https?:\/\/)?(w3w\.co\/|what3words\.com\/)/, '').replace(/^\/+/, '').replace(/[\s,]+/g, '.');
    const lookup = async () => {
      const words = clean(input.value);
      const mine = ++ticket;
      list.innerHTML = '';
      if (!/^[^.]+\.[^.]+\.[^.]+$/.test(words)) {
        status.textContent = words ? 'Type all three words, separated by dots.' : '';
        return;
      }
      if (!navigator.onLine) {
        status.textContent = 'Needs signal. You can also open the what3words app, which works offline.';
        return;
      }
      status.textContent = 'Looking up…';
      try {
        // Only the typed words and the country are sent; never the phone's position
        const url = `https://api.what3words.com/v3/autosuggest?input=${encodeURIComponent(words)}&clip-to-country=AU&n-results=3&key=${encodeURIComponent(w3wBox.dataset.key)}`;
        const data = await (await fetch(url)).json();
        if (mine !== ticket) return;
        const found = data.suggestions || [];
        if (data.error) status.textContent = 'The what3words lookup is not available right now.';
        else status.textContent = found.length ? 'Tap an address to open it on the what3words map.' : 'No matching what3words address in Australia.';
        list.innerHTML = found
          .map((f) => `<li><a href="https://w3w.co/${escapeHtml(f.words)}" target="_blank" rel="noopener noreferrer"><b>///${escapeHtml(f.words)}</b><small>Near ${escapeHtml(f.nearestPlace || '')}</small></a></li>`)
          .join('');
      } catch {
        if (mine === ticket) status.textContent = 'Could not reach what3words. Check your signal and try again.';
      }
    };
    input.addEventListener('input', () => {
      // The /// is already shown in front of the box
      if (/^\s*\/+/.test(input.value)) input.value = input.value.replace(/^\s*\/+/, '');
      clearTimeout(timer);
      timer = setTimeout(lookup, 350);
    });
    $('#w3w-form').addEventListener('submit', (event) => {
      event.preventDefault();
      clearTimeout(timer);
      lookup();
    });
  }

  // ---------- Filter (section) ----------
  const filter = $('#filter');
  if (filter) {
    const rows = [...document.querySelectorAll('#topics > li')].map((el) => ({ el, text: el.textContent.toLowerCase() }));
    const list = $('#topics');
    const none = $('#filter-empty');
    const noneText = none.textContent.trim().replace(/\.$/, '');
    const apply = () => {
      const words = filter.value.toLowerCase().split(/\s+/).filter(Boolean);
      let shown = 0;
      for (const row of rows) {
        const match = words.every((w) => row.text.includes(w));
        row.el.hidden = !match;
        if (match) shown++;
      }
      list.hidden = shown === 0;
      none.hidden = shown !== 0;
      // Nothing here: offer to search the whole guide for the same words
      if (shown === 0) {
        const typed = filter.value.trim();
        none.innerHTML = `${escapeHtml(noneText)} “${escapeHtml(typed)}”. <a href="${escapeHtml(root)}search/#q=${encodeURIComponent(typed)}">Search the whole guide</a>`;
      }
    };
    filter.addEventListener('input', apply);
    addEventListener('pageshow', apply);
  }

  // ---------- Full-screen pictures ----------
  // PDF pages are part of the page, and small inline symbols are not pictures to enlarge
  const pictures = [...document.querySelectorAll('.prose img, .gallery img')].filter((img) => !img.closest('.pdf-page') && !img.classList.contains('icon-inline'));
  if (pictures.length) {
    let viewer;
    const open = (source) => {
      if (!viewer) {
        viewer = document.createElement('dialog');
        viewer.className = 'viewer';
        viewer.innerHTML = `<div class="viewer-scroll"><img alt=""></div><button class="viewer-close" type="button" aria-label="Close picture">${ICON_CLOSE}</button>`;
        viewer.addEventListener('click', (event) => {
          if (event.target.tagName === 'IMG') viewer.classList.toggle('zoomed');
          else viewer.close();
        });
        document.body.append(viewer);
      }
      const img = $('img', viewer);
      img.src = source.currentSrc || source.src;
      img.alt = source.alt;
      viewer.classList.remove('zoomed');
      viewer.showModal();
    };
    for (const picture of pictures) {
      picture.tabIndex = 0;
      picture.setAttribute('role', 'button');
      picture.setAttribute('aria-label', picture.alt ? `${picture.alt} (show full screen)` : 'Show picture full screen');
      picture.addEventListener('click', () => open(picture));
      picture.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          open(picture);
        }
      });
    }
  }
})();
