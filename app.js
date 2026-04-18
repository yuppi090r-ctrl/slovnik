// Slovnik — немецкие слова: карточки, список, квиз.
// ⟁ Интеракции: свайпы, клавиши, persistence, streak, PWA.

const STORE_KEY = "slovnik:v1";

const state = {
  all: [],
  categories: [],
  active: new Set(),
  filtered: [],
  mode: "cards",
  pos: 0,
  flipped: false,
  shuffle: false,
  hideTranslit: false,
  autoSpeak: false,
  quiz: {
    ok: 0,
    err: 0,
    current: null,
    answered: false,
    direction: "de-ru", // или "ru-de"
    streak: 0,
    bestStreak: 0,
    total: 0,
  },
};

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

// ——— Persistence ———
function storeLoad() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (_) {
    return null;
  }
}

function storeSave() {
  try {
    const data = {
      active: [...state.active],
      mode: state.mode,
      shuffle: state.shuffle,
      hideTranslit: state.hideTranslit,
      autoSpeak: state.autoSpeak,
      quizDirection: state.quiz.direction,
      quizStreak: state.quiz.streak,
      quizBestStreak: state.quiz.bestStreak,
    };
    localStorage.setItem(STORE_KEY, JSON.stringify(data));
  } catch (_) {
    // noop
  }
}

function applyStored(stored) {
  if (!stored) return;
  if (Array.isArray(stored.active)) {
    state.active = new Set(stored.active.filter((c) => state.categories.includes(c)));
    if (state.active.size === 0) state.active = new Set(state.categories);
  }
  if (stored.mode && ["cards", "list", "quiz"].includes(stored.mode)) {
    state.mode = stored.mode;
  }
  if (typeof stored.shuffle === "boolean") state.shuffle = stored.shuffle;
  if (typeof stored.hideTranslit === "boolean") state.hideTranslit = stored.hideTranslit;
  if (typeof stored.autoSpeak === "boolean") state.autoSpeak = stored.autoSpeak;
  if (stored.quizDirection === "ru-de" || stored.quizDirection === "de-ru") {
    state.quiz.direction = stored.quizDirection;
  }
  if (Number.isFinite(stored.quizStreak)) state.quiz.streak = stored.quizStreak;
  if (Number.isFinite(stored.quizBestStreak)) state.quiz.bestStreak = stored.quizBestStreak;
}

// ——— Load ———
async function load() {
  const wordsRes = await fetch("data/words.json");
  if (!wordsRes.ok) throw new Error(`words.json ${wordsRes.status}`);
  const data = await wordsRes.json();
  state.all = data.words;
  state.categories = data.categories;
  state.active = new Set(state.categories);

  const botWords = $("#bot-words");
  const botCats = $("#bot-cats");
  if (botWords) botWords.textContent = state.all.length;
  if (botCats) botCats.textContent = state.categories.length;
  const brandSub = document.querySelector(".brand-sub");
  if (brandSub) brandSub.textContent = `DE · ${state.all.length}`;

  const stored = storeLoad();
  applyStored(stored);

  renderCategories();
  buildExtraControls();
  syncControlsFromState();
  setMode(state.mode, { skipRender: true });
  applyFilter();
  bind();
  render();
  registerSW();
}

// ——— Filter ———
function applyFilter() {
  let arr = state.all.filter((w) => state.active.has(w.category));
  if (state.shuffle) arr = shuffle(arr.slice());
  state.filtered = arr;
  state.pos = 0;
  state.flipped = false;
  const card = $("#card");
  if (card) card.classList.remove("flipped");
  nextQuiz();
}

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ——— Diacritics / search normalization ———
function normalize(s) {
  if (!s) return "";
  return String(s)
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

// ——— UI: categories ———
function renderCategories() {
  const host = $("#categories");
  host.innerHTML = "";
  const allOn = state.active.size === state.categories.length;
  const chipAll = btn("Все", "__all__", allOn);
  chipAll.addEventListener("click", () => {
    const on = state.active.size === state.categories.length;
    state.active = new Set(on ? [] : state.categories);
    syncChips();
    applyFilter();
    render();
    storeSave();
  });
  host.append(chipAll);
  for (const c of state.categories) {
    const n = state.all.filter((w) => w.category === c).length;
    const chip = btn(`${c} <span class="n">${n}</span>`, c, state.active.has(c), true);
    chip.addEventListener("click", () => {
      state.active.has(c) ? state.active.delete(c) : state.active.add(c);
      syncChips();
      applyFilter();
      render();
      storeSave();
    });
    host.append(chip);
  }
}

function btn(html, key, active, html2 = false) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "chip" + (active ? " active" : "");
  b.dataset.key = key;
  if (html2) b.innerHTML = html;
  else b.textContent = html;
  return b;
}

