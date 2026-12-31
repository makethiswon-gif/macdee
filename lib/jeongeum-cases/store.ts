import crypto from "crypto";
import sharp from "sharp";
import { createServiceClient } from "@/lib/supabase/server";
import seed from "./seed.json";
import { CATS, JE_SITE, LAWYERS, LIMITS, STAGES, blockers, type JeCase } from "./shared";

// 저장: Supabase Storage 비공개 버킷 하나(준일 게시판과 같은 방식). cases.json = 사례 목록, media/YYYY/MM/… = 가린 결정문 사진.
// cases.json 이 아직 없으면 seed.json(옛 공식 홈페이지에서 옮긴 36건)으로 시작하고, 처음 저장하는 순간 함께 옮겨 적는다.
const BUCKET = "jeongeum-site";
const DIR = process.env.NODE_ENV === "production" ? "" : "dev/"; // 개발 서버도 같은 Supabase 를 보므로 시험 자료는 따로 둔다
const FILE = `${DIR}cases.json`;
type Doc = { version: number; items: JeCase[] };

export class BadInput extends Error {}
export class NotFound extends Error {}

let ready = false;
async function bucket() {
    const db = createServiceClient();
    if (!ready) {
        const { data } = await db.storage.getBucket(BUCKET);
        if (!data) {
            const { error } = await db.storage.createBucket(BUCKET, { public: false });
            if (error && !/already exists/i.test(error.message)) throw new Error(`버킷을 만들지 못했습니다: ${error.message}`);
        } else if (data.public) throw new Error("정음 사례 버킷이 공개 상태입니다. 비공개로 바꿔 주세요.");
        ready = true;
    }
    return db.storage.from(BUCKET);
}

/** 정말 없을 때만 처음 자료로 시작한다. 읽기 오류면 던져서 빈 값으로 덮어쓰는 일을 막는다. */
async function load(): Promise<Doc> {
    const s = await bucket();
    const { data, error } = await s.download(`${FILE}?t=${Date.now()}`);
    if (data && !error) return JSON.parse(await data.text()) as Doc;
    const exists = await s.exists(FILE);
    if (exists.data) throw new Error(`사례를 읽지 못했습니다: ${error?.message ?? "빈 응답"}`);
    return { version: 0, items: seed as JeCase[] };
}
async function write(path: string, doc: Doc) {
    const s = await bucket();
    for (let i = 0; ; i++) {
        const { error } = await s.upload(path, JSON.stringify(doc), { contentType: "application/json", upsert: true, cacheControl: "0" });
        if (!error) return;
        if (i >= 2) throw new Error(`저장하지 못했습니다: ${error.message}`);
        await new Promise((r) => setTimeout(r, 300 * 2 ** i));
    }
}
/** 홈페이지가 저장해 둔 화면을 지워 바로 새로 그리게 한다. 실패해도 저장은 된 것이고, 홈페이지는 5분 안에 스스로 새로 그린다. */
async function refreshSite(version: number) {
    if (process.env.NODE_ENV !== "production") return;
    await fetch(`${JE_SITE}/api/refresh?v=${version}`, { method: "POST", signal: AbortSignal.timeout(5000) })
        .then((r) => { if (!r.ok) console.error("[jeongeum-cases] refresh", r.status); })
        .catch((e) => console.error("[jeongeum-cases] refresh", e));
}
let queue: Promise<unknown> = Promise.resolve();
function mutate<T>(fn: (items: JeCase[]) => { items: JeCase[]; out: T }): Promise<T> {
    const run = queue.then(async () => {
        const doc = await load();
        const { items, out } = fn(doc.items);
        await write(`${DIR}backups/cases-${new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10)}-v${doc.version}.json`, doc); // 바꾸기 전 사본
        await write(FILE, { version: doc.version + 1, items });
        await refreshSite(doc.version + 1);
        return out;
    });
    queue = run.catch(() => undefined);
    return run;
}

const sorted = (xs: JeCase[]) => [...xs].sort((a, b) => b.order - a.order);
export async function listAll() { return sorted((await load()).items); }
/** 홈페이지가 읽는 공개용: 공개한 사례만, 관리용 값은 빼고. */
export async function listPublic() {
    return sorted((await load()).items).filter((c) => c.published)
        .map(({ id, cat, title, result, stage, body, img, links, lawyer }) => ({ id, cat, title, result, stage, body, img, links, lawyer }));
}

