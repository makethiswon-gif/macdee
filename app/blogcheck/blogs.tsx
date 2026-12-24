"use client";

import { useMemo, useState } from "react";
import { BAN_WORDS, STATUS_HELP, STATUS_LABEL, blogIdOf, findBan, type Blog, type Managed, type Post, type RankResult, type Status } from "@/lib/blogcheck/shared";
import { Badge, CopyBtn, Exp, Head, JobLine, Lv, ask, csv, isLive, kst, labelOf, md, nf, postUrl, since, useJob, useSaved, type Data, type ViewProps } from "./ui";

const ORDER: Status[] = ["bad", "soso", "wait", "good"];
const inMonth = (p: Post, ym: string) => kst(p.date).startsWith(ym);
const why = (p: Post) => {
    const hide = findBan(p.title).filter((x) => x.g.key === "hide").map((x) => x.w);
    if (p.limited || hide.length) return `제목에 검색이 막히는 말이 있습니다${hide.length ? `: ${[...new Set(hide)].join(", ")}` : ""}`;
    if (p.st === "wait") return p.titleChangedAt ? `제목을 고친 뒤 반영을 기다립니다(${since(p.titleChangedAt)} 고침)` : "올린 지 이틀이 안 됐습니다";
    return p.st ? STATUS_HELP[p.st] : "아직 재지 않았습니다";
};

export function Home({ data, go }: ViewProps) {
    const [ym, setYm] = useState(kst().slice(0, 7));
    const months = useMemo(() => [...new Set(data.blogs.flatMap((b) => b.posts.map((p) => kst(p.date).slice(0, 7))))].sort().reverse().slice(0, 2), [data.blogs]);
    const rows = data.blogs.map((b) => ({ b, posts: b.posts.filter((p) => inMonth(p, ym)).sort((x, y) => x.date.localeCompare(y.date)) }));
    const all = rows.flatMap((r) => r.posts.map((p) => ({ b: r.b, p }))), count = (s?: Status) => all.filter((x) => x.p.st === s).length;
    const missing = all.filter((x) => x.p.st === "bad" || x.p.st === "wait" || x.p.st === "soso").sort((x, y) => ORDER.indexOf(x.p.st!) - ORDER.indexOf(y.p.st!) || y.p.date.localeCompare(x.p.date));
    return <>
        <Head title="한눈에 보기" right={<div className="bc-seg">{months.map((m) => <button key={m} aria-pressed={m === ym} onClick={() => setYm(m)}>{Number(m.slice(5))}월</button>)}</div>}>
            관리하는 블로그 {data.managed.length}곳에서 이달 올린 글이 네이버 검색에 나오는지 보여 줍니다.
        </Head>
        <section className="bc-sum">
            <div><b>{all.length}</b><span>올린 글</span></div>
            {(["good", "soso", "bad", "wait"] as Status[]).map((s) => <div key={s} className={s} title={STATUS_HELP[s]}><b>{count(s)}</b><span>{STATUS_LABEL[s]}</span></div>)}
            <div className="none"><b>{count(undefined)}</b><span>측정 전</span></div>
        </section>
        <section className="bc-card">
            <h2>블로그별 노출</h2>
            <p className="bc-sub">한 칸이 글 하나입니다. 왼쪽이 월초입니다. 칸을 누르면 글이 열립니다.</p>
            <div className="bc-strips">{rows.map(({ b, posts }) => {
                const seen = posts.filter((p) => p.st && p.st !== "wait"), good = seen.filter((p) => p.st === "good").length;
                return <div className="bc-strip" key={b.id}>
                    <button className="bc-link" onClick={() => go("miss", b.id)}><b>{labelOf(data, b.id)}</b><small>{b.id}</small></button>
                    <Lv v={b.level} />
                    <span className="cells">{posts.map((p) => <a key={p.no} className={`cell ${p.st ?? "none"}`} href={postUrl(b.id, p.no)} target="_blank" rel="noreferrer" title={`${md(p.date)} ${p.title} · ${p.st ? STATUS_LABEL[p.st] : "측정 전"}`} aria-label={`${p.title} ${p.st ? STATUS_LABEL[p.st] : "측정 전"}`} />)}</span>
                    <span className="num">{seen.length ? `${good}/${seen.length}` : "-"}</span>
                </div>;
            })}{!rows.length && <p className="bc-empty">PC 작업기가 글 목록을 읽어 오면 여기에 나타납니다.</p>}</div>
        </section>
        <section className="bc-card">
            <h2>확인할 글 {missing.length}편</h2>
            {missing.length ? <ul className="bc-list">{missing.map(({ b, p }) => <li key={p.no}><Badge st={p.st} /><div><a href={postUrl(b.id, p.no)} target="_blank" rel="noreferrer">{p.title}</a><small>{labelOf(data, b.id)} · {md(p.date)} · {why(p)}</small></div></li>)}</ul> : <p className="bc-empty">지금까지 잰 글은 모두 검색에 나옵니다.</p>}
        </section>
    </>;
}

