// ─── Student Buddy — Popup Script ────────────────────────────────────────────

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

// ── State ─────────────────────────────────────────────────────────────────────
let apiKey = '';
let dailyGoalMin = 60;
let pageContent = { title: '', url: '', text: '' };
let chatHistory = []; // [{role, text}]
let flashcards = []; // [{q, a}]
let reviewQueue = [];
let reviewIndex = 0;
let reviewKnown = 0;
let isFlipped = false;

// ── DOM References ─────────────────────────────────────────────────────────────
const $ = (id) => document.getElementById(id);

const settingsBtn       = $('settingsBtn');
const settingsPanel     = $('settingsPanel');
const apiKeyInput       = $('apiKeyInput');
const toggleKeyBtn      = $('toggleKeyBtn');
const dailyGoalInput    = $('dailyGoalInput');
const saveSettingsBtn   = $('saveSettingsBtn');
const settingsSaved     = $('settingsSaved');

const contextTitle      = $('contextTitle');
const chatWindow        = $('chatWindow');
const chatInput         = $('chatInput');
const sendBtn           = $('sendBtn');

const genHint           = $('genHint');
const flashDeck         = $('flashDeck');
const flashEmpty        = $('flashEmpty');
const flashActions      = $('flashActions');
const startReviewBtn    = $('startReviewBtn');
const clearDeckBtn      = $('clearDeckBtn');
const generateFromSelectionBtn = $('generateFromSelectionBtn');
const generateFromPageBtn      = $('generateFromPageBtn');

const reviewMode        = $('reviewMode');
const exitReviewBtn     = $('exitReviewBtn');
const reviewCounter     = $('reviewCounter');
const flipCard          = $('flipCard');
const flipCardInner     = $('flipCardInner');
const flipQuestion      = $('flipQuestion');
const flipAnswer        = $('flipAnswer');
const reviewActions     = $('reviewActions');
const reviewKnow        = $('reviewKnow');
const reviewAgain       = $('reviewAgain');
const reviewDone        = $('reviewDone');
const doneScore         = $('doneScore');
const restartReviewBtn  = $('restartReviewBtn');

const todayTime         = $('todayTime');
const streakCount       = $('streakCount');
const goalRing          = $('goalRing');
const goalPct           = $('goalPct');
const goalLabel         = $('goalLabel');
const domainList        = $('domainList');
const weekChart         = $('weekChart');
const weekLabels        = $('weekLabels');
const loadingOverlay    = $('loadingOverlay');
const loadingText       = $('loadingText');

// ── Utilities ──────────────────────────────────────────────────────────────────

function showLoading(text = 'Thinking...') {
  loadingText.textContent = text;
  loadingOverlay.classList.remove('hidden');
}

function hideLoading() {
  loadingOverlay.classList.add('hidden');
}

function fmtSeconds(s) {
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const h = Math.floor(m / 60);
  if (h > 0) return `${h}h ${m % 60}m`;
  return `${m}m`;
}

function getTodayKey() {
  return new Date().toISOString().slice(0, 10);
}

function escapeHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

function formatAIText(text) {
  // Convert **bold** to <strong>, basic markdown
  return escapeHtml(text)
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/`(.*?)`/g, '<code style="background:rgba(139,92,246,0.15);padding:1px 5px;border-radius:4px;font-family:monospace">$1</code>')
    .replace(/\n\n/g, '</p><p style="margin-top:8px">')
    .replace(/\n/g, '<br>');
}

// ── Gemini API Call ─────────────────────────────────────────────────────────────

async function callGemini(promptText) {
  if (!apiKey) {
    throw new Error('No API key. Click ⚙️ to add your Gemini API key.');
  }

  const url = `${GEMINI_API_BASE}?key=${apiKey}`;
  const body = {
    contents: [{ parts: [{ text: promptText }] }],
    generationConfig: {
      temperature: 0.7,
      topP: 0.9,
      maxOutputTokens: 1024
    }
  };

  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });

  if (!resp.ok) {
    const errData = await resp.json().catch(() => ({}));
    const msg = errData?.error?.message || `API error ${resp.status}`;
    throw new Error(msg);
  }

  const data = await resp.json();
  return data?.candidates?.[0]?.content?.parts?.[0]?.text || '(No response)';
}

// ── Load Settings & Page Content ──────────────────────────────────────────────