const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
export function clean(b: Record<string, unknown>): Omit<JeCase, "id" | "order" | "createdAt" | "updatedAt"> {
    const c = {
        cat: text(b.cat, 20), title: text(b.title, LIMITS.title), result: text(b.result, LIMITS.result), stage: text(b.stage, 2), body: text(b.body, LIMITS.body),
        img: text(b.img, 200), lawyer: text(b.lawyer, 40), published: b.published === true, checked: b.checked === true,
        links: Array.isArray(b.links) ? [...new Set(b.links.filter((x): x is string => typeof x === "string" && /^[a-z0-9-]{2,60}$/.test(x)))].slice(0, LIMITS.links) : [],
    };
    if (!(c.cat in CATS)) throw new BadInput("분류를 골라 주세요.");
    if (!c.title) throw new BadInput("사건 이름을 적어 주세요.");
    if (!c.result) throw new BadInput("결과를 적어 주세요.");
    if (!c.body) throw new BadInput("사건 내용을 적어 주세요.");
    if (!(c.stage in STAGES)) throw new BadInput("결과 구분을 골라 주세요.");
    if (!(c.lawyer in LAWYERS)) throw new BadInput("담당 변호사를 골라 주세요.");
    if (c.img && !/^\/(a\/case\/\d+_\d+\.webp|m\/\d{4}\/\d{2}\/[a-z0-9]+\.webp)$/.test(c.img)) throw new BadInput("결정문 사진 주소가 올바르지 않습니다.");
    const bad = blockers(`${c.title} ${c.result} ${c.body}`);
    if (bad.length) throw new BadInput(bad.join(" "));
    if (c.published && !c.checked) throw new BadInput("공개하려면 개인정보 가림과 공개 동의 확인란을 체크해 주세요.");
    return c;
}
export function create(b: Record<string, unknown>) {
    const c = clean(b), now = new Date().toISOString();
    const item: JeCase = { ...c, id: `c${Date.now().toString(36)}${crypto.randomBytes(2).toString("hex")}`, order: Date.now(), createdAt: now, updatedAt: now };
    return mutate((items) => ({ items: [item, ...items], out: item }));
}
export function update(id: string, b: Record<string, unknown>) {
    const c = clean(b);
    return mutate((items) => {
        const old = items.find((x) => x.id === id);
        if (!old) throw new NotFound();
        const next: JeCase = { ...old, ...c, updatedAt: new Date().toISOString() };
        return { items: items.map((x) => (x.id === id ? next : x)), out: next };
    });
}
export function remove(id: string) {
    return mutate((items) => {
        if (!items.some((x) => x.id === id)) throw new NotFound();
        return { items: items.filter((x) => x.id !== id), out: true };
    });
}

/** 관리 화면에서 이미 가려진 채로 올라온 사진. 다시 그려서(메타데이터 제거) webp 로 저장한다. */
export async function saveImage(file: File): Promise<string> {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new BadInput("JPG·PNG·WEBP 사진만 올릴 수 있습니다.");
    if (file.size > LIMITS.image) throw new BadInput("사진은 6MB 까지 올릴 수 있습니다.");
    let bytes: Buffer;
    try {
        bytes = await sharp(Buffer.from(await file.arrayBuffer())).resize({ width: 1240, height: 1754, fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
    } catch { throw new BadInput("사진을 읽지 못했습니다. 다른 파일로 올려 주세요."); }
    const name = `${new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 7).replace("-", "/")}/${Date.now().toString(36)}${crypto.randomBytes(4).toString("hex")}.webp`;
    const { error } = await (await bucket()).upload(`${DIR}media/${name}`, bytes, { contentType: "image/webp", cacheControl: "31536000" });
    if (error) throw new Error(`사진을 올리지 못했습니다: ${error.message}`);
    return `/m/${name}`;
}
export async function readImage(path: string): Promise<ArrayBuffer | null> {
    if (!/^\d{4}\/\d{2}\/[a-z0-9]+\.webp$/.test(path)) return null;
    const { data, error } = await (await bucket()).download(`${DIR}media/${path}`);
    return error || !data ? null : data.arrayBuffer();
}
