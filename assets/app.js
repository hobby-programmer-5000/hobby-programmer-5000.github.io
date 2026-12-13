// Landing page behavior: language and theme toggles, repository lists, filter.
// No framework and no build step on purpose: the site is plain files.

const USER = "hobby-programmer-5000";

const STRINGS = {
  en: {
    skip: "Skip to projects",
    "nav.projects": "Projects",
    "nav.articles": "Articles",
    "nav.lookbook": "Lookbook",
    "nav.atelier": "Casting Atelier",
    "nav.playground": "Playground",
    kicker: "hello, world — it's me",
    aka: "a.k.a.",
    tagline: "Programming anything as a hobby. GitHub is just for fun.",
    "chip.meme": "Meme addict",
    "chip.tldr": "No TL;DR",
    "chip.lang": "KR / EN bilingual",
    "chip.topics": "AI, humor & sarcasm",
    "chip.hq": "Secret HQ in Seoul",
    avatarAlt: "Profile picture: an anime-style character in a black cat-ear beanie with pixel sunglasses, winking, surrounded by meme stickers",
    "projects.title": "Projects",
    "projects.lead": "Things I made. Sorted by most recent push.",
    "filter.label": "Filter repositories",
    "filter.placeholder": "Filter by name, language or topic",
    loading: "Loading repositories…",
    "articles.title": "Articles",
    "articles.lead": "Deep dives, data experiments, and field notes written under @hobby-programmer-5000.",
    "articles.all": "All articles →",
    "articles.soon": "Coming soon: deep dives and data notes.",
    "articles.where": "They live under <code>/articles/</code> on this site.",
    "articles.minRead": "min read",
    "pg.title": "Playground",
    "pg.lead": "Small web tools that run right in your browser.",
    "pg.all": "All tools →",
    "pg.soon": "Coming soon: small web tools that run right in your browser.",
    "pg.where": "They will live under <code>/tools/</code> on this site.",
    "footer.pfp": "PFP by ChatGPT (guy irl ^^)",
    "footer.refs": "References",
    "footer.credits": "Credits",
    "footer.source": "Source",
    noDesc: "No description yet. Probably a meme.",
    noMatch: "Nothing matches that. Try another word.",
    loadFail: "Could not load the list. See it on GitHub instead.",
    site: "Site",
    updated: "Repo list updated",
    tldr: "No TL;DR. It's literally in my bio.",
    langBtn: "한국어로 보기",
    themeAuto: "Theme: follow system",
    themeLight: "Theme: light",
    themeDark: "Theme: dark",
  },
  ko: {
    skip: "프로젝트로 건너뛰기",
    "nav.projects": "프로젝트",
    "nav.articles": "아티클",
    "nav.lookbook": "룩북",
    "nav.atelier": "캐스팅 스튜디오",
    "nav.playground": "플레이그라운드",
    kicker: "hello, world — 나야",
    aka: "다른 이름",
    tagline: "취미로 뭐든 만듭니다. 깃허브는 그냥 재미로.",
    "chip.meme": "밈 중독",
    "chip.tldr": "세 줄 요약 없음",
    "chip.lang": "한/영 이중언어",
    "chip.topics": "AI, 유머, 그리고 비꼬기",
    "chip.hq": "비밀 본부는 서울",
    avatarAlt: "프로필 사진: 검은 고양이 귀 비니와 픽셀 선글라스를 쓰고 윙크하는 애니메이션풍 캐릭터, 주변에 밈 스티커",
    "projects.title": "프로젝트",
    "projects.lead": "직접 만든 것들. 최근에 push한 순서입니다.",
    "filter.label": "저장소 걸러 보기",
    "filter.placeholder": "이름, 언어, 토픽으로 찾기",
    loading: "저장소를 불러오는 중…",
    "articles.title": "아티클",
    "articles.lead": "직접 파고든 실험, 데이터 분석, 잡학 기록. @hobby-programmer-5000 계정 권한으로만 올라갑니다.",
    "articles.all": "아티클 전체 보기 →",
    "articles.soon": "준비 중: 직접 파고든 실험과 데이터 기록.",
    "articles.where": "이 사이트의 <code>/articles/</code> 아래에 올라갑니다.",
    "articles.minRead": "분 읽기",
    "pg.title": "플레이그라운드",
    "pg.lead": "브라우저에서 바로 돌아가는 작은 웹 도구들.",
    "pg.all": "도구 전체 보기 →",
    "pg.soon": "준비 중: 브라우저에서 바로 돌아가는 작은 웹 도구들.",
    "pg.where": "이 사이트의 <code>/tools/</code> 아래에 올라갈 예정입니다.",
    "footer.pfp": "프사는 ChatGPT 작품 (실물은 남자 ^^)",
    "footer.refs": "참고 자료",
    "footer.credits": "크레딧",
    "footer.source": "소스",
    noDesc: "아직 설명이 없어요. 아마 밈일 겁니다.",
    noMatch: "맞는 게 없어요. 다른 단어로 찾아보세요.",
    loadFail: "목록을 불러오지 못했어요. 깃허브에서 보세요.",
    site: "사이트",
    updated: "저장소 목록 갱신",
    tldr: "세 줄 요약 없음. 프로필에 써 놨잖아요.",
    langBtn: "View in English",
    themeAuto: "테마: 시스템 설정 따름",
    themeLight: "테마: 밝게",
    themeDark: "테마: 어둡게",
  },
};

