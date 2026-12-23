import { NextResponse } from "next/server";
import { verifyAdminToken } from "@/lib/admin-auth";
import { NotFound, dropNews, dropView, dropWire, idOf, liveNews, liveViews, liveWire, publishAll, publishNews, publishView, publishWire, recentDrafts, seoulDay, viewsDraft, wireDraft, type AllEdits, type NewsEdit, type NewsItem, type ViewEdit } from "@/lib/macdee-news/store";

// 관리자 "맥디 뉴스 승인"(2026-12-23 대표 지시): 자동으로 쓴 초안을 읽고 승인해야 aimacdee.com 에 올라간다.
//   GET   → 승인을 기다리는 뉴스·시황·공식 발표 제목과, 승인 방식 전에 올라가 아직 확인하지 않은 글
//   POST  → { kind, action: "publish" | "drop", date+id(뉴스) | who+url(시황), item? } 한 건씩 처리. 공식 발표 제목은 { kind: "wire", action, items: [{ url, title }] } 로 여러 건도 받는다.
//           "전체 읽고 확인했음"은 { kind: "all", action: "publish", news, views, wire } 로 화면에 있던 글을 한꺼번에 받는다. 하나라도 칸이 잘못되면 아무것도 올리지 않는다
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
const named = (i: NewsItem) => ({ ...i, id: idOf(i) });
const DRAFT_DAYS = 5; // 이보다 오래된 뉴스 초안은 보여 주지 않는다

