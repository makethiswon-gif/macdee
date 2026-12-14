// 2026-12-07 대표 지시: '클로드 블로그 글쓰기' 결과를 네이버 스마트에디터에 붙여넣으면 우리가 네이버에 올리는 깔끔 양식
// (번호 상자 소제목·짧은 문단+빈 줄 두 줄·가운데 리드·강조색/회색 바탕/밑줄/굵게·인용구·구분선)으로 바로 나오게 하는 HTML.
//
// 스마트에디터 붙여넣기 실측(2026-12-07, 네이버 변환 서버 upconvert.editor.naver.com):
//  - 살아남는 것: 글자 크기(px → fs16·fs24), 줄 간격(line-height:2), 가운데·양쪽 정렬, 빈 문단, 글자색, 굵게, 밑줄,
//    글자 배경색(형광펜), 표(칸 배경색·칸 병합·테두리 없음), blockquote → 인용구(기본형), hr → 구분선.
//  - 안 되는 것: 글꼴 '마루부리'(변환 서버가 나눔고딕·명조·바른고딕·스퀘어만 알아본다), 인용구 모양 지정(세로선·모서리).
//    → 붙여넣은 뒤 본문에서 Ctrl+A 두 번 → 글꼴 '마루부리' 한 번이면 본문·표가 모두 바뀐다(인용구는 기본 글꼴 그대로 — 실제 발행 글과 같다).
//  - 스마트에디터 고유 클래스(se-fs-fs16 등)는 무시되므로 쓰지 않고 인라인 스타일만 쓴다.
// 같은 양식을 타이핑으로 올리는 쪽은 C:/클로드/naver-autopost(poster.mjs·md2plan.mjs·posts/*/style.json clean).

export interface NaverFirmStyle {
    id: string;
    label: string;
    /** 번호 칸 바탕색 */
    labelBg: string;
    /** 강조 문장 글자색 */
    accent: string;
}

/** 로펌별 색 — naver-autopost posts/<블로그>/style.json 의 clean.labelBg·accent 와 같게 둔다(편집기 팔레트에 있는 색). */
export const NAVER_FIRM_STYLES: NaverFirmStyle[] = [
    { id: "default", label: "기본 (검정·버건디)", labelBg: "#000000", accent: "#700001" },
    { id: "yangyoung", label: "양영앤정훈", labelBg: "#ba0000", accent: "#ba0000" },
    { id: "jeongeum", label: "법무법인 정음", labelBg: "#003960", accent: "#003960" },
    { id: "calla", label: "카라", labelBg: "#00756a", accent: "#00756a" },
    { id: "junil", label: "법률사무소 준일", labelBg: "#004e6a", accent: "#004e6a" },
    { id: "geunal", label: "그날 이지은", labelBg: "#823f00", accent: "#823f00" },
    { id: "innovatelaw", label: "법무법인 아이엘", labelBg: "#6a5f00", accent: "#6a5f00" },
    { id: "axis", label: "액시스 오승준", labelBg: "#333333", accent: "#700001" },
    // 2026-12-08 박윤희: 홈페이지·블로그 시안의 남색을 편집기 팔레트에서 고름(정음 #003960 과 겹치지 않게)
    { id: "parkyunhee", label: "변호사 박윤희", labelBg: "#004e82", accent: "#004e82" },
];

/** 맥디 변호사 프로필(사무소 이름)로 로펌 색을 고른다. 못 찾으면 null. */
export function firmStyleForOffice(officeName: string): NaverFirmStyle | null {
    const o = (officeName || "").replace(/\s+/g, "");
    const rules: Array<[RegExp, string]> = [[/양영/, "yangyoung"], [/정음/, "jeongeum"], [/카라/, "calla"], [/준일/, "junil"], [/그날/, "geunal"], [/아이엘/, "innovatelaw"], [/액시스/, "axis"], [/박윤희/, "parkyunhee"]];
    const hit = rules.find(([re]) => re.test(o));
    return hit ? NAVER_FIRM_STYLES.find((f) => f.id === hit[1]) || null : null;
}

