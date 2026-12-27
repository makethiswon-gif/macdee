import type { Metadata } from "next";
import ServiceDirectory from "@/components/renewal/ServiceDirectory";
import { directory, topicHref, HUB } from "@/data/renewal/directory";
import { Container, Section, SectionHeader, Eyebrow, Button } from "@/components/renewal/primitives";
import Reveal from "@/components/renewal/Reveal";
import { SYSTEM_STEPS, PRIMARY_CTA, path, absUrl, ogImage } from "@/data/renewal/site";
import { breadcrumbJsonLd, graph, organizationId } from "@/lib/renewal/schema";
import { renewalRobots } from "../flags";
import RelatedInsights from "@/components/renewal/RelatedInsights";

const URL = absUrl(HUB);
const TITLE = "변호사·전문직 마케팅 업무분야 | 메이크디스원";
const DESC = "변호사 광고와 법무법인 광고부터 세무사·노무사·변리사·회계사·법무사 마케팅까지, 필요한 업무를 찾아보세요. 분야별 점검표와 월 예상 비용 계산기를 제공합니다.";

export const metadata: Metadata = {
    title: { absolute: TITLE },
    description: DESC,
    alternates: { canonical: URL },
    keywords: null,
    robots: renewalRobots(),
    openGraph: { title: TITLE, description: DESC, url: URL, type: "website", locale: "ko_KR", images: [{ ...ogImage("lawfirm-marketing"), alt: TITLE }] },
    twitter: { card: "summary_large_image", title: TITLE, description: DESC, images: [ogImage("lawfirm-marketing").url] },
};

const jsonLd = graph(
    {
        "@type": "CollectionPage",
        "@id": `${URL}#webpage`,
        url: URL,
        name: TITLE,
        description: DESC,
        inLanguage: "ko-KR",
        publisher: { "@id": organizationId() },
        mainEntity: { "@id": `${URL}#services` },
        isPartOf: { "@id": `${absUrl("/")}#website` },
    },
    {
        "@type": "ItemList",
        "@id": `${URL}#services`,
        numberOfItems: directory.length,
        itemListElement: directory.map((s, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: s.name,
            url: absUrl(topicHref(s)),
        })),
    },
    breadcrumbJsonLd([
        { name: "홈", path: "/" },
        { name: "마케팅 업무분야", path: HUB },
    ])
);

const CONTENT_OUTPUTS = [
    "홈페이지 사례 소개",
    "블로그",
    "자주 묻는 질문",
    "검색용 콘텐츠",
    "AI 검색용 콘텐츠",
    "숏폼 영상",
    "광고 소재",
];

/* ── 데이터 비교 ── */
const GENERIC_REPORT = ["노출", "클릭", "클릭 비율", "클릭 1회당 비용", "방문자"];
const OUR_CHAIN = ["광고비", "문의", "상담", "유효상담", "방문", "수임", "수임매출"];

/* ── AI 자동화 (내부 운영) ── */
const AI_OPS = [
    "광고 데이터 분석",
    "키워드 분석",
    "콘텐츠 초안",
    "상담 질문 분류",
    "검색용 제목·설명",
    "관련 글 연결",
    "AI 검색 현황 확인",
    "경쟁사 모니터링",
    "월간 보고서",
    "광고 최적화 제안",
];

/* ── Client Portal 로드맵 (구상 중 — 확정 서비스 아님) ── */
const PORTAL_MENU = ["운영 현황", "광고", "문의", "콘텐츠", "승인", "검색", "AI 검색", "보고서", "사건"];

