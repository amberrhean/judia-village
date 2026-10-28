# Art folder: swapping in your real art

The game looks in this folder for files with exact names. If a file is
there, the game uses it. If it isn't, the game draws its own placeholder.
So swapping art is just: make the image, give it the right name, put it in
the right folder. Nothing else needs to change.

Every file is a **PNG with a transparent background** (no white box behind
the drawing). The sizes below are what to aim for. A file at a different
size still works as long as it keeps the same shape, but exact sizes keep
everything lined up.

## Characters (9 files) → `art/characters/`

| Who | File name |
| --- | --- |
| Amber (you) | `amber.png` |
| Chief of Staff | `chief-of-staff.png` |
| Product Designer | `product-designer.png` |
| Creative Director | `creative-director.png` |
| Records Keeper | `records-keeper.png` |
| Researcher | `researcher.png` |
| Designer Assistant | `designer-assistant.png` |
| Web Designer | `web-designer.png` |
| Operations Manager | `operations-manager.png` |
| A villager hired later | its id, like `copywriter.png` |

**Size: 768 × 1024 pixels.** That's a grid of 3 columns and 4 rows, each
square 256 × 256.

```
            column 1      column 2      column 3
            step          standing      other step
row 1   [ facing down ] [ facing down ] [ facing down ]    (toward you)
row 2   [ facing left ] [ facing left ] [ facing left ]
row 3   [ facing right] [ facing right] [ facing right]
row 4   [ facing up   ] [ facing up   ] [ facing up   ]    (back view)
```

- **Feet:** the bottom of the shoes sits on a line 16 pixels above the
  bottom of each square, centered left to right.
- **Same size in every square.** About 200 pixels tall from shoes to the
  top of the hair. If poses change height, the character will bob as it
  walks.
- **Walking:** the game plays column 1, 2, 3, 2 over and over, so the two
  step poses should have opposite feet forward.
- **Shortcut:** row 3 (facing right) can be row 2 flipped left to right. So
  you only need 9 unique poses.
- **Guides:** `art/templates/characters/` has a guide for each character,
  showing the placeholder in every square with the feet line marked. Use
  them as layout references only. Don't upload a guide as the real art,
  because it has labels and a background.

The game shows each square about 72 village pixels tall, which is roughly
the size of the placeholders now.

## Buildings (8 files) → `art/buildings/`

The current set is the warm futuristic village made in Magnific.

| Building | File name |
| --- | --- |
| Town Hall | `town-hall.png` |
| Sketch Cottage | `sketch-cottage.png` |
| Workshop | `workshop.png` |
| Photo Studio | `photo-studio.png` |
| Records Office | `records-office.png` |
| Library | `library.png` |
| Shopfront | `shopfront.png` |
| Bank | `bank.png` |
| A hired villager's house | its house name in lowercase with hyphens, like `print-shop.png` |

- **Any size works.** The game shows each house at the width set as
  `artWidth` in `js/settings.js` (200 to 300 village pixels), and the
  height follows the picture. Make the picture about three times that
  width (around 600 to 900 pixels) so it stays sharp on phones.
- Seen from the front and a little above, standing on a round stone base.
- **Front door at the bottom middle.** Villagers walk to the bottom middle
  of each building to go inside.
- **The bottom edge of the picture is the front step.** No grass or
  shadow strip under it; the game adds a soft shadow.
- When someone is working inside, the game makes the front door glow warm.
- The game shows a name plate above each building. If your art has its own
  signs, ask Claude to turn the plates off (it's one setting,
  `showBuildingNames`, in `js/settings.js`).
- Guides for the older placeholder houses: `art/templates/buildings/`.

## Talk-card portraits → `art/portraits/`

One square picture per villager, named by its id (like
`creative-director.png`), head and shoulders on a transparent
background, about 168 × 168 pixels. The card shows it in its little
rounded frame. Without one, the card shows the drawn face. The current
set is cut from `art/templates/cast-style-target.png`, the cast picture
the drawn characters are matched to.

## Props → `art/props/`