/** 사진 자리: 맨 위 · 중반(가운데 소제목 앞) · 끝(마지막 문단 뒤). 붙여넣는 HTML 에는 넣지 않고 미리보기 표시용으로만 쓴다. */
export type NaverImageSlot = "top" | "middle" | "end";

/** 중반 사진이 들어갈 소제목 번호(소제목이 둘 이상일 때만). 6개 → 4번, 7개 → 4번, 5개 → 3번. */
export function middleHeadingNo(body: string, title?: string): number | null {
    const n = naverBlocks(body, title).filter((b) => b.type === "h").length;
    return n >= 2 ? Math.floor(n / 2) + 1 : null;
}

export type NaverMarkStyle = "accent" | "gray" | "underline" | "bold";

/** 꾸밈 설계(naver-autopost edits.json 과 같은 모양). 문장은 본문에 있는 그대로여야 자리를 찾는다. */
export interface NaverDecor {
    /** 첫 문단 뒤 인용구(독자 질문) */
    hook?: string;
    /** after 문장이 든 문단 뒤 인용구 */
    keys?: Array<{ after: string; text: string }>;
    /** before 문장이 든 문단 앞 인용구(정리) */
    summary?: { before: string; text: string };
    marks?: Array<{ text: string; style: NaverMarkStyle }>;
    /** 이 번호(1부터) 소제목 앞에 구분선 */
    hrBefore?: number[];
}

const CLEAN = { bodyPx: 16, headPx: 24, boxBg: "#f7f7f7", gray: "#e2e2e2", blankLines: 2, maxSentences: 2, centerMax: 40, leadMax: 90 };

