"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { STATUS_HELP, STATUS_LABEL, type Blog, type Job, type JobType, type Managed, type Status, type Worker } from "@/lib/blogcheck/shared";

export type Data = { managed: Managed[]; worker: Worker | null; blogs: Blog[] };
export type ViewProps = { data: Data; reload: () => void; go: (view: string, arg?: string) => void; arg: string };

export const nf = (v: number | null | undefined) => (v == null ? "-" : v.toLocaleString("ko-KR"));
export const kst = (d: string | number | Date = Date.now()) => new Date(new Date(d).getTime() + 9 * 3600e3).toISOString().slice(0, 10);
export const md = (d: string) => kst(d).slice(5).replace("-", ".");
export function since(iso?: string | null) {
    if (!iso) return "-";
    const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60e3);
    return m < 1 ? "방금" : m < 60 ? `${m}분 전` : m < 1440 ? `${Math.floor(m / 60)}시간 전` : `${Math.floor(m / 1440)}일 전`;
}
/** 작업기는 5분마다 살아 있다고 적는다. */
export const isLive = (w: Worker | null) => !!w && Date.now() - new Date(w.at).getTime() < 12 * 60e3;
export const labelOf = (data: Data, id: string) => data.managed.find((b) => b.id === id)?.label ?? id;
export const postUrl = (id: string, no: string) => `https://blog.naver.com/${id}/${no}`;

async function ask<T>(url: string, init?: RequestInit): Promise<T> {
    const res = await fetch(url, { ...init, headers: { "Content-Type": "application/json" } });
    if (res.status === 401) { window.location.reload(); throw new Error("다시 로그인해 주세요."); }
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error || "연결하지 못했습니다.");
    return body as T;
}
export { ask };

/** PC 작업기에 일을 맡기고 끝날 때까지 기다린다. */
export function useJob<R>(onDone?: (result: R, job: Job) => void) {
    const [job, setJob] = useState<Job | null>(null);
    const [error, setError] = useState("");
    const cb = useRef(onDone);
    useEffect(() => { cb.current = onDone; });
    const alive = useRef(0);
    useEffect(() => () => { alive.current = -1; }, []);
    const run = useCallback(async (type: JobType, input: Record<string, unknown>) => {
        const turn = ++alive.current;
        setError(""); setJob({ id: "", type, input, status: "queued" });
        try {
            let { job: j } = await ask<{ job: Job }>("/api/blogcheck/jobs", { method: "POST", body: JSON.stringify({ type, input }) });
            const started = Date.now();
            while (turn === alive.current) {
                setJob({ ...j });
                if (j.status === "done") { cb.current?.(j.result as R, j); return j.result as R; }
                if (j.status === "error") throw new Error(j.error || "작업에 실패했습니다.");
                if (j.status === "queued" && Date.now() - started > 90e3) j = { ...j, progress: "PC 작업기가 아직 받지 않았습니다. 작업기가 켜져 있는지 확인해 주세요." };
                setJob({ ...j });
                await new Promise((r) => setTimeout(r, Date.now() - started < 60e3 ? 2500 : 5000));
                j = (await ask<{ job: Job }>(`/api/blogcheck/jobs?id=${j.id}`)).job;
            }
        } catch (e) { if (turn === alive.current) { setError(e instanceof Error ? e.message : "실패했습니다."); setJob(null); } }
    }, []);
    const busy = !!job && (job.status === "queued" || job.status === "running");
    return { job, run, busy, error, result: job?.status === "done" ? (job.result as R) : null };
}

/** 이 브라우저에 남기는 목록(자동저장). */
export function useSaved<T>(key: string, max = 200) {
    const name = `blogcheck:${key}`;
    // 화면은 데이터를 받은 뒤 브라우저에서만 그려지므로 처음부터 저장된 값을 읽는다.
    const [items, setItems] = useState<T[]>(() => { try { return JSON.parse(localStorage.getItem(name) || "[]"); } catch { return []; } });
    const set = useCallback((fn: (old: T[]) => T[]) => setItems((old) => { const next = fn(old).slice(0, max); try { localStorage.setItem(name, JSON.stringify(next)); } catch { /* 저장 공간 부족 */ } return next; }), [name, max]);
    return [items, set] as const;
}

export function csv(name: string, head: string[], rows: (string | number | null | undefined)[][]) {
    // 엑셀이 수식으로 읽지 않도록 =,+,-,@ 로 시작하는 글자 앞에 작은따옴표를 붙인다.
    const cell = (v: string | number | null | undefined) => { const s = String(v ?? ""); return `"${(typeof v === "string" && /^[=+\-@]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`; };
    const url = URL.createObjectURL(new Blob(["\ufeff" + [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = `${name}-${kst()}.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function CopyBtn({ text, children = "복사" }: { text: string; children?: React.ReactNode }) {
    const [ok, setOk] = useState(false);
    return <button type="button" className="bc-btn" disabled={!text} onClick={async () => { await navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1500); }}>{ok ? "복사됨" : children}</button>;
}

export const Badge = ({ st }: { st?: Status }) => (st ? <span className={`bc-st ${st}`} title={STATUS_HELP[st]}>{STATUS_LABEL[st]}</span> : <span className="bc-st none" title="아직 재지 않았습니다">측정 전</span>);
export const Lv = ({ v }: { v: number | null | undefined }) => (v == null ? <span className="bc-lv none">-</span> : <span className={`bc-lv l${v}`}>Lv {v}</span>);
export const Exp = ({ v }: { v: number }) => <span className="bc-exp" title={`${v}%`}><i style={{ width: `${v}%` }} /></span>;

export function Head({ title, children, right }: { title: string; children?: React.ReactNode; right?: React.ReactNode }) {
    return <header className="bc-head"><div><h1>{title}</h1>{children && <p>{children}</p>}</div>{right && <div className="bc-row">{right}</div>}</header>;
}
export function JobLine({ j }: { j: { job: Job | null; busy: boolean; error: string } }) {
    if (j.error) return <p className="bc-err" role="alert">{j.error}</p>;
    if (!j.busy) return null;
    return <p className="bc-progress" role="status"><i />{j.job?.progress || (j.job?.status === "running" ? "작업하는 중" : "PC 작업기에 맡기는 중")}</p>;
}
export const NeedAds = ({ data }: { data: Data }) => (data.worker && !data.worker.ads ? <p className="bc-note">검색량(PC·모바일)은 네이버 검색광고 API 키를 연결하면 나옵니다. 연결 방법은 ‘블로그 관리’에 있습니다.</p> : null);
