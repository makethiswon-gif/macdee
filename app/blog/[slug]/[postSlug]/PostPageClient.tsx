"use client";

// 변호사 블로그 글 화면 — 2026-11-29 대표가 고른 C안(시안 C:\클로드\맥디블로그-시안\c.html).
// 큰 글씨 표지 → 밝은 본문(Pretendard 17.5px), '핵심만 1분' 토글, 조문 칩(국가법령정보센터 연결),
// 늘 보이는 변호사 알약(전화·문자) → 글 끝에서 전체 명함(전화·문자·오시는 길). 예전 검은 화면·인트로 애니메이션은 뺐다.

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import BlogTracker from "@/components/BlogTracker";
import { createClient } from "@/lib/supabase/client";
import { accentOf, coverAnswer, parseBody, type Block, type Inline, type LawRef } from "./post-body";
import "./post-c.css";
import type { SiteLinkBox } from "@/lib/lawyer-site-links";

interface LawyerInfo {
    id: string;
    name: string;
    slug: string;
    specialty: string[];
    region: string;
    bio: string;
    brand_color: string;
    office_name: string;
    office_address?: string;
    experience_years: number;
    profile_image_url: string;
    phone: string | null;
    website_url: string | null;
}

interface PostData {
    id: string;
    title: string;
    slug: string;
    body: string;
    meta_description: string;
    tags: string[];
    schema_markup: Record<string, unknown> | null;
    created_at: string;
    card_news_slides?: { slide: number; text: string }[];
    card_news_cover_image?: string | null;
    /** 글 표지 사진(자동 발행 글의 생성 이미지). */
    cover_image?: string | null;
    cover_alt?: string;
}

interface RelatedPost {
    id: string;
    title: string;
    slug: string;
    created_at: string;
}

const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
const fmt = (t: string) => esc(t).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\*(.+?)\*/g, "<em>$1</em>");
const inl = (x: Inline) => (x.key ? `<span class="k">${fmt(x.key)}</span>` : "") + (x.rest ? `${x.key ? " " : ""}<span class="r">${fmt(x.rest)}</span>` : "");
const telHref = (p: string) => `tel:${p.replace(/[^\d+]/g, "")}`;
const smsHref = (p: string, body: string) => `sms:${p.replace(/[^\d+]/g, "")}?&body=${encodeURIComponent(body)}`;
const fmtDate = (d: string) => {
    const t = new Date(d);
    return `${t.getFullYear()}.${String(t.getMonth() + 1).padStart(2, "0")}.${String(t.getDate()).padStart(2, "0")}`;
};

const IcTel = () => <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M6.6 10.8a15.1 15.1 0 006.6 6.6l2.2-2.2a1 1 0 011-.25 11.4 11.4 0 003.6.57 1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.57 3.6a1 1 0 01-.25 1l-2.2 2.2z" /></svg>;
const IcSms = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M21 12a8 8 0 01-11.6 7.1L4 20l1-4.6A8 8 0 1121 12z" /></svg>;
const IcPin = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M12 21s-7-6.2-7-11.5a7 7 0 1114 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>;
const IcNext = () => <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden><path d="M5 3L9 7L5 11" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;

function Face({ url, name, className = "pc-face" }: { url: string; name: string; className?: string }) {
    return url ? <img className={className} src={url} alt="" /> : <span className={className}>{name.charAt(0)}</span>;
}

function BlockView({ b, first }: { b: Block; first: boolean }) {
    if (b.t === "p") {
        const cls = [first ? "lead" : "", b.text.key ? "" : "nk"].filter(Boolean).join(" ");
        return <p className={cls || undefined} dangerouslySetInnerHTML={{ __html: inl(b.text) }} />;
    }
    if (b.t === "h3") return <h3 dangerouslySetInnerHTML={{ __html: fmt(b.text) }} />;
    if (b.t === "list") {
        return <ul className="pc-ul">{b.items.map((x, i) => <li key={i} dangerouslySetInnerHTML={{ __html: inl(x) }} />)}</ul>;
    }
    if (b.t === "steps") {
        return (
            <>
                <div className="pc-swipe">
                    {b.items.map((s, i) => (
                        <div className="pc-sc" key={i}>
                            {s.h && <h4>{s.h}</h4>}
                            <p dangerouslySetInnerHTML={{ __html: inl(s.x) }} />
                        </div>
                    ))}
                </div>
                {b.items.length > 1 && <div className="pc-hint">옆으로 넘겨 보세요 →</div>}
            </>
        );
    }
    // 표: 두 칸이면 줄마다 '항목 + 설명'으로, 세 칸 이상이면 가로로 밀어 보는 표
    if (b.head.length === 2) {
        return (
            <div className="pc-tbl">
                {b.rows.map((r, i) => (
                    <div className="pc-tr" key={i}>
                        <b dangerouslySetInnerHTML={{ __html: fmt(r[0] || "") }} />
                        <span><i>{b.head[1]}</i><span style={{ display: "inline" }} dangerouslySetInnerHTML={{ __html: fmt(r[1] || "") }} /></span>
                    </div>
                ))}
            </div>
        );
    }
    return (
        <div className="pc-tblx">
            <table>
                <thead><tr>{b.head.map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
                <tbody>{b.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} dangerouslySetInnerHTML={{ __html: fmt(c) }} />)}</tr>)}</tbody>
            </table>
        </div>
    );
}

