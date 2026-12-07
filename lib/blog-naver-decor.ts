import { BLOG_WRITING_MODEL, lightCall } from "@/lib/ai/models";
import { defaultHrBefore, validDecor, type NaverDecor } from "@/lib/blog-naver-clean";

// 2026-12-07: 네이버 깔끔 양식 꾸밈 설계(인용구·강조 문장·네이버 제목·태그) — 서버 전용.
// 본문은 고치지 않는다. 원고에 있는 문장을 골라 표시만 정한다(naver-autopost edits.json 과 같은 모양, lib/blog-naver-clean.ts 가 그린다).

const SYSTEM = `당신은 변호사 네이버 블로그 편집자입니다. 완성된 원고를 받아, 네이버에 올릴 때 쓸 꾸밈(인용구·강조 문장)과 네이버 제목·태그를 정합니다.
원고 문장은 한 글자도 고치지 않습니다. 강조와 인용구 위치는 반드시 원고에 있는 문장을 글자 그대로 복사해 가리킵니다.

[꾸밈 규칙]
- hook: 이 글을 검색해 들어온 독자가 실제로 할 법한 질문 1~2문장(의뢰인 말투, 물음표로 끝). 원고에 없는 사실을 지어내지 않습니다.
- keys: 2개. after = 원고의 한 문장(글자 그대로), text = 그 구간의 핵심을 1~2문장으로 다시 정리(원고에 있는 사실만, 숫자·날짜·조문은 원고 그대로).
  서로 다른 소제목 구간에 두고, 같은 문장을 되풀이하지 않습니다.
- summary: before = 마지막 소제목 구간의 한 문장(글자 그대로), text = "정리하면,"으로 시작하는 한 문장 요약.
- marks: accent 3개·gray 3개·underline 1개·bold 3개.
  accent·gray·underline 은 원고의 한 문장 전체(마침표까지 글자 그대로), 결론이 갈리거나 독자가 꼭 기억할 문장. 한 문단에 한 곳 이하.
  bold 는 짧은 구절(형량·기한·금액·날짜 같은 숫자 표현, 원고 글자 그대로).
  서로 겹치지 않게 고릅니다. 인용구 text 와 같은 문장은 고르지 않습니다.
- 변호사 광고 규정: 상담 권유·연락 유도 문구, 결과 보장, '최고·1등', '○○전문' 표현을 새로 쓰지 않습니다.

[네이버 제목·태그]
- naverTitle: 띄어쓰기 포함 정확히 30자. 특수문자(. , ' " ? ! · : ; ~) 없이 한글·숫자·띄어쓰기만. 핵심 검색어를 앞쪽에. 낚시·과장 없이 원고 내용 그대로.
- tags: 10개. 분야 키워드, 상황 키워드, 절차·조문 키워드. 띄어쓰기 없이, # 없이.

JSON 하나만 출력합니다. 다른 말은 쓰지 않습니다.
{"naverTitle":"","tags":[],"hook":"","keys":[{"after":"","text":""}],"summary":{"before":"","text":""},"marks":[{"text":"","style":"accent"}]}`;

function extractJson(text: string): unknown {
    const start = text.indexOf("{"), end = text.lastIndexOf("}");
    if (start < 0 || end <= start) throw new Error("JSON 없음");
    return JSON.parse(text.slice(start, end + 1));
}

export interface NaverDecorPlan {
    decor: NaverDecor;
    /** 본문에서 자리를 못 찾아 버린 항목 수 */
    dropped: number;
    naverTitle: string;
    tags: string[];
}

export async function planNaverDecor(title: string, body: string, apiKey: string): Promise<NaverDecorPlan> {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
        // 정형 JSON 이라 깊은 사고가 필요 없다 — 블로그 발행과 같은 모델(Opus 5.5)을 effort low 로(lib/ai/models.ts lightCall).
        body: JSON.stringify({
            model: BLOG_WRITING_MODEL, max_tokens: 8000, ...lightCall(BLOG_WRITING_MODEL), system: SYSTEM,
            messages: [{ role: "user", content: `[원고 제목]\n${title}\n\n[원고]\n${body}` }],
        }),
        signal: AbortSignal.timeout(110_000),
    });
    if (!res.ok) throw new Error(`Anthropic ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const data = await res.json();
    const text = (data.content || []).find((b: { type: string; text?: string }) => b.type === "text")?.text || "";
    const raw = extractJson(text) as NaverDecor & { naverTitle?: unknown; tags?: unknown };
    const { decor, dropped } = validDecor(body, { ...raw, hrBefore: defaultHrBefore(body, title) }, title);
    const naverTitle = typeof raw.naverTitle === "string" ? raw.naverTitle.replace(/[.,'"?!·:;~]/g, "").replace(/\s+/g, " ").trim() : "";
    const tags = Array.isArray(raw.tags) ? raw.tags.filter((t): t is string => typeof t === "string").map((t) => t.replace(/[#\s]/g, "")).filter(Boolean).slice(0, 10) : [];
    return { decor, dropped, naverTitle, tags };
}
