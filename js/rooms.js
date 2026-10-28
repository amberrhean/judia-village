// =============================================================
// THE JUDIA VILLAGE: ROOMS (inside the houses)
// Each room is drawn in code at half size and shown at 2x, like the
// village. Sizes below are in village pixels. A person is 64 tall, so
// a room 768 tall is 12 people high.
//
// A room has: a background (walls, floor and anything against the
// walls), "props" you can walk in front of and behind (tables, chairs),
// "blockers" (what you can't walk through), where the worker stands,
// and the door.
// =============================================================

(function () {
  const K = window.Placeholders.kit;
  const { Pix, mix, shade, rng, canvas } = K;

  // judia colors, plus a few warm supporting tones
  const INK = '#2B2129';
  const BLACK = '#2A2228';       // judia black
  const MAUVE = '#EDE5EA';       // judia mauve
  const DOT = '#A9779E';         // judia dot purple
  const PLUM = '#6F4A68';
  const CREAM = '#FBF5EA';
  const OCHRE = '#D9A752';
  const WALNUT = '#9C6B4A', WALNUT_D = '#6E452D', WALNUT_L = '#B07A52';
  const OAK = '#C99A6B', OAK_D = '#B8895D', OAK_L = '#D6A877', OAK_SEAM = '#9E7350';
  const SAGE = '#86A06C', SAGE_D = '#6C8556', SAGE_L = '#A3BB86';
  const STEEL = '#C9C2CA', HEATHER = '#B9B1B6';

  function toCanvas(p) {
    const c = canvas(p.w, p.h);
    p.drawTo(c.getContext('2d'), 0, 0);
    return c;
  }

  // ---------- the parts every room shares ----------
  // p is a 512 x 384 drawing (shown at 1024 x 768).
  const RW = 512, RH = 384, WALL = 100, FRONT = 368, DOOR_L = 232, DOOR_R = 279;

  function floor(p, seed) {
    const tones = [OAK, OAK, OAK_L, OAK_D, OAK];
    const fleck = tones.map((t) => shade(t, -0.07));
    for (let y = WALL; y < FRONT; y++) {
      const row = Math.floor((y - WALL) / 6);
      const off = (row * 29 + seed * 11) % 48;
      for (let x = 16; x < RW - 16; x++) {
        const k = Math.floor((x + off) / 48);
        const tone = (row * 7 + k * 13 + seed) % 5;
        let c = (x * 5 + y * 3 + k) % 29 === 0 ? fleck[tone] : tones[tone];
        if ((y - WALL) % 6 === 5 || (x + off) % 48 === 0) c = OAK_SEAM;
        p.set(x, y, c);
      }
    }
    // soft shadow where the floor meets the back wall
    p.rect(16, WALL, RW - 17, WALL, shade(OAK_D, -0.3));
    p.rect(16, WALL + 1, RW - 17, WALL + 1, shade(OAK_D, -0.15));
  }

  // Sunlight from a window, falling on the floor as a slanted patch.
  function sunPatch(p, x0, x1) {
    for (let y = WALL + 2; y < WALL + 46; y++) {
      const shift = Math.floor((y - WALL) * 0.6);
      for (let x = x0 + shift; x <= x1 + shift; x++) {
        const i = (y * p.w + x) * 4;
        if (p.d[i + 3] === 0) continue;
        const c = '#' + [p.d[i], p.d[i + 1], p.d[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('');
        p.set(x, y, mix(c, '#FFF1D2', 0.28));
      }
    }
  }

  function backWall(p) {
    // soft mauve walls with a fine pinstripe
    p.rect(16, 0, RW - 17, WALL - 1, (x) => (x % 6 === 0 ? '#E4D7DF' : MAUVE));
    p.rect(16, 0, RW - 17, 2, '#D8C8D1');
    p.rect(16, 3, RW - 17, 3, '#CBB8C4');
    // black wainscot panels with a cap rail
    const top = 64;
    p.rect(16, top, RW - 17, WALL - 1, '#30282E');
    p.rect(16, top, RW - 17, top, '#4C4049');
    p.rect(16, top + 1, RW - 17, top + 1, '#1F191D');
    for (let x = 22; x < RW - 40; x += 30) {
      p.rect(x, top + 6, x + 23, WALL - 9, '#382F36');
      p.rect(x, top + 6, x + 23, top + 6, '#463B44');
      p.rect(x, WALL - 9, x + 23, WALL - 9, '#241E22');
    }
    p.rect(16, WALL - 4, RW - 17, WALL - 1, '#1F191D');
  }

  function sideAndFrontWalls(p) {
    const top = '#3A3138', edge = '#4C4049', dark = '#1F191D';
    p.rect(0, 0, 15, RH - 1, top);
    p.rect(RW - 16, 0, RW - 1, RH - 1, top);
    p.rect(15, 0, 15, FRONT - 1, dark); p.rect(RW - 16, 0, RW - 16, FRONT - 1, dark);
    p.rect(0, FRONT, RW - 1, RH - 1, top);
    p.rect(16, FRONT, RW - 17, FRONT, edge);
    // the doorway, with daylight from outside
    p.rect(DOOR_L, FRONT, DOOR_R, RH - 1, (x, y) => mix('#EAD8B2', '#F7EBD0', (y - FRONT) / 16));
    p.rect(DOOR_L, FRONT, DOOR_R, FRONT + 1, WALNUT_D);
    p.rect(DOOR_L - 2, FRONT - 2, DOOR_L - 1, RH - 1, WALNUT);
    p.rect(DOOR_R + 1, FRONT - 2, DOOR_R + 2, RH - 1, WALNUT);
  }

  function doormat(p) {
    p.rect(238, 352, 273, 365, DOT);
    p.rect(238, 352, 273, 352, PLUM); p.rect(238, 365, 273, 365, PLUM);
    p.rect(238, 352, 238, 365, PLUM); p.rect(273, 352, 273, 365, PLUM);
    for (let y = 355; y <= 362; y += 4) for (let x = 242; x <= 270; x += 4) p.set(x, y, CREAM);
  }

  function windowOnWall(p, x0) {
    const y0 = 14, w = 40, h = 44;
    p.rect(x0 - 1, y0 - 1, x0 + w, y0 + h, '#D8C8D1');
    p.rect(x0, y0, x0 + w - 1, y0 + h - 1, CREAM);
    p.rect(x0 + 2, y0 + 2, x0 + w - 3, y0 + h - 3, (x, y) => mix('#EBDDBF', '#F8EDD6', (y - y0) / h));
    for (let i = 0; i < 14; i++) { p.set(x0 + 6 + i, y0 + 20 - i, '#FFF7E4'); p.set(x0 + 7 + i, y0 + 20 - i, '#FFF7E4'); }
    p.rect(x0 + Math.floor(w / 2) - 1, y0, x0 + Math.floor(w / 2), y0 + h - 1, CREAM);
    p.rect(x0, y0 + Math.floor(h / 2), x0 + w - 1, y0 + Math.floor(h / 2), CREAM);
    p.rect(x0 - 3, y0 + h, x0 + w + 2, y0 + h + 2, CREAM);
    p.rect(x0 - 3, y0 + h + 2, x0 + w + 2, y0 + h + 2, '#D8C8D1');
    // a small plant on the sill
    p.rect(x0 + 4, y0 + h - 5, x0 + 10, y0 + h - 1, BLACK);
    p.ellipse(x0 + 7, y0 + h - 8, 5, 4, SAGE);
    p.set(x0 + 5, y0 + h - 10, SAGE_L); p.set(x0 + 8, y0 + h - 11, SAGE_L);
    p.set(x0 + 9, y0 + h - 7, SAGE_D);
  }

  function sconce(p, x, y) {
    for (let dy = -9; dy <= 9; dy++) for (let dx = -9; dx <= 9; dx++) {
      const d = Math.hypot(dx, dy);
      if (d < 9 && p.on(x + dx, y + dy)) {
        const i = ((y + dy) * p.w + (x + dx)) * 4;
        const c = '#' + [p.d[i], p.d[i + 1], p.d[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('');
        p.set(x + dx, y + dy, mix(c, '#FFF3D9', 0.35 * (1 - d / 9)));
      }
    }
    p.rect(x - 1, y + 2, x, y + 8, OCHRE);
    p.rect(x - 4, y - 3, x + 3, y + 2, CREAM);
    p.rect(x - 4, y - 3, x + 3, y - 3, '#E9DCC4');
    p.rect(x - 2, y + 2, x + 1, y + 2, '#FFF1C8');
  }

  // ---------- small things, used in several places ----------
  function folded(p, x, y, w, color) {
    const s = shade(color, -0.16), l = shade(color, 0.12);
    p.rect(x, y, x + w - 1, y + 4, color);
    p.rect(x, y, x + w - 1, y, l);
    p.rect(x, y + 4, x + w - 1, y + 4, s);
    p.rect(x + Math.floor(w / 2), y + 1, x + Math.floor(w / 2), y + 3, s);
  }
  function mug(p, x, y, color) {
    p.rect(x, y, x + 5, y + 7, color);
    p.rect(x, y, x + 5, y, shade(color, 0.2));
    p.rect(x + 1, y + 1, x + 4, y + 1, '#4A3226');
    p.rect(x + 6, y + 2, x + 7, y + 2, color); p.rect(x + 7, y + 2, x + 7, y + 5, color); p.rect(x + 6, y + 5, x + 7, y + 5, color);
  }

  // =============================================================
  // THE WORKSHOP (Product Designer): worktables, folded tees and
  // crewnecks, mugs, a heat press and fabric swatches.
  // =============================================================
  function workshopBackground() {
    const p = new Pix(RW, RH);
    floor(p, 3);
    // rug under the worktable: mauve field, dot purple border, a row of black dots
    p.rect(140, 158, 371, 283, DOT);
    p.rect(143, 161, 368, 280, (x, y) => ((x + y) % 2 ? '#E8DEE4' : MAUVE));
    for (let x = 150; x <= 362; x += 8) { p.rect(x, 165, x + 1, 166, BLACK); p.rect(x, 275, x + 1, 276, BLACK); }
    for (let y = 175; y <= 268; y += 8) { p.rect(147, y, 148, y + 1, BLACK); p.rect(363, y, 364, y + 1, BLACK); }
    p.rect(140, 284, 371, 284, shade(OAK_D, -0.25));
    backWall(p);
    windowOnWall(p, 150);
    windowOnWall(p, 322);
    sunPatch(p, 150, 190);
    sunPatch(p, 322, 362);
    // framed dot print between the windows
    p.rect(234, 16, 277, 55, BLACK);
    p.rect(236, 18, 275, 53, CREAM);
    p.rect(239, 21, 272, 50, MAUVE);
    p.ellipse(251, 37, 8, 8, DOT);
    p.ellipse(264, 29, 4.2, 4.2, BLACK);
    p.ellipse(264, 43, 2.6, 2.6, PLUM);
    sconce(p, 216, 34);
    sconce(p, 296, 34);

    // cubby shelves of folded tees and crewnecks
    p.rect(24, 18, 121, 109, WALNUT_D);
    p.rect(25, 18, 120, 19, WALNUT_L);
    const rows = [22, 47, 72];
    rows.forEach((ry) => [28, 59, 90].forEach((cx) => p.rect(cx, ry, cx + 27, ry + 21, '#5A3A28')));
    const stacks = [
      [CREAM, CREAM, DOT], [BLACK, BLACK, BLACK], [DOT, MAUVE, DOT],
      [MAUVE, HEATHER, MAUVE], [HEATHER, PLUM, HEATHER], [PLUM, CREAM, BLACK]
    ];
    stacks.forEach((cols, i) => {
      const cx = [28, 59, 90][i % 3] + 3, ry = rows[Math.floor(i / 3)];
      cols.forEach((c, k) => folded(p, cx, ry + 16 - k * 5, 22, c));
    });
    // bottom row: woven baskets with fabric rolls
    [28, 59, 90].forEach((cx, i) => {
      p.rect(cx + 2, rows[2] + 8, cx + 25, rows[2] + 21, (x, y) => ((x + y) % 3 ? '#C9A27A' : '#B38B63'));
      p.rect(cx + 2, rows[2] + 8, cx + 25, rows[2] + 8, '#A27A54');
      [[DOT, MAUVE], [BLACK, CREAM], [SAGE, DOT]][i].forEach((c, k) => p.rect(cx + 6 + k * 8, rows[2] + 3, cx + 11 + k * 8, rows[2] + 8, c));
    });
    p.rect(24, 100, 121, 109, WALNUT_D);
    p.rect(26, 102, 119, 102, WALNUT);

    // pegboard with thread, scissors and a tape measure
    p.rect(392, 8, 484, 46, '#E5D4B8');
    p.rect(392, 8, 484, 8, '#F0E3CC'); p.rect(392, 46, 484, 46, '#C9B596');
    for (let y = 12; y < 45; y += 5) for (let x = 396; x < 482; x += 5) p.set(x, y, '#C9B596');
    p.rect(399, 13, 401, 26, STEEL); p.rect(403, 13, 405, 26, STEEL);
    p.ellipse(400, 29, 2.5, 2.5, DOT); p.ellipse(405, 29, 2.5, 2.5, DOT);
    p.ellipse(418, 20, 4, 4, OCHRE); p.ellipse(418, 20, 1.6, 1.6, '#B98A42');
    [[432, DOT], [440, MAUVE], [448, BLACK], [456, PLUM]].forEach(([x, c]) => {
      p.rect(x, 14, x + 5, 15, WALNUT_L); p.rect(x + 1, 16, x + 4, 22, c); p.rect(x, 23, x + 5, 24, WALNUT_L);
    });
    p.rect(466, 12, 469, 42, CREAM); for (let y = 14; y < 42; y += 3) p.set(466, y, '#B9A98E');
    [[474, MAUVE], [476, DOT], [478, CREAM], [480, SAGE]].forEach(([x, c], k) => p.rect(x - 1, 14 + k, x + 2, 26 + k, c));

    // heat press on its own table
    p.rect(388, 68, 487, 92, WALNUT_L);
    p.rect(388, 68, 487, 68, '#C48D63');
    for (let x = 396; x < 487; x += 12) p.rect(x, 69, x, 92, WALNUT);
    p.rect(388, 93, 487, 97, WALNUT_D);
    [390, 484].forEach((x) => p.rect(x, 98, x + 2, 117, BLACK));
    p.rect(390, 108, 486, 110, BLACK);
    folded(p, 400, 103, 20, BLACK); folded(p, 424, 103, 20, CREAM); folded(p, 448, 103, 20, DOT);
    // the press: base, a blank tee with a little dot print, the raised top, the handle
    p.rect(404, 76, 449, 90, BLACK);
    p.rect(406, 77, 447, 88, '#3A3138');
    p.rect(414, 78, 439, 88, CREAM); p.rect(410, 78, 413, 82, CREAM); p.rect(440, 78, 443, 82, CREAM);
    p.ellipse(426.5, 83, 3, 3, DOT);
    p.rect(442, 50, 447, 76, BLACK);
    p.rect(404, 52, 449, 64, BLACK);
    p.rect(405, 53, 448, 53, '#4C4049');
    p.rect(404, 64, 449, 66, STEEL);
    p.rect(447, 42, 449, 52, BLACK);
    p.ellipse(448, 41, 2.6, 2.6, DOT);
    p.rect(452, 70, 466, 88, BLACK);
    p.rect(454, 72, 464, 75, '#E9C47A'); p.set(456, 73, '#FFF1C8');
    p.rect(455, 79, 457, 81, DOT); p.rect(460, 79, 462, 81, MAUVE);
    mug(p, 472, 76, DOT);

    sideAndFrontWalls(p);
    doormat(p);
    return toCanvas(p);
  }

  // Props: separate pictures so people can walk in front of and behind them.
  function worktable() {
    const w = 168, h = 56;
    const p = new Pix(w, h);
    p.shadow(84, 53, 82, 3);
    [6, 159].forEach((x) => p.rect(x, 30, x + 2, 52, BLACK));
    p.rect(2, 2, 165, 25, (x) => ((x - 2) % 10 < 5 ? WALNUT_L : '#A97349'));
    for (let x = 12; x < 165; x += 10) p.rect(x, 3, x, 25, WALNUT);
    p.rect(2, 2, 165, 2, '#C9936A');
    p.rect(2, 26, 165, 31, WALNUT_D);
    p.rect(2, 26, 165, 26, '#5A3826');
    // cutting mat with a grid, a sketch and scissors
    p.rect(10, 5, 58, 21, '#7E9A7A');
    for (let x = 14; x < 58; x += 6) p.rect(x, 6, x, 20, '#93AE8E');
    for (let y = 9; y < 21; y += 6) p.rect(11, y, 57, y, '#93AE8E');
    p.rect(36, 6, 54, 13, CREAM);
    p.rect(39, 8, 51, 8, DOT); p.rect(39, 10, 47, 10, '#C8B8C2'); p.rect(39, 12, 49, 12, '#C8B8C2');
    p.rect(28, 15, 38, 16, STEEL); p.rect(28, 17, 38, 17, '#A9A1AA');
    p.ellipse(25, 15, 2.2, 2.2, DOT); p.ellipse(25, 19, 2.2, 2.2, DOT);
    // a fan of fabric swatches
    [MAUVE, DOT, BLACK, CREAM, SAGE].forEach((c, k) => {
      const x = 64 + k * 6, y0 = 5 + (k % 2);
      p.rect(x, y0, x + 9, y0 + 14, c);
      p.rect(x, y0, x + 9, y0, shade(c, 0.15));
      p.rect(x + 9, y0, x + 9, y0 + 14, shade(c, -0.2));
    });
    p.ellipse(68, 18, 1.5, 1.5, OCHRE);
    // folded crewnecks
    folded(p, 104, 15, 28, DOT);
    folded(p, 105, 10, 26, MAUVE);
    folded(p, 104, 5, 28, CREAM);
    p.rect(104, 19, 131, 19, shade(DOT, -0.3));
    // two mugs
    mug(p, 141, 4, DOT);
    mug(p, 151, 13, CREAM);
    p.outline(INK);
    return { canvas: toCanvas(p), w, h };
  }

  // a rolling rack of crewnecks and tees on hangers
  function garmentRack() {
    const w = 64, h = 64;
    const p = new Pix(w, h);
    p.shadow(32, 61, 30, 2.5);
    p.rect(4, 4, 5, 58, BLACK); p.rect(58, 4, 59, 58, BLACK);
    p.rect(4, 4, 59, 5, BLACK);
    p.rect(1, 58, 9, 59, BLACK); p.rect(54, 58, 62, 59, BLACK);
    p.ellipse(2, 61, 1.6, 1.6, '#3A3138'); p.ellipse(8, 61, 1.6, 1.6, '#3A3138');
    p.ellipse(55, 61, 1.6, 1.6, '#3A3138'); p.ellipse(61, 61, 1.6, 1.6, '#3A3138');
    [CREAM, DOT, BLACK, MAUVE, HEATHER, PLUM].forEach((c, k) => {
      const x = 8 + k * 8, sd = shade(c, -0.18);
      p.set(x + 4, 6, STEEL); p.set(x + 4, 7, STEEL); p.rect(x + 1, 8, x + 7, 8, STEEL);
      p.rect(x, 9, x + 8, 34, c);
      p.rect(x - 1, 10, x - 1, 22, c); p.rect(x + 9, 10, x + 9, 22, c);
      p.rect(x + 8, 9, x + 8, 34, sd);
      p.rect(x, 33, x + 8, 34, sd);
      p.rect(x + 3, 9, x + 5, 10, sd);
    });
    p.outline(INK);
    return { canvas: toCanvas(p), w, h };
  }

  function stool() {
    const w = 20, h = 26;
    const p = new Pix(w, h);
    p.shadow(10, 24, 8, 2);
    p.rect(4, 8, 5, 23, BLACK); p.rect(14, 8, 15, 23, BLACK); p.rect(9, 9, 10, 21, '#3A3138');
    p.rect(4, 17, 15, 17, BLACK);
    p.ellipse(10, 6, 9, 4.2, WALNUT_L);
    p.ellipse(10, 5, 7, 2.6, '#C48D63');
    p.outline(INK);
    return { canvas: toCanvas(p), w, h };
  }

  function readingCorner() {
    const w = 96, h = 64;
    const p = new Pix(w, h);
    p.shadow(48, 61, 44, 3);
    // floor lamp
    p.rect(9, 18, 10, 59, BLACK); p.rect(5, 58, 14, 60, BLACK);
    p.rect(3, 6, 16, 17, CREAM); p.rect(3, 6, 16, 6, '#F3E6CF'); p.rect(3, 17, 16, 17, '#E3D2B4');
    p.rect(6, 18, 13, 18, '#FFF0C2');
    // velvet armchair in dot purple, with a mauve throw
    const V = DOT, Vd = shade(DOT, -0.18), Vl = shade(DOT, 0.14);
    p.rect(24, 14, 63, 38, Vd);
    p.rect(26, 15, 61, 30, V); p.rect(26, 15, 61, 15, Vl);
    p.rect(20, 30, 67, 50, V);
    p.rect(20, 30, 29, 52, Vd); p.rect(58, 30, 67, 52, Vd);
    p.rect(20, 30, 29, 30, Vl); p.rect(58, 30, 67, 30, Vl);
    p.rect(30, 36, 57, 46, Vl); p.rect(30, 36, 57, 36, shade(DOT, 0.25));
    p.rect(22, 53, 24, 58, WALNUT_D); p.rect(63, 53, 65, 58, WALNUT_D);
    p.rect(52, 22, 61, 44, MAUVE); p.rect(52, 22, 61, 22, CREAM);
    for (let y = 25; y < 44; y += 3) p.rect(52, y, 61, y, '#E1D4DC');
    p.rect(54, 45, 55, 47, MAUVE); p.rect(58, 45, 59, 47, MAUVE);
    // side table with a mug and two books
    p.ellipse(83, 34, 11, 4.5, WALNUT_L); p.ellipse(83, 33, 9, 3, '#C48D63');
    p.rect(82, 38, 84, 58, WALNUT_D); p.rect(77, 58, 89, 59, WALNUT_D);
    p.rect(76, 29, 88, 31, PLUM); p.rect(77, 27, 87, 28, BLACK);
    mug(p, 84, 22, CREAM);
    p.outline(INK);
    return { canvas: toCanvas(p), w, h };
  }

  function fig() {
    const w = 34, h = 66;
    const p = new Pix(w, h);
    p.shadow(17, 63, 12, 2.5);
    p.rect(9, 48, 24, 62, BLACK); p.rect(8, 47, 25, 49, '#3A3138');
    p.rect(16, 22, 17, 47, WALNUT_D);
    const leaves = [[10, 10], [22, 8], [7, 22], [26, 20], [13, 32], [23, 34], [16, 4], [9, 40], [25, 42]];
    leaves.forEach(([x, y], i) => {
      p.ellipse(x, y, 5.5, 4.2, i % 3 === 0 ? SAGE_D : SAGE);
      p.set(x - 1, y - 1, SAGE_L); p.set(x, y - 2, SAGE_L);
    });
    p.outline(INK);
    return { canvas: toCanvas(p), w, h };
  }

  function fabricBasket() {
    const w = 34, h = 30;
    const p = new Pix(w, h);
    p.shadow(17, 27, 15, 2.5);
    [[DOT, 6], [MAUVE, 12], [BLACK, 18], [CREAM, 24]].forEach(([c, x], k) => {
      p.rect(x - 2, 2 + (k % 2) * 3, x + 2, 14, c);
      p.ellipse(x, 2 + (k % 2) * 3, 2.5, 1.5, shade(c, 0.15));
    });
    p.rect(3, 12, 30, 26, (x, y) => ((x + y) % 3 ? '#C9A27A' : '#B38B63'));
    p.rect(3, 12, 30, 13, '#A27A54');
    p.outline(INK);
    return { canvas: toCanvas(p), w, h };
  }

  // =============================================================
  // ROOM LIST. Positions are inside the room, in village pixels
  // (the room is 1024 wide and 768 tall; 0,0 is the top-left corner).
  // =============================================================
  window.VillageRooms = {
    workshop: {
      name: 'Workshop',
      w: 1024, h: 768,
      background: workshopBackground,
      props: [
        { key: 'worktable', draw: worktable, x: 512, y: 476 },
        { key: 'stool', draw: stool, x: 436, y: 540 },
        { key: 'garment-rack', draw: garmentRack, x: 872, y: 530 },
        { key: 'reading-corner', draw: readingCorner, x: 136, y: 676 },
        { key: 'fig', draw: fig, x: 948, y: 722 },
        { key: 'fabric-basket', draw: fabricBasket, x: 872, y: 716 }
      ],
      // warm light from the lamps
      glows: [{ x: 432, y: 68, s: 1.4 }, { x: 592, y: 68, s: 1.4 }, { x: 60, y: 572, s: 1.6 }],
      // where people can walk, and what's in the way
      open: [{ x0: 44, y0: 214, x1: 980, y1: 730 }, { x0: 474, y0: 726, x1: 550, y1: 764 }],
      blockers: [
        { x0: 44, y0: 196, x1: 248, y1: 226 },   // cubby shelves
        { x0: 772, y0: 196, x1: 980, y1: 242 },  // heat press table
        { x0: 340, y0: 388, x1: 684, y1: 482 },  // worktable
        { x0: 812, y0: 500, x1: 932, y1: 534 },  // garment rack
        { x0: 420, y0: 524, x1: 452, y1: 544 },  // stool
        { x0: 44, y0: 596, x1: 232, y1: 680 },   // lamp, armchair and side table
        { x0: 840, y0: 690, x1: 904, y1: 718 },  // fabric basket
        { x0: 916, y0: 690, x1: 980, y1: 724 }   // fig tree
      ],
      worker: { x: 512, y: 382, face: 'down' }, // standing behind the worktable
      door: { x: 512, y: 744 },                  // stepping past here goes back outside
      spawn: { x: 512, y: 700 },                 // where Amber appears when she walks in
      // The painted room (art/rooms/workshop.webp) has its own layout:
      // furniture along the walls, the floor open in the middle.
      art: {
        personScale: 1.9, // the painted furniture is big, so people are drawn bigger in here
        open: [{ x0: 48, y0: 368, x1: 984, y1: 702 }, { x0: 420, y0: 690, x1: 604, y1: 764 }],
        blockers: [
          { x0: 40, y0: 360, x1: 270, y1: 705 },   // floor lamp, armchair, side table and plant
          { x0: 805, y0: 360, x1: 990, y1: 590 },  // clothing rack
          { x0: 740, y0: 455, x1: 990, y1: 705 },  // fig tree and fabric basket
          { x0: 384, y0: 362, x1: 476, y1: 396 }   // the Product Designer at the sewing machine
        ],
        worker: { x: 430, y: 380, face: 'up' },  // sewing at the workbench
        door: { x: 512, y: 748 },
        spawn: { x: 512, y: 690 }
      }
    }
  };
})();
