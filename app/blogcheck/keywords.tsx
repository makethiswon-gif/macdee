"use client";

import { useMemo, useState } from "react";
import { CopyBtn, Head, JobLine, Lv, NeedAds, csv, labelOf, nf, since, useJob, useSaved, type ViewProps } from "./ui";

const parse = (t: string) => [...new Set(t.split(/[\n,]/).map((s) => s.trim()).filter(Boolean))];
const docsOf = (r: { docs?: number | null; docsCap?: boolean }) => (r.docsCap ? "1,000+" : nf(r.docs));
const ratio = (v: number | null | undefined) => (v == null ? "-" : v < 10 ? v.toFixed(3) : nf(Math.round(v)));

type Row = { k: string; pc: number | null; mo: number | null; sum: number | null; docs: number | null; docsCap?: boolean; ratio: number | null; related: { k: string; from: string }[]; top: { kind: string; blog: string; url: string; ours: boolean }[] | null; limited: boolean; at?: string };
const TAG_FORMATS: [string, (t: string[]) => string][] = [["A,B,C", (t) => t.join(",")], ["A B C", (t) => t.join(" ")], ["#A,#B,#C", (t) => t.map((x) => "#" + x).join(",")], ["#A #B #C", (t) => t.map((x) => "#" + x).join(" ")]];

export function Master({ data, arg }: ViewProps) {
    const [text, setText] = useState(arg), [ranks, setRanks] = useState(false), [fmt, setFmt] = useState(3), [open, setOpen] = useState("");
    const [rows, setRows] = useSaved<Row>("master", 100);
    const j = useJob<{ rows: Row[] }>((r) => { const at = new Date().toISOString(); setRows((old) => [...r.rows.map((x) => ({ ...x, at })), ...old.filter((o) => !r.rows.some((x) => x.k === o.k))]); setOpen(r.rows[0]?.k ?? ""); });
    const keys = parse(text), cur = rows.find((r) => r.k === open), tags = cur ? [cur.k, ...cur.related.map((x) => x.k)].map((t) => t.replace(/\s+/g, "")).filter((t, i, a) => a.indexOf(t) === i) : [];
    return <>
        <Head title="키워드 마스터" right={<><button className="bc-btn" disabled={!rows.length} onClick={() => csv("키워드", ["키워드", "PC", "모바일", "총합", "문서", "비율", "순위"], rows.map((r) => [r.k, r.pc, r.mo, r.sum, docsOf(r), r.ratio, r.top?.map((t) => t.kind).join("")]))}>엑셀 받기</button><button className="bc-btn" disabled={!rows.length} onClick={() => { if (window.confirm("조회한 목록을 모두 비울까요?")) setRows(() => []); }}>비우기</button></>}>월간 검색량, 블로그 문서 수, 경쟁 비율, 상위에 나온 블로그를 봅니다.</Head>
        <NeedAds data={data} />
        <form className="bc-form" onSubmit={(e) => { e.preventDefault(); if (keys.length) j.run("keyword", { keywords: keys.slice(0, 10), ranks }); }}><textarea className="grow" rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder={"키워드를 한 줄에 하나씩(한 번에 10개)\n상속포기 서류"} aria-label="키워드" /><div className="bc-col"><button className="bc-btn main" disabled={j.busy || !keys.length}>조회{keys.length > 1 ? ` ${Math.min(10, keys.length)}개` : ""}</button><label className="bc-check"><input type="checkbox" checked={ranks} onChange={(e) => setRanks(e.target.checked)} />상위 블로그도 보기(키워드당 30초)</label></div></form>
        <JobLine j={j} />
        <div className="bc-table"><table><thead><tr><th>키워드</th><th>PC</th><th>모바일</th><th>총합</th><th>문서</th><th>비율</th><th>순위 1~10</th><th>조회</th><th></th></tr></thead><tbody>{rows.map((r) => <tr key={r.k} className={r.k === open ? "on" : ""}><td className="t"><button className="bc-link" onClick={() => setOpen(r.k)}>{r.k}</button></td><td className="num">{nf(r.pc)}</td><td className="num">{nf(r.mo)}</td><td className="num">{nf(r.sum)}</td><td className="num">{docsOf(r)}</td><td className="num">{ratio(r.ratio)}</td><td>{r.limited ? "검색이 막힌 말" : r.top ? <span className="bc-kinds">{r.top.map((t, i) => <a key={t.url} className={t.ours ? "ours" : t.kind} href={t.url} target="_blank" rel="noreferrer" title={`${i + 1}위 ${t.ours ? labelOf(data, t.blog) : t.blog || t.url}`}>{t.kind}</a>)}</span> : "-"}</td><td className="num">{since(r.at)}</td><td><button className="bc-btn" onClick={() => setRows((o) => o.filter((x) => x.k !== r.k))}>빼기</button></td></tr>)}</tbody></table>{!rows.length && <p className="bc-empty">조회한 키워드가 여기에 쌓입니다.</p>}</div>
        <p className="bc-sub">비율은 문서 수를 총검색량으로 나눈 값입니다. 낮을수록 경쟁이 적습니다. N은 네이버 블로그, T는 티스토리, I는 인플루언서이고, 색이 찬 칸은 관리하는 블로그입니다. {data.worker?.open ? "문서 수는 네이버 검색 API 기준입니다." : "문서 수가 1,000개를 넘으면 네이버가 정확한 수를 보여 주지 않아 1,000+로 적고 비율은 비워 둡니다. 네이버 개발자 키를 연결하면 정확한 수가 나옵니다."}</p>
        {cur && <section className="bc-card"><h2>‘{cur.k}’ 연관 키워드</h2><div className="bc-tagrow">{cur.related.map((x) => <button key={x.k} title={x.from} onClick={() => setText((t) => parse(t + "\n" + x.k).join("\n"))}>{x.k}</button>)}{!cur.related.length && <p className="bc-empty">자동완성에 나오는 말이 없습니다.</p>}</div><h3>태그 만들기</h3><div className="bc-row"><div className="bc-seg">{TAG_FORMATS.map(([n], i) => <button key={n} aria-pressed={fmt === i} onClick={() => setFmt(i)}>{n}</button>)}</div><CopyBtn text={TAG_FORMATS[fmt][1](tags)} /></div><p className="bc-out">{TAG_FORMATS[fmt][1](tags)}</p></section>}
    </>;
}

