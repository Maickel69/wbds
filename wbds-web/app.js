const STORAGE_KEY = "wbds_panca_posts_v1";

const ALIASES = [
  ["Vecino del 3B", "🕶️"],
  ["Tía del grupo familiar", "👵"],
  ["Practicante resentido", "🧃"],
  ["La de contabilidad", "🧾"],
  ["Delegado del salón", "📚"],
  ["Señora del emoliente", "🍵"],
  ["Chofer de la combi", "🚌"],
  ["Alguien de RRHH", "📎"],
  ["El que pide yapa", "🌶️"],
  ["Mozo del evento", "🍸"]
];

const INITIAL_POSTS = [
  {
    id: 8492,
    alias: "La de contabilidad",
    emoji: "🧾",
    cat: "chamba",
    lvl: 3,
    mins: 15,
    text: "En la agencia botaron hoy a dos gerentes. Usaban la plata de la pauta de Meta para pagarse viajes a Máncora con practicantes.\n\nY adivinen quién tuvo que cuadrar las facturas… 🙋‍♀️",
    spicy: 189,
    voted: false,
    saved: false,
    yes: 142,
    no: 31,
    myBelief: null,
    replies: [
      { alias: "Practicante resentido", emoji: "🧃", mins: 8, text: "Suelta las iniciales de la agencia, no seas así 👀" },
      { alias: "Alguien de RRHH", emoji: "📎", mins: 5, text: "Confirmo. Hoy firmamos dos cartas y nadie quería mirar a nadie." }
    ]
  },
  {
    id: 5101,
    alias: "Vecino del 3B",
    emoji: "🕶️",
    cat: "huevadas",
    lvl: 1,
    mins: 4,
    text: "Huevada del día: si el pan con chicharrón lleva camote frito y sarsa criolla, ¿técnicamente cuenta como ensalada tibia? Piénsalo.",
    spicy: 121,
    voted: false,
    saved: false,
    yes: 74,
    no: 58,
    myBelief: null,
    replies: [
      { alias: "Señora del emoliente", emoji: "🍵", mins: 2, text: "Con esa lógica el picarón es fruta de estación. No me hagas esto." }
    ]
  },
  {
    id: 9021,
    alias: "Delegado del salón",
    emoji: "📚",
    cat: "u",
    lvl: 2,
    mins: 60,
    text: "¿Nadie va a hablar de la bronca de ayer en el pabellón B? Dos profes casi se agarran por los horarios de sustentación. Seguridad tuvo que entrar.",
    spicy: 95,
    voted: false,
    saved: false,
    yes: 61,
    no: 22,
    myBelief: null,
    replies: [
      { alias: "Señora del emoliente", emoji: "🍵", mins: 40, text: "Uno de ellos bajó después por un emoliente bien cargado para los nervios. Doy fe." }
    ]
  },
  {
    id: 7310,
    alias: "El que pide yapa",
    emoji: "🌶️",
    cat: "amor",
    lvl: 2,
    mins: 180,
    text: "Le mandó un «hola, ¿cómo estás?» a las 2:47 am después de 8 meses desaparecido. Ella lo dejó en visto con captura al grupo. Así se hace 👑",
    spicy: 64,
    voted: false,
    saved: false,
    yes: 40,
    no: 9,
    myBelief: null,
    replies: []
  },
  {
    id: 6688,
    alias: "Mozo del evento",
    emoji: "🍸",
    cat: "farandula",
    lvl: 1,
    mins: 300,
    text: "Estuve sirviendo en un matrimonio en Cieneguilla y el influencer que jura que solo toma agua pidió 6 pisco sours antes del vals.",
    spicy: 33,
    voted: false,
    saved: false,
    yes: 18,
    no: 14,
    myBelief: null,
    replies: []
  }
];

const CAT_LABELS = {
  huevadas: "Huevadas",
  chamba: "Chamba",
  u: "La U",
  farandula: "Farándula",
  amor: "Amores"
};

const LVL_LABELS = {
  1: "Tibio",
  2: "Picante",
  3: "Bomba"
};

const PLACEHOLDERS = [
  "¿Qué huevada vas a soltar hoy?",
  "Cuenta la firme, nadie sabe que eres tú…",
  "Suelta el chisme con ají panca, sin doxxear",
  "Di esa huevada que piensas en la combi"
];

let posts = loadPosts();
let me = ALIASES[0];
let currentView = "feed"; // feed | hot | saved | brand
let currentCat = "todo";
let searchQuery = "";
let draftLvl = 2;
let openReplyIds = new Set();
let toastTimer = null;

function loadPosts() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (_) {}
  return structuredClone(INITIAL_POSTS);
}

