// Compiles owner-authorized articles from:
//   1. Local repo posts under articles/posts/<slug>/ (committed by the repo owner)
//   2. GitHub Issues authored strictly by the repo owner with label "article"
// Outputs:
//   - data/articles.json (catalog for landing page & /articles/)
//   - articles/<slug>/index.html (+ copied assets/)
//
// Zero external dependencies (Node 22+ ESM). Usage:
//   node scripts/build-articles.mjs [owner] [repo] [--offline]

import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const OFFLINE = args.includes("--offline");
const pos = args.filter((a) => !a.startsWith("--"));
const USER = pos[0] || "hobby-programmer-5000";
const REPO = pos[1] || `${USER}.github.io`;
const SITE_ORIGIN = `https://${USER}.github.io`;
const AVATAR_URL = "https://avatars.githubusercontent.com/u/350819703?v=4";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const postsDir = join(root, "articles", "posts");
const articlesOutRoot = join(root, "articles");
const dataOut = join(root, "data", "articles.json");

function escHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeUrl(raw) {
  // Browsers drop control characters when they read a URL, so remove them before the checks:
  // "\u0001javascript:..." must not pass as a relative path.
  const u = String(raw || "").replace(/[\u0000-\u001f\u007f-\u009f]/g, "").trim();
  if (!u) return "#";
  if (/^https?:\/\//i.test(u)) return u;
  // Any other scheme (javascript:, data:, vbscript:, ...) is refused.
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(u)) return "#";
  // "//host" and backslash forms leave the site without naming a scheme.
  if (/^[/\\]{2}/.test(u) || u.startsWith("\\")) return "#";
  // Site-relative path, fragment or relative filename (e.g. assets/fig1.png)
  return u;
}

