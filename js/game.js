// =============================================================
// THE JUDIA VILLAGE: THE GAME
// Built on Phaser 3, a free game engine loaded from a public link.
// Statuses come from the Chief of Staff's notes (js/feed.js) when the
// village is opened from its claude.ai link, else from village.json.
// The page only reads them; it never talks to Claude or the threads.
// =============================================================

(function () {
  const S = window.VILLAGE_SETTINGS;
  const P = window.Placeholders;
  const UI = window.VillageUI;
  const ROOMS = window.VillageRooms || {};
  const DPR = Math.min(window.devicePixelRatio || 1, 3);
  const REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let TOUCH = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

  // Where real art goes. Drop a file with the right name in /art and it
  // replaces the placeholder drawing (see art/README.md for sizes).
  const ART = {
    character: (id) => 'art/characters/' + id + '.png',
    portrait: (id) => 'art/portraits/' + id + '.png',
    building: (id) => 'art/buildings/' + id + '.png',
    room: (id) => 'art/rooms/' + id + '.webp',
    openPlot: 'art/props/open-plot.png',
    fountain: 'art/props/fountain.png',
    prop: (name) => 'art/props/' + name + '.png',
    ground: 'art/map/ground.png'
  };
  // How wide each kind of prop art shows, in village pixels.
  const PROP_WIDTH = { 'tree-green': 112, 'tree-blossom': 112, 'tree-small': 72, lamp: 26, 'bell-post': 36, shrub: 48 };
  // Open plots and the cottage a new villager moves into (art/buildings/cottage.png
  // unless their house has its own picture). The cottage's door is left of middle.
  const PLOT_ART_WIDTH = 204, COTTAGE = { artWidth: 210, artDoor: 0.335 };
  const CHARACTER_CELL = 72; // how tall one 128 x 128 cell of real character art shows, in village pixels
  const TALK_RANGE = 84;
  const CELL = 16;

  // ---------- reading village.json ----------
  function titleCase(id) {
    return id.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  }
  function readStatus(raw) {
    const s = String(raw || '').toLowerCase();
    if (s.includes('retire')) return 'retired';
    if (s.includes('wait')) return 'waiting';
    if (s.includes('rest')) return 'resting';
    if (s.includes('work')) return 'working';
    return null;
  }
  function safeLink(url) {
    try {
      const u = new URL(String(url || ''), window.location.href);
      return (u.protocol === 'https:' || u.protocol === 'http:') && url ? u.href : '';
    } catch (e) { return ''; }
  }
  async function loadVillage() {
    try {
      const res = await fetch('village.json', { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return { data: await res.json(), ok: true };
    } catch (e) {
      console.warn('Could not read village.json:', e);
      return { data: { villagers: {} }, ok: false };
    }
  }

  // When a note from the Chief changed, like "Oct 28, 4:12 pm"
  function formatTime(ms) {
    const d = new Date(ms);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ', ' +
      d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).toLowerCase();
  }
  // A thread's state, as the villager acts it out
  const STATE_TO_STATUS = { waiting: 'waiting', working: 'working', idle: 'resting', resolved: 'resting' };
  const STATE_RANK = { waiting: 0, working: 1, idle: 2, resolved: 3 };
  const byUrgency = (a, b) => STATE_RANK[a.state] - STATE_RANK[b.state] || b.updated - a.updated;

  const slugOf = (t) => String(t).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

  // Restyle a look from village.json: Amber's "amber" section, or a new
  // villager's "look" section.
  const AMBER_FIELDS = { hairColor: 'hair', hairEndsColor: 'hairTip', hairTieColor: 'accent', jacketColor: 'top', topColor: 'inner', pantsColor: 'bottom' };
  const VILLAGER_FIELDS = { skinColor: 'skin', hairColor: 'hair', hairEndsColor: 'hairTip', topColor: 'top', pantsColor: 'bottom' };
  function applyLook(base, custom, fields) {
    const look = Object.assign({}, base);
    if (!custom || typeof custom !== 'object') return look;
    const color = (v) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v.trim()) ? v.trim() : null);
    const style = String(custom.hairStyle || '').trim().toLowerCase();
    if (style) {
      if (P.hairStyles.includes(style)) look.hairStyle = style;
      else console.warn('village.json: hairStyle "' + style + '" is not one of: ' + P.hairStyles.join(', '));
    }
    Object.keys(fields).forEach((k) => { const c = color(custom[k]); if (c) look[fields[k]] = c; });
    if (color(custom.hairColor) && !color(custom.hairEndsColor)) look.hairTip = look.hair;
    ['glasses', 'hoops', 'cross', 'sneakers'].forEach((k) => { if (custom[k] === false) delete look[k]; });
    return look;
  }

  // ---------- small helpers ----------
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  function dirFrom(dx, dy, fallback) {
    if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return fallback;
    return Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
  }
  const ROW = { down: 0, left: 1, right: 2, up: 3 };

  // =============================================================
  // A person walking around: Amber or a villager.
  // =============================================================
  class Person {
    constructor(scene, look, x, y, tagStyle) {
      this.scene = scene;
      this.look = look;
      this.x = x; this.y = y;
      this.facing = 'down';
      this.path = null;
      this.sprite = scene.add.sprite(x, y, look.key, ROW.down * 3 + 1)
        .setOrigin(0.5, look.originY).setScale(look.scale);
      this.tag = scene.makeTag(tagStyle.text, tagStyle);
      this.tag.setDepth(20000);
      this.walking = false;
    }
    get height() { return this.sprite.displayHeight * this.look.originY; }
    face(dir) {
      this.facing = dir;
      if (!this.walking) this.sprite.setFrame(ROW[dir] * 3 + 1);
    }
    walkAnim(dir) {
      const key = this.look.key + '-walk-' + dir;
      if (!this.walking || this.facing !== dir) {
        this.facing = dir;
        this.walking = true;
        this.sprite.anims.play(key, true);
      }
    }
    stopAnim() {
      if (this.walking) {
        this.walking = false;
        this.sprite.anims.stop();
        this.sprite.setFrame(ROW[this.facing] * 3 + 1);
      }
    }
    // Follow this.path. Returns true when the end is reached.
    followPath(dt, speed) {
      if (!this.path || !this.path.length) return true;
      let budget = speed * dt;
      let dx = 0, dy = 0;
      while (budget > 0 && this.path.length) {
        const [tx, ty] = this.path[0];
        const ex = tx - this.x, ey = ty - this.y;
        const d = Math.hypot(ex, ey);
        if (d <= budget) {
          this.x = tx; this.y = ty; budget -= d; this.path.shift();
          dx = ex; dy = ey;
        } else {
          this.x += (ex / d) * budget; this.y += (ey / d) * budget;
          dx = ex; dy = ey; budget = 0;
        }
      }
      this.walkAnim(dirFrom(dx, dy, this.facing));
      if (!this.path.length) { this.path = null; this.stopAnim(); return true; }
      return false;
    }
    sync() {
      this.sprite.setPosition(this.x, this.y).setDepth(this.y);
      this.tag.setPosition(Math.round(this.x), Math.round(this.y + 13));
    }
  }

  // =============================================================
  // A villager: acts out its status (from the Chief or village.json).
  // =============================================================
  class Villager extends Person {
    constructor(scene, info, look, house, x, y) {
      super(scene, look, x, y, { text: info.name, fill: 0xFBF5EA, stroke: 0x2B2129, color: '#2B2129' });
      this.info = info;
      this.house = house;
      this.state = 'idle';
      this.timer = 0;
      this.inside = false;
      this.strolled = true;
      this.bang = scene.add.image(x, y, 'ph-exclaim').setOrigin(0.5, 1).setScale(1.5).setDepth(20001);
      this.bang.setVisible(info.status === 'waiting');
      this.bangBob = 0;
      this.base = info;     // what village.json says, kept as the backup
      this.replan = false;  // set when the status changes while the village is open
    }
    get status() { return this.info.status; }

    goTo(x, y, then) {
      const path = this.scene.findPath(this.x, this.y, x, y);
      if (!path) { this.x = x; this.y = y; this.path = null; then && then(); return; }
      this.path = path;
      this.onArrive = then;
      this.state = 'walking';
    }

    // Decide what to do next, based on status (or a meeting).
    resume() {
      this.timer = 0;
      if (this.scene.meeting) {
        if (this.inside) this.leaveHouse();
        const [mx, my] = this.meetingSpot;
        this.goTo(mx, my, () => { this.state = 'meeting'; this.face(dirFrom(S.fountain.x - mx, S.fountain.y - 20 - my, 'down')); });
        return;
      }
      const s = this.status;
      if (s === 'working') {
        if (this.inside) return;
        this.goTo(this.house.door.x, this.house.door.y, () => this.enterHouse());
      } else if (s === 'waiting') {
        if (this.inside) this.leaveHouse();
        const [wx, wy] = this.house.doorstep;
        this.goTo(wx, wy, () => { this.state = 'doorstep'; this.face('down'); this.timer = rand(2.5, 5); });
      } else {
        if (this.inside) this.leaveHouse();
        let spot;
        if (!this.strolled && Math.random() < 0.25) { spot = this.scene.randomPlazaSpot(); this.strolled = true; }
        else { spot = this.scene.randomYardSpot(this.house); this.strolled = false; }
        this.goTo(spot[0], spot[1], () => { this.state = 'pause'; this.timer = rand(2, 5.5); this.face(Math.random() < 0.6 ? 'down' : ['left', 'right'][Math.random() < 0.5 ? 0 : 1]); });
      }
    }

    enterHouse() {
      this.state = 'entering';
      this.face('up');
      const scene = this.scene;
      scene.tweens.add({
        targets: this.sprite, alpha: 0, y: this.y - 8, duration: REDUCED ? 1 : 380,
        onComplete: () => {
          this.inside = true;
          this.state = 'inside';
          this.sprite.setVisible(false); this.tag.setVisible(false);
          this.house.setWorker(this);
        }
      });
    }
    leaveHouse() {
      if (!this.inside) return;
      this.inside = false;
      this.house.setWorker(null);
      this.x = this.house.door.x; this.y = this.house.door.y;
      this.sprite.setVisible(true).setAlpha(0);
      this.tag.setVisible(true);
      this.scene.tweens.add({ targets: this.sprite, alpha: 1, duration: REDUCED ? 1 : 300 });
      this.face('down');
    }

    talkTo(player) {
      if (this.inside) return;
      this.path = null; this.stopAnim();
      this.state = 'talking';
      this.face(dirFrom(player.x - this.x, player.y - this.y, 'down'));
    }
    stopTalking() {
      if (this.state === 'talking') { this.state = 'pause'; this.timer = 0.8; }
    }

    update(dt) {
      // a new status: drop what they were doing and head for the right spot
      // (after a talk, a meeting or stepping indoors has finished)
      if (this.replan && !this.scene.meeting && ['pause', 'doorstep', 'inside', 'walking'].includes(this.state)) {
        this.replan = false;
        this.path = null; this.onArrive = null;
        this.resume();
      }
      if (this.state === 'walking') {
        if (this.followPath(dt, S.villagerSpeed)) {
          this.state = 'arrived';
          const cb = this.onArrive; this.onArrive = null;
          cb ? cb() : this.resume();
        }
      } else if (this.state === 'pause') {
        this.timer -= dt;
        if (this.timer <= 0) this.resume();
      } else if (this.state === 'doorstep') {
        this.timer -= dt;
        if (this.timer <= 0) {
          this.face(['down', 'left', 'right', 'down'][Math.floor(Math.random() * 4)]);
          this.timer = rand(2.5, 5);
        }
      }
      if (this.state !== 'entering') this.sync();
      else { this.tag.setPosition(Math.round(this.x), Math.round(this.y + 13)); this.sprite.setDepth(this.y); }
      // the mauve "!"
      const waiting = this.status === 'waiting' && !this.inside;
      this.bang.setVisible(waiting);
      if (waiting) {
        this.bangBob += dt;
        const bob = REDUCED ? 0 : Math.round(Math.sin(this.bangBob * 4) * 2);
        this.bang.setPosition(Math.round(this.x), Math.round(this.y - this.height - 2 + bob));
      }
    }
  }

  // =============================================================
  // Walking rules for one area (the village, or a room inside a house):
  // where people can stand, and routes around anything in the way.
  // open: rectangles you can walk in. blockers: things in the way.
  // =============================================================
  class WalkArea {
    constructor(open, blockers) {
      this.open = open;
      this.blockers = blockers;
      this.gx = Math.min(...open.map((r) => r.x0));
      this.gy = Math.min(...open.map((r) => r.y0));
      this.cols = Math.ceil((Math.max(...open.map((r) => r.x1)) - this.gx) / CELL) + 1;
      this.rows = Math.ceil((Math.max(...open.map((r) => r.y1)) - this.gy) / CELL) + 1;
      this.walk = new Uint8Array(this.cols * this.rows);
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          const [x, y] = this.center(c, r);
          this.walk[r * this.cols + c] = this.canStand(x, y) ? 1 : 0;
        }
      }
    }
    center(c, r) { return [this.gx + c * CELL + CELL / 2, this.gy + r * CELL + CELL / 2]; }
    cellOf(x, y) { return [Math.floor((x - this.gx) / CELL), Math.floor((y - this.gy) / CELL)]; }
    isBlocked(x, y) {
      if (!this.open.some((r) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1)) return true;
      for (const b of this.blockers) {
        if (b.type === 'rect') { if (x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1) return true; }
        else { const dx = (x - b.x) / b.rx, dy = (y - b.y) / b.ry; if (dx * dx + dy * dy <= 1) return true; }
      }
      return false;
    }
    canStand(x, y) {
      return !this.isBlocked(x, y) && !this.isBlocked(x - 9, y) && !this.isBlocked(x + 9, y) && !this.isBlocked(x, y - 5);
    }
    nearestOpenCell(c, r) {
      c = clamp(c, 0, this.cols - 1); r = clamp(r, 0, this.rows - 1);
      if (this.walk[r * this.cols + c]) return [c, r];
      for (let rad = 1; rad < 20; rad++) {
        let best = null, bd = Infinity;
        for (let dr = -rad; dr <= rad; dr++) {
          for (let dc = -rad; dc <= rad; dc++) {
            if (Math.max(Math.abs(dr), Math.abs(dc)) !== rad) continue;
            const cc = c + dc, rr = r + dr;
            if (cc < 0 || rr < 0 || cc >= this.cols || rr >= this.rows || !this.walk[rr * this.cols + cc]) continue;
            const d = dc * dc + dr * dr;
            if (d < bd) { bd = d; best = [cc, rr]; }
          }
        }
        if (best) return best;
      }
      return null;
    }
    lineClear(x0, y0, x1, y1) {
      const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 6);
      for (let i = 1; i <= n; i++) {
        const t = i / n;
        if (!this.canStand(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)) return false;
      }
      return true;
    }
    // Find a walking route around things (A* search on a grid).
    findPath(sx, sy, tx, ty) {
      const cols = this.cols;
      const start = this.nearestOpenCell(...this.cellOf(sx, sy));
      const goal = this.nearestOpenCell(...this.cellOf(tx, ty));
      if (!start || !goal) return null;
      const endPoint = this.canStand(tx, ty) ? [tx, ty] : this.center(goal[0], goal[1]);
      if (this.canStand(sx, sy) && this.lineClear(sx, sy, endPoint[0], endPoint[1])) return [endPoint];
      const N = cols * this.rows;
      const g = new Float32Array(N).fill(Infinity);
      const from = new Int32Array(N).fill(-1);
      const closed = new Uint8Array(N);
      const si = start[1] * cols + start[0], gi = goal[1] * cols + goal[0];
      const h = (i) => { const dc = Math.abs((i % cols) - goal[0]), dr = Math.abs(Math.floor(i / cols) - goal[1]); return Math.max(dc, dr) + 0.414 * Math.min(dc, dr); };
      const heap = [];
      const push = (i, f) => { heap.push([f, i]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
      const pop = () => { const top = heap[0]; const last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
      g[si] = 0; push(si, h(si));
      const dirs = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
      let found = false;
      while (heap.length) {
        const [, i] = pop();
        if (closed[i]) continue;
        if (i === gi) { found = true; break; }
        closed[i] = 1;
        const c = i % cols, r = Math.floor(i / cols);
        for (const [dc, dr, cost] of dirs) {
          const nc = c + dc, nr = r + dr;
          if (nc < 0 || nr < 0 || nc >= cols || nr >= this.rows) continue;
          const ni = nr * cols + nc;
          if (!this.walk[ni] || closed[ni]) continue;
          if (dc && dr && (!this.walk[r * cols + nc] || !this.walk[nr * cols + c])) continue;
          const ng = g[i] + cost;
          if (ng < g[ni]) { g[ni] = ng; from[ni] = i; push(ni, ng + h(ni)); }
        }
      }
      if (!found) return null;
      const cells = [];
      for (let i = gi; i !== -1; i = from[i]) cells.push(this.center(i % cols, Math.floor(i / cols)));
      cells.reverse();
      cells[cells.length - 1] = endPoint;
      // smooth the route: skip corners when there's a clear straight line
      const out = [];
      let cx = sx, cy = sy, k = 0;
      while (k < cells.length) {
        let far = k;
        for (let j = cells.length - 1; j > k; j--) {
          if (this.lineClear(cx, cy, cells[j][0], cells[j][1])) { far = j; break; }
        }
        out.push(cells[far]);
        [cx, cy] = cells[far];
        k = far + 1;
      }
      return out;
    }
  }

  // =============================================================
  // The scene: everything in the village.
  // =============================================================
  class VillageScene extends Phaser.Scene {
    constructor() { super('village'); }

    init(data) {
      this.village = data.village;
      this.villageOk = data.ok;
      this.roster = this.buildRoster();
    }

    // Who lives where: the eight founding villagers, plus anyone added in
    // village.json, who each move into an open plot.
    buildRoster() {
      const data = (this.village && this.village.villagers) || {};
      const fixedIds = new Set(S.villagers.map((v) => v.id));
      const hires = Object.keys(data)
        .filter((id) => !fixedIds.has(id) && id.charAt(0) !== '_' && data[id] && typeof data[id] === 'object')
        .map((id) => ({ id, raw: data[id] }));
      const plots = S.plots.map(() => null);
      hires.forEach((h) => {
        const n = parseInt(h.raw.plot, 10);
        if (n >= 1 && n <= plots.length && !plots[n - 1]) { plots[n - 1] = h; h.plot = n - 1; }
      });
      hires.forEach((h) => {
        if (h.plot != null) return;
        const i = plots.indexOf(null);
        if (i >= 0) { plots[i] = h; h.plot = i; } else h.homeless = true;
      });
      return { data, hires, plots };
    }

    preload() {
      this.missing = new Set();
      this.load.on('loaderror', (file) => this.missing.add(file.key));
      [...S.villagers, S.player].forEach((v) => this.load.image('art-char-' + v.id, ART.character(v.id)));
      S.villagers.forEach((v) => this.load.image('art-portrait-' + v.id, ART.portrait(v.id)));
      S.buildings.forEach((b) => this.load.image('art-bld-' + b.id, ART.building(b.id)));
      this.roster.hires.forEach((h) => {
        this.load.image('art-char-' + h.id, ART.character(slugOf(h.id)));
        this.load.image('art-portrait-' + h.id, ART.portrait(slugOf(h.id)));
        if (h.plot != null) this.load.image('art-plot-' + (h.plot + 1), ART.building(slugOf(h.raw.house || h.id + '-house')));
      });
      this.load.image('art-cottage', ART.building('cottage'));
      this.load.image('art-open-plot', ART.openPlot);
      // room pictures load the first time Amber walks into each house (see enterRoom)
      this.load.image('art-fountain', ART.fountain);
      Object.keys(PROP_WIDTH).forEach((name) => this.load.image('art-' + name, ART.prop(name)));
      this.load.image('art-ground', ART.ground);
    }

    has(key) { return this.textures.exists(key) && !this.missing.has(key); }

    // Register a drawn canvas as a sprite sheet.
    addSheet(key, canvas, fw, fh, cols, rows, pixel) {
      if (this.textures.exists(key)) this.textures.remove(key);
      const tex = this.textures.addCanvas(key, canvas);
      let i = 0;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) tex.add(i++, 0, c * fw, r * fh, fw, fh);
      if (pixel) tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
      return tex;
    }

    // Set up how a person looks: real art if it exists, else the placeholder.
    personLook(id, look) {
      const artKey = 'art-char-' + id;
      let info;
      if (this.has(artKey)) {
        const tex = this.textures.get(artKey);
        const img = tex.getSourceImage();
        const fw = Math.floor(img.width / 3), fh = Math.floor(img.height / 4);
        for (let i = 0; i < 12; i++) tex.add(i, 0, (i % 3) * fw, Math.floor(i / 3) * fh, fw, fh);
        info = { key: artKey, scale: CHARACTER_CELL / fh, originY: 15 / 16, pixel: false };
      } else {
        const sheet = P.characterSheet(look);
        const key = 'ph-char-' + id;
        this.addSheet(key, sheet.canvas, sheet.frameWidth, sheet.frameHeight, 3, 4, true);
        info = { key, scale: sheet.scale || 2, originY: sheet.feet, pixel: true };
      }
      ['down', 'left', 'right', 'up'].forEach((dir) => {
        const r = ROW[dir] * 3;
        this.anims.create({
          key: info.key + '-walk-' + dir,
          frames: [r, r + 1, r + 2, r + 1].map((f) => ({ key: info.key, frame: f })),
          frameRate: 8, repeat: -1
        });
      });
      return info;
    }

    portraitOf(look) {
      const tex = this.textures.get(look.key);
      const f = tex.get(1);
      const cx = Math.round(f.cutWidth * 0.14), cw = Math.round(f.cutWidth * 0.72);
      return { image: tex.getSourceImage(), x: f.cutX + cx, y: f.cutY, w: cw, h: Math.round(f.cutHeight * 0.64), pixel: look.pixel };
    }

    create() {
      const W = S.world.width, H = S.world.height;
      this.meeting = false;
      this.rooms = {};          // rooms built so far, by house id
      this.room = null;         // the room Amber is in (null = outside)
      this.transitioning = false;
      this.pendingEnter = null; // a house Amber is walking to, to go inside

      // ----- shared placeholder textures -----
      const ex = P.exclaim(); this.addSheet('ph-exclaim', ex.canvas, ex.frameWidth, ex.frameHeight, 1, 1, true);
      const ln = P.lantern(); this.addSheet('ph-lantern', ln.canvas, ln.frameWidth, ln.frameHeight, 2, 1, true);
      const lp = P.lamp(); this.addSheet('ph-lamp', lp.canvas, lp.frameWidth, lp.frameHeight, 1, 1, true);
      const bp = P.bellPost(); this.addSheet('ph-bell', bp.canvas, bp.frameWidth, bp.frameHeight, 2, 1, true);
      ['green', 'blossom'].forEach((k) => { const t = P.tree(k); this.addSheet('ph-tree-' + k, t.canvas, t.frameWidth, t.frameHeight, 1, 1, true); });
      this.makeGlowTexture();
      this.makeShadowTexture();
      if (S.buildings.some((b) => this.has('art-bld-' + b.id))) {
        // real house art shows "working" as a warm glow at the door
        UI.legendArt('lantern', this.doorIcon(true), { x: 0, w: 108, h: 108, smooth: true });
        UI.legendArt('lantern-off', this.doorIcon(false), { x: 0, w: 108, h: 108, smooth: true });
      } else {
        UI.legendArt('lantern', ln.canvas, { x: ln.frameWidth, w: ln.frameWidth, h: ln.frameHeight });
        UI.legendArt('lantern-off', ln.canvas, { x: 0, w: ln.frameWidth, h: ln.frameHeight });
      }
      UI.legendArt('exclaim', ex.canvas);

      // ----- ground -----
      const artFountain = this.has('art-fountain');
      if (this.has('art-ground')) {
        this.add.image(0, 0, 'art-ground').setOrigin(0).setDisplaySize(W, H).setDepth(-10000);
      } else {
        // real house art brings its own garden, so the drawn flower beds step aside
        const g = P.ground(S, { artBuildings: S.buildings.filter((b) => this.has('art-bld-' + b.id)).map((b) => b.id), artFountain, artShrubs: this.has('art-shrub') });
        this.addSheet('ph-ground', g.canvas, g.canvas.width, g.canvas.height, 1, 1, true);
        this.add.image(0, 0, 'ph-ground', 0).setOrigin(0).setScale(W / g.canvas.width).setDepth(-10000);
      }

      // ----- fountain -----
      // (blockers are things you can't walk through)
      const F = S.fountain;
      this.blockers = [];
      if (artFountain) {
        // The art's pool is widest about two thirds of the way down the picture.
        const img = this.textures.get('art-fountain').getSourceImage();
        const fw = F.artWidth || 270, fh = img.height * fw / img.width;
        this.add.image(F.x, F.y + 10, 'shadow').setDisplaySize(fw * 1.05, fh * 0.6).setDepth(-4000);
        this.add.image(F.x, F.y + fh * 0.35, 'art-fountain').setOrigin(0.5, 1).setScale(fw / img.width).setDepth(F.y + 8);
        this.blockers.push({ type: 'ellipse', x: F.x, y: F.y + 8, rx: fw * 0.47, ry: fh * 0.24 });
      } else {
        const f = P.fountain();
        this.addSheet('ph-fountain', f.canvas, f.frameWidth, f.frameHeight, 2, 1, true);
        this.anims.create({ key: 'fountain-flow', frames: [{ key: 'ph-fountain', frame: 0 }, { key: 'ph-fountain', frame: 1 }], frameRate: 3, repeat: -1 });
        const fs = this.add.sprite(F.x, F.y + 8, 'ph-fountain', 0).setOrigin(0.5, 1).setScale(2).setDepth(F.y + 8);
        if (!REDUCED) fs.play('fountain-flow');
        this.blockers.push({ type: 'ellipse', x: F.x, y: F.y - 18, rx: 64, ry: 24 });
      }

      // ----- buildings -----
      const data = this.roster.data;
      const retiredIn = (raw) => readStatus(raw && raw.status) === 'retired';
      this.houses = {};
      S.buildings.forEach((b) => {
        const owner = S.villagers.find((v) => v.house === b.id);
        this.makeHouse(b, { artKey: 'art-bld-' + b.id, drawing: P.building(b.id), retired: owner && retiredIn(data[owner.id]) });
      });
      // open plots, and the houses of new villagers who moved into them
      this.plotSpots = [];
      S.plots.forEach((pl, i) => {
        const h = this.roster.plots[i];
        if (!h) { this.makeOpenPlot(pl, i); return; }
        h.houseKey = 'plot-' + (i + 1);
        const own = this.has('art-plot-' + (i + 1));
        this.makeHouse(
          Object.assign({ id: h.houseKey, name: String(h.raw.house || titleCase(h.id) + ' House'), x: pl.x, y: pl.y, w: S.plotSize.w, h: S.plotSize.h, yard: pl.yard }, own ? {} : COTTAGE),
          { artKey: own ? 'art-plot-' + (i + 1) : 'art-cottage', drawing: P.cottage(h.id), retired: retiredIn(h.raw) });
      });

      // ----- trees, lamps, bell, shrubs -----
      S.trees.forEach((t) => {
        if (!this.prop('tree-' + t.kind, t.x, t.y)) {
          this.add.image(t.x, t.y, 'ph-tree-' + (t.kind === 'blossom' ? 'blossom' : 'green')).setOrigin(0.5, 1).setScale(2).setDepth(t.y);
        }
        this.blockers.push({ type: 'rect', x0: t.x - 14, y0: t.y - 14, x1: t.x + 14, y1: t.y + 2 });
      });
      S.lamps.forEach((l) => {
        if (!this.prop('lamp', l.x, l.y)) this.add.image(l.x, l.y, 'ph-lamp').setOrigin(0.5, 1).setScale(2).setDepth(l.y);
        this.blockers.push({ type: 'rect', x0: l.x - 8, y0: l.y - 8, x1: l.x + 8, y1: l.y + 2 });
      });
      const B = S.bell;
      this.bell = this.prop('bell-post', B.x, B.y);
      if (this.bell) {
        // the real bell lights up when rung
        this.bellGlow = this.add.image(B.x, B.y - this.bell.displayHeight * 0.68, 'glow').setBlendMode(Phaser.BlendModes.ADD).setScale(1.1).setDepth(B.y + 0.6).setAlpha(0);
      } else {
        this.bell = this.add.sprite(B.x, B.y, 'ph-bell', 0).setOrigin(0.5, 1).setScale(2).setDepth(B.y);
      }
      this.bellTop = B.y - this.bell.displayHeight;
      this.blockers.push({ type: 'rect', x0: B.x - 22, y0: B.y - 10, x1: B.x + 22, y1: B.y + 2 });
      (S.shrubs || []).forEach((sh) => {
        if (this.prop('shrub', sh.x, sh.y)) this.blockers.push({ type: 'rect', x0: sh.x - 18, y0: sh.y - 12, x1: sh.x + 18, y1: sh.y + 2 });
      });

      this.villageWalk = new WalkArea([{ x0: 14, y0: 24, x1: W - 14, y1: H - 10 }], this.blockers);

      // ----- people -----
      const updated = this.village.updated || '';
      UI.setUpdated(updated);
      this.villagers = [];
      this.residents = []; // retired villagers: off the map, kept for history
      const people = S.villagers.map((v) => ({ id: v.id, raw: data[v.id] || {}, look: v.look, house: this.houses[v.house] }));
      this.roster.hires.forEach((h) => {
        if (h.homeless) {
          UI.toast('No open plot is left for ' + (h.raw.name || titleCase(h.id)) + '. Ask Claude to add another plot.', 6000);
          return;
        }
        people.push({ id: h.id, raw: h.raw, look: applyLook(P.autoLook(h.id), h.raw.look, VILLAGER_FIELDS), house: this.houses[h.houseKey] });
      });
      const slots = this.meetingSlots(people.filter((pp) => !retiredIn(pp.raw)).length);
      people.forEach((pp) => {
        const raw = pp.raw;
        const status = readStatus(raw.status);
        const info = {
          id: pp.id,
          name: raw.name || titleCase(pp.id),
          does: raw.does || raw.about || '',
          doesnt: raw.doesnt || '',
          status: status || 'resting',
          statusNote: raw.status && !status ? 'status "' + raw.status + '" not recognized' : '',
          doing: raw.doing || (this.villageOk ? '' : 'village.json did not load, so there is no status yet.'),
          link: safeLink(raw.link),
          houseName: pp.house.name,
          updated
        };
        const look = this.personLook(pp.id, pp.look);
        // a painted portrait for the talk card if there is one, else the drawn face
        if (this.has('art-portrait-' + pp.id)) {
          const img = this.textures.get('art-portrait-' + pp.id).getSourceImage();
          info.portrait = { image: img, x: 0, y: 0, w: img.width, h: img.height, pixel: false };
        } else info.portrait = this.portraitOf(look);
        if (info.status === 'retired') {
          const r = { info, house: pp.house, inside: true, retired: true, status: 'retired', talkTo() {}, stopTalking() {} };
          pp.house.resident = r;
          this.residents.push(r);
          return;
        }
        // everyone starts at home: at the door, on the doorstep or in the yard
        const [sx, sy] = info.status === 'working' ? [pp.house.door.x, pp.house.door.y]
          : info.status === 'waiting' ? pp.house.doorstep : this.randomYardSpot(pp.house);
        const villager = new Villager(this, info, look, pp.house, sx, sy);
        villager.meetingSpot = slots[this.villagers.length];
        this.villagers.push(villager);
      });
      const playerLook = this.personLook(S.player.id, applyLook(S.player.look, this.village.amber, AMBER_FIELDS));
      this.player = new Person(this, playerLook, S.playerStart.x, S.playerStart.y,
        { text: 'Amber', fill: 0xA9779E, stroke: 0x2B2129, color: '#2B2129' });
      this.player.sync();

      // start everyone off
      this.villagers.forEach((v, i) => { v.sync(); v.state = 'pause'; v.timer = 0.3 + i * 0.25; });
      UI.setWaiting(this.villagers.filter((v) => v.status === 'waiting').length, false);
      UI.setSource('file', updated);
      this.chief = this.villagers.concat(this.residents).find((v) => v.info.id === 'chief-of-staff');
      UI.setChiefLink(this.chief ? this.chief.info.link : '');

      // the Chief of Staff's notes, when this copy of the village can read them
      this.threads = [];
      this.feedChecked = 0;
      if (window.VillageFeed) {
        window.VillageFeed.start(
          (threads) => { this.threads = threads; this.refreshStatuses(); },
          (meta) => { this.feedChecked = meta.checked; this.refreshStatuses(); }
        ).then((ok) => { if (ok) { this.feedOn = true; this.refreshStatuses(); } });
      }

      if (!this.villageOk) {
        UI.toast('Couldn’t read village.json, so everyone is shown as resting. Open the village from its preview link rather than from the file on your computer.', 7000);
      }

      this.setupInput();
      this.setupCamera();
      this.game.events.on('postrender', this.syncScreen, this);
    }

    // ---------- statuses from the Chief of Staff (see js/feed.js) ----------
    // Each villager shows its most urgent open thread: waiting, then working,
    // then idle. Threads that belong to no villager go on the notice board.
    // With no notes yet, everyone goes back to what village.json says.
    refreshStatuses() {
      if (!this.feedOn) return;
      const threads = this.threads;
      const live = threads.length > 0;
      const who = {};
      this.villagers.concat(this.residents).forEach((v) => { who[v.info.id] = v; });
      // a thread with no link of its own opens the project instead
      const project = who['chief-of-staff'] ? who['chief-of-staff'].base.link : '';
      const mine = {}, board = [];
      threads.forEach((t) => {
        const own = safeLink(t.link);
        const thread = Object.assign({}, t, { link: own || project, ownLink: !!own });
        if (t.villager && who[t.villager]) (mine[t.villager] = mine[t.villager] || []).push(thread);
        else if (t.state !== 'resolved') board.push(Object.assign(thread, { stray: t.villager || '' }));
      });
      board.sort(byUrgency);
      const latest = Math.max(this.feedChecked || 0, ...threads.map((t) => t.updated));
      const when = latest ? formatTime(latest) : '';
      let waiting = board.filter((t) => t.state === 'waiting').length;

      this.villagers.forEach((v) => {
        const base = v.base;
        const open = (mine[v.info.id] || []).filter((t) => t.state !== 'resolved').sort(byUrgency);
        const top = open[0];
        let info;
        if (!live) info = base;
        else if (top) {
          info = Object.assign({}, base, {
            status: STATE_TO_STATUS[top.state], statusNote: top.progress, thread: top.title,
            doing: top.line || top.title, link: top.ownLink ? top.link : base.link || top.link,
            linkLabel: top.ownLink ? 'Open thread' : '',
            updated: top.updated ? formatTime(top.updated) : when, more: open.slice(1), live: true
          });
        } else {
          info = Object.assign({}, base, {
            status: 'resting', statusNote: '', thread: '', doing: 'No open threads right now.',
            updated: when, more: [], live: true
          });
        }
        waiting += open.filter((t) => t.state === 'waiting').length;
        const was = v.info.status;
        v.info = info;
        if (info.status !== was) {
          v.replan = true;
          if (this.feedShown && info.status === 'waiting') UI.toast(info.name + ' is waiting on you.', 4000);
        }
        if (this.cardTarget === v) UI.showCard(info);
      });

      this.boardWaiting = live && board.some((t) => t.state === 'waiting');
      if (live) UI.setWaiting(waiting, true);
      else UI.setWaiting(this.villagers.filter((v) => v.status === 'waiting').length, false);
      UI.setBoard(live ? board : null);
      if (this.chief) UI.setChiefLink(this.chief.info.link);
      UI.setSource(live ? 'chief' : 'pending', live ? when : this.village.updated || '');
      if (live) this.feedShown = true;
    }

    // The waiting chip steps through everyone waiting, then the notice board.
    nextWaiting() {
      const stops = this.villagers.filter((v) => v.status === 'waiting');
      if (this.boardWaiting) stops.push('board');
      if (!stops.length) return;
      this.waitIndex = ((this.waitIndex == null ? -1 : this.waitIndex) + 1) % stops.length;
      const stop = stops[this.waitIndex];
      if (stop === 'board') { this.closeCard(); UI.showBoard(); } else this.openCard(stop, false);
    }

    // A little arched door for the help panel: glowing warm when someone is
    // working inside, gray when the house is closed.
    doorIcon(lit) {
      const c = document.createElement('canvas');
      c.width = c.height = 108;
      const x = c.getContext('2d');
      if (lit) {
        const g = x.createRadialGradient(54, 62, 4, 54, 62, 52);
        g.addColorStop(0, 'rgba(255,205,110,0.85)');
        g.addColorStop(1, 'rgba(255,190,90,0)');
        x.fillStyle = g; x.fillRect(0, 0, 108, 108);
      }
      const arch = (l, t, w, h) => {
        x.beginPath(); x.moveTo(l, t + h); x.lineTo(l, t + w / 2);
        x.arc(l + w / 2, t + w / 2, w / 2, Math.PI, 0); x.lineTo(l + w, t + h); x.closePath();
      };
      x.lineWidth = 4; x.strokeStyle = '#2B2129';
      arch(26, 14, 56, 82); x.fillStyle = lit ? '#E9DFCF' : '#B5ADB4'; x.fill(); x.stroke();
      arch(36, 26, 36, 70); x.fillStyle = lit ? '#6F4A68' : '#6F6870'; x.fill(); x.stroke();
      arch(44, 34, 20, 18); x.fillStyle = lit ? '#FFD98A' : '#8E8597'; x.fill();
      x.beginPath(); x.arc(64, 66, 3.5, 0, Math.PI * 2); x.fillStyle = lit ? '#E6C77A' : '#A39BA3'; x.fill();
      return c;
    }

    // Place a prop's real art (a tree, lamp, bell or shrub) standing at x, y,
    // with a soft shadow under it. Returns null when there's no art for it.
    prop(name, x, y) {
      const key = 'art-' + name;
      if (!this.has(key) || !PROP_WIDTH[name]) return null;
      const img = this.textures.get(key).getSourceImage();
      const w = PROP_WIDTH[name];
      this.add.image(x, y, 'shadow').setDisplaySize(w * 0.9, Math.max(8, w * 0.22)).setDepth(-4000);
      return this.add.image(x, y + 2, key).setOrigin(0.5, 1).setScale(w / img.width).setDepth(y);
    }

    makeShadowTexture() {
      const c = document.createElement('canvas');
      c.width = 128; c.height = 64;
      const ctx = c.getContext('2d');
      const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, 'rgba(58,48,36,0.32)');
      g.addColorStop(0.6, 'rgba(58,48,36,0.14)');
      g.addColorStop(1, 'rgba(58,48,36,0)');
      ctx.setTransform(1, 0, 0, 0.5, 0, 0);
      ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
      if (this.textures.exists('shadow')) this.textures.remove('shadow');
      this.textures.addCanvas('shadow', c);
    }

    makeGlowTexture() {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const ctx = c.getContext('2d');
      const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,205,110,0.5)');
      g.addColorStop(0.4, 'rgba(255,190,90,0.18)');
      g.addColorStop(1, 'rgba(255,190,90,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
      if (this.textures.exists('glow')) this.textures.remove('glow');
      this.textures.addCanvas('glow', c);
    }

    makeHouse(b, opts) {
      const artKey = opts.artKey;
      const ph = opts.drawing;
      let sprite, lit = false, art = false, footprint, lantern = null, glow;
      if (this.has(artKey)) {
        // Real art: the bottom of the picture is the front step, a little
        // below the ground line, and the door is at the bottom middle.
        const img = this.textures.get(artKey).getSourceImage();
        const dw = b.artWidth || b.w, dh = img.height * dw / img.width;
        const bottom = b.y + 15;
        sprite = this.add.image(b.x, bottom, artKey).setOrigin(0.5, 1).setScale(dw / img.width);
        art = true;
        // the round stone base it stands on is widest about a fifth of the way up
        footprint = { type: 'ellipse', x: b.x, y: bottom - dh * 0.22, rx: dw * 0.44, ry: Math.max(12, dh * 0.22 - 10) };
        this.add.image(b.x, bottom - dh * 0.2, 'shadow').setDisplaySize(dw * 1.06, dh * 0.4 + 18).setDepth(-4000);
        // when someone is working inside, the door glows warm
        const doorX = b.x + ((b.artDoor || 0.5) - 0.5) * dw;
        glow = this.add.image(doorX, bottom - dh * 0.13, 'glow').setBlendMode(Phaser.BlendModes.ADD).setScale(1.5).setDepth(b.y + 0.6).setVisible(false);
        b = Object.assign({}, b, { w: dw, h: Math.round(dh - 15), doorX });
      } else {
        const sx = b.w / ph.frameWidth; // village pixels per drawing pixel
        const left = b.x - b.w / 2, top = b.y - b.h;
        this.addSheet('ph-bld-' + b.id, ph.canvas, ph.frameWidth, ph.frameHeight, 2, 1, true);
        sprite = this.add.sprite(b.x, b.y, 'ph-bld-' + b.id, 0).setOrigin(0.5, 1).setScale(sx);
        lit = true;
        footprint = { type: 'rect', x0: left + 6, x1: left + b.w - 6, y0: b.y - b.h * 0.6, y1: b.y - 3 };
        // the lantern by the door lights up when someone is working inside
        const lx = left + ph.lantern.x * sx, ly = top + ph.lantern.y * sx;
        glow = this.add.image(lx, ly + 12, 'glow').setBlendMode(Phaser.BlendModes.ADD).setScale(0.9).setDepth(b.y + 0.6).setVisible(false);
        lantern = this.add.sprite(lx, ly, 'ph-lantern', 0).setOrigin(0.5, 0).setScale(2).setDepth(b.y + 0.5);
        b = Object.assign({}, b, { doorX: left + ph.door.x * sx });
      }
      sprite.setDepth(b.y);
      if (!REDUCED) this.tweens.add({ targets: glow, alpha: { from: 0.6, to: 1 }, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      const left = b.x - b.w / 2, top = b.y - b.h;

      const doorX = b.doorX;
      const yardLeft = b.yard === 'left';
      const house = {
        id: b.id, name: b.name, b, sprite, art,
        door: { x: doorX, y: b.y + 14 },
        doorstep: [doorX + (yardLeft ? -30 : 30), b.y + 24],
        yard: yardLeft
          ? { x0: left + 14, x1: doorX - 36, y0: b.y + 32, y1: b.y + 84 }
          : { x0: doorX + 36, x1: left + b.w - 14, y0: b.y + 32, y1: b.y + 84 },
        worker: null,
        setWorker: (v) => {
          house.worker = v;
          if (lantern) lantern.setFrame(v ? 1 : 0);
          glow.setVisible(!!v);
          if (lit) sprite.setFrame(v ? 1 : 0);
        }
      };
      this.houses[b.id] = house;
      this.blockers.push(footprint);
      if (opts.retired) sprite.setTint(0x8E8597); // a retired villager's house goes dark
      if (S.showBuildingNames) {
        const tag = this.makeTag(opts.retired ? b.name + ' \u00b7 closed' : b.name, { fill: opts.retired ? 0xD9D0D6 : 0xFBF5EA, stroke: 0x2B2129, color: '#2B2129', serif: true });
        tag.setPosition(b.x, art ? top - 2 : top + 4).setDepth(19000);
        house.label = tag;
      }
    }

    // An open plot waiting for a new villager.
    makeOpenPlot(pl, i) {
      if (this.has('art-open-plot')) {
        // a paved, hedged plot with a blank sign, waiting for a new neighbor
        const img = this.textures.get('art-open-plot').getSourceImage();
        const dw = PLOT_ART_WIDTH, dh = img.height * dw / img.width, bottom = pl.y + 15;
        this.add.image(pl.x, bottom - dh * 0.2, 'shadow').setDisplaySize(dw * 1.04, dh * 0.42).setDepth(-4000);
        this.add.image(pl.x, bottom, 'art-open-plot').setOrigin(0.5, 1).setScale(dw / img.width).setDepth(pl.y);
        this.blockers.push({ type: 'rect', x0: pl.x - dw * 0.47, x1: pl.x + dw * 0.47, y0: bottom - dh * 0.68, y1: bottom - 8 });
        const tag = this.makeTag('Open plot ' + (i + 1), { fill: 0xEDE5EA, stroke: 0x2B2129, color: '#2B2129', serif: true });
        tag.setPosition(pl.x, bottom - dh - 4).setDepth(19000);
        this.plotSpots.push({ x0: pl.x - dw / 2, x1: pl.x + dw / 2, y0: bottom - dh, y1: bottom + 10, n: i + 1 });
        return;
      }
      const o = P.openPlot();
      if (!this.textures.exists('ph-plot')) this.addSheet('ph-plot', o.canvas, o.frameWidth, o.frameHeight, 1, 1, true);
      this.add.image(pl.x, pl.y, 'ph-plot').setOrigin(0.5, 1).setScale(2).setDepth(-5000);
      const tag = this.makeTag('Open plot ' + (i + 1), { fill: 0xEDE5EA, stroke: 0x2B2129, color: '#2B2129', serif: true });
      tag.setPosition(pl.x, pl.y - o.frameHeight * 2 - 14).setDepth(19000);
      this.plotSpots.push({ x0: pl.x - o.frameWidth, x1: pl.x + o.frameWidth, y0: pl.y - o.frameHeight * 2, y1: pl.y, n: i + 1 });
    }

    // A rounded name plate that stays the same size on screen.
    makeTag(text, o) {
      const t = this.add.text(0, 0, text, {
        fontFamily: o.serif ? '"Playfair Display", Georgia, serif' : 'Inter, system-ui, -apple-system, "Segoe UI", sans-serif',
        fontSize: o.serif ? '14px' : '12px',
        fontStyle: o.serif ? '700' : '600',
        color: o.color,
        resolution: DPR
      }).setOrigin(0.5, 0.5);
      const w = Math.ceil(t.width) + (o.serif ? 18 : 14), h = Math.ceil(t.height) + (o.serif ? 6 : 4);
      const g = this.add.graphics();
      g.fillStyle(o.stroke, 1).fillRoundedRect(-w / 2 - 1.5, -h / 2 - 1.5, w + 3, h + 3, (h + 3) / 2);
      g.fillStyle(o.fill, 1).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
      const c = this.add.container(0, 0, [g, t]);
      c.setSize(w, h);
      c.tagHeight = h;
      (this.tags || (this.tags = [])).push(c);
      if (o.serif) c.setData('anchorBottom', true);
      return c;
    }

    // ---------- walking rules (see WalkArea) ----------
    // Villagers always walk in the village; Amber walks wherever she is.
    canStand(x, y) { return this.villageWalk.canStand(x, y); }
    findPath(sx, sy, tx, ty) { return this.villageWalk.findPath(sx, sy, tx, ty); }
    walkArea() { return this.room ? this.room.walk : this.villageWalk; }

    randomYardSpot(house) {
      const y = house.yard;
      for (let i = 0; i < 16; i++) {
        const x = rand(y.x0, y.x1), yy = rand(y.y0, y.y1);
        if (this.canStand(x, yy)) return [x, yy];
      }
      return [house.doorstep[0], house.doorstep[1]];
    }
    // A spot on the stone square, in front of or beside the fountain (not
    // tucked behind it, where nobody could see them).
    randomPlazaSpot(edge) {
      const p = S.plaza, R = p.radius;
      for (let i = 0; i < 40; i++) {
        const a = rand(-0.35, Math.PI + 0.35), r = edge ? rand(R * 0.78, R * 0.92) : rand(R * 0.7, R * 0.92);
        const x = p.x + Math.cos(a) * r, y = p.y + 20 + Math.sin(a) * r * 0.8;
        if (this.canStand(x, y)) return [x, y];
      }
      return [p.x, p.y + R * 0.85];
    }
    // Spots in a ring around the fountain, one per villager, leaving a gap
    // at the bottom for Amber. The ring widens a little as the village grows.
    meetingSlots(n) {
      const big = this.has('art-fountain');
      const cx = S.fountain.x, cy = S.fountain.y - (big ? 4 : 22);
      const total = n + 1, step = 360 / total;
      const rx = (big ? 205 : 150) + Math.max(0, n - 8) * 10, ry = (big ? 140 : 100) + Math.max(0, n - 8) * 7;
      // with the tall fountain, nobody stands straight behind its spire
      const start = big ? 270 + step / 2 : 270;
      const angles = [];
      for (let k = 0; k < total; k++) angles.push(start + k * step);
      let skip = 0, best = Infinity;
      angles.forEach((d, k) => { const diff = Math.abs((d % 360) - 90); if (diff < best) { best = diff; skip = k; } });
      return angles.filter((_, k) => k !== skip).map((d) => {
        const a = d * Math.PI / 180;
        return [Math.round(cx + Math.cos(a) * rx), Math.round(cy + Math.sin(a) * ry)];
      });
    }

    // ---------- talking ----------
    targetAt(px, py) {
      if (this.room) {
        const R = this.room, rs = R.workerSprite;
        return rs && rs.visible && Math.hypot(rs.x - px, rs.y - py) < 150 ? R.worker : null;
      }
      let best = null, bd = TALK_RANGE;
      [...this.villagers, ...this.residents].forEach((v) => {
        const d = v.inside ? Math.hypot(v.house.door.x - px, v.house.door.y - py) : Math.hypot(v.x - px, v.y - py);
        if (d < bd) { bd = d; best = v; }
      });
      return best;
    }
    // How far Amber is from someone she might talk to.
    distTo(v) {
      const p = this.player;
      if (this.room) {
        const rs = this.room.workerSprite;
        return rs && rs.visible && this.room.worker === v ? Math.hypot(rs.x - p.x, rs.y - p.y) : Infinity;
      }
      return v.inside ? Math.hypot(v.house.door.x - p.x, v.house.door.y - p.y) : Math.hypot(v.x - p.x, v.y - p.y);
    }
    nearBell(px, py) { return Math.hypot(S.bell.x - px, S.bell.y + 10 - py) < 70; }

    openCard(v, near) {
      if (this.cardTarget && this.cardTarget !== v) this.cardTarget.stopTalking();
      this.cardTarget = v;
      this.cardNear = !!near;
      v.talkTo(this.player);
      UI.showCard(v.info);
      this.syncScreen();
    }
    closeCard() {
      if (this.cardTarget) this.cardTarget.stopTalking();
      this.cardTarget = null;
      UI.hideCard();
    }

    toggleMeeting() {
      this.meeting = !this.meeting;
      UI.setMeeting(this.meeting);
      if (!REDUCED && this.bellGlow) {
        this.tweens.add({ targets: this.bellGlow, alpha: { from: 1, to: 0 }, duration: 260, repeat: 2 });
      } else if (!REDUCED) {
        this.bell.setFrame(1);
        this.time.delayedCall(180, () => this.bell.setFrame(0));
        this.time.delayedCall(360, () => this.bell.setFrame(1));
        this.time.delayedCall(540, () => this.bell.setFrame(0));
      }
      this.villagers.forEach((v) => { if (v.state === 'talking') v.state = 'idle'; v.resume(); });
      UI.toast(this.meeting ? 'Ding! Everyone is heading to the fountain.' : 'Meeting over. Back to it, everyone.', 2600);
    }

    // ---------- controls ----------
    setupInput() {
      const kb = this.input.keyboard;
      this.keys = kb.createCursorKeys();
      this.wasd = kb.addKeys('W,A,S,D');
      kb.on('keydown-T', () => {
        if (UI.panelOpen()) return;
        TOUCH = false;
        if (UI.cardOpen()) { this.closeCard(); return; }
        const v = this.targetAt(this.player.x, this.player.y);
        if (v) this.openCard(v, true);
        else if (this.nearBell(this.player.x, this.player.y)) this.toggleMeeting();
        else UI.toast('Walk up close to a villager, then press T.', 2200);
      });
      kb.on('keydown-ESC', () => {
        if (UI.panelOpen() || UI.panelJustClosed()) return;
        if (UI.cardOpen()) this.closeCard();
        else if (this.room) this.leaveRoom();
      });
      kb.on('keydown-E', () => {
        if (UI.panelOpen() || this.transitioning) return;
        TOUCH = false;
        if (this.room) {
          if (this.nearInsideDoor()) this.leaveRoom();
          else UI.toast('Walk to the door, or press Esc, to go back outside.', 2200);
          return;
        }
        const h = this.doorNear(this.player.x, this.player.y);
        if (h && ROOMS[h.id]) this.enterRoom(h);
        else if (h) UI.toast('The ' + h.name + ' isn\u2019t open inside yet. The Workshop is.', 2600);
        else UI.toast('Walk up to a door, then press E.', 2200);
      });

      this.input.on('pointerdown', (pointer) => {
        if (UI.panelOpen()) return;
        if (pointer.wasTouch) TOUCH = true;
        if (this.transitioning) return;
        const pt = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
        const wx = pt.x, wy = pt.y;
        if (this.room) { this.roomPointer(wx, wy); return; }
        // a villager?
        let hit = null, hitDepth = -Infinity;
        this.villagers.forEach((v) => {
          if (v.inside) return;
          const top = v.y - v.height - 4;
          if (wx > v.x - 26 && wx < v.x + 26 && wy > top && wy < v.y + 22 && v.y > hitDepth) { hit = v; hitDepth = v.y; }
        });
        if (hit) { this.openCard(hit, false); return; }
        // the bell?
        if (wx > S.bell.x - 26 && wx < S.bell.x + 26 && wy > this.bellTop + 2 && wy < S.bell.y + 6) { this.toggleMeeting(); return; }
        // a door you can go inside?
        const doorHouse = Object.values(this.houses).find((h) => ROOMS[h.id] && Math.abs(wx - h.door.x) < 30 && wy > h.b.y - 62 && wy < h.b.y + 34);
        if (doorHouse) { this.closeCard(); this.goInside(doorHouse); return; }
        // a building?
        const house = Object.values(this.houses).find((h) => {
          const b = h.b;
          return wx > b.x - b.w / 2 + 6 && wx < b.x + b.w / 2 - 6 && wy > b.y - b.h + 10 && wy < b.y;
        });
        const who = house && (house.worker || house.resident);
        if (who) { this.openCard(who, false); return; }
        this.closeCard();
        this.pendingEnter = null;
        const plot = this.plotSpots.find((sp) => wx > sp.x0 && wx < sp.x1 && wy > sp.y0 && wy < sp.y1);
        if (plot) UI.toast('Open plot ' + plot.n + '. Add a villager to village.json and they\u2019ll move in here.', 3600);
        const tx = house ? house.door.x : wx, ty = house ? house.door.y + 10 : wy;
        const path = this.findPath(this.player.x, this.player.y, tx, ty);
        if (path) { this.player.path = path; this.tapMarker(path[path.length - 1][0], path[path.length - 1][1]); }
      });
    }

    // ---------- going inside ----------
    doorNear(px, py) {
      return Object.values(this.houses).find((h) => Math.hypot(px - h.door.x, py - (h.door.y + 6)) < 56) || null;
    }
    nearInsideDoor() {
      const R = this.room;
      return !!R && Math.hypot(this.player.x - (R.ox + R.def.door.x), this.player.y - (R.oy + R.def.door.y)) < 90;
    }
    // Walk to a door, then go in. If Amber is already there, go straight in.
    goInside(h) {
      const p = this.player;
      if (Math.hypot(p.x - h.door.x, p.y - (h.door.y + 6)) < 56) { this.enterRoom(h); return; }
      const path = this.villageWalk.findPath(p.x, p.y, h.door.x, h.door.y + 10);
      if (path) { p.path = path; this.pendingEnter = h; }
    }

    // Build a room the first time someone walks in. Rooms sit off to the
    // side of the village map, where the village camera never looks.
    getRoom(house) {
      if (this.rooms[house.id]) return this.rooms[house.id];
      const artKey = 'art-room-' + house.id;
      // a painted room brings its own layout (where to walk, where things are)
      const def = this.has(artKey) ? Object.assign({}, ROOMS[house.id], ROOMS[house.id].art) : ROOMS[house.id];
      const n = Object.keys(this.rooms).length;
      const ox = S.world.width + 600 + n * (def.w + 600), oy = 0;
      if (this.has(artKey)) {
        const img = this.textures.get(artKey).getSourceImage();
        this.add.image(ox, oy, artKey).setOrigin(0).setScale(def.w / img.width).setDepth(-9000);
      } else {
        const bg = def.background();
        this.addSheet('room-bg-' + house.id, bg, bg.width, bg.height, 1, 1, true);
        this.add.image(ox, oy, 'room-bg-' + house.id, 0).setOrigin(0).setScale(def.w / bg.width).setDepth(-9000);
        def.props.forEach((pr) => {
          const d = pr.draw();
          const key = 'room-' + house.id + '-' + pr.key;
          this.addSheet(key, d.canvas, d.w, d.h, 1, 1, true);
          this.add.image(ox + pr.x, oy + pr.y, key, 0).setOrigin(0.5, 1).setScale(2).setDepth(oy + pr.y);
        });
        (def.glows || []).forEach((gl) => {
          this.add.image(ox + gl.x, oy + gl.y, 'glow').setBlendMode(Phaser.BlendModes.ADD).setScale(gl.s).setAlpha(0.8).setDepth(oy + 900);
        });
      }
      const off = (r) => ({ x0: ox + r.x0, y0: oy + r.y0, x1: ox + r.x1, y1: oy + r.y1 });
      const walk = new WalkArea(def.open.map(off), def.blockers.map((b) => Object.assign({ type: 'rect' }, off(b))));
      // the villager who works here, at their workstation
      const worker = this.villagers.find((v) => v.house === house) || null;
      let workerSprite = null, workerTag = null;
      if (worker) {
        const L = worker.look;
        workerSprite = this.add.sprite(ox + def.worker.x, oy + def.worker.y, L.key, ROW[def.worker.face] * 3 + 1)
          .setOrigin(0.5, L.originY).setScale(L.scale * (def.personScale || 1)).setDepth(oy + def.worker.y);
        workerTag = this.makeTag(worker.info.name, { fill: 0xFBF5EA, stroke: 0x2B2129, color: '#2B2129' });
        workerTag.setScale(1 / this.baseZoom).setDepth(20000);
      }
      const room = { house, def, ox, oy, w: def.w, h: def.h, walk, worker, workerSprite, workerTag, idle: 3 };
      this.rooms[house.id] = room;
      return room;
    }

    // The worker is at their workstation only while the village has them working inside.
    updateRoomWorker(dt) {
      const R = this.room;
      if (!R || !R.workerSprite) return;
      const here = R.house.worker === R.worker;
      R.workerSprite.setVisible(here);
      R.workerTag.setVisible(here);
      if (!here) return;
      R.idle -= dt;
      if (R.idle <= 0 && this.cardTarget !== R.worker) {
        R.idle = rand(2.5, 5.5);
        const dir = Math.random() < 0.6 ? R.def.worker.face : (Math.random() < 0.5 ? 'left' : 'right');
        R.workerSprite.setFrame(ROW[dir] * 3 + 1);
      }
      R.workerTag.setPosition(Math.round(R.workerSprite.x), Math.round(R.workerSprite.y - R.workerSprite.displayHeight * R.worker.look.originY - 12));
    }

    enterRoom(house) {
      if (this.transitioning || this.room || !ROOMS[house.id]) return;
      this.closeCard();
      this.pendingEnter = null;
      this.transitioning = true;
      const p = this.player, cam = this.cameras.main;
      p.path = null; p.stopAnim();
      cam.fadeOut(REDUCED ? 1 : 240, 18, 13, 16);
      cam.once('camerafadeoutcomplete', () => this.loadRoomArt(house.id, () => {
        const R = this.getRoom(house);
        this.room = R;
        p.x = R.ox + R.def.spawn.x; p.y = R.oy + R.def.spawn.y;
        p.sprite.setScale(p.look.scale * (R.def.personScale || 1));
        p.face('up'); p.sync();
        cam.setBackgroundColor('#1E1719');
        this.applyCameraBounds();
        cam.centerOn(p.x, p.y);
        this.updateRoomWorker(0);
        cam.fadeIn(REDUCED ? 1 : 320, 18, 13, 16);
        this.transitioning = false;
      }));
    }

    // Bigger people inside a painted room take bigger steps.
    roomPace() { return this.room ? Math.sqrt(this.room.def.personScale || 1) : 1; }

    // Fetch a room's picture the first time it's needed, then carry on.
    // A missing picture just means the drawn room is used.
    loadRoomArt(id, then) {
      const key = 'art-room-' + id;
      if (this.textures.exists(key) || this.missing.has(key)) { then(); return; }
      this.load.image(key, ART.room(id));
      this.load.once('complete', then);
      this.load.start();
    }

    leaveRoom() {
      if (this.transitioning || !this.room) return;
      this.closeCard();
      this.transitioning = true;
      const p = this.player, cam = this.cameras.main, house = this.room.house;
      p.path = null; p.stopAnim();
      cam.fadeOut(REDUCED ? 1 : 240, 18, 13, 16);
      cam.once('camerafadeoutcomplete', () => {
        this.room = null;
        p.sprite.setScale(p.look.scale);
        p.x = house.door.x; p.y = house.door.y + 22;
        p.face('down'); p.sync();
        cam.setBackgroundColor('#9EA368');
        this.applyCameraBounds();
        cam.centerOn(p.x, p.y);
        cam.fadeIn(REDUCED ? 1 : 320, 18, 13, 16);
        this.transitioning = false;
      });
    }

    // Tapping inside a room: the worker, the doorway, or the floor.
    roomPointer(wx, wy) {
      const R = this.room, rs = R.workerSprite, p = this.player;
      if (rs && rs.visible && Math.abs(wx - rs.x) < rs.displayWidth * 0.3 && wy > rs.y - rs.displayHeight * R.worker.look.originY && wy < rs.y + 10) { this.openCard(R.worker, false); return; }
      this.closeCard();
      const dx = R.ox + R.def.door.x, dy = R.oy + R.def.door.y;
      const target = Math.abs(wx - dx) < 60 && wy > dy - 36 ? [dx, R.oy + R.h - 6] : [wx, wy];
      const path = R.walk.findPath(p.x, p.y, target[0], target[1]);
      if (path) { p.path = path; this.tapMarker(path[path.length - 1][0], path[path.length - 1][1]); }
    }

    tapMarker(x, y) {
      const g = this.add.graphics().setDepth(y - 1);
      g.lineStyle(2, 0x6F4A68, 1).strokeEllipse(0, 0, 26, 12);
      g.setPosition(x, y);
      this.tweens.add({ targets: g, alpha: 0, scale: 1.5, duration: REDUCED ? 1 : 520, onComplete: () => g.destroy() });
    }

    // ---------- camera ----------
    setupCamera() {
      const cam = this.cameras.main;
      cam.setRoundPixels(true);
      this.layout();
      cam.startFollow(this.player.sprite, true, REDUCED ? 1 : 0.14, REDUCED ? 1 : 0.14, 0, 20);
    }
    layout() {
      const w = window.innerWidth, h = window.innerHeight;
      let z = clamp(Math.min(w / 640, h / 540), 0.8, 1.3);
      z = Math.max(z, w / S.world.width, h / S.world.height);
      this.baseZoom = z;
      const cam = this.cameras.main;
      cam.setSize(this.scale.width, this.scale.height);
      cam.setZoom(DPR * z);
      (this.tags || []).forEach((t) => t.setScale(1 / z));
      this.applyCameraBounds();
    }

    // Keep the camera on the village (or the room). When the screen is
    // bigger than the room, the room sits in the middle.
    applyCameraBounds() {
      const cam = this.cameras.main;
      const r = this.room ? { x: this.room.ox, y: this.room.oy, w: this.room.w, h: this.room.h } : { x: 0, y: 0, w: S.world.width, h: S.world.height };
      const vw = cam.width / cam.zoom, vh = cam.height / cam.zoom;
      const bw = Math.max(r.w, vw), bh = Math.max(r.h, vh);
      cam.setBounds(r.x - (bw - r.w) / 2, r.y - (bh - r.h) / 2, bw, bh);
    }

    // Convert a village position to a screen position (in CSS pixels).
    toScreen(x, y) {
      const v = this.cameras.main.worldView;
      return { x: (x - v.x) * this.baseZoom, y: (y - v.y) * this.baseZoom };
    }

    syncScreen() {
      if (!this.player) return;
      // talk card follows whoever it belongs to
      const v = this.cardTarget;
      if (v && UI.cardOpen()) {
        let ax, ay, by;
        const rs = this.room && this.room.worker === v && this.room.workerSprite && this.room.workerSprite.visible ? this.room.workerSprite : null;
        if (rs) { ax = rs.x; ay = rs.y - 72; by = rs.y + 24; }
        else if (v.inside) { ax = v.house.door.x; ay = v.house.b.y - v.house.b.h * 0.55; by = v.house.b.y + 8; }
        else { ax = v.x; ay = v.y - v.height - (v.status === 'waiting' ? 30 : 4); by = v.y + 30; }
        const s = this.toScreen(ax, ay), sb = this.toScreen(ax, by);
        UI.placeCard(s.x, s.y, sb.y);
      }
      const bs = this.toScreen(S.bell.x, this.bellTop - 2);
      UI.placeMeetingButton(bs.x, bs.y, !this.room);
      // "Enter Workshop" by a door outside, "Back outside" by the door inside
      const p = this.player;
      if (this.transitioning) UI.placeDoorButton(0, 0, '', false);
      else if (this.room) {
        const R = this.room;
        const ds = this.toScreen(R.ox + R.def.door.x + 112, R.oy + R.def.door.y - 6);
        UI.placeDoorButton(ds.x, ds.y, 'Back outside', this.nearInsideDoor(), 'Esc');
      } else {
        const h = this.doorNear(p.x, p.y);
        const open = h && ROOMS[h.id];
        // above the door on a drawn house; below it on real art, so the button doesn't cover the picture
        const ds = open ? this.toScreen(h.door.x, h.art ? h.b.y + 100 : h.b.y - 66) : { x: 0, y: 0 };
        UI.placeDoorButton(ds.x, ds.y, open ? 'Enter ' + h.name : '', !!open, 'E');
      }
    }

    update(time, deltaMs) {
      const dt = Math.min(deltaMs / 1000, 0.05);
      const p = this.player;
      const k = this.keys, a = this.wasd;
      let mx = 0, my = 0;
      if (!UI.panelOpen() && !this.transitioning) {
        if (k.left.isDown || a.A.isDown) mx -= 1;
        if (k.right.isDown || a.D.isDown) mx += 1;
        if (k.up.isDown || a.W.isDown) my -= 1;
        if (k.down.isDown || a.S.isDown) my += 1;
      }
      const A = this.walkArea();
      if (mx || my) {
        TOUCH = false;
        p.path = null;
        this.pendingEnter = null;
        const len = Math.hypot(mx, my);
        const step = S.playerSpeed * this.roomPace() * dt;
        const nx = p.x + (mx / len) * step, ny = p.y + (my / len) * step;
        if (A.canStand(nx, p.y)) p.x = nx;
        if (A.canStand(p.x, ny)) p.y = ny;
        p.walkAnim(dirFrom(mx, my, p.facing));
      } else if (p.path) {
        p.followPath(dt, S.playerSpeed * this.roomPace());
      } else {
        p.stopAnim();
      }
      p.sync();

      // arrived at a door Amber tapped: go in
      if (this.pendingEnter && !p.path && !this.transitioning) {
        const h = this.pendingEnter;
        this.pendingEnter = null;
        if (Math.hypot(p.x - h.door.x, p.y - (h.door.y + 6)) < 60) this.enterRoom(h);
      }
      // walked out through a room's door: back outside
      if (this.room && !this.transitioning) {
        const R = this.room;
        if (p.y > R.oy + R.def.door.y && Math.abs(p.x - (R.ox + R.def.door.x)) < 60) this.leaveRoom();
        else this.updateRoomWorker(dt);
      }

      this.villagers.forEach((v) => v.update(dt));

      // close a card when you walk away from the villager you were talking to
      if (this.cardTarget && this.cardNear) {
        if (this.distTo(this.cardTarget) > (this.room ? 320 : TALK_RANGE * 2.2)) this.closeCard();
      }

      // the hint at the bottom of the screen
      const roomName = this.room ? this.room.def.name : '';
      const door = this.room ? null : this.doorNear(p.x, p.y);
      const openDoor = door && ROOMS[door.id] ? door : null;
      if (TOUCH) {
        if (this.room) UI.setHint('Tap to walk. Tap the doorway to leave.');
        else if (openDoor) UI.setHint('Tap the door to go inside.');
        else UI.setHint('Tap the ground to walk. Tap a villager to talk.');
      } else {
        const v = this.targetAt(p.x, p.y);
        if (UI.cardOpen()) UI.setHint('Press T or Esc to close the card.');
        else if (this.room && v) UI.setHint('Press T to talk to ' + v.info.name + '.');
        else if (this.room && this.nearInsideDoor()) UI.setHint('Press E or Esc to go back outside.');
        else if (this.room) UI.setHint('You\u2019re in the ' + roomName + '. Walk out the door or press Esc to leave.');
        else if (openDoor) UI.setHint('Press E to enter the ' + openDoor.name + '.');
        else if (v && v.retired) UI.setHint('Press T to read about ' + v.info.name + ' (retired).');
        else if (v) UI.setHint(v.inside ? 'Press T to check on ' + v.info.name + ', working inside.' : 'Press T to talk to ' + v.info.name + '.');
        else if (this.nearBell(p.x, p.y)) UI.setHint(this.meeting ? 'Press T to ring the bell and end the meeting.' : 'Press T to ring the bell and call a meeting.');
        else UI.setHint('Walk with the arrow keys or WASD. Press T near a villager to talk.');
      }
    }
  }

  // =============================================================
  // Start up
  // =============================================================
  async function boot() {
    let game = null;
    UI.init({
      onCardClose: () => game && game.scene.getScene('village').closeCard(),
      onMeeting: () => game && game.scene.getScene('village').toggleMeeting(),
      onWaiting: () => {
        const scene = game && game.scene.getScene('village');
        if (scene && scene.villagers) scene.nextWaiting();
      },
      onDoor: () => {
        const scene = game && game.scene.getScene('village');
        if (!scene || scene.transitioning) return;
        if (scene.room) scene.leaveRoom();
        else {
          const h = scene.doorNear(scene.player.x, scene.player.y);
          if (h && ROOMS[h.id]) scene.goInside(h);
        }
      },
      onAboutClose: () => {}
    });
    const fonts = Promise.all([
      document.fonts ? document.fonts.load('600 12px Inter') : null,
      document.fonts ? document.fonts.load('700 14px "Playfair Display"') : null
    ]).catch(() => null);
    const [village] = await Promise.all([loadVillage(), Promise.race([fonts, new Promise((r) => setTimeout(r, 2500))])]);

    const el = document.getElementById('game');
    const size = () => [Math.max(1, Math.round(el.clientWidth * DPR)), Math.max(1, Math.round(el.clientHeight * DPR))];
    const [w, h] = size();
    game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: el,
      width: w, height: h,
      backgroundColor: '#9EA368',
      scale: { mode: Phaser.Scale.NONE, zoom: 1 / DPR },
      render: { antialias: true, roundPixels: true },
      banner: false
    });
    window.judiaVillage = game;
    game.scene.add('village', VillageScene, true, { village: village.data, ok: village.ok });

    let pending = null;
    window.addEventListener('resize', () => {
      clearTimeout(pending);
      pending = setTimeout(() => {
        const [nw, nh] = size();
        game.scale.resize(nw, nh);
        game.scale.setZoom(1 / DPR);
        const scene = game.scene.getScene('village');
        if (scene && scene.cameras) scene.layout();
      }, 60);
    });

    if (UI.firstVisit()) UI.showAbout();
  }

  boot();
})();
