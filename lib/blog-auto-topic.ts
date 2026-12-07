// 2026-12-07 대표 지시: "클로드 블로그 글쓰기에 작성할 내용 안 써도 분야만 고르면 원고 생성되게. 전환율이 높고 관련 분야 세부 키워드 잡기 좋은 걸로 자동으로".
//
// 1) 분야 단어로 네이버 자동완성(ac.search.naver.com, 키 없음)을 모아 실제로 검색되는 세부 키워드 후보를 만든다.
// 2) 이 블로그의 최근 글 제목(맥디 blog_posts + 네이버 공개 목록)을 모아 겹치는 주제를 피한다.
// 3) 모델(블로그 발행과 같은 Opus 5.5, effort low)이 상담 전환(지금 결정을 앞둔 당사자)·세부 키워드·시기를 기준으로 주제 하나를 고른다.
// 결과는 '작성할 내용' 칸에 그대로 들어가는 글(추천 주제 경로와 같은 모양)이라, 원고 생성 경로는 바꾸지 않는다.

import { BLOG_WRITING_MODEL, lightCall } from "@/lib/ai/models";

export interface AutoTopic {
    topic: string;
    keyword: string;
    subKeywords: string[];
    intent: string;
    angle: string;
    talkingPoints: string[];
    reason: string;
    /** 분야를 비우고 변호사 담당 분야 중에서 고른 경우 그 분야 */
    field: string;
}

// 넓은 분야 이름은 자동완성이 엉뚱한 말(사이버대학 등)을 주므로 사건 단어로 바꿔 묻는다
const BROAD: Record<string, string[]> = {
    형사: ["형사 고소", "형사 합의"],
    민사: ["민사소송", "지급명령"],
    사이버: ["사이버 명예훼손", "사이버 모욕"],
    부동산: ["전세 보증금", "부동산 소송"],
    가사: ["이혼 소송", "양육비"],
    행정: ["행정심판", "영업정지"],
    기업법무: ["동업 분쟁", "계약서 분쟁"],
    손해배상: ["손해배상 청구", "손해배상 소송"],
};
const SUFFIX = ["처벌", "합의", "벌금", "소송", "절차"];

export function seedTerms(field: string, profileFields: string[]): string[] {
    const src = field.trim() ? [field] : profileFields;
    const terms = src
        .flatMap((s) => s.split(/[·,/|]|\s및\s/))
        .map((s) => s.replace(/\s+/g, " ").trim())
        .filter((t) => t.length >= 2)
        .flatMap((t) => BROAD[t] || [t]);
    return [...new Set(terms)].slice(0, 5);
}

async function naverSuggest(q: string): Promise<string[]> {
    const url = `https://ac.search.naver.com/nx/ac?q=${encodeURIComponent(q)}&con=1&frm=nv&ans=2&r_format=json&r_enc=UTF-8&r_unicode=0&t_koreng=1&run=2&rev=4&q_enc=UTF-8&st=100`;
    try {
        const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/128 Safari/537.36" }, signal: AbortSignal.timeout(4000) });
        if (!res.ok) return [];
        const data = await res.json() as { items?: Array<Array<[string, string]>> };
        return (data.items?.[0] || []).map((it) => String(it?.[0] || "").trim()).filter(Boolean);
    } catch {
        return [];
    }
}

/** 분야 단어별 자동완성 검색어(단어 → 검색어 목록). */
export async function collectSuggestions(terms: string[]): Promise<Record<string, string[]>> {
    const jobs = terms.flatMap((t) => [t, `${t} `, ...SUFFIX.map((s) => `${t} ${s}`)].map((q) => ({ t, q })));
    const out: Record<string, Set<string>> = {};
    // 한꺼번에 몰리지 않게 8개씩
    for (let i = 0; i < jobs.length; i += 8) {
        const part = jobs.slice(i, i + 8);
        const res = await Promise.all(part.map((j) => naverSuggest(j.q)));
        part.forEach((j, k) => { (out[j.t] ||= new Set()); res[k].forEach((s) => out[j.t].add(s)); });
    }
    return Object.fromEntries(Object.entries(out).map(([t, s]) => [t, [...s].slice(0, 40)]));
}

