// ==================== STATE ====================
const SAMPLES = {
  clothing: {
    title: "Clothing Business Website",
    text: "I want a website for my clothing business. Customers should be able to browse products and purchase them online. It should be affordable and ready soon.",
    sampleReply: "Budget is 40k-50k INR, MVP launch in 4 weeks, content ready by Day 5, UPI and cards only (no COD), simple admin dashboard to add/edit stock, courier shipping plus store pickup."
  },
  portfolio: {
    title: "Modern Portfolio & Blog",
    text: "Hey need a modern clean portfolio website ASAP with a contact form and blog where I can post updates easily.",
    sampleReply: "Budget is around 15k INR. Need it live in 2 weeks. I will provide all photos and bio text. Contact form should email me directly. Simple markdown blog editor is fine."
  },
  tutor: {
    title: "Local Tutors MVP App",
    text: "Build a simple mobile-friendly app for local tutors to manage bookings and payments. Launch next month.",
    sampleReply: "Fixed budget of 80k INR. Launch in 5 weeks. Razorpay for UPI and cards. Tutors need calendar availability and automated WhatsApp/email reminders."
  }
};

const API_BASE =
  window.location.hostname === "127.0.0.1" || window.location.hostname === "localhost"
    ? "http://localhost:8000"
    : "";

let state = {
  step: 1,
  title: "Clothing Business Website",
  revision: 1,
  turns: [],
  confirmed: [],
  unclear: [],
  missing: [],
  questions: [],
  deliverables: [],
  revisionLog: [],
  guardrail: { verified: 0, total: 0, downgraded: 0, mode: "Verified Fallback" }
};

// ==================== AUTH & IN-MEMORY HISTORY ====================
let authMode = "login";
let currentUser = null;
const userAccounts = {};
const userHistory = {};

function openAuthModal(mode = "login") {
  if (currentUser) {
    toggleHistoryDrawer();
    return;
  }
  switchAuthMode(mode);
  const errEl = document.getElementById("authErrorMsg");
  if (errEl) errEl.classList.add("hidden");
  const modal = document.getElementById("authModal");
  if (modal) modal.classList.remove("hidden");
}

function closeAuthModal() {
  const modal = document.getElementById("authModal");
  if (modal) modal.classList.add("hidden");
}

function switchAuthMode(mode) {
  authMode = mode;
  const isSignup = mode === "signup";
  document.getElementById("authModalTitle").textContent = isSignup ? "Create your BriefReady account" : "Sign in to BriefReady";
  document.getElementById("authSubmitBtn").textContent = isSignup ? "Create Account" : "Sign In";
  document.getElementById("authNameField").classList.toggle("hidden", !isSignup);
  document.getElementById("tabLogin").className = !isSignup
    ? "py-1.5 rounded-lg text-xs font-semibold bg-slateTeal text-white transition"
    : "py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slateTeal transition";
  document.getElementById("tabSignup").className = isSignup
    ? "py-1.5 rounded-lg text-xs font-semibold bg-slateTeal text-white transition"
    : "py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slateTeal transition";
  document.getElementById("authErrorMsg").classList.add("hidden");
}

function handleAuthSubmit(e) {
  e.preventDefault();
  const email = document.getElementById("authEmailInput").value.trim().toLowerCase();
  const password = document.getElementById("authPasswordInput").value;
  const name = document.getElementById("authNameInput").value.trim() || email.split("@")[0];
  const errEl = document.getElementById("authErrorMsg");

  if (!email || password.length < 6) {
    errEl.textContent = "Please enter a valid email and a password of at least 6 characters.";
    errEl.classList.remove("hidden");
    return;
  }

  if (authMode === "signup") {
    if (userAccounts[email]) {
      errEl.textContent = "An account with this email already exists. Please sign in instead.";
      errEl.classList.remove("hidden");
      return;
    }
    userAccounts[email] = { name, password };
    userHistory[email] = userHistory[email] || [];
  } else {
    if (!userAccounts[email]) {
      userAccounts[email] = { name, password };
      userHistory[email] = userHistory[email] || [];
    } else if (userAccounts[email].password !== password) {
      errEl.textContent = "Incorrect password. Please try again.";
      errEl.classList.remove("hidden");
      return;
    }
  }

  currentUser = { name: userAccounts[email].name, email };
  document.getElementById("authNavLabel").textContent = currentUser.name;
  document.getElementById("historyBtn").classList.remove("hidden");
  document.getElementById("historyUserEmail").textContent = currentUser.email;
  document.getElementById("authPasswordInput").value = "";
  closeAuthModal();
  saveCurrentBriefToHistory();
  showToast(`Welcome, ${currentUser.name}! Your briefs will be saved to My History.`);
}

