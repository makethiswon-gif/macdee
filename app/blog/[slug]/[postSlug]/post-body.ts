// 변호사 블로그 글 본문(마크다운) → 화면 블록. 2026-11-29 글 화면 C안(밝은 읽기·핵심만 보기·조문 칩).
// 저장된 원고에는 강조 표시가 없어, 각 소제목 첫 문단의 첫 문장(짧으면 두 문장)을 '핵심 문장'으로 본다
// (맥디 원고는 소제목마다 답을 먼저 쓰는 구조다).

export type Inline = { key: string; rest: string };
export type Block =
    | { t: "p"; text: Inline }
    | { t: "h3"; text: string }
    | { t: "table"; head: string[]; rows: string[][] }
    | { t: "list"; items: Inline[] }
    | { t: "steps"; items: { h: string; x: Inline }[] };
export type Section = { title: string | null; blocks: Block[]; laws: LawRef[] };
export type Faq = { q: string; a: string[] };
export type LawRef = { label: string; url: string; context: string };
export type ParsedBody = { lead: Section | null; sections: Section[]; faq: Faq[]; note: string | null; basisDate: string | null };

/** 원고가 JSON·코드블록으로 저장된 옛 글도 본문만 꺼낸다(예전 renderBody 와 같은 처리). */
export function unwrapBody(raw: string): string {
    let body = raw;
    const code = body.match(/^\s*```(?:json)?\s*\n?([\s\S]*?)\n?\s*```\s*$/);
    if (code) body = code[1].trim();
    if (body.trimStart().startsWith("{")) {
        try {
            const parsed = JSON.parse(body.trim());
            if (parsed.body) body = parsed.body;
            else if (parsed.title) body = parsed.content || parsed.text || JSON.stringify(parsed, null, 2);
        } catch {
            const m = body.match(/"body"\s*:\s*"((?:[^"\\]|\\.)*)"/);
            if (m) body = m[1].replace(/\\n/g, "\n").replace(/\\"/g, '"');
        }
    }
    body = body.replace(/\\n/g, "\n").replace(/\\(["'`\\/])/g, "$1");
    body = body.replace(/^>\s*/gm, "").replace(/^\s*[-*_]{3,}\s*$/gm, "");
    return body;
}

const sentences = (s: string) => s.split(/(?<=[.!?])\s+(?=\S)/);

/** 첫 문장(25자 미만이면 다음 문장까지)을 핵심으로. */
export function splitKey(text: string, withKey = true): Inline {
    if (!withKey) return { key: "", rest: text };
    const ss = sentences(text);
    let n = 1;
    if (ss[0] && ss[0].length < 25 && ss.length > 1) n = 2;
    return { key: ss.slice(0, n).join(" "), rest: ss.slice(n).join(" ") };
}

// "도로교통법 제44조", "형사소송법 제453조", "상가건물 임대차보호법 제10조의8". '같은 법 제N조'처럼 이름이 없으면 잡지 않는다.
const LAW_RE = /(?:([가-힣]+)\s)?([가-힣]+(?:법|법률|시행령|시행규칙))\s*제\s*(\d+)\s*조(?:\s*의\s*(\d+))?/g;
const NAME_HEAD = /(건물|관한|도시|및|등에|처벌|보호|주거환경|특례)$/; // 두 낱말 법 이름의 앞 낱말

function findLaws(texts: string[]): LawRef[] {
    const out = new Map<string, LawRef>();
    for (const t of texts) {
        for (const s of sentences(t)) {
            for (const m of s.matchAll(LAW_RE)) {
                const name = m[1] && NAME_HEAD.test(m[1]) ? `${m[1]} ${m[2]}` : m[2];
                const no = `제${m[3]}조${m[4] ? `의${m[4]}` : ""}`;
                const label = `${name} ${no}`;
                if (out.has(label)) continue;
                out.set(label, {
                    label,
                    url: `https://www.law.go.kr/법령/${encodeURIComponent(name.replace(/\s+/g, ""))}/${encodeURIComponent(no)}`,
                    context: s.trim(),
                });
            }
        }
    }
    return [...out.values()].slice(0, 4);
}

const isTableRow = (l: string) => /^\s*\|.*\|\s*$/.test(l);
const isTableSep = (l: string) => /^\s*\|(\s*:?-+:?\s*\|)+\s*$/.test(l);
const cells = (l: string) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
const LIST_RE = /^\s*[-•*]\s+/;
const STEP_RE = /^\s*\d+[.)]\s+/;
const NOTE_RE = /^(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일\s*기준/;
const FAQ_RE = /자주\s*묻는\s*질문|^FAQ$|^Q&A$/i;

// "**현장 확인과 측정.** 경찰이…" / "현장 확인과 측정. 경찰이…" → 제목 + 본문
function stepOf(text: string): { h: string; x: Inline } {
    const b = text.match(/^\*\*(.{1,40}?)\*\*\s*(.*)$/);
    if (b) return { h: b[1].replace(/[.:：]\s*$/, ""), x: splitKey(b[2] || "") };
    const m = text.match(/^(.{2,24}?)[.:]\s+(.+)$/);
    if (m && !/[다요]$/.test(m[1])) return { h: m[1], x: splitKey(m[2]) };
    return { h: "", x: splitKey(text) };
}

export function parseBody(raw: string): ParsedBody {
    const lines = unwrapBody(raw).split("\n");
    const sections: Section[] = [];
    const faq: Faq[] = [];
    let note: string | null = null;
    let basisDate: string | null = null;
    let cur: Section = { title: null, blocks: [], laws: [] };
    let inFaq = false;
    let firstP = true; // 이 소제목의 첫 문단인가

    const push = (b: Block) => cur.blocks.push(b);
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const trimmed = line.trim();
        if (!trimmed) continue;
        if (/^#\s/.test(trimmed)) continue;

        if (/^##\s/.test(trimmed)) {
            const title = trimmed.replace(/^##\s+/, "").replace(/\*\*/g, "");
            sections.push(cur);
            inFaq = FAQ_RE.test(title);
            cur = { title, blocks: [], laws: [] };
            firstP = true;
            continue;
        }
        if (/^###\s/.test(trimmed)) {
            const text = trimmed.replace(/^###\s+/, "").replace(/\*\*/g, "");
            if (inFaq) faq.push({ q: text, a: [] });
            else push({ t: "h3", text });
            continue;
        }
        const noteM = trimmed.replace(/^[*_]+|[*_]+$/g, "").match(NOTE_RE);
        if (noteM) {
            note = trimmed.replace(/^[*_]+|[*_]+$/g, "");
            basisDate = `${noteM[1]}.${noteM[2].padStart(2, "0")}.${noteM[3].padStart(2, "0")}`;
            continue;
        }
        if (inFaq) {
            if (faq.length) faq[faq.length - 1].a.push(trimmed.replace(LIST_RE, "• "));
            else push({ t: "p", text: splitKey(trimmed, false) });
            continue;
        }
        if (isTableRow(line) && i + 1 < lines.length && isTableSep(lines[i + 1])) {
            const head = cells(line);
            const rows: string[][] = [];
            for (i += 2; i < lines.length && isTableRow(lines[i]); i++) rows.push(cells(lines[i]));
            i--;
            push({ t: "table", head, rows });
            continue;
        }
        if (LIST_RE.test(line) || STEP_RE.test(line)) {
            const re = LIST_RE.test(line) ? LIST_RE : STEP_RE;
            const items: string[] = [];
            for (; i < lines.length; i++) {
                if (re.test(lines[i])) items.push(lines[i].replace(re, "").trim());
                else if (!lines[i].trim() && i + 1 < lines.length && re.test(lines[i + 1])) continue;
                else break;
            }
            i--;
            // 번호 목록, 또는 항목마다 굵은 제목이 붙은 목록 → 옆으로 넘기는 카드. 그 밖의 목록은 점 목록.
            if (re === STEP_RE || (items.length > 1 && items.every((x) => /^\*\*.{1,40}?\*\*\s*\S/.test(x)))) push({ t: "steps", items: items.map(stepOf) });
            else push({ t: "list", items: items.map((x) => splitKey(x)) });
            continue;
        }
        push({ t: "p", text: splitKey(trimmed, firstP) });
        firstP = false;
    }
    sections.push(cur);

    for (const s of sections) {
        const texts = s.blocks.flatMap((b) =>
            b.t === "p" ? [b.text.key + " " + b.text.rest]
                : b.t === "list" ? b.items.map((x) => x.key + " " + x.rest)
                    : b.t === "steps" ? b.items.map((x) => x.x.key + " " + x.x.rest)
                        : b.t === "table" ? b.rows.map((r) => r.join(" ")) : []);
        s.laws = findLaws(texts);
    }
    const lead = sections[0] && sections[0].title === null ? sections.shift()! : null;
    return { lead: lead && lead.blocks.length ? lead : null, sections: sections.filter((s) => s.blocks.length && !(s.title && FAQ_RE.test(s.title))), faq, note, basisDate };
}

/** 표지 한 줄 답: 첫 문단의 핵심 문장. */
export function coverAnswer(p: ParsedBody): string {
    const first = p.lead?.blocks.find((b) => b.t === "p") as { t: "p"; text: Inline } | undefined;
    const s = first?.text.key || "";
    return s.length > 110 ? s.slice(0, 108) + "…" : s;
}

/** 브랜드 색이 흰 바탕 글자색으로 너무 밝으면 기본 파랑. */
export function accentOf(hex: string | null | undefined): string {
    const m = /^#?([0-9a-f]{6})$/i.exec((hex || "").trim());
    if (!m) return "#2F4BFF";
    const n = parseInt(m[1], 16);
    const lin = (v: number) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    const L = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
    return L > 0.3 ? "#2F4BFF" : `#${m[1]}`;
}
