// 맥디(aimacdee.com, 별도 프로젝트 macdee-stock)의 뉴스와 시황, 공식 발표 제목 보관함.
// 2026-12-23 대표 지시로 승인 방식: 자동 작업은 초안 보관함에만 쓰고, /admin/stock-news 에서 사람이 읽고 승인한 글만 공개 보관함으로 옮긴다.
import { createClient } from "@supabase/supabase-js";

export const PUBLIC_BUCKET = "macdee-news"; // 맥디가 읽는 곳. 주소를 알면 누구나 볼 수 있다
export const DRAFT_BUCKET = "macdee-news-drafts"; // 승인 전 초안. 서버만 읽는다

export interface Term { word: string; meaning: string }
export interface NewsItem { url: string; source: string; tickers: string[]; title: string; body: string[]; why: string; terms: Term[]; sourceTitle: string; id?: string; approvedAt?: number }
export interface Day { date: string; at: number; items: NewsItem[] }
export interface View { who: string; role: string; title: string; points: string[]; date: string; url: string; approvedAt?: number }
export interface Views { at: number; items: View[] }
interface Done { id: string; url: string; title: string; action: "publish" | "drop"; at: number }
export interface NewsDraft extends Day { done: Done[] }
export interface ViewsDraft extends Views { dropped: string[] }
/** 회사와 기관이 낸 발표의 제목. en 은 영어 원제목, at 은 발표 시각. */
export interface Wire { source: string; title: string; en: string; tickers: string[]; url: string; at: number; approvedAt?: number }
/** seen: 이미 살펴본 발표 주소. 다시 옮기지 않는다. */
export interface Wires { at: number; seen: string[]; items: Wire[] }

/** 한 원문에서 두 건을 쓰는 날이 있어 주소만으로는 글을 가릴 수 없다. id 가 없는 것은 승인 방식 전에 올라간 글이다. */
export const idOf = (i: NewsItem) => i.id ?? `${i.url} ${i.title}`;

const base = () => `${process.env.NEXT_PUBLIC_SUPABASE_URL!}/storage/v1/object`;
const storage = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!).storage;
export const seoulDay = (t: number) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(t);

/** 없는 파일이면 null. 그 밖의 실패는 던진다: null 로 넘기면 다음 쓰기가 지난 글을 통째로 지운다. */
export async function read<T>(bucket: string, name: string): Promise<T | null> {
    const secret = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const res = await fetch(`${base()}/${bucket}/${name}?t=${Date.now()}`, { headers: { apikey: secret, Authorization: `Bearer ${secret}` }, cache: "no-store", signal: AbortSignal.timeout(15000) });
    if (res.ok) return await res.json() as T;
    const why = await res.text();
    if (res.status === 404 || (res.status === 400 && /not.?found/i.test(why))) return null;
    throw new Error(`보관함 읽기 실패 ${name}: ${res.status} ${why.slice(0, 200)}`);
}

export async function write(bucket: string, name: string, value: unknown): Promise<void> {
    const { error } = await storage().from(bucket).upload(name, JSON.stringify(value), { contentType: "application/json", upsert: true, cacheControl: bucket === PUBLIC_BUCKET ? "60" : "0" });
    if (error) throw new Error(`저장 실패 ${name}: ${error.message}`);
}

/** 이미 있으면 그대로 둔다. */
export async function ensureBuckets(): Promise<void> {
    await storage().createBucket(PUBLIC_BUCKET, { public: true }).catch(() => null);
    await storage().createBucket(DRAFT_BUCKET, { public: false }).catch(() => null);
}

export const newsDraft = (date: string) => read<NewsDraft>(DRAFT_BUCKET, `news/${date}.json`);
export const liveNews = async () => (await read<{ days: Day[] }>(PUBLIC_BUCKET, "index.json")) ?? { days: [] };
export const liveViews = async (): Promise<Views> => (await read<Views>(PUBLIC_BUCKET, "views.json")) ?? { at: 0, items: [] };
export const viewsDraft = async (): Promise<ViewsDraft> => (await read<ViewsDraft>(DRAFT_BUCKET, "views.json")) ?? { at: 0, items: [], dropped: [] };