/** 네이버 공개 글 목록 첫 쪽(최근 30편) 제목. 실패하면 빈 목록. */
export async function naverRecentTitles(blogId: string): Promise<string[]> {
    if (!/^[a-z0-9_-]{3,40}$/i.test(blogId)) return [];
    try {
        const res = await fetch(`https://blog.naver.com/PostTitleListAsync.naver?blogId=${blogId}&viewdate=&currentPage=1&categoryNo=0&parentCategoryNo=&countPerPage=30`, {
            headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/128 Safari/537.36", Referer: `https://blog.naver.com/${blogId}` },
            signal: AbortSignal.timeout(6000),
        });
        // 네이버가 JSON 안에 \' 같은 잘못된 이스케이프를 그대로 보낸다
        const data = JSON.parse((await res.text()).replace(/\\(?!["\\/bfnrtu])/g, "")) as { postList?: Array<{ title?: string }> };
        return (data.postList || []).map((p) => { const t = String(p.title || ""); try { return decodeURIComponent(t.replace(/\+/g, " ")); } catch { return t; } }).filter(Boolean);
    } catch {
        return [];
    }
}

const SYSTEM = `당신은 법률사무소 네이버 블로그의 콘텐츠 기획자입니다. 주어진 분야에서 다음 글의 주제 하나를 고릅니다.

고르는 기준(중요한 순서):
1. 상담 전환: 지금 실제로 사건을 겪고 결정을 앞둔 당사자가 검색하는 상황을 고릅니다. 예) 고소를 당했거나 하려는 사람, 경찰 출석 요구를 받은 사람, 합의금 제안을 받은 사람, 기한이 다가오는 사람, 큰돈이 걸린 분쟁의 당사자. 상식 퀴즈·호기심·뉴스 해설·연예인 사건·법 개정 소개만 하는 글은 고르지 않습니다.
2. 세부 키워드: 경쟁이 심한 큰 키워드(예: "음주운전") 대신 실제로 검색되는 2~4어절 세부 키워드(예: "숙취운전 처벌", "강제추행 합의금")를 잡습니다. 핵심 키워드는 [네이버 자동완성 검색어]에 있는 표현을 글자 그대로 고르고, 세부 키워드 3~5개도 되도록 그 목록에서 고릅니다(목록이 비었을 때만 실제로 검색할 법한 표현을 씁니다). "추천", "잘하는 곳", "비용"처럼 변호사 고르기만 묻는 검색어는 핵심 키워드로 쓰지 않습니다.
3. 겹침 금지: [최근 글 제목]과 같은 상황이나 같은 핵심 키워드는 피합니다.
4. 시기: 오늘 날짜의 계절·연말연시·명절·이사철·시험철에 검색이 몰리는 상황이면 더 좋습니다.
5. 변호사 광고 규정: 승소·결과 보장, "최고·1위", 등록되지 않은 "전문" 표현, 다른 변호사와의 비교는 쓰지 않습니다.

법조문·형량·금액·기한 같은 사실은 여기서 단정하지 말고, 원고를 쓸 때 확인할 쟁점으로만 적습니다.
분야가 여러 개 주어지면 그중 하나를 골라 field 에 그대로 적습니다.

응답은 JSON 하나만:
{"field":"고른 분야","topic":"구체적인 상황 한 문장(질문형 가능)","keyword":"핵심 키워드","subKeywords":["세부 키워드"],"intent":"누가 어떤 상황에서 검색하는지","angle":"글의 관점(독자가 지금 판단해야 할 것)","talkingPoints":["쟁점1","쟁점2","쟁점3","쟁점4"],"reason":"고른 이유 한 줄(전환·키워드·시기)"}`;

function extractJson(text: string): unknown {
    const start = text.indexOf("{"), end = text.lastIndexOf("}");
    if (start < 0 || end <= start) throw new Error("JSON 없음");
    return JSON.parse(text.slice(start, end + 1));
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const strList = (v: unknown, n: number, max: number) => (Array.isArray(v) ? v.map((x) => str(x, max)).filter(Boolean).slice(0, n) : []);

export async function pickAutoTopic(input: {
    field: string;
    profileFields: string[];
    specialty: string[];
    officeName: string;
    suggestions: Record<string, string[]>;
    recentTitles: string[];
    todayLabel: string;
    apiKey: string;
}): Promise<AutoTopic> {
    const fieldLine = input.field.trim() ? input.field.trim() : input.profileFields.join(", ");
    const sugg = Object.entries(input.suggestions).map(([t, list]) => `- ${t}: ${list.join(" / ") || "(없음)"}`).join("\n");
    const user = `[오늘] ${input.todayLabel}
[분야] ${fieldLine || "(없음)"}
${input.officeName ? `[사무소] ${input.officeName}${input.specialty.length ? ` · 취급 분야: ${input.specialty.join(", ")}` : ""}\n` : ""}
[네이버 자동완성 검색어]
${sugg || "(못 받음)"}

[최근 글 제목]
${input.recentTitles.length ? input.recentTitles.map((t) => `- ${t}`).join("\n") : "(없음)"}`;
    const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-api-key": input.apiKey, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({ model: BLOG_WRITING_MODEL, max_tokens: 6000, ...lightCall(BLOG_WRITING_MODEL), system: SYSTEM, messages: [{ role: "user", content: user }] }),
        signal: AbortSignal.timeout(90_000),
    });
    if (!res.ok) throw new Error(`Anthropic ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const data = await res.json();
    const text = (data.content || []).find((b: { type: string; text?: string }) => b.type === "text")?.text || "";
    const raw = extractJson(text) as Record<string, unknown>;
    const topic: AutoTopic = {
        field: str(raw.field, 60),
        topic: str(raw.topic, 200),
        keyword: str(raw.keyword, 60),
        subKeywords: strList(raw.subKeywords, 5, 60),
        intent: str(raw.intent, 300),
        angle: str(raw.angle, 300),
        talkingPoints: strList(raw.talkingPoints, 5, 200),
        reason: str(raw.reason, 200),
    };
    if (!topic.topic || !topic.keyword) throw new Error("주제를 고르지 못했습니다");
    return topic;
}

/** '작성할 내용' 칸에 넣을 글(추천 주제 경로와 같은 모양). */
export function autoTopicContent(t: AutoTopic): string {
    return [
        `[추천 주제] ${t.topic}`,
        `[핵심 키워드] ${t.keyword}`,
        t.subKeywords.length ? `[세부 키워드] ${t.subKeywords.join(", ")} (제목·소제목·본문에 자연스럽게 넣을 것)` : "",
        t.intent ? `[검색 의도] ${t.intent}` : "",
        t.angle ? `[글의 관점] ${t.angle}` : "",
        t.talkingPoints.length ? `[본문에 반드시 넣을 쟁점]\n${t.talkingPoints.map((p, i) => `${i + 1}. ${p}`).join("\n")}` : "",
    ].filter(Boolean).join("\n\n");
}