function syncChips() {
  $$(".chip").forEach((c) => {
    const k = c.dataset.key;
    if (k === "__all__") {
      c.classList.toggle("active", state.active.size === state.categories.length);
    } else {
      c.classList.toggle("active", state.active.has(k));
    }
  });
}

// ——— Extra controls (autoSpeak toggle если нет в HTML) ———
function buildExtraControls() {
  if ($("#autoSpeak")) return;
  // ищем контейнер toggles: .controls ИЛИ popover с настройками (новый HTML)
  let host = document.querySelector(".controls");
  if (!host) {
    const existing = document.querySelector("#shuffleToggle");
    if (existing) {
      // поднимаемся к ближайшему контейнеру (label → popover)
      host = existing.closest(".popover") || existing.closest("label")?.parentElement || null;
    }
  }
  if (!host) return;

  const label = document.createElement("label");
  label.className = "toggle";
  // поддержка обеих разметок: с tgl-track/tgl-text и простой
  const hasRichToggle = !!document.querySelector(".toggle .tgl-track");
  if (hasRichToggle) {
    label.innerHTML = `
      <input type="checkbox" id="autoSpeak" />
      <span class="tgl-track" aria-hidden="true"><span class="tgl-thumb"></span></span>
      <span class="tgl-text">
        <span class="tgl-label">Авто-озвучка</span>
        <span class="tgl-hint">читать при перевороте</span>
      </span>`;
  } else {
    label.innerHTML = `<input type="checkbox" id="autoSpeak" /><span>Авто-озвучка</span>`;
  }
  // положим перед .count, если есть
  const count = host.querySelector(".count");
  if (count) host.insertBefore(label, count);
  else host.appendChild(label);
}

function syncControlsFromState() {
  const s = $("#shuffleToggle");
  if (s) s.checked = state.shuffle;
  const h = $("#hideTranslit");
  if (h) h.checked = state.hideTranslit;
  document.body.classList.toggle("hide-ipa", state.hideTranslit);
  const a = $("#autoSpeak");
  if (a) a.checked = state.autoSpeak;
}

function setMode(mode, { skipRender = false } = {}) {
  state.mode = mode;
  $$(".modes button").forEach((x) => {
    const on = x.dataset.mode === mode;
    x.classList.toggle("active", on);
    x.setAttribute("aria-selected", on ? "true" : "false");
  });
  $$(".view").forEach((v) => v.classList.add("hidden"));
  const view = $(`#view-${mode}`);
  if (view) view.classList.remove("hidden");
  state.flipped = false;
  const card = $("#card");
  if (card) {
    card.classList.remove("flipped");
    card.setAttribute("aria-pressed", "false");
  }
  if (state._quizTimer) { clearTimeout(state._quizTimer); state._quizTimer = null; }
  if (!skipRender) render();
  storeSave();
}

// ——— Haptics ———
function buzz(ms = 10) {
  try {
    if (navigator.vibrate) navigator.vibrate(ms);
  } catch (_) {}
}

