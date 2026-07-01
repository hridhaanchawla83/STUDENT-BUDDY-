// ─── Student Buddy — Content Script ──────────────────────────────────────────
// Injected into every page. Captures selected text for flashcard generation.

(function () {
  // Avoid double-injection
  if (window.__studentBuddyLoaded) return;
  window.__studentBuddyLoaded = true;

  let lastSelection = '';

  document.addEventListener('mouseup', () => {
    const sel = window.getSelection()?.toString().trim();
    if (sel && sel.length > 5) {
      lastSelection = sel;
    }
  });

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.type === 'GET_SELECTION') {
      sendResponse({ selection: lastSelection });
      return true;
    }
    if (msg.type === 'GET_PAGE_TEXT') {
      sendResponse({
        title: document.title,
        url: window.location.href,
        text: document.body.innerText.slice(0, 12000)
      });
      return true;
    }
  });
})();