// Colors from github-linguist (MIT), for the languages likely to show up.
const LANG_COLORS = {
  Python: "#3572A5", JavaScript: "#f1e05a", TypeScript: "#3178c6", HTML: "#e34c26", CSS: "#663399",
  Shell: "#89e051", PowerShell: "#012456", Rust: "#dea584", Go: "#00ADD8", C: "#555555", "C++": "#f34b7d",
  "C#": "#178600", Java: "#b07219", Kotlin: "#A97BFF", Swift: "#F05138", Vue: "#41b883", Svelte: "#ff3e00",
  Astro: "#ff5a03", "Jupyter Notebook": "#DA5B0B", Lua: "#000080", Ruby: "#701516", Dart: "#00B4AB",
  Batchfile: "#C1F12E", Markdown: "#083fa1",
};

const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
};

// Only "ko" and "en" exist. Every project page on this origin shares localStorage, so the saved value is checked.
const savedLang = store.get("lang");
let lang = savedLang === "ko" || savedLang === "en"
  ? savedLang
  : ((navigator.language || "").toLowerCase().startsWith("ko") ? "ko" : "en");
let data = null;
let articles = null;
let tools = null;
const $ = (s) => document.querySelector(s);
const t = (k) => STRINGS[lang][k] ?? STRINGS.en[k] ?? k;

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
function icon(id, cls = "ic") {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("class", cls);
  s.setAttribute("aria-hidden", "true");
  const u = document.createElementNS("http://www.w3.org/2000/svg", "use");
  u.setAttribute("href", `#${id}`);
  s.append(u);
  return s;
}

/* ---------- Language ---------- */
function applyLang() {
  document.documentElement.lang = lang;
  for (const n of document.querySelectorAll("[data-i18n]")) {
    const v = t(n.dataset.i18n);
    if (v.includes("<code>")) n.innerHTML = v; else n.textContent = v;
  }
  for (const n of document.querySelectorAll("[data-i18n-placeholder]")) n.placeholder = t(n.dataset.i18nPlaceholder);
  for (const n of document.querySelectorAll("[data-i18n-alt]")) n.alt = t(n.dataset.i18nAlt);
  $("#lang-label").textContent = lang === "en" ? "KO" : "EN";
  $("#lang").setAttribute("aria-label", t("langBtn"));
  $("#lang").title = t("langBtn");
  applyTheme(false);
  if (data) render();
  if (articles) renderArticles();
  if (tools) renderTools();
}

