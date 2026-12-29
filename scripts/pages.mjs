// ديرتي: يجهز وقت النشر صفحة لكل مكان ولكل قسم حتى تلقاها قوقل. المحذوف ما تنزل صفحته مع النشر اللي بعده.
import { mkdir, writeFile, rm, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import vm from "node:vm";

const SUPABASE = "https://otkawiswthtypehwyvsu.supabase.co";
const KEY = "sb_publishable_dDkBxjNfAJDfA4rfEDEw8A_FNYliAxC";
export const SITE = "https://deerti.jo0oker-10.workers.dev";
const ROOT = new URL("../public/", import.meta.url);
const VERSION = 1; // يتغير إذا تغير شكل الصفحات

const SECTIONS = {
  "548fc6be-1209-47a2-a44f-b4951bbdf609": ["restaurants-cafes", "مطاعم وكوفيهات الأحساء", "مطاعم وكوفيهات في الهفوف والمبرز وقرى الأحساء، مع الصور والنبذة والموقع على الخريطة."],
  "30aa13a4-25e3-48e2-9bf5-854966be218b": ["chalets", "شاليهات ومنتجعات الأحساء", "شاليهات واستراحات ومنتجعات في الأحساء، مع الصور والتفاصيل والموقع على الخريطة."],
  "699d9a8d-d15b-4aa5-8f2d-4f8a58dc657f": ["entertainment", "ترفيه وألعاب في الأحساء", "أماكن ترفيه وألعاب للعوائل والأطفال والشباب في الأحساء."],
  "10632fed-7d4c-4f5c-9e0a-9b700a9de7c7": ["heritage", "أماكن تراثية وسياحية في الأحساء", "قصور ومتاحف وأسواق ومعالم تاريخية تستاهل الزيارة في الأحساء."],
  "1eec9dcb-45b9-4519-8024-7e7b44dbe323": ["nature", "أماكن طبيعية في الأحساء", "جبال ونخيل وعيون وبحر وطلعات في طبيعة الأحساء."],
  "374b21ba-344e-4ae6-a059-38445f55e8d8": ["shopping", "تسوق في الأحساء", "أسواق ومجمعات ومحلات ومتاجر في الأحساء."]
};

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const json = (o) => JSON.stringify(o).replace(/</g, "\\u003c");
const flat = (s) => String(s ?? "").replace(/https?:\/\/\S+|wa\.me\/\S+/g, " ").replace(/[\p{Extended_Pictographic}\u200d\ufe0e\ufe0f\u202a-\u202e\u2066-\u2069]/gu, "").replace(/\s+/g, " ").trim();
const cut = (s, n) => (s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, "") + "…");
const link = (u) => (/^https?:\/\//i.test(u || "") ? u : "");

async function rows(query) {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(`${SUPABASE}/rest/v1/${query}`, { headers: { apikey: KEY }, signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error(`${query.split("?")[0]} HTTP ${res.status}`);
      return await res.json();
    } catch (error) { if (i >= 3) throw error; await new Promise((r) => setTimeout(r, i * 1500)); }
  }
}

export async function loadPlaces() {
  const all = [];
  for (let from = 0; ; from += 1000) {
    const part = await rows(`places?status=eq.approved&select=id,title,description,maps_url,category_id,images,image_url&order=created_at.desc,id&limit=1000&offset=${from}`);
    all.push(...part);
    if (part.length < 1000) return all.filter((p) => /^[\w-]+$/.test(p.id) && flat(p.title));
  }
}

export const stateOf = (places) => createHash("sha256").update(JSON.stringify([VERSION, places])).digest("hex").slice(0, 16);

function photos(p) {
  const list = (Array.isArray(p.images) ? p.images : []).filter(Boolean);
  if (!list.length && p.image_url) list.push(p.image_url);
  const uploads = `${SUPABASE}/storage/v1/object/public/Places/uploads/`;
  return list.map(String).filter(link).map((u) => {
    if (u.startsWith(`${SITE}/`)) return u.slice(SITE.length);
    const name = u.startsWith(uploads) ? u.slice(uploads.length) : "";
    return /^[\w-]+\.(jpe?g|png|webp|gif|avif)$/i.test(name) ? `/img/${name}` : u;
  });
}
const full = (u) => (u.startsWith("/") ? SITE + u : u);

const CSS = `*{box-sizing:border-box}body{margin:0;background:#0f1115;color:#f5f5f7;font:17px/1.9 system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif}main{max-width:720px;margin:0 auto;padding:18px 16px 56px}a{color:#f5b041;text-decoration:none}.top{display:flex;align-items:center;gap:10px;color:#f5f5f7;font-weight:700;margin-bottom:14px}.top img{width:38px;height:38px;border-radius:10px}h1{font-size:26px;line-height:1.5;margin:14px 0 6px;overflow-wrap:anywhere}h2{font-size:19px;margin:30px 0 10px}.m{color:#9aa0a6;margin:0 0 12px}.d{white-space:pre-line;overflow-wrap:anywhere}.hero{display:block;width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:18px;background:#181b22}.ph{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:8px}.ph img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:12px;background:#181b22}.b{display:block;text-align:center;border-radius:14px;padding:12px;font-weight:700;margin-top:10px;background:#f5b041;color:#14161b}.b.o{background:none;border:1px solid #3a3f4b;color:#f5f5f7}.g{display:grid;grid-template-columns:repeat(2,1fr);gap:12px}.c{display:block;background:#181b22;border:1px solid #262a34;border-radius:16px;overflow:hidden;color:#f5f5f7}.c img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover}.c b{display:block;padding:9px 12px 0;line-height:1.5;overflow-wrap:anywhere}.c span{display:block;padding:2px 12px 12px;color:#9aa0a6;font-size:14px;line-height:1.65}.n{display:flex;flex-wrap:wrap;gap:8px}.n a{border:1px solid #3a3f4b;border-radius:99px;padding:5px 13px;font-size:15px}dl{margin:0}dl div{display:flex;justify-content:space-between;gap:14px;padding:9px 0;border-bottom:1px solid #262a34}dt{color:#9aa0a6}dd{margin:0;text-align:left}@media(min-width:620px){.g{grid-template-columns:repeat(3,1fr)}}`;

function page({ path, title, description, image, ld, body, nav }) {
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#0f1115">
<meta name="color-scheme" content="dark">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${SITE}${path}">
<link rel="icon" href="/icons/icon-192-v2.png">
<meta property="og:type" content="website">
<meta property="og:site_name" content="ديرتي">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${SITE}${path}">
${image ? `<meta property="og:image" content="${esc(full(image))}">\n<meta name="twitter:card" content="summary_large_image">` : ""}
<script type="application/ld+json">${json(ld)}</script>
<style>${CSS}</style>
</head>
<body>
<main>
<a class="top" href="/"><img src="/icons/icon-192-v2.png" alt="" width="38" height="38">ديرتي · دليل الأحساء</a>
${body}
<h2>تصفح الأحساء</h2>
<nav class="n">${nav}</nav>
</main>
</body>
</html>
`;
}

const card = (p) => {
  const photo = photos(p)[0], text = cut(flat(p.description), 80);
  return `<a class="c" href="/p/${p.id}">${photo ? `<img src="${esc(photo)}" alt="${esc(flat(p.title))}" loading="lazy">` : ""}<b>${esc(p.title)}</b><span>${esc(text)}</span></a>`;
};

async function readEvent() {
  try {
    const source = (await readFile(new URL("index.html", ROOT), "utf8")).match(/const EVENT = (\{[\s\S]*?\n    \});/);
    const event = vm.runInNewContext(`(${source[1]})`);
    return Date.now() <= Date.parse(event.end) ? event : null;
  } catch (error) { console.warn("event page skipped:", error.message); return null; }
}

export async function buildPages(places) {
  for (const dir of ["p/", "ahsa/"]) {
    await rm(new URL(dir, ROOT), { recursive: true, force: true });
    await mkdir(new URL(dir, ROOT), { recursive: true });
  }
  const event = await readEvent();
  const used = Object.entries(SECTIONS).filter(([id]) => places.some((p) => p.category_id === id));
  const nav = [...(event ? [`<a href="/ahsa/dates-festival">${esc(event.title)}</a>`] : []), ...used.map(([, [slug, name]]) => `<a href="/ahsa/${slug}">${esc(name)}</a>`)].join("");
  const paths = ["/"];

  for (const p of places) {
    const path = `/p/${p.id}`, section = SECTIONS[p.category_id], pics = photos(p), name = flat(p.title), text = flat(p.description), map = link(p.maps_url);
    const near = places.filter((x) => x !== p && x.category_id === p.category_id);
    const at = near.length ? parseInt(createHash("md5").update(p.id).digest("hex").slice(0, 6), 16) % near.length : 0;
    const others = [...near.slice(at), ...near.slice(0, at)].slice(0, 6);
    const ld = { "@context": "https://schema.org", "@type": "Place", name, url: SITE + path, address: { "@type": "PostalAddress", addressLocality: "الأحساء", addressCountry: "SA" } };
    if (text) ld.description = cut(text, 300);
    if (pics.length) ld.image = pics.slice(0, 6).map(full);
    if (map) ld.hasMap = map;
    await writeFile(new URL(`p/${p.id}.html`, ROOT), page({
      path, nav, ld, image: pics[0],
      title: `${cut(name, 60)}${/(ال)?[أا]حساء|الحسا/.test(name) ? "" : " في الأحساء"} | ديرتي`,
      description: text ? cut(text, 155) : `${name} في الأحساء: الصور والموقع في ديرتي.`,
      body: `${pics[0] ? `<img class="hero" src="${esc(pics[0])}" alt="${esc(name)}">` : ""}
${pics.length > 1 ? `<div class="ph">${pics.slice(1, 7).map((u) => `<img src="${esc(u)}" alt="${esc(name)}" loading="lazy">`).join("")}</div>` : ""}
<h1>${esc(p.title)}</h1>
<p class="m">${section ? `<a href="/ahsa/${section[0]}">${esc(section[1])}</a>` : "الأحساء"}</p>
${p.description ? `<p class="d">${esc(p.description)}</p>` : ""}
<a class="b" href="/?place=${p.id}">التقييم والتعليقات في ديرتي</a>
${map ? `<a class="b o" href="${esc(map)}" rel="noopener nofollow">الموقع على الخريطة</a>` : ""}
${others.length ? `<h2>أماكن ثانية من نفس القسم</h2>\n<div class="g">${others.map(card).join("")}</div>` : ""}`
    }));
    paths.push(path);
  }

  for (const [id, [slug, name, about]] of used) {
    const path = `/ahsa/${slug}`, list = places.filter((p) => p.category_id === id);
    await writeFile(new URL(`ahsa/${slug}.html`, ROOT), page({
      path, nav, title: `${name} | ديرتي`, description: about, image: photos(list[0])[0],
      ld: { "@context": "https://schema.org", "@type": "ItemList", name, itemListElement: list.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE}/p/${p.id}`, name: flat(p.title) })) },
      body: `<h1>${esc(name)}</h1>\n<p class="m">${esc(about)}</p>\n<div class="g">${list.map(card).join("")}</div>\n<a class="b" href="/" style="margin-top:22px">افتح ديرتي وشوف الباقي</a>`
    }));
    paths.push(path);
  }

  if (event) {
    const path = "/ahsa/dates-festival", about = `${event.title}: ${event.meta.slice(0, 2).join("، ")}. التذاكر والفعاليات والموقع.`;
    await writeFile(new URL("ahsa/dates-festival.html", ROOT), page({
      path, nav, title: `${event.title}: الموعد والتذاكر والموقع | ديرتي`, description: about, image: event.photo,
      ld: { "@context": "https://schema.org", "@type": "Event", name: event.title, description: about, startDate: event.start, endDate: event.end, image: [full(event.photo)], location: { "@type": "Place", name: event.facts[0][1], hasMap: event.maps, address: { "@type": "PostalAddress", addressLocality: "الأحساء", addressCountry: "SA" } } },
      body: `<img class="hero" src="${esc(event.photo)}" alt="${esc(event.title)}">\n<h1>${esc(event.title)}</h1>\n<dl>${event.facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>\n<h2>وش فيه؟</h2>\n<ul>${event.has.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>\n<p class="m">${esc(event.note)}</p>\n<a class="b" href="${esc(event.maps)}" rel="noopener">الموقع على الخريطة</a>\n<a class="b o" href="/">أماكن الأحساء في ديرتي</a>`
    }));
    paths.push(path);
  }

  await writeFile(new URL("sitemap.xml", ROOT), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map((x) => `<url><loc>${SITE}${x}</loc></url>`).join("\n")}\n</urlset>\n`);
  await writeFile(new URL("pages.json", ROOT), JSON.stringify({ state: stateOf(places) }));
  return paths.length;
}