// ——— Bind ———
function bind() {
  // mode tabs
  $$(".modes button").forEach((b) => {
    b.addEventListener("click", () => setMode(b.dataset.mode));
  });

  // card flip (click = flip; swipes & long-press — через pointer events;
  // Space/Enter обрабатываются глобальным keydown-хэндлером ниже)
  const card = $("#card");
  bindCardGestures(card);

  // nav
  const prev = $("#prev"); if (prev) prev.addEventListener("click", () => step(-1));
  const next = $("#next"); if (next) next.addEventListener("click", () => step(1));

  // hotkeys (global)
  document.addEventListener("keydown", (e) => {
    const tag = e.target && e.target.tagName;
    const typing = tag === "INPUT" || tag === "TEXTAREA";

    // / = фокус в поиск (если режим list)
    if (e.key === "/" && state.mode === "list" && !typing) {
      e.preventDefault();
      const s = $("#search");
      if (s) s.focus();
      return;
    }

    if (typing) return;

    // 1/2/3 — режимы
    if (e.key === "1") { setMode("cards"); return; }
    if (e.key === "2") { setMode("list"); return; }
    if (e.key === "3") { setMode("quiz"); return; }

    if (state.mode === "cards") {
      if (e.key === " " || e.key === "f" || e.key === "F") {
        e.preventDefault();
        flip();
      }
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
      if (e.key === "s" || e.key === "S") speakCurrent();
    }
  });

  // toggles
  const shuffleEl = $("#shuffleToggle");
  if (shuffleEl) shuffleEl.addEventListener("change", (e) => {
    state.shuffle = e.target.checked;
    applyFilter();
    render();
    storeSave();
  });
  const hideEl = $("#hideTranslit");
  if (hideEl) hideEl.addEventListener("change", (e) => {
    state.hideTranslit = e.target.checked;
    document.body.classList.toggle("hide-ipa", e.target.checked);
    storeSave();
  });
  const autoSpeakEl = $("#autoSpeak");
  if (autoSpeakEl) {
    autoSpeakEl.addEventListener("change", (e) => {
      state.autoSpeak = e.target.checked;
      storeSave();
    });
  }

  // search
  const searchEl = $("#search");
  if (searchEl) searchEl.addEventListener("input", renderList);

  // quiz
  const qReset = $("#q-reset");
  if (qReset) qReset.addEventListener("click", () => {
    state.quiz.ok = 0;
    state.quiz.err = 0;
    state.quiz.total = 0;
    state.quiz.streak = 0;
    state.quiz.answered = false;
    nextQuiz();
    renderQuiz();
    storeSave();
  });
}

// ——— Card gestures (swipe + long-press) ———
function bindCardGestures(card) {
  // single click = flip, но игнорируем клик после swipe/long-press
  let active = false;
  let startX = 0, startY = 0, startT = 0;
  let moved = false;
  let longTimer = null;
  let swipeHandled = false;
  let longFired = false;
  const THR = 60;

  const cancelLong = () => {
    if (longTimer) {
      clearTimeout(longTimer);
      longTimer = null;
    }
  };

  card.addEventListener("pointerdown", (e) => {
    // игнорируем правый клик
    if (e.button && e.button !== 0) return;
    active = true;
    moved = false;
    swipeHandled = false;
    longFired = false;
    startX = e.clientX;
    startY = e.clientY;
    startT = Date.now();
    try { card.setPointerCapture(e.pointerId); } catch (_) {}
    cancelLong();
    longTimer = setTimeout(() => {
      if (active && !moved) {
        longFired = true;
        buzz(20);
        speakCurrent();
      }
    }, 500);
  });

  card.addEventListener("pointermove", (e) => {
    if (!active) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (Math.abs(dx) > 8 || Math.abs(dy) > 8) {
      moved = true;
      cancelLong();
    }
  });

  const finish = (e) => {
    if (!active) return;
    active = false;
    cancelLong();
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    if (absX > THR && absX > absY) {
      swipeHandled = true;
      buzz(10);
      if (dx < 0) step(1); // влево = next
      else step(-1);       // вправо = prev
    } else if (dy > THR && absY > absX) {
      swipeHandled = true;
      buzz(10);
      flip(); // вниз = flip
    }
  };

  card.addEventListener("pointerup", finish);
  card.addEventListener("pointercancel", () => {
    active = false;
    cancelLong();
  });

  card.addEventListener("click", (e) => {
    if (swipeHandled || longFired) {
      e.preventDefault();
      e.stopPropagation();
      swipeHandled = false;
      longFired = false;
      return;
    }
    flip();
  });
}

// ——— Card view ———
function flip() {
  if (state.mode !== "cards") return;
  state.flipped = !state.flipped;
  const card = $("#card");
  card.classList.toggle("flipped", state.flipped);
  card.setAttribute("aria-pressed", state.flipped);
  buzz(8);
  if (state.flipped && state.autoSpeak) speakCurrent();
}

