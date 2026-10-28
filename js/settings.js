// =============================================================
// THE JUDIA VILLAGE: SETTINGS
// This file holds the map layout and the placeholder looks.
// Words and statuses live in village.json, not here.
//
// Positions are in "village pixels". The whole map is
// 1280 wide and 1540 tall. x goes left to right, y goes top to bottom.
// =============================================================

window.VILLAGE_SETTINGS = {
  world: { width: 1280, height: 1540 },

  // The fountain sits in the middle of the round stone square.
  // x, y = the middle of its pool. artWidth = how wide the real art
  // (art/props/fountain.png) shows.
  fountain: { x: 640, y: 632, artWidth: 270 },
  plaza: { x: 640, y: 600, radius: 190 },

  // Each building: where it stands (x = middle, y = the ground line
  // under its front wall) and how big the placeholder shows (w, h).
  // artWidth: how wide the real art in art/buildings shows. Its height
  // follows the picture's shape.
  // yard: which side of the front door the villager's yard is on.
  // Set showBuildingNames to false if your real art has its own signs.
  showBuildingNames: true,
  buildings: [
    { id: 'town-hall',      name: 'Town Hall',      x: 640,  y: 340,  w: 256, h: 240, artWidth: 300, yard: 'left' },
    { id: 'sketch-cottage', name: 'Sketch Cottage', x: 330,  y: 410,  w: 176, h: 160, artWidth: 210, yard: 'left' },
    { id: 'workshop',       name: 'Workshop',       x: 950,  y: 410,  w: 192, h: 176, artWidth: 210, yard: 'right' },
    { id: 'library',        name: 'Library',        x: 180,  y: 680,  w: 192, h: 176, artWidth: 220, yard: 'right' },
    { id: 'photo-studio',   name: 'Photo Studio',   x: 1100, y: 680,  w: 192, h: 176, artWidth: 220, yard: 'left' },
    { id: 'records-office', name: 'Records Office', x: 330,  y: 950,  w: 192, h: 176, artWidth: 200, yard: 'left' },
    { id: 'shopfront',      name: 'Shopfront',      x: 950,  y: 950,  w: 192, h: 176, artWidth: 210, yard: 'right' },
    { id: 'bank',           name: 'Bank',           x: 640,  y: 1050, w: 208, h: 184, artWidth: 225, yard: 'right' }
  ],

  // Sandy footpaths, as lists of [x, y] points. They are only painted
  // on the ground; villagers can walk on the grass too.
  paths: [
    [[640, 352], [640, 460]],
    [[330, 422], [360, 468], [440, 500], [515, 530]],
    [[950, 422], [920, 468], [840, 500], [765, 530]],
    [[180, 694], [260, 702], [370, 664], [492, 626]],
    [[1100, 694], [1020, 702], [910, 664], [788, 626]],
    [[545, 715], [495, 790], [482, 900], [482, 985], [505, 1030], [565, 1064], [640, 1066]],
    [[735, 715], [785, 790], [798, 900], [798, 985], [775, 1030], [715, 1064], [640, 1066]],
    [[330, 962], [400, 992], [482, 990]],
    [[950, 962], [880, 992], [798, 990]],
    [[640, 1066], [640, 1472]],
    [[70, 1472], [1210, 1472]]
  ],

  // Open plots on the lane south of the Bank. A new villager added in
  // village.json moves into the next open plot (or the plot number it
  // names) and a house appears there. Add more plots here if needed.
  plots: [
    { x: 190, y: 1430, yard: 'right' },
    { x: 470, y: 1430, yard: 'left' },
    { x: 810, y: 1430, yard: 'right' },
    { x: 1090, y: 1430, yard: 'left' }
  ],
  plotSize: { w: 192, h: 176 },

  // The bell post next to the Town Hall. Ringing it calls a meeting.
  bell: { x: 806, y: 408 },

  // Trees (x, y = bottom of the trunk). kind: 'green', 'blossom' or 'small'.
  trees: [
    { x: 80, y: 160, kind: 'blossom' },  { x: 170, y: 250, kind: 'green' },
    { x: 462, y: 214, kind: 'small' },   { x: 818, y: 214, kind: 'small' },
    { x: 1110, y: 250, kind: 'green' },  { x: 1200, y: 160, kind: 'blossom' },
    { x: 60, y: 470, kind: 'blossom' },  { x: 1222, y: 470, kind: 'green' },
    { x: 70, y: 880, kind: 'green' },    { x: 1210, y: 880, kind: 'blossom' },
    { x: 90, y: 1130, kind: 'blossom' }, { x: 1190, y: 1130, kind: 'blossom' },
    { x: 440, y: 1150, kind: 'small' },  { x: 840, y: 1150, kind: 'small' }
  ],

  // Flowering shrubs (x, y = the bottom of the shrub). Only shown once
  // their art (art/props/shrub.png) is in place.
  shrubs: [
    { x: 80, y: 600 }, { x: 1200, y: 600 }, { x: 150, y: 790 }, { x: 1130, y: 790 },
    { x: 500, y: 1120 }, { x: 780, y: 1120 }
  ],

  // Lamp posts around the edge of the fountain square, between the paths.
  lamps: [
    { x: 536, y: 428 }, { x: 744, y: 428 }, { x: 813, y: 704 },
    { x: 467, y: 704 }, { x: 572, y: 788 }, { x: 708, y: 788 }
  ],

  // Where Amber starts.
  playerStart: { x: 640, y: 770 },

  // How fast people walk, in village pixels per second.
  playerSpeed: 160,
  villagerSpeed: 86,

  // -----------------------------------------------------------
  // PLACEHOLDER LOOKS (only used until real art is in /art)
  // skin and hair are colors. hairStyle picks a drawn hairstyle.
  // -----------------------------------------------------------
  // hairStyle options: locs, afro (big curls), twists, fade, braids,
  // puffs, cornrows, waves, bun, straight, bob, braid (one side braid),
  // tousled, wavy.
  // Outfit extras: openJacket (with inner), hoodie, buttons, apron,
  // overalls, dress, bowtie, item (clipboard, book, camera, briefcase,
  // pencil), hands: 'pockets'.
  villagers: [
    { id: 'chief-of-staff', house: 'town-hall',
      look: { skin: '#5A3825', hair: '#2A1D1F', hairStyle: 'locs-short', accent: '#D9A752', beard: 'short',
              top: '#3D3139', inner: '#A9779E', openJacket: true, bottom: '#3D3139', legs: 'pants', item: 'clipboard' } },
    { id: 'product-designer', house: 'workshop',
      look: { skin: '#BE875E', hair: '#2A1E1A', hairStyle: 'wavy', mustache: true,
              top: '#6F4A68', apron: '#F3E9D8', bottom: '#4A3A44', legs: 'pants' } },
    { id: 'creative-director', house: 'photo-studio',
      look: { skin: '#A86A40', hair: '#2E211C', hairStyle: 'afro',
              top: '#F3E9D8', bottom: '#A9779E', legs: 'pants', item: 'camera' } },
    { id: 'records-keeper', house: 'records-office',
      look: { skin: '#E9C29C', hair: '#1C1719', hairStyle: 'straight', glasses: '#D9A752',
              top: '#A9779E', sleeves: '#F3E9D8', inner: '#F3E9D8', bottom: '#3D3139', legs: 'pants' } },
    { id: 'researcher', house: 'library',
      look: { skin: '#F2D3C0', hair: '#8A3F24', hairStyle: 'braid', freckles: true, accent: '#A9779E',
              top: '#8FA58A', bottom: '#8FA58A', legs: 'skin', dress: true, item: 'book' } },
    { id: 'designer-assistant', house: 'sketch-cottage',
      look: { skin: '#E3B48C', hair: '#1E1A1F', hairStyle: 'bob', accent: '#A9779E',
              top: '#F3E9D8', overalls: '#C97B63', bottom: '#C97B63', legs: 'pants', item: 'pencil' } },
    { id: 'web-designer', house: 'shopfront',
      look: { skin: '#85513A', hair: '#221919', hairStyle: 'cornrows', headphones: true,
              top: '#5E6B86', hoodie: true, bottom: '#3D3139', legs: 'pants' } },
    { id: 'operations-manager', house: 'bank',
      look: { skin: '#4A2C1F', hair: '#1E1617', hairStyle: 'waves', bowtie: '#A9779E',
              top: '#5A4E58', sleeves: '#F3E9D8', inner: '#F3E9D8', buttons: true, bottom: '#3D3139', legs: 'pants', item: 'briefcase' } }
  ],

  // Amber: black locs in a high bun, dark half-rim glasses, silver
  // hoops, a small silver cross, mustard blazer over a brown top, white
  // crew socks and red high-top sneakers. Amber can change her hair and
  // outfit colors any time in village.json (the "amber" section).
  player: {
    id: 'amber',
    look: { skin: '#87553A', hair: '#1E1719', hairTip: '#1E1719', hairStyle: 'locs-bun', accent: '#C99CBB',
            glasses: '#33293A', glassesStyle: 'halfrim', hoops: '#DCD6DF', cross: '#E8E4EC',
            top: '#D9A12E', inner: '#5A3A2A', openJacket: true, bottom: '#2F2A30', legs: 'pants',
            socks: '#F6F1EC', sneakers: true, hands: 'pockets' }
  }
};
