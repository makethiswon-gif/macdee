"use client";

import { useEffect, useMemo, useState } from "react";
import { BAN_WORDS, type Hot } from "@/lib/blogcheck/shared";
import { CopyBtn, Head, JobLine, ask, nf, since, useJob, type ViewProps } from "./ui";

// ── 글 검사(형태소 분석기) ── 조사를 떼어 내는 간단한 규칙으로 센다. 사전을 쓰는 정식 분석은 아니다.
const JOSA = ["으로부터", "에게서는", "에서부터", "이라고는", "으로는", "에서는", "에게는", "이라는", "이라고", "까지는", "부터는", "에게서", "으로써", "으로서", "이라도", "에서도", "에게도", "으로도", "라는", "라고", "에서", "에게", "으로", "까지", "부터", "보다", "처럼", "마다", "조차", "밖에", "이나", "이며", "이고", "이란", "에는", "에도", "와는", "과는", "로는", "로도", "하고", "은", "는", "이", "가", "을", "를", "의", "에", "도", "만", "과", "와", "로", "나", "며"];
const VERB = /(습니다|합니다|입니다|됩니다|ㅂ니다|니다|세요|어요|아요|해요|네요|까요|나요|하면|되면|으면|하는|되는|있는|없는|하고|되고|해서|돼서|어서|아서|했다|한다|된다|이다|있다|없다|하지|되지|않는|않은|않고|하여|되어|했던|하던|할|될|한|된|해|돼|다)$/;
const GOOD = ["좋", "감사", "행복", "안전", "해결", "도움", "가능", "회복", "인정", "유리", "보호", "편안", "성공", "만족", "추천", "기쁘", "다행", "충분", "명확", "원만"];
const BAD = ["처벌", "위반", "불리", "피해", "손해", "거부", "거절", "위험", "불안", "실패", "분쟁", "다툼", "폭행", "사기", "징역", "벌금", "취소", "걱정", "나쁘", "어렵", "불가능", "미지급", "협박", "구속"];
const countOf = (t: string, w: string) => t.split(w).length - 1;

export function Morph({ arg }: ViewProps) {
    const [text, setText] = useState(arg);
    const r = useMemo(() => {
        const map = new Map<string, { w: string; n: number; type: string }>();
        for (const raw of text.match(/[가-힣]+|[A-Za-z][A-Za-z0-9]*|\d[\d,.]*/g) ?? []) {
            let w = raw, type = /^[가-힣]/.test(raw) ? "명사" : /^\d/.test(raw) ? "숫자" : "외국어";
            if (type === "명사") { if (raw.length > 1 && VERB.test(raw)) type = "서술어"; else { const j = JOSA.find((x) => raw.length - x.length >= 2 && raw.endsWith(x)); if (j) w = raw.slice(0, -j.length); } }
            if (w.length < 2 && type !== "숫자") continue;
            const o = map.get(w) ?? { w, n: 0, type }; o.n++; map.set(w, o);
        }
        const g = GOOD.reduce((s, w) => s + countOf(text, w), 0), b = BAD.reduce((s, w) => s + countOf(text, w), 0);
        return { words: [...map.values()].sort((a, c) => c.n - a.n || a.w.localeCompare(c.w)), g, b, ban: BAN_WORDS.map((x) => ({ ...x, hits: x.words.map((w) => ({ w, n: countOf(text, w) })).filter((h) => h.n) })) };
    }, [text]);
    const [type, setType] = useState("명사"), rows = r.words.filter((w) => type === "전체" || w.type === type), top = rows[0]?.n ?? 1, tot = r.g + r.b, pos = tot ? Math.round((r.g / tot) * 100) : 50, bans = r.ban.reduce((s, x) => s + x.hits.length, 0);
    return <>
        <Head title="글 검사" right={<CopyBtn text={rows.map((w) => `${w.w}\t${w.n}`).join("\n")}>결과 복사</CopyBtn>}>올리기 전에 원고를 붙여 넣으면 많이 쓴 말, 분위기, 쓰면 안 되는 말을 봅니다. 글은 어디에도 보내지 않습니다.</Head>
        <textarea className="bc-big" rows={11} maxLength={10000} value={text} onChange={(e) => setText(e.target.value)} placeholder="원고 붙여 넣기" aria-label="원고" />
        <dl className="bc-stats"><div><dt>글자 수</dt><dd>{nf([...text].length)} / 10,000</dd></div><div><dt>띄어쓰기 빼고</dt><dd>{nf([...text.replace(/\s/g, "")].length)}</dd></div><div><dt>네이버 바이트</dt><dd>{nf([...text].reduce((s, c) => s + (c.charCodeAt(0) > 127 ? 2 : 1), 0))}</dd></div><div><dt>문장</dt><dd>{nf((text.match(/[.?!。](\s|$)/g) ?? []).length)}</dd></div></dl>
        <section className="bc-card"><h2>쓰면 안 되는 말 {bans ? `${bans}개` : "없음"}</h2>{r.ban.filter((g) => g.hits.length).map((g) => <p key={g.key} className={g.key === "ad" ? "bc-note" : "bc-err"}><b>{g.label}</b> {g.hits.map((h) => `${h.w} ${h.n}번`).join(", ")}<br /><small>{g.why}</small></p>)}{!bans && <p className="bc-sub">{text ? "등록해 둔 말은 나오지 않았습니다." : "원고를 넣으면 확인합니다."}</p>}</section>
        <div className="bc-two"><section className="bc-card"><div className="bc-row"><h2>낱말 빈도</h2><div className="bc-seg">{["명사", "서술어", "외국어", "숫자", "전체"].map((t) => <button key={t} aria-pressed={type === t} onClick={() => setType(t)}>{t}</button>)}</div></div>{rows.slice(0, 40).map((w) => <div className="bc-part" key={w.w + w.type}><span>{w.w}</span><span className="bc-exp"><i style={{ width: `${(w.n / top) * 100}%` }} /></span><span className="num">{w.n}</span></div>)}{!rows.length && <p className="bc-empty">결과가 여기에 나옵니다.</p>}</section>
            <section className="bc-card"><h2>분위기</h2>{tot > 0 && <><div className="bc-mood"><i style={{ width: `${pos}%` }} /></div><p>긍정 {pos}% · 부정 {100 - pos}%</p></>}<p className="bc-sub">{tot ? `긍정으로 읽히는 말 ${r.g}번, 부정으로 읽히는 말 ${r.b}번입니다. 법률 글은 소재 때문에 부정이 높게 나오는 편입니다.` : "판단할 말이 아직 없습니다."}</p></section></div>
    </>;
}