type Idx = { keyword: string; limited: boolean; avgLevel: number | null; avgScore: number | null; vol: { pc: number; mo: number; sum: number; comp: string; ctrPc: number; ctrMo: number; ads: number } | null; rows: { rank: number; blog: string; url: string; title: string | null; name?: string; level: number | null; avg: number | null; neighbors: number | null; date: string | null; ours: boolean }[]; related: { k: string; pc?: number; mo?: number; comp?: string }[]; ours: { id: string; level: number; chance: string | null }[] };
export function KwIndex({ data, go }: ViewProps) {
    const [kw, setKw] = useState("");
    const j = useJob<Idx>(), r = j.result;
    return <>
        <Head title="키워드 지수">그 키워드로 상위에 나온 블로그들의 지수를 평균 내어, 우리 블로그가 나올 만한지 봅니다. 1~2분 걸립니다.</Head>
        <NeedAds data={data} />
        <form className="bc-form" onSubmit={(e) => { e.preventDefault(); if (kw.trim()) j.run("kwindex", { keyword: kw.trim() }); }}><input className="grow" value={kw} onChange={(e) => setKw(e.target.value)} placeholder="키워드" aria-label="키워드" /><button className="bc-btn main" disabled={j.busy || !kw.trim()}>분석</button></form>
        <JobLine j={j} />
        {r && (r.limited ? <p className="bc-err">‘{r.keyword}’은(는) 네이버가 로그인하지 않은 검색에서 막는 말입니다. 다른 말로 바꾸는 편이 좋습니다.</p> : <>
            <section className="bc-card"><h2>{r.keyword}</h2><dl className="bc-stats"><div><dt>평균 지수</dt><dd><Lv v={r.avgLevel} /></dd></div><div><dt>PC 조회</dt><dd>{nf(r.vol?.pc)}</dd></div><div><dt>모바일 조회</dt><dd>{nf(r.vol?.mo)}</dd></div><div><dt>총 조회</dt><dd>{nf(r.vol?.sum)}</dd></div><div><dt>광고 경쟁</dt><dd>{r.vol?.comp ?? "-"}</dd></div><div><dt>클릭률 PC·모바일</dt><dd>{r.vol ? `${r.vol.ctrPc}% · ${r.vol.ctrMo}%` : "-"}</dd></div><div><dt>광고 수</dt><dd>{nf(r.vol?.ads)}</dd></div></dl><h3>우리 블로그가 나올 가능성</h3><div className="bc-chance">{r.ours.map((o) => <span key={o.id}><b>{labelOf(data, o.id)}</b><Lv v={o.level} /><em className={o.chance === "높음" ? "good" : o.chance === "보통" ? "soso" : "bad"}>{o.chance ?? "-"}</em></span>)}</div><p className="bc-sub">상위 블로그 평균 점수와 견준 추정입니다. 노출을 보장하지 않습니다.</p></section>
            <div className="bc-table"><table><thead><tr><th>순위</th><th>제목</th><th>지수</th><th>평균 방문</th><th>이웃</th><th>최신성</th></tr></thead><tbody>{r.rows.map((x) => <tr key={x.url} className={x.ours ? "on" : ""}><td className="num">{x.rank}</td><td className="t"><a href={x.url} target="_blank" rel="noreferrer">{x.title || x.name || x.blog}</a><small>{x.ours ? labelOf(data, x.blog) : x.name}</small></td><td><Lv v={x.level} /></td><td className="num">{nf(x.avg)}</td><td className="num">{nf(x.neighbors)}</td><td className="num">{x.date ? since(x.date) : "오래된 글"}</td></tr>)}</tbody></table></div>
            <section className="bc-card"><h2>연관 키워드</h2><div className="bc-tagrow">{r.related.map((x) => <button key={x.k} onClick={() => go("master", x.k)}>{x.k}{x.pc != null && <small> {nf(x.pc)}·{nf(x.mo)} {x.comp}</small>}</button>)}</div></section>
        </>)}
    </>;
}

