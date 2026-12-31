# BriefReady — Requirement Clarity Engine

> **Turn messy client chats into quote-verified, sign-off-ready project briefs — with zero AI guesswork.**

**Repository:** [github.com/priyanka-codes-29/BriefReady](https://github.com/priyanka-codes-29/BriefReady)

---

## 🌟 What is BriefReady? 

Imagine your friend asks you to build a treehouse and says:
> *"Make it cool, cheap, and finish it fast!"*

You would have **no idea** what *"cool"*, *"cheap"*, or *"fast"* actually means! If you guess, you might build the wrong thing and waste time.

**BriefReady solves this exact problem for software developers and freelancers.**

You paste any messy message from a client (from WhatsApp, email, or call notes), and BriefReady sorts it into **3 simple boxes**:

1. **🟢 Confirmed** — Things the client *actually* asked for (with the **exact quote** from their message as proof!).
2. **🟡 Unclear** — Fuzzy words like *"modern"*, *"affordable"*, or *"ASAP"* that need a real answer.
3. **🔴 Missing** — Important things the client *forgot* to mention (like exact budget, deadline, or payment method).

Then, BriefReady writes **friendly, ranked questions** (`HIGH`, `MEDIUM`, `LOW`) you can copy and send straight back to the client. When the client replies, you paste their answer, and BriefReady automatically upgrades the brief from **`v1` → `v2`** and lets you download a clean **PDF Brief**.

---

## 🚀 Why BriefReady Stands Out (For Judges)

Most AI tools read a short prompt and *make up* answers (hallucinations). **BriefReady is built differently:**

* **🛡️ Quote-Grounding Guardrail:** Every *Confirmed* requirement must pass a **verbatim substring check** against the original client text. If the AI can't prove it with an exact quote, BriefReady automatically downgrades it to *To be confirmed* (`TBC`).
* **🔎 Interactive Proof Highlighting:** On Step 2, hovering over any requirement on the right **lights up the exact quote** inside the locked original message on the left.
* **🔄 Iterative Client Reply Loop:** Paste a client's reply to re-analyze, track revision history (`v1` → `v2`), and watch the **Brief Completeness** bar climb as gaps get filled.
* **📄 Sign-Off Ready Exports:** Export a polished **PDF Brief**, copy **Markdown**, or download the structured **JSON Schema** in one click.
* **☁️ Firebase Firestore Cloud Save:** Analyzed briefs and revisions sync to **Cloud Firestore** (`briefs` collection) when configured, with an in-memory/fallback demo mode if offline.
* **⚡ Never Breaks During Demos:** Powered by **Gemini AI + FastAPI** with a built-in **Verified Fallback** engine so the app still works even if the backend is offline or rate-limited.

---

## 🔑 About the Gemini API Key (Safe Setup — Never Shared!)

> **Security Note:** The actual secret API key is **never** uploaded to GitHub. It is stored only locally inside `backend/.env`, which is protected by `.gitignore`.

* **Where the key comes from:** Generated free from **Google AI Studio** (`aistudio.google.com`).
* **Where it goes:** Inside `backend/.env` as `GEMINI_API_KEY=your_key_here` (use `backend/.env.example` as the template).
* **What it is capable of in BriefReady:**
  * Reads messy, unstructured client messages from WhatsApp, email, or call notes.
  * Extracts structured JSON into **Confirmed**, **Unclear**, **Missing**, **Prioritized Questions**, and **Deliverables**.
  * Pulls **exact verbatim quotes** so BriefReady's Quote-Grounding Guardrail can double-check every claim.
  * Re-analyzes updated conversations when a client replies, upgrading the brief from **`v1` → `v2`**.
* **Tests we ran with it:**
  * **Clothing Business Website** — Verified vague terms (*"affordable"*, *"ready soon"*) were flagged as `Unclear` and missing budget/payment details were caught.
  * **Modern Portfolio & Blog** — Tested iterative reply loop (`v1 → v2`) to confirm new budget and timeline details moved into `Confirmed` with exact quotes.
  * **Local Tutors MVP App** — Verified structured JSON extraction, priority ranking (`HIGH`/`MEDIUM`/`LOW`), and PDF/Markdown/JSON export.
  * **Firebase Firestore Sync** — Verified client-side Firestore integration and fallback behavior during local testing.

---

## 🗺️ How the App Works (4 Simple Steps)

| Step | Name | What You Do |
| :--- | :--- | :--- |
| **1** | **Paste & Scan** | Paste a client message (or click a 1-click **Sample Brief**) and hit **Analyze Request**. |
| **2** | **Review & Quotes** | Check *Confirmed*, *Unclear*, and *Missing* items. Hover to verify exact quotes, edit inline, or move items between boxes. |
| **3** | **Questions & Loop** | Copy prioritized questions for WhatsApp/Email. Paste the client's reply to upgrade the brief (`v1 → v2`). |
| **4** | **Export Brief** | Check off deliverables and download your **PDF**, **Markdown**, or **JSON** specification. |

---

## 🛠️ Tech Stack

* **Frontend:** HTML5, Tailwind CSS, Vanilla JavaScript (`index.html`, `app.js`, `styles.css`, `tailwind.config.js`), `jsPDF`
* **Backend:** Python, **FastAPI**, Uvicorn, Pydantic (structured JSON validation), ReportLab
* **AI:** **Google Gemini API** (called safely through the FastAPI backend so secret keys stay hidden)
* **Database:** **Firebase Firestore** (with local/in-memory fallback for offline demos)

---

## 📂 Project Structure

```text
BriefReady/
├── index.html          # Main app interface + Firebase Firestore connection
├── app.js              # Core logic, quote-grounding guardrail & exports
├── styles.css          # Custom styles, quote highlights & print layout
├── tailwind.config.js  # Brand theme colors & typography
├── backend/
│   ├── main.py         # FastAPI server + Gemini structured extraction + PDF export
│   ├── requirements.txt# Python dependencies
│   └── .env.example    # Safe template for environment variables
├── .gitignore          # Protects secret .env and key files
└── README.md           # You are reading this!
```

---

## ▶️ How to Run Locally (Takes 2 Minutes!)

### 1. Start the Backend (FastAPI)
Open a terminal inside the `backend` folder and run:

```bash
pip install -r requirements.txt
copy .env.example .env
```
*(On Mac/Linux, use `cp .env.example .env` instead of `copy`.)*

Open `backend/.env` and paste your Gemini API key:
```env
GEMINI_API_KEY=your_gemini_api_key_here
```

Then start the server:
```bash
uvicorn main:app --reload --port 8000
```
Check that it's running by opening **`http://localhost:8000/health`** (you should see `{"ok": true, ...}`).

### 2. Start the Frontend
Open a second terminal inside the main `BriefReady` folder and run:

```bash
python -m http.server 5500
```
Then open **`http://127.0.0.1:5500/index.html`** in Chrome *(or simply use VS Code **Live Server**)*.

### 3. Try the 30-Second Judge Demo!
1. Click any **Sample Brief** (for example, **Clothing Store**).
2. Click **Analyze Request**.
3. On **Step 2**, hover over a **Confirmed** item to watch its exact quote highlight on the left.
4. Go to **Step 3**, click **Load Sample Client Reply**, and click **Re-Analyze & Update Brief** to watch **`v1 → v2`**.
5. Go to **Step 4** and click **Download PDF Brief**.

---



*Built with care for clarity, honesty, and stress-free software development.*