/* ---------- Theme: auto → light → dark ---------- */
const THEMES = ["auto", "light", "dark"];
function applyTheme(save = true) {
  const th = document.documentElement.dataset.theme || "auto";
  const iconId = { auto: "i-monitor", light: "i-sun", dark: "i-moon" }[th];
  $("#theme-icon").setAttribute("href", `#${iconId}`);
  const label = t({ auto: "themeAuto", light: "themeLight", dark: "themeDark" }[th]);
  $("#theme").setAttribute("aria-label", label);
  $("#theme").title = label;
  if (save) store.set("theme", th);
}

/* ---------- Repositories ---------- */
async function loadRepos() {
  try {
    const res = await fetch("data/repos.json", { cache: "no-cache" });
    if (!res.ok) throw new Error(res.status);
    data = await res.json();
  } catch (e) {
    // Fallback: ask the GitHub API directly.
    try {
      const res = await fetch(`https://api.github.com/users/${USER}/repos?type=owner&per_page=100&sort=pushed`);
      if (!res.ok) throw new Error(res.status);
      const list = await res.json();
      data = {
        generated: null,
        repos: list.filter((r) => !r.private && !r.archived && !r.fork).map((r) => ({
          name: r.name, url: r.html_url, description: r.description || "", homepage: r.homepage || "",
          language: r.language || "", stars: r.stargazers_count, forks: r.forks_count, topics: r.topics || [],
          pushed: r.pushed_at,
        })),
      };
    } catch (e2) {
      $("#own").replaceChildren(el("p", { class: "empty-state" }, t("loadFail") + " ",
        el("a", { href: `https://github.com/${USER}?tab=repositories`, text: "GitHub" })));
      return;
    }
  }
  render();
}