function slugifyHeading(text, idx) {
  const clean = text
    .toLowerCase()
    .replace(/[^a-z0-9가-힣\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 48);
  return clean ? `sec-${idx}-${clean}` : `sec-${idx}`;
}

function estimateReadMin(md, lang) {
  // Exclude reference lists from reading time (avoid ASCII \b after Hangul).
  const mainOnly = md.replace(/\r\n/g, "\n").split(/\n##\s+(?:참고문헌|References)(?:\s|$)/i)[0] || md;
  const plain = mainOnly
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]+\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[#>*_`|~-]/g, " ")
    .trim();
  if (!plain) return 1;
  if (lang === "ko") {
    const chars = plain.replace(/\s+/g, "").length;
    return Math.max(1, Math.round(chars / 550));
  }
  const words = plain.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

function convertMath(s) {
  // The result is inserted as HTML without further escaping, so every captured group that
  // can hold free text is escaped here. The other groups only match digits and dots.
  const rules = [
    [/\$p\s*=\s*([0-9.]+)\s*\\times\s*10\^\{(-?[0-9]+)\}\$/g, "<i>p</i> = $1 × 10<sup>$2</sup>"],
    [/\$p\s*([<>=])\s*([0-9.]+)\$/g, (_, op, n) => `<i>p</i> ${escHtml(op)} ${n}`],
    [/\$\\text\{OR\}\s*=\s*([0-9.]+)\$/g, "OR = $1"],
    [/\$\\chi\^2\$/g, "χ<sup>2</sup>"],
    [/\$a\^\*\$/g, "<i>a</i>*"],
    [/\$N\s*\\ge\s*([0-9]+)\$/g, "<i>N</i> ≥ $1"],
    [/\$\\text\{([^}]+)\}\$/g, (_, text) => escHtml(text)],
  ];
  let out = s;
  for (const [re, rep] of rules) out = out.replace(re, rep);
  return out;
}

function renderInline(raw) {
  // NUL marks the placeholders below, so the text itself must not carry one.
  raw = String(raw).replace(/\u0000/g, "");
  // Extract inline code spans first so formatting inside `code` is untouched.
  const codes = [];
  let s = raw.replace(/`([^`]+)`/g, (_, code) => {
    const idx = codes.push(`<code>${escHtml(code)}</code>`) - 1;
    return `\u0000CODE${idx}\u0000`;
  });

  // Convert simple LaTeX math tokens to placeholder HTML tokens before escaping.
  const maths = [];
  s = s.replace(/\$[^$\n]+\$/g, (m) => {
    const converted = convertMath(m);
    if (converted !== m) {
      const idx = maths.push(converted) - 1;
      return `\u0000MATH${idx}\u0000`;
    }
    return m;
  });

  // Protect explicit Markdown links [text](url)
  const links = [];
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g, (_, label, url, title) => {
    const href = safeUrl(url);
    const ext = /^https?:\/\//i.test(href) ? ' target="_blank" rel="noopener noreferrer"' : "";
    const tAttr = title ? ` title="${escHtml(title)}"` : "";
    const inner = formatEmphasis(escHtml(label));
    const idx = links.push(`<a href="${escHtml(href)}"${tAttr}${ext}>${inner}</a>`) - 1;
    return `\u0000LINK${idx}\u0000`;
  });

  // Escape remaining raw HTML
  s = escHtml(s);

  // Protect Markdown-escaped asterisks (\*) so emphasis parsing does not eat them
  s = s.replace(/\\\*/g, "\u0000STAR\u0000");

  // Auto-link bare https:// URLs (e.g. DOI links in references). A URL stops at a placeholder (NUL):
  // a link placeholder restored inside this href would close the attribute.
  s = s.replace(/(https?:\/\/[^\s<)\u0000]+[^\s<).,;:\u0000])/g, (url) => {
    return `<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`;
  });

  s = formatEmphasis(s);
  s = s.replace(/\u0000STAR\u0000/g, "*");

  // Restore placeholders
  s = s.replace(/\u0000LINK(\d+)\u0000/g, (_, i) => links[Number(i)]);
  s = s.replace(/\u0000MATH(\d+)\u0000/g, (_, i) => maths[Number(i)]);
  s = s.replace(/\u0000CODE(\d+)\u0000/g, (_, i) => codes[Number(i)]);
  return s;
}

function formatEmphasis(escaped) {
  return escaped
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*\n]+)\*/g, "<em>$1</em>");
}

function parseTableRow(line) {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((c) => c.trim());
}

function isTableSeparator(line) {
  const cells = parseTableRow(line);
  return cells.length >= 2 && cells.every((c) => /^:?-{3,}:?$/.test(c));
}

function renderMarkdown(md) {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const toc = [];
  let html = [];
  let inRefs = false;
  let secIdx = 0;
  let i = 0;

  const closeRefs = () => {
    if (inRefs) {
      html.push("</div>");
      inRefs = false;
    }
  };

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Skip top-level H1 (template renders the page title header)
    if (/^#\s+/.test(trimmed)) {
      i++;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      closeRefs();
      html.push("<hr>");
      i++;
      continue;
    }

    // Fenced code block
    const fence = trimmed.match(/^```([a-zA-Z0-9_-]*)/);
    if (fence) {
      const langCls = fence[1] ? ` class="language-${escHtml(fence[1])}"` : "";
      const buf = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        buf.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      html.push(`<pre><code${langCls}>${escHtml(buf.join("\n"))}</code></pre>`);
      continue;
    }

    // Headings (## and ###)
    const hMatch = trimmed.match(/^(#{2,4})\s+(.+)$/);
    if (hMatch) {
      const level = hMatch[1].length;
      const text = hMatch[2].trim();
      secIdx++;
      const id = slugifyHeading(text, secIdx);
      if (level === 2) {
        closeRefs();
        toc.push({ id, text });
        if (/^(참고문헌|references)\b/i.test(text)) {
          html.push(`<div class="refs-section">`);
          inRefs = true;
        }
      }
      html.push(`<h${level} id="${id}">${renderInline(text)}</h${level}>`);
      i++;
      continue;
    }

    // Standalone image (or .mp4/.webm video) -> figure with figcaption
    const imgMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)$/);
    if (imgMatch) {
      const alt = imgMatch[1];
      const src = safeUrl(imgMatch[2]);
      const cap = imgMatch[3] || alt;
      if (/\.(mp4|webm)(\?|#|$)/i.test(src)) {
        const poster = src.replace(/\.(mp4|webm)(\?.*|#.*)?$/i, "_poster.jpg");
        html.push(
          `<figure class="video-figure">` +
            `<video src="${escHtml(src)}" poster="${escHtml(poster)}" controls playsinline preload="metadata" aria-label="${escHtml(alt)}"></video>` +
            (cap ? `<figcaption>${escHtml(cap)}</figcaption>` : "") +
          `</figure>`
        );
      } else {
        html.push(
          `<figure>` +
            `<img src="${escHtml(src)}" alt="${escHtml(alt)}" loading="lazy" decoding="async">` +
            (cap ? `<figcaption>${escHtml(cap)}</figcaption>` : "") +
          `</figure>`
        );
      }
      i++;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith(">")) {
      const qLines = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        qLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i++;
      }
      const paras = qLines
        .join("\n")
        .split(/\n{2,}/)
        .map((p) => `<p>${renderInline(p.replace(/\n/g, " "))}</p>`)
        .join("");
      html.push(`<blockquote>${paras}</blockquote>`);
      continue;
    }

    // GFM Table
    if (trimmed.includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = parseTableRow(line);
      i += 2; // skip header + separator
      const rows = [];
      while (i < lines.length && lines[i].trim().includes("|") && lines[i].trim() !== "") {
        rows.push(parseTableRow(lines[i]));
        i++;
      }
      const thead = `<thead><tr>${headers.map((h) => `<th>${renderInline(h)}</th>`).join("")}</tr></thead>`;
      const tbody = `<tbody>${rows
        .map((r) => `<tr>${r.map((c) => `<td>${renderInline(c)}</td>`).join("")}</tr>`)
        .join("")}</tbody>`;
      html.push(`<div class="table-wrap"><table>${thead}${tbody}</table></div>`);
      continue;
    }

    // Unordered list
    if (/^[-*+]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        items.push(lines[i].trim().replace(/^[-*+]\s+/, ""));
        i++;
      }
      html.push(`<ul>${items.map((it) => `<li>${renderInline(it)}</li>`).join("")}</ul>`);
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i++;
      }
      html.push(`<ol>${items.map((it) => `<li>${renderInline(it)}</li>`).join("")}</ol>`);
      continue;
    }

    // Paragraph (collect consecutive plain lines)
    const pLines = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !/^(#{1,4}\s|```|>|[-*+]\s|\d+\.\s|(-{3,}|\*{3,}|_{3,})$|!\[)/.test(lines[i].trim()) &&
      !(lines[i].trim().includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
    ) {
      pLines.push(lines[i].trim());
      i++;
    }
    // A line that looks like a block start but matched no block above (for example "![alt](src) text",
    // which is not a standalone image) is taken as text. Without this the loop would never advance.
    if (!pLines.length) {
      pLines.push(lines[i].trim());
      i++;
    }
    html.push(`<p>${renderInline(pLines.join(" "))}</p>`);
  }

  closeRefs();
  return { html: html.join("\n"), toc };
}

