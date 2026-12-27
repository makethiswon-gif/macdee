"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import {
    Search, ArrowUpRight, ArrowRight, X, LayoutGrid, List, Compass, FileText, MapPin,
    Building2, Calculator, UserRound, MousePointerClick, ChartNoAxesCombined, BookOpen,
    BriefcaseBusiness, Globe, UserRoundCheck, Repeat2, Video, PanelsTopLeft, MessagesSquare,
    CalendarDays, ScrollText, UsersRound, Lightbulb, NotebookPen, AudioLines, ScanSearch,
    FileSearch, Target, Fingerprint, FolderOpen,
} from "lucide-react";
import { categories, directory, topicHref, type TopicSlug } from "@/data/renewal/directory";
import { path } from "@/data/renewal/site";
import s from "./service-index.module.css";

const icons: Record<TopicSlug, typeof Search> = {
    "lawyer-ads": UserRound, "law-firm-ads": Building2, cost: Calculator,
    agency: BriefcaseBusiness, opening: Compass, "naver-ads": MousePointerClick,
    "lawfirm-blog": NotebookPen, "lawfirm-website": PanelsTopLeft, brand: Fingerprint,
    handover: Repeat2, place: MapPin, "lawfirm-seo": ScanSearch, geo: AudioLines,
    "google-ads": Globe, "blog-recovery": FileSearch, "case-content": BookOpen,
    youtube: Video, social: MessagesSquare, landing: Target, conversion: ChartNoAxesCombined,
    intake: CalendarDays, professional: UsersRound, tax: ScrollText, labor: UserRoundCheck,
    patent: Lightbulb, accounting: FileText, scrivener: FolderOpen,
};

const filters = ["전체", ...categories] as const;
const normalize = (v: string) => v.toLowerCase().normalize("NFKC")
    .replace(/구글\s*애즈|google\s*ads/g, "google광고")
    .replace(/쓰레드/g, "스레드").replace(/유투브/g, "유튜브")
    .replace(/챗지피티|챗gpt/g, "chatgpt").replace(/구글/g, "google")
    .replace(/네이버/g, "naver").replace(/[\s·.()–-]+/g, "");
const index = directory.map(topic => ({
    topic, haystack: normalize([topic.name, topic.summary, ...topic.terms].join("|")),
    terms: topic.terms.map(normalize),
}));
const shortcuts = [
    ["lawyer-ads", "변호사 광고"], ["law-firm-ads", "법무법인 광고"],
    ["blog-recovery", "블로그 유입 감소"], ["tax", "세무사"],
] as const satisfies readonly (readonly [TopicSlug, string])[];

