<<<<<<< HEAD
# 🎓 Student Buddy — Chrome Extension

> Your AI-powered study companion. Ask questions about any webpage, create flashcards instantly, and track your daily study habits — all in one beautiful extension.

![Student Buddy](icons/icon128.png)

---

## ✨ Features

| Feature | Description |
|---------|-------------|
| 🤖 **AI Study Assistant** | Chat with Gemini about the current webpage. Get summaries, explanations, quiz questions, and more. |
| 🃏 **Flashcard Maker** | Select text on any page → Gemini generates Q&A flashcards. Review with a flip-card interface. |
| 📊 **Study Stats** | Tracks time spent on each website, shows a 7-day bar chart, streak counter, and daily goal progress ring. |

---

## 🚀 Installation

### Step 1 — Load the Extension

1. Open Chrome and go to `chrome://extensions`
2. Enable **Developer Mode** (toggle in top-right)
3. Click **Load unpacked**
4. Select the `student-buddy` folder

### Step 2 — Add Your Gemini API Key

1. Click the 🎓 Student Buddy icon in your toolbar
2. Click the ⚙️ settings button (top-right)
3. Paste your **Gemini API key** and click **Save Settings**

> 🔑 Get a **free** API key at [aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey)

---

## 🎮 How to Use

### AI Chat Tab 🤖
- Open any webpage (Wikipedia, docs, articles, etc.)
- Click Student Buddy → **AI Chat** tab
- Use quick chips (Summarize, Key Concepts, Quiz Me, Simplify) or type your own question
- Gemini answers based on the page content

### Flashcards Tab 🃏
- **From Selection**: Highlight text on any page → open extension → click **✨ From Selection**
- **From Page**: Click **📄 From Page** to generate from the full page content
- Gemini creates 5 Q&A flashcard pairs automatically
- Click **▶ Review Deck** to practice with flip animations
- Mark cards as **Got it** ✅ or **Again** 🔄

### Stats Tab 📊
- Automatically tracks time spent on each website
- Shows today's study time with a goal progress ring
- Lists top studied domains for the day
- 7-day bar chart showing your weekly study pattern
- Study streak counter (days in a row you've studied)
- Adjust your daily goal in ⚙️ Settings

---

## 📁 Project Structure

```
student-buddy/
├── manifest.json       # Chrome MV3 manifest
├── background.js       # Service worker (time tracking, alarms)
├── content.js          # Injected script (captures selected text)
├── popup/
│   ├── popup.html      # Extension popup UI
│   ├── popup.css       # Glassmorphism dark theme
│   └── popup.js        # All UI logic + Gemini API calls
└── icons/
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

---

## 🔒 Privacy

- Your **API key** is stored locally in Chrome's storage — never sent anywhere except directly to Google's Gemini API
- **Page content** is only sent to Gemini when you actively use a feature (chat or flashcard generation)
- **Study stats** are stored locally on your device only

---

## 🛠️ Tech Stack

- **Chrome Extension** Manifest V3
- **Vanilla JS + HTML + CSS** (no build step needed)
- **Gemini 1.5 Flash** API
- `chrome.storage.local` for data persistence
- `chrome.alarms` for periodic time tracking

---

*Built with ❤️ by Student Buddy*
=======
# STUDENT-BUDDY-
It is a google extension used to help the student to keep track of their study. This also helps in generating summary and flashcard which will help them in remembering concepts easily
>>>>>>> f81c2245d999d5329824c8abcd8e0f254fda3642
