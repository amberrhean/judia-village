# The working village: a plan for the local app

A version of the judia village that runs on Amber's Windows computer,
where each villager is a real Claude Code session: the app starts it,
gives it a task and shows its answer. This is a plan, written Oct 28,
2026. Facts about Claude Code come from Anthropic's docs as of that
date and are linked at the end.

## In one sentence

The village you have now, plus a small engine on your computer that
starts the real Claude Code program for each villager, signed in with
your own Max plan, sends it your task, and brings back the answer and
whether it's working, waiting on you, or done.

## What you'd install

1. **Claude Code**, the program. It's already on your computer.
2. **Node.js**, a free program that runs the app. One normal
   installer from nodejs.org.
3. **Git for Windows** (recommended, free). Claude Code works better with
   it, and it's how the project gets downloaded.
4. **The village app itself**, downloaded from your private GitHub project.

You won't need an API key, Docker or anything paid. Claude Code on your
computer can do steps 2 to 4 for you while you approve each one.

## How you give a villager a task and see the answer

- Double-click the village shortcut. The village opens in your browser,
  running on your own computer, private to you.
- Tap a villager. Their card has a task box. Type the task and press Send.
- The villager walks into their house while working. Their answer
  appears on the card as it's written.
- If they finish with a question for you, they come out and stand by
  their door with the mauve "!". You answer in the same box.
- When they're done, they rest in their yard, and the card keeps their
  latest answer. Each villager remembers its own conversation, so the
  next task picks up where the last one ended.

## How it uses your Claude subscription, and what it costs

- **No extra charge.** The app runs the normal Claude Code program,
  signed in with your Max plan, the same way you use Claude Code now.
  There's no API key and no pay-per-use bill.
- **It shares your plan's limits.** Max gives you 20 times Pro's
  usage in every five-hour window, plus a weekly limit. That pool is
  shared by Claude chat, Claude Code and the village. Each busy villager
  draws from it on its own, so eight villagers working at once use it
  about eight times as fast as one.
- **One trap we'll guard against:** if an API key is ever set on your
  computer, Claude Code uses that instead and bills by usage. The app
  will check for that and warn you.
- **The gray area, in plain words:** Anthropic's rules say apps and
  products made by other companies must not use people's Claude
  subscription logins; they must use API keys. The rules do allow you
  to sign in to the unmodified Claude Code program with your own
  subscription. A personal app on your own computer that only launches
  that unmodified program, and never touches your login, is the
  closest thing to what's allowed. But the docs don't say "a personal
  app like this is fine" in so many words. If you want certainty,
  Anthropic's support is the place to ask. The safe alternative is an
  API key, billed by usage on top of your plan.
- **A future change to watch:** the docs say a future Claude Code release
  will switch these hands-free runs to a mode that needs an API key. If
  that happens, the engine would need an update, or an API key.

## How the 8 villagers and their houses carry over

- The map, houses, characters, portraits and cards stay as they are.
- Each villager gets their own folder on your computer, for example
  `Documents\judia village\researcher`. The folder holds their standing
  instructions (a file called CLAUDE.md), written from their card:
  what they do, what they don't do, and your brand and privacy rules.
- Their status stops being typed by hand. It comes from the session:
  inside means working, the "!" means waiting on you, and the yard means
  done.
- village.json keeps names, houses, roles and links. Hiring still means
  adding a villager there; the app makes the new folder.
- Your current threads in the Claude Code project stay where they are.
  The village starts fresh sessions. A villager can be pointed at the
  same files the thread uses.

## Before building: what you can try tonight, with no building at all

Claude Code already has two features that cover part of this:

- **The desktop app's Code tab** runs several sessions side by side and
  tells you when one finishes.
- **Agent view** (a research preview): one screen listing your background
  sessions by state (working, needs input, done), where you can peek
  and reply.

Trying them with one folder per villager shows how it feels. The village
adds the map, one task box per villager and the "!" for who needs you.

## The steps, in order

1. **You decide the gray area:** go with your Max plan (recommended for a
   personal, never-shared app), or use an API key.
2. **Claude (cloud) builds the first slice** in your private project: the
   engine plus one villager, the Researcher. It includes the API-key
   check and setup instructions for your computer.
3. **You hand the setup to Claude Code on your computer.** It installs
   Node.js and Git if needed and downloads the project. You approve each
   step.
4. **You test it:** give the Researcher a small task, watch the status
   change and read the answer. Tell Claude what felt off.
5. **Claude fixes what came up,** then writes each villager's
   instructions and folder.
6. **The other seven move in,** one or two at a time (after launch week,
   unless it's going smoothly).
7. **Later polish:** sounds, notifications when someone needs you, and
   rooms inside the houses.

## Sources (Anthropic docs, checked Oct 28, 2026)

- Running Claude Code without a window (headless mode, resume, live output):
  https://code.claude.com/docs/en/headless.md
- Sign-in and API keys, including the API-key trap:
  https://code.claude.com/docs/en/authentication.md
- Subscription logins vs API keys for apps:
  https://code.claude.com/docs/en/legal-and-compliance.md
- Windows setup: https://code.claude.com/docs/en/setup.md
- Plan usage limits: https://claude.com/pricing and
  https://support.claude.com/en/articles/11145838-using-claude-code-with-your-pro-or-max-plan
- Several sessions at once, agent view: https://code.claude.com/docs/en/agent-view.md
- Desktop app: https://code.claude.com/docs/en/desktop.md
