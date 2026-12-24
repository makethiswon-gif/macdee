// 맥디 블로그 체크 — PC 작업기.
// 네이버 조회는 전부 여기서 천천히 한다: 통합검색은 한 번에 하나, 25~45초 간격, 하루 상한. 403·429 가 오면 몇 시간 쉰다(막힌 것을 돌아가지 않는다).
// 사이트(makethis1.com/blogcheck)와는 Supabase Storage 비공개 버킷 'blogcheck' 로만 주고받는다.
//   blogs.json(사이트가 씀) · queue/<id>.json(사이트가 넣고 여기서 치움) · results/<id>.json · board.json · hot.json · audio/<id>.wav
// 실행: node worker.mjs   (한 번만 돌리고 끝내기: node worker.mjs --once)
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const HOME = process.env.BLOGCHECK_HOME || path.dirname(fileURLToPath(import.meta.url));
const readEnv = (p) => { try { return Object.fromEntries(fs.readFileSync(p, "utf8").split(/\r?\n/).map((l) => l.match(/^([A-Z_]+)=(.*)$/)).filter(Boolean).map((m) => [m[1], m[2].trim().replace(/^"|"$/g, "")])); } catch { return {}; } };
const own = readEnv(path.join(HOME, ".env"));
const env = { ...readEnv(own.MACDEE_ENV || "C:/Users/incbc/.gemini/antigravity/scratch/macdee/.env.local"), ...own };
const SB = env.NEXT_PUBLIC_SUPABASE_URL, KEY = env.SUPABASE_SERVICE_ROLE_KEY, BUCKET = "blogcheck";
if (!SB || !KEY) { console.error("Supabase 설정을 찾지 못했습니다."); process.exit(1); }
const ADS = env.SEARCHAD_CUSTOMER_ID && env.SEARCHAD_API_KEY && env.SEARCHAD_SECRET_KEY;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const now = () => new Date().toISOString();
const kst = (d = new Date()) => new Date(new Date(d).getTime() + 9 * 3600e3).toISOString().slice(0, 10);
const ago = (iso) => (iso ? Date.now() - new Date(iso).getTime() : Infinity);
const HOUR = 3600e3, DAY = 24 * HOUR;
const log = (...a) => { const l = `${new Date().toLocaleString("ko-KR")} ${a.join(" ")}`; console.log(l); try { fs.appendFileSync(path.join(HOME, "worker.log"), l + "\n"); } catch { /* */ } };

// ── 저장소 ──
const H = { Authorization: `Bearer ${KEY}`, apikey: KEY };
const api = (m, p, body, h = {}) => fetch(`${SB}/storage/v1/${p}`, { method: m, headers: { ...H, ...h }, body, signal: AbortSignal.timeout(30000) });
const put = async (p, data, type = "application/json") => { const r = await api("POST", `object/${BUCKET}/${p}`, type === "application/json" ? JSON.stringify(data) : data, { "Content-Type": type, "x-upsert": "true", "cache-control": "no-cache" }); if (!r.ok) throw new Error(`저장 실패 ${p} ${r.status}`); };
const get = async (p) => { const r = await api("GET", `object/${BUCKET}/${p}?t=${Date.now()}`); if (r.status === 400 || r.status === 404) return null; if (!r.ok) throw new Error(`읽기 실패 ${p} ${r.status}`); return r.json(); };
const list = async (prefix) => { const r = await api("POST", `object/list/${BUCKET}`, JSON.stringify({ prefix, limit: 100, sortBy: { column: "name", order: "asc" } }), { "Content-Type": "application/json" }); if (!r.ok) throw new Error(`목록 실패 ${r.status}`); return (await r.json()).filter((x) => x.name.endsWith(".json")).map((x) => x.name); };
const ensureBucket = async () => { const r = await api("GET", `bucket/${BUCKET}`); if (r.ok) { if ((await r.json()).public) throw new Error("버킷이 공개 상태입니다"); return; } const c = await api("POST", "bucket", JSON.stringify({ id: BUCKET, name: BUCKET, public: false }), { "Content-Type": "application/json" }); if (!c.ok) throw new Error("버킷 만들기 실패 " + c.status); };