export function Trends({ go }: ViewProps) {
    const [hot, setHot] = useState<Hot[] | null>(null), [err, setErr] = useState(""), [i, setI] = useState(0), [open, setOpen] = useState(0);
    useEffect(() => { const load = () => ask<{ hot: Hot[] }>("/api/blogcheck?hot=1").then((r) => { setHot(r.hot); setErr(""); }).catch((e) => setErr(e.message)); load(); const t = setInterval(load, 5 * 60e3); return () => clearInterval(t); }, []);
    const cur = hot?.[i], newsOf = (k: string) => hot?.[0]?.items.find((x) => x.k === k)?.news ?? [];
    return <>
        <Head title="실시간 검색어" right={hot && hot.length > 1 && <select value={i} aria-label="시각" onChange={(e) => { setI(Number(e.target.value)); setOpen(0); }}>{hot.map((h, n) => <option key={h.at} value={n}>{n ? new Date(h.at).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "지금"}</option>)}</select>}>구글 트렌드의 한국 인기 검색어입니다. 네이버는 실시간 검색어를 없앴습니다. 30분마다 새로 읽고 하루치를 남깁니다.</Head>
        {err && <p className="bc-err">{err}</p>}
        {cur ? <><p className="bc-sub">{since(cur.at)} 읽음</p><ol className="bc-hot">{cur.items.map((x, n) => <li key={x.k}><button aria-expanded={open === n} onClick={() => setOpen(open === n ? -1 : n)}><b>{n + 1}</b><span>{x.k}</span><small>{x.traffic}</small></button>{open === n && <div>{(x.news ?? newsOf(x.k)).map((w) => <a key={w.u} href={/^https?:/.test(w.u) ? w.u : "#"} target="_blank" rel="noreferrer">{w.t}<small>{w.s}</small></a>)}<button className="bc-btn" onClick={() => go("master", x.k)}>키워드 조회</button></div>}</li>)}</ol></> : !err && <p className="bc-empty">{hot ? "작업기가 아직 읽어 오지 않았습니다." : "불러오는 중"}</p>}
    </>;
}

