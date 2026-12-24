/* Privacy-friendly Drawdesk traffic counting: one event per document load. */
(function () {
  'use strict';
  const endpoint = 'https://drawdesk-inbox.genuinepatio.chatgpt.site/api/visit';
  const idKey = 'drawdesk.analytics.browser.v1';
  const optKey = 'drawdesk.analytics.optout.v1';
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const privacySignal = () => navigator.globalPrivacyControl === true ||
    navigator.doNotTrack === '1' || navigator.doNotTrack === 'yes' ||
    window.doNotTrack === '1';
  const optedOut = () => {
    try { return localStorage.getItem(optKey) === '1'; }
    catch (_) { return true; }
  };
  window.DrawdeskAnalytics = {
    privacySignal,
    optedOut,
    setOptOut(value) {
      try {
        if (value) {
          localStorage.setItem(optKey, '1');
          localStorage.removeItem(idKey);
        } else {
          localStorage.removeItem(optKey);
        }
        return true;
      } catch (_) { return false; }
    }
  };
  let started = false;
  async function record() {
    if (started || document.visibilityState !== 'visible') return;
    started = true;
    if (privacySignal() || optedOut() || typeof crypto.randomUUID !== 'function') return;
    let browserId;
    try {
      browserId = localStorage.getItem(idKey);
      if (!browserId || !uuid.test(browserId)) {
        browserId = crypto.randomUUID();
        localStorage.setItem(idKey, browserId);
      }
    } catch (_) { return; }
    const body = JSON.stringify({ id: crypto.randomUUID(), browserId });
    // No account, cookies, page URL, search terms, IP or referrer in the payload.
    // An idempotent event ID means the optional retry cannot duplicate a visit.
    for (let attempt = 0; attempt < 2; attempt++) {
      if (optedOut() || privacySignal()) return;
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
          headers: { 'Content-Type': 'application/json' },
          body,
          keepalive: true
        });
        if (response.ok || response.status < 500) return;
      } catch (_) { /* Analytics never interrupt tennis features. */ }
    }
  }
  if (document.visibilityState === 'visible') void record();
  else document.addEventListener('visibilitychange', () => { void record(); });
})();
