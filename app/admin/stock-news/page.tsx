"use client";

// 관리자 "맥디 주식 뉴스 승인"(2026-12-23 대표 지시): AI가 쓴 뉴스·시황 초안과 우리말로 옮긴 공식 발표 제목을 읽고 고친 뒤 승인한다. 승인한 글만 aimacdee.com 에 올라간다.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Check, ExternalLink, Loader2, RefreshCw, Trash2 } from "lucide-react";
import type { Day, NewsItem, View, Views, Wire } from "@/lib/macdee-news/store";

interface Data { today: string; news: Day[]; views: Views; liveNews: Day[]; liveViews: Views; wire: Wire[]; liveWire: Wire[] }
type Send = (key: string, body: Record<string, unknown>, done: string) => Promise<void>;

const kd = (d: string) => { const [, m, day] = d.split("-").map(Number); return `${m}월 ${day}일`; };
const time = (t: number) => new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(t);
const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };
const field = "w-full rounded-lg border border-white/[0.1] bg-[#0B0F1A] px-3 py-2.5 text-[15px] leading-7 text-white/90 focus:border-[#3563AE] focus:outline-none";

function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
    const box = useRef<HTMLTextAreaElement>(null);
    // 글 전체가 스크롤 없이 보이도록 칸 높이를 글에 맞춘다. 휴대폰을 돌려 폭이 바뀔 때도 다시 잰다
    useLayoutEffect(() => {
        const fit = () => { const el = box.current; if (el) { el.style.height = "auto"; el.style.height = `${el.scrollHeight + 2}px`; } };
        fit();
        window.addEventListener("resize", fit);
        return () => window.removeEventListener("resize", fit);
    }, [value]);
    return (
        <label className="block">
            <span className="mb-1 block text-xs text-white/45">{label}</span>
            <textarea ref={box} value={value} rows={1} onChange={(e) => onChange(e.target.value)} className={`${field} block resize-none overflow-hidden`} />
        </label>
    );
}

function Buttons({ id, live, busy, publish, drop }: { id: string; live: boolean; busy: string; publish: () => void; drop: () => void }) {
    const [sure, setSure] = useState(false);
    return (
        <div className="flex flex-wrap items-center gap-2 pt-1">
            <button onClick={publish} disabled={!!busy} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#3563AE] px-4 text-sm font-medium text-white disabled:opacity-40">
                {busy === id ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}{live ? "읽고 확인했음" : "승인하고 올리기"}
            </button>
            {sure ? <>
                <button onClick={drop} disabled={!!busy} className="inline-flex min-h-11 items-center rounded-lg bg-red-500/20 px-4 text-sm text-red-200 disabled:opacity-40">{live ? "사이트에서 내립니다" : "올리지 않습니다"}</button>
                <button onClick={() => setSure(false)} className="min-h-11 px-3 text-sm text-white/50">취소</button>
            </> : <button onClick={() => setSure(true)} disabled={!!busy} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-white/[0.12] px-4 text-sm text-white/70 disabled:opacity-40"><Trash2 size={14} />{live ? "내리기" : "빼기"}</button>}
        </div>
    );
}

const Source = ({ url, name }: { url: string; name: string }) => /^https?:\/\//.test(url) ? <a href={url} target="_blank" rel="noreferrer" className="inline-flex min-h-8 items-center gap-1 text-sm text-sky-300 hover:underline">원문 {name}<ExternalLink size={12} /></a> : null;
const card = "space-y-3 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4 sm:p-5";

function NewsCard({ item, date, live, busy, send }: { item: NewsItem; date: string; live: boolean; busy: string; send: Send }) {
    const [title, setTitle] = useState(item.title), [body, setBody] = useState(item.body.join("\n\n")), [why, setWhy] = useState(item.why);
    const [terms, setTerms] = useState(item.terms.map((t) => `${t.word}: ${t.meaning}`).join("\n"));
    const id = `news ${date} ${item.id}`, common = { kind: "news", date, id: item.id };
    const edited = () => ({
        title, why, body: body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean),
        terms: terms.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => { const at = l.indexOf(":"); return at < 1 ? { word: l, meaning: "" } : { word: l.slice(0, at).trim(), meaning: l.slice(at + 1).trim() }; }),
    });
    return (
        <article className={card}>
            <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-white/50">{item.tickers.join(" · ")}</span><Source url={item.url} name={`${item.source} (${host(item.url)})`} /></div>
            <Field label="제목" value={title} onChange={setTitle} />
            <Field label="본문 (빈 줄로 문단을 나눕니다)" value={body} onChange={setBody} />
            <Field label="종목과 어떻게 이어지나" value={why} onChange={setWhy} />
            <Field label="용어 풀이 (한 줄에 하나, 말: 풀이)" value={terms} onChange={setTerms} />
            <Buttons id={id} live={live} busy={busy} publish={() => void send(id, { ...common, action: "publish", item: edited() }, live ? "확인 표시를 넣었습니다." : "올렸습니다.")} drop={() => void send(id, { ...common, action: "drop" }, live ? "사이트에서 내렸습니다." : "뺐습니다.")} />
        </article>
    );
}

