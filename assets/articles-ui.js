// Shared client behavior for /articles/ catalog and /articles/<slug>/ reader pages.
// Vanilla JS, zero external dependencies, matches assets/app.js language & theme storage.

const ART_STRINGS = {
  en: {
    skip: "Skip to content",
    "catalog.title": "Articles",
    "catalog.lead": "Deep dives, data experiments, and field notes. Published exclusively under @hobby-programmer-5000.",
    "catalog.filterLabel": "Filter articles",
    "catalog.filterPlaceholder": "Filter by title, summary or tag",
    "catalog.allTags": "All",
    "catalog.empty": "No articles match that filter.",
    "catalog.none": "No articles published yet.",
    "catalog.noteTitle": "Author-verified publishing",
    "catalog.noteBody": "Articles here come only from commits pushed by <code>hobby-programmer-5000</code> (<code>articles/posts/</code>) or GitHub Issues authored by the repository owner with the <code>article</code> label.",
    "article.back": "← All articles",
    "article.home": "Home",
    "article.toc": "Table of contents",
    "article.resources": "Downloads & reproducible source",
    "article.ownerBadge": "OWNER",
    "article.close": "Close",
    "article.zoomHint": "Click any chart to zoom",
    "article.minRead": "min read",
    "article.singleLangKo": "This article is currently written in Korean only.",
    "article.singleLangEn": "This article is currently written in English only.",
    "article.prev": "Previous",
    "article.next": "Next",
    "footer.pfp": "PFP by ChatGPT (guy irl ^^)",
    "footer.refs": "References",
    "footer.credits": "Credits",
    "footer.source": "Source",
    langBtn: "한국어로 보기",
    themeAuto: "Theme: follow system",
    themeLight: "Theme: light",
    themeDark: "Theme: dark",
  },
  ko: {
    skip: "본문으로 건너뛰기",
    "catalog.title": "아티클",
    "catalog.lead": "직접 파고든 실험, 데이터 분석, 잡학 기록. 작성자 계정(@hobby-programmer-5000) 권한으로만 올라갑니다.",
    "catalog.filterLabel": "아티클 걸러 보기",
    "catalog.filterPlaceholder": "제목, 요약, 태그로 찾기",
    "catalog.allTags": "전체",
    "catalog.empty": "조건에 맞는 아티클이 없어요.",
    "catalog.none": "아직 올라온 아티클이 없어요.",
    "catalog.noteTitle": "작성자 계정 권한 발행",
    "catalog.noteBody": "이 섹션에는 <code>hobby-programmer-5000</code> 계정으로 커밋한 <code>articles/posts/</code> 문서와, 본인 계정으로 <code>article</code> 라벨을 붙여 작성한 GitHub Issue만 자동으로 올라갑니다.",
    "article.back": "← 아티클 목록",
    "article.home": "홈",
    "article.toc": "목차",
    "article.resources": "PDF · 데이터 · 코드",
    "article.ownerBadge": "OWNER",
    "article.close": "닫기",
    "article.zoomHint": "차트를 클릭하면 크게 볼 수 있습니다",
    "article.minRead": "분 읽기",
    "article.singleLangKo": "이 글은 현재 한국어 원문으로만 제공됩니다.",
    "article.singleLangEn": "이 글은 현재 영문 원문으로만 제공됩니다.",
    "article.prev": "이전 글",
    "article.next": "다음 글",
    "footer.pfp": "프사는 ChatGPT 작품 (실물은 남자 ^^)",
    "footer.refs": "참고 자료",
    "footer.credits": "크레딧",
    "footer.source": "소스",
    langBtn: "View in English",
    themeAuto: "테마: 시스템 설정 따름",
    themeLight: "테마: 밝게",
    themeDark: "테마: 어둡게",
  },
};

const artStore = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
};

// Only "ko" and "en" exist. Every project page on this origin shares localStorage, so the saved value is checked.
const savedLang = artStore.get("lang");
let artLang = savedLang === "ko" || savedLang === "en"
  ? savedLang
  : ((navigator.language || "").toLowerCase().startsWith("ko") ? "ko" : "en");
const THEMES = ["auto", "light", "dark"];
const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));
const t = (k) => ART_STRINGS[artLang][k] ?? ART_STRINGS.en[k] ?? k;

function el(tag, attrs = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "class") n.className = v;
    else if (k === "text") n.textContent = v;
    else n.setAttribute(k, v);
  }
  for (const c of children.flat()) if (c != null) n.append(c);
  return n;
}