function BlogTabs({ data, id, onPick }: { data: Data; id: string; onPick: (id: string) => void }) {
    return <div className="bc-tabs" role="tablist">{data.managed.map((b) => <button key={b.id} role="tab" aria-selected={b.id === id} onClick={() => onPick(b.id)}>{b.label}</button>)}</div>;
}

function RankCell({ blog, post, data }: { blog: Blog; post: Post; data: Data }) {
    const [kw, setKw] = useState("");
    const [mine, setMine] = useState<Record<string, RankResult>>({});
    const j = useJob<RankResult>((r, job) => setMine((m) => ({ ...m, [String(job.input.keyword)]: r })));
    const ranks = { ...post.ranks, ...mine }, ask1 = (k: string) => { if (k.trim() && !j.busy) j.run("rank", { blogId: blog.id, no: post.no, keyword: k.trim() }); };
    const list = Object.entries(ranks).sort((a, b) => b[1].at.localeCompare(a[1].at)).slice(0, 4);
    return <div className="bc-rank">
        <div className="bc-tagrow">{post.tags.slice(0, 10).map((t) => <button key={t} type="button" disabled={j.busy} title="이 태그로 순위 확인" onClick={() => { setKw(t); ask1(t); }}>#{t}</button>)}</div>
        <form className="bc-row" onSubmit={(e) => { e.preventDefault(); ask1(kw); }}><input value={kw} onChange={(e) => setKw(e.target.value)} placeholder="키워드" aria-label="순위를 볼 키워드" /><button className="bc-btn" disabled={j.busy || !kw.trim()}>순위</button></form>
        <JobLine j={j} />
        {list.map(([k, r]) => <p key={k} className="res"><b>{k}</b> {r.limited ? "검색이 막힌 말" : r.rank ? `${r.rank}위` : `${r.of || 30}위 밖`}{data.worker?.ads && <> · PC {nf(r.pc)} · 모바일 {nf(r.mo)} · 합 {nf(r.sum)}</>} <small>{since(r.at)}</small></p>)}
    </div>;
}

export function Miss({ data, arg, go, reload }: ViewProps) {
    const id = data.managed.some((b) => b.id === arg) ? arg : data.managed[0]?.id ?? "";
    const blog = data.blogs.find((b) => b.id === id);
    const [st, setSt] = useState<Status | "all">("all");
    const [open, setOpen] = useState("");
    const j = useJob(() => reload());
    const posts = (blog?.posts ?? []).filter((p) => st === "all" || p.st === st);
    const recheck = (nos: string[]) => j.run("recheck", { blogId: id, nos });
    return <>
        <Head title="누락 검사" right={blog && <><button className="bc-btn" disabled={j.busy} onClick={() => recheck(blog.posts.filter((p) => p.st !== "good").slice(0, 60).map((p) => p.no))}>안 나온 글 다시 재기</button><button className="bc-btn" onClick={() => csv(`누락검사-${id}`, ["작성일", "제목", "상태", "이유", "확인", "주소"], posts.map((p) => [kst(p.date), p.title, p.st ? STATUS_LABEL[p.st] : "측정 전", p.st === "good" ? "" : why(p), p.checkedAt ?? "", postUrl(id, p.no)]))}>엑셀 받기</button></>}>
            글 제목으로 네이버 블로그 검색을 해서 그 글이 나오는지 봅니다. 최근 31일 글을 재고, 안 나온 글은 매일 다시 잽니다.
        </Head>
        <BlogTabs data={data} id={id} onPick={(v) => go("miss", v)} />
        <div className="bc-seg">{(["all", "good", "soso", "bad", "wait"] as const).map((s) => <button key={s} aria-pressed={st === s} onClick={() => setSt(s)}>{s === "all" ? "전체" : STATUS_LABEL[s]} {(blog?.posts ?? []).filter((p) => s === "all" || p.st === s).length}</button>)}</div>
        <JobLine j={j} />
        {j.result != null && !j.busy && <p className="bc-note">다시 잴 차례에 넣었습니다. 한 편에 30초쯤 걸립니다.</p>}
        {blog ? <div className="bc-table"><table><thead><tr><th>작성일</th><th>제목</th><th>상태</th><th>확인</th><th></th></tr></thead><tbody>{posts.map((p) => <PostRow key={p.no} {...{ p, blog, data, open: open === p.no, toggle: () => setOpen(open === p.no ? "" : p.no), recheck: () => recheck([p.no]), busy: j.busy }} />)}</tbody></table>{!posts.length && <p className="bc-empty">해당하는 글이 없습니다.</p>}</div> : <p className="bc-empty">PC 작업기가 이 블로그를 아직 읽지 않았습니다.</p>}
    </>;
}
function PostRow({ p, blog, data, open, toggle, recheck, busy }: { p: Post; blog: Blog; data: Data; open: boolean; toggle: () => void; recheck: () => void; busy: boolean }) {
    return <>
        <tr><td className="num">{kst(p.date).slice(2).replaceAll("-", ".")}</td><td className="t"><a href={postUrl(blog.id, p.no)} target="_blank" rel="noreferrer">{p.title}</a>{p.st !== "good" && <small>{why(p)}</small>}</td><td><Badge st={p.st} /></td><td className="num">{p.force ? "차례 대기" : since(p.checkedAt)}</td><td className="acts"><button className="bc-btn" aria-expanded={open} onClick={toggle}>키워드 순위</button><button className="bc-btn" disabled={busy} onClick={recheck}>다시 재기</button><a className="bc-btn" href={`https://search.naver.com/search.naver?ssc=tab.blog.all&query=${encodeURIComponent(p.title)}`} target="_blank" rel="noreferrer">직접 검색</a></td></tr>
        {open && <tr className="sub"><td /><td colSpan={4}><RankCell blog={blog} post={p} data={data} /></td></tr>}
    </>;
}

export function Level({ data, arg, go, reload }: ViewProps) {
    const id = data.managed.some((b) => b.id === arg) ? arg : data.managed[0]?.id ?? "", b = data.blogs.find((x) => x.id === id);
    const j = useJob(() => reload());
    const top = Math.max(1, ...(b?.visitors ?? []).map((v) => v.n));
    return <>
        <Head title="블로그 지수" right={<button className="bc-btn" disabled={j.busy} onClick={() => j.run("refresh", { blogId: id })}>새로 읽기</button>}>공개된 숫자로 계산한 자체 추정치입니다. 네이버가 정한 공식 등급이 아닙니다.</Head>
        <BlogTabs data={data} id={id} onPick={(v) => go("level", v)} />
        <JobLine j={j} />
        {!b ? <p className="bc-empty">PC 작업기가 이 블로그를 아직 읽지 않았습니다.</p> : <>
            <section className="bc-card">
                <div className="bc-lvtop"><Lv v={b.level} /><div><h2><a href={`https://blog.naver.com/${b.id}`} target="_blank" rel="noreferrer">{b.name || b.id}</a></h2><p className="bc-sub">{b.level >= 10 ? "가장 높은 단계입니다" : `다음 단계까지 ${100 - b.exp}% 남았습니다`} · {b.score}점</p></div></div>
                <Exp v={b.exp} />
                <dl className="bc-stats">{[["주제", b.topic || "-"], ["인플루언서", b.influencer ? "예" : "-"], ["이웃", nf(b.neighbors)], ["오늘 방문자", nf(b.today)], ["평균 방문자", nf(b.avg)], ["전체 방문자", nf(b.total)], ["30일 글 수", nf(b.month)], ["노출률", b.rate == null ? "-" : `${Math.round(b.rate * 100)}%`]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
            </section>
            <div className="bc-two">
                <section className="bc-card"><h2>점수 내역</h2>{b.parts.map((p) => <div className="bc-part" key={p.n}><span>{p.n}</span><span className="bc-exp"><i style={{ width: `${(p.v / p.max) * 100}%` }} /></span><span className="num">{p.v} / {p.max}</span></div>)}<p className="bc-sub">값을 알 수 없는 항목은 빼고 비율로 환산합니다.{b.avg == null && " 방문자는 하루치 기록이 쌓이면 들어갑니다. 그 전까지 지수는 임시 값입니다."}{!b.parts.some((p) => p.n === "노출률") && " 노출률은 다섯 편 이상 재면 들어갑니다."}</p></section>
                <section className="bc-card"><h2>최근 방문자</h2>{b.visitors.length ? <div className="bc-bars">{b.visitors.map((v) => <div key={v.d}><b className="num">{nf(v.n)}</b><i style={{ height: `${(v.n / top) * 100}px` }} /><small>{v.d.slice(5).replace("-", ".")}</small></div>)}</div> : <p className="bc-empty">이 블로그는 날짜별 방문자를 공개하지 않습니다. 전체 방문자가 하루에 얼마나 느는지로 평균을 냅니다.</p>}</section>
            </div>
            <section className="bc-card"><h2>최근 글</h2><p className="bc-sub">글 점수는 노출 60%, 공감·댓글 20%, 사진 10%, 태그 10%입니다. 1에 가까울수록 좋습니다.</p>
                <div className="bc-table"><table><thead><tr><th>발행</th><th>제목</th><th>카테고리</th><th>점수</th><th>상태</th><th>댓글</th><th>공감</th><th>사진</th></tr></thead><tbody>{b.posts.slice(0, 30).map((p) => <tr key={p.no}><td className="num">{since(p.date)}</td><td className="t"><a href={postUrl(b.id, p.no)} target="_blank" rel="noreferrer">{p.title}</a></td><td>{p.cat}</td><td className="num"><b>{p.score?.toFixed(2)}</b></td><td><Badge st={p.st} /></td><td className="num">{p.comments}</td><td className="num">{p.likes}</td><td className="num">{p.photos}</td></tr>)}</tbody></table></div>
            </section>
        </>}
    </>;
}

type Quick = { id: string; error?: string; name?: string; topic?: string; influencer?: boolean; level?: number; exp?: number; score?: number; neighbors?: number | null; today?: number | null; avg?: number | null; total?: number | null; at?: string };
export function Simple({ data }: ViewProps) {
    const [text, setText] = useState("");
    const [auto, setAuto] = useState(true);
    const [saved, setSaved] = useSaved<Quick>("level", 100);
    const [last, setLast] = useState<Quick[]>([]);
    const j = useJob<{ rows: Quick[] }>((r) => { setLast(r.rows); if (auto) setSaved((old) => [...r.rows.filter((x) => !x.error), ...old.filter((o) => !r.rows.some((x) => x.id === o.id))]); });
    const mine: Quick[] = data.blogs.map((b) => ({ ...b, at: b.updatedAt })), others = (auto ? saved : last).filter((s) => !data.managed.some((m) => m.id === s.id)), rows = [...mine, ...others], bad = last.filter((x) => x.error);
    const ids = text.split(/[\s,]+/).map(blogIdOf).filter(Boolean) as string[];
    return <>
        <Head title="지수 한꺼번에 보기" right={<button className="bc-btn" onClick={() => csv("블로그지수", ["아이디", "블로그명", "단계", "경험치", "점수", "주제", "이웃", "오늘", "평균", "전체", "조회"], rows.map((r) => [r.id, r.name, r.level, r.exp, r.score, r.topic, r.neighbors, r.today, r.avg, r.total, r.at]))}>엑셀 받기</button>}>관리하는 블로그는 늘 나옵니다. 견주어 볼 블로그는 주소나 아이디를 적어 더합니다(한 번에 20곳).</Head>
        <form className="bc-form" onSubmit={(e) => { e.preventDefault(); if (ids.length) j.run("level", { blogIds: ids }); }}><input className="grow" value={text} onChange={(e) => setText(e.target.value)} placeholder="blog.naver.com/아이디 또는 아이디, 여러 개는 띄어쓰기로" aria-label="블로그 주소" /><button className="bc-btn main" disabled={j.busy || !ids.length}>조회</button><label className="bc-check"><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} />자동저장</label></form>
        <JobLine j={j} />{bad.map((b) => <p className="bc-err" key={b.id}>{b.id}: 읽지 못했습니다.</p>)}
        <div className="bc-table"><table><thead><tr><th>블로그</th><th>지수</th><th>경험치</th><th>주제</th><th>이웃</th><th>오늘</th><th>평균</th><th>전체</th><th>조회</th><th></th></tr></thead><tbody>{rows.map((r) => <tr key={r.id}><td className="t"><a href={`https://blog.naver.com/${r.id}`} target="_blank" rel="noreferrer">{data.managed.find((m) => m.id === r.id)?.label ?? r.name ?? r.id}</a><small>{r.id}</small></td><td><Lv v={r.level} /></td><td><Exp v={r.exp ?? 0} /></td><td>{r.topic || "-"}</td><td className="num">{nf(r.neighbors)}</td><td className="num">{nf(r.today)}</td><td className="num">{nf(r.avg)}</td><td className="num">{nf(r.total)}</td><td className="num">{since(r.at)}</td><td>{!data.managed.some((m) => m.id === r.id) && <button className="bc-btn" onClick={() => { setSaved((o) => o.filter((x) => x.id !== r.id)); setLast((o) => o.filter((x) => x.id !== r.id)); }}>빼기</button>}</td></tr>)}</tbody></table></div>
        <p className="bc-sub">견주는 블로그는 노출률을 빼고 계산합니다.</p>
    </>;
}

export function Settings({ data, reload }: ViewProps) {
    const [list, setList] = useState<Managed[]>(data.managed);
    const [url, setUrl] = useState(""), [label, setLabel] = useState(""), [msg, setMsg] = useState("");
    const w = data.worker, id = blogIdOf(url), live = isLive(w);
    const save = async (next: Managed[]) => { setMsg("저장하는 중"); try { setList((await ask<{ managed: Managed[] }>("/api/blogcheck", { method: "PUT", body: JSON.stringify({ blogs: next }) })).managed); setMsg("저장했습니다."); reload(); } catch (e) { setMsg(e instanceof Error ? e.message : "저장하지 못했습니다."); } };
    return <>
        <Head title="블로그 관리">여기 있는 블로그만 노출을 잽니다.</Head>
        <section className="bc-card"><h2>관리 블로그 {list.length}곳</h2>
            <ul className="bc-manage">{list.map((b) => <li key={b.id}><input value={b.label} aria-label={`${b.id} 이름`} onChange={(e) => setList(list.map((x) => (x.id === b.id ? { ...x, label: e.target.value } : x)))} onBlur={() => { if (data.managed.find((m) => m.id === b.id)?.label !== b.label) save(list); }} /><a href={`https://blog.naver.com/${b.id}`} target="_blank" rel="noreferrer">{b.id}</a><button className="bc-btn" disabled={list.length < 2} onClick={() => { if (window.confirm(`${b.label}을(를) 목록에서 뺄까요? 잰 기록은 남습니다.`)) save(list.filter((x) => x.id !== b.id)); }}>빼기</button></li>)}</ul>
            <form className="bc-form" onSubmit={(e) => { e.preventDefault(); if (id && !list.some((b) => b.id === id)) { save([...list, { id, label: label.trim() || id }]); setUrl(""); setLabel(""); } }}><input className="grow" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="blog.naver.com/아이디" aria-label="추가할 블로그 주소" /><input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="이름" aria-label="이름" /><button className="bc-btn main" disabled={!id}>추가</button></form>
            {msg && <p className="bc-sub" role="status">{msg}</p>}
        </section>
        <section className="bc-card"><h2>PC 작업기</h2>
            <dl className="bc-stats"><div><dt>상태</dt><dd>{live ? "켜져 있음" : "꺼져 있음"}</dd></div><div><dt>하는 일</dt><dd>{w?.doing ?? "-"}</dd></div><div><dt>오늘 조회</dt><dd>{w ? `${w.used} / ${w.limit}` : "-"}</dd></div><div><dt>잴 글</dt><dd>{w ? `${w.left}편` : "-"}</dd></div></dl>
            <p className="bc-sub">네이버가 막지 않도록 25~45초에 한 번씩만 검색합니다. 막히면 몇 시간 쉬었다가 다시 합니다. 꺼져 있으면 PC에서 C:\클로드\blogcheck-worker\start.cmd 를 실행해 주세요.</p>
        </section>
        <section className="bc-card"><h2>네이버 키 연결</h2><p className="bc-sub">둘 다 무료입니다. 키를 받아 PC의 C:\클로드\blogcheck-worker\.env 파일에 적고 작업기를 다시 켜면 됩니다.</p>
            <h3>검색량 (검색광고 API) · {w?.ads ? "연결됨" : "연결 안 됨"}</h3><ol className="bc-steps"><li><a href="https://searchad.naver.com" target="_blank" rel="noreferrer">네이버 검색광고</a>에 로그인해 도구 → API 사용 관리에서 신청합니다.</li><li>SEARCHAD_CUSTOMER_ID, SEARCHAD_API_KEY, SEARCHAD_SECRET_KEY 세 줄을 적습니다.</li></ol>
            <h3>정확한 문서 수·쇼핑 상품 수 (개발자 검색 API) · {w?.open ? "연결됨" : "연결 안 됨"}</h3><ol className="bc-steps"><li><a href="https://developers.naver.com/apps" target="_blank" rel="noreferrer">네이버 개발자센터</a>에서 애플리케이션을 등록하고 사용 API로 ‘검색’을 고릅니다.</li><li>OPENAPI_CLIENT_ID, OPENAPI_CLIENT_SECRET 두 줄을 적습니다.</li></ol></section>
        <section className="bc-card"><h2>쓰지 않을 말</h2>{BAN_WORDS.map((g) => <p key={g.key}><b>{g.label}</b> {g.words.join(", ")}<br /><small>{g.why}</small></p>)}<CopyBtn text={BAN_WORDS.flatMap((g) => g.words).join(", ")} /></section>
    </>;
}