async function init() {
  // Load settings
  const stored = await chrome.storage.local.get(['apiKey', 'dailyGoalMin', 'flashcards']);
  apiKey = stored.apiKey || '';
  dailyGoalMin = stored.dailyGoalMin || 60;
  flashcards = stored.flashcards || [];

  apiKeyInput.value = apiKey;
  dailyGoalInput.value = dailyGoalMin;

  // Load page content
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
    pageContent = results[0]?.result || {};
    contextTitle.textContent = pageContent.title || pageContent.url || 'Unknown page';
  } catch {
    contextTitle.textContent = 'Could not read page';
  }

  // Render flashcards
  renderFlashDeck();

  // Load stats
  loadStats();
}

// ── Tab Navigation ─────────────────────────────────────────────────────────────

document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => {
      b.classList.remove('active');
      b.setAttribute('aria-selected', 'false');
    });
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.add('hidden'));

    btn.classList.add('active');
    btn.setAttribute('aria-selected', 'true');

    const tabName = btn.dataset.tab;
    const panelMap = { ai: 'panelAi', flashcards: 'panelFlashcards', stats: 'panelStats' };
    const panel = $(panelMap[tabName]);
    if (panel) {
      panel.classList.remove('hidden');
      if (tabName === 'stats') loadStats();
    }
  });
});

// ── Settings ───────────────────────────────────────────────────────────────────

settingsBtn.addEventListener('click', () => {
  settingsPanel.classList.toggle('hidden');
});

toggleKeyBtn.addEventListener('click', () => {
  apiKeyInput.type = apiKeyInput.type === 'password' ? 'text' : 'password';
});

saveSettingsBtn.addEventListener('click', async () => {
  apiKey = apiKeyInput.value.trim();
  dailyGoalMin = parseInt(dailyGoalInput.value, 10) || 60;
  await chrome.storage.local.set({ apiKey, dailyGoalMin });
  settingsSaved.classList.remove('hidden');
  goalLabel.textContent = `Goal: ${dailyGoalMin} min`;
  setTimeout(() => settingsSaved.classList.add('hidden'), 2000);
});

// ══════════════════════════════════════════════════════════════════════════════
// AI CHAT
// ══════════════════════════════════════════════════════════════════════════════

function appendMessage(role, text, isHTML = false) {
  // Remove welcome if present
  const welcome = chatWindow.querySelector('.chat-welcome');
  if (welcome) welcome.remove();

  const wrap = document.createElement('div');
  wrap.className = `chat-msg ${role}`;

  const sender = document.createElement('p');
  sender.className = 'msg-sender';
  sender.textContent = role === 'user' ? 'You' : '🤖 Gemini';

  const bubble = document.createElement('div');
  bubble.className = 'msg-bubble';
  if (isHTML) bubble.innerHTML = `<p>${text}</p>`;
  else bubble.textContent = text;

  wrap.appendChild(sender);
  wrap.appendChild(bubble);
  chatWindow.appendChild(wrap);
  chatWindow.scrollTop = chatWindow.scrollHeight;
  return wrap;
}

function showTyping() {
  const wrap = document.createElement('div');
  wrap.className = 'chat-msg ai';
  wrap.id = 'typingIndicator';
  wrap.innerHTML = `<p class="msg-sender">🤖 Gemini</p><div class="msg-bubble" style="padding:8px 14px"><div class="typing-indicator"><div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div></div></div>`;
  chatWindow.appendChild(wrap);
  chatWindow.scrollTop = chatWindow.scrollHeight;
}

function removeTyping() {
  const t = $('typingIndicator');
  if (t) t.remove();
}