function step(d) {
  if (state.mode !== "cards") return;
  if (!state.filtered.length) return;
  state.pos = (state.pos + d + state.filtered.length) % state.filtered.length;
  state.flipped = false;
  $("#card").classList.remove("flipped");
  renderCard();
}

function renderCard() {
  const w = state.filtered[state.pos];
  const countEl = $("#count");
  if (countEl && state.mode !== "list") {
    countEl.textContent = state.filtered.length
      ? `${state.filtered.length} слов в выборке`
      : "пусто — выбери категорию";
  }
  $("#total").textContent = state.filtered.length;
  $("#pos").textContent = state.filtered.length ? state.pos + 1 : 0;
  if (!w) {
    $("#c-word").textContent = "—";
    $("#c-ipa").textContent = "";
    $("#c-cat").textContent = "";
    $("#c-trans").textContent = "";
    const bi = $("#c-back-ipa"); if (bi) bi.textContent = "";
    $("#c-ex").textContent = "";
    $("#c-ex-ipa").textContent = "";
    $("#c-ex-ru").textContent = "";
    const imgEl0 = $("#c-image");
    if (imgEl0) imgEl0.textContent = "";
    return;
  }
  $("#c-cat").textContent = w.category;
  $("#c-word").textContent = w.word;
  $("#c-ipa").textContent = `[${w.ipa}]`;
  $("#c-trans").textContent = w.translation;
  const backIpa = $("#c-back-ipa");
  if (backIpa) backIpa.textContent = `[${w.ipa}]`;
  $("#c-ex").textContent = w.example || "";
  $("#c-ex-ipa").textContent = w.exampleIpa ? `[${w.exampleIpa}]` : "";
  $("#c-ex-ru").textContent = w.exampleTranslation || "";

  const imgEl = $("#c-image");
  if (imgEl) imgEl.textContent = w.emoji || "";
}

// ——— Speech ———
let _deVoice = null;
function pickGermanVoice() {
  if (_deVoice) return _deVoice;
  if (!window.speechSynthesis) return null;
  const voices = speechSynthesis.getVoices() || [];
  _deVoice = voices.find((v) => /^de[-_]DE/i.test(v.lang)) || voices.find((v) => /^de([-_]|$)/i.test(v.lang)) || null;
  return _deVoice;
}
if (window.speechSynthesis) {
  // голоса асинхронно появляются
  speechSynthesis.addEventListener && speechSynthesis.addEventListener("voiceschanged", () => {
    _deVoice = null;
    pickGermanVoice();
  });
}

function speakText(text) {
  if (!text || !window.speechSynthesis) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "de-DE";
  u.rate = 0.9;
  const v = pickGermanVoice();
  if (v) u.voice = v;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}

function speakCurrent() {
  const w = state.filtered[state.pos];
  if (!w) return;
  speakText(w.example || w.word);
}

// ——— List view ———
let expandedRowId = null;

function renderList() {
  const searchEl = $("#search");
  const qRaw = (searchEl && searchEl.value) || "";
  const q = normalize(qRaw.trim());
  const host = $("#list");
  if (!host) return;
  host.innerHTML = "";
  const rows = state.filtered.filter((w) => {
    if (!q) return true;
    return [w.word, w.translation, w.ipa, w.example, w.exampleTranslation]
      .filter(Boolean)
      .some((s) => normalize(s).includes(q));
  });
  const frag = document.createDocumentFragment();
  for (const w of rows) {
    const el = document.createElement("button");
    el.type = "button";
    el.className = "row";
    el.dataset.id = String(w.id);
    el.setAttribute("aria-expanded", expandedRowId === w.id ? "true" : "false");
    el.innerHTML = `
      <div class="de">${escapeHtml(w.word)} <span class="r-ipa">[${escapeHtml(w.ipa)}]</span></div>
      <div class="ru">${escapeHtml(w.translation)} <span class="r-cat">${escapeHtml(w.category)}</span></div>
    `;
    el.addEventListener("click", () => toggleRow(el, w));
    frag.append(el);
    if (expandedRowId === w.id) {
      el.classList.add("open");
      frag.append(buildRowDetail(w));
    }
  }
  host.append(frag);
  const countEl = $("#count");
  if (countEl) countEl.textContent = `${rows.length} из ${state.filtered.length}`;
}