type Vol = { k: string; pc: number; mo: number; sum: number; comp?: string; docs?: number; docsCap?: boolean; ratio?: number | null; type?: string };
export function Gold({ data, go }: ViewProps) {
    const [kw, setKw] = useState(""), [min, setMin] = useState("100"), [auto, setAuto] = useState(true);
    const [saved, setSaved] = useSaved<Vol>("gold", 300);
    const [last, setLast] = useState<Vol[]>([]);
    const j = useJob<{ rows: Vol[] }>((r) => { setLast(r.rows); if (auto) setSaved((o) => [...r.rows.filter((x) => x.type), ...o.filter((x) => !r.rows.some((y) => y.k === x.k))]); });
    const rows = [...last, ...saved.filter((s) => !last.some((l) => l.k === s.k))];
    return <>
        <Head title="황금 키워드" right={<button className="bc-btn" disabled={!rows.length} onClick={() => csv("황금키워드", ["타입", "키워드", "PC", "모바일", "총조회수", "문서수", "비율"], rows.map((r) => [r.type, r.k, r.pc, r.mo, r.sum, docsOf(r), r.ratio]))}>엑셀 받기</button>}>검색량에 비해 문서가 적은 키워드를 찾습니다. 비율이 0에 가까울수록 좋습니다.</Head>
        <NeedAds data={data} />
        <form className="bc-form" onSubmit={(e) => { e.preventDefault(); if (kw.trim()) j.run("gold", { keyword: kw.trim(), min: Number(min) }); }}><input className="grow" value={kw} onChange={(e) => setKw(e.target.value)} placeholder="씨앗 키워드 (예: 상속포기)" aria-label="씨앗 키워드" /><label className="bc-inline">최소 검색량<input inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value.replace(/\D/g, ""))} /></label><button className="bc-btn main" disabled={j.busy || !kw.trim() || !data.worker?.ads}>추출</button><label className="bc-check"><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} />자동저장</label></form>
        <JobLine j={j} /><VolTable rows={rows} docs go={go} onDrop={(k) => { setSaved((o) => o.filter((x) => x.k !== k)); setLast((o) => o.filter((x) => x.k !== k)); }} />
        <p className="bc-sub">GOLD는 비율 0.1 미만, GOOD은 0.5 미만입니다. 노출을 보장하지 않으며 철을 타는 말이 섞일 수 있습니다.</p>
    </>;
}
function VolTable({ rows, docs, go, onDrop }: { rows: Vol[]; docs?: boolean; go: ViewProps["go"]; onDrop?: (k: string) => void }) {
    return <div className="bc-table"><table><thead><tr>{docs && <th>타입</th>}<th>키워드</th><th>PC</th><th>모바일</th><th>총조회수</th>{docs ? <><th>문서수</th><th>비율</th></> : <th>광고 경쟁</th>}<th></th></tr></thead><tbody>{rows.map((r) => <tr key={r.k}>{docs && <td>{r.type && <span className={`bc-type ${r.type}`}>{r.type}</span>}</td>}<td className="t"><button className="bc-link" onClick={() => go("master", r.k)}>{r.k}</button></td><td className="num">{nf(r.pc)}</td><td className="num">{nf(r.mo)}</td><td className="num">{nf(r.sum)}</td>{docs ? <><td className="num">{docsOf(r)}</td><td className="num">{ratio(r.ratio)}</td></> : <td>{r.comp}</td>}<td>{onDrop && <button className="bc-btn" onClick={() => onDrop(r.k)}>빼기</button>}</td></tr>)}</tbody></table>{!rows.length && <p className="bc-empty">아직 결과가 없습니다.</p>}</div>;
}