export async function GET(request: Request) {
    if (!verifyAdminToken(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    try {
        const [drafts, pending, index, views, wires, onAir] = await Promise.all([recentDrafts(DRAFT_DAYS), viewsDraft(), liveNews(), liveViews(), wireDraft(), liveWire()]);
        return NextResponse.json({
            today: seoulDay(Date.now()),
            news: drafts.filter((d) => d.items.length).map(({ date, at, items }) => ({ date, at, items: items.map(named) })),
            views: { at: pending.at, items: pending.items },
            liveNews: index.days.slice(0, 14).map((d) => ({ ...d, items: d.items.filter((i) => !i.approvedAt).map(named) })).filter((d) => d.items.length),
            liveViews: { at: views.at, items: views.items.filter((v) => !v.approvedAt) },
            wire: wires.items, liveWire: onAir.items.filter((w) => !w.approvedAt),
        }, { headers });
    } catch (e) {
        console.error("[맥디 뉴스 승인]", e);
        return NextResponse.json({ error: e instanceof Error ? e.message : "초안을 읽지 못했습니다." }, { status: 500 });
    }
}

const line = (v: unknown, max: number): string | null => { const s = typeof v === "string" ? v.replace(/\s+/g, " ").trim() : ""; return s && s.length <= max ? s : null; };
const lines = (v: unknown, count: number, max: number): string[] | null => {
    if (!Array.isArray(v) || !v.length || v.length > count) return null;
    const out = v.map((x) => line(x, max));
    return out.every((x): x is string => !!x) ? out : null;
};
function newsEdit(v: Record<string, unknown>): NewsEdit | string {
    const title = line(v.title, 80), body = lines(v.body, 8, 900), why = line(v.why, 600);
    if (!title) return "제목을 80자 안으로 적어 주세요.";
    if (!body) return "본문이 비었거나 너무 깁니다. 문단은 8개, 한 문단은 900자까지입니다.";
    if (!why) return "'종목과 어떻게 이어지나'를 600자 안으로 적어 주세요.";
    const terms = (Array.isArray(v.terms) ? v.terms : []).slice(0, 6).map((t: { word?: unknown; meaning?: unknown }) => ({ word: line(t?.word, 40), meaning: line(t?.meaning, 300) }));
    if (terms.some((t) => !t.word || !t.meaning)) return "용어 풀이는 한 줄에 '말: 풀이' 꼴로 적어 주세요.";
    return { title, body, why, terms: terms as NewsEdit["terms"] };
}
function viewEdit(v: Record<string, unknown>): ViewEdit | string {
    const title = line(v.title, 80), points = lines(v.points, 5, 400);
    return !title ? "제목을 80자 안으로 적어 주세요." : !points ? "요약이 비었거나 너무 깁니다. 다섯 줄, 한 줄은 400자까지입니다." : { title, points };
}

const short = (t: unknown) => { const s = typeof t === "string" ? t.trim() : ""; return s ? `"${s.slice(0, 24)}${s.length > 24 ? "…" : ""}": ` : ""; };
/** 전체 확인 요청. 틀린 칸이 있으면 어느 글인지 붙여 알려 준다. */
function allEdits(b: Record<string, unknown>): AllEdits | string {
    const list = (v: unknown) => (Array.isArray(v) ? v : []) as Array<Record<string, unknown> & { item?: Record<string, unknown> }>, out: AllEdits = { news: [], views: [], wire: [] };
    const news = list(b.news), views = list(b.views), wire = list(b.wire), str = (v: unknown) => (typeof v === "string" ? v : "");
    if (!(news.length + views.length + wire.length) || Math.max(news.length, views.length, wire.length) > 80) return "요청이 잘못됐습니다.";
    for (const n of news) {
        const edit = newsEdit(n.item ?? {}), date = str(n.date), id = str(n.id);
        if (!/^\d{4}-\d\d-\d\d$/.test(date) || !id) return "요청이 잘못됐습니다.";
        if (typeof edit === "string") return short(n.item?.title) + edit;
        out.news.push({ date, id, edit });
    }
    for (const v of views) {
        const edit = viewEdit(v.item ?? {}), who = str(v.who), url = str(v.url);
        if (!who || !url) return "요청이 잘못됐습니다.";
        if (typeof edit === "string") return short(v.item?.title ?? who) + edit;
        out.views.push({ who, url, date: str(v.date), edit });
    }
    for (const w of wire) {
        const url = str(w.url), title = line(w.title, 120);
        if (!url) return "요청이 잘못됐습니다.";
        if (!title) return `${short(w.title)}공식 발표 제목을 120자 안으로 적어 주세요.`;
        out.wire.push({ url, title });
    }
    return out;
}

export async function POST(request: Request) {
    if (!verifyAdminToken(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const b = await request.json().catch(() => ({})) as { kind?: string; action?: string; id?: string; url?: string; date?: string; who?: string; item?: Record<string, unknown>; items?: Array<{ url?: unknown; title?: unknown }> };
    const bad = (error: string) => NextResponse.json({ error }, { status: 400 });
    if (!["publish", "drop"].includes(b.action ?? "")) return bad("요청이 잘못됐습니다.");
    try {
        if (b.kind === "news") {
            if (!/^\d{4}-\d\d-\d\d$/.test(b.date ?? "")) return bad("날짜가 잘못됐습니다.");
            if (!b.id) return bad("요청이 잘못됐습니다.");
            if (b.action === "drop") await dropNews(b.date!, b.id);
            else { const edit = newsEdit(b.item ?? {}); if (typeof edit === "string") return bad(edit); await publishNews(b.date!, b.id, edit); }
        } else if (b.kind === "views") {
            if (!b.who || !b.url) return bad("요청이 잘못됐습니다.");
            if (b.action === "drop") await dropView(b.url, b.who);
            else { const edit = viewEdit(b.item ?? {}); if (typeof edit === "string") return bad(edit); await publishView(b.url, b.who, edit); }
        } else if (b.kind === "wire") {
            const edits = (Array.isArray(b.items) ? b.items : []).map((i) => ({ url: typeof i?.url === "string" ? i.url : "", title: line(i?.title, 120) }));
            if (!edits.length || edits.length > 80 || edits.some((e) => !e.url)) return bad("요청이 잘못됐습니다.");
            if (b.action === "drop") { if (edits.length > 1) return bad("빼기는 한 건씩만 됩니다."); await dropWire(edits[0].url); }
            else if (edits.some((e) => !e.title)) return bad("제목을 120자 안으로 적어 주세요.");
            else await publishWire(edits as Array<{ url: string; title: string }>);
        } else if (b.kind === "all" && b.action === "publish") {
            const edits = allEdits(b); if (typeof edits === "string") return bad(edits);
            return NextResponse.json({ ok: true, count: await publishAll(edits) }, { headers });
        } else return bad("요청이 잘못됐습니다.");
        return NextResponse.json({ ok: true }, { headers });
    } catch (e) {
        if (e instanceof NotFound) return NextResponse.json({ error: e.message }, { status: 409 });
        console.error("[맥디 뉴스 승인]", e);
        return NextResponse.json({ error: e instanceof Error ? e.message : "처리하지 못했습니다." }, { status: 500 });
    }
}
