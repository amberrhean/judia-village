// =============================================================
// THE JUDIA VILLAGE: LIVE VILLAGERS (pilot)
// A villager whose village.json entry has a "session" link (a Claude
// Code session, like https://claude.ai/code/session_...) shows its
// status straight from that session: working, needs you, or done, with
// the session's own one-line summary. Amber can also send it a note.
//
// This goes through the "Claude Code Remote" connector on claude.ai,
// with the page's connector permission, as whoever is viewing. Where
// that isn't available (an older viewer, a copy of the file, a "no"),
// the villager simply shows the status typed in village.json.
// =============================================================

(function () {
  const SERVER = 'Claude Code Remote';
  const REFRESH_MS = 60000;
  const CACHE = { staleTime: 30000, gcTime: 300000 };
  // the session's status bucket -> the village's statuses
  const FROM_BUCKET = {
    WORKING: 'working', BLOCKED: 'waiting', REVIEW_READY: 'waiting',
    COMPLETED: 'resting', FAILED: 'resting'
  };

  const watched = {}; // villager id -> { sessionId, unsubscribe, last }
  let mcp = null, perms = null, permState = 'unavailable', ready = Promise.resolve(false);
  let onChange = () => {};

  function sessionIdOf(link) {
    const m = String(link || '').match(/session_[A-Za-z0-9]+/);
    return m ? m[0] : null;
  }

  // The connector answers with JSON, sometimes inside a short safety
  // note, wrapped in {"ccr": ...}.
  function payloadOf(result) {
    let p = result && result.payload;
    if (typeof p === 'string') {
      const i = p.indexOf('{'), j = p.lastIndexOf('}');
      if (i < 0 || j <= i) return null;
      try { p = JSON.parse(p.slice(i, j + 1)); } catch (e) { return null; }
    }
    if (p && typeof p === 'object' && p.ccr) p = p.ccr;
    return p && typeof p === 'object' ? p : null;
  }

  // What the session says about itself, in the village's words.
  function summarize(s) {
    const bucket = String(s.status_bucket || '').replace('SESSION_STATUS_BUCKET_', '');
    const sum = s.post_turn_summary || {};
    const needs = String(sum.needs_action || '').trim();
    const recent = String(sum.recent_action || '').trim();
    const detail = String(sum.status_detail || '').trim();
    let doing;
    if (bucket === 'BLOCKED') doing = needs ? 'Needs you: ' + needs : detail || recent;
    else if (bucket === 'REVIEW_READY') doing = 'Ready for you to look at: ' + (recent || detail);
    else if (bucket === 'WORKING') doing = detail || recent || 'Working on it now.';
    else doing = recent || detail;
    return {
      status: FROM_BUCKET[bucket] || 'resting',
      doing: doing || '',
      failed: bucket === 'FAILED',
      archived: /ARCHIVED/.test(String(s.session_status || ''))
    };
  }

  function emit(id, patch) {
    const w = watched[id];
    if (!w) return;
    w.last = Object.assign({}, w.last, patch);
    onChange(id, w.last);
  }

  // Every answer and every failure ends up here. Failures that a wait
  // can fix keep the last good status; ones that need Amber retract it.
  function handle(id, ev) {
    const w = watched[id];
    if (!w) return;
    if (ev.type === 'data') {
      const s = payloadOf(ev.result);
      if (!s) { emit(id, { state: 'error', status: null, message: 'The session answered in a way the village couldn’t read.' }); return; }
      const sum = summarize(s);
      if (sum.archived) { emit(id, { state: 'gone', status: null }); return; }
      const at = ev.result.cache && ev.result.cache.storedAt ? ev.result.cache.storedAt : Date.now();
      emit(id, Object.assign({ state: 'live', checkedAt: at, message: '' }, sum));
      return;
    }
    const code = (ev.error && ev.error.code) || 'upstream_error';
    if (code === 'server_unavailable' || code === 'upstream_error' || code === 'rate_limited') {
      emit(id, w.last && w.last.status ? { state: 'stale' } : { state: 'error', message: 'Couldn’t reach the session just now. The village will try again in a minute.' });
    } else if (code === 'tool_error' || code === 'server_not_found') {
      emit(id, { state: 'gone', status: null }); // the session link no longer answers
    } else if (code === 'approval_required' || code === 'consent_required') {
      emit(id, { state: 'connect', status: null });
    } else if (code === 'not_in_manifest' || code === 'blocked_by_policy') {
      emit(id, { state: 'denied', status: null });
    } else if (code === 'needs_reauth') {
      emit(id, { state: 'off', status: null, message: 'Reconnect Claude Code Remote in claude.ai Settings → Connectors to see the live status.' });
    } else if (code === 'server_not_connected' || code === 'selection_required') {
      emit(id, { state: 'off', status: null, message: 'Add Claude Code Remote in claude.ai Settings → Connectors to see the live status.' });
    } else {
      emit(id, { state: 'off', status: null, message: '' }); // quietly back to the typed status
    }
  }

  function startWatch(id) {
    const w = watched[id];
    if (!mcp || !w || w.unsubscribe) return;
    w.unsubscribe = mcp.watchTool(SERVER, 'get_session', { session_id: w.sessionId }, (ev) => handle(id, ev),
      { cache: CACHE, refetchInterval: REFRESH_MS });
  }

  function init(h) {
    onChange = (h && h.onChange) || onChange;
    ready = (async () => {
      if (!window.claude || typeof window.claude.use !== 'function') return false;
      mcp = await window.claude.use('mcp').catch(() => null);
      if (!mcp) return false;
      perms = await window.claude.use('permissions').catch(() => null);
      permState = perms ? await perms.state('mcp:' + SERVER).catch(() => 'unavailable') : 'prompt';
      return true;
    })();
    return ready;
  }

  // Follow one villager's session. Nothing is asked here: with no
  // standing permission, the card offers a button instead.
  async function watch(id, link) {
    const sessionId = sessionIdOf(link);
    if (!sessionId) return;
    watched[id] = { sessionId, unsubscribe: null, last: { state: 'off' } };
    if (!(await ready)) return;
    if (permState === 'granted') { emit(id, { state: 'checking' }); startWatch(id); }
    else if (permState === 'prompt') emit(id, { state: 'connect' });
    else if (permState === 'denied') emit(id, { state: 'denied' });
  }

  // The "Show live status" button: one call, which asks for permission.
  async function connect(id) {
    const w = watched[id];
    if (!w || !mcp) return;
    emit(id, { state: 'checking' });
    try {
      const result = await mcp.callTool(SERVER, 'get_session', { session_id: w.sessionId }, { cache: CACHE });
      permState = 'granted';
      handle(id, { type: 'data', result });
      Object.keys(watched).forEach(startWatch);
    } catch (err) {
      handle(id, { type: 'error', error: err });
    }
  }

  // After a "no", the way back is the page's own Permissions panel.
  async function reopen(id) {
    if (!perms) return false;
    try { await perms.manage(); } catch (e) { return false; }
    permState = await perms.state('mcp:' + SERVER).catch(() => 'unavailable');
    if (permState === 'granted' || permState === 'prompt') { connect(id); return true; }
    return false;
  }

  // Send a note into the session. It may arrive marked as coming from
  // another session rather than typed by Amber, so the note says who
  // it's from. Resolves when the connector accepted it.
  async function send(id, text) {
    const w = watched[id];
    if (!w || !mcp) throw { code: 'not_granted' };
    const message = 'A note from Amber, sent from the judia village:\n\n' + text;
    await mcp.callTool(SERVER, 'send_message', { session_id: w.sessionId, message }, { cache: false });
    try { mcp.invalidate(SERVER, 'get_session', { session_id: w.sessionId }).catch(() => {}); } catch (e) { /* older viewer: the next refresh catches up */ }
  }

  window.VillageLive = { init, watch, connect, reopen, send, sessionIdOf };
})();
