// =============================================================
// THE JUDIA VILLAGE: ON-SCREEN CARDS AND BUTTONS
// The title card, talk cards, help panel, notice board and meeting button are
// regular web page parts layered over the game, so the text stays
// sharp and the links work like normal links.
// =============================================================

(function () {
  const $ = (id) => document.getElementById(id);
  const STATUS_TEXT = {
    working: (v) => 'Working inside the ' + v.houseName,
    resting: () => 'Resting in the yard',
    waiting: () => 'Waiting on Amber',
    retired: () => 'Retired, kept for history'
  };
  const STATE_TEXT = { waiting: 'Waiting on you', working: 'Working', idle: 'Idle', resolved: 'Done' };

  let handlers = {};
  let panelClosedAt = 0;
  let boardReturn = null;
  let toastTimer = null;
  let cardDocked = false;

  function init(h) {
    handlers = h;
    $('card-close').addEventListener('click', () => handlers.onCardClose && handlers.onCardClose());
    $('about-btn').addEventListener('click', showAbout);
    $('about-close').addEventListener('click', hideAbout);
    $('meeting-btn').addEventListener('click', () => handlers.onMeeting && handlers.onMeeting());
    $('end-meeting').addEventListener('click', () => handlers.onMeeting && handlers.onMeeting());
    $('waiting-btn').addEventListener('click', () => handlers.onWaiting && handlers.onWaiting());
    $('board-btn').addEventListener('click', showBoard);
    $('board-close').addEventListener('click', hideBoard);
    $('board').addEventListener('click', (e) => { if (e.target === $('board')) hideBoard(); });
    $('door-btn').addEventListener('click', () => handlers.onDoor && handlers.onDoor());
    $('about').addEventListener('click', (e) => { if (e.target === $('about')) hideAbout(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !$('about').hidden) { e.preventDefault(); hideAbout(); }
      else if (e.key === 'Escape' && !$('board').hidden) { e.preventDefault(); hideBoard(); }
    });
  }

  // ---------- help panel ----------
  function showAbout() {
    $('about').hidden = false;
    document.querySelector('.about-panel').scrollTop = 0;
    $('about-close').focus({ preventScroll: true });
  }
  function hideAbout() {
    $('about').hidden = true;
    panelClosedAt = Date.now();
    try { localStorage.setItem('judia-village-seen', '1'); } catch (e) { /* storage blocked: fine */ }
    handlers.onAboutClose && handlers.onAboutClose();
  }
  // the help panel or the notice board covers the village: the game pauses its keys
  function panelOpen() { return !$('about').hidden || !$('board').hidden; }
  // so the Esc that closes a panel doesn't also walk Amber out of a room
  function panelJustClosed() { return Date.now() - panelClosedAt < 250; }
  function firstVisit() {
    try { return !localStorage.getItem('judia-village-seen'); } catch (e) { return true; }
  }

  // ---------- talk card ----------
  // Name the link by where it goes.
  function linkLabel(url) {
    if (/claude\.ai\/artifact\//.test(url)) return 'Open their work';
    if (/claude\.ai\/code\/project\//.test(url)) return 'Open project';
    return 'Open link';
  }
  function showCard(v) {
    const card = $('card');
    $('card-name').textContent = v.name;
    $('card-role').textContent = v.does ? v.does + ' · ' + v.houseName : v.houseName;
    // "doesnt" can be written as a full sentence ("Doesn't do photos...") or just the list
    const dn = String(v.doesnt || '').trim();
    $('card-doesnt').textContent = !dn ? '' : /^doesn/i.test(dn) ? dn.charAt(0).toUpperCase() + dn.slice(1) : 'Doesn’t: ' + dn;
    $('card-doesnt').hidden = !v.doesnt;
    const pill = $('card-status');
    pill.className = 'status-pill status-' + v.status;
    pill.textContent = STATUS_TEXT[v.status](v) + (v.statusNote ? ' (' + v.statusNote + ')' : '');
    // the thread's name, unless it only repeats the villager's
    const thread = v.thread && v.thread.toLowerCase() !== String(v.name).toLowerCase() ? v.thread : '';
    $('card-thread').textContent = thread;
    $('card-thread').hidden = !thread;
    $('card-doing').textContent = v.doing || 'Nothing written yet.';
    fillThreads($('card-more'), v.more || [], false);
    $('card-more-label').hidden = !(v.more && v.more.length);
    const link = $('card-link');
    $('card-link-text').textContent = v.linkLabel || linkLabel(v.link || '');
    if (v.link) {
      link.href = v.link;
      link.hidden = false;
      let host = '';
      try { host = new URL(v.link).hostname.replace(/^www\./, ''); } catch (e) { /* ignore */ }
      $('card-link-host').textContent = host;
      $('card-nolink').hidden = true;
    } else {
      link.hidden = true;
      $('card-nolink').hidden = false;
      $('card-nolink').textContent = v.live ? 'No link to this thread yet.' : 'No link yet. Add one in village.json.';
    }
    $('card-foot').textContent = v.live
      ? 'Kept up to date by the Chief of Staff. Updated ' + (v.updated || 'just now') + '.'
      : 'Typed by hand in village.json, updated ' + (v.updated || 'date not set') + '.';
    drawPortrait(v.portrait);
    card.hidden = false;
    card.dataset.id = v.id;
  }
  function hideCard() { $('card').hidden = true; delete $('card').dataset.id; }
  function cardOpen() { return !$('card').hidden; }

  function drawPortrait(p) {
    const c = $('card-portrait');
    const ctx = c.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    c.width = 56 * dpr; c.height = 56 * dpr;
    ctx.clearRect(0, 0, c.width, c.height);
    if (!p) return;
    ctx.imageSmoothingEnabled = !p.pixel;
    let s = Math.min(c.width / p.w, c.height / p.h);
    if (p.pixel) s = Math.max(1, Math.floor(s));
    const dw = p.w * s, dh = p.h * s;
    ctx.drawImage(p.image, p.x, p.y, p.w, p.h, (c.width - dw) / 2, c.height - dh, dw, dh);
  }

  // Place the card as a speech bubble above (x, y), or dock it at the
  // bottom of the screen when there isn't room (phones, or off screen).
  // Place the card as a speech bubble above the villager (x, y), or below
  // their feet (belowY) when there's no room above. Phones, and villagers
  // who are off screen, get the card docked at the bottom instead.
  function placeCard(x, y, belowY) {
    const card = $('card');
    if (card.hidden) return;
    const vw = window.innerWidth, vh = window.innerHeight;
    const narrow = vw < 640;
    const w = card.offsetWidth, h = card.offsetHeight;
    const onScreen = x > 0 && x < vw && y < vh && belowY > 0;
    const above = y - h - 16 > 120;
    const below = belowY + h + 16 < vh - 60;
    if (narrow || !onScreen || (!above && !below)) {
      if (!cardDocked) { card.classList.add('docked'); cardDocked = true; }
      card.style.transform = '';
      return;
    }
    if (cardDocked) { card.classList.remove('docked'); cardDocked = false; }
    const left = Math.max(12, Math.min(vw - w - 12, x - w / 2));
    // keep clear of the title card and buttons along the top
    const hudBottom = Math.max(0, ...Array.from(document.querySelectorAll('.title-card, .hud-right > button'))
      .filter((el) => !el.hidden)
      .map((el) => el.getBoundingClientRect())
      .filter((r) => r.right > left && r.left < left + w)
      .map((r) => r.bottom));
    const top = Math.max(above ? y - h - 16 : belowY + 16, hudBottom + 10);
    card.classList.toggle('below', !above);
    card.style.transform = 'translate(' + Math.round(left) + 'px,' + Math.round(top) + 'px)';
    card.style.setProperty('--tail-x', Math.round(Math.max(24, Math.min(w - 24, x - left))) + 'px');
  }

  // ---------- meeting ----------
  function placeMeetingButton(x, y, show) {
    const b = $('meeting-btn');
    const vw = window.innerWidth, vh = window.innerHeight;
    const hud = document.querySelector('.hud-top').getBoundingClientRect();
    const underHud = y - b.offsetHeight < hud.bottom + 4 && x + b.offsetWidth / 2 > hud.left;
    const on = show && !underHud && x > -80 && x < vw + 80 && y > -40 && y < vh + 40;
    b.classList.toggle('offscreen', !on);
    b.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px) translate(-50%, -100%)';
  }
  // The "Enter Workshop" / "Back outside" button that appears by a door.
  function placeDoorButton(x, y, label, show, key) {
    const b = $('door-btn');
    const on = show && x > -60 && x < window.innerWidth + 60 && y > 40 && y < window.innerHeight + 20;
    if (!on) { if (!b.hidden) b.hidden = true; return; }
    if (b.hidden) b.hidden = false;
    if ($('door-label').textContent !== label) $('door-label').textContent = label;
    if ($('door-key').textContent !== (key || '')) $('door-key').textContent = key || '';
    b.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px) translate(-50%, -100%)';
  }

  function setMeeting(active) {
    $('meeting-btn').textContent = active ? 'End meeting' : 'Call meeting';
    $('meeting-btn').setAttribute('aria-pressed', active ? 'true' : 'false');
    $('meeting-banner').hidden = !active;
  }

  // ---------- threads: on a talk card, and on the notice board ----------
  // Everything here comes from the Chief's notes, so it is set as plain
  // text, never as page code.
  function threadRow(t, full) {
    const li = document.createElement('li');
    li.className = 'thread thread-' + t.state;
    const head = document.createElement('div');
    head.className = 'thread-head';
    const title = document.createElement('span');
    title.className = 'thread-title';
    title.textContent = t.title;
    const state = document.createElement('span');
    state.className = 'thread-state';
    state.textContent = STATE_TEXT[t.state] + (t.progress ? ' \u00b7 ' + t.progress : '');
    head.append(title, state);
    li.append(head);
    if (full && t.line) {
      const line = document.createElement('p');
      line.className = 'thread-line';
      line.textContent = t.line;
      li.append(line);
    }
    const foot = document.createElement('div');
    foot.className = 'thread-foot';
    if (full && t.stray) {
      const note = document.createElement('span');
      note.textContent = 'Marked for \u201c' + t.stray + '\u201d, who isn\u2019t a villager.';
      foot.append(note);
    }
    if (t.link) {
      const a = document.createElement('a');
      a.href = t.link; a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.className = 'thread-link';
      a.textContent = t.ownLink ? 'Open thread' : 'Open project';
      foot.append(a);
    }
    if (foot.childNodes.length) li.append(foot);
    return li;
  }
  function fillThreads(list, threads, full) {
    list.replaceChildren(...threads.map((t) => threadRow(t, full)));
    list.hidden = !threads.length;
  }

  // The notice board: threads in the project that belong to no villager.
  // The button shows only while something is pinned up.
  function setBoard(threads) {
    const btn = $('board-btn');
    btn.hidden = !threads || !threads.length;
    if (!threads) { if (!$('board').hidden) hideBoard(); return; }
    $('board-count').textContent = threads.length;
    btn.classList.toggle('has-waiting', threads.some((t) => t.state === 'waiting'));
    btn.setAttribute('aria-label', 'Notice board, ' + threads.length + (threads.length === 1 ? ' thread' : ' threads'));
    ['waiting', 'working', 'idle'].forEach((state) => {
      const these = threads.filter((t) => t.state === state);
      fillThreads($('board-' + state), these, true);
      $('board-' + state + '-group').hidden = !these.length;
    });
    $('board-empty').hidden = threads.length > 0;
  }
  function showBoard() {
    boardReturn = document.activeElement;
    $('board').hidden = false;
    $('board-close').focus();
  }
  function hideBoard() {
    $('board').hidden = true;
    panelClosedAt = Date.now();
    if (boardReturn && boardReturn.focus) boardReturn.focus();
  }

  // The "Talk to your Chief" button opens his thread, where Amber speaks
  // to him and he passes messages on to the other threads.
  function setChiefLink(url) {
    const a = $('chief-btn');
    if (url) a.href = url; else a.removeAttribute('href');
    a.hidden = !url;
  }

  // Where the statuses come from, for the title card:
  // 'chief' (his notes), 'pending' (none yet) or 'file' (village.json).
  function setSource(mode, updated) {
    const tag = { chief: 'Version 2', pending: 'Backup', file: 'Backup' }[mode];
    const words = {
      chief: 'Kept up to date by the Chief of Staff.',
      pending: 'Waiting for the Chief of Staff\u2019s first update. Showing village.json for now.',
      file: 'Showing village.json. Open the village from its claude.ai link for the Chief\u2019s updates.'
    }[mode];
    $('source-tag').textContent = tag;
    $('source-tag').classList.toggle('live', mode === 'chief');
    $('source-text').textContent = words;
    setUpdated(updated);
  }

  // ---------- small bits ----------
  function setWaiting(n, threads) {
    const b = $('waiting-btn');
    b.hidden = false;
    b.classList.toggle('none', n === 0);
    const noun = threads ? ['thread is', 'threads are'] : ['villager is', 'villagers are'];
    $('waiting-text').textContent = n === 0 ? 'No one is waiting on you'
      : n === 1 ? '1 ' + noun[0] + ' waiting on you' : n + ' ' + noun[1] + ' waiting on you';
  }
  function setHint(text) {
    const h = $('hint');
    if (h.textContent !== text) h.textContent = text;
  }
  function setUpdated(text) {
    $('updated-text').textContent = text || 'date not set';
  }
  function toast(msg, ms) {
    const t = $('toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, ms || 3200);
  }
  // Draw little pictures of the status signs into the help panel.
  function legendArt(key, canvas, frame) {
    const c = document.querySelector('[data-legend="' + key + '"]');
    if (!c || !canvas) return;
    const fw = frame ? frame.w : canvas.width, fh = frame ? frame.h : canvas.height;
    const fx = frame ? frame.x : 0;
    const smooth = !!(frame && frame.smooth); // painted pictures scale smoothly; pixel art stays crisp
    const s = smooth ? 36 / Math.max(fw, fh) : Math.floor(Math.min(36 / fw, 36 / fh) * 2) / 2 || 1;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    c.width = 36 * dpr; c.height = 36 * dpr;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = smooth;
    ctx.drawImage(canvas, fx, 0, fw, fh, (c.width - fw * s * dpr) / 2, (c.height - fh * s * dpr) / 2, fw * s * dpr, fh * s * dpr);
  }

  window.VillageUI = {
    init, showAbout, hideAbout, panelOpen, panelJustClosed, firstVisit, placeDoorButton,
    showCard, hideCard, cardOpen, placeCard, setBoard, showBoard, hideBoard, setSource, setChiefLink,
    placeMeetingButton, setMeeting, setWaiting, setHint, setUpdated, toast, legendArt
  };
})();