function fmtDate(iso) {
  if (!iso) return "";
  const d = new Date(iso + (iso.length === 10 ? "T00:00:00Z" : ""));
  return d.toLocaleDateString(artLang === "ko" ? "ko-KR" : "en-US", {
    year: "numeric", month: "short", day: "numeric", timeZone: "UTC",
  });
}

function fmtReadTime(min) {
  if (!min) return "";
  return artLang === "ko" ? `${min}${t("article.minRead")}` : `${min} ${t("article.minRead")}`;
}

function applyTheme(save = true) {
  const th = document.documentElement.dataset.theme || "auto";
  const iconId = { auto: "i-monitor", light: "i-sun", dark: "i-moon" }[th];
  const iconEl = $("#theme-icon");
  if (iconEl) iconEl.setAttribute("href", `#${iconId}`);
  const btn = $("#theme");
  if (btn) {
    const label = t({ auto: "themeAuto", light: "themeLight", dark: "themeDark" }[th]);
    btn.setAttribute("aria-label", label);
    btn.title = label;
  }
  if (save) artStore.set("theme", th);
}

function applyArticleLangBlocks() {
  const bodyRoot = $("#article-root");
  if (!bodyRoot) return;
  const avail = (bodyRoot.dataset.langs || "ko").split(",").filter(Boolean);
  const active = avail.includes(artLang) ? artLang : avail[0];

  for (const block of $$("[data-lang-block]")) {
    block.hidden = block.dataset.langBlock !== active;
  }
  for (const node of $$("[data-ko][data-en]")) {
    node.textContent = node.dataset[artLang] || node.dataset[active] || node.textContent;
  }
  const titleNode = $("#article-title");
  if (titleNode && titleNode.dataset[active]) {
    document.title = `${titleNode.dataset[active]} · hp5000`;
  }
  const notice = $("#lang-notice");
  if (notice) {
    if (!avail.includes(artLang)) {
      notice.textContent = active === "ko" ? t("article.singleLangKo") : t("article.singleLangEn");
      notice.hidden = false;
    } else {
      notice.hidden = true;
    }
  }
  const pubNode = $("#article-date");
  if (pubNode && pubNode.dataset.iso) {
    pubNode.textContent = fmtDate(pubNode.dataset.iso);
  }
  const rtNode = $("#article-readtime");
  if (rtNode) {
    const key = active === "ko" ? "minKo" : "minEn";
    const mins = Number(rtNode.dataset[key] || rtNode.dataset.min || 0);
    rtNode.textContent = fmtReadTime(mins);
  }
}

/* ---------- Catalog page logic ---------- */
let catalogArticles = null;
let selectedTag = "";

function getLocalized(obj) {
  if (!obj) return "";
  if (typeof obj === "string") return obj;
  return obj[artLang] || obj.ko || obj.en || "";
}

function getTags(article) {
  if (!article.tags) return [];
  if (Array.isArray(article.tags)) return article.tags;
  return article.tags[artLang] || article.tags.ko || article.tags.en || [];
}