function logoutUser() {
  currentUser = null;
  document.getElementById("authNavLabel").textContent = "Sign In";
  document.getElementById("historyBtn").classList.add("hidden");
  document.getElementById("historyDrawer").classList.add("hidden");
  showToast("Signed out.");
}

function saveCurrentBriefToHistory() {
  if (state.turns.length === 0) return;

  const snapshot = JSON.parse(JSON.stringify(state));
  snapshot.savedAt = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  snapshot.userEmail = currentUser ? currentUser.email : "guest";

  if (window.BriefReadyFirestore && typeof window.BriefReadyFirestore.saveBrief === "function") {
    window.BriefReadyFirestore.saveBrief(snapshot).catch((err) => {
      console.warn("Firestore save skipped:", err);
    });
  }

  if (!currentUser) return;
  const list = userHistory[currentUser.email] || (userHistory[currentUser.email] = []);
  const existingIdx = list.findIndex((item) => item.title === snapshot.title && item.revision === snapshot.revision);
  if (existingIdx !== -1) list[existingIdx] = snapshot;
  else list.unshift(snapshot);
  if (list.length > 20) list.pop();
}

function toggleHistoryDrawer() {
  if (!currentUser) {
    openAuthModal("login");
    return;
  }
  const drawer = document.getElementById("historyDrawer");
  drawer.classList.toggle("hidden");
  if (!drawer.classList.contains("hidden")) renderHistoryList();
}

function renderHistoryList() {
  const container = document.getElementById("historyList");
  const list = (currentUser && userHistory[currentUser.email]) || [];
  if (list.length === 0) {
    container.innerHTML = `<p class="text-xs text-slate-400 italic">No saved briefs yet. Analyze a request to store it here.</p>`;
    return;
  }
  container.innerHTML = list.map((item, idx) => `
    <button onclick="loadHistoryItem(${idx})" class="w-full text-left rounded-xl border border-sandBorder bg-warmSand/40 hover:bg-warmSand p-3 transition">
      <div class="flex items-center justify-between gap-2">
        <span class="text-xs font-bold text-slateTeal truncate">${escapeHtml(item.title)}</span>
        <span class="px-1.5 py-0.5 rounded bg-slateTeal text-white text-[10px] font-bold shrink-0">v${item.revision}</span>
      </div>
      <div class="mt-1 flex items-center justify-between text-[11px] text-slate-500">
        <span>${item.confirmed.length} Confirmed • ${item.missing.length} Missing</span>
        <span>${escapeHtml(item.savedAt || "")}</span>
      </div>
    </button>
  `).join("");
}

function loadHistoryItem(idx) {
  const list = (currentUser && userHistory[currentUser.email]) || [];
  if (!list[idx]) return;
  state = JSON.parse(JSON.stringify(list[idx]));
  document.getElementById("historyDrawer").classList.add("hidden");
  goToStep(2);
  showToast(`Loaded "${state.title}" (v${state.revision})`);
}

// ==================== NAVIGATION ====================
function goToStep(stepNum) {
  if (stepNum > 1 && state.turns.length === 0) {
    showToast("Please analyze a request first.");
    return;
  }
  state.step = stepNum;
  updateStepUI();
  if (stepNum >= 2) renderWorkspace();
}

function updateStepUI() {
  [1, 2, 3, 4].forEach((n) => {
    const panel = document.getElementById(`step${n}Panel`);
    if (panel) panel.classList.toggle("hidden", state.step !== n);
    const btn = document.getElementById(`stepBtn${n}`);
    if (btn) {
      btn.className = state.step === n
        ? "step-btn px-3 py-1.5 rounded-lg text-xs font-semibold bg-slateTeal text-white shadow-sm transition-all"
        : "step-btn px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slateTeal transition-all";
    }
    const sub = document.getElementById(`subTab${n}`);
    if (sub) {
      sub.className = state.step === n
        ? "px-3 py-1.5 rounded-lg text-xs font-semibold border border-slateTeal bg-slateTeal text-white transition"
        : "px-3 py-1.5 rounded-lg text-xs font-semibold border border-sandBorder bg-white text-slateTeal hover:bg-warmSand transition";
    }
  });
  const header = document.getElementById("workspaceHeader");
  if (header) header.classList.toggle("hidden", state.step === 1);
}

function toggleSampleMenu() {
  const menu = document.getElementById("sampleMenu");
  if (menu) menu.classList.toggle("hidden");
}

window.addEventListener("click", (e) => {
  if (!e.target.closest('button[onclick="toggleSampleMenu()"]') && !e.target.closest("#sampleMenu")) {
    const menu = document.getElementById("sampleMenu");
    if (menu) menu.classList.add("hidden");
  }
});