export const liveWire = async (): Promise<Wires> => (await read<Wires>(PUBLIC_BUCKET, "wire.json")) ?? { at: 0, seen: [], items: [] };
/** 승인 방식 전에는 공개 보관함의 seen 을 썼다. 초안 파일이 아직 없으면 그것을 이어받아 지난 발표를 다시 묻지 않는다. */
export const wireDraft = async (): Promise<Wires> => (await read<Wires>(DRAFT_BUCKET, "wire.json")) ?? { at: 0, seen: (await liveWire()).seen, items: [] };

/** 최근 며칠의 뉴스 초안. 새것부터. */
export async function recentDrafts(days: number, now = Date.now()): Promise<NewsDraft[]> {
    const dates = Array.from({ length: days }, (_, i) => seoulDay(now - i * 864e5));
    return (await Promise.all(dates.map(newsDraft))).filter((d): d is NewsDraft => !!d);
}

async function putDay(index: { days: Day[] }, day: Day): Promise<void> {
    const rest = index.days.filter((d) => d.date !== day.date);
    if (day.items.length) await write(PUBLIC_BUCKET, `days/${day.date}.json`, day);
    else { const { error } = await storage().from(PUBLIC_BUCKET).remove([`days/${day.date}.json`]); if (error) throw new Error(`지우기 실패: ${error.message}`); }
    await write(PUBLIC_BUCKET, "index.json", { days: (day.items.length ? [day, ...rest] : rest).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 400) });
}
/** 사이트에서 내린 글은 되살릴 수 있게 초안 보관함에 남긴다. */
const keepRemoved = (value: unknown) => write(DRAFT_BUCKET, `removed/${Date.now()}.json`, value);

export type NewsEdit = Pick<NewsItem, "title" | "body" | "why" | "terms">;
export type ViewEdit = Pick<View, "title" | "points">;
export class NotFound extends Error { }

/** 초안이면 올리고, 이미 올라가 있는 글이면 고친 내용과 확인 표시를 넣는다. */
export async function publishNews(date: string, id: string, edit: NewsEdit): Promise<void> {
    const now = Date.now(), index = await liveNews(), draft = await newsDraft(date), live = index.days.find((d) => d.date === date);
    const waiting = draft?.items.find((i) => idOf(i) === id), item = waiting ?? live?.items.find((i) => idOf(i) === id);
    if (!item) throw new NotFound("이미 처리한 글입니다.");
    const next: NewsItem = { ...item, ...edit, id, approvedAt: now }, has = live?.items.some((i) => idOf(i) === id);
    const items = live && has ? live.items.map((i) => (idOf(i) === id ? next : i)) : [...(live?.items ?? []), next].sort((a, b) => (idOf(a) < idOf(b) ? -1 : 1));
    await putDay(index, { date, at: live?.at ?? now, items });
    if (draft && waiting) await write(DRAFT_BUCKET, `news/${date}.json`, { ...draft, items: draft.items.filter((i) => idOf(i) !== id), done: [...draft.done, { id, url: item.url, title: edit.title, action: "publish", at: now }] } satisfies NewsDraft);
}

export async function dropNews(date: string, id: string): Promise<void> {
    const now = Date.now(), draft = await newsDraft(date), waiting = draft?.items.find((i) => idOf(i) === id);
    if (draft && waiting) return write(DRAFT_BUCKET, `news/${date}.json`, { ...draft, items: draft.items.filter((i) => idOf(i) !== id), done: [...draft.done, { id, url: waiting.url, title: waiting.title, action: "drop", at: now }] } satisfies NewsDraft);
    const index = await liveNews(), live = index.days.find((d) => d.date === date), item = live?.items.find((i) => idOf(i) === id);
    if (!live || !item) throw new NotFound("이미 처리한 글입니다.");
    await keepRemoved({ kind: "news", date, item });
    await putDay(index, { ...live, items: live.items.filter((i) => idOf(i) !== id) });
}

export async function publishView(url: string, who: string, edit: ViewEdit): Promise<void> {
    const now = Date.now(), live = await liveViews(), draft = await viewsDraft(), same = (v: View) => v.url === url && v.who === who;
    const waiting = draft.items.find(same), item = waiting ?? live.items.find(same);
    if (!item) throw new NotFound("이미 처리한 글입니다.");
    const fresh = (v: View) => now - Date.parse(v.date) < 14 * 864e5 || now - (v.approvedAt ?? 0) < 14 * 864e5;
    const items = [{ ...item, ...edit, approvedAt: now }, ...live.items.filter((v) => v.who !== who && fresh(v))].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 10);
    await write(PUBLIC_BUCKET, "views.json", { at: now, items } satisfies Views);
    if (waiting) await write(DRAFT_BUCKET, "views.json", { ...draft, items: draft.items.filter((v) => !same(v)) } satisfies ViewsDraft);
}

