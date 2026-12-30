import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, ArrowRight, Plus } from "lucide-react";
import { directory, guides, HUB, topicHref } from "@/data/renewal/directory";
import { guideCopy } from "@/data/renewal/guide-copy";
import { absUrl, path, ogImage, COMPANY } from "@/data/renewal/site";
import { breadcrumbJsonLd, graph, organizationId } from "@/lib/renewal/schema";
import { PracticeEvidence, PracticeNav, PracticeNote, PracticeRequest } from "@/components/renewal/Practice";
import { practiceNotes } from "@/data/renewal/practice-notes";
import RelatedInsights from "@/components/renewal/RelatedInsights";
import MonthlyEstimate from "@/components/renewal/MonthlyEstimate";
import s from "@/components/renewal/guide.module.css";

export const revalidate = 600;
type Props = { params: Promise<{slug: string}> };
export const dynamicParams = false;
export function generateStaticParams() {
    return guides.map(({ slug }) => ({ slug }));
}
async function lookup(params: Props["params"]) {
    const {slug} = await params;
    const topic = guides.find(g => g.slug === slug);
    if (!topic) notFound();
    const guide = guideCopy[topic.slug];
    return { topic, guide, url: absUrl(topicHref(topic)), title: guide.title + " | 메이크디스원" };
}
export async function generateMetadata({params}: Props): Promise<Metadata> {
    const {topic, guide, url, title} = await lookup(params);
    const image = { ...ogImage(topic.slug), alt: title };
    return {
        title: {absolute: title}, description: guide.description, keywords: null,
        alternates: {canonical: url},
        openGraph: {title, description: guide.description, url, type: "website", siteName: COMPANY.brand, locale: "ko_KR", images:[image]},
        twitter: {card: "summary_large_image", title, description: guide.description, images: [image.url]},
    };
}

export default async function Page({params}: Props) {
    const {topic, guide, url, title} = await lookup(params);
    const links = guide.related.map(slug => directory.find(i => i.slug === slug)!);
    const ad = topic.slug === "lawyer-ads" || topic.slug === "law-firm-ads";
    const faq = [...guide.faq, ...practiceNotes[topic.slug].faq];
    const data = graph({
        "@type": "WebPage", "@id": url + "#webpage", name: title, url, description: guide.description,
        inLanguage: "ko-KR", isPartOf: { "@id": absUrl(HUB) + "#webpage" }, mainEntity: { "@id": url + "#service" },
    }, {
        "@type": "Service", "@id": url + "#service", name: topic.name, url,
        description: guide.description, serviceType: topic.name, provider: { "@id": organizationId(), "@type": "Organization", name: COMPANY.brand, legalName: COMPANY.legalName, url: COMPANY.site },
    }, {
        "@type": "FAQPage", "@id": url + "#faq",
        mainEntity: faq.map(([name, text]) => ({ "@type": "Question", name, acceptedAnswer: { "@type": "Answer", text } })),
    }, breadcrumbJsonLd([{name:"홈",path:"/"},{name:"마케팅 업무분야", path:HUB},{name:topic.name,path:topicHref(topic)}]));
    return <article className={s.guide}>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}/>
        <div className={s.head}>
            <div className={s.wrap}>
                <nav aria-label="현재 위치"><Link href={path(HUB)}><ArrowLeft size={17}/> 업무분야 전체</Link><span>/</span>{topic.category}</nav>
                <h1>{topic.name}</h1>
                <p>{guide.intro}</p>
                <div className={s.buttons}>
                    <Link href={path("#request")}>마케팅 상담 <ArrowUpRight size={19}/></Link>
                    <Link href={path("#scope")}>업무 예시 보기 ↓</Link>
                </div>
            </div>
        </div>
        <PracticeNav />
        {topic.slug === "cost" && <div className={s.wrap}><MonthlyEstimate /></div>}
        <PracticeNote slug={topic.slug} />
        <div className={s.wrap}>
            <section className={s.story} id="scope">
                <div><span className={s.caption}>업무 예시</span><h2>{guide.example}</h2></div>
                <ol>{guide.rows.map(([label,text],i) => <li key={label}>
                    <span aria-hidden>0{i+1}</span><div><h3>{label}</h3><p>{text}</p></div>
                </li>)}</ol>
            </section>
            <section className={s.notes}>
                <div><h2>상담 전에</h2><p>{guide.action}</p></div>
                <div><h2>운영 후에</h2><p>{guide.metrics}</p></div>
            </section>
        </div>
        <PracticeEvidence slug={topic.slug} />
        <div className={s.wrap}>
            <section className={s.story} id="faq">
                <div><span className={s.caption}>FAQ</span><h2>자주 묻는 질문</h2></div>
                <div>
                    {faq.map(([q,a],i) => <details key={q} open={i===0}>
                        <summary>{q}<Plus size={20} aria-hidden/></summary><p>{a}</p>
                    </details>)}
                    {ad && <div className={s.refs}>
                        <Link href={path(HUB+"/cost")}>월 광고 비용 계산하기 →</Link>
                        <a href="https://www.law.go.kr/lsLinkCommonInfo.do?lsJoLnkSeq=1031412321" target="_blank" rel="noopener noreferrer">변호사법 제23조 확인 <ArrowUpRight size={16}/></a>
                    </div>}
                </div>
            </section>
            <section className={s.more}><h2>함께 살펴볼 업무</h2><div>
                {links.map(t=><Link key={t.slug} href={path(topicHref(t))}>{t.name}<ArrowUpRight size={21}/></Link>)}
            </div></section>
        </div>
        <RelatedInsights serviceSlug={topicHref(topic).slice(1)} />
        <PracticeRequest slug={topic.slug}/>
        <div className={s.bottom}><div className={s.wrap}>
            <Link href={path(HUB)}><ArrowLeft size={19}/> 전체 업무 보기</Link>
            <Link href={path("#request")}>마케팅 상담 신청 <ArrowRight size={23}/></Link>
        </div></div>
    </article>;
}