function loadSample(key) {
  const s = SAMPLES[key];
  if (!s) return;
  const titleEl = document.getElementById("projectTitleInput");
  const inputEl = document.getElementById("rawRequestInput");
  if (titleEl) titleEl.value = s.title;
  if (inputEl) inputEl.value = s.text;
  const menu = document.getElementById("sampleMenu");
  if (menu) menu.classList.add("hidden");
  goToStep(1);
  showToast(`Loaded sample: ${s.title}`);
}

function loadSampleReply() {
  const title = state.title.toLowerCase();
  const replyEl = document.getElementById("clientReplyInput");
  if (!replyEl) return;
  if (title.includes("portfolio")) replyEl.value = SAMPLES.portfolio.sampleReply;
  else if (title.includes("tutor")) replyEl.value = SAMPLES.tutor.sampleReply;
  else replyEl.value = SAMPLES.clothing.sampleReply;
  showToast("Sample client reply loaded.");
}

function showToast(msg) {
  const t = document.getElementById("toast");
  if (!t) return;
  t.textContent = msg;
  t.classList.remove("hidden");
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => t.classList.add("hidden"), 2800);
}

// ==================== FASTAPI BACKEND + FALLBACK ENGINE ====================
async function callGeminiStructured(fullText) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(`${API_BASE}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullText,
        title: state.title,
        revision: state.revision
      }),
      signal: controller.signal
    });
    if (!res.ok) throw new Error(`FastAPI ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function deterministicAnalyze(fullText) {
  const lower = fullText.toLowerCase();
  const confirmed = [];
  const unclear = [];
  const missing = [];
  const questions = [];
  const deliverables = [];

  const findQuote = (regex) => {
    const m = fullText.match(regex);
    return m ? m[0] : "";
  };

  if (/clothing business|website/i.test(fullText)) {
    confirmed.push({ text: "Clothing business website", source_quote: findQuote(/website for my clothing business/i) || findQuote(/website/i) });
    deliverables.push("Responsive business website frontend");
  }
  if (/browse products/i.test(fullText)) {
    confirmed.push({ text: "Product catalog & browsing", source_quote: findQuote(/browse products/i) });
    deliverables.push("Product listing & category pages");
  }
  if (/purchase them online|online/i.test(fullText)) {
    confirmed.push({ text: "Online purchasing & checkout flow", source_quote: findQuote(/purchase them online/i) });
    deliverables.push("Shopping cart & online checkout");
  }
  if (/portfolio/i.test(fullText)) {
    confirmed.push({ text: "Portfolio website", source_quote: findQuote(/portfolio website/i) || findQuote(/portfolio/i) });
    deliverables.push("Portfolio showcase grid");
  }
  if (/contact form/i.test(fullText)) {
    confirmed.push({ text: "Contact form", source_quote: findQuote(/contact form/i) });
    deliverables.push("Contact form with validation");
  }
  if (/blog/i.test(fullText)) {
    confirmed.push({ text: "Blog / updates section", source_quote: findQuote(/blog where I can post updates easily/i) || findQuote(/blog/i) });
    deliverables.push("Blog CMS / post editor");
  }
  if (/local tutors|bookings/i.test(fullText)) {
    confirmed.push({ text: "Tutor booking management app", source_quote: findQuote(/local tutors to manage bookings and payments/i) || findQuote(/bookings/i) });
    deliverables.push("Tutor booking & schedule module");
  }

  const hasBudget = /40k|50k|15k|80k|25k|30k|inr|usd|\$|₹|budget of|budget is/i.test(fullText);
  const hasTimeline = /\d+\s*weeks?|\d+\s*days?|day 5|in 2 weeks|in 3 weeks|in 4 weeks|in 5 weeks/i.test(fullText);
  const hasPayments = /upi|cards|razorpay|stripe|cod|no cod/i.test(fullText);
  const hasAdmin = /admin dashboard|add\/edit stock|cms|calendar/i.test(fullText);
  const hasFulfillment = /courier|shipping|store pickup/i.test(fullText);
  const hasContent = /content ready|provide all photos|bio text|share photos/i.test(fullText);

  if (hasBudget) {
    confirmed.push({ text: "Confirmed project budget ceiling", source_quote: findQuote(/Budget is [^.,\n]+|Fixed budget of [^.,\n]+/i) || findQuote(/\d+k[-–]?\d*k\s*INR/i) });
  }
  if (hasTimeline) {
    confirmed.push({ text: "Confirmed launch timeline", source_quote: findQuote(/MVP launch in \d+\s*weeks?|live in \d+\s*weeks?|Launch in \d+\s*weeks?/i) || findQuote(/\d+\s*weeks?/i) });
  }
  if (hasPayments) {
    confirmed.push({ text: "Payment methods specified", source_quote: findQuote(/UPI and cards[^.,\n]*|Razorpay[^.,\n]*/i) });
    deliverables.push("Payment gateway integration");
  }
  if (hasAdmin) {
    confirmed.push({ text: "Admin / inventory management", source_quote: findQuote(/simple admin dashboard to add\/edit stock|calendar availability/i) });
    deliverables.push("Admin dashboard for stock/management");
  }
  if (hasFulfillment) {
    confirmed.push({ text: "Order fulfillment & shipping rules", source_quote: findQuote(/courier shipping plus store pickup/i) });
    deliverables.push("Shipping & pickup checkout options");
  }
  if (hasContent) {
    confirmed.push({ text: "Content ownership confirmed", source_quote: findQuote(/content ready by Day \d+|provide all photos and bio text/i) });
  }

  const vagueTerms = [
    { re: /affordable/i, label: "Vague budget wording ('affordable')" },
    { re: /ready soon|\bsoon\b/i, label: "Vague timeline wording ('soon')" },
    { re: /modern/i, label: "Subjective design wording ('modern')" },
    { re: /clean/i, label: "Subjective design wording ('clean')" },
    { re: /ASAP/i, label: "Urgent but undated deadline ('ASAP')" },
    { re: /simple/i, label: "Vague scope wording ('simple')" },
    { re: /easily/i, label: "Undefined UX expectation ('easily')" },
    { re: /next month/i, label: "Imprecise target date ('next month')" }
  ];
  vagueTerms.forEach((v) => {
    const q = findQuote(v.re);
    if (q) {
      if (v.re.test("affordable") && hasBudget) return;
      if ((v.re.test("ready soon") || v.re.test("ASAP") || v.re.test("next month")) && hasTimeline) return;
      unclear.push({ text: v.label, source_quote: q });
    }
  });

  if (!hasBudget) missing.push({ text: "Exact project budget & payment milestones" });
  if (!hasTimeline) missing.push({ text: "Specific launch date / milestone deadlines" });
  if (!hasPayments && /purchase|payments|buy/i.test(lower)) missing.push({ text: "Payment gateway & methods (UPI, cards, COD)" });
  if (!hasAdmin) missing.push({ text: "Admin dashboard / self-editing requirements" });
  if (!hasContent) missing.push({ text: "Content ownership (copy, images, product catalog)" });
  if (!hasFulfillment && /clothing|purchase/i.test(lower)) missing.push({ text: "Delivery / shipping vs. store pickup rules" });
  missing.push({ text: "Hosting / domain ownership & definition of done" });

  if (!hasBudget) questions.push({ priority: "HIGH", question: "What is your expected project budget ceiling and milestone split?", reason: "Determines scope, custom design vs. template, and payment gateway choice." });
  if (!hasTimeline) questions.push({ priority: "HIGH", question: "What is your target launch date?", reason: "Replaces vague timelines like 'soon' or 'ASAP' to prevent missed expectations." });
  if (!hasPayments && /purchase|payments|buy/i.test(lower)) questions.push({ priority: "HIGH", question: "Which payment methods are required (UPI, cards, COD)?", reason: "Directly impacts checkout flow and third-party gateway setup." });
  if (!hasAdmin) questions.push({ priority: "MEDIUM", question: "Do you need an admin dashboard to add/edit products or content yourself?", reason: "Adds backend CRUD & authentication scope." });
  if (!hasFulfillment && /clothing|purchase/i.test(lower)) questions.push({ priority: "MEDIUM", question: "Will orders use courier shipping, local store pickup, or both?", reason: "Affects checkout address fields and tax/shipping calculations." });
  if (!hasContent) questions.push({ priority: "LOW", question: "Who will provide the final copy, photos, and product details, and by when?", reason: "Late content is the #1 blocker for launch timelines." });

  if (deliverables.length === 0) {
    deliverables.push("Core responsive UI & layout", "Requirements review & client sign-off");
  }

  return { confirmed, unclear, missing, questions, deliverables };
}

function verifyQuotes(rawResult, fullText, modeLabel) {
  const normalizedFull = fullText.toLowerCase().replace(/\s+/g, " ");
  let verified = 0;
  let total = 0;
  let downgraded = 0;

  const finalConfirmed = [];
  const finalUnclear = [...(rawResult.unclear || [])];

  (rawResult.confirmed || []).forEach((item) => {
    total++;
    const q = (item.source_quote || "").trim();
    const normalizedQ = q.toLowerCase().replace(/\s+/g, " ");
    if (q && normalizedFull.includes(normalizedQ)) {
      verified++;
      finalConfirmed.push({ id: uid(), text: item.text, source_quote: q, status: "confirmed" });
    } else {
      downgraded++;
      finalUnclear.push({
        id: uid(),
        text: `[Downgraded — unverified quote] ${item.text}`,
        source_quote: q || "(no verbatim match)",
        status: "tbc"
      });
    }
  });

  state.confirmed = finalConfirmed;
  state.unclear = finalUnclear.map((item) => ({
    id: item.id || uid(),
    text: item.text,
    source_quote: item.source_quote || "",
    status: "tbc"
  }));
  state.missing = (rawResult.missing || []).map((item) => ({
    id: uid(),
    text: item.text,
    status: "tbc"
  }));
  state.questions = (rawResult.questions || []).map((q) => ({
    id: uid(),
    priority: (q.priority || "MEDIUM").toUpperCase(),
    question: q.question,
    reason: q.reason || "Clarifies project scope."
  }));
  state.deliverables = (rawResult.deliverables || []).map((d) => ({
    id: uid(),
    text: typeof d === "string" ? d : d.text,
    done: typeof d === "object" ? Boolean(d.done) : false
  }));
  state.guardrail = { verified, total, downgraded, mode: modeLabel };
}

function uid() {
  return Math.random().toString(36).slice(2, 9);
}

// ==================== ACTIONS ====================
async function runAnalysis() {
  const rawText = document.getElementById("rawRequestInput").value.trim();
  if (!rawText) {
    showToast("Please paste a client request or choose a sample first.");
    return;
  }
  state.title = document.getElementById("projectTitleInput").value.trim() || "Untitled Project Brief";
  state.revision = 1;
  state.turns = [{ label: "Original Request", text: rawText }];
  state.revisionLog = [{ rev: "v1", note: "Initial request scanned & quote-verified." }];

  document.getElementById("loadingOverlay").classList.remove("hidden");
  try {
    const aiResult = await callGeminiStructured(rawText);
    verifyQuotes(aiResult, rawText, "Gemini API");
  } catch (e) {
    const fallback = deterministicAnalyze(rawText);
    verifyQuotes(fallback, rawText, "Verified Fallback");
  } finally {
    document.getElementById("loadingOverlay").classList.add("hidden");
  }

  saveCurrentBriefToHistory();
  goToStep(2);
  showToast(`Brief generated (${state.guardrail.mode})!`);
}

async function submitClientReply() {
  const reply = document.getElementById("clientReplyInput").value.trim();
  if (!reply) {
    showToast("Paste a client reply first.");
    return;
  }
  state.revision += 1;
  state.turns.push({ label: `Client Reply #${state.revision - 1}`, text: reply });
  const fullText = state.turns.map((t) => t.text).join("\n\n");

  document.getElementById("loadingOverlay").classList.remove("hidden");
  try {
    const aiResult = await callGeminiStructured(fullText);
    verifyQuotes(aiResult, fullText, "Gemini API");
  } catch (e) {
    const fallback = deterministicAnalyze(fullText);
    verifyQuotes(fallback, fullText, "Verified Fallback");
  } finally {
    document.getElementById("loadingOverlay").classList.add("hidden");
  }

  state.revisionLog.unshift({ rev: `v${state.revision}`, note: `Re-analyzed with Client Reply #${state.revision - 1}.` });
  document.getElementById("clientReplyInput").value = "";
  saveCurrentBriefToHistory();
  renderWorkspace();
  showToast(`Updated to revision v${state.revision}!`);
}

// ==================== RENDERING ====================
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderWorkspace() {
  document.getElementById("wsProjectTitle").textContent = state.title;
  document.getElementById("revisionBadge").textContent = `v${state.revision}`;
  const g = state.guardrail;
  document.getElementById("guardrailText").textContent =
    `${g.verified}/${g.total} quotes verified verbatim • ${g.downgraded} downgraded (${g.mode})`;

  const cLen = state.confirmed.length;
  const uLen = state.unclear.length;
  const mLen = state.missing.length;
  const totalItems = Math.max(1, cLen + uLen + mLen);
  const pct = Math.round((cLen / totalItems) * 100);
  document.getElementById("completenessPct").textContent = `${pct}%`;
  document.getElementById("barConfirmed").style.width = `${(cLen / totalItems) * 100}%`;
  document.getElementById("barUnclear").style.width = `${(uLen / totalItems) * 100}%`;
  document.getElementById("barMissing").style.width = `${(mLen / totalItems) * 100}%`;
  document.getElementById("countConfirmedLabel").textContent = `${cLen} Confirmed`;
  document.getElementById("countUnclearLabel").textContent = `${uLen} Unclear`;
  document.getElementById("countMissingLabel").textContent = `${mLen} Missing`;

  document.getElementById("badgeConfirmedCount").textContent = cLen;
  document.getElementById("badgeUnclearCount").textContent = uLen;
  document.getElementById("badgeMissingCount").textContent = mLen;

  renderOriginalTurns("");
  renderBuckets();
  renderQuestions();
  renderDeliverables();
  renderPdfPreview();
}

function renderOriginalTurns(highlightQuote, type) {
  const container = document.getElementById("originalTextContainer");
  const cls = type === "confirmed" ? "quote-highlight-confirmed" : "quote-highlight";
  container.innerHTML = state.turns.map((turn, idx) => {
    let htmlText = escapeHtml(turn.text);
    if (highlightQuote && highlightQuote.length > 1) {
      const safeQ = highlightQuote.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const re = new RegExp(`(${safeQ})`, "gi");
      htmlText = htmlText.replace(re, `<mark class="${cls}">$1</mark>`);
    }
    const badgeColor = idx === 0 ? "bg-slateTeal text-white" : "bg-sageMint/15 text-sageMint";
    return `
      <div class="rounded-xl border border-sandBorder bg-warmSand/50 p-3.5">
        <div class="inline-flex px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider mb-2 ${badgeColor}">
          ${escapeHtml(turn.label)}
        </div>
        <p class="text-sm text-slateTeal leading-relaxed whitespace-pre-wrap">${htmlText}</p>
      </div>
    `;
  }).join("");
}

function renderBuckets() {
  const cList = document.getElementById("confirmedList");
  cList.innerHTML = state.confirmed.length === 0
    ? `<p class="text-xs text-slate-400 italic">No confirmed items yet.</p>`
    : state.confirmed.map((item) => `
      <div data-quote="${escapeHtml(item.source_quote || "")}" onmouseenter="renderOriginalTurns(this.dataset.quote, 'confirmed')" onmouseleave="renderOriginalTurns('')"
           class="group rounded-xl border border-sageMint/25 bg-sageMint/5 p-3 hover:border-sageMint transition cursor-pointer">
        <div class="flex items-start justify-between gap-2">
          <div class="flex-1">
            <p class="text-sm font-semibold text-slateTeal" contenteditable="true" onblur="editItem('confirmed','${item.id}', this.innerText)">${escapeHtml(item.text)}</p>
            ${item.source_quote ? `<p class="mt-1 text-xs text-sageMint italic">“${escapeHtml(item.source_quote)}”</p>` : ""}
          </div>
          <div class="flex items-center gap-1 shrink-0">
            <button onclick="moveItem('confirmed','unclear','${item.id}')" class="px-2 py-1 rounded text-[10px] font-semibold bg-white border border-sandBorder text-amberWarm hover:bg-amber-50">TBC</button>
            <button onclick="deleteItem('confirmed','${item.id}')" class="px-1.5 py-1 rounded text-xs text-slate-400 hover:text-terracotta">✕</button>
          </div>
        </div>
      </div>
    `).join("");

  const uList = document.getElementById("unclearList");
  uList.innerHTML = state.unclear.length === 0
    ? `<p class="text-xs text-slate-400 italic">No unclear items flagged.</p>`
    : state.unclear.map((item) => `
      <div data-quote="${escapeHtml(item.source_quote || "")}" onmouseenter="renderOriginalTurns(this.dataset.quote, 'unclear')" onmouseleave="renderOriginalTurns('')"
           class="group rounded-xl border border-amber-200 bg-amber-50/70 p-3 hover:border-amber-400 transition cursor-pointer">
        <div class="flex items-start justify-between gap-2">
          <div class="flex-1">
            <span class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-200 text-amber-900 mb-0.5 inline-block">To be confirmed</span>
            <p class="text-sm font-semibold text-slateTeal" contenteditable="true" onblur="editItem('unclear','${item.id}', this.innerText)">${escapeHtml(item.text)}</p>
            ${item.source_quote ? `<p class="mt-1 text-xs text-amber-800 italic">“${escapeHtml(item.source_quote)}”</p>` : ""}
          </div>
          <div class="flex items-center gap-1 shrink-0">
            <button onclick="moveItem('unclear','confirmed','${item.id}')" class="px-2 py-1 rounded text-[10px] font-semibold bg-white border border-sandBorder text-sageMint hover:bg-sageMint/10">Confirm</button>
            <button onclick="deleteItem('unclear','${item.id}')" class="px-1.5 py-1 rounded text-xs text-slate-400 hover:text-terracotta">✕</button>
          </div>
        </div>
      </div>
    `).join("");

  const mList = document.getElementById("missingList");
  mList.innerHTML = state.missing.length === 0
    ? `<p class="text-xs text-slate-400 italic">All critical details addressed!</p>`
    : state.missing.map((item) => `
      <div class="rounded-xl border border-terracotta/25 bg-terracotta/5 p-3">
        <div class="flex items-start justify-between gap-2">
          <div class="flex-1">
            <span class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-terracotta/15 text-terracotta mb-0.5 inline-block">Missing • TBC</span>
            <p class="text-sm font-semibold text-slateTeal" contenteditable="true" onblur="editItem('missing','${item.id}', this.innerText)">${escapeHtml(item.text)}</p>
          </div>
          <div class="flex items-center gap-1 shrink-0">
            <button onclick="moveItem('missing','confirmed','${item.id}')" class="px-2 py-1 rounded text-[10px] font-semibold bg-white border border-sandBorder text-sageMint hover:bg-sageMint/10">Confirm</button>
            <button onclick="deleteItem('missing','${item.id}')" class="px-1.5 py-1 rounded text-xs text-slate-400 hover:text-terracotta">✕</button>
          </div>
        </div>
      </div>
    `).join("");
}

function editItem(bucket, id, newText) {
  const target = state[bucket].find((x) => x.id === id);
  if (target) {
    target.text = newText.trim();
    renderPdfPreview();
  }
}

function deleteItem(bucket, id) {
  state[bucket] = state[bucket].filter((x) => x.id !== id);
  renderWorkspace();
}

function moveItem(from, to, id) {
  const idx = state[from].findIndex((x) => x.id === id);
  if (idx === -1) return;
  const [item] = state[from].splice(idx, 1);
  item.status = to === "confirmed" ? "confirmed" : "tbc";
  state[to].push(item);
  renderWorkspace();
}

function addManualItem(bucket) {
  state[bucket].push({
    id: uid(),
    text: "New requirement (click to edit)",
    source_quote: bucket === "missing" ? "" : "(added manually by reviewer)",
    status: bucket === "confirmed" ? "confirmed" : "tbc"
  });
  renderWorkspace();
}

function renderQuestions() {
  const qList = document.getElementById("questionsList");
  qList.innerHTML = state.questions.length === 0
    ? `<p class="text-xs text-slate-400 italic">No open questions—looks good!</p>`
    : state.questions.map((q, i) => {
      const pClass = q.priority === "HIGH"
        ? "bg-terracotta/15 text-terracotta"
        : q.priority === "MEDIUM"
          ? "bg-amber-100 text-amber-800"
          : "bg-sageMint/15 text-sageMint";
      return `
        <div class="rounded-xl border border-sandBorder bg-warmSand/40 p-3.5">
          <div class="flex items-start gap-2.5">
            <span class="px-2 py-0.5 rounded text-[10px] font-bold shrink-0 mt-0.5 ${pClass}">${q.priority}</span>
            <div class="flex-1">
              <p class="text-sm font-semibold text-slateTeal">${i + 1}. ${escapeHtml(q.question)}</p>
              <p class="text-xs text-slate-500 mt-1">Why it matters: ${escapeHtml(q.reason)}</p>
            </div>
          </div>
        </div>
      `;
    }).join("");

  document.getElementById("revisionLogList").innerHTML = state.revisionLog.map((r) => `
    <li class="flex items-center gap-2">
      <span class="px-1.5 py-0.5 rounded bg-slateTeal/10 text-slateTeal font-bold text-[10px]">${r.rev}</span>
      <span>${escapeHtml(r.note)}</span>
    </li>
  `).join("");
}

function copyAllQuestions() {
  const formatted = `Hey there! 😊 Really excited to get started on *${state.title}*.\n\nJust a few quick things to make sure we build exactly what you have in mind:\n\n` +
    state.questions.map((q, i) => `${i + 1}. ${q.question}`).join("\n") +
    `\n\nWhenever you get a moment, just reply right here and we'll take it from there! 🚀`;
  copyTextFallback(formatted, "Friendly questions copied for WhatsApp / Email!");
}

function renderDeliverables() {
  const dList = document.getElementById("deliverablesList");
  dList.innerHTML = state.deliverables.map((d) => `
    <div class="flex items-center gap-2.5 rounded-xl border border-sandBorder bg-warmSand/40 px-3 py-2">
      <input type="checkbox" ${d.done ? "checked" : ""} onchange="toggleDeliverable('${d.id}')" class="w-4 h-4 accent-sageMint rounded cursor-pointer" />
      <span contenteditable="true" onblur="editDeliverable('${d.id}', this.innerText)" class="flex-1 text-sm ${d.done ? "line-through text-slate-400" : "text-slateTeal"}">${escapeHtml(d.text)}</span>
      <button onclick="deleteDeliverable('${d.id}')" class="text-xs text-slate-400 hover:text-terracotta">✕</button>
    </div>
  `).join("");
}

function toggleDeliverable(id) {
  const d = state.deliverables.find((x) => x.id === id);
  if (d) { d.done = !d.done; renderDeliverables(); renderPdfPreview(); }
}
function editDeliverable(id, text) {
  const d = state.deliverables.find((x) => x.id === id);
  if (d) { d.text = text.trim(); renderPdfPreview(); }
}
function deleteDeliverable(id) {
  state.deliverables = state.deliverables.filter((x) => x.id !== id);
  renderDeliverables(); renderPdfPreview();
}
function addDeliverable() {
  state.deliverables.push({ id: uid(), text: "New deliverable (click to edit)", done: false });
  renderDeliverables(); renderPdfPreview();
}

function renderPdfPreview() {
  const cLen = state.confirmed.length;
  const totalItems = Math.max(1, cLen + state.unclear.length + state.missing.length);
  const pct = Math.round((cLen / totalItems) * 100);

  document.getElementById("pdfTitle").textContent = state.title;
  document.getElementById("pdfMeta").textContent = `Revision v${state.revision} • ${new Date().toLocaleDateString()}`;
  document.getElementById("pdfCompleteness").textContent = `${pct}% Complete`;

  document.getElementById("pdfConfirmed").innerHTML = state.confirmed.map((i) =>
    `<li><strong>${escapeHtml(i.text)}</strong>${i.source_quote ? ` <span class="text-slate-500 italic">— “${escapeHtml(i.source_quote)}”</span>` : ""}</li>`
  ).join("") || `<li class="text-slate-400 italic">None yet</li>`;

  document.getElementById("pdfUnclear").innerHTML = state.unclear.map((i) =>
    `<li>${escapeHtml(i.text)}</li>`
  ).join("") || `<li class="text-slate-400 italic">None</li>`;

  document.getElementById("pdfMissing").innerHTML = state.missing.map((i) =>
    `<li>${escapeHtml(i.text)}</li>`
  ).join("") || `<li class="text-slate-400 italic">None</li>`;

  document.getElementById("pdfQuestions").innerHTML = state.questions.map((q) =>
    `<li><strong>[${q.priority}]</strong> ${escapeHtml(q.question)}</li>`
  ).join("") || `<li class="text-slate-400 italic">All answered</li>`;

  document.getElementById("pdfDeliverables").innerHTML = state.deliverables.map((d) =>
    `<li>${d.done ? "☑" : "☐"} ${escapeHtml(d.text)}</li>`
  ).join("");
}

function copyTextFallback(text, successMsg) {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand("copy");
    showToast(successMsg);
  } catch (e) {
    showToast("Copy failed—please copy manually.");
  }
  document.body.removeChild(ta);
}

