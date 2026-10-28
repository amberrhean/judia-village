// =============================================================
// THE JUDIA VILLAGE: ON-SCREEN CARDS AND BUTTONS
// The title card, talk cards, help panel and meeting button are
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

  let handlers = {};
  let aboutClosedAt = 0;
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
    $('door-btn').addEventListener('click', () => handlers.onDoor && handlers.onDoor());
    $('about').addEventListener('click', (e) => { if (e.target === $('about')) hideAbout(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !$('about').hidden) { e.preventDefault(); hideAbout(); }
    });
  }

  // ---------- help panel ----------
  function showAbout() {
    $('about').hidden = false;
    $('about-close').focus();
  }
  function hideAbout() {
    $('about').hidden = true;
    aboutClosedAt = Date.now();
    try { localStorage.setItem('judia-village-seen', '1'); } catch (e) { /* storage blocked: fine */ }
    handlers.onAboutClose && handlers.onAboutClose();
  }
  function aboutOpen() { return !$('about').hidden; }
  // so the Esc that closes the help panel doesn't also walk Amber out of a room
  function aboutJustClosed() { return Date.now() - aboutClosedAt < 250; }
  function firstVisit() {
    try { return !localStorage.getItem('judia-village-seen'); } catch (e) { return true; }
  }

  // ---------- talk card ----------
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
    $('card-doing').textContent = v.doing || 'Nothing written yet.';
    const link = $('card-link');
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
    }
    $('card-updated').textContent = v.updated || 'date not set';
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
    const top = above ? y - h - 16 : belowY + 16;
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

  // ---------- small bits ----------
  function setWaiting(n) {
    const b = $('waiting-btn');
    b.hidden = false;
    b.classList.toggle('none', n === 0);
    $('waiting-text').textContent = n === 0 ? 'No one is waiting on you'
      : n === 1 ? '1 villager is waiting on you' : n + ' villagers are waiting on you';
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
    init, showAbout, hideAbout, aboutOpen, aboutJustClosed, firstVisit, placeDoorButton,
    showCard, hideCard, cardOpen, placeCard,
    placeMeetingButton, setMeeting, setWaiting, setHint, setUpdated, toast, legendArt
  };
})();
