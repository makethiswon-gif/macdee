"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { Home, Level, Miss, Settings, Simple } from "./blogs";
import { Gold, Infinite, KwIndex, Master, Mix, Recommend } from "./keywords";
import { Morph, Trends, Tts } from "./tools";
import { ask, type Data, type ViewProps } from "./ui";

const MENU: [string, [string, string, (p: ViewProps) => React.ReactNode][]][] = [
    ["블로그", [["home", "한눈에 보기", Home], ["miss", "누락 검사", Miss], ["level", "블로그 지수", Level], ["simple", "지수 한꺼번에", Simple]]],
    ["키워드", [["master", "키워드 마스터", Master], ["kwindex", "키워드 지수", KwIndex], ["gold", "황금 키워드", Gold], ["recommend", "키워드 추천", Recommend], ["infinite", "무한 키워드", Infinite], ["mix", "세부키워드 조합기", Mix]]],
    ["도구", [["morph", "글 검사", Morph], ["hot", "실시간 검색어", Trends], ["tts", "목소리 만들기", Tts]]],
    ["설정", [["settings", "블로그 관리", Settings]]],
];
const VIEWS = Object.fromEntries(MENU.flatMap(([, l]) => l.map(([k, , V]) => [k, V])));
const onHash = (f: () => void) => { window.addEventListener("hashchange", f); return () => window.removeEventListener("hashchange", f); };
const parse = (hash: string) => { const [v, a = ""] = hash.slice(1).split("/"); let arg = ""; try { arg = decodeURIComponent(a); } catch { /* 잘못된 주소 */ } return { view: Object.hasOwn(VIEWS, v) ? v : "home", arg }; };

export default function Board() {
    const [data, setData] = useState<Data | null>(null), [err, setErr] = useState(""), [now, setNow] = useState(0);
    const at = parse(useSyncExternalStore(onHash, () => window.location.hash, () => ""));
    const reload = useCallback(() => { ask<Data>("/api/blogcheck").then((d) => { setData(d); setErr(""); setNow(Date.now()); }).catch((e) => setErr(e.message)); }, []);
    useEffect(() => {
        reload();
        const t = setInterval(() => { if (!document.hidden) reload(); }, 60e3);
        return () => clearInterval(t);
    }, [reload]);
    useEffect(() => { window.scrollTo(0, 0); }, [at.view]);
    const go = useCallback((view: string, arg = "") => { window.location.hash = arg ? `${view}/${encodeURIComponent(arg)}` : view; }, []);
    const View = VIEWS[at.view], w = data?.worker, live = !!w && now - new Date(w.at).getTime() < 12 * 60e3;
    return <div className="bc-app">
        <nav className="bc-side">
            <a className="bc-logo" href="#home">블로그 체크</a>
            {MENU.map(([g, items]) => <div key={g}><h2>{g}</h2>{items.map(([k, n]) => <a key={k} href={`#${k}`} aria-current={at.view === k ? "page" : undefined}>{n}</a>)}</div>)}
            <p className={`bc-live ${live ? "on" : ""}`}>{!data ? "" : !live ? "PC 작업기가 꺼져 있습니다" : w!.blockedUntil ? `네이버가 막아 쉬는 중(${new Date(w!.blockedUntil).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })}까지)` : w!.left ? `재는 중 · ${w!.left}편 남음` : "모두 쟀습니다"}</p>
        </nav>
        <main className="bc-main">{err && <p className="bc-err" role="alert">{err}</p>}{data ? <View key={at.view === "master" ? `master/${at.arg}` : at.view} data={data} reload={reload} go={go} arg={at.arg} /> : !err && <p className="bc-empty">불러오는 중</p>}</main>
    </div>;
}
