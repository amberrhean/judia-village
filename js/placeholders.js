// =============================================================
// THE JUDIA VILLAGE: PLACEHOLDER ART
// Everything here is drawn in code as small pixel pictures, then
// shown at 2x size (people are drawn at full size, with finer pixels).
// When a real art file is in /art, the game uses that instead and
// skips the matching drawing below.
// =============================================================

(function () {
  const INK = '#2B2129';
  const SHADOW = '#2B212938';
  const CREAM = '#F4EAD8';
  const MAUVE = '#A9779E';
  const PLUM = '#6F4A68';
  const OCHRE = '#D9A752';

  // ---------- color helpers ----------
  const cache = {};
  function rgba(hex) {
    if (cache[hex]) return cache[hex];
    let h = hex.replace('#', '');
    if (h.length === 3) h = h.split('').map((ch) => ch + ch).join('');
    const c = [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16),
      h.length === 8 ? parseInt(h.slice(6, 8), 16) : 255
    ];
    cache[hex] = c;
    return c;
  }
  function toHex(c) {
    return '#' + c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  }
  function mix(a, b, t) {
    const A = rgba(a), B = rgba(b);
    return toHex([0, 1, 2].map((i) => A[i] + (B[i] - A[i]) * t));
  }
  // Negative amount = darker (toward warm ink), positive = lighter (toward cream).
  function shade(hex, amt) {
    return amt < 0 ? mix(hex, '#1E1519', -amt) : mix(hex, '#FFF8EE', amt);
  }

  // Small seeded random numbers, so the map looks the same every visit.
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---------- Pix: a tiny grid of pixels ----------
  class Pix {
    constructor(w, h) {
      this.w = w; this.h = h;
      this.d = new Uint8ClampedArray(w * h * 4); // picture
      this.u = new Uint8ClampedArray(w * h * 4); // soft shadow underneath
    }
    set(x, y, hex) {
      x = Math.floor(x); y = Math.floor(y);
      if (!hex || x < 0 || y < 0 || x >= this.w || y >= this.h) return;
      const c = rgba(hex), i = (y * this.w + x) * 4;
      this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; this.d[i + 3] = c[3];
    }
    clear(x, y) {
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
      this.d[(y * this.w + x) * 4 + 3] = 0;
    }
    on(x, y) {
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return false;
      return this.d[(y * this.w + x) * 4 + 3] > 0;
    }
    paint(x, y, c) { this.set(x, y, typeof c === 'function' ? c(x, y) : c); }
    rect(x0, y0, x1, y1, c) {
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.paint(x, y, c);
    }
    ellipse(cx, cy, rx, ry, c) {
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
        for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
          const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
          if (dx * dx + dy * dy <= 1) this.paint(x, y, c);
        }
      }
    }
    // Rows of a shape given left/right edges per row.
    rows(y0, y1, edges, c) {
      for (let y = y0; y <= y1; y++) {
        const [l, r] = edges(y);
        for (let x = Math.round(l); x <= Math.round(r); x++) this.paint(x, y, c);
      }
    }
    shadow(cx, cy, rx, ry, hex) {
      const c = rgba(hex || SHADOW);
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
        for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
          const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
          if (dx * dx + dy * dy <= 1 && x >= 0 && y >= 0 && x < this.w && y < this.h) {
            const i = (y * this.w + x) * 4;
            this.u[i] = c[0]; this.u[i + 1] = c[1]; this.u[i + 2] = c[2]; this.u[i + 3] = c[3];
          }
        }
      }
    }
    // Draw a 1-pixel ink line around everything that is filled in.
    outline(hex) {
      const marks = [];
      for (let y = 0; y < this.h; y++) {
        for (let x = 0; x < this.w; x++) {
          if (this.on(x, y)) continue;
          if (this.on(x - 1, y) || this.on(x + 1, y) || this.on(x, y - 1) || this.on(x, y + 1)) marks.push([x, y]);
        }
      }
      marks.forEach(([x, y]) => this.set(x, y, hex || INK));
      return this;
    }
    // Copy another Pix on top of this one.
    stamp(src, ox, oy) {
      for (let y = 0; y < src.h; y++) {
        for (let x = 0; x < src.w; x++) {
          const i = (y * src.w + x) * 4;
          if (src.d[i + 3] > 0) this.set(ox + x, oy + y, toHex([src.d[i], src.d[i + 1], src.d[i + 2]]));
        }
      }
    }
    mirror() {
      const m = new Pix(this.w, this.h);
      for (let y = 0; y < this.h; y++) {
        for (let x = 0; x < this.w; x++) {
          const a = (y * this.w + x) * 4, b = (y * this.w + (this.w - 1 - x)) * 4;
          for (let k = 0; k < 4; k++) { m.d[b + k] = this.d[a + k]; m.u[b + k] = this.u[a + k]; }
        }
      }
      return m;
    }
    drawTo(ctx, ox, oy) {
      const img = ctx.createImageData(this.w, this.h);
      for (let i = 0; i < this.d.length; i += 4) {
        const src = this.d[i + 3] > 0 ? this.d : this.u;
        img.data[i] = src[i]; img.data[i + 1] = src[i + 1]; img.data[i + 2] = src[i + 2]; img.data[i + 3] = src[i + 3];
      }
      ctx.putImageData(img, ox, oy);
    }
  }

  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  // A rounded cap: the top row is pulled in 2 pixels, the next row 1.
  function dome(p, x0, x1, top, bottom, c) {
    for (let y = top; y <= bottom; y++) {
      const inset = y === top ? 2 : y === top + 1 ? 1 : 0;
      p.rect(x0 + inset, y, x1 - inset, y, c);
    }
  }

  // Draws a little picture from text rows. Each letter is a color from key.
  function glyph(p, rows, ox, oy, key) {
    rows.forEach((row, y) => {
      [...row].forEach((ch, x) => { if (key[ch]) p.set(ox + x, oy + y, key[ch]); });
    });
  }

  // =============================================================
  // CHARACTERS
  // People are drawn on a 64 x 72 grid (see "people at the finer size"
  // below); hairstyles are drawn at 32 x 36 and doubled.
  // A sheet is 3 columns x 4 rows of frames.
  // Rows: facing down, left, right, up. Columns: step, stand, step.
  // Feet touch the ground 4 pixels above the bottom of each frame.
  // =============================================================
  const FW = 32, FH = 36;

  function palette(look) {
    const C = {};
    C.skin = look.skin;
    C.skinShade = shade(look.skin, -0.2);
    C.blush = mix(look.skin, '#E08AA6', 0.42);
    C.mouth = shade(look.skin, -0.42);
    C.hair = look.hair;
    C.hairLight = shade(look.hair, 0.2);
    C.scalp = mix(look.hair, look.skin, 0.55);
    C.top = look.top;
    C.topShade = shade(look.top, -0.18);
    C.sleeve = look.sleeves || look.top;
    C.sleeveShade = shade(C.sleeve, -0.18);
    C.bottom = look.bottom;
    C.bottomShade = shade(look.bottom, -0.18);
    C.legs = look.legs === 'skin' ? look.skin : look.bottom;
    C.legsShade = shade(C.legs, -0.22);
    C.shoes = '#3A2C33';
    C.sneakers = !!look.sneakers;
    C.socks = look.socks || null;
    C.hairTip = look.hairTip || look.hair;
    C.accent = look.accent || OCHRE;
    return C;
  }

  const tex = {
    locs: (C) => (x, y) => (x % 3 === 0 ? C.hairLight : C.hair),
    curls: (C) => (x, y) => ((x * 3 + y * 5) % 7 === 0 ? C.hairLight : C.hair),
    braids: (C) => (x, y) => ((x + y) % 3 === 0 ? C.hairLight : C.hair),
    twists: (C) => (x, y) => ((x + y * 2) % 4 === 0 ? C.hairLight : C.hair),
    waves: (C) => (x, y) => (((x + (y % 2) * 2) % 4) === 0 ? C.hairLight : C.hair),
    rowsV: (C) => (x, y) => (x % 3 === 1 ? C.scalp : C.hair),
    rowsH: (C) => (x, y) => (y % 3 === 1 ? C.scalp : C.hair)
  };

  // Hairstyles. "behind" draws before the body, "front" after the head.
  const HAIR = {
    locs: {
      behind(p, C, dir) {
        if (dir === 'left') p.rect(17, 18, 24, 27, tex.locs(C));
      },
      front(p, C, dir) {
        const T = tex.locs(C);
        if (dir === 'down') {
          dome(p, 8, 23, 5, 9, T);
          p.rect(7, 9, 9, 26, T); p.rect(22, 9, 24, 26, T);
          p.clear(8, 26); p.clear(23, 26);
          p.rect(7, 22, 9, 22, C.accent); p.rect(22, 19, 24, 19, C.accent);
        } else if (dir === 'left') {
          dome(p, 9, 23, 5, 9, T);
          p.rect(15, 9, 23, 19, T);
          p.rect(20, 23, 24, 23, C.accent);
        } else {
          dome(p, 8, 23, 5, 9, T);
          p.rect(7, 9, 24, 27, T);
          p.clear(8, 27); p.clear(11, 27); p.clear(14, 27); p.clear(17, 27); p.clear(20, 27); p.clear(23, 27);
          p.rect(7, 22, 10, 22, C.accent); p.rect(20, 20, 24, 20, C.accent);
        }
      }
    },
    afro: {
      behind(p, C, dir) {
        if (dir === 'down') p.ellipse(15.5, 11, 11, 9.2, tex.curls(C));
        if (dir === 'left') p.ellipse(17.5, 11, 10.5, 9.2, tex.curls(C));
      },
      front(p, C, dir) {
        const T = tex.curls(C);
        if (dir === 'down') { dome(p, 9, 22, 7, 9, T); p.rect(9, 10, 9, 12, T); p.rect(22, 10, 22, 12, T); }
        else if (dir === 'left') { dome(p, 9, 22, 7, 9, T); p.rect(16, 10, 22, 17, T); }
        else p.ellipse(15.5, 11, 11, 9.2, T);
      }
    },
    twists: {
      behind() {},
      front(p, C, dir) {
        const T = tex.twists(C);
        const bottom = dir === 'up' ? 18 : 9;
        dome(p, 9, 22, 4, bottom, T);
        for (let x = 9; x <= 22; x += 2) p.clear(x, 4);
        if (dir === 'down') { p.rect(9, 10, 9, 11, T); p.rect(22, 10, 22, 11, T); }
        if (dir === 'left') p.rect(17, 10, 22, 15, T);
      }
    },
    fade: {
      behind() {},
      front(p, C, dir) {
        const faded = mix(C.hair, C.skin, 0.45);
        if (dir === 'down') { dome(p, 9, 22, 6, 8, C.hair); p.rect(9, 9, 9, 12, faded); p.rect(22, 9, 22, 12, faded); }
        else if (dir === 'left') { dome(p, 9, 22, 6, 8, C.hair); p.rect(18, 9, 22, 12, C.hair); p.rect(17, 13, 22, 16, faded); }
        else { dome(p, 9, 22, 6, 13, C.hair); p.rect(9, 14, 22, 18, faded); }
      }
    },
    braids: {
      behind(p, C, dir) {
        if (dir === 'left') {
          p.rect(17, 18, 24, 28, tex.braids(C));
          [18, 20, 22, 24].forEach((x) => p.set(x, 29, C.accent));
        }
      },
      front(p, C, dir) {
        const T = tex.braids(C);
        if (dir === 'down') {
          dome(p, 9, 22, 6, 9, T);
          p.rect(15, 7, 16, 9, C.scalp);
          p.rect(6, 9, 9, 28, T); p.rect(22, 9, 25, 28, T);
          [6, 8, 23, 25].forEach((x) => p.set(x, 29, C.accent));
        } else if (dir === 'left') {
          dome(p, 9, 22, 6, 9, T);
          p.rect(16, 10, 23, 19, T);
        } else {
          dome(p, 9, 22, 6, 9, T);
          p.rect(7, 9, 24, 28, T);
          for (let x = 7; x <= 24; x += 2) p.set(x, 29, C.accent);
        }
      }
    },
    puffs: {
      behind() {},
      front(p, C, dir) {
        const T = tex.curls(C);
        if (dir === 'down') {
          dome(p, 9, 22, 7, 9, T);
          p.rect(15, 8, 16, 9, C.scalp);
          p.ellipse(9.5, 6, 4.6, 4.6, T); p.ellipse(22.5, 6, 4.6, 4.6, T);
          p.rect(10, 10, 12, 10, C.accent); p.rect(19, 10, 21, 10, C.accent);
        } else if (dir === 'left') {
          dome(p, 9, 22, 7, 9, T);
          p.rect(17, 10, 22, 16, T);
          p.ellipse(18.5, 5.5, 5, 4.6, T);
          p.rect(16, 9, 20, 9, C.accent);
        } else {
          dome(p, 9, 22, 7, 18, T);
          p.ellipse(9.5, 6, 4.6, 4.6, T); p.ellipse(22.5, 6, 4.6, 4.6, T);
          p.rect(10, 10, 12, 10, C.accent); p.rect(19, 10, 21, 10, C.accent);
        }
      }
    },
    cornrows: {
      behind() {},
      front(p, C, dir) {
        if (dir === 'down') dome(p, 9, 22, 6, 9, tex.rowsV(C));
        else if (dir === 'left') { dome(p, 9, 22, 6, 9, tex.rowsH(C)); p.rect(16, 10, 22, 15, tex.rowsH(C)); }
        else dome(p, 9, 22, 6, 18, tex.rowsV(C));
      }
    },
    waves: {
      behind() {},
      front(p, C, dir) {
        const T = tex.waves(C);
        if (dir === 'down') { dome(p, 9, 22, 7, 9, T); p.rect(9, 10, 9, 11, T); p.rect(22, 10, 22, 11, T); }
        else if (dir === 'left') { dome(p, 9, 22, 7, 9, T); p.rect(17, 10, 22, 15, T); }
        else dome(p, 9, 22, 7, 18, T);
      }
    },
    bun: {
      behind() {},
      front(p, C, dir) {
        if (dir === 'down') {
          dome(p, 9, 22, 6, 9, C.hair);
          p.ellipse(15.5, 4.2, 4.6, 3, C.hair);
          p.rect(11, 7, 13, 7, C.hairLight);
          p.rect(13, 6, 18, 6, C.accent);
          p.rect(9, 10, 9, 11, C.hair); p.rect(22, 10, 22, 11, C.hair);
        } else if (dir === 'left') {
          dome(p, 9, 22, 6, 9, C.hair);
          p.rect(16, 10, 22, 15, C.hair);
          p.ellipse(18, 4.2, 4.6, 3, C.hair);
          p.rect(16, 6, 20, 6, C.accent);
        } else {
          dome(p, 9, 22, 6, 18, C.hair);
          p.ellipse(15.5, 4.2, 4.6, 3, C.hair);
          p.rect(13, 6, 18, 6, C.accent);
        }
      }
    },
    // short straight hair with a swept fringe
    straight: {
      behind() {},
      front(p, C, dir) {
        if (dir === 'down') {
          dome(p, 9, 22, 6, 9, C.hair);
          p.rect(10, 10, 16, 10, C.hair); p.rect(10, 11, 13, 11, C.hair);
          p.rect(9, 10, 9, 12, C.hair); p.rect(22, 10, 22, 12, C.hair);
          p.rect(12, 7, 16, 7, C.hairLight);
        } else if (dir === 'left') {
          dome(p, 9, 22, 6, 9, C.hair);
          p.rect(9, 10, 12, 11, C.hair); p.rect(17, 10, 22, 15, C.hair);
          p.rect(12, 7, 16, 7, C.hairLight);
        } else {
          dome(p, 9, 22, 6, 18, C.hair);
          p.rect(12, 7, 18, 7, C.hairLight);
        }
      }
    },
    // chin-length bob with straight bangs
    bob: {
      behind() {},
      front(p, C, dir) {
        if (dir === 'down') {
          dome(p, 8, 23, 6, 11, C.hair);
          p.rect(7, 10, 9, 19, C.hair); p.rect(22, 10, 24, 19, C.hair);
          p.rect(11, 7, 14, 7, C.hairLight);
          p.rect(19, 9, 20, 9, C.accent);
        } else if (dir === 'left') {
          dome(p, 8, 23, 6, 11, C.hair);
          p.rect(15, 10, 24, 19, C.hair);
          p.rect(11, 7, 14, 7, C.hairLight);
          p.rect(17, 9, 18, 9, C.accent);
        } else {
          dome(p, 8, 23, 6, 19, C.hair);
          p.rect(7, 10, 24, 19, C.hair);
          p.rect(11, 7, 18, 7, C.hairLight);
        }
      }
    },
    // one long braid over the shoulder
    braid: {
      behind(p, C, dir) {
        if (dir === 'left') p.rect(17, 18, 21, 23, C.hair);
      },
      front(p, C, dir) {
        const T = tex.braids(C);
        if (dir === 'down') {
          dome(p, 9, 22, 6, 9, C.hair);
          p.rect(13, 7, 13, 9, C.scalp);
          p.rect(9, 10, 9, 15, C.hair); p.rect(22, 10, 22, 13, C.hair);
          p.rect(21, 12, 24, 26, T);
          p.rect(21, 25, 24, 25, C.accent);
          p.rect(22, 27, 23, 28, C.hair);
          p.rect(10, 7, 12, 7, C.hairLight);
        } else if (dir === 'left') {
          dome(p, 9, 22, 6, 9, C.hair);
          p.rect(16, 10, 22, 18, C.hair);
          p.rect(10, 7, 12, 7, C.hairLight);
        } else {
          dome(p, 9, 22, 6, 18, C.hair);
          p.rect(20, 17, 23, 26, T);
          p.rect(20, 25, 23, 25, C.accent);
          p.rect(21, 27, 22, 28, C.hair);
        }
      }
    },
    // short, a little messy on top
    tousled: {
      behind() {},
      front(p, C, dir) {
        const T = (x, y) => ((x + y) % 4 === 0 ? C.hairLight : C.hair);
        const bottom = dir === 'up' ? 18 : 9;
        dome(p, 9, 22, 5, bottom, T);
        [10, 13, 14, 16, 17, 20, 21].forEach((x) => p.clear(x, 5));
        if (dir === 'down') { p.set(11, 10, C.hair); p.set(12, 10, C.hair); p.set(17, 10, C.hair); p.rect(9, 10, 9, 11, C.hair); p.rect(22, 10, 22, 11, C.hair); }
        if (dir === 'left') { p.rect(9, 10, 10, 10, C.hair); p.rect(17, 10, 22, 15, T); }
      }
    },
    // shoulder-length locs, falling outside the face
    'locs-short': {
      behind(p, C, dir) {
        if (dir === 'left') p.rect(18, 18, 23, 22, tex.locs(C));
      },
      front(p, C, dir) {
        const T = tex.locs(C);
        if (dir === 'down') {
          dome(p, 8, 23, 5, 9, T);
          p.rect(7, 9, 8, 21, T); p.rect(23, 9, 24, 21, T);
          p.set(9, 10, C.hair); p.set(22, 10, C.hair);
          p.clear(8, 21); p.clear(23, 21);
          p.set(7, 18, C.accent); p.set(8, 18, C.accent); p.set(23, 16, C.accent); p.set(24, 16, C.accent);
        } else if (dir === 'left') {
          dome(p, 9, 23, 5, 9, T);
          p.rect(16, 9, 23, 19, T);
          p.rect(20, 14, 23, 14, C.accent);
        } else {
          dome(p, 8, 23, 5, 9, T);
          p.rect(7, 9, 24, 22, T);
          p.clear(8, 22); p.clear(11, 22); p.clear(14, 22); p.clear(17, 22); p.clear(20, 22); p.clear(23, 22);
          p.rect(7, 18, 9, 18, C.accent); p.rect(21, 16, 24, 16, C.accent);
        }
      }
    },
    // locs gathered into a high bun, with a loose loc at each cheek
    'locs-bun': {
      behind() {},
      front(p, C, dir) {
        const T = tex.locs(C);
        const coil = (x, y) => ((x + y * 2) % 3 === 0 ? C.hairLight : C.hair);
        if (dir === 'down') {
          dome(p, 9, 22, 6, 9, T);
          p.ellipse(15.5, 4, 5, 3.4, coil);
          p.rect(12, 7, 19, 7, C.accent);
          p.rect(9, 10, 9, 16, T); p.rect(22, 10, 22, 16, T);
        } else if (dir === 'left') {
          const swept = (x, y) => (y % 3 === 0 ? shade(C.hair, 0.14) : C.hair);
          dome(p, 9, 22, 6, 9, swept);
          p.rect(15, 10, 22, 18, swept);
          p.rect(17, 19, 22, 19, C.hair);
          p.ellipse(17.5, 4, 5, 3.4, coil);
          p.rect(14, 7, 21, 7, C.accent);
          p.rect(9, 10, 9, 15, T);
        } else {
          dome(p, 9, 22, 6, 18, T);
          p.ellipse(15.5, 4, 5, 3.4, coil);
          p.rect(12, 7, 19, 7, C.accent);
        }
      }
    },
    // locs pulled back into a high ponytail
    'locs-ponytail': {
      behind(p, C, dir) {
        const T = tex.locs(C);
        if (dir === 'left') p.rect(20, 17, 24, 25, T);
      },
      front(p, C, dir) {
        const T = tex.locs(C);
        const tie = C.accent;
        if (dir === 'down') {
          dome(p, 9, 22, 6, 9, T);
          p.rect(9, 10, 9, 11, T); p.rect(22, 10, 22, 11, T);
          p.ellipse(15.5, 4.6, 3.6, 2.4, T);
          p.rect(14, 6, 17, 6, tie);
          // the ponytail swings out past the right side of the head
          p.rect(20, 3, 22, 4, T); p.rect(22, 4, 24, 6, T); p.rect(23, 6, 25, 17, T);
          p.clear(23, 17); p.clear(25, 17);
        } else if (dir === 'left') {
          const swept = (x, y) => (y % 3 === 0 ? shade(C.hair, 0.14) : C.hair);
          dome(p, 9, 22, 6, 9, swept);
          p.rect(15, 10, 22, 18, swept);
          p.rect(17, 19, 22, 19, C.hair);
          p.rect(19, 4, 22, 6, T); p.rect(20, 7, 25, 16, T);
          p.rect(19, 6, 21, 7, tie);
          p.clear(20, 16); p.clear(25, 16);
        } else {
          dome(p, 9, 22, 6, 18, T);
          p.rect(13, 5, 18, 7, T);
          p.rect(13, 8, 18, 8, tie);
          p.rect(13, 9, 18, 25, (x, y) => (x % 2 ? C.hairLight : C.hair));
          p.clear(13, 25); p.clear(16, 25);
        }
      }
    },
    // straight, center part, to the shoulders; dark roots fading to hairTip
    centerbob: {
      behind() {},
      front(p, C, dir) {
        const mid = mix(C.hair, C.hairTip, 0.5);
        // three tones with a checkered row between each, so the fade isn't striped
        const band = (x, y) => (y < 12 ? 0 : y === 12 ? (x % 2) : y < 16 ? 1 : y === 16 ? 1 + (x % 2) : 2);
        const T = (x, y) => {
          const c = [C.hair, mid, C.hairTip][band(x, y)];
          return (x % 4 === 1 && y > 9 && y % 3 !== 0) ? shade(c, 0.12) : c;
        };
        if (dir === 'down') {
          dome(p, 8, 23, 6, 9, T);
          p.rect(15, 7, 16, 9, C.scalp);
          p.rect(7, 10, 9, 22, T); p.rect(22, 10, 24, 22, T);
          p.rect(10, 10, 10, 12, T); p.rect(21, 10, 21, 12, T);
          p.clear(7, 22); p.clear(24, 22);
        } else if (dir === 'left') {
          dome(p, 8, 23, 6, 9, T);
          p.rect(15, 10, 24, 22, T);
          p.rect(9, 10, 10, 11, T);
          p.clear(24, 22);
        } else {
          dome(p, 8, 23, 6, 9, T);
          p.rect(7, 10, 24, 22, T);
          p.rect(15, 7, 16, 9, C.scalp);
          p.clear(7, 22); p.clear(24, 22);
        }
      }
    },
    // short wavy hair
    wavy: {
      behind() {},
      front(p, C, dir) {
        const T = (x, y) => ((x + Math.floor(y / 2)) % 3 === 0 ? C.hairLight : C.hair);
        if (dir === 'down') { dome(p, 9, 22, 5, 9, T); p.rect(9, 10, 9, 12, C.hair); p.rect(22, 10, 22, 12, C.hair); }
        else if (dir === 'left') { dome(p, 9, 22, 5, 9, T); p.rect(17, 10, 22, 15, T); }
        else dome(p, 9, 22, 5, 18, T);
      }
    }
  };

  // ---------- people at the finer size ----------
  // Figures are drawn straight onto a 64 x 72 grid, one drawing pixel per
  // village pixel, so they match the grain of the painted houses. Only the
  // hairstyles above are drawn at 32 x 36; they are doubled with
  // smoothing (scale2x) and laid over the head. The middle is x = 31.5,
  // the head fills x 18-45 and y 16-39, and the feet stand on y = 68.
  const W2 = FW * 2, H2 = FH * 2;
  const GLINT = '#FFFDF7';

  // A filled rectangle with rounded corners.
  function rrect(q, x0, y0, x1, y1, r, c) {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = Math.max(x0 + r - x, 0, x - (x1 - r)), dy = Math.max(y0 + r - y, 0, y - (y1 - r));
        if (dx * dx + dy * dy <= r * r + 0.5) q.paint(x, y, c);
      }
    }
  }
  // Recolor only what's already drawn (for shading inside a shape).
  function tint(q, x0, y0, x1, y1, c) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (q.on(x, y)) q.set(x, y, c);
  }
  function line(q, x0, y0, x1, y1, c) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let i = 0; i <= n; i++) q.set(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), c);
  }

  // Shoes: plain, or red high-tops with white soles.
  function shoe(q, C, x0, x1, top) {
    if (C.sneakers) {
      rrect(q, x0, top, x1, top + 3, 1, '#B8383F');
      q.rect(x0 + 1, top, x1 - 1, top, '#CF5A5F');
      q.rect(x0, top + 2, x1, top + 3, '#F6F1EC');
      q.rect(x0 + 1, top + 3, x1 - 1, top + 3, '#DCD3CC');
    } else {
      rrect(q, x0, top, x1, top + 3, 1, C.shoes);
      q.rect(x0 + 1, top, x1 - 1, top, shade(C.shoes, 0.22));
    }
  }
  function leg(q, C, x0, x1, bottom, color) {
    q.rect(x0, 58, x1, bottom, color);
    if (C.socks) q.rect(x0, bottom - 1, x1, bottom, C.socks);
  }
  function hand(q, C, cx, cy) {
    q.ellipse(cx, cy, 2.7, 2.4, C.skin);
    q.set(Math.round(cx + 1), Math.round(cy + 1), C.skinShade);
  }
  // A shirt opening shaped like a V: widest at the collar, narrowing down.
  function vee(q, top, rows, half, color, edge) {
    for (let i = 0; i < rows; i++) {
      const hw = Math.max(0, half - Math.floor(i / 2));
      const l = 31 - hw + 1, r = 32 + hw - 1;
      q.rect(l, top + i, r, top + i, color);
      if (edge) { q.set(l - 1, top + i, edge); q.set(r + 1, top + i, edge); }
    }
  }

  function bodyFront(q, look, C, back, step) {
    const T = look.top, Ts = C.topShade;
    // legs and shoes (one foot lifts a little on each step)
    const liftL = step === 1 ? 2 : 0, liftR = step === -1 ? 2 : 0;
    leg(q, C, 23, 29, 63 - liftL, C.legs); q.rect(28, 58, 29, 61 - liftL, C.legsShade);
    leg(q, C, 34, 40, 63 - liftR, C.legs); q.rect(39, 58, 40, 61 - liftR, C.legsShade);
    shoe(q, C, 22, 30, 64 - liftL); shoe(q, C, 33, 41, 64 - liftR);
    // skirt or trousers
    if (look.dress) {
      q.rows(50, 60, (y) => { const f = Math.floor((y - 50) / 4); return [20 - f, 43 + f]; }, C.bottom);
      q.rows(59, 60, () => [18, 45], C.bottomShade);
      q.rect(42, 50, 45, 58, C.bottomShade); tint(q, 44, 50, 45, 58, C.bottomShade);
    } else {
      q.rect(22, 53, 41, 59, C.bottom);
      q.rect(40, 54, 41, 59, C.bottomShade);
      q.rect(31, 56, 32, 59, C.bottomShade);
    }
    // body and arms
    rrect(q, 20, 40, 43, 54, 3, T);
    q.rect(42, 42, 43, 52, Ts);
    const pockets = look.hands === 'pockets' || look.hoodie;
    if (pockets) {
      // hands tucked into pockets (from behind, the sleeves just end)
      rrect(q, 15, 41, 20, 50, 2, C.sleeve); rrect(q, 43, 41, 48, 50, 2, C.sleeve);
      q.rect(47, 43, 48, 49, C.sleeveShade);
      if (back) { /* nothing more shows */ } else if (look.hoodie) { q.rect(20, 46, 25, 50, C.sleeve); q.rect(38, 46, 43, 50, C.sleeve); }
      else { q.rect(19, 48, 23, 51, C.sleeve); q.rect(40, 48, 44, 51, C.sleeve); q.rect(19, 52, 24, 52, shade(T, -0.32)); q.rect(39, 52, 44, 52, shade(T, -0.32)); }
    } else {
      rrect(q, 15, 41, 20, 51, 2, C.sleeve); rrect(q, 43, 41, 48, 51, 2, C.sleeve);
      q.rect(20, 43, 20, 51, C.sleeveShade); q.rect(43, 43, 43, 51, C.sleeveShade); q.rect(47, 43, 48, 50, C.sleeveShade);
      hand(q, C, 17.5, 53); hand(q, C, 45.5, 53);
    }
    if (back) {
      // what shows from behind
      if (look.overalls) { q.rect(24, 40, 25, 54, look.overalls); q.rect(38, 40, 39, 54, look.overalls); }
      if (look.apron) {
        const A = look.apron;
        q.rect(20, 47, 43, 47, A);
        rrect(q, 27, 45, 30, 49, 1, A); rrect(q, 33, 45, 36, 49, 1, A); q.rect(31, 46, 32, 48, shade(A, -0.18));
        q.rect(29, 50, 30, 53, A); q.rect(33, 50, 34, 53, A);
      }
      if (look.hoodie) { rrect(q, 23, 38, 40, 47, 3, shade(T, -0.1)); q.rect(26, 39, 37, 40, shade(T, -0.24)); }
      return;
    }
    q.rect(28, 40, 35, 41, C.skinShade); // the neck
    const edge = shade(T, -0.26);
    if (look.inner && look.openJacket) {
      // an open jacket over a shirt
      vee(q, 40, 10, 5, look.inner, edge);
      q.rect(31, 50, 31, 54, edge);
    } else if (look.inner) {
      // a V-neck sweater or vest over a collared shirt
      vee(q, 40, 7, 4, look.inner, edge);
      if (look.sleeves && look.sleeves !== T) {
        q.rect(21, 53, 42, 54, shade(T, -0.12));
        for (let x = 22; x <= 41; x += 2) q.set(x, 53, shade(T, -0.22));
      }
    } else if (!look.dress && !look.hoodie) {
      q.rect(29, 42, 34, 42, edge); // a crew neck
    }
    if (look.dress) { q.rect(29, 42, 34, 42, C.skin); q.rect(30, 43, 33, 43, C.skin); }
    if (look.buttons) { const B = shade(T, 0.4); q.rect(31, 48, 32, 48, B); q.rect(31, 51, 32, 51, B); }
    if (look.collar) { q.rect(27, 40, 29, 41, look.collar); q.rect(34, 40, 36, 41, look.collar); }
    if (look.apron) {
      const A = look.apron, As = shade(A, -0.14);
      rrect(q, 25, 42, 38, 48, 1, A); q.rect(23, 47, 40, 59, A);
      q.rect(25, 40, 26, 41, A); q.rect(37, 40, 38, 41, A);
      q.rect(23, 47, 40, 47, As);
      q.rect(27, 50, 36, 50, As); q.rect(27, 51, 27, 54, As); q.rect(36, 51, 36, 54, As); q.rect(27, 54, 36, 54, As);
      q.rect(39, 48, 40, 59, As);
    }
    if (look.overalls) {
      const O = look.overalls, Os = shade(O, -0.15);
      q.rect(24, 45, 39, 54, O); q.rect(24, 40, 25, 45, O); q.rect(38, 40, 39, 45, O);
      q.rect(24, 45, 25, 46, OCHRE); q.rect(38, 45, 39, 46, OCHRE);
      q.rect(28, 47, 35, 47, Os); q.rect(28, 48, 28, 50, Os); q.rect(35, 48, 35, 50, Os); q.rect(28, 50, 35, 50, Os);
      q.rect(38, 47, 39, 54, Os);
    }
    if (look.hoodie) {
      const Hd = shade(T, -0.12);
      q.rect(23, 39, 40, 41, Hd); q.rect(29, 40, 34, 41, C.skinShade);
      q.rect(28, 42, 28, 47, shade(T, 0.45)); q.rect(35, 42, 35, 47, shade(T, 0.45));
      q.rect(24, 46, 39, 52, shade(T, -0.05));
      q.rect(25, 46, 38, 46, shade(T, -0.25)); line(q, 24, 47, 25, 52, shade(T, -0.2)); line(q, 39, 47, 38, 52, shade(T, -0.2));
    }
    if (look.bowtie) {
      const D = shade(look.bowtie, -0.25);
      q.rect(27, 41, 30, 42, look.bowtie); q.rect(27, 40, 28, 43, look.bowtie);
      q.rect(33, 41, 36, 42, look.bowtie); q.rect(35, 40, 36, 43, look.bowtie);
      q.rect(31, 41, 32, 42, D);
    }
  }

  function bodySide(q, look, C, step) {
    const T = look.top, Ts = C.topShade;
    if (step === 0) {
      leg(q, C, 28, 35, 63, C.legs); q.rect(34, 58, 35, 61, C.legsShade);
      shoe(q, C, 26, 35, 64);
    } else {
      const frontC = step === -1 ? C.legs : C.legsShade, backC = step === -1 ? C.legsShade : C.legs;
      leg(q, C, 34, 39, 63, backC); shoe(q, C, 34, 41, 64);
      leg(q, C, 22, 27, 63, frontC); shoe(q, C, 20, 27, 64);
    }
    if (look.dress) {
      q.rows(50, 60, (y) => { const f = Math.floor((y - 50) / 4); return [21 - f, 42 + f]; }, C.bottom);
      q.rows(59, 60, () => [19, 44], C.bottomShade);
    } else {
      q.rect(23, 53, 40, 59, C.bottom); q.rect(39, 54, 40, 59, C.bottomShade);
    }
    rrect(q, 23, 40, 40, 54, 3, T);
    q.rect(39, 42, 40, 52, Ts);
    if (!look.hoodie) q.rect(25, 40, 31, 41, C.skinShade);
    const edge = shade(T, -0.26);
    if (look.inner && look.openJacket) { q.rect(23, 41, 25, 50, look.inner); q.rect(26, 41, 26, 49, edge); }
    else if (look.inner) { q.rect(23, 40, 24, 45, look.inner); q.rect(25, 41, 25, 44, edge); }
    if (look.dress) q.rect(23, 40, 27, 41, C.skin);
    if (look.collar) q.rect(23, 40, 26, 41, look.collar);
    if (look.apron) {
      // the apron hugs the front
      q.rect(23, 43, 25, 59, look.apron); q.rect(26, 43, 26, 59, shade(look.apron, -0.14));
      q.rect(25, 40, 26, 42, look.apron);
    }
    if (look.overalls) { q.rect(23, 45, 27, 54, look.overalls); q.rect(28, 40, 29, 45, look.overalls); q.rect(28, 45, 29, 46, OCHRE); }
    if (look.hoodie) { rrect(q, 33, 38, 40, 45, 2, shade(T, -0.12)); q.rect(25, 40, 30, 41, C.skinShade); q.rect(25, 42, 25, 46, shade(T, 0.45)); }
    if (look.bowtie) q.rect(22, 40, 25, 42, look.bowtie);
    // the arm swings with each step
    const armX = step === -1 ? 26 : step === 1 ? 34 : 30;
    const pockets = look.hands === 'pockets' || look.hoodie;
    rrect(q, armX, 41, armX + 4, pockets ? 50 : 51, 2, C.sleeve);
    q.rect(armX + 4, 43, armX + 4, pockets ? 49 : 50, C.sleeveShade);
    if (pockets) q.rect(armX - 1, 51, armX + 5, 51, shade(T, -0.32));
    else hand(q, C, armX + 2, 53);
    return armX;
  }

  // Things people carry, held in a hand.
  function items(q, look, C, dir, armX) {
    const item = look.item;
    if (!item) return;
    const paper = '#F3E9D8', paperShade = '#DCCFBB', ink = '#C9B9A4';
    if (dir === 'down') {
      if (item === 'clipboard') {
        q.rect(45, 44, 53, 58, paper); q.rect(53, 45, 53, 58, paperShade); q.rect(45, 58, 53, 58, paperShade);
        q.rect(47, 43, 51, 45, '#7A6B73');
        q.rect(47, 48, 51, 48, ink); q.rect(47, 51, 50, 51, ink); q.rect(47, 54, 51, 54, ink);
        hand(q, C, 45.5, 53);
      } else if (item === 'book') {
        q.rect(9, 45, 17, 56, PLUM); q.rect(9, 45, 10, 56, shade(PLUM, -0.22)); q.rect(18, 46, 19, 55, paper);
        q.rect(12, 48, 14, 49, OCHRE);
        hand(q, C, 17.5, 53);
      } else if (item === 'camera') {
        const S = '#3D3139';
        line(q, 23, 41, 27, 45, S); line(q, 40, 41, 36, 45, S);
        rrect(q, 26, 45, 37, 51, 1, S); q.rect(28, 44, 30, 44, S);
        q.ellipse(31.5, 48, 3, 2.8, '#2B2129'); q.ellipse(31.5, 48, 2, 1.8, '#9CC9CB'); q.set(31, 47, GLINT);
        q.set(35, 46, OCHRE);
      } else if (item === 'briefcase') {
        const L = '#8A5A3C';
        q.rect(14, 55, 21, 55, '#5E3D2A'); q.rect(14, 56, 14, 56, '#5E3D2A'); q.rect(21, 56, 21, 56, '#5E3D2A');
        rrect(q, 10, 57, 25, 67, 2, L); q.rect(11, 57, 24, 58, '#A9714C'); q.rect(11, 66, 24, 67, shade(L, -0.2));
        q.rect(17, 60, 18, 61, OCHRE);
        hand(q, C, 17.5, 53);
      } else if (item === 'pencil') {
        q.rect(46, 42, 47, 57, OCHRE); q.rect(47, 42, 47, 57, shade(OCHRE, -0.15));
        q.rect(46, 38, 47, 40, '#E59AA0'); q.rect(46, 41, 47, 41, '#B5ADB4');
        q.rect(46, 58, 47, 59, '#E8C9A0'); q.set(46, 60, '#6B4A3A');
        hand(q, C, 45.5, 53);
      }
    } else if (dir === 'left') {
      const hx = armX + 2;
      if (item === 'clipboard') { q.rect(armX - 5, 45, armX + 1, 57, paper); q.rect(armX - 4, 44, armX - 1, 45, '#7A6B73'); q.rect(armX - 4, 49, armX, 49, ink); hand(q, C, hx, 53); }
      if (item === 'book') { q.rect(armX - 3, 46, armX + 4, 55, PLUM); q.rect(armX - 3, 46, armX - 2, 55, shade(PLUM, -0.22)); hand(q, C, hx, 53); }
      if (item === 'camera') { rrect(q, 19, 45, 25, 51, 1, '#3D3139'); q.rect(17, 47, 18, 49, '#9CC9CB'); line(q, 27, 41, 24, 45, '#3D3139'); }
      if (item === 'briefcase') {
        q.rect(armX - 1, 55, armX + 5, 55, '#5E3D2A');
        rrect(q, armX - 4, 57, armX + 8, 67, 2, '#8A5A3C'); q.rect(armX - 3, 57, armX + 7, 58, '#A9714C');
        hand(q, C, hx, 53);
      }
      if (item === 'pencil') { q.rect(armX + 1, 42, armX + 2, 58, OCHRE); q.rect(armX + 1, 39, armX + 2, 41, '#E59AA0'); q.set(armX + 1, 59, '#6B4A3A'); hand(q, C, hx, 53); }
    } else if (item === 'briefcase') {
      // from behind, the case is in the other hand
      q.rect(42, 55, 49, 55, '#5E3D2A');
      rrect(q, 38, 57, 53, 67, 2, '#8A5A3C'); q.rect(39, 57, 52, 58, '#A9714C');
      hand(q, C, 45.5, 53);
    }
  }

  function head(q, look, C, dir) {
    rrect(q, 18, 16, 45, 39, 5, C.skin);
    tint(q, 44, 20, 45, 36, C.skinShade);
    tint(q, 22, 38, 41, 39, C.skinShade);
    if (dir === 'down' || dir === 'up') {
      rrect(q, 15, 25, 18, 31, 1, C.skin); q.rect(16, 27, 16, 29, C.skinShade);
      rrect(q, 45, 25, 48, 31, 1, C.skinShade); q.rect(47, 27, 47, 29, shade(C.skin, -0.32));
    }
    const eye = (x, y) => { rrect(q, x, y, x + 3, y + 4, 1, INK); q.set(x + 1, y + 1, GLINT); };
    if (dir === 'down') {
      eye(24, 27); eye(36, 27);
      rrect(q, 19, 33, 23, 34, 1, C.blush); rrect(q, 40, 33, 44, 34, 1, C.blush);
      q.set(30, 35, C.mouth); q.set(33, 35, C.mouth); q.rect(31, 36, 32, 36, C.mouth);
    } else if (dir === 'left') {
      q.rect(16, 29, 17, 31, C.skin); // the nose
      rrect(q, 31, 26, 35, 32, 1, C.skin); q.rect(32, 28, 33, 30, C.skinShade); // the ear
      eye(21, 27);
      rrect(q, 21, 33, 25, 34, 1, C.blush);
      q.rect(18, 35, 19, 35, C.mouth);
    }
  }

  // Beards, mustaches, freckles, round glasses and headphones.
  function face(q, look, C, dir) {
    const front = dir === 'down', side = dir === 'left';
    if (look.beard && dir !== 'up') {
      const B = (x, y) => ((x * 3 + y * 5) % 7 === 0 ? C.hairLight : C.hair);
      if (front) {
        q.rect(18, 31, 20, 35, B); q.rect(43, 31, 45, 35, B);
        q.rows(36, 40, (y) => [18 + (y - 36) * 1.2, 45 - (y - 36) * 1.2], B);
        q.rect(27, 33, 36, 34, B);
        q.rect(29, 36, 34, 36, C.mouth); q.rect(30, 37, 33, 37, shade(C.mouth, 0.15));
      } else if (side) {
        q.rect(28, 28, 31, 34, B);
        q.rows(34, 40, (y) => [17 + Math.max(0, y - 38), 31 - (y - 34)], B);
        q.rect(17, 33, 22, 34, B);
        q.rect(18, 36, 19, 36, C.mouth);
      }
    } else if (look.mustache && dir !== 'up') {
      const M = C.hair;
      if (front) { q.rect(28, 33, 35, 33, M); q.rect(27, 34, 36, 34, M); q.rect(26, 35, 27, 35, M); q.rect(36, 35, 37, 35, M); q.rect(29, 33, 30, 33, C.hairLight); }
      if (side) { q.rect(18, 33, 21, 33, M); q.rect(17, 34, 22, 34, M); q.rect(18, 35, 19, 35, M); }
    }
    if (look.freckles && dir !== 'up') {
      const F = mix(C.skin, '#B8653F', 0.35);
      if (front) [[21, 31], [23, 31], [22, 32], [40, 31], [42, 31], [41, 32]].forEach(([x, y]) => q.set(x, y, F));
      if (side) [[22, 32], [24, 32], [23, 33]].forEach(([x, y]) => q.set(x, y, F));
    }
    if (look.glasses && look.glassesStyle !== 'halfrim' && dir !== 'up') {
      const G = look.glasses;
      const ring = (cx) => {
        for (let y = 23; y <= 35; y++) for (let x = cx - 6; x <= cx + 6; x++) {
          const dx = (x + 0.5 - cx) / 4.6, dy = (y + 0.5 - 29.5) / 4.3, d = dx * dx + dy * dy;
          if (d >= 0.68 && d <= 1.05) q.set(x, y, G);
        }
      };
      if (front) { ring(26); ring(38); q.rect(30, 28, 33, 28, G); }
      if (side) { ring(23); q.rect(27, 28, 33, 28, G); }
    }
    if (look.headphones) {
      const band = '#4A3D47', cup = MAUVE, cupShade = shade(MAUVE, -0.22);
      if (side) {
        q.rect(24, 10, 35, 11, band); q.rect(34, 12, 35, 23, band);
        rrect(q, 30, 22, 38, 33, 2, cup); rrect(q, 32, 24, 36, 31, 1, cupShade);
      } else {
        q.rect(20, 10, 43, 11, band); q.rect(18, 12, 19, 13, band); q.rect(44, 12, 45, 13, band);
        q.rect(16, 14, 17, 21, band); q.rect(46, 14, 47, 21, band);
        rrect(q, 12, 21, 18, 32, 2, cup); rrect(q, 45, 21, 51, 32, 2, cup);
        q.rect(17, 23, 18, 30, cupShade); q.rect(45, 23, 46, 30, cupShade); q.rect(13, 23, 13, 26, shade(MAUVE, 0.3));
      }
    }
  }

  // ---------- hair at the finer size ----------
  // Doubles a small drawing while rounding off stair-step corners (the
  // "Scale2x" method), so curves read smoother.
  function scale2x(p) {
    const W = p.w, H = p.h, q = new Pix(W * 2, H * 2);
    const key = (x, y) => {
      if (x < 0 || y < 0 || x >= W || y >= H) return -1;
      const i = (y * W + x) * 4;
      return p.d[i + 3] ? (p.d[i] << 16) | (p.d[i + 1] << 8) | p.d[i + 2] : -1;
    };
    const copy = (tx, ty, sx, sy) => {
      const o = (ty * q.w + tx) * 4;
      if (sx < 0 || sy < 0 || sx >= W || sy >= H) return;
      const i = (sy * W + sx) * 4;
      for (let k = 0; k < 4; k++) q.d[o + k] = p.d[i + k];
    };
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const P = key(x, y), A = key(x, y - 1), B = key(x + 1, y), L = key(x - 1, y), D = key(x, y + 1);
        if (P === -1) continue; // empty pixels stay empty; only filled ones get rounded
        copy(x * 2, y * 2, ...(L === A && L !== D && A !== B ? [x, y - 1] : [x, y]));
        copy(x * 2 + 1, y * 2, ...(A === B && A !== L && B !== D ? [x, y - 1] : [x, y]));
        copy(x * 2, y * 2 + 1, ...(D === L && D !== B && L !== A ? [x, y + 1] : [x, y]));
        copy(x * 2 + 1, y * 2 + 1, ...(B === D && B !== A && D !== L ? [x, y + 1] : [x, y]));
      }
    }
    return q;
  }

  // Finer hair textures for the doubled hair: thinner strands, smaller
  // curls. Styles not listed keep their drawn texture.
  const FINE_HAIR = {
    locs: (x) => x % 3 === 0,
    curls: (x, y) => (x * 3 + y * 5) % 9 === 0 || (x + y * 4) % 13 === 0,
    braids: (x, y) => (x + y) % 4 === 0,
    twists: (x, y) => (x + y * 2) % 5 === 0,
    waves: (x, y) => (x + (Math.floor(y / 2) % 2) * 3) % 6 === 0
  };
  const HAIR_FAMILY = {
    locs: 'locs', 'locs-short': 'locs', 'locs-bun': 'locs', 'locs-ponytail': 'locs',
    afro: 'curls', braids: 'braids', twists: 'twists', waves: 'waves'
  };
  function fineHair(h, look, C, dir) {
    // a locs bun seen from the side is swept back, so its strands run sideways
    const sweptBack = look.hairStyle === 'locs-bun' && dir === 'left';
    const fine = sweptBack ? (x, y) => y % 3 === 0 : FINE_HAIR[HAIR_FAMILY[look.hairStyle]];
    if (!fine) return;
    const hair = toHex(rgba(C.hair)), light = toHex(rgba(C.hairLight)), swept = shade(C.hair, 0.14);
    for (let y = 0; y < h.h; y++) {
      for (let x = 0; x < h.w; x++) {
        if (!h.on(x, y)) continue;
        const i = (y * h.w + x) * 4, c = toHex([h.d[i], h.d[i + 1], h.d[i + 2]]);
        if (c === hair || c === light || (sweptBack && c === swept)) h.set(x, y, fine(x, y) ? light : hair);
      }
    }
  }

  // Small jewelry and glasses, drawn thin: half-rim glasses, hoop
  // earrings hanging from the earlobe, and a Latin cross on a fine chain.
  // Hoops hide behind the hair from the back.
  function fineDetails(q, look, C, dir) {
    const front = dir === 'down', side = dir === 'left';
    if (look.glasses && look.glassesStyle === 'halfrim' && dir !== 'up') {
      const G = look.glasses, rim = mix(C.skin, '#E6E0EC', 0.5);
      const lens = (x0) => {
        q.rect(x0, 26, x0 + 7, 27, G);
        q.rect(x0, 28, x0, 31, rim); q.rect(x0 + 7, 28, x0 + 7, 31, rim);
        q.rect(x0 + 1, 32, x0 + 6, 32, rim);
      };
      if (front) { lens(22); lens(34); q.rect(30, 28, 33, 28, G); }
      if (side) { lens(19); q.rect(27, 26, 33, 26, G); }
    }
    if (look.hoops && dir !== 'up') {
      const H = look.hoops, Hs = shade(look.hoops, -0.3);
      const hoop = (x0, y0) => {
        for (let y = 0; y < 8; y++) {
          for (let x = 0; x < 7; x++) {
            const dx = (x - 3) / 3.2, dy = (y - 3.5) / 3.8, d = dx * dx + dy * dy;
            if (d >= 0.42 && d <= 1) q.set(x0 + x, y0 + y, x > 3 || y > 4 ? Hs : H);
          }
        }
      };
      if (front) { hoop(13, 31); hoop(44, 31); }
      if (side) hoop(30, 32);
    }
    if (look.cross && front) {
      const X = look.cross, chain = mix(X, look.inner || look.top, 0.45);
      line(q, 28, 41, 30, 43, chain); line(q, 35, 41, 33, 43, chain);
      q.rect(31, 43, 32, 50, X); q.rect(29, 45, 34, 46, X);
    }
  }

  // A soft light from the top left along each figure's edges, then a thin
  // outline tinted by what it wraps around.
  function finish(q) {
    const W = q.w, H = q.h;
    const filled = (x, y) => x >= 0 && y >= 0 && x < W && y < H && q.d[(y * W + x) * 4 + 3] > 0;
    const hexAt = (x, y) => { const i = (y * W + x) * 4; return toHex([q.d[i], q.d[i + 1], q.d[i + 2]]); };
    const keep = new Set([INK.toLowerCase(), GLINT.toLowerCase()]);
    const changes = [];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (!filled(x, y)) continue;
        const c = hexAt(x, y);
        if (keep.has(c)) continue;
        if (!filled(x - 1, y) || !filled(x, y - 1)) changes.push([x, y, shade(c, 0.1)]);
        else if (!filled(x + 1, y) || !filled(x, y + 1)) changes.push([x, y, shade(c, -0.12)]);
      }
    }
    changes.forEach(([x, y, c]) => q.set(x, y, c));
    const marks = [];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (filled(x, y)) continue;
        const n = [[x, y + 1], [x, y - 1], [x - 1, y], [x + 1, y]].find(([a, b]) => filled(a, b));
        if (n) marks.push([x, y, mix(hexAt(n[0], n[1]), INK, 0.78)]);
      }
    }
    marks.forEach(([x, y, c]) => q.set(x, y, c));
    return q;
  }

  function figure(look, dir, step) {
    const C = palette(look);
    const style = HAIR[look.hairStyle] || HAIR.bun;
    const q = new Pix(W2, H2);
    q.shadow(31.5, 67.6, 15, 4);
    // hair that falls behind the body
    const behind = new Pix(FW, FH);
    style.behind(behind, C, dir);
    q.stamp(scale2x(behind), 0, 0);
    let armX = 30;
    if (dir === 'left') armX = bodySide(q, look, C, step);
    else bodyFront(q, look, C, dir === 'up', step);
    items(q, look, C, dir, armX);
    head(q, look, C, dir);
    const front = new Pix(FW, FH);
    style.front(front, C, dir);
    const hair = scale2x(front);
    fineHair(hair, look, C, dir);
    q.stamp(hair, 0, 0);
    face(q, look, C, dir);
    fineDetails(q, look, C, dir);
    return finish(q);
  }

  // A sheet is 3 columns x 4 rows of 64 x 72 frames.
  function characterSheet(look) {
    const c = canvas(W2 * 3, H2 * 4);
    const ctx = c.getContext('2d');
    const dirs = ['down', 'left', 'right', 'up'];
    dirs.forEach((dir, row) => {
      [-1, 0, 1].forEach((step, col) => {
        // facing right is the left-facing figure, flipped
        const q = dir === 'right' ? figure(look, 'left', step).mirror() : figure(look, dir, step);
        q.drawTo(ctx, col * W2, row * H2);
      });
    });
    return { canvas: c, frameWidth: W2, frameHeight: H2, feet: 68 / 72, scale: 1 };
  }

  // =============================================================
  // BUILDINGS
  // Drawn at half size. The front door is always at the bottom.
  // =============================================================
  const W_CREAM = { wall: '#F4EAD8', wallShade: '#E0CFB6' };
  const W_SOFT = { wall: '#EEDFE6', wallShade: '#D9C4CF' };
  const W_STONE = { wall: '#EFE6D6', wallShade: '#D7C9B1' };
  const ROOF = {
    mauve: { roof: '#A9779E', shade: '#8C5D82', light: '#BE93B4' },
    plum: { roof: '#6F4A68', shade: '#573853', light: '#87607F' },
    ink: { roof: '#4A3D47', shade: '#382D36', light: '#5E4F5B' },
    ochre: { roof: '#D4A55A', shade: '#B78942', light: '#E5C083' }
  };
  const WIN = { frame: '#FFF9EE', dark: '#4B3F4D', darkHi: '#62546A', lit: '#F6CF6E', litHi: '#FCE9AE' };

  const ICONS = {
    shirt: ['.##.##.', '#######', '#######', '.#####.', '.#####.', '.#####.'],
    camera: ['.##....', '#######', '###c###', '##c#c##', '###c###', '#######'],
    book: ['##...##', '#c#.#c#', '#cc#cc#', '#cc#cc#', '#cc#cc#', '.##.##.'],
    pencil: ['.....##', '....#o#', '...#o#.', '..#o#..', '.#o#...', '##.....'],
    chart: ['.....#.', '...#.#.', '...#.#.', '.#.#.#.', '.#.#.#.', '#######'],
    bag: ['..###..', '.#...#.', '#######', '#mmmmm#', '#mmmmm#', '#######']
  };
  const ICON_KEY = { '#': INK, c: '#F3E9D8', o: OCHRE, m: MAUVE };

  function roof(p, o) {
    const R = o.roof;
    const top = o.roofTop, bottom = o.eave;
    const inset = o.roofInset;
    const edges = (y) => {
      const t = (y - top) / (bottom - top);
      return [inset + (1 - inset) * t, (o.W - 1 - inset) + ((o.W - 2) - (o.W - 1 - inset)) * t];
    };
    p.rows(top, bottom, edges, (x, y) => {
      const k = y - top;
      if (y >= bottom - 1) return R.shade;
      if (k === 0) return R.light;
      if (o.thatch) return ((x * 7 + Math.floor(k / 2) * 3) % 5 === 0) ? R.shade : R.roof;
      if (k % 4 === 3) return R.shade;
      const band = Math.floor(k / 4);
      return ((x + (band % 2) * 3) % 6 === 0) ? R.shade : R.roof;
    });
    if (o.thatch) {
      // round off the top corners for a soft thatched look
      const [l, r] = edges(top);
      for (let i = 0; i < 3; i++) { p.clear(Math.round(l) + i, top); p.clear(Math.round(r) - i, top); }
      p.clear(Math.round(edges(top + 1)[0]), top + 1); p.clear(Math.round(edges(top + 1)[1]), top + 1);
    }
  }

  function wall(p, o) {
    p.rect(5, o.eave, o.W - 6, o.H - 2, o.siding ? (x, y) => ((y - o.eave) % 4 === 3 ? o.wallShade : o.wall) : o.wall);
    p.rect(o.W - 6, o.eave, o.W - 6, o.H - 2, o.wallShade);
    p.rect(5, o.eave + 1, o.W - 6, o.eave + 1, o.wallShade);
    // stone foundation
    p.rect(5, o.H - 5, o.W - 6, o.H - 2, (x, y) => (((x + (y % 2) * 3) % 6 === 0) || y === o.H - 5 ? '#B4A588' : '#CFC1A6'));
  }

  function windowAt(p, x, y, w, h, lit, opts) {
    opts = opts || {};
    p.rect(x, y, x + w - 1, y + h - 1, WIN.frame);
    p.rect(x + 1, y + 1, x + w - 2, y + h - 2, lit ? WIN.lit : WIN.dark);
    p.set(x + 1, y + 1, lit ? WIN.litHi : WIN.darkHi); p.set(x + 2, y + 1, lit ? WIN.litHi : WIN.darkHi);
    const mx = x + Math.floor(w / 2), my = y + Math.floor(h / 2);
    p.rect(mx, y, mx, y + h - 1, WIN.frame);
    if (!opts.noCross) p.rect(x, my, x + w - 1, my, WIN.frame);
    if (opts.arch) { p.clear(x, y); p.clear(x + w - 1, y); }
    p.rect(x - 1, y + h, x + w, y + h, opts.sill || '#D7C9B1');
    if (opts.shutters) {
      p.rect(x - 3, y, x - 2, y + h - 1, opts.shutters); p.rect(x + w + 1, y, x + w + 2, y + h - 1, opts.shutters);
    }
    if (opts.flowers) {
      p.rect(x, y + h + 1, x + w - 1, y + h + 2, '#9C6B4A');
      for (let i = 0; i < w; i++) p.set(x + i, y + h, i % 2 ? '#7E9864' : [MAUVE, '#FFF6EA', OCHRE][i % 3]);
    }
  }

  function doorAt(p, x, w, h, bottom, color, opts) {
    opts = opts || {};
    const top = bottom - h + 1;
    p.rect(x - 1, top - 1, x + w, bottom, opts.frame || '#D7C9B1');
    p.rect(x, top, x + w - 1, bottom, color);
    p.clear(x - 1, top - 1); p.clear(x + w, top - 1);
    p.set(x, top, opts.frame || '#D7C9B1'); p.set(x + w - 1, top, opts.frame || '#D7C9B1');
    if (opts.double) p.rect(x + Math.floor(w / 2), top + 1, x + Math.floor(w / 2), bottom, shade(color, -0.25));
    else p.rect(x + 2, top + 3, x + w - 3, top + 3, shade(color, -0.2));
    if (opts.glass) p.rect(x + 2, top + 2, x + w - 3, top + Math.floor(h / 3), WIN.dark);
    p.set(x + w - 3, top + Math.floor(h / 2), OCHRE);
  }

  function signAt(p, cx, y, icon) {
    const rows = ICONS[icon];
    const w = rows[0].length + 6, h = rows.length + 4;
    const x = Math.round(cx - w / 2);
    p.rect(x, y, x + w - 1, y + h - 1, '#9C6B4A');
    p.rect(x + 1, y + 1, x + w - 2, y + h - 2, '#FBF4E8');
    glyph(p, rows, x + 3, y + 2, ICON_KEY);
  }

  function lanternBracket(p, x, y) {
    p.rect(x, y, x + 3, y, INK);
    p.rect(x, y, x, y + 1, INK);
  }

  const BUILDINGS = {
    'town-hall'(lit) {
      const o = { W: 128, H: 120, roofTop: 40, eave: 66, roofInset: 18, ...W_CREAM, roof: ROOF.mauve };
      const p = new Pix(o.W, o.H);
      p.shadow(64, 118, 62, 3);
      wall(p, o);
      roof(p, o);
      // bell tower in front of the roof
      p.rect(51, 26, 76, 66, '#F4EAD8'); p.rect(76, 26, 76, 66, '#E0CFB6');
      p.rect(55, 29, 72, 41, WIN.dark); p.clear(55, 29); p.clear(72, 29);
      p.ellipse(63.5, 36, 4.2, 4.5, OCHRE); p.rect(59, 39, 68, 40, OCHRE); p.rect(62, 32, 65, 33, '#E9C47A');
      p.rect(63, 41, 64, 41, INK);
      p.ellipse(63.5, 53, 6, 6, MAUVE); p.ellipse(63.5, 53, 3.6, 3.6, '#F4EAD8'); p.rect(63, 49, 64, 57, MAUVE); p.rect(59, 53, 68, 53, MAUVE);
      // pointed tower roof
      p.rows(9, 26, (y) => { const t = (y - 9) / 17; return [63.5 - 1 - t * 13.5, 63.5 + t * 13.5]; },
        (x, y) => (y >= 25 ? ROOF.plum.shade : ((x + y) % 5 === 0 ? ROOF.plum.shade : ROOF.plum.roof)));
      // dove weathervane
      p.rect(63, 5, 64, 9, INK);
      glyph(p, ['..cc...', '.cccc.#', 'ccccccc', '..cc...'], 59, 1, { c: '#FFF6EA', '#': OCHRE });
      // columns, door, windows
      [44, 80].forEach((x) => { p.rect(x, 70, x + 3, 114, '#FBF4E8'); p.rect(x + 3, 70, x + 3, 114, '#E0CFB6'); p.rect(x - 1, 68, x + 4, 69, '#E0CFB6'); });
      doorAt(p, 55, 18, 26, 117, PLUM, { double: true });
      [[14, 78], [28, 78], [88, 78], [102, 78]].forEach(([x, y]) => windowAt(p, x, y, 11, 15, lit, { arch: true, flowers: true }));
      p.rect(51, 118, 76, 119, '#CFC1A6');
      lanternBracket(p, 76, 92);
      return { p, door: { x: 64, w: 18 }, lantern: { x: 79, y: 93 } };
    },
    'sketch-cottage'(lit) {
      const o = { W: 88, H: 80, roofTop: 6, eave: 38, roofInset: 14, thatch: true, ...W_CREAM, roof: ROOF.ochre };
      const p = new Pix(o.W, o.H);
      p.shadow(44, 78, 42, 3);
      wall(p, o);
      roof(p, o);
      p.ellipse(22, 54, 7, 7, MAUVE); p.ellipse(22, 54, 5, 5, lit ? WIN.lit : WIN.dark);
      p.rect(22, 49, 22, 59, MAUVE); p.rect(17, 54, 27, 54, MAUVE); p.set(20, 51, lit ? WIN.litHi : WIN.darkHi);
      windowAt(p, 60, 48, 12, 12, lit, { flowers: true });
      doorAt(p, 38, 12, 22, 77, MAUVE, {});
      p.rect(38, 66, 49, 66, shade(MAUVE, -0.25));
      signAt(p, 44, 42, 'pencil');
      lanternBracket(p, 50, 61);
      return { p, door: { x: 44, w: 12 }, lantern: { x: 53, y: 62 } };
    },
    workshop(lit) {
      const o = { W: 96, H: 88, roofTop: 8, eave: 40, roofInset: 14, siding: true, wall: '#D8B48E', wallShade: '#BE9670', roof: ROOF.ink };
      const p = new Pix(o.W, o.H);
      p.shadow(48, 86, 46, 3);
      p.rect(68, 2, 76, 24, (x, y) => (((x + (y % 2) * 2) % 4 === 0) || y % 3 === 0 ? '#9E5C40' : '#B9714F'));
      p.rect(67, 1, 77, 3, '#4A3D47');
      wall(p, o);
      roof(p, o);
      windowAt(p, 12, 52, 13, 12, lit, { flowers: true });
      windowAt(p, 71, 52, 13, 12, lit, { flowers: true });
      doorAt(p, 36, 24, 28, 85, '#9C6B4A', { double: true, frame: '#7E5238' });
      for (let i = 0; i < 12; i++) { p.set(37 + i, 60 + i * 2, '#7E5238'); p.set(58 - i, 60 + i * 2, '#7E5238'); }
      signAt(p, 48, 44, 'shirt');
      lanternBracket(p, 61, 64);
      return { p, door: { x: 48, w: 24 }, lantern: { x: 64, y: 65 } };
    },
    'photo-studio'(lit) {
      const o = { W: 96, H: 88, roofTop: 6, eave: 40, roofInset: 14, ...W_SOFT, roof: ROOF.plum };
      const p = new Pix(o.W, o.H);
      p.shadow(48, 86, 46, 3);
      wall(p, o);
      roof(p, o);
      // big glass skylight for good light
      p.rect(28, 13, 67, 31, '#CFE3E4');
      p.rect(28, 13, 67, 13, '#4A3D47'); p.rect(28, 31, 67, 31, '#4A3D47');
      [28, 41, 54, 67].forEach((x) => p.rect(x, 13, x, 31, '#4A3D47'));
      for (let i = 0; i < 8; i++) { p.set(31 + i, 28 - i * 2, '#F2FAFA'); p.set(44 + i, 28 - i * 2, '#F2FAFA'); }
      windowAt(p, 10, 49, 24, 20, lit, { noCross: false });
      windowAt(p, 70, 52, 14, 13, lit, { flowers: true });
      doorAt(p, 43, 13, 24, 85, PLUM, { glass: true });
      signAt(p, 49, 43, 'camera');
      lanternBracket(p, 57, 64);
      return { p, door: { x: 49, w: 13 }, lantern: { x: 60, y: 65 } };
    },
    'records-office'(lit) {
      const o = { W: 96, H: 88, roofTop: 8, eave: 40, roofInset: 16, ...W_CREAM, roof: ROOF.mauve };
      const p = new Pix(o.W, o.H);
      p.shadow(48, 86, 46, 3);
      p.rect(20, 4, 26, 22, '#B9714F'); p.rect(19, 3, 27, 5, '#4A3D47');
      wall(p, o);
      roof(p, o);
      [[14, 50], [70, 50]].forEach(([x, y]) => windowAt(p, x, y, 12, 14, lit, { shutters: PLUM, flowers: true }));
      doorAt(p, 42, 13, 24, 85, PLUM, {});
      signAt(p, 48, 44, 'chart');
      lanternBracket(p, 56, 64);
      return { p, door: { x: 48, w: 13 }, lantern: { x: 59, y: 65 } };
    },
    library(lit) {
      const o = { W: 96, H: 88, roofTop: 6, eave: 38, roofInset: 18, ...W_CREAM, roof: ROOF.plum };
      const p = new Pix(o.W, o.H);
      p.shadow(48, 86, 46, 3);
      wall(p, o);
      roof(p, o);
      p.rect(4, 38, 91, 41, '#FBF4E8'); p.rect(4, 41, 91, 41, '#E0CFB6');
      [8, 30, 62, 84].forEach((x) => { p.rect(x, 42, x + 3, 82, '#FBF4E8'); p.rect(x + 3, 42, x + 3, 82, '#E0CFB6'); });
      windowAt(p, 15, 50, 11, 18, lit, { arch: true });
      windowAt(p, 70, 50, 11, 18, lit, { arch: true });
      doorAt(p, 41, 14, 26, 85, '#9C6B4A', { double: true, frame: '#7E5238' });
      signAt(p, 48, 44, 'book');
      lanternBracket(p, 56, 64);
      return { p, door: { x: 48, w: 14 }, lantern: { x: 59, y: 65 } };
    },
    shopfront(lit) {
      const o = { W: 96, H: 88, roofTop: 8, eave: 38, roofInset: 16, ...W_CREAM, roof: ROOF.mauve };
      const p = new Pix(o.W, o.H);
      p.shadow(48, 86, 46, 3);
      wall(p, o);
      roof(p, o);
      // display window with little products inside
      windowAt(p, 10, 54, 32, 22, lit, { noCross: true });
      p.rect(14, 68, 20, 74, MAUVE); p.rect(20, 70, 21, 72, MAUVE); // mug
      p.rect(25, 64, 34, 74, '#F3E9D8'); p.rect(23, 64, 36, 66, '#F3E9D8'); p.rect(28, 67, 31, 70, MAUVE); // tee
      doorAt(p, 55, 14, 26, 85, PLUM, { glass: true });
      windowAt(p, 74, 56, 12, 13, lit, { flowers: true });
      // striped awning
      for (let x = 6; x <= 89; x++) {
        const stripe = Math.floor((x - 6) / 6) % 2 ? '#FBF4E8' : MAUVE;
        p.rect(x, 42, x, 49, stripe);
        if ((x - 6) % 6 < 4) p.set(x, 50, stripe);
      }
      p.rect(6, 42, 89, 42, shade(MAUVE, -0.2));
      signAt(p, 48, 31, 'bag');
      lanternBracket(p, 69, 67);
      return { p, door: { x: 62, w: 14 }, lantern: { x: 72, y: 68 } };
    },
    bank(lit) {
      const o = { W: 104, H: 92, roofTop: 6, eave: 30, roofInset: 18, ...W_STONE, roof: ROOF.ink };
      const p = new Pix(o.W, o.H);
      p.shadow(52, 90, 50, 3);
      wall(p, o);
      roof(p, o);
      // pediment with a coin
      p.rows(30, 44, (y) => { const t = (y - 30) / 14; return [52 - 4 - t * 44, 52 + 3 + t * 44]; }, '#FBF4E8');
      p.rect(8, 44, 95, 46, '#E3D6BF');
      p.ellipse(52, 38, 5, 5, OCHRE); p.ellipse(52, 38, 3, 3, '#E9C47A'); p.rect(52, 35, 52, 41, '#B98A42');
      [12, 28, 70, 86].forEach((x) => { p.rect(x, 47, x + 4, 84, '#FBF4E8'); p.rect(x + 4, 47, x + 4, 84, '#E0CFB6'); p.rect(x - 1, 47, x + 5, 48, '#E0CFB6'); });
      windowAt(p, 18, 56, 8, 14, lit, { arch: true });
      windowAt(p, 78, 56, 8, 14, lit, { arch: true });
      doorAt(p, 44, 16, 28, 89, '#4A3D47', { double: true, frame: '#B4A588' });
      lanternBracket(p, 62, 66);
      return { p, door: { x: 52, w: 16 }, lantern: { x: 65, y: 67 } };
    }
  };

  // A cottage for a new villager. The seed (their id) picks the colors,
  // so each new house looks a little different but stays the same.
  function hashOf(seed) {
    let h = 2166136261;
    for (const ch of String(seed)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function cottageDraw(seed, lit) {
    const h = hashOf(seed);
    const roofs = [ROOF.mauve, ROOF.plum, ROOF.ink, ROOF.ochre];
    const walls = [W_CREAM, W_SOFT, W_STONE];
    const doors = [PLUM, MAUVE, '#9C6B4A', '#4A3D47'];
    const roofC = roofs[h % 4];
    const o = { W: 96, H: 88, roofTop: 8, eave: 40, roofInset: 15, ...walls[(h >>> 3) % 3], roof: roofC, thatch: roofC === ROOF.ochre };
    const p = new Pix(o.W, o.H);
    p.shadow(48, 86, 46, 3);
    if ((h >>> 6) % 2) { p.rect(68, 3, 75, 22, '#B9714F'); p.rect(67, 2, 76, 4, '#4A3D47'); }
    wall(p, o);
    roof(p, o);
    const shutters = (h >>> 8) % 2 ? PLUM : null;
    windowAt(p, 14, 50, 12, 14, lit, { shutters, flowers: true });
    windowAt(p, 70, 50, 12, 14, lit, { shutters, flowers: true });
    doorAt(p, 42, 13, 24, 85, doors[(h >>> 10) % 4], {});
    lanternBracket(p, 56, 64);
    return { p, door: { x: 48, w: 13 }, lantern: { x: 59, y: 65 } };
  }
  function cottage(seed) {
    const day = cottageDraw(seed, false), lit = cottageDraw(seed, true);
    day.p.outline(INK); lit.p.outline(INK);
    const c = canvas(day.p.w * 2, day.p.h);
    const ctx = c.getContext('2d');
    day.p.drawTo(ctx, 0, 0);
    lit.p.drawTo(ctx, day.p.w, 0);
    return { canvas: c, frameWidth: day.p.w, frameHeight: day.p.h, door: day.door, lantern: day.lantern };
  }

  // An open plot: a staked garden bed with a little sign and one sprout,
  // waiting for a new villager's house.
  function openPlot() {
    const w = 88, h = 52;
    const p = new Pix(w, h);
    p.rect(6, 14, 81, 45, '#8A6647');
    p.rect(7, 15, 80, 44, (x, y) => ((y - 15) % 4 === 3 ? '#A07A58' : '#B78C66'));
    for (let x = 4; x <= 83; x++) if (x % 3) { p.set(x, 12, '#F4EAD8'); p.set(x, 47, '#F4EAD8'); }
    for (let y = 12; y <= 47; y++) if (y % 3) { p.set(4, y, '#F4EAD8'); p.set(83, y, '#F4EAD8'); }
    const top = new Pix(w, h);
    [[3, 7], [82, 7], [3, 42], [82, 42]].forEach(([x, y]) => top.rect(x, y, x + 1, y + 6, '#9C6B4A'));
    top.rect(43, 27, 44, 32, '#6C8556'); top.rect(40, 24, 42, 26, '#86A06C'); top.rect(45, 23, 47, 25, '#86A06C');
    top.rect(14, 31, 15, 44, '#7E5238');
    top.rect(8, 22, 21, 31, '#9C6B4A'); top.rect(9, 23, 20, 30, '#FBF4E8');
    top.rect(14, 24, 15, 29, MAUVE); top.rect(12, 26, 17, 27, MAUVE);
    top.outline(INK);
    p.stamp(top, 0, 0);
    const c = canvas(w, h);
    p.drawTo(c.getContext('2d'), 0, 0);
    return { canvas: c, frameWidth: w, frameHeight: h };
  }

  // A starting look for a new villager, picked from their id.
  function autoLook(seed) {
    const h = hashOf(seed + ':look');
    const pick = (arr, k) => arr[((h >>> (k * 4)) & 0xff) % arr.length];
    return {
      skin: pick(['#5A3825', '#4A2C1F', '#7A4A30', '#85513A', '#A86A40', '#BE875E', '#E3B48C', '#F2D3C0'], 0),
      hair: pick(['#1E1719', '#2A1D1F', '#3A2720', '#2E211C'], 1),
      hairStyle: pick(['locs', 'afro', 'braids', 'puffs', 'twists', 'waves', 'bob', 'straight', 'wavy', 'bun', 'cornrows', 'centerbob'], 2),
      top: pick(['#6F4A68', '#8FA58A', '#C97B63', '#5E6B86', '#A9779E', '#D9A752', '#F3E9D8'], 3),
      bottom: pick(['#3D3139', '#4A3A44', '#5A4E58'], 4),
      legs: 'pants',
      accent: OCHRE
    };
  }

  function building(id) {
    const draw = BUILDINGS[id];
    if (!draw) return null;
    const day = draw(false), lit = draw(true);
    day.p.outline(INK); lit.p.outline(INK);
    const c = canvas(day.p.w * 2, day.p.h);
    const ctx = c.getContext('2d');
    day.p.drawTo(ctx, 0, 0);
    lit.p.drawTo(ctx, day.p.w, 0);
    return { canvas: c, frameWidth: day.p.w, frameHeight: day.p.h, door: day.door, lantern: day.lantern };
  }

  // =============================================================
  // PROPS
  // =============================================================
  function fountain() {
    const w = 64, h = 56;
    const c = canvas(w * 2, h);
    const ctx = c.getContext('2d');
    for (let f = 0; f < 2; f++) {
      const p = new Pix(w, h);
      p.shadow(32, 52, 31, 3.5);
      const stone = '#E6DAC2', stoneShade = '#C9B998', stoneLight = '#F6EEDD';
      const water = '#9FCFD0', waterShade = '#7FB6B9', waterLight = '#DDF2EF';
      p.ellipse(32, 47, 30, 6, stoneShade);
      p.rect(2, 38, 61, 47, (x, y) => (y === 47 ? stoneShade : ((x + (y % 2) * 4) % 8 === 0 ? stoneShade : stone)));
      p.ellipse(32, 38, 30, 9, stoneLight);
      p.ellipse(32, 38.5, 26.5, 7, water);
      p.ellipse(32, 40.5, 25, 4.5, waterShade);
      // ripples
      [[18, 37], [40, 39], [27, 41], [46, 36]].forEach(([x, y], i) => {
        const dx = f === 0 ? 0 : (i % 2 ? 1 : -1);
        p.rect(x + dx, y, x + dx + 3, y, waterLight);
      });
      // pedestal and upper bowl
      p.rect(29, 21, 34, 38, stone); p.rect(33, 21, 34, 38, stoneShade);
      p.ellipse(32, 21, 12, 4, stoneLight); p.ellipse(32, 21, 9, 2.5, water);
      p.rect(31, 13, 32, 20, waterLight);
      p.ellipse(31.5, 12, 2, 2, waterLight);
      // falling water
      const drops = f === 0 ? [[22, 24], [19, 28], [17, 32], [41, 24], [44, 28], [46, 32]] : [[21, 26], [18, 30], [16, 34], [42, 26], [45, 30], [47, 34]];
      drops.forEach(([x, y]) => { p.set(x, y, waterLight); p.set(x, y + 1, water); });
      p.outline(INK);
      p.drawTo(ctx, f * w, 0);
    }
    return { canvas: c, frameWidth: w, frameHeight: h };
  }

  function tree(kind) {
    const w = 44, h = 56;
    const p = new Pix(w, h);
    const T = kind === 'blossom'
      ? { leaf: '#C99CBB', shade: '#A9779E', light: '#E6CBDC', dot: '#FFF6EA' }
      : { leaf: '#86A06C', shade: '#6C8556', light: '#A3BB86', dot: '#B9CD9C' };
    p.shadow(22, 52, 16, 3.5);
    p.rect(20, 36, 23, 52, '#8A6046'); p.rect(23, 36, 23, 52, '#6E4A36');
    p.set(19, 52, '#8A6046'); p.set(24, 52, '#6E4A36');
    const blobs = [[22, 22, 15, 13], [12, 30, 9, 8], [32, 30, 9, 8], [22, 12, 11, 9]];
    blobs.forEach(([x, y, rx, ry]) => p.ellipse(x, y, rx, ry, T.leaf));
    blobs.forEach(([x, y, rx, ry]) => p.ellipse(x + 2, y + 3, rx - 3, ry - 3, (px, py) => (py > y + 2 ? T.shade : null)));
    p.ellipse(16, 14, 6, 4, T.light);
    const r = rng(kind === 'blossom' ? 7 : 3);
    for (let i = 0; i < 26; i++) {
      const x = Math.floor(6 + r() * 32), y = Math.floor(5 + r() * 30);
      if (p.on(x, y)) p.set(x, y, T.dot);
    }
    p.outline(INK);
    const c = canvas(w, h);
    p.drawTo(c.getContext('2d'), 0, 0);
    return { canvas: c, frameWidth: w, frameHeight: h };
  }

  function lamp() {
    const w = 12, h = 38;
    const p = new Pix(w, h);
    p.shadow(6, 36, 5, 1.5);
    p.rect(5, 12, 6, 35, '#4A3D47');
    p.rect(3, 33, 8, 36, '#4A3D47');
    p.rect(2, 4, 9, 11, '#F8DE95'); p.rect(3, 5, 4, 7, '#FFF4C9');
    p.rect(2, 4, 9, 4, '#4A3D47'); p.rect(2, 11, 9, 11, '#4A3D47'); p.rect(5, 4, 6, 11, '#4A3D47');
    p.rect(3, 2, 8, 3, '#4A3D47'); p.rect(5, 0, 6, 1, '#4A3D47');
    p.outline(INK);
    const c = canvas(w, h);
    p.drawTo(c.getContext('2d'), 0, 0);
    return { canvas: c, frameWidth: w, frameHeight: h };
  }

  function bellPost() {
    const w = 22, h = 40;
    const c = canvas(w * 2, h);
    const ctx = c.getContext('2d');
    for (let f = 0; f < 2; f++) {
      const p = new Pix(w, h);
      p.shadow(11, 38, 10, 2);
      p.rect(3, 8, 4, 37, '#9C6B4A'); p.rect(17, 8, 18, 37, '#7E5238');
      p.rect(1, 7, 20, 9, '#9C6B4A'); p.rect(1, 9, 20, 9, '#7E5238');
      p.rows(1, 6, (y) => [11 - y * 1.8, 10 + y * 1.8], (x, y) => (y === 6 ? ROOF.plum.shade : ROOF.plum.roof));
      const sway = f === 0 ? 0 : 2;
      p.rect(10, 10, 11, 11, INK);
      p.rows(12, 21, (y) => { const t = (y - 12) / 9; return [8.5 - t * 3 + sway, 12.5 + t * 3 + sway]; },
        (x, y) => (y === 21 ? '#B98A42' : (x < 10 + sway ? '#E9C47A' : OCHRE)));
      p.rect(10 + sway, 22, 11 + sway, 23, INK);
      p.outline(INK);
      p.drawTo(ctx, f * w, 0);
    }
    return { canvas: c, frameWidth: w, frameHeight: h };
  }

  // The mauve "!" that means "waiting on Amber".
  function exclaim() {
    const w = 16, h = 18;
    const p = new Pix(w, h);
    p.rect(1, 1, 14, 13, '#FFF6EA');
    p.clear(1, 1); p.clear(14, 1); p.clear(1, 13); p.clear(14, 13);
    p.rect(6, 14, 9, 14, '#FFF6EA'); p.rect(7, 15, 8, 15, '#FFF6EA');
    p.outline(INK);
    const bang = new Pix(w, h);
    bang.rect(7, 3, 8, 8, MAUVE); bang.rect(7, 10, 8, 11, MAUVE);
    p.stamp(bang, 0, 0);
    p.rect(6, 3, 6, 8, PLUM); p.rect(9, 3, 9, 8, PLUM); p.rect(7, 2, 8, 2, PLUM); p.rect(7, 9, 8, 9, PLUM);
    p.rect(6, 10, 6, 11, PLUM); p.rect(9, 10, 9, 11, PLUM); p.rect(7, 12, 8, 12, PLUM);
    const c = canvas(w, h);
    p.drawTo(c.getContext('2d'), 0, 0);
    return { canvas: c, frameWidth: w, frameHeight: h };
  }

  // A small hanging lantern by each door: dark when empty, glowing when someone is inside working.
  function lantern() {
    const w = 8, h = 12;
    const c = canvas(w * 2, h);
    const ctx = c.getContext('2d');
    [false, true].forEach((on, f) => {
      const p = new Pix(w, h);
      p.rect(3, 0, 4, 1, INK);
      p.rect(1, 2, 6, 3, '#4A3D47');
      p.rect(2, 4, 5, 9, on ? '#F8D774' : '#8C8291');
      if (on) p.rect(3, 5, 3, 7, '#FFF4C9');
      p.rect(1, 10, 6, 10, '#4A3D47');
      p.outline(INK);
      p.drawTo(ctx, f * w, 0);
    });
    return { canvas: c, frameWidth: w, frameHeight: h };
  }

  // =============================================================
  // THE GROUND: grass, paths, the round stone square, flowers.
  // Drawn at half size (640 x 770), shown at full size.
  // opts.artBuildings: ids of houses with real art. Their art brings its
  //   own garden, so no flower bed is drawn in front of them.
  // opts.artFountain: true when the real fountain art covers the middle.
  // opts.artShrubs: true when real shrub art is placed on top instead.
  // =============================================================
  function ground(S, opts) {
    opts = opts || {};
    const W = Math.round(S.world.width / 2), H = Math.round(S.world.height / 2);
    const p = new Pix(W, H);
    const r = rng(42);
    // a warm olive lawn with tufts and tiny flowers
    const GRASS = '#9EA368', GRASS_D = '#8C935C', GRASS_L = '#ABB074';
    p.rect(0, 0, W - 1, H - 1, GRASS);
    for (let i = 0; i < 2600; i++) {
      const x = Math.floor(r() * W), y = Math.floor(r() * H);
      if (r() < 0.6) { p.set(x, y, GRASS_D); p.set(x - 1, y - 1, GRASS_D); p.set(x + 1, y - 1, GRASS_D); }
      else p.set(x, y, GRASS_L);
    }
    const FLOWERS = ['#E3B7D3', '#C9A6DE', '#F4EBDC', '#E6C77A'];
    for (let i = 0; i < 520; i++) p.set(Math.floor(r() * W), Math.floor(r() * H), FLOWERS[i % 4]);
    // cream stone paths with a thin line of soft mauve light down the middle
    const PATH = '#E9DFCF', PATH_E = '#D6C8B4', PEBBLE = '#DDD1BE', LIGHT = '#CFAACD';
    const stamp = (x, y, rad, c) => p.ellipse(x, y, rad, rad * 0.9, c);
    const walk = (pts, fn) => {
      for (let i = 0; i < pts.length - 1; i++) {
        const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
        const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
        for (let k = 0; k <= n; k++) fn(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n);
      }
    };
    const paths = S.paths.map((pts) => pts.map(([x, y]) => [x / 2, y / 2]));
    paths.forEach((pts) => walk(pts, (x, y) => stamp(x, y, 7.6, PATH_E)));
    paths.forEach((pts) => walk(pts, (x, y) => stamp(x, y, 6.6, PATH)));
    for (let i = 0; i < 900; i++) {
      const x = Math.floor(r() * W), y = Math.floor(r() * H);
      const i4 = (y * W + x) * 4;
      if (p.d[i4] === rgba(PATH)[0] && p.d[i4 + 1] === rgba(PATH)[1]) p.set(x, y, PEBBLE);
    }
    paths.forEach((pts) => walk(pts, (x, y) => p.set(Math.round(x), Math.round(y), LIGHT)));
    // the round stone square: rings of paving, spokes, and a ring of light
    const cx = S.plaza.x / 2, cy = S.plaza.y / 2, R = S.plaza.radius / 2;
    p.ellipse(cx, cy, R + 2, R + 2, PATH_E);
    p.ellipse(cx, cy, R, R, (x, y) => {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.hypot(dx, dy);
      if (Math.abs(d - (R - 5)) < 0.6) return LIGHT;
      if (d > 30 && d < R - 6 && Math.abs(((d - 30) % 11.5) - 5.75) > 5.2) return '#DBCFBD';
      const a = Math.atan2(dy, dx), step = Math.PI / 12;
      const off = Math.abs(a - Math.round(a / step) * step) * d;
      if (d > 30 && d < R - 6 && off < 0.5) return '#DED3C2';
      return '#ECE3D4';
    });
    // a ring of soft mauve stones around the small drawn fountain
    if (!opts.artFountain) {
      p.ellipse(cx, cy + 20, 44, 26, (x, y) => {
        const dx = (x + 0.5 - cx) / 44, dy = (y + 0.5 - cy - 20) / 26;
        const d = dx * dx + dy * dy;
        return d > 0.8 ? ((x + y) % 3 === 0 ? '#D9C3D1' : '#E6D3DF') : null;
      });
    }
    // flower beds along the front of each drawn building
    const artBuildings = new Set(opts.artBuildings || []);
    S.buildings.forEach((b) => {
      if (artBuildings.has(b.id)) return;
      const y = Math.round(b.y / 2) + 3;
      const x0 = Math.round((b.x - b.w / 2) / 2) + 4, x1 = Math.round((b.x + b.w / 2) / 2) - 4;
      const doorL = Math.round(b.x / 2) - 9, doorR = Math.round(b.x / 2) + 9;
      for (let x = x0; x <= x1; x++) {
        if (x > doorL && x < doorR) continue;
        p.set(x, y, '#7E8A4E'); p.set(x, y + 1, '#6A7542');
        if (x % 3 === 0) p.set(x, y - 1, [MAUVE, '#FFF6EA', OCHRE, '#C99CBB'][(x / 3) % 4 | 0]);
      }
    });
    // a few round bushes (real shrub art replaces them)
    if (!opts.artShrubs) [[40, 300], [600, 300], [250, 560], [390, 560], [140, 400], [500, 400]].forEach(([x, y]) => {
      p.ellipse(x, y, 7, 5, '#7E8A4E'); p.ellipse(x + 1, y + 2, 5, 3, '#6A7542'); p.set(x - 2, y - 2, '#9AA662'); p.set(x - 3, y - 1, '#9AA662');
    });
    const c = canvas(W, H);
    p.drawTo(c.getContext('2d'), 0, 0);
    return { canvas: c };
  }

  window.Placeholders = {
    hairStyles: Object.keys(HAIR),
    cottage, openPlot, autoLook,
    characterSheet, building, fountain, tree, lamp, bellPost, exclaim, lantern, ground,
    // drawing tools shared with rooms.js
    kit: { Pix, mix, shade, rng, glyph, canvas, dome },
    _Pix: Pix
  };
})();