// ── 이 PC에 남기는 상태 ──
const STATE = path.join(HOME, "state.json");
const S = { blogs: {}, lastSearch: 0, blockedUntil: 0, blocks: 0, day: "", used: 0, hot: [], ...(fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, "utf8")) : {}) };
const save = () => { fs.writeFileSync(STATE + ".tmp", JSON.stringify(S)); fs.renameSync(STATE + ".tmp", STATE); };
let managed = [], lastPublish = 0, doing = "쉬는 중";
const LIMIT = Number(env.BLOGCHECK_DAILY || 400);
const publish = async (force) => {
    save();
    if (!force && Date.now() - lastPublish < 60e3) return;
    lastPublish = Date.now();
    await put("board.json", { worker: { at: now(), doing, used: S.day === kst() ? S.used : 0, limit: LIMIT, blockedUntil: S.blockedUntil > Date.now() ? new Date(S.blockedUntil).toISOString() : null, ads: !!ADS, open: !!OPEN, tts: !!env.GEMINI_API_KEY, left: todo().length }, blogs: managed.map((b) => S.blogs[b.id]).filter(Boolean) }).catch((e) => log("게시 실패", e.message));
};

// ── 네이버 ──
const UA = { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36", "Accept-Language": "ko-KR,ko;q=0.9" };
class Blocked extends Error {}
const web = async (u, ref) => { const r = await fetch(u, { headers: { ...UA, ...(ref ? { Referer: ref } : {}) }, signal: AbortSignal.timeout(20000) }); const t = await r.text(); if (!r.ok) throw new Error(`응답 ${r.status} ${new URL(u).host}`); return t; };
const dec = (s) => s.replace(/<[^>]+>/g, "").replace(/&quot;/g, '"').replace(/&#39;|&#x27;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").trim();

/** 통합검색 블로그 탭 1쪽(약 30개). 나온 순서대로 { blog, no, url }. */
async function search(q, tick) {
    if (S.day !== kst()) { S.day = kst(); S.used = 0; }
    if (S.blockedUntil > Date.now()) throw new Blocked(`네이버가 조회를 막아 ${new Date(S.blockedUntil).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })}까지 쉽니다.`);
    if (S.used >= LIMIT) throw new Blocked("오늘 조회 한도를 다 썼습니다. 내일 이어서 합니다.");
    const wait = S.lastSearch + 25e3 + Math.random() * 20e3 - Date.now();
    if (wait > 0) { if (tick) await tick(Math.ceil(wait / 1000)); await sleep(wait); }
    S.lastSearch = Date.now(); S.used++;
    const r = await fetch("https://search.naver.com/search.naver?ssc=tab.blog.all&query=" + encodeURIComponent(q), { headers: UA, signal: AbortSignal.timeout(20000) });
    if (r.status === 403 || r.status === 429) { S.blocks++; S.blockedUntil = Date.now() + Math.min(24, 3 * 2 ** (S.blocks - 1)) * HOUR; save(); log("네이버가 막음", r.status, "→ 쉼"); throw new Blocked("네이버가 조회를 막아 몇 시간 쉽니다."); }
    if (!r.ok) throw new Error("검색 응답 " + r.status);
    S.blocks = 0;
    const h = await r.text(), seen = new Set(), items = [];
    for (const m of h.matchAll(/https?:\/\/(?:m\.)?(blog\.naver\.com\/([\w-]+)\/(\d{9,})|([\w-]+)\.tistory\.com\/(?:entry\/[^"'\\<\s?#]+|\d+)|in\.naver\.com\/[\w.-]+\/contents\/\w+\/\d+)/g)) { const k = m[2] ? `${m[2]}/${m[3]}` : m[0]; if (!seen.has(k)) { seen.add(k); items.push({ blog: m[2] || "", no: m[3] || "", kind: m[2] ? "N" : m[4] ? "T" : "I", url: m[0] }); } }
    return { items, limited: /청소년에게 노출하기 부적합/.test(h) };
}

const info = async (id) => { const r = JSON.parse(await web(`https://m.blog.naver.com/api/blogs/${id}`, `https://m.blog.naver.com/${id}`)).result; return { name: r.blogName, today: r.dayVisitorCount ?? null, total: r.totalVisitorCount ?? null, neighbors: r.subscriberCount ?? null, topic: r.blogDirectoryName || "", influencer: !!r.isNaverMateBlog }; };
const postPage = async (id, page, n = 30) => JSON.parse(await web(`https://m.blog.naver.com/api/blogs/${id}/post-list?categoryNo=0&itemCount=${n}&page=${page}`, `https://m.blog.naver.com/${id}`)).result.items.map((p) => ({ no: String(p.logNo), title: dec(p.titleWithInspectMessage || ""), date: new Date(p.addDate).toISOString(), cat: dec(p.categoryName || ""), likes: p.sympathyCnt ?? 0, comments: p.commentCnt ?? 0, photos: (p.thumbnailList || []).length }));
const visitors = async (id) => { const t = await web(`https://blog.naver.com/NVisitorgp4Ajax.nhn?blogId=${id}`).catch(() => ""); return [...t.matchAll(/id="(\d{8})"\s+cnt="(\d+)"/g)].map((m) => ({ d: `${m[1].slice(0, 4)}-${m[1].slice(4, 6)}-${m[1].slice(6)}`, n: +m[2] })); };
/** 글 하나의 태그. 여러 글을 한꺼번에 물으면 빈 목록이 온다(2026-12-25 확인). */
const tagsOf = async (id, no) => { const t = await web(`https://blog.naver.com/BlogTagListInfo.naver?blogId=${id}&logNoList=${no}&logType=mylog`, `https://blog.naver.com/${id}`), m = t.match(/"tagName"\s*:\s*"([^"]*)"/); if (!/"taglist"/.test(t)) throw new Error("태그 응답 형식이 다릅니다"); return m ? decodeURIComponent(m[1].replace(/\+/g, " ")).split(",").map((x) => x.trim()).filter(Boolean) : []; };
/** 네이버 개발자 검색 API(총 문서 수·쇼핑 상품 수). 키가 있을 때만. */
const OPEN = env.OPENAPI_CLIENT_ID && env.OPENAPI_CLIENT_SECRET;
const openTotal = async (kind, q) => { const r = await fetch(`https://openapi.naver.com/v1/search/${kind}.json?display=1&query=${encodeURIComponent(q)}`, { headers: { "X-Naver-Client-Id": env.OPENAPI_CLIENT_ID, "X-Naver-Client-Secret": env.OPENAPI_CLIENT_SECRET }, signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error("네이버 개발자 API 응답 " + r.status); return (await r.json()).total ?? null; };
/** 블로그 문서 수. 키가 없으면 블로그 홈 검색을 쓰는데, 거기서는 1,000에서 잘린다(cap). */
const docs = async (q) => {
    if (OPEN) return { n: await openTotal("blog", q), cap: false };
    const t = await web(`https://section.blog.naver.com/ajax/SearchList.naver?countPerPage=7&currentPage=1&keyword=${encodeURIComponent(q)}&orderBy=sim&type=post`, "https://section.blog.naver.com/Search/Post.naver"), n = JSON.parse(t.replace(/^\)\]\}',?\s*/, "")).result.totalCount ?? null;
    return { n, cap: n >= 1000 };
};
const suggest = async (q) => {
    const [a, b] = await Promise.all([
        web(`https://ac.search.naver.com/nx/ac?q=${encodeURIComponent(q)}&con=1&frm=nv&ans=2&r_format=json&r_enc=UTF-8&r_unicode=0&t_koreng=1&run=2&rev=4&q_enc=UTF-8&st=100`).then((t) => (JSON.parse(t).items || []).flat().map((x) => x[0])).catch(() => []),
        web(`https://suggestqueries.google.com/complete/search?client=chrome&hl=ko&ie=UTF-8&oe=UTF-8&q=${encodeURIComponent(q)}`).then((t) => JSON.parse(t)[1]).catch(() => []),
    ]);
    return [...new Map([...a.map((k) => [k, "네이버"]), ...b.filter((k) => typeof k === "string" && !/^https?:/.test(k)).map((k) => [k, "구글"])].reverse()).entries()].reverse().map(([k, from]) => ({ k, from }));
};

// ── 네이버 검색광고 API(검색량). 키가 있을 때만. ──
const num = (v) => (typeof v === "number" ? v : /</.test(String(v)) ? 5 : Number(v) || 0);
async function volumes(hints) {
    if (!ADS) return null;
    const ts = String(Date.now()), p = "/keywordstool", sig = crypto.createHmac("sha256", env.SEARCHAD_SECRET_KEY).update(`${ts}.GET.${p}`).digest("base64");
    const r = await fetch(`https://api.searchad.naver.com${p}?hintKeywords=${encodeURIComponent(hints.map((k) => k.replace(/\s+/g, "")).join(","))}&showDetail=1`, { headers: { "X-Timestamp": ts, "X-API-KEY": env.SEARCHAD_API_KEY, "X-Customer": env.SEARCHAD_CUSTOMER_ID, "X-Signature": sig }, signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error("검색광고 API 응답 " + r.status);
    return (await r.json()).keywordList.map((k) => ({ k: k.relKeyword, pc: num(k.monthlyPcQcCnt), mo: num(k.monthlyMobileQcCnt), sum: num(k.monthlyPcQcCnt) + num(k.monthlyMobileQcCnt), comp: k.compIdx, ctrPc: k.monthlyAvePcCtr, ctrMo: k.monthlyAveMobileCtr, ads: k.plAvgDepth }));
}
const volMap = async (keys) => { const out = {}; if (!ADS) return out; for (let i = 0; i < keys.length; i += 5) { const part = keys.slice(i, i + 5), v = await volumes(part); for (const k of part) out[k] = v.find((x) => x.k === k.replace(/\s+/g, "").toUpperCase()) || null; await sleep(400); } return out; };

// ── 지수(자체 추정) ── 네이버 공식 값이 아니다. 공개된 숫자만으로 0~100점을 매기고 11단계로 나눈다.
const lg = (v, top) => Math.min(1, Math.log10((v || 0) + 1) / Math.log10(top));
function level({ avg, neighbors, posts, rate }) {
    const m = posts.filter((p) => ago(p.date) < 30 * DAY), react = m.length ? m.reduce((s, p) => s + p.likes + p.comments, 0) / m.length : 0;
    const parts = [["방문자", 40, avg == null ? null : lg(avg, 10000)], ["이웃", 20, neighbors == null ? null : lg(neighbors, 30000)], ["꾸준함", 15, Math.min(1, m.length / 20)], ["반응", 10, lg(react, 150)], ["노출률", 15, rate]].filter((p) => p[2] != null);
    const w = parts.reduce((s, p) => s + p[1], 0), score = w ? (parts.reduce((s, p) => s + p[1] * p[2], 0) / w) * 100 : 0, step = 100 / 11, lv = Math.min(10, Math.floor(score / step));
    return { level: lv, exp: lv === 10 ? 100 : Math.round(((score - lv * step) / step) * 100), score: Math.round(score * 10) / 10, parts: parts.map(([n, max, v]) => ({ n, max, v: Math.round(v * max * 10) / 10 })), month: m.length };
}
const average = (days) => { const d = days.filter((x) => x.d !== kst()); return d.length ? Math.round(d.reduce((s, x) => s + x.n, 0) / d.length) : null; };
/** 날짜별 방문자를 숨긴 블로그: 오늘 방문자를 하루치로 어림한다. 오전 9시 전에는 너무 적어 어림하지 않는다. */
const guess = (today) => { const h = (new Date(Date.now() + 9 * HOUR).getTime() % DAY) / HOUR; return today == null || h < 9 ? null : Math.round((today * 24) / h); };
const quick = async (id) => { const i = await info(id); await sleep(700); const posts = await postPage(id, 1, 24).catch(() => []); await sleep(500); const avg = average(await visitors(id)); const day = avg ?? guess(i.today); return { id, ...i, avg: day, ...level({ avg: day, neighbors: i.neighbors, posts, rate: null }), last: posts[0]?.date || null, at: now() }; };

function finish(b) {
    const m = b.posts.filter((p) => p.st && p.st !== "wait" && ago(p.date) < 31 * DAY);
    b.rate = m.length ? m.filter((p) => p.st === "good").length / m.length : null;
    const keys = Object.keys(b.totals).sort(), a = keys[0], z = keys.at(-1), gap = (new Date(z) - new Date(a)) / DAY;
    b.avg = average(b.visitors) ?? (gap >= 1 ? Math.round((b.totals[z] - b.totals[a]) / gap) : guess(b.today));
    Object.assign(b, level({ avg: b.avg, neighbors: b.neighbors, posts: b.posts, rate: m.length >= 5 ? b.rate : null })); // 몇 편만 잰 노출률로 지수가 뛰지 않게
    for (const p of b.posts) p.score = Math.round((({ good: 0.6, soso: 0.3 }[p.st] ?? 0) + 0.2 * lg(p.likes + p.comments, 60) + 0.1 * Math.min(1, p.photos / 3) + 0.1 * Math.min(1, (p.tags || []).length / 5)) * 100) / 100;
}

async function refresh(id) {
    const old = S.blogs[id] || { id, posts: [], totals: {}, visitors: [] }, i = await info(id); await sleep(1500);
    let posts = [];
    for (let page = 1; page <= 3; page++) { const got = await postPage(id, page); posts.push(...got); await sleep(1500); if (got.length < 30 || ago(got.at(-1).date) > 45 * DAY) break; }
    posts = posts.filter((p) => ago(p.date) < 45 * DAY || posts.indexOf(p) < 15);
    const merged = posts.map((p) => { const o = old.posts.find((x) => x.no === p.no); const moved = o && o.title !== p.title; return { ...o, ...p, tags: o?.tags || [], ...(moved ? { titleChangedAt: now(), oldTitle: o.title, checkedAt: null, tagged: false } : {}) }; });
    const b = { ...old, id, ...i, posts: merged, visitors: await visitors(id), totals: { ...old.totals, ...(i.total != null ? { [kst()]: i.total } : {}) }, updatedAt: now() };
    finish(b); S.blogs[id] = b; log("새로 읽음", id, "글", merged.length, "Lv", b.level);
}

/** 제목을 따옴표로 검색해 나오면 Good, 그냥 검색해야 나오면 SoSo, 둘 다 없으면 Bad. 새 글·제목 고친 글은 대기. */
async function check(id, p, tick) {
    const t = p.title.replace(/["“”]/g, ""), at = (r) => r.items.findIndex((x) => x.no === p.no) + 1;
    const a = await search(`"${t}"`, tick); let st = "good", rank = at(a), limited = a.limited && !a.items.length;
    if (!rank) { const b = await search(t, tick); rank = at(b); st = rank ? "soso" : "bad"; limited ||= b.limited && !b.items.length; }
    if (st === "bad" && !limited && (ago(p.date) < 2 * DAY || ago(p.titleChangedAt) < 7 * DAY)) st = "wait";
    if (p.st && p.st !== st) p.history = [...(p.history || []), { st, at: now() }].slice(-10);
    Object.assign(p, { st, rank: rank || null, limited, checkedAt: now() }); finish(S.blogs[id]);
    log("노출", id, st, limited ? "(제한 검색어)" : "", p.title);
}
const due = (p) => (p.force ? 0 : !p.checkedAt ? 1 : ago(p.checkedAt) > (p.st === "good" ? 7 : 1) * DAY ? 2 : 9);
const untagged = () => { for (const b of managed) { const p = (S.blogs[b.id]?.posts || []).find((x) => !x.tagged); if (p) return { id: b.id, p }; } return null; };
function todo() { return managed.flatMap((b) => (S.blogs[b.id]?.posts || []).filter((p) => ago(p.date) < 31 * DAY && due(p) < 9).map((p) => ({ id: b.id, p }))).sort((x, y) => due(x.p) - due(y.p) || y.p.date.localeCompare(x.p.date)); }

// ── 사이트가 맡긴 일 ──
const NEED = "검색량은 네이버 검색광고 API 키를 연결해야 나옵니다.";
const jobs = {
    async blogs() { await loadBlogs(); for (const b of managed) if (!S.blogs[b.id]) await refresh(b.id); return { ok: true }; },
    async refresh({ blogId }) { for (const b of managed) if (!blogId || b.id === blogId) await refresh(b.id); return { ok: true }; },
    async recheck({ blogId, nos }) { let n = 0; for (const p of S.blogs[blogId]?.posts || []) if (nos?.includes(p.no)) { p.force = true; n++; } return { queued: n }; },
    async rank({ blogId, no, keyword }, tick) {
        const r = await search(keyword, tick), p = S.blogs[blogId]?.posts.find((x) => x.no === no), vol = (await volMap([keyword]).catch(() => ({})))[keyword];
        const res = { rank: r.items.findIndex((x) => x.no === no) + 1 || null, of: r.items.length, limited: r.limited && !r.items.length, pc: vol?.pc ?? null, mo: vol?.mo ?? null, sum: vol?.sum ?? null, at: now() };
        if (p) p.ranks = { ...p.ranks, [keyword]: res }; return res;
    },
    async keyword({ keywords, ranks }, tick) {
        const vols = await volMap(keywords), rows = [];
        for (const k of keywords) {
            await tick(null, `${k} (${rows.length + 1}/${keywords.length})`);
            const [d, related] = [await docs(k), (await suggest(k)).filter((x) => x.k !== k)]; let top = null, limited = false;
            if (ranks) { const r = await search(k, tick); limited = r.limited && !r.items.length; top = r.items.slice(0, 10).map((x) => ({ kind: x.kind, blog: x.blog, url: x.url, ours: managed.some((b) => b.id === x.blog) })); }
            const v = vols[k]; rows.push({ k, pc: v?.pc ?? null, mo: v?.mo ?? null, sum: v?.sum ?? null, docs: d.n, docsCap: d.cap, ratio: v?.sum && d.n != null && !d.cap ? d.n / v.sum : null, related, top, limited }); await sleep(1200);
        }
        return { rows, note: ADS ? null : NEED };
    },
    async kwindex({ keyword }, tick) {
        const r = await search(keyword, tick), rows = [];
        const top = r.items.filter((x) => x.kind === "N").slice(0, 15);
        for (const [i, x] of top.entries()) { await tick(null, `상위 블로그 ${i + 1}/${top.length}`); const q = await quick(x.blog).catch(() => null); await sleep(900); let post = null; if (q) post = (await postPage(x.blog, 1, 30).catch(() => [])).find((p) => p.no === x.no); rows.push({ rank: r.items.indexOf(x) + 1, ...x, name: q?.name, level: q?.level ?? null, score: q?.score ?? null, avg: q?.avg ?? null, neighbors: q?.neighbors ?? null, title: post?.title || null, date: post?.date || null, ours: managed.some((b) => b.id === x.blog) }); await sleep(900); }
        const lv = rows.filter((x) => x.score != null), score = lv.length ? lv.reduce((s, x) => s + x.score, 0) / lv.length : null, related = await suggest(keyword), v = (await volMap([keyword]).catch(() => ({})))[keyword];
        const rel = ADS ? (await volumes([keyword]).catch(() => [])).slice(0, 40) : related.map((x) => ({ k: x.k }));
        return { keyword, limited: r.limited && !r.items.length, rows, avgScore: score, avgLevel: score == null ? null : Math.min(10, Math.floor(score / (100 / 11))), vol: v || null, related: rel, ours: managed.map((b) => S.blogs[b.id]).filter(Boolean).map((b) => ({ id: b.id, level: b.level, score: b.score, chance: score == null ? null : b.score >= score + 5 ? "높음" : b.score >= score - 8 ? "보통" : "낮음" })), note: ADS ? null : NEED };
    },
    async gold({ keyword, min = 100 }, tick) {
        if (!ADS) throw new Error(NEED);
        const pool = (await volumes([keyword])).filter((x) => x.sum >= min).sort((a, b) => b.sum - a.sum).slice(0, 60), rows = [];
        for (const [i, x] of pool.entries()) { if (i % 5 === 0) await tick(null, `문서 수 확인 ${i}/${pool.length}`); const d = await docs(x.k).catch(() => null); if (d?.n != null) rows.push({ ...x, docs: d.n, docsCap: d.cap, ratio: d.cap ? null : d.n / x.sum }); await sleep(1300); }
        return { rows: rows.sort((a, b) => (a.ratio ?? 1e9) - (b.ratio ?? 1e9)).map((x) => ({ ...x, type: x.ratio == null ? "" : x.ratio < 0.1 ? "GOLD" : x.ratio < 0.5 ? "GOOD" : "" })) };
    },
    async recommend({ keyword, min = 100, max = 5000 }) { if (!ADS) throw new Error(NEED); return { rows: (await volumes([keyword])).filter((x) => x.sum >= min && x.sum <= max).sort((a, b) => b.sum - a.sum).slice(0, 200) }; },
    async infinite({ keyword }, tick) {
        const seen = new Map([[keyword, { k: keyword, depth: 0, from: "입력" }]]), q = [keyword]; let n = 0;
        while (q.length && n < 40 && seen.size < 300) { const k = q.shift(); n++; for (const s of await suggest(k)) if (!seen.has(s.k)) { seen.set(s.k, { ...s, depth: seen.get(k).depth + 1 }); q.push(s.k); } if (n % 5 === 0) await tick(null, `${seen.size}개 찾음`); await sleep(700); }
        const rows = [...seen.values()].slice(1), v = await volMap(rows.slice(0, 100).map((r) => r.k)).catch(() => ({}));
        if (OPEN) for (const [i, r] of rows.slice(0, 100).entries()) { if (i % 10 === 0) await tick(null, `문서·상품 수 확인 ${i}/${Math.min(100, rows.length)}`); r.docs = await openTotal("blog", r.k).catch(() => null); await sleep(200); r.shop = await openTotal("shop", r.k).catch(() => null); await sleep(200); }
        return { rows: rows.map((r) => ({ ...r, ratio: v[r.k]?.sum && r.docs != null ? r.docs / v[r.k].sum : null, pc: v[r.k]?.pc ?? null, mo: v[r.k]?.mo ?? null, sum: v[r.k]?.sum ?? null })), note: ADS ? null : NEED };
    },
    async level({ blogIds }, tick) { const rows = []; for (const id of blogIds.slice(0, 20)) { await tick(null, id); rows.push(await quick(id).catch((e) => ({ id, error: e.message }))); await sleep(1200); } return { rows }; },
    async tts({ text, voice, voiceB, style, model }, tick, id) {
        if (!env.GEMINI_API_KEY) throw new Error("제미나이 키가 이 PC에 없습니다.");
        await tick(null, "목소리를 만드는 중"); const one = (v) => ({ prebuiltVoiceConfig: { voiceName: v } });
        const speechConfig = voiceB ? { multiSpeakerVoiceConfig: { speakerVoiceConfigs: [{ speaker: "A", voiceConfig: one(voice) }, { speaker: "B", voiceConfig: one(voiceB) }] } } : { voiceConfig: one(voice) };
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model === "lite" ? "gemini-3.8-flash-lite-tts" : "gemini-3.8-flash-tts"}:generateContent`, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY }, body: JSON.stringify({ contents: [{ parts: [{ text: (style ? `${style} 말투로 읽어 주세요:\n` : "") + text }] }], generationConfig: { responseModalities: ["AUDIO"], speechConfig } }), signal: AbortSignal.timeout(180000) });
        const d = await r.json(); if (!r.ok) throw new Error(`제미나이 응답 ${r.status}: ${(d.error?.message || "").slice(0, 160)}`);
        const part = d.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData; if (!part) throw new Error("음성이 비어 있습니다.");
        const pcm = Buffer.from(part.data, "base64"); let wav = pcm;
        if (!/wav/i.test(part.mimeType)) { const rate = Number(part.mimeType.match(/rate=(\d+)/)?.[1] || 24000), h = Buffer.alloc(44); h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(pcm.length, 40); wav = Buffer.concat([h, pcm]); }
        await put(`audio/${id}.wav`, wav, "audio/wav"); return { audio: `audio/${id}.wav`, seconds: Math.round(wav.length / 48000) };
    },
};

async function runQueue() {
    const names = await list("queue"); if (!names.length) return false;
    for (const name of names) {
        const job = await get(`queue/${name}`); if (!job) continue;
        const id = name.replace(/\.json$/, ""), head = { id, type: job.type, input: job.input, createdAt: job.createdAt }; let last = 0;
        const tick = async (sec, msg) => { if (Date.now() - last < 4000) return; last = Date.now(); await put(`results/${id}.json`, { ...head, status: "running", progress: msg || `네이버 조회 차례를 기다리는 중(약 ${sec}초)` }).catch(() => {}); };
        doing = `요청 처리: ${job.type}`; log("요청", job.type, JSON.stringify(job.input).slice(0, 120));
        let out; try { if (!Object.hasOwn(jobs, job.type)) throw new Error("모르는 작업입니다."); out = { ...head, status: "done", result: await jobs[job.type](job.input || {}, tick, id), doneAt: now() }; } catch (e) { out = { ...head, status: "error", error: e.message, doneAt: now() }; log("요청 실패", job.type, e.message); }
        await put(`results/${id}.json`, out); await api("DELETE", `object/${BUCKET}/queue/${name}`); await publish(true);
    }
    doing = "쉬는 중"; return true;
}

async function hot() {
    const x = await web("https://trends.google.com/trending/rss?geo=KR"), tag = (s, n) => dec((s.match(new RegExp(`<${n}>([\\s\\S]*?)</${n}>`)) || [, ""])[1].replace(/<!\[CDATA\[|\]\]>/g, ""));
    const items = [...x.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 20).map(([, s]) => ({ k: tag(s, "title"), traffic: tag(s, "ht:approx_traffic"), news: [...s.matchAll(/<ht:news_item>([\s\S]*?)<\/ht:news_item>/g)].slice(0, 3).map(([, n]) => ({ t: tag(n, "ht:news_item_title"), u: tag(n, "ht:news_item_url"), s: tag(n, "ht:news_item_source") })) }));
    if (items.length) { S.hot = [{ at: now(), items }, ...S.hot].slice(0, 48); await put("hot.json", S.hot.map((h, i) => (i ? { at: h.at, items: h.items.map(({ k, traffic }) => ({ k, traffic })) } : h))); }
}
/** 작업기가 만든 요청 결과와 음성은 7일 뒤 지운다(번호 앞 13자리가 만든 시각). */
async function tidy() { for (const dir of ["results", "audio"]) { const res = await api("POST", `object/list/${BUCKET}`, JSON.stringify({ prefix: dir, limit: 100, sortBy: { column: "name", order: "asc" } }), { "Content-Type": "application/json" }); if (!res.ok) continue; for (const f of await res.json()) if (/^\d{13}-[\da-f]{8}\.(json|wav)$/.test(f.name) && Date.now() - Number(f.name.slice(0, 13)) > 7 * DAY) await api("DELETE", `object/${BUCKET}/${dir}/${f.name}`); } }
async function loadBlogs() { const d = await get("blogs.json"); if (d?.blogs) managed = d.blogs.filter((b) => /^[\w-]{2,40}$/.test(b.id)); }

// ── 한 대에서 하나만 ──
const LOCK = path.join(HOME, "worker.pid");
if (fs.existsSync(LOCK)) { const pid = Number(fs.readFileSync(LOCK, "utf8")); try { if (Date.now() - fs.statSync(STATE).mtimeMs > 12 * 60e3) throw 0; process.kill(pid, 0); console.log("이미 켜져 있습니다."); process.exit(0); } catch { /* 예전에 꺼진 것 */ } }
fs.writeFileSync(LOCK, String(process.pid));

await ensureBucket(); await loadBlogs(); log("작업기 시작 · 블로그", managed.length, "· 검색량 API", ADS ? "연결됨" : "없음"); await publish(true);
const once = process.argv.includes("--once"); let lastPoll = 0, active = Date.now(), lastHot = 0, lastList = Date.now();
for (;;) {
    try {
        if (Date.now() - lastPoll > (Date.now() - active < 10 * 60e3 ? 8e3 : 30e3)) { lastPoll = Date.now(); if (await runQueue()) active = Date.now(); }
        if (Date.now() - lastList > 10 * 60e3) { lastList = Date.now(); await loadBlogs(); if (S.tidied !== kst()) { S.tidied = kst(); await tidy(); } }
        const stale = managed.find((b) => ago(S.blogs[b.id]?.updatedAt) > 6 * HOUR);
        const ready = Date.now() > S.blockedUntil && Date.now() > S.lastSearch + 27e3 && (S.day !== kst() || S.used < LIMIT);
        if (Date.now() - lastHot > 30 * 60e3) { lastHot = Date.now(); await hot(); }
        else if (stale) { doing = `${stale.id} 글 목록 읽는 중`; await refresh(stale.id).catch((e) => { S.blogs[stale.id] = { id: stale.id, posts: [], totals: {}, visitors: [], ...S.blogs[stale.id], updatedAt: now(), error: e.message }; log("읽기 실패", stale.id, e.message); }); await publish(true); }
        else if (ready && todo().length) { const t = todo()[0]; { doing = `노출 확인: ${t.p.title.slice(0, 30)}`; delete t.p.force; await check(t.id, t.p); await publish(); } }
        else if (untagged()) { const t = untagged(); await sleep(2000); t.p.tagged = true; await tagsOf(t.id, t.p.no).then((v) => { t.p.tags = v; finish(S.blogs[t.id]); }).catch((e) => log("태그 실패", t.p.no, e.message)); await publish(); }
        else if (!todo().length) { doing = "쉬는 중"; if (once) break; }
        if (Date.now() - lastPublish > 5 * 60e3) await publish(true);
    } catch (e) { if (!(e instanceof Blocked)) log("오류", e.message); await sleep(3000); if (e instanceof Blocked) await publish(true); }
    await sleep(1500);
}
await publish(true);