const RANGES: [string, number, number][] = [["100~1,000", 100, 1000], ["1,000~5,000", 1000, 5000], ["5,000~2만", 5000, 20000], ["2만 이상", 20000, 1e8]];
export function Recommend({ data, go }: ViewProps) {
    const [kw, setKw] = useState(""), [min, setMin] = useState("100"), [max, setMax] = useState("1000");
    const j = useJob<{ rows: Vol[] }>(), rows = j.result?.rows ?? [];
    return <>
        <Head title="키워드 추천" right={<button className="bc-btn" disabled={!rows.length} onClick={() => csv("키워드추천", ["키워드", "PC", "모바일", "총조회수", "경쟁"], rows.map((r) => [r.k, r.pc, r.mo, r.sum, r.comp]))}>엑셀 받기</button>}>최근 30일 검색량 범위를 정하면 그 안에 드는 키워드를 골라 줍니다.</Head>
        <NeedAds data={data} />
        <div className="bc-seg">{RANGES.map(([n, a, b]) => <button key={n} aria-pressed={min === String(a) && max === String(b)} onClick={() => { setMin(String(a)); setMax(String(b)); }}>{n}</button>)}</div>
        <form className="bc-form" onSubmit={(e) => { e.preventDefault(); if (kw.trim()) j.run("recommend", { keyword: kw.trim(), min: Number(min), max: Number(max) }); }}><input className="grow" value={kw} onChange={(e) => setKw(e.target.value)} placeholder="분야나 씨앗 키워드 (예: 이혼)" aria-label="씨앗 키워드" /><label className="bc-inline">검색량<input inputMode="numeric" value={min} aria-label="최소" onChange={(e) => setMin(e.target.value.replace(/\D/g, ""))} />~<input inputMode="numeric" value={max} aria-label="최대" onChange={(e) => setMax(e.target.value.replace(/\D/g, ""))} /></label><button className="bc-btn main" disabled={j.busy || !kw.trim() || !data.worker?.ads}>추천</button></form>
        <JobLine j={j} /><VolTable rows={rows} go={go} />
    </>;
}