function buildRowDetail(w) {
  const d = document.createElement("div");
  d.className = "row-detail";
  d.dataset.for = String(w.id);
  const parts = [];
  if (w.example) parts.push(`<div class="rd-de">${escapeHtml(w.example)}</div>`);
  if (w.exampleIpa) parts.push(`<div class="rd-ipa">[${escapeHtml(w.exampleIpa)}]</div>`);
  if (w.exampleTranslation) parts.push(`<div class="rd-ru">${escapeHtml(w.exampleTranslation)}</div>`);
  if (!parts.length) parts.push(`<div class="rd-empty">нет примера</div>`);
  d.innerHTML = parts.join("");
  return d;
}

function toggleRow(rowEl, w) {
  const host = $("#list");
  if (!host) return;
  const prev = host.querySelector(".row-detail");
  const prevOpen = host.querySelector(".row.open");
  if (prevOpen && prevOpen !== rowEl) prevOpen.setAttribute("aria-expanded", "false");
  if (expandedRowId === w.id) {
    if (prev) prev.remove();
    if (prevOpen) prevOpen.classList.remove("open");
    rowEl.setAttribute("aria-expanded", "false");
    expandedRowId = null;
    return;
  }
  if (prev) prev.remove();
  if (prevOpen) prevOpen.classList.remove("open");
  rowEl.classList.add("open");
  rowEl.setAttribute("aria-expanded", "true");
  const detail = buildRowDetail(w);
  rowEl.after(detail);
  expandedRowId = w.id;
}

// ——— Quiz view ———
function nextQuiz() {
  if (state.filtered.length < 4) {
    state.quiz.current = null;
    return;
  }
  const pool = state.filtered;
  const w = pool[Math.floor(Math.random() * pool.length)];
  const others = shuffle(pool.filter((x) => x.id !== w.id).slice()).slice(0, 3);
  const options = shuffle([w, ...others]);
  state.quiz.current = { word: w, options };
  state.quiz.answered = false;
}

function ensureQuizExtras() {
  const panel = $(".quiz");
  if (!panel) return;
  // направление
  if (!$("#q-direction")) {
    const btnDir = document.createElement("button");
    btnDir.id = "q-direction";
    btnDir.className = "q-direction";
    btnDir.type = "button";
    panel.insertBefore(btnDir, panel.firstChild);
    btnDir.addEventListener("click", () => {
      state.quiz.direction = state.quiz.direction === "de-ru" ? "ru-de" : "de-ru";
      state.quiz.answered = false;
      nextQuiz();
      renderQuiz();
      storeSave();
    });
  }
  // streak
  const stats = $(".q-stats");
  if (stats && !$("#q-streak")) {
    const span = document.createElement("span");
    span.id = "q-streak";
    span.className = "streak";
    const reset = $("#q-reset");
    if (reset) stats.insertBefore(span, reset);
    else stats.appendChild(span);
  }
  // прогресс-бар
  if (panel && !$("#q-progress")) {
    const bar = document.createElement("div");
    bar.className = "q-progress-wrap";
    bar.innerHTML = `<div class="q-progress" id="q-progress"><div class="q-progress-fill" id="q-progress-fill"></div></div><div class="q-progress-label" id="q-progress-label">0%</div>`;
    // вставим перед q-stats
    const stats2 = $(".q-stats");
    if (stats2) panel.insertBefore(bar, stats2);
    else panel.appendChild(bar);
  }
  // подсказка после ответа
  if (panel && !$("#q-hint")) {
    const hint = document.createElement("div");
    hint.id = "q-hint";
    hint.className = "q-hint";
    const opts = $("#q-options");
    if (opts && opts.nextSibling) panel.insertBefore(hint, opts.nextSibling);
    else panel.appendChild(hint);
  }
}