export default function Page() {
    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
            />

            <ServiceDirectory />

            {/* ── 콘텐츠 확장 구조 — 하나의 사건이 일곱 개의 자산이 된다 ── */}
            <Section tight>
                <Container>
                    <SectionHeader
                        eyebrow="Content System"
                        serif
                        title="사건 하나로, 여러 콘텐츠를."
                        lead="실제 사건과 질문으로 여러 콘텐츠를 기획합니다."
                    />

                    <Reveal variant="fade">
                        <div className="mt-12 grid grid-cols-1 lg:grid-cols-[240px_56px_1fr] gap-y-6 items-center">
                            <div
                                className="px-6 py-7 text-center rounded-[2px]"
                                style={{ border: "1px solid var(--mt-accent)", background: "var(--mt-surface)" }}
                            >
                                <p className="mt-en text-[10.5px] font-medium mb-2" style={{ color: "var(--mt-accent)" }}>
                                    Source
                                </p>
                                <p className="text-[15px] font-semibold" style={{ color: "var(--mt-ink)" }}>
                                    실제 사건 하나
                                </p>
                            </div>

                            {/* 파란 실 — 하나에서 일곱으로 (데스크톱) */}
                            <div className="hidden lg:block h-full" aria-hidden="true">
                                <svg className="mt-team-lines w-full h-full" viewBox="0 0 56 100" preserveAspectRatio="none">
                                    {CONTENT_OUTPUTS.map((_, i) => {
                                        const y = 8 + i * (84 / 6);
                                        return (
                                            <path
                                                key={i}
                                                d={`M 0 50 C 28 50, 28 ${y}, 56 ${y}`}
                                                fill="none"
                                                stroke="var(--mt-accent)"
                                                strokeWidth="1"
                                                vectorEffect="non-scaling-stroke"
                                                pathLength={1}
                                                opacity="0.55"
                                            />
                                        );
                                    })}
                                </svg>
                            </div>

                            <ul className="flex flex-wrap lg:flex-col gap-2">
                                {CONTENT_OUTPUTS.map((o, i) => (
                                    <Reveal key={o} as="li" index={i} stagger={70}>
                                        <span
                                            className="inline-block px-3.5 py-[7px] text-[13px] rounded-[2px]"
                                            style={{
                                                border: "1px solid var(--mt-line)",
                                                background: "var(--mt-surface)",
                                                color: "var(--mt-charcoal)",
                                            }}
                                        >
                                            {o}
                                        </span>
                                    </Reveal>
                                ))}
                            </ul>
                        </div>
                    </Reveal>
                </Container>
            </Section>

            {/* ── 데이터 차별화 — 어디까지 연결하는가 ── */}
            <Section dark tight>
                <Container>
                    <SectionHeader
                        eyebrow="Data & Conversion"
                        serif
                        title="광고 성과를 상담·수임과 연결합니다."
                    />

                    <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-5 md:gap-6">
                        <Reveal>
                            <div className="h-full px-7 py-9" style={{ border: "1px solid var(--mt-line)" }}>
                                <p className="mt-en mt-label" style={{ color: "var(--mt-gray)" }}>
                                    노출·클릭 지표
                                </p>
                                <div className="mt-6 flex flex-wrap items-center gap-x-2.5 gap-y-2 text-[14px]">
                                    {GENERIC_REPORT.map((g, i) => (
                                        <span key={g} className="flex items-center gap-2.5" style={{ color: "var(--mt-gray)" }}>
                                            {i > 0 && <span aria-hidden>→</span>}
                                            {g}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        </Reveal>

                        <Reveal index={1}>
                            <div className="h-full px-7 py-9" style={{ border: "1px solid var(--mt-accent)" }}>
                                <p className="mt-en mt-label" style={{ color: "var(--mt-accent)" }}>
                                    MAKETHIS1
                                </p>
                                <div className="mt-6 flex flex-wrap items-center gap-x-2.5 gap-y-2 text-[14px] font-medium">
                                    {OUR_CHAIN.map((c, i) => (
                                        <span key={c} className="flex items-center gap-2.5" style={{ color: "var(--mt-bg)" }}>
                                            {i > 0 && (
                                                <span aria-hidden style={{ color: "var(--mt-accent)" }}>
                                                    →
                                                </span>
                                            )}
                                            {c}
                                        </span>
                                    ))}
                                </div>
                                <p className="mt-5 text-[13px]" style={{ color: "var(--mt-gray)" }}>
                                    수임과 매출은 로펌이 제공한 범위 안에서 연결합니다.
                                </p>
                            </div>
                        </Reveal>
                    </div>
                </Container>
            </Section>

            {/* ── 운영 시스템 — 홈 여정과 같은 6단계 ── */}
            <Section id="system">
                <Container>
                    <SectionHeader
                        eyebrow="Our System"
                        serif
                        title="이렇게 운영합니다."
                    />
                    <ol className="mt-14">
                        {SYSTEM_STEPS.map((s, i) => (
                            <Reveal key={s.no} as="li" index={i % 3}>
                                <div
                                    className="mt-k-process grid grid-cols-1 md:grid-cols-[72px_260px_1fr] gap-x-8 gap-y-3 py-8"
                                    style={{ borderTop: "1px solid var(--mt-line)" }}
                                >
                                    <span className="mt-en mt-num text-[12px] font-medium pt-1" style={{ color: "var(--mt-accent)" }}>
                                        {s.no}
                                    </span>
                                    <div>
                                        <p className="mt-en mt-label mb-3" style={{ color: "var(--mt-gray)" }}>
                                            {s.en}
                                        </p>
                                        <h3 className="mt-h3">{s.title}</h3>
                                    </div>
                                    <p className="mt-body max-w-[520px]">{s.desc}</p>
                                </div>
                            </Reveal>
                        ))}
                    </ol>
                    <div style={{ borderTop: "1px solid var(--mt-line)" }} />
                </Container>
            </Section>

            {/* ── AI 원칙 ── */}
            <Section tight>
                <Container>
                    <div className="grid grid-cols-1 lg:grid-cols-[380px_1fr] gap-12 lg:gap-20">
                        <div>
                            <Reveal>
                                <Eyebrow>Automation</Eyebrow>
                            </Reveal>
                            <Reveal index={1}>
                                <h2 className="mt-serif mt-h2 mt-6">
                                    반복 작업은 AI로,
                                    <br />
                                    판단은 사람이.
                                </h2>
                            </Reveal>
                            <Reveal index={2}>
                                <p className="mt-body mt-6 max-w-[420px]">
                                    AI로 분석과 초안 작업을 돕고, 사람이 확인합니다.
                                </p>
                            </Reveal>
                        </div>

                        <Reveal index={1}>
                            <div>
                                <p className="mt-en mt-label mb-5" style={{ color: "var(--mt-gray)" }}>
                                    내부에서 자동화하는 일
                                </p>
                                <ul className="flex flex-wrap gap-2">
                                    {AI_OPS.map((op) => (
                                        <li
                                            key={op}
                                            className="px-3 py-[6px] text-[12.5px] rounded-[2px]"
                                            style={{ border: "1px solid var(--mt-line)", color: "var(--mt-gray)" }}
                                        >
                                            {op}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </Reveal>
                    </div>
                </Container>
            </Section>

            {/* ── Client Portal — 로드맵 (확정 서비스 아님) ── */}
            <Section tight>
                <Container>
                    <Reveal>
                        <div
                            className="px-7 py-9 md:px-10 md:py-11 rounded-[2px]"
                            style={{ background: "var(--mt-surface)", border: "1px solid var(--mt-line)" }}
                        >
                            <div className="flex flex-wrap items-center gap-3">
                                <Eyebrow>Client Portal</Eyebrow>
                                <span
                                    className="mt-en text-[10.5px] font-medium px-2 pt-[4px] pb-[3px] rounded-[2px]"
                                    style={{ border: "1px solid var(--mt-line-strong)", color: "var(--mt-gray)" }}
                                >
                                    자료 공유 · 확장 계획
                                </span>
                            </div>
                            <h2 className="mt-h3 mt-5">현장의 기록을, 광고 전략으로.</h2>
                            <p className="mt-body mt-4 max-w-[64ch] text-[14px]">
                                통합 상품에는 상담 내역·승소사례를 간단히 올리는 자료 공유가 포함됩니다.
                                월 1회 모아서 전달해도 됩니다. 메이크디스원은 이를 광고와 콘텐츠 전략에 반영합니다.
                            </p>
                            <p className="mt-body mt-4 max-w-[64ch] text-[14px]">
                                광고비·상담·수임·콘텐츠를 한 화면에서 확인하고 승인하는 통합 화면 확장은 구상 중이며, 아직 제공되지 않습니다.
                            </p>
                            <ul className="mt-6 flex flex-wrap gap-2" aria-label="구상 중인 포털 메뉴">
                                {PORTAL_MENU.map((m) => (
                                    <li
                                        key={m}
                                        className="mt-en text-[10px] font-medium px-2.5 pt-[5px] pb-[4px] rounded-[2px]"
                                        style={{ border: "1px solid var(--mt-line)", color: "var(--mt-gray)" }}
                                    >
                                        {m}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </Reveal>
                </Container>
            </Section>

            <RelatedInsights serviceSlug="lawfirm-marketing" />

            {/* ── Future Ready ── */}
            <Section dark tight>
                <Container>
                    <Reveal>
                        <Eyebrow>Future Ready</Eyebrow>
                    </Reveal>
                    <Reveal index={1}>
                        <h2 className="mt-serif mt-h2 mt-6 max-w-[24ch]">
                            새로운 광고도,
                            <br />
                            같은 팀에서.
                        </h2>
                    </Reveal>
                    <Reveal index={2}>
                        <p className="mt-body mt-6 max-w-[560px]">
                            지금은 네이버·구글·유튜브를 중심으로 운영합니다.
                            ChatGPT 등 새 광고는 법률 광고 허용 여부를 확인한 뒤 검토합니다.
                        </p>
                    </Reveal>

                    <Reveal index={3}>
                        <div className="mt-12">
                            <Button href={path(PRIMARY_CTA.href)} variant="outline">
                                {PRIMARY_CTA.label} <span aria-hidden>→</span>
                            </Button>
                        </div>
                    </Reveal>
                </Container>
            </Section>
        </>
    );
}