function relTime(iso) {
  const diff = (new Date(iso) - Date.now()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
  const units = [["year", 31536000], ["month", 2592000], ["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60]];
  for (const [u, s] of units) if (Math.abs(diff) >= s) return rtf.format(Math.round(diff / s), u);
  return rtf.format(0, "minute");
}

function matches(r, q) {
  if (!q) return true;
  const hay = [r.name, r.description, r.language, ...(r.topics || [])].join(" ").toLowerCase();
  return q.split(/\s+/).every((w) => hay.includes(w));
}

function card(r) {
  const meta = el("div", { class: "meta" });
  if (r.language) meta.append(el("span", {}, el("i", { class: "dot", style: `background:${LANG_COLORS[r.language] || "#8b8b8b"}` }), r.language));
  meta.append(el("span", { title: "Stars" }, icon("i-star"), String(r.stars)));
  if (r.forks) meta.append(el("span", { title: "Forks" }, icon("i-fork"), String(r.forks)));
  meta.append(el("span", {}, el("time", { datetime: r.pushed, text: relTime(r.pushed) })));
  // The homepage field is free text on GitHub: link it only when it is a web address.
  if (/^https?:\/\//i.test(r.homepage || "")) {
    meta.append(el("a", { class: "home-link", href: r.homepage, rel: "noopener" }, icon("i-external"), t("site")));
  }
  return el("article", { class: "card" },
    el("h3", {}, el("a", { href: r.url, text: r.name })),
    el("p", { class: "desc" + (r.description ? "" : " empty"), text: r.description || t("noDesc") }),
    meta);
}

function render() {
  const q = $("#filter").value.trim().toLowerCase();
  // Forks are dropped here too, in case an older repos.json still lists them.
  const own = data.repos.filter((r) => !r.fork && matches(r, q));
  $("#own").replaceChildren(...(own.length ? own.map(card) : [el("p", { class: "empty-state", text: t("noMatch") })]));
  if (data.generated) {
    const d = new Date(data.generated).toLocaleDateString(lang === "ko" ? "ko-KR" : "en-US", { year: "numeric", month: "short", day: "numeric" });
    $("#updated").textContent = `${t("updated")}: ${d}`;
  }
}

/* ---------- Articles: from data/articles.json ---------- */
async function loadArticles() {
  try {
    const res = await fetch("data/articles.json", { cache: "no-cache" });
    if (!res.ok) throw new Error(res.status);
    const list = (await res.json()).articles || [];
    if (!list.length) return;
    articles = list;
    renderArticles();
  } catch (e) {
    // Keep the "coming soon" box when articles.json is unavailable.
  }
}

function renderArticles() {
  const fmtDate = (iso) => {
    if (!iso) return "";
    const d = new Date(iso + (iso.length === 10 ? "T00:00:00Z" : ""));
    return d.toLocaleDateString(lang === "ko" ? "ko-KR" : "en-US", {
      year: "numeric", month: "short", day: "numeric", timeZone: "UTC",
    });
  };
  const recent = articles.slice(0, 6);
  $("#articles-list").replaceChildren(...recent.map((a) => {
    const title = a.title?.[lang] || a.title?.ko || a.title?.en || a.slug;
    const summary = a.summary?.[lang] || a.summary?.ko || a.summary?.en || "";
    const tags = (a.tags && (a.tags[lang] || a.tags.ko || a.tags.en)) || [];
    const min = a.readingTimeMin?.[lang] || a.readingTimeMin?.ko || a.readingTimeMin?.en || 0;
    const readStr = min ? (lang === "ko" ? `${min}${t("articles.minRead")}` : `${min} ${t("articles.minRead")}`) : "";
    const langBadge = (a.langs || []).map((x) => x.toUpperCase()).join("/");
    return el("article", { class: "card" },
      el("div", { class: "card-kicker" },
        el("time", { datetime: a.published, text: fmtDate(a.published) }),
        readStr ? el("span", { text: `· ${readStr}` }) : null,
        langBadge ? el("span", { class: "badge-pixel", text: langBadge }) : null),
      el("h3", {}, el("a", { href: a.url || `articles/${a.slug}/`, text: title })),
      el("p", { class: "desc", text: summary }),
      el("div", { class: "meta" }, ...tags.slice(0, 4).map((g) => el("span", { class: "tag", text: g }))));
  }));
  $("#articles-list").hidden = false;
  $("#articles-all").hidden = false;
  $("#articles-soon").hidden = true;
}

/* ---------- Playground: tools from /tools/tools.json ---------- */
async function loadTools() {
  try {
    const res = await fetch("/tools/tools.json", { cache: "no-cache" });
    if (!res.ok) throw new Error(res.status);
    const list = (await res.json()).tools || [];
    if (!list.length) return; // keep the "coming soon" box
    tools = list;
    renderTools();
  } catch (e) {
    // Not published yet, or opened locally: the "coming soon" box stays.
  }
}

function renderTools() {
  $("#tools-list").replaceChildren(...tools.map((tool) =>
    el("article", { class: "card" },
      el("h3", {}, el("a", { href: `/tools/${tool.slug}/`, text: tool.name[lang] || tool.name.en })),
      el("p", { class: "desc", text: tool.summary[lang] || tool.summary.en }),
      el("div", { class: "meta" }, ...((tool.tags && (tool.tags[lang] || tool.tags.en)) || []).map((g) => el("span", { class: "tag", text: g }))))));
  $("#tools-list").hidden = false;
  $("#tools-all").hidden = false;
  $("#tools-soon").hidden = true;
}

/* ---------- TL;DR joke ---------- */
let toastTimer;
function toast(msg) {
  const n = $("#toast");
  n.textContent = msg;
  n.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { n.hidden = true; }, 2600);
}

document.addEventListener("DOMContentLoaded", () => {
  $("#lang").addEventListener("click", () => { lang = lang === "en" ? "ko" : "en"; store.set("lang", lang); applyLang(); });
  $("#theme").addEventListener("click", () => {
    const cur = document.documentElement.dataset.theme || "auto";
    document.documentElement.dataset.theme = THEMES[(THEMES.indexOf(cur) + 1) % THEMES.length];
    applyTheme();
  });
  $("#tldr").addEventListener("click", () => toast(t("tldr")));
  $("#filter").addEventListener("input", () => data && render());
  applyLang();
  loadRepos();
  loadArticles();
  loadTools();
});