| What | File name | Shows about this wide (village pixels) |
| --- | --- | --- |
| Fountain | `fountain.png` | 270 |
| Big green tree | `tree-green.png` | 112 |
| Blossom tree | `tree-blossom.png` | 112 |
| Small green tree | `tree-small.png` | 72 |
| Lamp post | `lamp.png` | 26 |
| Meeting bell post | `bell-post.png` | 36 |
| Flowering shrub | `shrub.png` | 48 |

The bottom of each picture is where it touches the ground (the bottom
of the trunk, post or basin). For the fountain, the middle of the pool
sits about two thirds of the way down the picture. Where the trees,
lamps and shrubs stand is set in `js/settings.js`.

## Ground (optional, 1 file) → `art/map/`

| What | File name | Size (pixels) |
| --- | --- | --- |
| The whole village ground | `ground.png` | 2560 × 3080 |

Paint only the grass, footpaths, the round stone square and the south
lane (the open plots can be plain grass or garden beds). Buildings,
trees and the fountain are separate and get placed on top. The guide
`art/templates/map/ground-guide.png` shows where everything lands. This file
can be a normal PNG (no transparency needed).

The little lanterns on drawn houses and the mauve "!" stay drawn in code.

## Open plots and new villagers' cottages

| What | File | Shows at |
| --- | --- | --- |
| An open plot (paved, hedged, a blank sign) | `art/props/open-plot.png` | 204 wide |
| The cottage a new villager moves into | `art/buildings/cottage.png` | 210 wide |

Both come from one Magnific sheet, cut out on a transparent background.
A new villager whose house has its own picture in `art/buildings/`
(named after the house, like `print-shop.png`) gets that instead of the
cottage.

## Rooms inside the houses (optional) → `art/rooms/`

| Room | File name | Size (pixels) |
| --- | --- | --- |
| Workshop | `workshop.webp` | 2048 × 1536 |

One painted picture of the whole room, seen from above and a little in
front, with the doorway at the bottom middle and the furniture along the
walls so the middle of the floor is open. Rooms are WebP files (about a
tenth the size of a PNG, just as sharp) and load the first time Amber
walks in.

A painted room brings its own layout, written under `art:` for that room
in `js/rooms.js`: where you can walk, where the furniture is, where the
worker stands and where the door is. Its `personScale` draws people bigger
inside to match the painted furniture (1.9 in the Workshop). Without a
picture, the room drawn in code is used.

## A shared style paragraph (draft)

Paste this at the start of every prompt so the whole village matches.
Change anything you like. It's a starting point, not a decision.

> Warm storybook pixel art for a cozy top-down village game. Clean, chunky
> pixel shapes with a 1-pixel warm black outline (#2B2129). Soft flat
> shading with one light source from the top left: no gradients, no blur,
> no texture filters. Palette built on mauve #A9779E, soft mauve #EDE5EA,
> cream #F4EAD8 and warm black #2B2129, with supporting sage green, ochre
> and plum. Chibi proportions: big head, small body, simple bean eyes with
> a tiny highlight, a soft blush. Joyful and gentle, with specific, personal
> details. Plain flat white background. No text, no logos, no burst lines,
> pop lines, sparkles or motion marks, no Christmas motifs.

For each character, add their look from the cast list in the main README
(skin tone, hair, outfit and the prop they carry).

## Honest notes on making the 12-pose sheets

- AI image tools are good at one character and weak at evenly spaced grids.
  Plan to generate the poses, then line them up yourself on the guide in
  Canva, Figma or Photoshop.
- Lock the look first: make a front, side and back view and pick the one
  you love before making walking poses. Reuse it as the reference image
  for every pose.
- Remove the white background (Magnific has a background remover), then
  export as PNG.
- "Pixel art" from AI tools usually isn't on a true pixel grid. That's fine
  at these sizes; it will read as soft storybook pixel art.

## Adding a file on GitHub, step by step

1. Open the repository on github.com and click the `art` folder, then the
   folder you need (for example `characters`).
2. Click **Add file**, then **Upload files**.
3. Drag your PNG onto the page. Check the name matches exactly: all
   lowercase, words joined with hyphens, ending in `.png`.
4. Scroll down and click **Commit changes**.
5. Ask Claude to republish the private preview so the new art shows up.