function savePosts() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(posts));
  } catch (_) {}
}

function esc(str) {
  const d = document.createElement("div");
  d.textContent = str;
  return d.innerHTML;
}

function ago(m) {
  if (m < 1) return "ahorita, recién salido";
  if (m < 60) return `hace ${m} min · aún caliente`;
  const h = Math.round(m / 60);
  if (h < 24) return `hace ${h} h`;
  return `hace ${Math.round(h / 24)} d`;
}

function renderPancaRow(count) {
  return Array.from({ length: count }, () => '<img src="assets/aji-panca.svg" alt="" class="chip-panca">').join("");
}

function showToast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("is-visible"), 2400);
}

function cycleIdentity() {
  const candidates = ALIASES.filter(a => a[0] !== me[0]);
  me = candidates[Math.floor(Math.random() * candidates.length)];
  document.getElementById("me-name").textContent = me[0];
  document.getElementById("me-avatar").textContent = me[1];
  document.getElementById("composer-avatar").textContent = me[1];
  document.getElementById("mobile-identity-btn").textContent = `${me[1]} ${me[0]}`;
  showToast(`Ahora eres "${me[0]}"`);
}

function getFilteredPosts() {
  let list = posts.filter(p => currentCat === "todo" || p.cat === currentCat);
  if (currentView === "saved") {
    list = list.filter(p => p.saved);
  }
  if (searchQuery.trim()) {
    const q = searchQuery.trim().toLowerCase();
    list = list.filter(p =>
      p.text.toLowerCase().includes(q) ||
      p.alias.toLowerCase().includes(q) ||
      CAT_LABELS[p.cat].toLowerCase().includes(q)
    );
  }
  if (currentView === "hot") {
    list = [...list].sort((a, b) => b.spicy - a.spicy);
  }
  return list;
}

function updateCountsAndBanner() {
  const savedTotal = posts.filter(p => p.saved).length;
  document.getElementById("saved-count").textContent = String(savedTotal);

  const banner = document.getElementById("view-banner");
  const bannerText = document.getElementById("view-banner-text");
  const parts = [];
  if (currentView === "hot") parts.push("Ordenado por Ají Panca más picante");
  if (currentView === "saved") parts.push(`Tus chismes guardados (${savedTotal})`);
  if (searchQuery.trim()) parts.push(`Filtro: "${searchQuery.trim()}"`);

  if (parts.length > 0) {
    bannerText.textContent = parts.join(" · ");
    banner.hidden = false;
  } else {
    banner.hidden = true;
  }
}

function renderFeed() {
  updateCountsAndBanner();
  const feedEl = document.getElementById("feed");
  const emptyEl = document.getElementById("empty-state");
  const list = getFilteredPosts();

  emptyEl.hidden = list.length > 0;
  feedEl.innerHTML = list.map(p => {
    const hot = p.spicy >= 150;
    const total = p.yes + p.no;
    const pct = total ? Math.round((p.yes / total) * 100) : 0;
    const hasReplies = p.replies.length > 0;
    const replyVisible = openReplyIds.has(p.id);

    return `
      <article class="post-card ${hot ? "is-hot" : ""}" data-id="${p.id}">
        <div class="post-row">
          <div class="thread-col">
            <div class="avatar-badge ${hot ? "is-hot" : ""}">${p.emoji}</div>
            ${hasReplies ? '<div class="thread-line"></div>' : ""}
          </div>
          <div class="post-content">
            <div class="post-head">
              <span class="post-author">${esc(p.alias)}</span>
              <span class="post-time">· ${ago(p.mins)}</span>
              <button type="button" class="more-btn" data-action="report" data-id="${p.id}" title="Reportar" aria-label="Reportar publicación">•••</button>
            </div>
            <div class="post-tags">
              <span class="lvl-pill lvl-${p.lvl}">${renderPancaRow(p.lvl)} ${LVL_LABELS[p.lvl]}</span>
              <span class="cat-label">${CAT_LABELS[p.cat]}</span>
              ${hot ? '<span class="hot-badge">En boca de todos</span>' : ""}
            </div>
            <p class="post-text">${esc(p.text)}</p>

            <div class="poll-card">
              <div class="poll-head">
                <span>¿Te lo crees?</span>
                <span class="poll-votes">${total} votos</span>
              </div>
              ${p.myBelief === null ? `
                <div class="poll-btns">
                  <button type="button" class="poll-btn" data-action="believe" data-id="${p.id}" data-yes="1">Sí, es real</button>
                  <button type="button" class="poll-btn" data-action="believe" data-id="${p.id}" data-yes="0">Puro floro</button>
                </div>
              ` : `
                <div class="poll-bar-track"><div class="poll-bar-fill" style="width:${pct}%"></div></div>
                <div class="poll-foot">
                  <span><strong>${pct}%</strong> se lo cree${p.myBelief ? " · tú también" : ""}</span>
                  <span>${100 - pct}% dice que es floro</span>
                </div>
              `}
            </div>

            <div class="post-actions">
              <button type="button" class="action-btn" data-action="toggle-reply" data-id="${p.id}">
                💬 <span>${p.replies.length}</span>
              </button>
              <button type="button" class="action-btn ${p.voted ? "is-voted" : ""}" data-action="spice" data-id="${p.id}">
                <img src="assets/aji-panca.svg" alt="" class="action-panca">
                <span>${p.spicy}</span>
              </button>
              <button type="button" class="action-btn ${p.saved ? "is-saved" : ""}" data-action="save" data-id="${p.id}" title="Guardar">
                ${p.saved ? "🔖 Guardado" : "🔖 Guardar"}
              </button>
              <button type="button" class="action-btn" data-action="share" data-id="${p.id}" title="Copiar enlace">
                ↗ Compartir
              </button>
            </div>

            <div class="reply-box" ${replyVisible ? "" : "hidden"}>
              <input type="text" class="reply-input" id="reply-input-${p.id}" maxlength="280" placeholder="Agrega tu parte del chisme…">
              <button type="button" class="reply-send" data-action="send-reply" data-id="${p.id}">Responder</button>
            </div>
          </div>
        </div>
        ${p.replies.map((r, idx) => `
          <div class="reply-row">
            <div class="thread-col">
              <div class="reply-avatar">${r.emoji}</div>
              ${idx < p.replies.length - 1 ? '<div class="thread-line"></div>' : ""}
            </div>
            <div class="post-content">
              <div class="post-head">
                <span class="post-author">${esc(r.alias)}</span>
                <span class="post-time">· ${ago(r.mins)}</span>
              </div>
              <p class="reply-text">${esc(r.text)}</p>
            </div>
          </div>
        `).join("")}
      </article>
    `;
  }).join("");
}

