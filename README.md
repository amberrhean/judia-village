# the judia village

A small, cozy browser game. Each of Amber's Claude helpers lives in a
little village, in the house that matches its job, and acts out what it's
up to. You walk around as Amber and stop by to see what each one is doing.

> **Mostly not live.** Statuses come from one file, `village.json`, that
> Amber (or Claude) edits by hand. The one exception is a pilot: a
> villager linked to a Claude Code session (the Chief of Staff, for now)
> can show its status straight from that session, once Amber allows it,
> and its card can send the session a note. See "Live villagers (pilot)"
> below. The game says all this on screen too.

## Who lives where

| House | Villager | Job |
| --- | --- | --- |
| Town Hall (top) | Chief of Staff | The coordinator |
| Workshop | Product Designer | Printify builds and publishing |
| Photo Studio | Creative Director | Photos, banners and social |
| Records Office | Records Keeper | Dashboard, prices and profit tracker |
| Library | Researcher | Trends, prices and trademarks |
| Sketch Cottage | Designer Assistant | Concept previews and the Idea Board |
| Shopfront | Web Designer | The Shopify site |
| Bank | Operations Manager | LLC and licenses |

The houses sit in a ring around a fountain square. South of the Bank, a
lane has four open plots waiting for new villagers.

### The cast (placeholder looks)

Half the village is Black and half is from other cultures, women and men.
Villagers hired later get a starting look picked from their id, which a
`look` block in `village.json` can change.

| Villager | Look |
| --- | --- |
| Chief of Staff | Black man, deep brown skin, shoulder-length locs with gold cuffs, short trimmed beard, black blazer, clipboard |
| Creative Director | Black woman, caramel skin, big afro, cream top, mauve trousers, camera |
| Operations Manager | Black man, espresso skin, waves, charcoal vest, mauve bow tie, briefcase |
| Web Designer | Black man, warm brown skin, cornrows, slate hoodie, headphones |
| Product Designer | Mexican man, tan skin, short wavy hair, mustache, plum shirt, cream apron |
| Records Keeper | East Asian man, straight black hair, gold glasses, mauve sweater vest |
| Designer Assistant | Asian woman, black bob with bangs, clay overalls, pencil |
| Researcher | White woman, auburn side braid, freckles, sage dress, book |
| Amber | Black woman, warm brown skin, black locs in a high bun with a soft mauve tie, dark half-rim glasses, silver hoops, a small silver cross, mustard blazer over a brown top, dark pants, white crew socks, red, black and white high-top sneakers. Amber can restyle her character any time (see below). |

## How to play

**On a computer:** arrow keys or W A S D to walk. Press **T** next to a
villager to see their card. **Esc** closes it.

**On a phone:** tap the ground to walk there. Tap a villager (or a house
whose front door is glowing) to see their card.

**What the villagers do:**

- **Working:** goes inside its house. Its front door glows warm.
- **Resting:** lingers in its yard and sometimes strolls to the fountain.
- **Waiting on Amber:** stands by its door with a mauve **!** overhead.

**Going inside:** walk up to a house door and press **E** (or tap the door
on a phone). The screen fades and you're inside, walking with the same
controls. Walk back out the door, or press **Esc**, to step outside in
front of the same door. The **Workshop** is open now; the other seven
rooms come next. Each room is drawn so a person is 1/12 of the room's
height, and whoever works there stands at their workstation when the
village has them working, and is out in the yard when it doesn't.

**Meetings:** ring the bell next to the Town Hall (or press **Call
meeting**) and everyone gathers around the fountain. Press it again to send
them back.

Each card shows the villager's role, status, what they're doing now and a
link, all from `village.json`.

## Live villagers (pilot)

A villager whose entry in `village.json` has a `session` link (a Claude
Code session, like `https://claude.ai/code/session_...`) can go live.
Right now that's the Chief of Staff.

- **The first time:** open the Chief of Staff's card and tap **Show
  live status**. claude.ai asks whether this page may use your Claude
  Code Remote connector. Say yes once; later visits go live by
  themselves.
- **What you see:** the status comes from the session itself and
  refreshes every minute. Working means inside the Town Hall. Needs you
  means the mauve **!**, with exactly what it's waiting for. Done means
  out in the yard, with what it just finished. The title card says
  who's live.
- **Send a note:** type in the card's note box and press **Send**. The
  note reaches the session marked "A note from Amber, sent from the
  judia village". Approvals, like saying yes to publish, still happen in
  the thread itself. **Open the session** takes you there.
- **If the session changes:** sessions get swapped for fresh ones now
  and then. When the link stops answering, the card says so, shows the
  status typed in `village.json` and opens the project link instead.
  Put the new link in the villager's `session` field (or ask Claude to),
  then ask Claude to republish.
- **Privacy:** the page reads the session as whoever is looking at it,
  with their own Claude account, and saves nothing into the page. Someone
  you share the page with can't see or message your sessions.

## Updating a status

All the words live in `village.json`. To change them on github.com:

1. Open the repository and click `village.json`.
2. Click the pencil icon (**Edit this file**) near the top right.
3. Change the words between the quote marks. For example, change
   `"status": "resting"` to `"status": "waiting"`.
