import crypto from "crypto";
import { createServiceClient } from "@/lib/supabase/server";
import { DEFAULT_BLOGS, JOB_TYPES, blogIdOf, type Blog, type Hot, type Job, type JobType, type Managed, type Worker } from "./shared";

// 저장은 Supabase Storage 비공개 버킷(테이블 없음). 네이버 조회는 여기서 하지 않고 PC 작업기(scripts/blogcheck-worker)에 맡긴다.
//   사이트가 쓰는 것: blogs.json, queue/<id>.json  /  작업기가 쓰는 것: board.json, hot.json, results/<id>.json, audio/<id>.wav
const BUCKET = "blogcheck";
const store = () => createServiceClient().storage.from(BUCKET);
const OPTS = { contentType: "application/json", upsert: true, cacheControl: "0" };

let ready = false;
async function ensureBucket() {
    if (ready) return;
    const db = createServiceClient();
    const { data } = await db.storage.getBucket(BUCKET);
    if (!data) {
        const { error } = await db.storage.createBucket(BUCKET, { public: false });
        if (error && !/already exists/i.test(error.message)) throw new Error(error.message);
    } else if (data.public) throw new Error("blogcheck 버킷이 공개 상태입니다.");
    ready = true;
}

/** 파일이 정말 없을 때만 null. 네트워크 오류는 던진다(빈 값으로 덮어쓰는 일 방지). */
async function read<T>(path: string): Promise<T | null> {
    const { data, error } = await store().download(`${path}?t=${Date.now()}`);
    if (data && !error) return JSON.parse(await data.text()) as T;
    const exists = await store().exists(path);
    if (!exists.data) return null;
    throw new Error(`읽지 못했습니다: ${path}`);
}
async function write(path: string, value: unknown) {
    const { error } = await store().upload(path, JSON.stringify(value), OPTS);
    if (error) throw new Error(`저장하지 못했습니다: ${error.message}`);
}

export async function readBoard() {
    await ensureBucket();
    let managed = (await read<{ blogs: Managed[] }>("blogs.json"))?.blogs;
    if (!managed) { managed = DEFAULT_BLOGS; await write("blogs.json", { blogs: managed }); }
    const board = await read<{ worker: Worker; blogs: Blog[] }>("board.json");
    return { managed, worker: board?.worker ?? null, blogs: board?.blogs ?? [] };
}

export async function saveBlogs(input: unknown): Promise<Managed[]> {
    if (!Array.isArray(input)) throw new BadInput("블로그 목록이 아닙니다.");
    const out: Managed[] = [];
    for (const b of input.slice(0, 40)) {
        const id = blogIdOf(String((b as Managed)?.id ?? ""));
        if (id && !out.some((x) => x.id === id)) out.push({ id, label: String((b as Managed).label ?? "").trim().slice(0, 30) || id });
    }
    if (!out.length) throw new BadInput("블로그가 하나는 있어야 합니다.");
    await write("blogs.json", { blogs: out });
    await addJob("blogs", {});
    return out;
}

export const readHot = async () => (await read<Hot[]>("hot.json")) ?? [];

export class BadInput extends Error {}
const words = (v: unknown, max: number) => [...new Set((Array.isArray(v) ? v : String(v ?? "").split(/[\n,]/)).map((s) => String(s).trim().slice(0, 60)).filter(Boolean))].slice(0, max);
const int = (v: unknown, d: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(Number(v)) || d));

/** 일감 종류마다 받을 값만 골라 담는다. */
function clean(type: JobType, i: Record<string, unknown>): Record<string, unknown> {
    const blogId = blogIdOf(String(i.blogId ?? "")), keyword = words([i.keyword], 1)[0];
    const need = <T,>(v: T | null | undefined, msg: string): T => { if (v == null || v === "") throw new BadInput(msg); return v; };
    switch (type) {
        case "blogs": return {};
        case "refresh": return blogId ? { blogId } : {};
        case "recheck": return { blogId: need(blogId, "블로그가 없습니다."), nos: words(i.nos, 60).filter((n) => /^\d{9,}$/.test(n)) };
        case "rank": return { blogId: need(blogId, "블로그가 없습니다."), no: need(/^\d{9,}$/.test(String(i.no)) ? String(i.no) : null, "글 번호가 없습니다."), keyword: need(keyword, "키워드를 적어 주세요.") };
        case "keyword": { const keywords = words(i.keywords, 10); if (!keywords.length) throw new BadInput("키워드를 적어 주세요."); return { keywords, ranks: i.ranks === true }; }
        case "kwindex": case "infinite": return { keyword: need(keyword, "키워드를 적어 주세요.") };
        case "gold": return { keyword: need(keyword, "키워드를 적어 주세요."), min: int(i.min, 100, 0, 1e7) };
        case "recommend": return { keyword: need(keyword, "키워드를 적어 주세요."), min: int(i.min, 100, 0, 1e7), max: int(i.max, 5000, 1, 1e8) };
        case "level": { const blogIds = words(i.blogIds, 20).map(blogIdOf).filter(Boolean); if (!blogIds.length) throw new BadInput("블로그 주소나 아이디를 적어 주세요."); return { blogIds }; }
        case "tts": {
            const text = String(i.text ?? "").trim(), voice = String(i.voice ?? "");
            if (!text) throw new BadInput("읽을 글을 적어 주세요.");
            if (text.length > 3000) throw new BadInput("한 번에 3,000자까지 됩니다.");
            const ok = (v: string) => /^[A-Z][a-z]{2,20}$/.test(v);
            if (!ok(voice)) throw new BadInput("목소리를 골라 주세요.");
            return { text, voice, voiceB: ok(String(i.voiceB)) ? String(i.voiceB) : null, style: String(i.style ?? "").slice(0, 80), model: i.model === "lite" ? "lite" : "flash" };
        }
    }
}

export async function addJob(type: unknown, input: Record<string, unknown>): Promise<Job> {
    if (!JOB_TYPES.includes(type as JobType)) throw new BadInput("모르는 작업입니다.");
    const job: Job = { id: `${Date.now()}-${crypto.randomBytes(4).toString("hex")}`, type: type as JobType, input: clean(type as JobType, input), status: "queued", createdAt: new Date().toISOString() };
    await ensureBucket();
    await write(`queue/${job.id}.json`, job);
    return job;
}

const JOB_ID = /^\d{13}-[\da-f]{8}$/;
export async function readJob(id: string): Promise<Job | null> {
    if (!JOB_ID.test(id)) throw new BadInput("잘못된 번호입니다.");
    const done = await read<Job>(`results/${id}.json`);
    const job = done ?? (await read<Job>(`queue/${id}.json`));
    const audio = (job?.result as { audio?: string } | undefined)?.audio;
    if (job && audio) {
        const { data } = await store().createSignedUrl(audio, 3600);
        job.result = { ...(job.result as object), url: data?.signedUrl ?? null };
    }
    return job;
}
