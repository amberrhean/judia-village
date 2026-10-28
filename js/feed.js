// =============================================================
// THE JUDIA VILLAGE: STATUSES FROM THE CHIEF OF STAFF
// Opened from its claude.ai link, the village has a small storage of
// its own. The Chief of Staff writes one note per Claude Code thread
// into it, and the village redraws whenever a note changes. The page
// only reads: it never writes, and it never talks to the threads.
// Opened anywhere else, or before the Chief's first note, the village
// shows village.json instead.
//
// One note per thread, at threads/<thread id>:
//   villager  the villager's id from village.json, or null for a
//             thread that goes on the notice board
//   title     the thread's name
//   state     waiting, working, idle or resolved
//   line      one short sentence on what's happening
//   progress  optional, like "5/8"
//   link      optional web address that opens the thread (usually left out:
//             see BROKEN_THREAD_LINK below)
//   updated   when this changed, like "2026-10-28T16:12:00-07:00"
// and one more note, meta/latest, with "checked": when the Chief last looked.
// meta/instructions holds the Chief's standing instructions (the same as
// CHIEF-INSTRUCTIONS.md); the page doesn't read it.
// =============================================================

(function () {
  // Amber checked on Oct 28, 2026: a project link with a thread id on the
  // end (claude.ai/code/project/<project>/cmsg_...) doesn't open the
  // thread. The village ignores those, and cards fall back to the link
  // in village.json, or the project.
  const BROKEN_THREAD_LINK = /claude\.ai\/code\/project\/[^/?#]+\/cmsg_/i;
  const text = (v, max) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max);

  function readState(raw) {
    const s = String(raw || '').toLowerCase();
    if (s.includes('wait')) return 'waiting';
    if (s.includes('work') || s.includes('progress')) return 'working';
    if (s.includes('resol') || s.includes('done') || s.includes('archiv')) return 'resolved';
    return 'idle';
  }
  function readTime(raw) {
    const t = Date.parse(raw || '');
    return Number.isNaN(t) ? 0 : t;
  }

  function cleanThread(id, d) {
    const villager = text(d.villager, 60).toLowerCase();
    return {
      id,
      villager: villager && villager !== 'null' ? villager : null,
      title: text(d.title, 120) || 'Untitled thread',
      state: readState(d.state),
      line: text(d.line, 280),
      progress: text(d.progress, 16),
      link: BROKEN_THREAD_LINK.test(String(d.link || '')) ? '' : text(d.link, 600),
      updated: readTime(d.updated)
    };
  }

  // Calls onThreads(list) and onMeta(meta) now and on every change.
  // Resolves false when this copy of the page has no storage to read.
  async function start(onThreads, onMeta) {
    const c = window.claude;
    if (!c || typeof c.use !== 'function') return false;
    let db = null;
    try { db = await c.use('db'); } catch (e) { db = null; }
    if (!db) return false;
    const listen = (open, onData) => {
      try {
        open(onData, (e) => console.warn('Village storage stopped answering:', e && e.code, e && e.message));
      } catch (e) { console.warn('Village storage could not be read:', e); }
    };
    listen((next, err) => db.collection('threads').onSnapshot(next, err), (snap) => {
      onThreads(snap.docs.filter((d) => d.exists).map((d) => cleanThread(d.id, d.data() || {})));
    });
    listen((next, err) => db.doc('meta/latest').onSnapshot(next, err), (doc) => {
      const d = doc.exists ? doc.data() || {} : {};
      onMeta({ checked: readTime(d.checked) });
    });
    return true;
  }

  window.VillageFeed = { start };
})();