function renderCatalog() {
  const listEl = $("#articles-catalog");
  if (!listEl || !catalogArticles) return;
  const q = ($("#article-filter")?.value || "").trim().toLowerCase();

  // Build tag bar from current language tags
  const tagCounts = new Map();
  for (const a of catalogArticles) {
    for (const tag of getTags(a)) {
      tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
    }
  }
  const tagBar = $("#tag-bar");
  if (tagBar) {
    const buttons = [
      el("button", {
        class: "tag-btn",
        type: "button",
        "aria-pressed": String(selectedTag === ""),
        text: t("catalog.allTags"),
      }),
    ];
    buttons[0].addEventListener("click", () => { selectedTag = ""; renderCatalog(); });

    for (const [tag] of tagCounts.entries()) {
      const b = el("button", {
        class: "tag-btn",
        type: "button",
        "aria-pressed": String(selectedTag === tag),
        text: `#${tag}`,
      });
      b.addEventListener("click", () => {
        selectedTag = selectedTag === tag ? "" : tag;
        renderCatalog();
      });
      buttons.push(b);
    }
    tagBar.replaceChildren(...buttons);
  }

  const filtered = catalogArticles.filter((a) => {
    const tags = getTags(a);
    if (selectedTag && !tags.includes(selectedTag)) return false;
    if (!q) return true;
    const hay = [
      a.title?.ko, a.title?.en,
      a.summary?.ko, a.summary?.en,
      ...(a.tags?.ko || []), ...(a.tags?.en || []),
      a.slug,
    ].filter(Boolean).join(" ").toLowerCase();
    return q.split(/\s+/).every((w) => hay.includes(w));
  });

  if (!catalogArticles.length) {
    listEl.replaceChildren(el("p", { class: "empty-state", text: t("catalog.none") }));
    return;
  }
  if (!filtered.length) {
    listEl.replaceChildren(el("p", { class: "empty-state", text: t("catalog.empty") }));
    return;
  }

  listEl.replaceChildren(...filtered.map((a) => {
    const title = getLocalized(a.title);
    const summary = getLocalized(a.summary);
    const tags = getTags(a);
    const min = a.readingTimeMin?.[artLang] || a.readingTimeMin?.ko || a.readingTimeMin?.en || 0;
    const langLabel = (a.langs || []).map((x) => x.toUpperCase()).join("/");
    const href = `${a.slug}/`;
    const kicker = el("div", { class: "card-kicker" },
      el("time", { datetime: a.published, text: fmtDate(a.published) }),
      min ? el("span", { text: `· ${fmtReadTime(min)}` }) : null,
      langLabel ? el("span", { class: "badge-pixel", text: langLabel }) : null,
      a.source === "issue" ? el("span", { class: "badge-pixel badge-owner", text: "ISSUE" }) : null,
    );
    const meta = el("div", { class: "meta" },
      ...tags.slice(0, 4).map((g) => el("span", { class: "tag", text: g })),
    );
    return el("article", { class: "card" },
      kicker,
      el("h3", {}, el("a", { href, text: title })),
      el("p", { class: "desc", text: summary }),
      meta,
    );
  }));
}

async function initCatalog() {
  const listEl = $("#articles-catalog");
  if (!listEl) return;
  try {
    const res = await fetch("../data/articles.json", { cache: "no-cache" });
    if (!res.ok) throw new Error(res.status);
    const payload = await res.json();
    catalogArticles = payload.articles || [];
    renderCatalog();
  } catch (e) {
    listEl.replaceChildren(el("p", { class: "empty-state", text: t("catalog.none") }));
  }
}

/* ---------- Reading progress + Figure lightbox ---------- */
function initArticleUX() {
  const bar = $("#read-progress");
  if (bar) {
    const update = () => {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      const pct = h > 0 ? Math.min(100, Math.max(0, (window.scrollY / h) * 100)) : 0;
      bar.style.width = `${pct}%`;
    };
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update, { passive: true });
    update();
  }

  const dlg = $("#img-dialog");
  if (dlg) {
    const dlgImg = $("#img-dialog-img");
    const dlgCap = $("#img-dialog-cap");
    const closeBtn = $("#img-dialog-close");
    for (const img of $$(".prose figure img")) {
      img.addEventListener("click", () => {
        dlgImg.src = img.src;
        dlgImg.alt = img.alt;
        const cap = img.closest("figure")?.querySelector("figcaption");
        dlgCap.textContent = cap ? cap.textContent : img.alt;
        dlg.showModal();
      });
    }
    closeBtn?.addEventListener("click", () => dlg.close());
    dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
  }
}

function applyLang() {
  document.documentElement.lang = artLang;
  for (const n of $$("[data-i18n]")) {
    const v = t(n.dataset.i18n);
    if (v.includes("<code>")) n.innerHTML = v;
    else n.textContent = v;
  }
  for (const n of $$("[data-i18n-placeholder]")) n.placeholder = t(n.dataset.i18nPlaceholder);
  const ll = $("#lang-label");
  if (ll) ll.textContent = artLang === "en" ? "KO" : "EN";
  const lb = $("#lang");
  if (lb) {
    lb.setAttribute("aria-label", t("langBtn"));
    lb.title = t("langBtn");
  }
  applyTheme(false);
  applyArticleLangBlocks();
  if (catalogArticles) {
    selectedTag = "";
    renderCatalog();
  }
}

document.addEventListener("DOMContentLoaded", () => {
  $("#lang")?.addEventListener("click", () => {
    artLang = artLang === "en" ? "ko" : "en";
    artStore.set("lang", artLang);
    applyLang();
  });
  $("#theme")?.addEventListener("click", () => {
    const cur = document.documentElement.dataset.theme || "auto";
    document.documentElement.dataset.theme = THEMES[(THEMES.indexOf(cur) + 1) % THEMES.length];
    applyTheme();
  });
  $("#article-filter")?.addEventListener("input", () => catalogArticles && renderCatalog());
  applyLang();
  initCatalog();
  initArticleUX();
});