function esc(s: string): string {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** 마크다운 표시·링크를 걷어 낸 글자. */
function plain(s: string): string {
    return s.replace(/\*\*|==|__/g, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\s+/g, " ").trim();
}

/** 마침표 뒤에 공백이 올 때만 문장 끝("1.5배" 같은 숫자 사이 마침표는 자르지 않는다 — md2plan 과 같은 규칙). */
function sentences(t: string): string[] {
    return t.split(/(?<=[.?!]["')\]’”]*)\s+/).map((s) => s.trim()).filter(Boolean);
}

type Block =
    | { type: "h"; text: string; no: number }
    | { type: "p"; text: string; lead?: boolean }
    | { type: "list"; items: string[]; ordered: boolean }
    | { type: "quote"; text: string }
    | { type: "hr" };

/** 원고(마크다운) → 블록. 제목 줄·끝의 기준일/작성 줄·전화 줄은 네이버 글에 넣지 않는다(naver-autopost md2plan 과 같음). */
/** 소제목으로 볼 한 줄: 45자 이하, 문장부호·'~다/요/죠'로 끝나지 않고, 목록 줄(- · *)이 아님. */
function isOwnHeadingLine(line: string): boolean {
    const t = line.replace(/\*\*/g, "").trim();
    return !!t && [...t].length <= 45 && !/[.,;:…!]["'”’)\]]*$/.test(t) && !/(?:다|요|죠)$/.test(t) && !/^[-*·]\s/.test(t);
}

/** 소제목 앞 번호·기호와 감싼 ** 를 뗀다(양식이 번호 상자를 따로 붙인다). */
function stripOwnHeading(line: string): string {
    return line.replace(/\*\*/g, "").trim()
        .replace(/^(?:\d{1,2}[.)]|0\d\.?|[■□▶▷●○◆◇►]|Q\.|Q\s)\s*/, "")
        .replace(/^\[(.+)\]$/, "$1")
        .replace(/^\d{1,2}\s+(?=\S)/, "")
        .trim();
}

/**
 * 2026-12-08 대표 지시 "네이버용으로 양식만 만드는 버튼도 추가. 글 내가 다 쓰고":
 * 대표가 직접 쓴 글(마크다운 아님)을 이 양식이 읽는 모양으로 바꾼다. 문장은 한 글자도 바꾸지 않는다.
 *  - 이미 ## 소제목이 있으면 그대로 둔다.
 *  - 빈 줄이 하나도 없으면 줄마다 문단으로 본다.
 *  - 한 줄짜리 짧은 덩어리(isOwnHeadingLine)는 소제목. 덩어리 첫 줄이 번호·기호로 시작하는 짧은 줄이면 그 줄만 소제목으로 뗀다.
 */
export function ownTextToMarkdown(text: string): string {
    const src = text.replace(/\r\n?/g, "\n").replace(/[​﻿]/g, "").replace(/ /g, " ").trim();
    if (!src) return "";
    if (/^#{1,6}\s/m.test(src)) return src;
    const chunks = (/\n[ \t]*\n/.test(src) ? src.split(/\n[ \t]*\n+/) : src.split("\n"))
        .map((c) => c.split("\n").map((l) => l.trim().replace(/^[•▪◦]\s*/, "- ")).filter(Boolean)).filter((lines) => lines.length > 0);
    // 2026-12-14 대표 "내가 쓴 글을 네이버 양식으로 만드는 기능이 제대로 작동을 안해" — 네이버에 올린 글을 복사해 넣으면
    // ① 번호만 있는 줄("01")이 '##' 로 본문에 찍히고 ② 빈 줄 없이 바로 본문이 붙은 소제목이 본문에 섞이고 ③ "1. 2. 3." 목록 첫 줄이 소제목이 됐다.
    // ① 번호만 있는 줄은 바로 다음 줄(같은 덩어리 또는 다음 덩어리 첫 줄) 소제목의 번호로 붙인다.
    const numberOnly = (l: string) => /^(?:0?\d{1,2}[.)]?|PART\s*0?\d{1,2})$/i.test(l.replace(/\*\*/g, "").trim());
    for (let i = 0; i < chunks.length; i++) {
        const lines = chunks[i];
        for (let j = 0; j < lines.length; j++) {
            if (!numberOnly(lines[j])) continue;
            const num = lines[j].replace(/\*\*/g, "").replace(/^PART\s*/i, "").replace(/[.)]$/, "").padStart(2, "0");
            const target = j < lines.length - 1 ? { c: lines, k: j + 1 } : chunks[i + 1] ? { c: chunks[i + 1], k: 0 } : null;
            if (!target) continue;
            target.c[target.k] = `${num} ${target.c[target.k]}`;
            lines.splice(j, 1);
            j--;
        }
    }
    const kept = chunks.filter((lines) => lines.length > 0);
    const marked = (l: string) => /^(?:\d{1,2}[.)]|0\d|[■□▶▷●○◆◇►]|Q[.\s]|\[)/.test(l.replace(/\*\*/g, "").trim());
    // 번호·기호가 없는 줄은 '~요?' 로 끝나면 본문 질문으로 본다("처벌받을까요?")
    const headingLike = (lines: string[]) => lines.length === 1 && isOwnHeadingLine(lines[0]) && (marked(lines[0]) || !/요\?$/.test(lines[0]));
    // 본문 문장 줄: 한 문단을 한 줄에 쓴 긴 줄. 모바일처럼 짧게 줄을 끊어 쓴 문단("남편의 외도를 알게 된 뒤⏎가장 먼저…")은
    // 첫 줄이 소제목처럼 보여도 소제목이 아니다 → 다음 줄이 45자를 넘고, 첫 줄이 조사·연결 어미로 끝나지 않을 때만.
    const sentenceLike = (l: string) => [...l].length > 45 && (/[.!?。…]["'”’)\]]*$/.test(l) || /(?:다|요|죠)$/.test(l));
    const continues = (l: string) => /(?:은|는|이|가|을|를|에|에서|와|과|도|만|고|며|면|서|데|지만|니까|는데|해서|하여|으로|로|의|및|한|된|할|던|인|게|도록)$/.test(l.replace(/\*\*/g, "").trim());
    const listItem = (l: string) => /^(?:\d{1,2}[.)]|[-*·•])\s/.test(l);
    return kept.map((lines, i) => {
        // ③ 두 줄 이상이 번호·기호 목록이면 목록 그대로 — 목록 첫 줄을 소제목으로 떼지 않는다.
        //    목록 앞에 목록 아닌 줄("■ 준비할 서류", 안내 문장)이 있으면 그 줄은 소제목/문단으로 따로 뗀다.
        if (lines.length > 1 && lines.filter(listItem).length >= 2) {
            const at = lines.findIndex(listItem);
            if (at <= 0) return lines.join("\n");
            const head = lines.slice(0, at), rest = lines.slice(at).join("\n");
            return head.length === 1 && isOwnHeadingLine(head[0]) && (marked(head[0]) || !/요\?$/.test(head[0]))
                ? `## ${stripOwnHeading(head[0])}\n\n${rest}` : `${head.join("\n")}\n\n${rest}`;
        }
        // 소제목 바로 뒤에 또 소제목 모양이 오면 앞의 것은 본문 한 줄로 본다(번호·기호가 있으면 소제목 유지)
        const next = kept[i + 1];
        if (headingLike(lines) && (marked(lines[0]) || !(next && headingLike(next)))) return `## ${stripOwnHeading(lines[0])}`;
        // ② 덩어리 첫 줄이 소제목 모양이고 다음 줄이 본문 문장이면(빈 줄 없이 붙어 있어도) 첫 줄을 소제목으로 뗀다
        if (lines.length > 1 && isOwnHeadingLine(lines[0]) && (marked(lines[0]) || (!/요\?$/.test(lines[0]) && !continues(lines[0]) && sentenceLike(lines[1])))) {
            return `## ${stripOwnHeading(lines[0])}\n\n${lines.slice(1).join("\n")}`;
        }
        return lines.join("\n");
    }).join("\n\n");
}

export function naverBlocks(body: string, title?: string): Array<Extract<Block, { type: "h" | "p" | "list" }>> {
    let md = body.replace(/\r\n?/g, "\n").trim();
    const first = md.match(/^#{1,6}\s+(.+)\n/);
    if (first && (!title || plain(first[1]) === plain(title) || /^#\s/.test(md))) md = md.slice(first[0].length);
    const footer = md.search(/\n-{3,}\s*\n+\s*\*\*기준일\*\*/);
    if (footer >= 0) md = md.slice(0, footer);
    md = md.replace(/^\[전화 상담[^\n]*\]\(tel:[^)]*\)\s*$/gm, "");

    const out: Array<Extract<Block, { type: "h" | "p" | "list" }>> = [];
    let no = 0;
    let afterHeading = false;
    for (const chunk of md.split(/\n{2,}/).map((c) => c.trim()).filter(Boolean)) {
        const lines = chunk.split("\n").map((l) => l.trim()).filter(Boolean);
        if (/^-{3,}$/.test(lines[0]) && lines.length === 1) continue;
        if (/^#{1,6}\s/.test(lines[0])) {
            out.push({ type: "h", text: plain(lines[0].replace(/^#+\s*/, "")), no: ++no });
            afterHeading = true;
            lines.shift();
            if (!lines.length) continue;
        }
        if (lines.every((l) => /^[-*·]\s/.test(l))) { out.push({ type: "list", ordered: false, items: lines.map((l) => plain(l.replace(/^[-*·]\s+/, ""))) }); afterHeading = false; continue; }
        if (lines.every((l) => /^\d+[.)]\s/.test(l))) { out.push({ type: "list", ordered: true, items: lines.map((l) => plain(l.replace(/^\d+[.)]\s+/, ""))) }); afterHeading = false; continue; }
        const ss = sentences(plain(lines.join(" ")));
        for (let i = 0; i < ss.length; i += CLEAN.maxSentences) {
            out.push({ type: "p", text: ss.slice(i, i + CLEAN.maxSentences).join(" "), lead: afterHeading && i === 0 });
        }
        afterHeading = false;
    }
    return out;
}

/** 문단 글자에 강조 표시를 입힌 HTML. 겹치거나 못 찾은 강조는 건너뛴다. */
function markedHtml(text: string, marks: NonNullable<NaverDecor["marks"]>, accent: string): string {
    const spans: Array<{ start: number; end: number; style: NaverMarkStyle }> = [];
    for (const m of marks) {
        const needle = plain(m.text);
        if (!needle) continue;
        const start = text.indexOf(needle);
        if (start < 0) continue;
        const end = start + needle.length;
        if (spans.some((s) => start < s.end && end > s.start)) continue;
        spans.push({ start, end, style: m.style });
    }
    spans.sort((a, b) => a.start - b.start);
    let html = "", at = 0;
    for (const s of spans) {
        html += esc(text.slice(at, s.start));
        const inner = `<b>${esc(text.slice(s.start, s.end))}</b>`;
        html += s.style === "accent" ? `<span style="color:${accent};">${inner}</span>`
            : s.style === "gray" ? `<span style="background-color:${CLEAN.gray};">${inner}</span>`
            : s.style === "underline" ? `<u>${inner}</u>`
            : inner;
        at = s.end;
    }
    return html + esc(text.slice(at));
}

const para = (inner: string, align: "justify" | "center") =>
    `<p style="line-height:2;text-align:${align};"><span style="font-size:${CLEAN.bodyPx}px;">${inner}</span></p>`;
const BLANK = `<p style="line-height:2;"><br></p>`;

function headBox(no: number, text: string, labelBg: string): string {
    const cell = `border:0;background-color:${CLEAN.boxBg};`;
    const label = String(no).padStart(2, "0");
    return `<table style="border-collapse:collapse;width:100%;border:0;"><tbody>`
        + `<tr><td style="width:33%;border:0;background-color:${labelBg};"><span style="color:#ffffff;font-size:${CLEAN.headPx}px;"><b>${label}</b></span></td>`
        + `<td style="width:33%;${cell}"></td><td style="width:34%;${cell}"></td></tr>`
        + `<tr><td colspan="3" style="${cell}"><span style="font-size:${CLEAN.headPx}px;"><b>${esc(text)}</b></span></td></tr>`
        + `</tbody></table>`;
}

/**
 * 네이버 스마트에디터 붙여넣기용 HTML(본문만 — 제목은 편집기 제목 칸에 따로 넣는다).
 * decor 가 없으면 구조(번호 상자·짧은 문단·빈 줄·가운데 리드)만 만든다.
 */
export function toNaverCleanHtml(body: string, opts: { title?: string; firm?: NaverFirmStyle; decor?: NaverDecor | null; imageMarker?: (slot: NaverImageSlot) => string } = {}): string {
    const firm = opts.firm || NAVER_FIRM_STYLES[0];
    const decor = opts.decor || {};
    const blocks: Block[] = naverBlocks(body, opts.title);
    if (!blocks.length) return "";

    // 인용구·구분선 끼우기(뒤에서부터 넣어 앞 번호가 밀리지 않게)
    const findP = (needle: string) => {
        const n = plain(needle);
        return n ? blocks.findIndex((b) => (b.type === "p" && b.text.includes(n)) || (b.type === "list" && b.items.some((i) => i.includes(n)))) : -1;
    };
    const inserts: Array<{ at: number; block: Block; order: number }> = [];
    const firstP = blocks.findIndex((b) => b.type === "p");
    if (decor.hook?.trim() && firstP >= 0) inserts.push({ at: firstP + 1, block: { type: "quote", text: plain(decor.hook) }, order: 0 });
    for (const k of decor.keys || []) {
        const i = findP(k.after);
        if (i >= 0 && k.text?.trim()) inserts.push({ at: i + 1, block: { type: "quote", text: plain(k.text) }, order: 0 });
    }
    if (decor.summary?.text?.trim()) {
        const i = findP(decor.summary.before);
        if (i >= 0) inserts.push({ at: i, block: { type: "quote", text: plain(decor.summary.text) }, order: 0 });
    }
    for (const n of decor.hrBefore || []) {
        const i = blocks.findIndex((b) => b.type === "h" && b.no === n);
        if (i > 0) inserts.push({ at: i, block: { type: "hr" }, order: 1 });
    }
    inserts.sort((a, b) => b.at - a.at || b.order - a.order);
    for (const ins of inserts) blocks.splice(ins.at, 0, ins.block);

    const marks = decor.marks || [];
    const out: string[] = [];
    const marker = opts.imageMarker;
    const midNo = marker ? middleHeadingNo(body, opts.title) : null;
    if (marker) out.push(marker("top"));
    for (const b of blocks) {
        switch (b.type) {
            case "h":
                if (marker && b.no === midNo) out.push(marker("middle"));
                out.push(headBox(b.no, b.text, firm.labelBg));
                break;
            case "p": {
                // 2026-12-14 대표 "이렇게 나오는 이유가 뭐지": 40자 이하 문단을 모두 가운데로 두니, 단계·나열 문장이 길이에 따라
                // 가운데·왼쪽으로 들쭉날쭉했다. → 가운데는 소제목 바로 뒤 리드 문단과, 문장 통째 강조(꾸밈 marks)가 걸린 짧은 한 줄만.
                const len = [...b.text].length;
                const emphasized = marks.some((m) => { const n = plain(m.text); return !!n && b.text.includes(n) && [...n].length >= len * 0.6; });
                const center = b.lead ? len <= CLEAN.leadMax : len <= CLEAN.centerMax && emphasized;
                out.push(para(markedHtml(b.text, marks, firm.accent), center ? "center" : "justify"));
                for (let i = 0; i < CLEAN.blankLines; i++) out.push(BLANK);
                break;
            }
            case "list":
                b.items.forEach((item, i) => out.push(para((b.ordered ? `${i + 1}. ` : "· ") + markedHtml(item, marks, firm.accent), "justify")));
                for (let i = 0; i < CLEAN.blankLines; i++) out.push(BLANK);
                break;
            case "quote":
                out.push(`<blockquote><p><b>${esc(b.text)}</b></p></blockquote>`);
                break;
            case "hr":
                out.push("<hr>");
                break;
        }
    }
    // 끝의 빈 줄은 붙여넣은 뒤 이어 쓸 자리로 하나만 남긴다
    while (out.length > 1 && out[out.length - 1] === BLANK && out[out.length - 2] === BLANK) out.pop();
    if (marker) out.push(marker("end"));
    return `<div>${out.join("")}</div>`;
}

/** 꾸밈 설계에서 본문에 없는 문장을 걸러 낸다(모델이 문장을 살짝 바꿔 쓰면 자리를 못 찾으므로). */
export function validDecor(body: string, decor: NaverDecor, title?: string): { decor: NaverDecor; dropped: number } {
    const texts = naverBlocks(body, title).flatMap((b) => (b.type === "list" ? b.items : b.type === "p" ? [b.text] : []));
    const has = (s: string) => { const n = plain(s || ""); return !!n && texts.some((t) => t.includes(n)); };
    let dropped = 0;
    const keep = <T,>(ok: boolean, v: T) => { if (!ok) dropped++; return ok ? v : undefined; };
    const keys = (decor.keys || []).filter((k) => keep(has(k.after) && !!k.text?.trim(), true));
    const marks = (decor.marks || []).filter((m) => keep(has(m.text) && ["accent", "gray", "underline", "bold"].includes(m.style), true));
    const summary = decor.summary ? keep(has(decor.summary.before) && !!decor.summary.text?.trim(), decor.summary) : undefined;
    return { decor: { hook: decor.hook?.trim() || undefined, keys, summary, marks, hrBefore: decor.hrBefore }, dropped };
}

/** 소제목 수로 구분선 자리를 정한다(발행 글 기준: 소제목 5개 이상이면 3·5번 앞, 4개면 3번 앞). */
export function defaultHrBefore(body: string, title?: string): number[] {
    const n = naverBlocks(body, title).filter((b) => b.type === "h").length;
    return n >= 5 ? [3, 5] : n === 4 ? [3] : [];
}
