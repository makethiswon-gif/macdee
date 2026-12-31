"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ExternalLink, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { CATS, FIELD_NAMES, LAWYERS, LIMITS, STAGES, blockers, suggestLinks, warnings, type JeCase, type JeTopic } from "@/lib/jeongeum-cases/shared";
import MaskImage from "./MaskImage";

type Draft = Omit<JeCase, "id" | "order" | "createdAt" | "updatedAt"> & { id?: string };
const EMPTY: Draft = { cat: "성범죄", title: "", result: "", stage: "a", body: "", img: "", links: [], lawyer: "kang-yunseok", published: true, checked: false };
const box = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-[15px] text-slate-900 outline-none focus:border-slate-900";
const lab = "mb-1.5 block text-sm font-semibold text-slate-700";

async function call(url: string, method: string, body?: unknown) {
    const r = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401) throw new Error("로그인이 끊겼습니다. 관리자 로그인 뒤 다시 해 주세요.");
    if (!r.ok) throw new Error(j.error || "처리하지 못했습니다.");
    return j;
}

export default function CasesAdmin({ topics, site }: { topics: JeTopic[]; site: string }) {
    const imgUrl = (p: string) => (p.startsWith("/m/") ? `/api/jeongeum-site/media/${p.slice(3)}` : site + p);
    const [items, setItems] = useState<JeCase[] | null>(null);
    const [draft, setDraft] = useState<Draft | null>(null);
    const [auto, setAuto] = useState(true); // 연결 페이지를 자동으로 고르는 중(직접 누르면 멈춤)
    const [cat, setCat] = useState("전체");
    const [busy, setBusy] = useState(false);
    const nameOf = useMemo(() => Object.fromEntries(topics.map((t) => [t.slug, t.name])), [topics]);

    const load = useCallback(() => call("/api/jeongeum-site/cases?all=1", "GET")
        .then((j) => setItems(j.cases))
        .catch((e: Error) => { toast.error(e.message); setItems((x) => x ?? []); }), []);
    useEffect(() => { void load(); }, [load]);

    const set = (patch: Partial<Draft>) => setDraft((d) => {
        if (!d) return d;
        const next = { ...d, ...patch };
        if (auto && !("links" in patch)) next.links = suggestLinks(topics, next);
        return next;
    });
    const open = (c?: JeCase) => { setAuto(!c); setDraft(c ? { ...c } : { ...EMPTY }); window.scrollTo({ top: 0 }); };
    const toggle = (slug: string) => { setAuto(false); setDraft((d) => d && { ...d, links: d.links.includes(slug) ? d.links.filter((x) => x !== slug) : [...d.links, slug].slice(0, LIMITS.links) }); };

    const whole = draft ? `${draft.title} ${draft.result} ${draft.body}` : "";
    const bad = blockers(whole), warn = warnings(whole);
    const field = draft ? CATS[draft.cat] : "";

    const save = async () => {
        if (!draft) return;
        setBusy(true);
        try {
            await call(draft.id ? `/api/jeongeum-site/cases/${draft.id}` : "/api/jeongeum-site/cases", draft.id ? "PUT" : "POST", draft);
            toast.success(draft.published ? "저장했습니다. 홈페이지에 바로 나옵니다." : "비공개로 저장했습니다.");
            setDraft(null);
            await load();
        } catch (e) { toast.error((e as Error).message); }
        setBusy(false);
    };
    const flip = async (c: JeCase) => {
        try { await call(`/api/jeongeum-site/cases/${c.id}`, "PUT", { ...c, published: !c.published }); await load(); toast.success(c.published ? "홈페이지에서 내렸습니다." : "다시 공개했습니다."); }
        catch (e) { toast.error((e as Error).message); }
    };
    const del = async (c: JeCase) => {
        if (!window.confirm(`'${c.title} · ${c.result}' 사례를 지울까요? 홈페이지의 모든 페이지에서 빠집니다.`)) return;
        try { await call(`/api/jeongeum-site/cases/${c.id}`, "DELETE"); await load(); toast.success("지웠습니다."); }
        catch (e) { toast.error((e as Error).message); }
    };

    if (draft) return (
        <div className="mx-auto max-w-5xl rounded-2xl bg-slate-50 p-5 text-slate-900 [color-scheme:light] sm:p-7">
            <div className="mb-6 flex items-center justify-between gap-4">
                <h1 className="text-2xl font-bold text-slate-900">{draft.id ? "사례 고치기" : "새 사례"}</h1>
                <button className="text-sm font-semibold text-slate-500 hover:text-slate-900" onClick={() => setDraft(null)}>목록으로</button>
            </div>
            <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
                <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6">
                    <div className="grid gap-4 sm:grid-cols-3">
                        <label><span className={lab}>분류</span><select className={box} value={draft.cat} onChange={(e) => { const c = e.target.value; set({ cat: c, ...(CATS[c] === "family" && draft.stage !== "d" ? { stage: "d" } : CATS[c] === "criminal" && "de".includes(draft.stage) ? { stage: "a" } : !["criminal", "family"].includes(CATS[c]) ? { stage: "e", ...(CATS[c] === "administrative" ? { lawyer: "yu-jieun" } : {}) } : {}) }); }}>{Object.keys(CATS).map((c) => <option key={c}>{c}</option>)}</select></label>
                        <label><span className={lab}>결과 구분</span><select className={box} value={draft.stage} onChange={(e) => set({ stage: e.target.value })}>{Object.entries(STAGES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
                        <label><span className={lab}>담당 변호사</span><select className={box} value={draft.lawyer} onChange={(e) => set({ lawyer: e.target.value })}>{Object.entries(LAWYERS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <label><span className={lab}>사건</span><input className={box} maxLength={LIMITS.title} placeholder="음주운전 · 전과 1회" value={draft.title} onChange={(e) => set({ title: e.target.value })} /></label>
                        <label><span className={lab}>결과</span><input className={box} maxLength={LIMITS.result} placeholder="벌금" value={draft.result} onChange={(e) => set({ result: e.target.value })} /></label>
                    </div>
                    <label className="block"><span className={lab}>내용 <em className="font-normal not-italic text-slate-400">{draft.body.length}/{LIMITS.body}</em></span><textarea className={`${box} min-h-32 leading-relaxed`} maxLength={LIMITS.body} placeholder="어떤 사건이었고, 무엇을 다퉜고, 어떻게 끝났는지 두세 문장으로" value={draft.body} onChange={(e) => set({ body: e.target.value })} /></label>
                    {bad.map((x) => <p key={x} className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{x}</p>)}
                    {warn.map((x) => <p key={x} className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">{x}</p>)}
                    <div>
                        <span className={lab}>처분 · 판결문 사진 <em className="font-normal not-italic text-slate-400">(없어도 됩니다)</em></span>
                        <MaskImage current={draft.img ? imgUrl(draft.img) : ""} onDone={(url) => set({ img: url })} onClear={() => set({ img: "" })} />
                    </div>
                </div>
                <div className="space-y-5">
                    <div className="rounded-2xl border border-slate-200 bg-white p-5">
                        <p className="text-sm font-semibold text-slate-700">함께 나올 페이지</p>
                        <p className="mt-1 text-sm leading-relaxed text-slate-500">성공사례와 {FIELD_NAMES[field]} 페이지에는 자동으로 나옵니다. 첫 화면에는 사진이 있는 사례만 나옵니다. 상세 페이지는 내용을 보고 골라 두었고, 눌러서 바꿀 수 있습니다.</p>
                        {!topics.length && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">홈페이지의 상세 페이지 목록을 읽지 못했습니다. 새로 고쳐 주세요.</p>}
                        {[field, ...Object.keys(FIELD_NAMES).filter((f) => f !== field)].map((f, i) => {
                            const ts = topics.filter((t) => t.field === f);
                            const chips = <div className="mt-2 flex flex-wrap gap-1.5">{ts.map((t) => <button type="button" key={t.slug} aria-pressed={draft.links.includes(t.slug)} onClick={() => toggle(t.slug)} className={`rounded-full border px-3 py-1.5 text-[13px] ${draft.links.includes(t.slug) ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 text-slate-600 hover:border-slate-900"}`}>{t.name}</button>)}</div>;
                            if (!ts.length) return null;
                            return i === 0 ? <div key={f}>{chips}</div> : <details key={f} className="mt-3 border-t border-slate-100 pt-3" open={ts.some((t) => draft.links.includes(t.slug))}><summary className="cursor-pointer text-sm text-slate-500">{FIELD_NAMES[f]}</summary>{chips}</details>;
                        })}
                    </div>
                    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 text-sm leading-relaxed text-slate-700">
                        <label className="flex gap-2.5"><input type="checkbox" className="mt-1 h-4 w-4" checked={draft.checked} onChange={(e) => set({ checked: e.target.checked })} /><span>이름, 사건번호, 주소 등 개인정보를 모두 가렸고 공개해도 되는 사례임을 확인했습니다.</span></label>
                        <label className="flex gap-2.5"><input type="checkbox" className="mt-1 h-4 w-4" checked={draft.published} onChange={(e) => set({ published: e.target.checked })} /><span>홈페이지에 공개</span></label>
                        <button onClick={save} disabled={busy || bad.length > 0} className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-3 text-base font-semibold text-white disabled:opacity-40">{busy && <Loader2 className="h-4 w-4 animate-spin" />}저장</button>
                    </div>
                </div>
            </div>
        </div>
    );

    const shown = (items ?? []).filter((c) => cat === "전체" || c.cat === cat);
    return (
        <div className="mx-auto max-w-5xl rounded-2xl bg-slate-50 p-5 text-slate-900 [color-scheme:light] sm:p-7">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-4">
                <h1 className="text-2xl font-bold text-slate-900">정음 성공사례</h1>
                <div className="flex gap-2">
                    <a href={`${site}/cases`} target="_blank" rel="noopener" className="flex items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700">홈페이지 보기<ExternalLink className="h-4 w-4" /></a>
                    <button onClick={() => open()} className="flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white"><Plus className="h-4 w-4" />새 사례</button>
                </div>
            </div>
            <p className="mb-6 text-[15px] text-slate-500">사례를 올리면 성공사례, 업무분야, 상세 업무분야 페이지에 함께 나옵니다. 사진이 있으면 첫 화면에도 나옵니다.</p>
            {!items ? <Loader2 className="mx-auto mt-20 h-6 w-6 animate-spin text-slate-400" /> : <>
                <div className="mb-4 flex flex-wrap gap-1.5">{["전체", ...Object.keys(CATS).filter((c) => items.some((x) => x.cat === c))].map((c) => <button key={c} onClick={() => setCat(c)} aria-pressed={cat === c} className={`rounded-full border px-3.5 py-1.5 text-sm ${cat === c ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 text-slate-600"}`}>{c} {c === "전체" ? items.length : items.filter((x) => x.cat === c).length}</button>)}</div>
                <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
                    {shown.map((c) => <li key={c.id} className={`flex items-start gap-4 p-4 ${c.published ? "" : "opacity-60"}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {c.img ? <img src={imgUrl(c.img)} alt="" loading="lazy" className="h-20 w-16 shrink-0 rounded border border-slate-200 object-cover object-top" /> : <span className="grid h-20 w-16 shrink-0 place-items-center rounded border border-dashed border-slate-200 text-xs text-slate-400">사진 없음</span>}
                        <div className="min-w-0 flex-1">
                            <p className="font-semibold text-slate-900">{c.title} <span className="text-slate-500">· {c.result}</span></p>
                            <p className="mt-0.5 line-clamp-2 text-sm leading-relaxed text-slate-600">{c.body}</p>
                            <p className="mt-1.5 text-[13px] text-slate-500">{c.cat}{c.links.length ? ` → ${c.links.map((s) => nameOf[s] ?? s).join(", ")}` : " · 연결한 상세 페이지 없음"}</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                            <button onClick={() => flip(c)} className={`rounded-full px-3 py-1.5 text-[13px] font-semibold ${c.published ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`} title={c.published ? "눌러서 내리기" : "눌러서 공개"}>{c.published ? "공개" : "비공개"}</button>
                            <button onClick={() => open(c)} aria-label="고치기" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><Pencil className="h-4 w-4" /></button>
                            <button onClick={() => del(c)} aria-label="지우기" className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
                        </div>
                    </li>)}
                </ul></>}
        </div>
    );
}