const VOICES: [string, "여성" | "남성", string][] = [["Kore", "여성", "단단한"], ["Zephyr", "여성", "밝은"], ["Leda", "여성", "앳된"], ["Aoede", "여성", "산뜻한"], ["Callirrhoe", "여성", "느긋한"], ["Autonoe", "여성", "환한"], ["Despina", "여성", "매끄러운"], ["Erinome", "여성", "또렷한"], ["Laomedeia", "여성", "경쾌한"], ["Achernar", "여성", "부드러운"], ["Gacrux", "여성", "성숙한"], ["Pulcherrima", "여성", "당찬"], ["Vindemiatrix", "여성", "다정한"], ["Sulafat", "여성", "따뜻한"], ["Charon", "남성", "설명하는"], ["Puck", "남성", "활기찬"], ["Fenrir", "남성", "들뜬"], ["Orus", "남성", "단단한"], ["Enceladus", "남성", "숨결 있는"], ["Iapetus", "남성", "또렷한"], ["Umbriel", "남성", "느긋한"], ["Algieba", "남성", "매끄러운"], ["Algenib", "남성", "거친"], ["Rasalgethi", "남성", "설명하는"], ["Alnilam", "남성", "단단한"], ["Schedar", "남성", "고른"], ["Achird", "남성", "친근한"], ["Zubenelgenubi", "남성", "편한"], ["Sadachbia", "남성", "생기 있는"], ["Sadaltager", "남성", "박식한"]];
export function Tts({ data }: ViewProps) {
    const [text, setText] = useState(""), [voice, setVoice] = useState("Kore"), [two, setTwo] = useState(false), [voiceB, setVoiceB] = useState("Charon"), [mood, setMood] = useState("차분하고 또렷한"), [accent, setAccent] = useState(""), [age, setAge] = useState(""), [model, setModel] = useState("flash"), [sex, setSex] = useState("전체");
    const j = useJob<{ url: string | null; seconds: number }>();
    const style = [accent && `${accent} 사투리 억양의`, age, mood].filter(Boolean).join(" "), list = VOICES.filter((v) => sex === "전체" || v[1] === sex);
    const pick = (label: string, cur: string, set: (v: string) => void) => <div><h3>{label}</h3><div className="bc-voices">{list.map(([v, s, d]) => <button key={v} type="button" aria-pressed={cur === v} onClick={() => set(v)}><b>{v}</b><small>{s} · {d}</small></button>)}</div></div>;
    return <>
        <Head title="목소리 만들기">글을 제미나이 음성으로 읽어 파일로 만듭니다. 만들 때마다 우리 제미나이 API 요금이 나옵니다.</Head>
        {data.worker && !data.worker.tts && <p className="bc-err">PC 작업기에 제미나이 키가 없습니다.</p>}
        <textarea className="bc-big" rows={7} maxLength={3000} value={text} onChange={(e) => setText(e.target.value)} placeholder={two ? "A: 안녕하세요.\nB: 네, 반갑습니다." : "읽을 글"} aria-label="읽을 글" />
        <div className="bc-row"><span className="bc-sub num">{nf(text.length)} / 3,000</span><label className="bc-check"><input type="checkbox" checked={two} onChange={(e) => setTwo(e.target.checked)} />두 사람 대화(A:, B:)</label><div className="bc-seg">{[["flash", "고품질"], ["lite", "빠르고 싸게"]].map(([v, n]) => <button key={v} aria-pressed={model === v} onClick={() => setModel(v)}>{n}</button>)}</div></div>
        <div className="bc-form"><label className="bc-inline">말투<select value={mood} onChange={(e) => setMood(e.target.value)}>{["차분하고 또렷한", "따뜻하고 다정한", "자신 있는", "밝고 경쾌한", "진지하고 무거운", "긴장감 있는", "속삭이는"].map((x) => <option key={x}>{x}</option>)}</select></label><label className="bc-inline">연령대<select value={age} onChange={(e) => setAge(e.target.value)}><option value="">목소리 그대로</option>{["청년", "중년", "장년"].map((x) => <option key={x} value={`${x}의`}>{x}</option>)}</select></label><label className="bc-inline">지역 말투<select value={accent} onChange={(e) => setAccent(e.target.value)}><option value="">표준어</option>{["전라도", "경상도", "충청도", "강원도", "제주도"].map((x) => <option key={x}>{x}</option>)}</select></label><div className="bc-seg">{["전체", "여성", "남성"].map((s) => <button key={s} aria-pressed={sex === s} onClick={() => setSex(s)}>{s}</button>)}</div></div>
        {pick(two ? "A 목소리" : "목소리", voice, setVoice)}{two && pick("B 목소리", voiceB, setVoiceB)}
        <div className="bc-row"><button className="bc-btn main" disabled={j.busy || !text.trim() || !data.worker?.tts} onClick={() => j.run("tts", { text, voice, voiceB: two ? voiceB : null, style, model })}>목소리 만들기</button></div>
        <JobLine j={j} />
        {j.result?.url && <section className="bc-card"><audio controls src={j.result.url} /><p><a href={j.result.url} download>WAV 받기</a></p></section>}
    </>;
}