function copyMarkdownBrief() {
  const md = [
    `# ${state.title} (v${state.revision})`,
    "",
    "## Confirmed Requirements",
    ...state.confirmed.map((i) => `- **${i.text}** — _"${i.source_quote}"_`),
    "",
    "## Unclear (TBC)",
    ...state.unclear.map((i) => `- ${i.text}`),
    "",
    "## Missing Details (TBC)",
    ...state.missing.map((i) => `- ${i.text}`),
    "",
    "## Prioritised Client Questions",
    ...state.questions.map((q, idx) => `${idx + 1}. **[${q.priority}]** ${q.question}`),
    "",
    "## Deliverables Checklist",
    ...state.deliverables.map((d) => `- [${d.done ? "x" : " "}] ${d.text}`)
  ].join("\n");
  copyTextFallback(md, "Markdown brief copied!");
}

function downloadJsonBrief() {
  const payload = {
    project_title: state.title,
    revision: `v${state.revision}`,
    guardrail: state.guardrail,
    confirmed: state.confirmed,
    unclear: state.unclear,
    missing: state.missing,
    questions: state.questions,
    deliverables: state.deliverables
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${state.title.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_brief_v${state.revision}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast("JSON schema downloaded!");
}

function downloadPdfBrief() {
  try {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      window.print();
      return;
    }
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    const margin = 44;
    const maxWidth = doc.internal.pageSize.getWidth() - margin * 2;
    let y = margin;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.text(state.title, margin, y);
    y += 26;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.text(`Revision v${state.revision} • ${new Date().toLocaleDateString()}`, margin, y);
    y += 24;

    const addSection = (heading, lines) => {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.text(heading, margin, y);
      y += 16;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      (lines.length ? lines : ["None"]).forEach((line) => {
        const wrapped = doc.splitTextToSize(line, maxWidth);
        doc.text(wrapped, margin, y);
        y += wrapped.length * 13 + 4;
      });
      y += 8;
    };

    addSection("Confirmed Requirements", state.confirmed.map((i) => `• ${i.text} — "${i.source_quote}"`));
    addSection("Unclear (TBC)", state.unclear.map((i) => `• ${i.text}`));
    addSection("Missing Details (TBC)", state.missing.map((i) => `• ${i.text}`));
    addSection("Client Questions", state.questions.map((q, idx) => `${idx + 1}. ${q.question}`));
    addSection("Deliverables", state.deliverables.map((d) => `[${d.done ? "x" : " "}] ${d.text}`));

    doc.save(`${state.title.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_brief_v${state.revision}.pdf`);
    showToast("PDF Brief downloaded!");
  } catch (err) {
    window.print();
  }
}

updateStepUI();