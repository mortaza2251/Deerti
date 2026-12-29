// ديرتي: ينسخ صور الأماكن المنشورة إلى public/img وقت النشر، حتى تنفتح من Cloudflare بدل Supabase.
// يشتغل لحاله مع wrangler deploy. الصور ما تنحفظ في المستودع، والصورة المحذوفة ما تنزل مع النشر اللي بعده.
import { mkdir, writeFile, rm } from "node:fs/promises";
import { loadPlaces, stateOf, buildPages } from "./pages.mjs";

const SUPABASE = "https://otkawiswthtypehwyvsu.supabase.co";
const KEY = "sb_publishable_dDkBxjNfAJDfA4rfEDEw8A_FNYliAxC";
const SITE = "https://deerti.jo0oker-10.workers.dev";
const PUBLIC = `${SUPABASE}/storage/v1/object/public/Places/uploads/`;
const OUT = new URL("../public/img/", import.meta.url);
const SAFE = /^[\w-]+\.(jpe?g|png|webp|gif|avif)$/i;
const HERO = "Ahsa.jpg";

async function get(url, options = {}, tries = 3) {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(url, { ...options, signal: AbortSignal.timeout(30000) });
      if (res.status < 500 || i >= tries) return res;
    } catch (error) { if (i >= tries) throw error; }
    await new Promise((r) => setTimeout(r, i * 1500));
  }
}

async function wantedNames() {
  const names = new Set([HERO]);
  for (let from = 0; ; from += 1000) {
    const res = await get(`${SUPABASE}/rest/v1/places?status=eq.approved&select=images,image_url&order=id&limit=1000&offset=${from}`, { headers: { apikey: KEY } });
    if (!res.ok) throw new Error(`places HTTP ${res.status}`);
    const rows = await res.json();
    for (const row of rows) for (const url of [...(row.images || []), row.image_url]) {
      const name = String(url || "").startsWith(PUBLIC) ? url.slice(PUBLIC.length) : "";
      if (SAFE.test(name)) names.add(name);
    }
    if (rows.length < 1000) return [...names].sort();
  }
}

async function liveNames() {
  try {
    const res = await get(`${SITE}/img/index.json?t=${Date.now()}`);
    return res.ok ? await res.json() : [];
  } catch { return []; }
}

async function image(url) {
  const res = await get(url);
  if (!res.ok || !String(res.headers.get("content-type")).startsWith("image/")) return null;
  const body = Buffer.from(await res.arrayBuffer());
  return body.length > 100 && body.length < 24 * 1024 * 1024 ? body : null;
}

// صفحات قوقل: تتحدث إذا تغير اسم مكان أو نبذته أو انحذف
async function pagesChanged() {
  try {
    const [places, res] = await Promise.all([loadPlaces(), get(`${SITE}/pages.json?t=${Date.now()}`)]);
    if (res.status === 404) return true;
    return res.ok && (await res.json()).state !== stateOf(places);
  } catch (error) { console.error("pages check:", error.message); return false; }
}

const [wanted, live] = await Promise.all([wantedNames(), liveNames()]);

if (process.argv[2] === "check") {
  const changed = JSON.stringify(wanted) !== JSON.stringify(live) || await pagesChanged();
  console.log(changed ? "changed" : "same");
} else if (process.env.WRANGLER_COMMAND !== "dev" && process.env.WRANGLER_COMMAND !== "types") {
  await rm(OUT, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  const onSite = new Set(live), queue = [...wanted], done = [], count = { site: 0, supabase: 0, failed: 0 };
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (let name; (name = queue.pop()); ) {
      let body = null;
      try { if (onSite.has(name) && (body = await image(`${SITE}/img/${name}`))) count.site++; } catch {}
      try { if (!body && (body = await image(PUBLIC + name))) count.supabase++; } catch {}
      if (!body) { count.failed++; console.warn("skip", name); continue; }
      await writeFile(new URL(name, OUT), body);
      done.push(name);
    }
  }));
  // إذا فشل أغلبها نوقف النشر، والنسخة الشغالة تبقى مثل ما هي
  if (!done.includes(HERO) || done.length < wanted.length * 0.9) throw new Error(`photos incomplete: ${done.length}/${wanted.length}`);
  await writeFile(new URL("index.json", OUT), JSON.stringify(done.sort()));
  console.log("photos", done.length, JSON.stringify(count));
  // إذا تعطلت الصفحات ما يتوقف التطبيق
  try { console.log("pages", await buildPages(await loadPlaces())); } catch (error) { console.warn("pages skipped:", error.message); }
}