function ViewCard({ item, live, busy, send }: { item: View; live: boolean; busy: string; send: Send }) {
    const [title, setTitle] = useState(item.title), [points, setPoints] = useState(item.points.join("\n"));
    const id = `views ${item.who} ${item.url}`, common = { kind: "views", who: item.who, url: item.url };
    return (
        <article className={card}>
            <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm text-white/85">{item.who}<span className="ml-2 text-xs text-white/45">{item.role} · {kd(item.date)}</span></span><Source url={item.url} name={`(${host(item.url)})`} /></div>
            <Field label="제목" value={title} onChange={setTitle} />
            <Field label="요약 (한 줄에 하나)" value={points} onChange={setPoints} />
            <Buttons id={id} live={live} busy={busy} publish={() => void send(id, { ...common, action: "publish", item: { title, points: points.split("\n").map((p) => p.trim()).filter(Boolean) } }, live ? "확인 표시를 넣었습니다." : "올렸습니다.")} drop={() => void send(id, { ...common, action: "drop" }, live ? "사이트에서 내렸습니다." : "뺐습니다.")} />
        </article>
    );
}

// 공식 발표 제목은 짧고 여러 건이라 목록으로 보고 한 번에 올릴 수 있게 한다
function WireList({ items, live, busy, send }: { items: Wire[]; live: boolean; busy: string; send: Send }) {
    const [titles, setTitles] = useState<Record<string, string>>({}), [sure, setSure] = useState(""); // sure: 한 번 더 묻는 중인 단추
    const prefix = live ? "live wire" : "wire", titleOf = (w: Wire) => titles[w.url] ?? w.title, pick = (list: Wire[]) => list.map((w) => ({ url: w.url, title: titleOf(w) }));
    const publish = (id: string, list: Wire[]) => { setSure(""); void send(id, { kind: "wire", action: "publish", items: pick(list) }, live ? `${list.length}건에 확인 표시를 넣었습니다.` : `${list.length}건을 올렸습니다.`); };
    const small = "inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3.5 text-sm disabled:opacity-40", all = `${prefix} all`;
    return (
        <div className={card}>
            <ul className="divide-y divide-white/[0.07]">
                {items.map((w) => {
                    const id = `${prefix} ${w.url}`;
                    return (
                        <li key={w.url} className="space-y-2 py-4 first:pt-0">
                            <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-white/50">{w.source} · {time(w.at)}{w.tickers.length ? ` · ${w.tickers.join(" · ")}` : ""}</span><Source url={w.url} name={`(${host(w.url)})`} /></div>
                            <p lang="en" className="break-words text-sm leading-6 text-white/55">{w.en.replace(/&#(\d{2,6});/g, (_, n) => String.fromCodePoint(+n))}</p>
                            <Field label="우리말 제목" value={titleOf(w)} onChange={(v) => setTitles((t) => ({ ...t, [w.url]: v }))} />
                            <div className="flex flex-wrap items-center gap-2">
                                <button onClick={() => publish(id, [w])} disabled={!!busy} className={`${small} bg-[#3563AE] font-medium text-white`}>{busy === id ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}{live ? "확인했음" : "올리기"}</button>
                                {sure === id ? <>
                                    <button onClick={() => { setSure(""); void send(id, { kind: "wire", action: "drop", items: pick([w]) }, live ? "사이트에서 내렸습니다." : "뺐습니다."); }} disabled={!!busy} className={`${small} bg-red-500/20 text-red-200`}>{live ? "사이트에서 내립니다" : "올리지 않습니다"}</button>
                                    <button onClick={() => setSure("")} className="min-h-11 px-3 text-sm text-white/50">취소</button>
                                </> : <button onClick={() => setSure(id)} disabled={!!busy} className={`${small} border border-white/[0.12] text-white/70`}><Trash2 size={14} />{live ? "내리기" : "빼기"}</button>}
                            </div>
                        </li>
                    );
                })}
            </ul>
            {items.length > 1 && <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.07] pt-4">
                {sure === all ? <>
                    <button onClick={() => publish(all, items)} disabled={!!busy} className={`${small} bg-[#3563AE] font-medium text-white`}>{live ? `${items.length}건 모두 읽고 확인했습니다` : `${items.length}건 모두 읽었고 올립니다`}</button>
                    <button onClick={() => setSure("")} className="min-h-11 px-3 text-sm text-white/50">취소</button>
                </> : <button onClick={() => setSure(all)} disabled={!!busy} className={`${small} border border-white/[0.12] text-white/80`}>{busy === all ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}{live ? `남은 ${items.length}건 모두 확인했음` : `남은 ${items.length}건 모두 올리기`}</button>}
            </div>}
        </div>
    );
}

export default function StockNewsPage() {
    const [data, setData] = useState<Data | null>(null);
    const [error, setError] = useState(""), [message, setMessage] = useState(""), [busy, setBusy] = useState(""), [loading, setLoading] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const r = await fetch("/api/admin/stock-news", { cache: "no-store" }), d = await r.json();
            if (!r.ok) throw new Error(d.error || "초안을 불러오지 못했습니다.");
            setData(d); setError("");
        } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
        finally { setLoading(false); }
    }, []);
    useEffect(() => { void load(); }, [load]);

    // 한 번에 하나씩만 보낸다. 겹쳐 보내면 나중 것이 앞의 것을 덮는다
    const send: Send = async (key, body, done) => {
        setBusy(key); setError(""); setMessage("");
        try {
            const r = await fetch("/api/admin/stock-news", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }), d = await r.json();
            if (!r.ok) throw new Error(d.error || "처리하지 못했습니다.");
            // 이 카드만 치운다. 새로 불러오면 다른 카드에서 고치던 글이 사라질 수 있다
            const rest = (days: Day[]) => days.map((x) => ({ ...x, items: x.items.filter((i) => `news ${x.date} ${i.id}` !== key) })).filter((x) => x.items.length);
            const left = (v: Views) => ({ ...v, items: v.items.filter((i) => `views ${i.who} ${i.url}` !== key) });
            const sent = new Set(body.kind === "wire" ? (body.items as Array<{ url: string }>).map((i) => i.url) : []), wires = (v: Wire[]) => v.filter((w) => !sent.has(w.url));
            setData((x) => x && { ...x, wire: wires(x.wire), liveWire: wires(x.liveWire), news: rest(x.news), views: left(x.views), liveNews: rest(x.liveNews), liveViews: left(x.liveViews) });
            setMessage(`${done} 사이트에는 10분쯤 안에 반영됩니다.`);
        } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
        finally { setBusy(""); }
    };

    const waiting = data ? data.news.reduce((n, d) => n + d.items.length, 0) + data.views.items.length + data.wire.length : 0, old = data ? data.liveNews.reduce((n, d) => n + d.items.length, 0) + data.liveViews.items.length + data.liveWire.length : 0;
    const h2 = "pt-2 text-[15px] font-semibold text-white";
    return (
        <div className="w-full min-w-0 max-w-[760px] space-y-4 pb-20">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                    <h1 className="text-[19px] font-semibold text-white">맥디 주식 뉴스 승인</h1>
                    <p className="mt-1 text-sm leading-6 text-white/50">초안은 뉴스가 매일 아침 7시, 시황이 월·수·금 7시 20분에 만들어지고, 공식 발표 제목은 새 발표가 나올 때마다 들어옵니다. 읽고 고친 뒤 승인한 글만 <a href="https://aimacdee.com/news" target="_blank" rel="noreferrer" className="text-sky-300 hover:underline">aimacdee.com</a>에 올라갑니다.</p>
                </div>
                <button onClick={() => void load()} disabled={loading || !!busy} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#1A2035] px-3 text-[13px] text-[#D1D5DE] disabled:opacity-40">{loading ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}새로고침</button>
            </div>

            <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-4 z-20 mx-auto max-w-[560px] space-y-2">
                {error && <p className="rounded-lg border border-red-500/30 bg-[#2A1218] px-4 py-3 text-sm text-red-200 shadow-lg">{error}</p>}
                {message && <p className="rounded-lg border border-emerald-500/30 bg-[#0F2620] px-4 py-3 text-sm text-emerald-200 shadow-lg">{message}</p>}
            </div>

            {data && <>
                <h2 className={h2}>승인을 기다리는 글 {waiting}건</h2>
                {!waiting && <p className="text-sm text-white/45">지금은 없습니다.</p>}
                {data.news.map((d) => <section key={`n${d.date}`} className="space-y-3">
                    <h3 className="text-sm text-white/70">{kd(d.date)} 뉴스{d.date === data.today ? "" : " (지난 초안)"} <span className="text-white/40">· {time(d.at)}에 씀</span></h3>
                    {d.items.map((i) => <NewsCard key={`${d.at} ${i.id}`} item={i} date={d.date} live={false} busy={busy} send={send} />)}
                </section>)}
                {data.views.items.length > 0 && <section className="space-y-3">
                    <h3 className="text-sm text-white/70">시황 <span className="text-white/40">· {time(data.views.at)}에 씀</span></h3>
                    {data.views.items.map((i) => <ViewCard key={`${data.views.at} ${i.who} ${i.url}`} item={i} live={false} busy={busy} send={send} />)}
                </section>}

                {data.wire.length > 0 && <section className="space-y-3">
                    <h3 className="text-sm text-white/70">회사와 기관의 공식 발표 제목 {data.wire.length}건</h3>
                    <WireList items={data.wire} live={false} busy={busy} send={send} />
                </section>}

                {old > 0 && <section className="space-y-3 border-t border-white/[0.08] pt-4">
                    <h2 className={h2}>이미 올라가 있지만 아직 확인하지 않은 글 {old}건</h2>
                    <p className="text-sm leading-6 text-white/45">승인 방식으로 바꾸기 전에 자동으로 올라간 글입니다. 확인하면 고친 내용이 사이트에 반영됩니다.</p>
                    {data.liveNews.flatMap((d) => d.items.map((i) => <NewsCard key={`live ${d.date} ${i.id}`} item={i} date={d.date} live busy={busy} send={send} />))}
                    {data.liveViews.items.map((i) => <ViewCard key={`live ${i.who} ${i.url}`} item={i} live busy={busy} send={send} />)}
                    {data.liveWire.length > 0 && <>
                        <h3 className="pt-2 text-sm text-white/70">회사와 기관의 공식 발표 제목 {data.liveWire.length}건</h3>
                        <WireList items={data.liveWire} live busy={busy} send={send} />
                    </>}
                </section>}
            </>}
            {!data && !error && <Loader2 size={18} className="animate-spin text-white/50" />}
        </div>
    );
}