/* ---------- Frontmatter parser for owner GitHub Issues ---------- */
function parseFrontmatter(raw) {
  const normalized = (raw || "").replace(/\r\n/g, "\n");
  const m = normalized.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) return { fm: {}, body: normalized };
  const fm = {};
  for (const line of m[1].split("\n")) {
    const kv = line.match(/^([a-zA-Z0-9_-]+)\s*:\s*(.*)$/);
    if (kv) fm[kv[1].trim().toLowerCase()] = kv[2].trim().replace(/^["']|["']$/g, "");
  }
  return { fm, body: m[2].trim() };
}

function firstParagraphExcerpt(md) {
  for (const block of md.replace(/\r\n/g, "\n").split(/\n{2,}/)) {
    const t = block.trim();
    if (!t || t.startsWith("#") || t.startsWith("!") || t.startsWith("|") || t.startsWith(">") || t.startsWith("```")) {
      continue;
    }
    const clean = t
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/[*_`]/g, "")
      .replace(/\s+/g, " ");
    return clean.length > 180 ? clean.slice(0, 177) + "…" : clean;
  }
  return "";
}

/* ---------- Load Source 1: Local committed posts ---------- */
async function loadLocalPosts() {
  const articles = [];
  let entries = [];
  try {
    entries = await readdir(postsDir, { withFileTypes: true });
  } catch {
    return articles;
  }

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const slug = entry.name;
    const dir = join(postsDir, slug);
    const metaPath = join(dir, "meta.json");
    let meta;
    try {
      meta = JSON.parse(await readFile(metaPath, "utf8"));
    } catch {
      continue;
    }

    const bodies = {};
    for (const l of ["ko", "en"]) {
      try {
        bodies[l] = await readFile(join(dir, `${l}.md`), "utf8");
      } catch {
        // optional language
      }
    }
    const langs = Object.keys(bodies);
    if (!langs.length) continue;

    articles.push({
      slug: meta.slug || slug,
      sourceDir: dir,
      source: "repo",
      author: USER,
      coauthors: meta.coauthors || [],
      published: meta.published,
      updated: meta.updated || meta.published,
      title: meta.title || { ko: slug, en: slug },
      summary: meta.summary || { ko: "", en: "" },
      tags: meta.tags || { ko: [], en: [] },
      ogImage: meta.ogImage || "",
      resources: meta.resources || [],
      langs,
      bodies,
      readingTimeMin: {
        ko: bodies.ko ? estimateReadMin(bodies.ko, "ko") : 0,
        en: bodies.en ? estimateReadMin(bodies.en, "en") : 0,
      },
    });
  }
  return articles;
}

/* ---------- Load Source 2: Owner-authored GitHub Issues ---------- */
async function loadOwnerIssuePosts(existingSlugs) {
  if (OFFLINE) return [];
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "github-pages-articles-builder",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

  const url = `https://api.github.com/repos/${USER}/${REPO}/issues?labels=article&creator=${encodeURIComponent(USER)}&state=open&per_page=100`;
  let issues;
  try {
    const res = await fetch(url, { headers });
    if (!res.ok) {
      console.log(`issues fetch skipped: HTTP ${res.status}`);
      return [];
    }
    issues = await res.json();
  } catch (err) {
    console.log(`issues fetch skipped: ${err.message}`);
    return [];
  }

  const results = [];
  for (const issue of issues) {
    // Strict owner verification: ignore pull requests and any non-owner authors
    if (issue.pull_request) continue;
    if ((issue.user?.login || "").toLowerCase() !== USER.toLowerCase()) continue;
    if (issue.author_association && issue.author_association !== "OWNER") continue;

    const { fm, body } = parseFrontmatter(issue.body || "");
    const rawSlug = fm.slug || `issue-${issue.number}`;
    const slug = rawSlug.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "") || `issue-${issue.number}`;
    if (existingSlugs.has(slug)) continue;

    // Optional bilingual split using <!-- en --> marker inside an issue
    const parts = body.split(/<!--\s*en\s*-->/i);
    const hasHangul = /[가-힣]/.test(parts[0] + issue.title);
    const bodies = {};
    if (parts.length > 1) {
      bodies.ko = parts[0].trim();
      bodies.en = parts[1].trim();
    } else if (hasHangul) {
      bodies.ko = body;
    } else {
      bodies.en = body;
    }

    const issueTags = (issue.labels || [])
      .map((l) => (typeof l === "string" ? l : l.name))
      .filter((n) => n && n.toLowerCase() !== "article");
    const fmTags = fm.tags ? fm.tags.split(",").map((x) => x.trim()).filter(Boolean) : [];
    const tags = [...new Set([...fmTags, ...issueTags])];

    const summaryKo = fm.summary || firstParagraphExcerpt(bodies.ko || body);
    const summaryEn = fm.summary_en || firstParagraphExcerpt(bodies.en || body);
    const published = fm.date || (issue.created_at || "").slice(0, 10);
    const updated = (issue.updated_at || issue.created_at || "").slice(0, 10);

    results.push({
      slug,
      sourceDir: null,
      source: "issue",
      issueUrl: issue.html_url,
      author: USER,
      published,
      updated,
      title: {
        ko: fm.title_ko || issue.title,
        en: fm.title_en || issue.title,
      },
      summary: {
        ko: summaryKo,
        en: summaryEn,
      },
      tags: { ko: tags, en: tags },
      ogImage: fm.og_image || "",
      resources: [
        {
          url: issue.html_url,
          icon: "i-github",
          label: { ko: `GitHub Issue #${issue.number} 원문`, en: `Source GitHub Issue #${issue.number}` },
        },
      ],
      langs: Object.keys(bodies),
      bodies,
      readingTimeMin: {
        ko: bodies.ko ? estimateReadMin(bodies.ko, "ko") : 0,
        en: bodies.en ? estimateReadMin(bodies.en, "en") : 0,
      },
    });
  }
  return results;
}

/* ---------- Static HTML Template for /articles/<slug>/index.html ---------- */
function renderArticlePage(article, prevArticle, nextArticle) {
  const defaultLang = article.langs.includes("ko") ? "ko" : article.langs[0];
  const titleKo = article.title.ko || article.title.en;
  const titleEn = article.title.en || article.title.ko;
  const sumKo = article.summary.ko || article.summary.en || "";
  const sumEn = article.summary.en || article.summary.ko || "";
  const canonicalUrl = `${SITE_ORIGIN}/articles/${article.slug}/`;

  let ogImageUrl = `${AVATAR_URL}&s=460`;
  let twitterCard = "summary";
  if (article.ogImage) {
    ogImageUrl = /^https?:\/\//i.test(article.ogImage)
      ? article.ogImage
      : `${SITE_ORIGIN}/articles/${article.slug}/${article.ogImage.replace(/^\.\//, "")}`;
    twitterCard = "summary_large_image";
  }

  const rendered = {};
  for (const l of article.langs) {
    rendered[l] = renderMarkdown(article.bodies[l]);
  }

  const tocHtmlBlocks = article.langs
    .map((l) => {
      const items = rendered[l].toc;
      if (!items.length) return "";
      const hiddenAttr = l === defaultLang ? "" : " hidden";
      const ol = items.map((t) => `<li><a href="#${escHtml(t.id)}">${escHtml(t.text)}</a></li>`).join("");
      return `<details class="toc-box" data-lang-block="${l}"${hiddenAttr}>` +
        `<summary><svg class="ic" aria-hidden="true"><use href="#i-list"/></svg><span data-i18n="article.toc">${l === "ko" ? "목차" : "Table of contents"}</span></summary>` +
        `<ol>${ol}</ol></details>`;
    })
    .join("\n");

  const bodyHtmlBlocks = article.langs
    .map((l) => {
      const hiddenAttr = l === defaultLang ? "" : " hidden";
      return `<div class="prose" lang="${l}" data-lang-block="${l}"${hiddenAttr}>\n${rendered[l].html}\n</div>`;
    })
    .join("\n");

  const tagBlocks = article.langs
    .map((l) => {
      const tags = (article.tags?.[l] || article.tags?.ko || article.tags?.en || []);
      if (!tags.length) return "";
      const hiddenAttr = l === defaultLang ? "" : " hidden";
      return `<div class="article-tags" data-lang-block="${l}"${hiddenAttr}>` +
        tags.map((g) => `<span class="tag">#${escHtml(g)}</span>`).join("") +
        `</div>`;
    })
    .join("\n");

  const resourcesHtml = article.resources && article.resources.length
    ? `<div class="resource-bar" aria-label="Resources">` +
      `<p class="resource-bar-label" data-i18n="article.resources">PDF · 데이터 · 코드</p>` +
      article.resources
        .map((r) => {
          const href = safeUrl(r.url);
          const ext = /^https?:\/\//i.test(href) ? ' target="_blank" rel="noopener noreferrer"' : "";
          const dl = r.download ? " download" : "";
          const ic = r.icon || (r.download ? "i-download" : "i-external");
          const cls = r.primary ? "btn-sm primary" : "btn-sm";
          const lKo = escHtml(r.label?.ko || r.label?.en || "");
          const lEn = escHtml(r.label?.en || r.label?.ko || "");
          return `<a class="${cls}" href="${escHtml(href)}"${dl}${ext}>` +
            `<svg class="ic" aria-hidden="true"><use href="#${escHtml(ic)}"/></svg>` +
            `<span data-ko="${lKo}" data-en="${lEn}">${lKo}</span></a>`;
        })
        .join("") +
      `</div>`
    : "";

  const prevLink = prevArticle
    ? `<a class="btn-sm" href="../${escHtml(prevArticle.slug)}/">← <span data-ko="${escHtml(prevArticle.title.ko || prevArticle.title.en)}" data-en="${escHtml(prevArticle.title.en || prevArticle.title.ko)}">${escHtml(prevArticle.title.ko || prevArticle.title.en)}</span></a>`
    : "";
  const nextLink = nextArticle
    ? `<a class="btn-sm" href="../${escHtml(nextArticle.slug)}/"><span data-ko="${escHtml(nextArticle.title.ko || nextArticle.title.en)}" data-en="${escHtml(nextArticle.title.en || nextArticle.title.ko)}">${escHtml(nextArticle.title.ko || nextArticle.title.en)}</span> →</a>`
    : "";

  return `<!doctype html>
<html lang="${defaultLang}" data-theme="auto">
<head>
  <meta charset="utf-8">
  <!-- Security policy: scripts load only from this site, so inline scripts and javascript: links do not run.
       Styles and fonts may also come from cdn.jsdelivr.net. When a font version changes, update the integrity values below. -->
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; font-src https://cdn.jsdelivr.net; img-src 'self' data: https:; media-src 'self' https:; connect-src 'self' https://api.github.com; base-uri 'none'; form-action 'none'">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escHtml(titleKo)} · hp5000</title>
  <meta name="description" content="${escHtml(sumKo || sumEn)}">
  <meta name="color-scheme" content="dark light">
  <meta name="theme-color" content="#0f0a1a" media="(prefers-color-scheme: dark)">
  <meta name="theme-color" content="#faf7ff" media="(prefers-color-scheme: light)">
  <link rel="canonical" href="${escHtml(canonicalUrl)}">
  <meta property="og:type" content="article">
  <meta property="og:url" content="${escHtml(canonicalUrl)}">
  <meta property="og:title" content="${escHtml(titleKo)}">
  <meta property="og:description" content="${escHtml(sumKo || sumEn)}">
  <meta property="og:image" content="${escHtml(ogImageUrl)}">
  <meta property="article:published_time" content="${escHtml(article.published)}">
  <meta name="twitter:card" content="${twitterCard}">
  <meta name="twitter:site" content="@meme_n_chaos">
  <meta name="twitter:title" content="${escHtml(titleKo)}">
  <meta name="twitter:description" content="${escHtml(sumKo || sumEn)}">
  <meta name="twitter:image" content="${escHtml(ogImageUrl)}">
  <link rel="icon" href="${AVATAR_URL}&s=64">
  <link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.css" integrity="sha384-uR1wgObmx89ZQ4VVXHdzjbDJZ1PvBK01K+E3GebmaBKdZ87qRJvBWPoPbzWeEd5T" crossorigin="anonymous">
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/galmuri@2.40.3/dist/galmuri.css" integrity="sha384-55uQGdclWjXwWY0yHikdtcfcat9pPBqMBCVFIeWjRhvPPUYbpJLhIJegzTcFoh/A" crossorigin="anonymous">
  <link rel="stylesheet" href="../../assets/style.css">
  <link rel="stylesheet" href="../../assets/articles.css">
  <script src="../../assets/theme-init.js"></script>
  <script src="../../assets/articles-ui.js" defer></script>
</head>
<body>
  <svg width="0" height="0" style="position:absolute" aria-hidden="true">
    <defs>
      <symbol id="i-github" viewBox="0 0 24 24"><path fill="currentColor" d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></symbol>
      <symbol id="i-external" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></symbol>
      <symbol id="i-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></symbol>
      <symbol id="i-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/></symbol>
      <symbol id="i-monitor" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/></symbol>
      <symbol id="i-languages" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 8 6 6"/><path d="m4 14 6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="m22 22-5-10-5 10"/><path d="M14 18h6"/></symbol>
      <symbol id="i-calendar" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/></symbol>
      <symbol id="i-clock" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></symbol>
      <symbol id="i-download" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></symbol>
      <symbol id="i-list" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h.01"/><path d="M3 18h.01"/><path d="M3 6h.01"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M8 6h13"/></symbol>
      <symbol id="i-shield-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></symbol>
    </defs>
  </svg>

  <div id="read-progress" class="read-progress" aria-hidden="true"></div>
  <a class="skip" href="#article-root" data-i18n="skip">Skip to content</a>

  <header class="topbar">
    <div class="wrap topbar-inner">
      <a class="mark" href="../../" aria-label="Home">hp<span>5000</span></a>
      <a class="crumb" href="../">/articles</a>
      <div class="controls">
        <button class="icon-btn" id="lang" type="button" aria-label="View in English">
          <svg class="ic" aria-hidden="true"><use href="#i-languages"/></svg><span id="lang-label">EN</span>
        </button>
        <button class="icon-btn" id="theme" type="button" aria-label="Theme: auto">
          <svg class="ic" aria-hidden="true"><use href="#i-monitor" id="theme-icon"/></svg>
        </button>
      </div>
    </div>
  </header>

  <main id="article-root" class="wrap-narrow article-shell" data-langs="${escHtml(article.langs.join(","))}">
    <article>
      <header class="article-header">
        <p class="kicker">./articles --read ${escHtml(article.slug)}</p>
        <h1 id="article-title" data-ko="${escHtml(titleKo)}" data-en="${escHtml(titleEn)}">${escHtml(titleKo)}</h1>
        ${(sumKo || sumEn) ? `<p class="article-summary" data-ko="${escHtml(sumKo)}" data-en="${escHtml(sumEn)}">${escHtml(sumKo || sumEn)}</p>` : ""}

        <div class="article-byline">
          <a class="author-pill" href="https://github.com/${escHtml(USER)}" target="_blank" rel="noopener noreferrer">
            <img src="${AVATAR_URL}&s=48" width="24" height="24" alt="${escHtml(USER)}">
            <span>@${escHtml(USER)}</span>
          </a>
          <span class="badge-pixel badge-owner"><svg class="ic" style="width:12px;height:12px" aria-hidden="true"><use href="#i-shield-check"/></svg><span data-i18n="article.ownerBadge">OWNER</span></span>
          ${article.coauthors && article.coauthors.length ? `<span class="meta-item" data-ko="공저: ${escHtml(article.coauthors.join(", "))}" data-en="with ${escHtml(article.coauthors.join(", "))}">공저: ${escHtml(article.coauthors.join(", "))}</span>` : ""}
          <span class="meta-item"><svg class="ic" aria-hidden="true"><use href="#i-calendar"/></svg><time id="article-date" datetime="${escHtml(article.published)}" data-iso="${escHtml(article.published)}">${escHtml(article.published)}</time></span>
          <span class="meta-item"><svg class="ic" aria-hidden="true"><use href="#i-clock"/></svg><span id="article-readtime" data-min="${article.readingTimeMin[defaultLang] || 1}" data-min-ko="${article.readingTimeMin.ko || 1}" data-min-en="${article.readingTimeMin.en || 1}">${article.readingTimeMin[defaultLang] || 1}분 읽기</span></span>
        </div>

        ${tagBlocks}
        ${resourcesHtml}
      </header>

      <div id="lang-notice" class="lang-notice" hidden></div>
      ${tocHtmlBlocks}
      ${bodyHtmlBlocks}

      <nav class="article-foot-nav" aria-label="Article navigation">
        <a class="btn" href="../" data-i18n="article.back">← 아티클 목록</a>
        <div style="display:flex;flex-wrap:wrap;gap:8px">${prevLink}${nextLink}</div>
      </nav>
    </article>
  </main>

  <div class="checker" aria-hidden="true"></div>

  <footer class="footer" style="margin-top:0">
    <div class="wrap footer-inner">
      <p data-i18n="footer.pfp">PFP by ChatGPT (guy irl ^^)</p>
      <p>
        <a href="https://github.com/hobby-programmer-5000/hobby-programmer-5000.github.io/blob/main/REFERENCES.md" data-i18n="footer.refs">References</a>
        ·
        <a href="https://github.com/hobby-programmer-5000/hobby-programmer-5000.github.io/blob/main/CREDITS.md" data-i18n="footer.credits">Credits</a>
        ·
        <a href="https://github.com/hobby-programmer-5000/hobby-programmer-5000.github.io" data-i18n="footer.source">Source</a>
      </p>
    </div>
  </footer>

  <dialog id="img-dialog" class="img-dialog" aria-label="Figure preview">
    <img id="img-dialog-img" src="" alt="">
    <div class="img-dialog-bar">
      <span id="img-dialog-cap"></span>
      <button id="img-dialog-close" class="btn-sm" type="button" data-i18n="article.close">닫기</button>
    </div>
  </dialog>
</body>
</html>
`;
}

async function main() {
  const localPosts = await loadLocalPosts();
  const slugSet = new Set(localPosts.map((a) => a.slug));
  const issuePosts = await loadOwnerIssuePosts(slugSet);

  const all = [...localPosts, ...issuePosts].sort((a, b) =>
    (b.published || "").localeCompare(a.published || "") || a.slug.localeCompare(b.slug)
  );

  // Build each article's static folder under articles/<slug>/
  for (let idx = 0; idx < all.length; idx++) {
    const a = all[idx];
    const outDir = join(articlesOutRoot, a.slug);
    await mkdir(outDir, { recursive: true });

    if (a.sourceDir) {
      const assetsSrc = join(a.sourceDir, "assets");
      try {
        const st = await stat(assetsSrc);
        if (st.isDirectory()) {
          const assetsDest = join(outDir, "assets");
          await rm(assetsDest, { recursive: true, force: true });
          await cp(assetsSrc, assetsDest, { recursive: true });
        }
      } catch {
        // no assets folder
      }
    }

    const prev = idx + 1 < all.length ? all[idx + 1] : null;
    const next = idx - 1 >= 0 ? all[idx - 1] : null;
    const html = renderArticlePage(a, prev, next);
    await writeFile(join(outDir, "index.html"), html, "utf8");
  }

  const catalog = {
    user: USER,
    generated: new Date().toISOString(),
    articles: all.map((a) => ({
      slug: a.slug,
      source: a.source,
      author: a.author,
      published: a.published,
      updated: a.updated,
      title: a.title,
      summary: a.summary,
      tags: a.tags,
      langs: a.langs,
      readingTimeMin: a.readingTimeMin,
      url: `articles/${a.slug}/`,
      ...(a.issueUrl ? { issueUrl: a.issueUrl } : {}),
    })),
  };

  await mkdir(dirname(dataOut), { recursive: true });
  await writeFile(dataOut, JSON.stringify(catalog, null, 2) + "\n", "utf8");
  console.log(`built ${all.length} article(s) (${localPosts.length} repo, ${issuePosts.length} owner issues) -> ${dataOut}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