function switchView(view) {
  currentView = view;
  const isBrand = view === "brand";
  document.getElementById("view-stream").hidden = isBrand;
  document.getElementById("view-brand").hidden = !isBrand;

  document.querySelectorAll(".nav-btn, .mnav-btn").forEach(btn => {
    btn.classList.toggle("is-active", btn.dataset.view === view);
  });

  if (!isBrand) renderFeed();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function setCategory(cat) {
  currentCat = cat;
  document.querySelectorAll(".cat-tab").forEach(btn => {
    btn.classList.toggle("is-active", btn.dataset.cat === cat);
  });
  renderFeed();
}

function hasPossiblePersonalData(text) {
  return /\b\d{8,9}\b/.test(text) || /@[a-z0-9._-]{3,}/i.test(text);
}

function publishPost() {
  const input = document.getElementById("post-input");
  const text = input.value.trim();
  if (!text) return;

  posts.unshift({
    id: Math.floor(1000 + Math.random() * 9000),
    alias: me[0],
    emoji: me[1],
    cat: document.getElementById("post-cat").value,
    lvl: draftLvl,
    mins: 0,
    text,
    spicy: 1,
    voted: true,
    saved: false,
    yes: 0,
    no: 0,
    myBelief: null,
    replies: []
  });

  input.value = "";
  input.style.height = "auto";
  document.getElementById("counter").textContent = "0/400";
  document.getElementById("publish-btn").disabled = true;
  document.getElementById("doxx-warning").hidden = true;

  savePosts();
  if (currentView !== "feed") switchView("feed");
  setCategory("todo");
  showToast("Chisme publicado con ají panca");
}

function toggleReportModal(show) {
  const modal = document.getElementById("report-modal");
  modal.hidden = !show;
}

/* ============ EVENTOS ============ */
document.getElementById("identity-btn").addEventListener("click", cycleIdentity);
document.getElementById("mobile-identity-btn").addEventListener("click", cycleIdentity);
document.getElementById("brand-home-link").addEventListener("click", e => {
  e.preventDefault();
  switchView("feed");
});
document.getElementById("open-brand-btn").addEventListener("click", () => switchView("brand"));

document.querySelectorAll(".nav-btn, .mnav-btn").forEach(btn => {
  btn.addEventListener("click", () => switchView(btn.dataset.view));
});

document.querySelectorAll(".cat-tab").forEach(btn => {
  btn.addEventListener("click", () => setCategory(btn.dataset.cat));
});

document.getElementById("focus-composer-btn").addEventListener("click", () => {
  if (currentView === "brand") switchView("feed");
  window.scrollTo({ top: 0, behavior: "smooth" });
  setTimeout(() => document.getElementById("post-input").focus(), 200);
});

const postInput = document.getElementById("post-input");
postInput.addEventListener("input", () => {
  const val = postInput.value;
  document.getElementById("counter").textContent = `${val.length}/400`;
  document.getElementById("publish-btn").disabled = val.trim().length === 0;
  document.getElementById("doxx-warning").hidden = !hasPossiblePersonalData(val);
  postInput.style.height = "auto";
  postInput.style.height = `${postInput.scrollHeight}px`;
});

document.getElementById("publish-btn").addEventListener("click", publishPost);

document.querySelectorAll(".spice-chip").forEach(btn => {
  btn.addEventListener("click", () => {
    draftLvl = Number(btn.dataset.lvl);
    document.querySelectorAll(".spice-chip").forEach(x => x.classList.toggle("is-selected", x === btn));
  });
});

document.getElementById("search-input").addEventListener("input", e => {
  searchQuery = e.target.value;
  if (currentView === "brand") switchView("feed");
  renderFeed();
});

document.querySelectorAll(".trend-item").forEach(btn => {
  btn.addEventListener("click", () => {
    searchQuery = btn.dataset.query || "";
    document.getElementById("search-input").value = searchQuery;
    if (currentView === "brand") switchView("feed");
    renderFeed();
  });
});

document.getElementById("reset-filter-btn").addEventListener("click", () => {
  searchQuery = "";
  document.getElementById("search-input").value = "";
  switchView("feed");
});

document.getElementById("feed").addEventListener("click", e => {
  const btn = e.target.closest("[data-action]");
  if (!btn) return;
  const action = btn.dataset.action;
  const id = Number(btn.dataset.id);
  const post = posts.find(p => p.id === id);

  if (action === "report") {
    toggleReportModal(true);
    return;
  }
  if (!post) return;

  if (action === "spice") {
    post.voted = !post.voted;
    post.spicy += post.voted ? 1 : -1;
    savePosts();
    renderFeed();
    return;
  }
  if (action === "believe") {
    const yes = btn.dataset.yes === "1";
    post.myBelief = yes;
    if (yes) post.yes += 1;
    else post.no += 1;
    savePosts();
    renderFeed();
    return;
  }
  if (action === "save") {
    post.saved = !post.saved;
    savePosts();
    renderFeed();
    showToast(post.saved ? "Chisme guardado" : "Quitado de guardados");
    return;
  }
  if (action === "share") {
    const url = `${location.href.split("#")[0]}#${post.id}`;
    navigator.clipboard?.writeText(url);
    showToast("Enlace copiado al portapapeles");
    return;
  }
  if (action === "toggle-reply") {
    if (openReplyIds.has(id)) openReplyIds.delete(id);
    else openReplyIds.add(id);
    renderFeed();
    if (openReplyIds.has(id)) {
      document.getElementById(`reply-input-${id}`)?.focus();
    }
    return;
  }
  if (action === "send-reply") {
    const inp = document.getElementById(`reply-input-${id}`);
    const txt = inp?.value.trim();
    if (!txt) return;
    post.replies.push({ alias: me[0], emoji: me[1], mins: 0, text: txt });
    openReplyIds.add(id);
    savePosts();
    renderFeed();
    showToast("Respuesta añadida al hilo");
  }
});

document.getElementById("feed").addEventListener("keydown", e => {
  if (e.key === "Enter" && e.target.classList.contains("reply-input")) {
    const id = Number(e.target.id.replace("reply-input-", ""));
    const post = posts.find(p => p.id === id);
    const txt = e.target.value.trim();
    if (!post || !txt) return;
    post.replies.push({ alias: me[0], emoji: me[1], mins: 0, text: txt });
    savePosts();
    renderFeed();
    showToast("Respuesta añadida al hilo");
  }
});

document.getElementById("close-report-btn").addEventListener("click", () => toggleReportModal(false));
document.getElementById("cancel-report-btn").addEventListener("click", () => toggleReportModal(false));
document.getElementById("submit-report-btn").addEventListener("click", () => {
  toggleReportModal(false);
  showToast("Reporte enviado a moderación");
});

document.querySelectorAll(".swatch-item").forEach(btn => {
  btn.addEventListener("click", () => {
    const hex = btn.dataset.hex;
    navigator.clipboard?.writeText(hex);
    showToast(`Color ${hex} copiado`);
  });
});

let phIdx = 0;
setInterval(() => {
  if (document.activeElement === postInput || postInput.value) return;
  phIdx = (phIdx + 1) % PLACEHOLDERS.length;
  postInput.placeholder = PLACEHOLDERS[phIdx];
}, 3600);

renderFeed();