export default function PostPageClient({ lawyer, post, relatedPosts = [], siteLinks = null }: { lawyer: LawyerInfo; post: PostData; relatedPosts?: RelatedPost[]; siteLinks?: SiteLinkBox | null }) {
    const router = useRouter();
    const [isOwner, setIsOwner] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [toast, setToast] = useState("");
    const [mode, setMode] = useState<"all" | "key">("all");
    const [law, setLaw] = useState<LawRef | null>(null);
    const [progress, setProgress] = useState(0);
    const [endOpen, setEndOpen] = useState(false);
    const [onCover, setOnCover] = useState(true);
    const [cardSlide, setCardSlide] = useState(0);
    const coverRef = useRef<HTMLElement>(null);
    const ctlRef = useRef<HTMLDivElement>(null);
    const endRef = useRef<HTMLDivElement>(null);

    const parsed = useMemo(() => parseBody(post.body), [post.body]);
    const accent = accentOf(lawyer.brand_color);
    const answer = coverAnswer(parsed);
    const comma = post.title.indexOf(", ");
    const kick = comma > 0 && comma < 30 ? post.title.slice(0, comma) : "";
    const main = kick ? post.title.slice(comma + 2) : post.title;
    const readingTime = Math.max(1, Math.ceil(post.body.length / 500));
    const lawNames = [...new Set(parsed.sections.flatMap((s) => s.laws.map((l) => l.label.replace(/\s*제\d+조.*$/, ""))))].slice(0, 3);
    const fields = lawyer.specialty.filter((s) => s && s !== "기타");
    const phone = lawyer.phone || "";
    const smsBody = `[블로그 보고 문의] ${post.title}\n`;
    const place = lawyer.office_address || lawyer.office_name;
    const hasCardNews = !!post.card_news_slides?.length;

    useEffect(() => {
        const supabase = createClient();
        supabase.auth.getUser().then(({ data: { user } }) => {
            if (!user) return;
            supabase.from("lawyers").select("id").eq("user_id", user.id).single()
                .then(({ data }) => { if (data?.id === lawyer.id) setIsOwner(true); });
        });
    }, [lawyer.id]);

    useEffect(() => {
        const onScroll = () => {
            const h = document.documentElement;
            setProgress(Math.min(1, Math.max(0, h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight))));
            setOnCover(window.scrollY < (coverRef.current?.offsetHeight || 600) * 0.55);
        };
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });
        const io = new IntersectionObserver(([e]) => setEndOpen(e.isIntersecting), { threshold: 0.18 });
        if (endRef.current) io.observe(endRef.current);
        return () => { window.removeEventListener("scroll", onScroll); io.disconnect(); };
    }, []);

    const handleDelete = async () => {
        if (!confirm("이 글을 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.")) return;
        setDeleting(true);
        try {
            const res = await fetch("/api/contents", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: post.id }) });
            if (res.ok) router.push(`/blog/${lawyer.slug}`);
            else alert("삭제에 실패했습니다.");
        } catch {
            alert("삭제 중 오류가 발생했습니다.");
        }
        setDeleting(false);
    };

    const handleShare = async () => {
        try {
            await navigator.share({ title: post.title, url: window.location.href });
        } catch {
            await navigator.clipboard.writeText(window.location.href);
            setToast("링크가 복사되었습니다");
            setTimeout(() => setToast(""), 2000);
        }
    };

    const switchMode = (m: "all" | "key") => {
        setMode(m);
        ctlRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    return (
        <div className={`pc${mode === "key" ? " key" : ""}${law ? " pc-lawopen" : ""}`} style={{ ["--co" as string]: accent }}>
            <BlogTracker lawyerId={lawyer.id} postId={post.id} pagePath={`/blog/${lawyer.slug}/${post.slug}`} />

            {isOwner && (
                <div className="pc-owner"><div className="in">
                    <span>내 글 관리</span>
                    <div>
                        <Link href={`/contents/${post.id}`}>수정</Link>
                        <button onClick={handleDelete} disabled={deleting}>{deleting ? "삭제 중..." : "삭제"}</button>
                    </div>
                </div></div>
            )}

            <header className="pc-cover" ref={coverRef}>
                <div className={`bg${post.cover_image ? "" : " none"}`}>
                    {/* 첫 화면 큰 이미지라 지연 로딩하지 않는다 */}
                    {post.cover_image && <img src={post.cover_image} alt={post.cover_alt || ""} width={1200} height={800} fetchPriority="high" decoding="async" />}
                </div>
                <div className="in">
                    <div className="row">
                        <Link href={`/blog/${lawyer.slug}`} className="brand">
                            <Face url={lawyer.profile_image_url} name={lawyer.name} />
                            <span>{lawyer.name} 변호사{lawyer.office_name ? ` · ${lawyer.office_name}` : ""}</span>
                        </Link>
                        <button className="share" onClick={handleShare} aria-label="공유">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M4 12v7a1 1 0 001 1h14a1 1 0 001-1v-7M16 6l-4-4-4 4M12 2v14" /></svg>공유
                        </button>
                    </div>
                    <h1>
                        {kick && <span className="kick">{kick}<span className="pc-sr">, </span></span>}
                        <span className="main">{main}</span>
                    </h1>
                    {answer && <div className="ans">{answer}</div>}
                    <div className="meta">
                        <span>{parsed.basisDate ? `${parsed.basisDate} 법령 기준` : fmtDate(post.created_at)} · {readingTime}분</span>
                        <span className="down">읽기<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden><path d="M6 9l6 6 6-6" /></svg></span>
                    </div>
                </div>
            </header>

            <div className="pc-ctl" ref={ctlRef}>
                <div className="in">
                    <div className="pc-seg">
                        <button className={mode === "all" ? "on" : ""} onClick={() => switchMode("all")}>전체 읽기</button>
                        <button className={mode === "key" ? "on" : ""} onClick={() => switchMode("key")}>핵심만 1분</button>
                    </div>
                    <div className="pc-ring" aria-label={`읽은 정도 ${Math.round(progress * 100)}%`}>
                        <svg width="36" height="36"><circle cx="18" cy="18" r="15" fill="none" stroke="#E9EAEE" strokeWidth="3.5" /><circle cx="18" cy="18" r="15" fill="none" stroke={accent} strokeWidth="3.5" strokeLinecap="round" strokeDasharray="94.2" strokeDashoffset={94.2 * (1 - progress)} /></svg>
                        <b>{Math.round(progress * 100)}%</b>
                    </div>
                </div>
            </div>

            <main className="pc-wrap">
                <article className="pc-art">
                    {(parsed.basisDate || lawNames.length > 0) && (
                        <div className="pc-basis">
                            {parsed.basisDate && <span className="c">{parsed.basisDate} 법령 기준</span>}
                            {lawNames.map((n) => <span key={n}>{n}</span>)}
                        </div>
                    )}
                    {parsed.lead?.blocks.map((b, i) => <BlockView key={i} b={b} first={i === 0} />)}
                    {parsed.sections.map((s, i) => (
                        <section key={i}>
                            {s.title && <h2 dangerouslySetInnerHTML={{ __html: fmt(s.title) }} />}
                            {s.laws.length > 0 && (
                                <div className="pc-laws">
                                    {s.laws.map((l) => <button key={l.label} onClick={() => setLaw(l)}>§ {l.label}</button>)}
                                </div>
                            )}
                            {s.blocks.map((b, j) => <BlockView key={j} b={b} first={false} />)}
                        </section>
                    ))}
                    {parsed.faq.length > 0 && (
                        <section className="pc-faqwrap">
                            <h2>자주 묻는 질문</h2>
                            <div className="pc-faq">
                                {parsed.faq.map((f, i) => (
                                    <details key={i}>
                                        <summary>{f.q.replace(/^Q[.:]\s*/, "")}</summary>
                                        {f.a.map((a, j) => <p key={j} dangerouslySetInnerHTML={{ __html: fmt(a.replace(/^A[.:]\s*/, "")) }} />)}
                                    </details>
                                ))}
                            </div>
                        </section>
                    )}
                    {parsed.note && <div className="pc-note">{parsed.note}</div>}
                </article>

                {/* 변호사 홈페이지 안내(lib/lawyer-site-links.ts 규칙에 맞는 글만) */}
                {siteLinks && (
                    <nav className="pc-site" aria-label={siteLinks.heading}>
                        <h2>{siteLinks.heading}</h2>
                        {siteLinks.links.map((l) => (
                            <a key={l.href} href={l.href} target="_blank" rel="noopener"><span>{l.label}</span><IcNext /></a>
                        ))}
                    </nav>
                )}

                {hasCardNews && (
                    <div className="pc-cards">
                        <div className="top"><span>카드뉴스로 보기</span><span>{cardSlide + 1} / {post.card_news_slides!.length}</span></div>
                        <div className="txt">
                            {post.card_news_slides![cardSlide].text.split("\n").filter((l) => l.trim()).map((l, i) => (
                                <p key={i} className={i === 0 && cardSlide === 0 ? "h" : undefined}>{l}</p>
                            ))}
                        </div>
                        <div className="nav">
                            <button onClick={() => setCardSlide(Math.max(0, cardSlide - 1))} disabled={cardSlide === 0}>← 이전</button>
                            <button onClick={() => setCardSlide(Math.min(post.card_news_slides!.length - 1, cardSlide + 1))} disabled={cardSlide === post.card_news_slides!.length - 1}>다음 →</button>
                        </div>
                    </div>
                )}

                {relatedPosts.length > 0 && (
                    <div className="pc-related">
                        <h2>{lawyer.name} 변호사의 다른 글</h2>
                        {relatedPosts.map((p) => (
                            <Link key={p.id} href={`/blog/${lawyer.slug}/${p.slug}`}><span>{p.title}</span><IcNext /></Link>
                        ))}
                    </div>
                )}

                <div className={`pc-end${endOpen ? " open" : ""}`} ref={endRef}>
                    <div className="ph">
                        {lawyer.profile_image_url && <img src={lawyer.profile_image_url} alt={`${lawyer.name} 변호사`} loading="lazy" />}
                        <div className="nm"><b>{lawyer.name}</b><span>변호사{lawyer.office_name ? ` · ${lawyer.office_name}` : ""}{lawyer.region ? ` · ${lawyer.region}` : ""}</span></div>
                    </div>
                    <div className="in">
                        {fields.length > 0 && <div className="tags">{fields.map((f) => <span key={f}>{f}</span>)}</div>}
                        {lawyer.bio && <p className="bio">{lawyer.bio}</p>}
                        {(phone || place) && (
                            <div className="bt">
                                {phone && <a className="call" href={telHref(phone)}><IcTel />전화</a>}
                                {phone && <a href={smsHref(phone, smsBody)}><IcSms />문자</a>}
                                {place && <a href={`https://map.naver.com/p/search/${encodeURIComponent(place)}`} target="_blank" rel="noopener noreferrer"><IcPin />오시는 길</a>}
                            </div>
                        )}
                        {phone && <div className="numl">{phone}</div>}
                        <Link className="more" href={`/blog/${lawyer.slug}`}>다른 글 보기 →</Link>
                        <div className="ad">광고책임변호사 {lawyer.name} · 일반 정보이며 결론을 보장하지 않습니다</div>
                    </div>
                </div>
            </main>

            <footer className="pc-foot">
                <span>Powered by <Link href="/">macdee</Link></span>
                <span>AI Legal Marketing</span>
            </footer>

            {phone && (
                <div className={`pc-pill${onCover || endOpen ? " hide" : ""}`}>
                    <Face url={lawyer.profile_image_url} name={lawyer.name} />
                    <div className="t"><b>{lawyer.name} 변호사</b>{lawyer.office_name && <span>{lawyer.office_name}</span>}</div>
                    <a href={smsHref(phone, smsBody)} aria-label="문자 보내기"><IcSms /></a>
                    <a className="call" href={telHref(phone)} aria-label={`전화 ${phone}`}><IcTel /></a>
                </div>
            )}

            <div className="pc-dim" onClick={() => setLaw(null)} />
            <div className="pc-sheet" role="dialog" aria-hidden={!law}>
                <div className="grab" />
                {law && (
                    <>
                        <div className="lb">이 글에서 인용한 조문</div>
                        <h3>{law.label}</h3>
                        <p>{law.context}</p>
                        <a className="go" href={law.url} target="_blank" rel="noopener noreferrer">국가법령정보센터에서 원문 보기</a>
                    </>
                )}
                <button className="x" onClick={() => setLaw(null)}>닫기</button>
            </div>

            {toast && <div className="pc-toast">{toast} ✓</div>}
            {/* 구조화 데이터(Article·FAQ·Breadcrumb)는 서버 컴포넌트(page.tsx)에서만 주입 — 중복 방지 */}
        </div>
    );
}