type Inf = { k: string; from: string; depth: number; pc: number | null; mo: number | null; sum: number | null; docs?: number | null; shop?: number | null; ratio?: number | null };
export function Infinite({ go }: ViewProps) {
    const [kw, setKw] = useState(""), [filter, setFilter] = useState(""), [pick, setPick] = useState<string[]>([]);
    const j = useJob<{ rows: Inf[] }>(() => setPick([])), rows = (j.result?.rows ?? []).filter((r) => !filter || r.k.includes(filter));
    return <>
        <Head title="무한 키워드" right={<><button className="bc-btn" disabled={!pick.length} onClick={() => go("master", pick.slice(0, 10).join("\n"))}>고른 {pick.length}개 조회</button><CopyBtn text={rows.map((r) => r.k).join("\n")} /><button className="bc-btn" disabled={!rows.length} onClick={() => csv("무한키워드", ["키워드", "출처", "PC", "모바일", "총합", "문서", "쇼핑 상품", "비율"], rows.map((r) => [r.k, r.from, r.pc, r.mo, r.sum, r.docs, r.shop, r.ratio]))}>엑셀 받기</button></>}>자동완성에 나오는 말을 따라가며 연관 키워드를 최대 300개까지 모읍니다. 1분쯤 걸립니다.</Head>
        <form className="bc-form" onSubmit={(e) => { e.preventDefault(); if (kw.trim()) j.run("infinite", { keyword: kw.trim() }); }}><input className="grow" value={kw} onChange={(e) => setKw(e.target.value)} placeholder="씨앗 키워드" aria-label="씨앗 키워드" /><button className="bc-btn main" disabled={j.busy || !kw.trim()}>모으기</button></form>
        <JobLine j={j} />
        {j.result && <><div className="bc-row"><input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="이 말이 든 것만" aria-label="거르기" /><span className="bc-sub">{rows.length}개</span></div><div className="bc-table"><table><thead><tr><th></th><th>키워드</th><th>출처</th><th>PC</th><th>모바일</th><th>총합</th><th>문서</th><th>쇼핑 상품</th><th>비율</th></tr></thead><tbody>{rows.map((r) => <tr key={r.k}><td><input type="checkbox" aria-label={r.k} checked={pick.includes(r.k)} onChange={(e) => setPick((p) => (e.target.checked ? [...p, r.k] : p.filter((x) => x !== r.k)))} /></td><td className="t">{r.k}</td><td>{r.from}</td><td className="num">{nf(r.pc)}</td><td className="num">{nf(r.mo)}</td><td className="num">{nf(r.sum)}</td><td className="num">{nf(r.docs)}</td><td className="num">{nf(r.shop)}</td><td className="num">{ratio(r.ratio)}</td></tr>)}</tbody></table></div></>}
    </>;
}