export default function ServiceDirectory() {
    const [category, setCategory] = useState<typeof filters[number]>("전체");
    const [query, setQuery] = useState("");
    const [list, setList] = useState(false);
    const field = useRef<HTMLInputElement>(null);
    const results = useRef<HTMLHeadingElement>(null);
    const mast = useRef<HTMLElement>(null);
    const needle = normalize(query);
    const words = query.trim().split(/\s+/).map(normalize).filter(Boolean);
    const matches = index.filter(({ topic, haystack }) =>
        (category === "전체" || topic.category === category) &&
        (!needle || haystack.includes(needle) || words.every(w => haystack.includes(w))));
    const rank = (item: typeof index[number]) => normalize(item.topic.name) === needle ? 0 :
        item.terms.includes(needle) ? 1 : normalize(item.topic.name).includes(needle) ? 2 : 3;
    if (needle) matches.sort((a, b) => rank(a) - rank(b));

    function search(value: string) {
        setQuery(value);
        setCategory("전체");
    }
    function showResults() {
        results.current?.focus({ preventScroll: true });
        results.current?.scrollIntoView({ block: "start" });
    }
    return (
        <div className={s.shell}>
            <section ref={mast} className={s.mast} onPointerMove={event => {
                if (event.pointerType !== "mouse") return;
                const el = event.currentTarget;
                const box = el.getBoundingClientRect();
                el.style.setProperty("--dx", ((event.clientX - box.left) / box.width - .5) * 40 + "px");
                el.style.setProperty("--dy", ((event.clientY - box.top) / box.height - .5) * 32 + "px");
            }} onPointerLeave={() => {
                mast.current?.style.removeProperty("--dx");
                mast.current?.style.removeProperty("--dy");
            }}>
                <div className={s.inside}>
                    <div className={s.visual} aria-hidden="true">
                        <div className={s.rings} />
                        <Image src="/brand/service-lens.webp" alt="" width={1350} height={1170} priority unoptimized />
                    </div>
                    <div className={s.copy}>
                        <p className={s.kicker}><span /> OUR SERVICES</p>
                        <h1>마케팅 업무분야</h1>
                        <p className={s.intro}>변호사와 전문직을 위한 마케팅. 필요한 업무를 찾아보세요.</p>
                        <form role="search" className={s.search} onSubmit={e => { e.preventDefault(); showResults(); }}>
                            <Search aria-hidden size={25} strokeWidth={1.8}/>
                            <input type="search" value={query} ref={field} placeholder="업종이나 업무를 검색하세요" aria-label="마케팅 업무 검색" aria-controls="service-results"
                                onChange={e => search(e.target.value)} onKeyDown={e => { if (e.key === "Escape") search(""); }} />
                            {query && <button type="button" aria-label="검색어 지우기" onClick={() => { search(""); field.current?.focus(); }}><X size={18}/></button>}
                            <button type="submit" aria-label="검색 결과 보기"><ArrowRight size={26}/></button>
                        </form>
                        <div className={s.quick}>
                            <span>바로가기</span>
                            {shortcuts.map(([slug, name]) => <Link prefetch={false} key={name} href={path(topicHref(directory.find(item => item.slug === slug)!))}>{name}</Link>)}
                        </div>
                    </div>
                </div>
            </section>

            <section className={s.catalogue} aria-label="업무분야 목록">
                <div className={s.controls}>
                    <div role="group" aria-label="업무분야 필터" className={s.filters}>
                        {filters.map(c => <button key={c} type="button" aria-pressed={category === c} onClick={() => { setCategory(c); setQuery(""); }}>{c}</button>)}
                    </div>
                    <div role="group" aria-label="보기 방식" className={s.modes}>
                        <button type="button" aria-label="카드로 보기" aria-pressed={!list} onClick={() => setList(false)}><LayoutGrid size={20}/></button>
                        <button type="button" aria-label="목록으로 보기" aria-pressed={list} onClick={() => setList(true)}><List size={22}/></button>
                    </div>
                </div>
                <div className={s.resultHeader}>
                    <h2 tabIndex={-1} ref={results} aria-live="polite" aria-atomic="true">{needle ? "검색 결과" : category === "전체" ? "전체 업무" : category} <span>{matches.length}</span></h2>
                    {(needle || category !== "전체") ? <button type="button" onClick={() => search("")}>전체 보기 <X size={15}/></button> :
                        <Link href={path("#system")}>통합 운영 방식 <ArrowRight size={16}/></Link>}
                </div>
                <ul id="service-results" className={list ? s.list : s.grid}>
                    {matches.map(({topic}) => {
                        const Icon = icons[topic.slug];
                        return <li key={topic.slug}>
                            <Link className={s.tile} prefetch={false} href={path(topicHref(topic))}>
                                <Icon aria-hidden className={s.icon} strokeWidth={1.65} />
                                <h3>{topic.name}</h3>
                                <p>{topic.summary}</p>
                                <ArrowUpRight aria-hidden className={s.arrow} strokeWidth={1.6} />
                            </Link>
                        </li>;
                    })}
                </ul>
                {!matches.length && <div className={s.empty}>
                    <p>일치하는 업무가 없습니다. ‘블로그’나 ‘개업’처럼 짧게 찾아보세요.</p>
                    <button type="button" onClick={() => { search(""); field.current?.focus(); }}>다시 검색하기</button>
                    <Link href={path("/diagnose")}>마케팅 상담하기</Link>
                </div>}
            </section>
        </div>
    );
}