async function sendChat(userMsg) {
  if (!userMsg.trim()) return;

  appendMessage('user', userMsg);
  chatHistory.push({ role: 'user', text: userMsg });
  chatInput.value = '';
  chatInput.style.height = 'auto';

  showTyping();

  try {
    const historyContext = chatHistory.slice(-6).map(m => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.text}`).join('\n');
    const prompt = `You are Student Buddy, an AI study assistant. The user is currently viewing this webpage:

Title: ${pageContent.title || 'Unknown'}
URL: ${pageContent.url || ''}
Content excerpt:
---
${pageContent.text || '(No page content available)'}
---

Previous conversation:
${historyContext}

User's question: ${userMsg}

Answer concisely and helpfully. Use the page content when relevant. Format well with **bold** for emphasis.`;

    const reply = await callGemini(prompt);
    removeTyping();
    chatHistory.push({ role: 'ai', text: reply });
    appendMessage('ai', formatAIText(reply), true);
  } catch (err) {
    removeTyping();
    appendMessage('ai', `⚠️ ${err.message}`, false);
  }
}

sendBtn.addEventListener('click', () => sendChat(chatInput.value));

chatInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendChat(chatInput.value);
  }
});

// Auto-resize textarea
chatInput.addEventListener('input', () => {
  chatInput.style.height = 'auto';
  chatInput.style.height = Math.min(chatInput.scrollHeight, 100) + 'px';
});

// Quick chips
document.querySelectorAll('.chip').forEach(chip => {
  chip.addEventListener('click', () => sendChat(chip.dataset.prompt));
});

// ══════════════════════════════════════════════════════════════════════════════
// FLASHCARDS
// ══════════════════════════════════════════════════════════════════════════════

function renderFlashDeck() {
  flashDeck.innerHTML = '';

  if (flashcards.length === 0) {
    flashDeck.appendChild(flashEmpty);
    flashEmpty.classList.remove('hidden');
    startReviewBtn.style.display = 'none';
    clearDeckBtn.style.display = 'none';
    return;
  }

  flashEmpty.classList.add('hidden');
  startReviewBtn.style.display = '';
  clearDeckBtn.style.display = '';

  flashcards.forEach((card, idx) => {
    const item = document.createElement('div');
    item.className = 'flash-item';
    item.innerHTML = `
      <p class="flash-item-tag">Card ${idx + 1}</p>
      <p class="flash-item-q">Q: ${escapeHtml(card.q)}</p>
      <p class="flash-item-a">A: ${escapeHtml(card.a)}</p>
    `;
    flashDeck.appendChild(item);
  });
}

async function saveFlashcards() {
  await chrome.storage.local.set({ flashcards });
}

async function generateFlashcards(sourceText, label) {
  showLoading(`Generating flashcards from ${label}...`);
  try {
    const prompt = `Create exactly 5 high-quality flashcards from the following text. Return ONLY a JSON array in this exact format with no markdown, no code block, no explanation:
[{"q":"Question 1","a":"Answer 1"},{"q":"Question 2","a":"Answer 2"},...]

Text to create flashcards from:
---
${sourceText.slice(0, 6000)}
---`;

    const raw = await callGemini(prompt);

    // Parse JSON
    const jsonStr = raw.replace(/```json\n?/g,'').replace(/```\n?/g,'').trim();
    let newCards;
    try {
      newCards = JSON.parse(jsonStr);
    } catch {
      // Try to extract array
      const match = jsonStr.match(/\[[\s\S]*\]/);
      if (!match) throw new Error('Could not parse flashcards. Try again.');
      newCards = JSON.parse(match[0]);
    }

    if (!Array.isArray(newCards)) throw new Error('Invalid flashcard format.');

    // Merge new cards into deck
    flashcards.push(...newCards.filter(c => c.q && c.a));
    await saveFlashcards();
    renderFlashDeck();
  } catch (err) {
    alert(`Error: ${err.message}`);
  } finally {
    hideLoading();
  }
}

generateFromSelectionBtn.addEventListener('click', async () => {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => window.getSelection()?.toString().trim() || ''
    });
    const selection = results[0]?.result || '';

    if (!selection || selection.length < 10) {
      alert('Please select some text on the page first (at least a sentence).');
      return;
    }
    await generateFlashcards(selection, 'selection');
  } catch (err) {
    alert(`Could not get selection: ${err.message}`);
  }
});

generateFromPageBtn.addEventListener('click', async () => {
  if (!pageContent.text) {
    alert('Could not read page content. Make sure you are on a regular webpage.');
    return;
  }
  await generateFlashcards(pageContent.text, 'page');
});

clearDeckBtn.addEventListener('click', async () => {
  if (!confirm('Clear all flashcards?')) return;
  flashcards = [];
  await saveFlashcards();
  renderFlashDeck();
});

// ── Review Mode ───────────────────────────────────────────────────────────────

startReviewBtn.addEventListener('click', () => {
  reviewQueue = [...flashcards];
  reviewIndex = 0;
  reviewKnown = 0;
  isFlipped = false;

  flashDeck.classList.add('hidden');
  flashActions.classList.add('hidden');
  document.querySelector('.flash-generate-bar').classList.add('hidden');
  reviewMode.classList.remove('hidden');
  reviewDone.classList.add('hidden');
  reviewActions.classList.remove('hidden');

  showReviewCard();
});

exitReviewBtn.addEventListener('click', () => {
  reviewMode.classList.add('hidden');
  flashDeck.classList.remove('hidden');
  flashActions.classList.remove('hidden');
  document.querySelector('.flash-generate-bar').classList.remove('hidden');
});

function showReviewCard() {
  if (reviewIndex >= reviewQueue.length) {
    // Done!
    flipCard.classList.remove('flipped');
    reviewActions.classList.add('hidden');
    reviewDone.classList.remove('hidden');
    doneScore.textContent = `Score: ${reviewKnown} / ${reviewQueue.length} ✨`;
    return;
  }

  const card = reviewQueue[reviewIndex];
  isFlipped = false;
  flipCard.classList.remove('flipped');
  flipQuestion.textContent = card.q;
  flipAnswer.textContent = card.a;
  reviewCounter.textContent = `${reviewIndex + 1} / ${reviewQueue.length}`;
}

flipCard.addEventListener('click', () => {
  isFlipped = !isFlipped;
  flipCard.classList.toggle('flipped', isFlipped);
});

reviewKnow.addEventListener('click', () => {
  reviewKnown++;
  reviewIndex++;
  showReviewCard();
});

reviewAgain.addEventListener('click', () => {
  // Move card to end of queue for re-review
  const card = reviewQueue[reviewIndex];
  reviewQueue.push(card);
  reviewIndex++;
  showReviewCard();
});

restartReviewBtn.addEventListener('click', () => {
  reviewQueue = [...flashcards];
  reviewIndex = 0;
  reviewKnown = 0;
  reviewDone.classList.add('hidden');
  reviewActions.classList.remove('hidden');
  showReviewCard();
});

// ══════════════════════════════════════════════════════════════════════════════
// STATS
// ══════════════════════════════════════════════════════════════════════════════

async function loadStats() {
  const result = await chrome.storage.local.get(['studyStats', 'streak', 'dailyGoalMin']);
  const stats = result.studyStats || {};
  const streak = result.streak || { count: 0, lastDate: null };
  const goalMinutes = result.dailyGoalMin || 60;

  const today = getTodayKey();
  const todayStats = stats[today] || { total: 0, domains: {} };

  // Today's time
  const totalSec = todayStats.total || 0;
  todayTime.textContent = fmtSeconds(totalSec);

  // Goal ring
  const goalSec = goalMinutes * 60;
  const pct = Math.min(100, Math.round((totalSec / goalSec) * 100));
  const circumference = 201.06; // 2*π*32
  goalRing.style.strokeDashoffset = circumference - (circumference * pct / 100);
  goalPct.textContent = `${pct}%`;
  goalLabel.textContent = `Goal: ${goalMinutes} min`;

  // Add gradient defs to SVG
  const svg = goalRing.closest('svg');
  if (!svg.querySelector('defs')) {
    svg.insertAdjacentHTML('afterbegin', `
      <defs>
        <linearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#8b5cf6"/>
          <stop offset="100%" stop-color="#22d3ee"/>
        </linearGradient>
      </defs>`);
    goalRing.setAttribute('stroke', 'url(#ringGrad)');
  }

  // Streak
  streakCount.textContent = streak.count || 0;

  // Top domains
  const domains = todayStats.domains || {};
  const sortedDomains = Object.entries(domains).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const maxSec = sortedDomains[0]?.[1] || 1;

  if (sortedDomains.length === 0) {
    domainList.innerHTML = '<p class="empty-msg">No study activity yet today.</p>';
  } else {
    domainList.innerHTML = sortedDomains.map(([domain, secs]) => `
      <div class="domain-item">
        <span class="domain-name">🌐 ${escapeHtml(domain)}</span>
        <div class="domain-bar-wrap">
          <div class="domain-bar" style="width:${Math.round((secs/maxSec)*100)}%"></div>
        </div>
        <span class="domain-time">${fmtSeconds(secs)}</span>
      </div>
    `).join('');
  }

  // 7-day chart
  weekChart.innerHTML = '';
  weekLabels.innerHTML = '';

  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(d.toISOString().slice(0, 10));
  }

  const maxDay = Math.max(...days.map(d => stats[d]?.total || 0), 1);

  const dayNames = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

  days.forEach(day => {
    const sec = stats[day]?.total || 0;
    const heightPct = Math.round((sec / maxDay) * 100);
    const isToday = day === today;
    const dayName = dayNames[new Date(day).getDay()];

    const col = document.createElement('div');
    col.className = 'bar-col';
    col.innerHTML = `<div class="bar-fill${isToday ? ' today' : ''}" style="height:${Math.max(heightPct, 3)}%"></div>`;
    weekChart.appendChild(col);

    const label = document.createElement('div');
    label.className = `bar-day${isToday ? ' today-label' : ''}`;
    label.textContent = isToday ? 'Now' : dayName;
    weekLabels.appendChild(label);
  });
}

// ── Init ───────────────────────────────────────────────────────────────────────
init();
