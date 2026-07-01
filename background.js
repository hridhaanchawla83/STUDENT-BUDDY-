// ─── Student Buddy — Background Service Worker ───────────────────────────────
// Tracks study time per domain and stores stats in chrome.storage.local

let activeTabId = null;
let activeUrl = null;
let sessionStart = null;

// ── Helpers ──────────────────────────────────────────────────────────────────

function getDomain(url) {
  try {
    const u = new URL(url);
    return u.hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}

function getTodayKey() {
  return new Date().toISOString().slice(0, 10); // "YYYY-MM-DD"
}

async function flushTime() {
  if (!activeUrl || !sessionStart) return;
  const domain = getDomain(activeUrl);
  if (!domain) return;

  const elapsed = Math.floor((Date.now() - sessionStart) / 1000); // seconds
  sessionStart = Date.now();

  if (elapsed <= 0) return;

  const todayKey = getTodayKey();
  const result = await chrome.storage.local.get(['studyStats']);
  const stats = result.studyStats || {};

  if (!stats[todayKey]) stats[todayKey] = { total: 0, domains: {} };
  if (!stats[todayKey].domains[domain]) stats[todayKey].domains[domain] = 0;

  stats[todayKey].total += elapsed;
  stats[todayKey].domains[domain] += elapsed;

  // Keep only last 30 days
  const keys = Object.keys(stats).sort();
  while (keys.length > 30) {
    delete stats[keys.shift()];
  }

  await chrome.storage.local.set({ studyStats: stats });
}

async function updateStreak() {
  const today = getTodayKey();
  const result = await chrome.storage.local.get(['streak']);
  let streak = result.streak || { count: 0, lastDate: null };

  if (streak.lastDate === today) return;

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = yesterday.toISOString().slice(0, 10);

  if (streak.lastDate === yesterdayKey) {
    streak.count++;
  } else if (streak.lastDate !== today) {
    streak.count = 1;
  }

  streak.lastDate = today;
  await chrome.storage.local.set({ streak });
}

// ── Tab & Window Event Listeners ─────────────────────────────────────────────

chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  await flushTime();
  activeTabId = tabId;
  try {
    const tab = await chrome.tabs.get(tabId);
    activeUrl = tab.url;
    sessionStart = Date.now();
    await updateStreak();
  } catch {
    activeUrl = null;
    sessionStart = null;
  }
});

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (tabId !== activeTabId) return;
  if (changeInfo.status === 'complete') {
    await flushTime();
    activeUrl = tab.url;
    sessionStart = Date.now();
  }
});

chrome.windows.onFocusChanged.addListener(async (windowId) => {
  if (windowId === chrome.windows.WINDOW_ID_NONE) {
    await flushTime();
    sessionStart = null;
  } else {
    sessionStart = Date.now();
  }
});

// ── Alarm: flush every minute ─────────────────────────────────────────────────
chrome.alarms.create('flushTimer', { periodInMinutes: 1 });
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'flushTimer') {
    await flushTime();
  }
});

// ── Message Handler ───────────────────────────────────────────────────────────
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'GET_STATS') {
    (async () => {
      const result = await chrome.storage.local.get(['studyStats', 'streak']);
      sendResponse({ stats: result.studyStats || {}, streak: result.streak || { count: 0, lastDate: null } });
    })();
    return true; // async
  }

  if (msg.type === 'GET_PAGE_CONTENT') {
    (async () => {
      try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        const results = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: () => ({
            title: document.title,
            url: window.location.href,
            text: document.body.innerText.slice(0, 12000)
          })
        });
        sendResponse(results[0]?.result || {});
      } catch (e) {
        sendResponse({ error: e.message });
      }
    })();
    return true;
  }
});