4. Click **Commit changes**, then **Commit changes** again in the box that
   pops up.
5. Ask Claude to republish the private preview. The preview is a saved
   copy, so changes on GitHub show up there after a republish.

Rules that keep the file working:

- `status` must be `working`, `resting` or `waiting`.
- Keep every quote mark and comma. If the game says it couldn't read
  `village.json`, a missing comma or quote is the usual cause. Ask Claude to
  check the file.
- `link` is the web address the card opens. Paste the full address,
  starting with `https://`.
- `doesnt` is what the villager does not do. Write it as a sentence
  starting with "Doesn't", and the card shows it as written.
- Keep money amounts and other private details out of this file.
- `name` is what shows on the name tag, so you can give villagers real
  names later.
- `updated` is plain text. Write any date you like.

## Hiring, retiring and refreshing villagers

The team is fixed at eight until a hiring update says otherwise.

**Hiring** (only for weekly work no house covers): add a new block to
`villagers` in `village.json`. Give it a new id (lowercase words joined by
hyphens, like `copywriter`) and fill in:

| Field | What it is |
| --- | --- |
| `name` | Name on the tag and card |
| `house` | The new house's name (for example `Print Shop`) |
| `does` | The job |
| `doesnt` | What it does not do |
| `status` | `working`, `resting`, `waiting` or `retired` |
| `doing` | What it's on right now |
| `link` | The web address its card opens |

The new villager moves into the next open plot on the lane south of the
Bank, and a cottage with its house name appears there. No code changes.
Optional: `"plot": 2` picks a plot, and a `look` block sets skin, hair and
outfit colors (the `_how_to_hire` note at the top of `village.json` shows
the format). There are four plots. Ask Claude for more.

**Retiring:** set `status` to `retired`. The villager leaves the map, the
house goes dark with "closed" on its sign, and the card stays readable
(tap the house, or press T by its door) as history. Keep the entry.

**Refreshing a long role:** keep the same id and house. Change only the
`link`.

## Changing Amber's look

Amber's character can change whenever her look does. In `village.json`,
the `amber` section near the top holds her hairstyle and colors. Edit it
the same way as a status (steps above):

- `hairStyle`: one of `locs-bun`, `locs-ponytail`, `locs`, `centerbob`
  (straight, center part, to the shoulders), `bun`, `afro`, `braids`,
  `braid`, `puffs`, `bob`, `twists`, `straight`, `wavy`, `waves`,
  `cornrows`.
- `hairColor` and `hairEndsColor`: hex codes like `#1E1719`. Make them
  different to fade the ends to a second color (for example burgundy
  `#7C2A3E`), or the same for one color.
- `hairTieColor`, `jacketColor`, `topColor`, `pantsColor`: hex codes.
- `glasses`, `hoops`, `cross`, `sneakers`: `true` to show, `false` to hide.

For a style that isn't on the list, ask Claude to draw it. Once real art is
in `art/characters/amber.png`, the game uses that file instead of these
settings, so a new look would mean a new art sheet.

## The look

The houses, fountain, trees, lamp posts, bell and shrubs are painted
pixel art made in Magnific in the "warm futuristic" style Amber chose:
cream stone, soft mauve, black accents and dot purple light. Each house
shows its villager's job (a gift box Workshop, a shopping bag Shopfront,
a filing cabinet Records Office, a stack of books Library, and so on).
The ground and the open plots are still drawn in code. The people are
drawn in code too (so Amber can restyle herself any time), matched to a
Magnific picture of the cast Amber approved
(`art/templates/cast-style-target.png`). The talk cards use painted
portraits cut from that picture (`art/portraits/`).

## Swapping in real art

See [art/README.md](art/README.md) for exact file names, sizes, guide
templates and a draft style paragraph. In short: drop a PNG with the right
name into the right folder and the game uses it instead of the placeholder.

## What's in this folder

| File | What it is |
| --- | --- |
| `index.html` | The page that holds the game |
| `style.css` | How the cards and buttons look |
| `village.json` | The statuses, words and links (the file you edit) |
| `js/settings.js` | The map layout and the placeholder looks |
| `js/placeholders.js` | Draws the placeholder pixel art |
| `js/game.js` | Walking, villagers, talking and meetings |
| `js/ui.js` | The cards, help panel and buttons on top of the game |
| `js/rooms.js` | The rooms inside the houses: drawings, furniture, walls and where the worker stands |
| `art/` | Where real art goes, plus guide templates |

## How it's built (plain words)

- **No build step.** The site is plain files, so what's in this folder is
  exactly what runs. Nothing needs installing.
- **Phaser 3** (version 3.90) is a free, open-source game engine. The page
  loads it from a public link (jsDelivr), the same way it loads the
  Playfair Display and Inter fonts from Google Fonts. Both are free.
- **No paid tools or services**, and nothing to sign up for.
- Opening `index.html` straight from your computer won't load
  `village.json`, because browsers block that for safety. Use the private
  preview link instead.

## Where it lives

Amber's decision: **the repository stays private and the game is not
hosted publicly.** Claude shares private preview links on claude.ai
instead, which only Amber (and anyone she shares them with) can open.

Because `village.json` holds real links and work notes, keep money amounts
and other private details out of it.
