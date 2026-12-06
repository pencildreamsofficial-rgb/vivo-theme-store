(() => {
  const $ = (s) => document.querySelector(s);
  const IC = (n) => window.VI.ic(n);
  const DEFAULT_YT = 'https://www.youtube.com/@vivothemestore';

  let data = { settings: {}, videos: [], resources: [], posts: [], premiumMembers: [] };
  const searchInput = $('#searchInput');

  /* ---------- helpers ---------- */
  const isHttps = (u) => /^https:\/\//i.test(String(u || '').trim());
  const PRE = window.VI.presets;
  const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const vib = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch (_) {} };
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (_) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} }
  };
  const keyOf = (v) => String(v.id || v.title || '');
  const saved = new Set(store.get('vts-saved', []));
  let activeF = 'All';

  function confetti(x, y, n = 24) {
    if (reduce) return;
    const cs = ['#fff', '#ffd166', '#ff6f91', '#6be3c8', '#8196ff'];
    for (let k = 0; k < n; k++) {
      const c = document.createElement('span'), a = Math.random() * 6.28, d = 70 + Math.random() * 110;
      c.className = 'vz-cf';
      c.style.left = x + 'px'; c.style.top = y + 'px'; c.style.background = cs[k % cs.length];
      c.style.setProperty('--dx', Math.cos(a) * d + 'px'); c.style.setProperty('--dy', Math.sin(a) * d + 'px');
      document.body.append(c);
      setTimeout(() => c.remove(), 1000);
    }
  }

  function ytId(url = '') {
    const m = String(url).match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/))([\w-]{11})/);
    return m ? m[1] : '';
  }

  // Hide leftover demo / placeholder entries.
  const fakeTitles = new Set([
    'originos theme preview', 'minimal funtouch os setup', 'purple amoled theme',
    'members theme collection', 'live theme q&a'
  ]);
  function isDemo(item = {}) {
    const title = String(item.title || '').trim().toLowerCase();
    const text = [item.title, item.description, item.text].join(' ').toLowerCase();
    const links = [item.url, item.video, item.download].join(' ').toLowerCase();
    if (fakeTitles.has(title)) return true;
    return /\bdemo\b|\bsample\b|\bplaceholder\b/.test(text) ||
      /\breplace\s+with\b|replace-with|example\.com|your_channel/.test(text + ' ' + links);
  }

  const joinUrl = () =>
    data.settings.membershipUrl ||
    ((data.settings.youtubeChannel || data.settings.youtube || DEFAULT_YT).split('?')[0].replace(/\/$/, '') + '/join');

  /* ---------- menu + dock ---------- */
  const ITEMS = [
    { key: 'join', icon: 'join', menu: 'Be a Premium Member', dock: 'Join' },
    { key: 'latest', icon: 'recent', menu: 'Recent Videos', dock: 'Recent' },
    { key: 'premium', icon: 'premium', menu: 'Premium Videos', dock: 'Premium' },
    { key: 'live', icon: 'live', menu: 'Live Streams', dock: 'Live' },
    { key: 'widgets', icon: 'docs', menu: 'Widgets and Documents', dock: 'Docs' },
    { key: 'comments', icon: 'chat', menu: 'Comment Option', dock: 'Chat' }
  ];

  function buildNav() {
    const menu = $('#menu');
    const dock = $('#dock');
    menu.innerHTML = ITEMS.map((it, i) => {
      const cls = 'g' + (i === 0 ? ' first' : '');
      return it.key === 'join'
        ? `<a class="${cls}" role="menuitem" href="${joinUrl()}" target="_blank" rel="noopener noreferrer">${IC(it.icon)}<span>${it.menu}</span></a>`
        : `<button class="${cls}" role="menuitem" type="button" data-target="${it.key}">${IC(it.icon)}<span>${it.menu}</span></button>`;
    }).join('');
    dock.innerHTML = ITEMS.map((it) =>
      it.key === 'join'
        ? `<a class="g" href="${joinUrl()}" target="_blank" rel="noopener noreferrer" aria-label="${it.menu}">${IC(it.icon)}${it.dock}</a>`
        : `<button class="g" type="button" data-target="${it.key}" aria-label="${it.menu}">${IC(it.icon)}${it.dock}</button>`
    ).join('');
  }

  const menuBtn = $('#menuBtn');
  const menu = $('#menu');
  const closeMenu = () => { menu.classList.remove('on'); menuBtn.setAttribute('aria-expanded', 'false'); };

  menuBtn.innerHTML = IC('dots');
  $('#searchIcon').innerHTML = IC('search');
  menuBtn.addEventListener('click', () => {
    const open = menu.classList.toggle('on');
    menuBtn.setAttribute('aria-expanded', String(open));
  });

  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-target]');
    if (t) {
      closeMenu();
      document.getElementById('sec-' + t.dataset.target)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (e.target.closest('#menu a')) closeMenu();
    else if (!e.target.closest('#menu, #menuBtn')) closeMenu();
  });

  /* tap glow + soft bounce */
  document.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.g');
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--x', e.clientX - r.left + 'px');
    el.style.setProperty('--y', e.clientY - r.top + 'px');
    el.classList.remove('pop');
    void el.offsetWidth;
    el.classList.add('pop');
  });

  /* ---------- hero phone + floating objects ---------- */
  const phone = $('#phone');
  const stage = $('#stage');
  stage.addEventListener('pointermove', (e) => {
    const r = phone.getBoundingClientRect();
    phone.style.setProperty('--ry', ((e.clientX - r.left) / r.width - .5) * 30 + 'deg');
    phone.style.setProperty('--rx', -((e.clientY - r.top) / r.height - .5) * 30 + 'deg');
  });
  ['pointerleave', 'pointerup'].forEach((ev) => stage.addEventListener(ev, () => {
    phone.style.setProperty('--rx', '0deg');
    phone.style.setProperty('--ry', '0deg');
  }));

  function tick() {
    const d = new Date();
    $('#clockText').textContent = d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0');
    $('#dateText').textContent = d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' });
  }
  tick();
  setInterval(tick, 20000);

  const FO = [['phone', 8, 60, 54, .35], ['battery', 80, 40, 46, .6], ['wifi', 86, 75, 44, .25], ['image', 4, 125, 50, .5],
    ['bell', 74, 115, 44, .4], ['palette', 15, 165, 44, .7], ['live', 90, 155, 42, .3], ['recent', 45, 95, 50, .55]];
  $('#fl').innerHTML = FO.map((o) =>
    `<div class="fo" data-sp="${o[4]}" style="left:${o[1]}%;top:${o[2] * 1.1 + 80}px;width:${o[3]}px;height:${o[3]}px">${IC(o[0])}</div>`).join('');
  const fos = [...document.querySelectorAll('.fo')];
  let raf = 0;
  const parallax = () => {
    raf = 0;
    const y = scrollY;
    fos.forEach((f, i) => {
      const s = +f.dataset.sp;
      f.style.transform = `translate3d(0,${-y * s}px,0) rotate(${y * s * .08 * (i % 2 ? 1 : -1)}deg)`;
    });
  };
  if (!matchMedia('(prefers-reduced-motion:reduce)').matches) {
    addEventListener('scroll', () => { raf || (raf = requestAnimationFrame(parallax)); }, { passive: true });
  }

  /* ---------- cards ---------- */
  function card(v) {
    const article = document.createElement('article');
    article.className = 'card glass';
    const pi = window.VI.presetIndex(v.title);
    article.dataset.k = keyOf(v);

    const videoUrl = v.url || v.video || '#';
    const thumb = document.createElement('a');
    thumb.className = 'th';
    thumb.href = videoUrl;
    thumb.target = '_blank';
    thumb.rel = 'noopener noreferrer';
    thumb.setAttribute('aria-label', 'Watch ' + (v.title || 'video'));

    const id = ytId(videoUrl);
    const src = v.thumbnail || (id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : '');
    if (src) {
      const img = document.createElement('img');
      img.src = src;
      img.alt = '';
      img.loading = 'lazy';
      img.onerror = () => {
        if (id && !img.dataset.fb) { img.dataset.fb = '1'; img.src = `https://img.youtube.com/vi/${id}/mqdefault.jpg`; }
        else img.remove();
      };
      thumb.append(img);
    }
    if (v.tag) {
      const lb = document.createElement('span');
      lb.className = 'lb';
      lb.textContent = v.tag;
      thumb.append(lb);
    }

    const h = document.createElement('h3');
    h.textContent = v.title || 'Untitled video';
    const heart = document.createElement('button');
    heart.type = 'button';
    heart.className = 'vz-heart g';
    heart.setAttribute('aria-label', 'Save theme');
    heart.setAttribute('aria-pressed', String(saved.has(keyOf(v))));
    heart.textContent = saved.has(keyOf(v)) ? '\u2665' : '\u2661';
    article.append(thumb, heart, h);

    if (v.description) {
      const p = document.createElement('p');
      p.textContent = v.description;
      article.append(p);
    }

    const bt = document.createElement('div');
    bt.className = 'bt';
    const watch = document.createElement('a');
    watch.className = 'g';
    watch.href = videoUrl;
    watch.target = '_blank';
    watch.rel = 'noopener noreferrer';
    watch.textContent = 'Watch';
    bt.append(watch);

    const dl = String(v.download || '').trim();
    if (isHttps(dl) && !/example\.com/i.test(dl)) {
      const zip = document.createElement('a');
      zip.className = 'g zp';
      const params = new URLSearchParams({
        id: v.id || '', title: v.title || 'Theme', url: dl, devices: v.device || 'Vivo & iQOO'
      });
      zip.href = 'download.html?' + params.toString();
      zip.textContent = 'Theme ZIP';
      bt.append(zip);
    }
    if (pi >= 0) {
      const pv = document.createElement('button');
      pv.type = 'button';
      pv.className = 'g vz-pv';
      pv.dataset.pi = pi;
      pv.setAttribute('aria-label', 'Preview on phone');
      pv.innerHTML = IC('phone');
      bt.append(pv);
    }
    article.append(bt);
    return article;
  }

  const ALIAS = {
    latest: 'latest', recent: 'latest', premium: 'premium',
    members: 'premium', member: 'premium', 'member-only': 'premium', 'members-only': 'premium',
    live: 'live', widgets: 'widgets', widget: 'widgets'
  };
  const EMPTY = {
    latest: 'No recent videos yet.', premium: 'No premium videos yet.',
    live: 'No live streams yet.', widgets: 'No widgets or documents yet.'
  };

  function renderMembers() {
    const box = $('#memberList');
    const list = (data.premiumMembers || []).filter((m) => m && m.name);
    box.replaceChildren();
    if (!list.length) {
      const n = document.createElement('div');
      n.className = 'none glass';
      n.textContent = 'Channel members will appear here.';
      box.append(n);
      return;
    }
    list.forEach((m) => {
      const item = document.createElement('div');
      item.className = 'mm';
      const av = document.createElement('div');
      av.className = 'av';
      if (isHttps(m.image)) {
        const img = document.createElement('img');
        img.src = m.image; img.alt = ''; img.loading = 'lazy';
        img.onerror = () => { img.remove(); av.textContent = m.name[0].toUpperCase(); };
        av.append(img);
      } else av.textContent = m.name[0].toUpperCase();
      const nm = document.createElement('div');
      nm.textContent = m.name;
      item.append(av, nm);
      box.append(item);
    });
  }

  function render() {
    const q = (searchInput.value || '').trim().toLowerCase();
    const grids = { latest: $('#latestGrid'), premium: $('#premiumGrid'), live: $('#liveGrid'), widgets: $('#widgetsGrid') };
    Object.values(grids).forEach((g) => g.replaceChildren());

    const videos = (data.videos || []).filter((v) => !isDemo(v) && (v.url || v.video));
    const fmatch = (v) => {
      if (activeF === 'All') return true;
      if (activeF === 'Saved') return saved.has(keyOf(v));
      const i = window.VI.presetIndex(v.title);
      return (i < 0 ? 'Other' : PRE[i].k) === activeF;
    };
    videos.forEach((v) => {
      if (!fmatch(v)) return;
      const raw = String(v.section || v.category || 'latest').toLowerCase();
      const target = grids[ALIAS[raw] || 'latest'];
      const hay = [v.title, v.description, v.category, v.section, v.tag, v.device, v.os].join(' ').toLowerCase();
      if (q && !hay.includes(q)) return;
      target.append(card(v));
    });

    (data.resources || []).filter((r) => !isDemo(r) && activeF === 'All').forEach((r) => {
      if (q && !([r.title, r.description].join(' ').toLowerCase().includes(q))) return;
      const a = document.createElement('a');
      a.className = 'post glass g';
      a.href = r.url || '#'; a.target = '_blank'; a.rel = 'noopener noreferrer';
      const h = document.createElement('h3'); h.textContent = r.title || 'Resource';
      const p = document.createElement('p'); p.textContent = r.description || '';
      a.append(h, p);
      grids.widgets.append(a);
    });

    Object.entries(grids).forEach(([k, g]) => {
      const section = $('#sec-' + k);
      if (!g.children.length) {
        if (q || activeF !== 'All') { section.hidden = true; return; }
        const n = document.createElement('div');
        n.className = 'none glass';
        n.textContent = EMPTY[k];
        g.append(n);
      }
      section.hidden = false;
    });
    $('#sec-members').hidden = !!q || activeF !== 'All';
    const shown = document.querySelectorAll('.card').length + document.querySelectorAll('#widgetsGrid .post').length;
    const em = $('#vzEmpty');
    em.hidden = !((q || activeF !== 'All') && !shown);
    if (!em.hidden) em.textContent = activeF === 'Saved' && !q ? 'No saved themes yet. Tap the heart on a theme to save it.' : 'No themes match this.';
    document.querySelectorAll('.card').forEach((c) => io && io.observe(c));

    const cg = $('#communityGrid');
    cg.replaceChildren();
    (data.posts || []).filter((p) => !isDemo(p) && activeF === 'All').forEach((p) => {
      if (q && !([p.title, p.text].join(' ').toLowerCase().includes(q))) return;
      const a = document.createElement('a');
      a.className = 'post glass g';
      a.href = p.url || '#'; a.target = '_blank'; a.rel = 'noopener noreferrer';
      const h = document.createElement('h3'); h.textContent = p.title || 'Community post';
      const t = document.createElement('p'); t.textContent = p.text || '';
      a.append(h, t);
      cg.append(a);
    });
  }

  let searchTimer;
  searchInput.addEventListener('input', () => {
    render();
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      if (searchInput.value.trim()) {
        const first = [...document.querySelectorAll('section.s')].find((s) => !s.hidden && s.querySelector('.card,.post'));
        first?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 250);
  });

  /* ---------- live theme preview on hero phone ---------- */
  const scr = $('.scr');
  const clockEl = $('#clockText');
  let cur = -1, touched = false;
  const dotsBox = $('#vzDots');
  PRE.forEach((p, i) => {
    const d = document.createElement('i');
    d.title = p.n;
    d.addEventListener('click', () => { touched = true; setPreset(i, true); });
    dotsBox.append(d);
  });
  document.querySelectorAll('#vzCmp .ap').forEach((g) => { for (let k = 0; k < 8; k++) g.append(document.createElement('i')); });
  const cmpB = $('#vzCmpB');

  function setPreset(i, fx) {
    const p = PRE[(i + PRE.length) % PRE.length];
    cur = PRE.indexOf(p);
    scr.style.background = p.wp;
    scr.style.color = p.tx;
    scr.style.setProperty('--ic', p.ic); scr.style.setProperty('--ic2', p.ic2); scr.style.setProperty('--ir', p.ir);
    clockEl.style.fontSize = p.cs; clockEl.style.fontWeight = p.cw; clockEl.style.fontFamily = p.cf;
    stage.style.setProperty('--g', p.g);
    $('#vzNow').textContent = p.n;
    [...dotsBox.children].forEach((d, k) => d.classList.toggle('on', k === cur));
    cmpB.style.setProperty('--wp', p.wp); cmpB.style.setProperty('--tx', p.tx);
    cmpB.style.setProperty('--ic', p.ic); cmpB.style.setProperty('--ic2', p.ic2); cmpB.style.setProperty('--ir', p.ir);
    $('#vzCmpName').textContent = p.n;
    scr.classList.remove('vz-swap'); void scr.offsetWidth; scr.classList.add('vz-swap');
    if (fx) {
      const r = phone.getBoundingClientRect();
      confetti(r.left + r.width / 2, r.top + r.height / 2, 22);
      vib(12);
    }
  }
  let sx = 0;
  scr.addEventListener('pointerdown', (e) => {
    sx = e.clientX;
    const r = scr.getBoundingClientRect(), d = document.createElement('span');
    d.className = 'vz-rip';
    d.style.left = e.clientX - r.left + 'px'; d.style.top = e.clientY - r.top + 'px';
    scr.append(d);
    setTimeout(() => d.remove(), 700);
  });
  scr.addEventListener('pointerup', (e) => {
    const dx = e.clientX - sx;
    if (Math.abs(dx) > 45) { touched = true; setPreset(cur + (dx < 0 ? 1 : -1), true); }
  });
  clockEl.addEventListener('click', () => { touched = true; setPreset(cur + 1, true); });
  setInterval(() => {
    if (!touched && !document.hidden && scrollY < 300 && !reduce) setPreset(cur + 1, false);
  }, 4500);
  setPreset(0, false);

  /* before / after slider */
  const cmp = $('#vzCmp');
  let drag = false;
  const mv = (e) => {
    const r = cmp.getBoundingClientRect();
    cmp.style.setProperty('--x', Math.max(4, Math.min(96, (e.clientX - r.left) / r.width * 100)) + '%');
  };
  cmp.addEventListener('pointerdown', (e) => { drag = true; cmp.setPointerCapture(e.pointerId); mv(e); });
  cmp.addEventListener('pointermove', (e) => { if (drag) mv(e); });
  cmp.addEventListener('pointerup', () => { drag = false; });

  /* theme of the day + streak */
  const ds = (d) => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  function bumpStreak() {
    const now = new Date(), y = new Date(now); y.setDate(y.getDate() - 1);
    const s = store.get('vts-streak', null);
    let n = 1;
    if (s && s.last === ds(now)) n = s.n;
    else if (s && s.last === ds(y)) n = s.n + 1;
    store.set('vts-streak', { last: ds(now), n });
    return n;
  }
  function renderDay() {
    const box = $('#vzDay');
    const list = (data.videos || []).filter((v) => !isDemo(v) && (v.url || v.video));
    if (!list.length) { $('#sec-day').hidden = true; return; }
    const d = new Date();
    const v = list[(d.getFullYear() * 372 + d.getMonth() * 31 + d.getDate()) % list.length];
    const url = v.url || v.video, id = ytId(url), src = v.thumbnail || (id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : '');
    const pi = window.VI.presetIndex(v.title);
    box.innerHTML = '';
    const wrap = document.createElement('div');
    wrap.className = 'vz-day glass';
    const t = document.createElement('a');
    t.className = 't'; t.href = url; t.target = '_blank'; t.rel = 'noopener noreferrer';
    if (src) { const im = document.createElement('img'); im.src = src; im.alt = ''; im.loading = 'lazy'; im.onerror = () => im.remove(); t.append(im); }
    const m = document.createElement('div');
    m.className = 'm';
    const sm = document.createElement('small'); sm.textContent = 'Pick for today';
    const h = document.createElement('h3'); h.textContent = v.title || 'Untitled video';
    const b = document.createElement('div'); b.className = 'b';
    const w = document.createElement('a'); w.className = 'g'; w.href = url; w.target = '_blank'; w.rel = 'noopener noreferrer'; w.textContent = 'Watch';
    b.append(w);
    if (pi >= 0) {
      const pv = document.createElement('button');
      pv.type = 'button'; pv.className = 'g'; pv.textContent = 'Preview';
      pv.addEventListener('click', () => { touched = true; setPreset(pi, true); scrollTo({ top: 0, behavior: 'smooth' }); });
      b.append(pv);
    }
    m.append(sm, h, b);
    const st = document.createElement('div');
    st.className = 'vz-streak';
    st.innerHTML = '<b></b>day streak';
    st.querySelector('b').textContent = bumpStreak();
    wrap.append(t, m, st);
    box.append(wrap);
  }

  /* filters + saved */
  function buildFilters() {
    const box = $('#vzFilters');
    const vids = (data.videos || []).filter((v) => !isDemo(v) && (v.url || v.video));
    const have = new Set(vids.map((v) => { const i = window.VI.presetIndex(v.title); return i <