function renderQuiz() {
  if (state.mode !== "quiz") return;
  ensureQuizExtras();

  const q = state.quiz.current;
  $("#q-ok").textContent = `✓ ${state.quiz.ok}`;
  $("#q-err").textContent = `✗ ${state.quiz.err}`;

  const dirBtn = $("#q-direction");
  if (dirBtn) {
    dirBtn.textContent = state.quiz.direction === "de-ru" ? "DE → RU" : "RU → DE";
    dirBtn.setAttribute("aria-label", "Направление квиза: " + dirBtn.textContent);
  }
  const streakEl = $("#q-streak");
  if (streakEl) {
    streakEl.textContent = `серия: ${state.quiz.streak} (лучшая ${state.quiz.bestStreak})`;
  }
  const fill = $("#q-progress-fill");
  const label = $("#q-progress-label");
  const total = state.quiz.total;
  const pct = total ? Math.round((state.quiz.ok / total) * 100) : 0;
  if (fill) fill.style.width = pct + "%";
  if (label) label.textContent = total ? `${pct}% (${state.quiz.ok}/${total})` : "0%";

  const hintEl = $("#q-hint");
  if (hintEl && !state.quiz.answered) hintEl.textContent = "";

  if (!q) {
    $("#q-prompt").textContent = "Нужно минимум 4 слова в выборке";
    $("#q-sub").textContent = "";
    $("#q-options").innerHTML = "";
    return;
  }

  const d = state.quiz.direction;
  $("#q-prompt").textContent = d === "de-ru" ? "Переведи на русский" : "Переведи на немецкий";
  $("#q-sub").textContent = d === "de-ru" ? q.word.word : q.word.translation;
  const host = $("#q-options");
  host.innerHTML = "";
  for (const opt of q.options) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "q-opt";
    b.dataset.id = String(opt.id);
    b.textContent = d === "de-ru" ? opt.translation : opt.word;
    b.addEventListener("click", () => answerQuiz(opt, b));
    host.append(b);
  }
}

function answerQuiz(opt, btnEl) {
  if (state.quiz.answered) return;
  state.quiz.answered = true;
  state.quiz.total++;
  const correct = opt.id === state.quiz.current.word.id;
  if (correct) {
    state.quiz.ok++;
    state.quiz.streak++;
    if (state.quiz.streak > state.quiz.bestStreak) state.quiz.bestStreak = state.quiz.streak;
    buzz(10);
  } else {
    state.quiz.err++;
    state.quiz.streak = 0;
    buzz(30);
  }
  // подсвечиваем правильный по id (синонимы не ломают)
  const correctId = String(state.quiz.current.word.id);
  $$(".q-opt").forEach((b) => {
    if (b.dataset.id === correctId) b.classList.add("correct");
  });
  if (!correct) btnEl.classList.add("wrong");

  // мини-подсказка — транскрипция
  const hintEl = $("#q-hint");
  if (hintEl) hintEl.textContent = `[${state.quiz.current.word.ipa}] — ${state.quiz.current.word.word} · ${state.quiz.current.word.translation}`;

  // обновляем прогресс/статы
  renderQuizStatsOnly();
  storeSave();

  if (state._quizTimer) clearTimeout(state._quizTimer);
  state._quizTimer = setTimeout(() => {
    state._quizTimer = null;
    if (state.mode !== "quiz") return;
    nextQuiz();
    renderQuiz();
  }, 900);
}

function renderQuizStatsOnly() {
  $("#q-ok").textContent = `✓ ${state.quiz.ok}`;
  $("#q-err").textContent = `✗ ${state.quiz.err}`;
  const streakEl = $("#q-streak");
  if (streakEl) {
    streakEl.textContent = `серия: ${state.quiz.streak} (лучшая ${state.quiz.bestStreak})`;
  }
  const fill = $("#q-progress-fill");
  const label = $("#q-progress-label");
  const total = state.quiz.total;
  const pct = total ? Math.round((state.quiz.ok / total) * 100) : 0;
  if (fill) fill.style.width = pct + "%";
  if (label) label.textContent = total ? `${pct}% (${state.quiz.ok}/${total})` : "0%";
}

// ——— Render dispatch ———
function render() {
  renderCard();
  renderList();
  renderQuiz();
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[c]);
}

// ——— PWA ———
function registerSW() {
  if (!("serviceWorker" in navigator)) return;
  try {
    navigator.serviceWorker.register("sw.js").catch((e) => {
      console.warn("SW register failed:", e);
    });
  } catch (e) {
    console.warn("SW register error:", e);
  }
}

load().catch((err) => {
  console.error(err);
  const w = $("#c-word");
  const t = $("#c-trans");
  if (w) w.textContent = "Ошибка загрузки";
  if (t) t.textContent = String(err);
});