export async function dropView(url: string, who: string): Promise<void> {
    const draft = await viewsDraft(), same = (v: View) => v.url === url && v.who === who;
    if (draft.items.some(same)) return write(DRAFT_BUCKET, "views.json", { ...draft, items: draft.items.filter((v) => !same(v)), dropped: [url, ...draft.dropped].slice(0, 100) } satisfies ViewsDraft);
    const live = await liveViews(), item = live.items.find(same);
    if (!item) throw new NotFound("이미 처리한 글입니다.");
    await keepRemoved({ kind: "views", item });
    await write(PUBLIC_BUCKET, "views.json", { ...live, items: live.items.filter((v) => !same(v)) } satisfies Views);
    await write(DRAFT_BUCKET, "views.json", { ...draft, dropped: [url, ...draft.dropped].slice(0, 100) } satisfies ViewsDraft);
}

export const WIRE_DAYS = 21; // 이보다 오래된 발표는 초안과 사이트에서 빠진다
const recentWire = (w: Wire) => Date.now() - w.at < WIRE_DAYS * 864e5;

/** 제목은 짧아서 여러 건을 한 번에 올릴 수 있다. 이미 처리한 것은 건너뛴다. */
export async function publishWire(edits: Array<{ url: string; title: string }>): Promise<number> {
    const now = Date.now(), live = await liveWire(), draft = await wireDraft(), titles = new Map(edits.map((e) => [e.url, e.title]));
    const byUrl = new Map([...live.items, ...draft.items].map((w) => [w.url, w])); // 양쪽에 있으면 초안이 새것이다
    const ready = [...titles].flatMap(([url, title]) => { const w = byUrl.get(url); return w ? [{ ...w, title, approvedAt: now }] : []; });
    if (!ready.length) throw new NotFound("이미 처리한 제목입니다.");
    await write(PUBLIC_BUCKET, "wire.json", { ...live, at: now, items: [...ready, ...live.items.filter((w) => !titles.has(w.url))].filter(recentWire).sort((a, b) => b.at - a.at).slice(0, 80) } satisfies Wires);
    if (draft.items.some((w) => titles.has(w.url))) await write(DRAFT_BUCKET, "wire.json", { ...draft, items: draft.items.filter((w) => !titles.has(w.url)) } satisfies Wires);
    return ready.length;
}

export interface AllEdits { news: Array<{ date: string; id: string; edit: NewsEdit }>; views: Array<{ who: string; url: string; date: string; edit: ViewEdit }>; wire: Array<{ url: string; title: string }> }
/** "전체 읽고 확인했음": 화면에 있던 글을 모두 올리거나 확인 표시를 넣고 처리한 건수를 돌려준다. 같은 파일을 고치므로 차례로 하고, 그사이 처리한 글은 건너뛴다. */
export async function publishAll({ news, views, wire }: AllEdits): Promise<number> {
    let count = 0;
    const each = async (run: () => Promise<number | void>) => { try { count += (await run()) ?? 1; } catch (e) { if (!(e instanceof NotFound)) throw e; } };
    for (const n of news) await each(() => publishNews(n.date, n.id, n.edit));
    // 한 사람의 시황은 하나만 남으므로 오래된 것부터 올려 새것이 남게 한다
    for (const v of [...views].sort((a, b) => (a.date < b.date ? -1 : 1))) await each(() => publishView(v.url, v.who, v.edit));
    if (wire.length) await each(() => publishWire(wire));
    return count;
}

export async function dropWire(url: string): Promise<void> {
    const draft = await wireDraft();
    if (draft.items.some((w) => w.url === url)) return write(DRAFT_BUCKET, "wire.json", { ...draft, items: draft.items.filter((w) => w.url !== url) } satisfies Wires);
    const live = await liveWire(), item = live.items.find((w) => w.url === url);
    if (!item) throw new NotFound("이미 처리한 제목입니다.");
    await keepRemoved({ kind: "wire", item });
    await write(PUBLIC_BUCKET, "wire.json", { ...live, items: live.items.filter((w) => w.url !== url) } satisfies Wires);
}