const orders = (n: number): number[][] => { const out: number[][] = []; const walk = (cur: number[]) => { if (cur.length) out.push(cur); for (let i = 0; i < n; i++) if (!cur.includes(i)) walk([...cur, i]); }; walk([]); return out.sort((a, b) => a.length - b.length || a.join().localeCompare(b.join())); };
export function Mix({ go }: ViewProps) {
    const [groups, setGroups] = useState([{ name: "지역", text: "" }, { name: "주제", text: "" }, { name: "꾸밈", text: "" }]);
    const [off, setOff] = useState<string[]>([]), [sep, setSep] = useState(" ");
    const forms = useMemo(() => orders(groups.length), [groups.length]), L = "ABCD";
    const { out, more } = useMemo(() => {
        const set = new Set<string>(), g = groups.map((x) => parse(x.text));
        for (const f of forms) { if (off.includes(f.join()) || f.some((i) => !g[i].length)) continue; let acc = [""]; for (const i of f) { const next: string[] = []; for (const a of acc) for (const w of g[i]) { if (next.length >= 20000) break; next.push(a ? a + sep + w : w); } acc = next; } for (const k of acc) { if (set.size >= 20000) break; set.add(k); } }
        return { out: [...set], more: set.size >= 20000 };
    }, [groups, forms, off, sep]);
    const save = () => { const url = URL.createObjectURL(new Blob([out.join("\r\n")], { type: "text/plain;charset=utf-8" })), a = document.createElement("a"); a.href = url; a.download = "키워드조합.txt"; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); };
    return <>
        <Head title="세부키워드 조합기" right={groups.length < 4 && <button className="bc-btn" onClick={() => setGroups([...groups, { name: "그룹 4", text: "" }])}>그룹 추가</button>}>묶음마다 말을 한 줄에 하나씩 적으면 바로 조합합니다.</Head>
        <div className="bc-groups">{groups.map((g, i) => <div key={i}><div className="bc-row"><b>{L[i]}</b><input value={g.name} aria-label={`${L[i]} 이름`} onChange={(e) => setGroups(groups.map((x, n) => (n === i ? { ...x, name: e.target.value } : x)))} /><span className="num">{parse(g.text).length}</span>{groups.length > 2 && <button className="bc-btn" onClick={() => { setGroups(groups.filter((_, n) => n !== i)); setOff([]); }}>빼기</button>}</div><textarea rows={7} value={g.text} aria-label={`${g.name} 낱말`} onChange={(e) => setGroups(groups.map((x, n) => (n === i ? { ...x, text: e.target.value } : x)))} /></div>)}</div>
        <section className="bc-card"><div className="bc-row"><h2>잇는 방식</h2><button className="bc-btn" onClick={() => setOff([])}>전체 켜기</button><button className="bc-btn" onClick={() => setOff(forms.map((f) => f.join()))}>전체 끄기</button></div>{[1, 2, 3, 4].filter((n) => n <= groups.length).map((n) => { const part = forms.filter((f) => f.length === n), ids = part.map((f) => f.join()); return <div className="bc-forms" key={n}><button className="bc-link" onClick={() => setOff(ids.every((x) => off.includes(x)) ? off.filter((x) => !ids.includes(x)) : [...new Set([...off, ...ids])])}>{n}단어</button>{part.map((f) => <button key={f.join()} aria-pressed={!off.includes(f.join())} onClick={() => setOff(off.includes(f.join()) ? off.filter((x) => x !== f.join()) : [...off, f.join()])}>{f.map((i) => L[i]).join(" + ")}</button>)}</div>; })}</section>
        <section className="bc-card"><div className="bc-row"><h2>결과 {nf(out.length)}개</h2><div className="bc-seg">{([[" ", "띄어쓰기"], ["", "붙여쓰기"], [",", "쉼표"]] as const).map(([v, n]) => <button key={n} aria-pressed={sep === v} onClick={() => setSep(v)}>{n}</button>)}</div><CopyBtn text={out.join("\n")} /><button className="bc-btn" disabled={!out.length} onClick={save}>텍스트 저장</button><button className="bc-btn" disabled={!out.length} onClick={() => go("master", out.slice(0, 10).join("\n"))}>앞 10개 조회</button></div>{more && <p className="bc-note">2만 개까지만 만들었습니다.</p>}<pre className="bc-out">{out.slice(0, 500).join("\n") || "말을 적으면 여기에 나옵니다."}{out.length > 500 && `\n… 외 ${nf(out.length - 500)}개`}</pre></section>
    </>;
}
