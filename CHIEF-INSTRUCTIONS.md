# Keeping the judia village up to date: instructions for the Chief of Staff

Amber approved these on Oct 28, 2026, in her words: "Yes, okay to switch from
typing by hand. I hate typing by hand anyway." A copy lives in the village's
own storage (collection `meta`, document `instructions`), so a fresh Chief can
always find them there.

## What this is

The judia village (https://claude.ai/artifact/RCSg4YLAoKdoP7qjLxpXzA) is
Amber's picture of your Threads panel. It reads statuses from its own small
database, and you keep that database current. The page only reads. It never
talks to the threads.

## How

Use the ArtifactData tool (find it with ToolSearch, "select:ArtifactData") with
url `https://claude.ai/artifact/RCSg4YLAoKdoP7qjLxpXzA`.

One document per thread, in collection `threads`, with the thread's id as
`doc_id` (its cmsg_ id is fine; letters, digits and `_ - . ~ : @ +` only):

```json
{
  "villager": "product-designer",
  "title": "the thread's name",
  "state": "waiting",
  "line": "one short plain sentence: what's happening, or what Amber needs to do",
  "progress": "5/8",
  "updated": "2026-10-28T16:12:00-07:00"
}
```

- `villager`: one of the ids below, or `null`.
- `state`: `waiting`, `working`, `idle` or `resolved`.
- `progress`: optional, only when the thread shows one.
- `link`: leave it out. Amber checked on Oct 28: a project link with a
  thread id on the end doesn't open the thread, and the village ignores
  those. Cards use the villager's own link from village.json, or the
  project, instead.
- `updated`: when this thread's state last changed.

Plus one document in collection `meta`, `doc_id` `latest`:
`{ "checked": "<the time you last checked, ISO format>" }`.

## Villager ids

| Villager | id |
| --- | --- |
| Chief of Staff (you, Town Hall) | `chief-of-staff` |
| Product Designer | `product-designer` |
| Design Assistant / Designer Assistant | `designer-assistant` |
| Creative Director | `creative-director` |
| Records Keeper | `records-keeper` |
| Researcher | `researcher` |
| Web Designer | `web-designer` |
| Operations Manager | `operations-manager` |

Any other thread gets `"villager": null` and goes on the village's notice board.

## States

- Waiting on you: `waiting`. The villager stands by its door with a mauve "!".
- Working: `working`. The villager goes inside; progress shows on its card.
- Idle: `idle`. The villager rests in its yard.
- Done or archived: `resolved`, or delete the document.

A villager shows its most urgent thread and lists its others on its card.

## Rules

- No money amounts anywhere: no prices, fees or totals. No clinic or health
  information. Keep lines short.
- Write only when something changed, as part of work you're already doing
  (when you refresh your status page, or a thread changes state). No extra
  turns or timers just for the village. One batch write per update.
- Writes to existing documents need `if_version`: list `threads` first (each
  document shows its version), then send one `batch` with `if_version` on
  the existing ones. On a version conflict, re-read and redo that entry.
- Delete documents for threads that no longer exist.
- Change only the database, never the village's page, its files, or this
  `meta/instructions` document.
- When your session is swapped for a fresh one, carry these steps forward in
  your project notes, so the next Chief keeps doing it.

## The first time

1. Do the first full update: one document per thread in your panel, plus
   `meta/latest`.
2. Tell Amber in one line that the village is updated.
3. If ArtifactData isn't available to you, or a write is refused, tell Amber
   the exact error.
4. Two questions for Amber, for a possible next step (nothing to set up yet):
   do you have the ArtifactComments tool, so you could watch the village's
   comments? And can you pass a message from Amber into one specific thread?
