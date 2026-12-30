import type { Metadata } from "next";
import { Container, Section, Eyebrow, Button, ArrowLink } from "@/components/renewal/primitives";
import Reveal from "@/components/renewal/Reveal";
import CaseStudies from "@/components/renewal/home/CaseStudies";
import PartnerGroups from "@/components/renewal/PartnerGroups";
import { CASES } from "@/data/renewal/cases";
import { PROOF_STATS, PRIMARY_CTA, path, absUrl, ogImage } from "@/data/renewal/site";
import { breadcrumbJsonLd, graph, organizationId } from "@/lib/renewal/schema";
import { renewalRobots } from "../flags";

// 확인된 성과 수치가 없으면 사례를 만들지 않는다(§42).
// 사례의 순서가 바뀌어도 같은 업무 안내로 연결되도록 공개 사례 ID를 사용한다.
const CASE_LINKS = {
    "honam-01": (
        <ArrowLink className="mt-5" href={path("/lawfirm-marketing/law-firm-ads")}>
            법무법인 광고 예산을 지점별로 나누는 법
        </ArrowLink>
    ),
    "seoul-family-02": (
        <ArrowLink className="mt-5" href={path("/lawfirm-marketing/lawyer-ads")}>
            변호사 광고를 첫 상담으로 연결하는 법
        </ArrowLink>
    ),
    "seoul-general-03": (
        <ArrowLink className="mt-5" href={path("/lawfirm-marketing/youtube")}>
            상담 질문으로 유튜브 영상을 기획하는 법
        </ArrowLink>
    ),
};

const URL = absUrl("/work");
const TITLE = "로펌 마케팅 운영 사례 · 고객사 | 메이크디스원";
const DESC =
    "종합 로펌과 가사·상속 법률사무소가 블로그, 홈페이지, 유튜브를 어떻게 운영했는지 사례별로 살펴보고 우리 로펌에 필요한 업무와 월 마케팅 비용을 확인하세요.";

export const metadata: Metadata = {
    title: { absolute: TITLE },
    description: DESC,
    alternates: { canonical: URL },
    robots: renewalRobots(),
    openGraph: { title: TITLE, description: DESC, url: URL, type: "website", locale: "ko_KR", images: [ogImage("work")] },
    twitter: { card: "summary_large_image", title: TITLE, description: DESC },
};

const jsonLd = graph(
    {
        "@type": "CollectionPage",
        "@id": `${URL}#webpage`,
        url: URL,
        name: TITLE,
        description: DESC,
        inLanguage: "ko-KR",
        about: { "@id": organizationId() },
    },
    breadcrumbJsonLd([
        { name: "홈", path: "/" },
        { name: "운영 사례", path: "/work" },
    ])
);

export default function Page() {
    const hasCases = CASES.length > 0;

    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
            />
            <section className="mt-k-masthead" data-page="work">
                <Container>
                    <Reveal>
                        <Eyebrow>Work</Eyebrow>
                    </Reveal>
                    <Reveal index={1}>
                        {/* 홈 CASES 섹션 제목("무엇을 바꿨고…")과 겹치지 않게 이 페이지만의 문장 */}
                        <h1 className="mt-h1 mt-7 max-w-[20ch]">함께한 로펌과 기업.</h1>
                    </Reveal>
                    <Reveal index={2}>
                        <p className="mt-body-lg mt-8 max-w-[620px]">
                            고객사와 운영 사례를 소개합니다. 성과는 고객사가 동의한 범위에서 공개합니다.
                        </p>
                    </Reveal>
                </Container>
            </section>

            {/* 첫 본문 — 검증 가능한 근거: 공표 수치 + 실제 고객(로펌/기업 구분) */}
            <Section dark tight>
                <Container>
                    <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-12 lg:gap-20">
                        <div>
                            <Reveal>
                                <Eyebrow>Selected Clients</Eyebrow>
                            </Reveal>
                            <Reveal index={1}>
                                <div className="mt-k-proof mt-10 flex flex-row lg:flex-col gap-10 lg:gap-8 flex-wrap">
                                    {PROOF_STATS.map((s) => (
                                        <div key={s.label}>
                                            <div className="flex items-baseline gap-0.5">
                                                <span
                                                    className="mt-num text-[clamp(1.8rem,3.4vw,2.6rem)] font-semibold leading-none tracking-tight"
                                                    style={{ color: "var(--mt-bg)" }}
                                                >
                                                    {s.value}
                                                </span>
                                                <span
                                                    className="text-[1rem] font-medium"
                                                    style={{ color: "var(--mt-accent)" }}
                                                >
                                                    {s.suffix}
                                                </span>
                                            </div>
                                            <p className="mt-body mt-3 text-[13px]">{s.label}</p>
                                        </div>
                                    ))}
                                </div>
                            </Reveal>
                        </div>

                        <Reveal index={2}>
                            <PartnerGroups />
                        </Reveal>
                    </div>
                </Container>
            </Section>

            {hasCases ? (
                <>
                    <CaseStudies cases={CASES} caseLinks={CASE_LINKS} showAllLink={false} />
                    <Section dark tight aria-labelledby="work-consult-title">
                        <Container className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
                            <div>
                                <h2 id="work-consult-title" className="mt-h2 text-balance">
                                    어떤 분야의 상담을 늘리고 싶으신가요?
                                </h2>
                                <p className="mt-body mt-5">
                                    주력 사건 분야와 지금 운영 중인 광고나 블로그를 알려주세요.
                                </p>
                            </div>
                            <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-center sm:gap-8">
                                <Button href={path(PRIMARY_CTA.href)}>
                                    {PRIMARY_CTA.label} 신청하기 <span aria-hidden>→</span>
                                </Button>
                                <ArrowLink className="self-center" href={path("/lawfirm-marketing/cost")}>
                                    월 마케팅 비용 계산하기
                                </ArrowLink>
                            </div>
                        </Container>
                    </Section>
                </>
            ) : (
                <Section tight>
                    <Container>
                        <Reveal>
                            <div
                                className="pt-12 max-w-[720px]"
                                style={{ borderTop: "1px solid var(--mt-line)" }}
                            >
                                <p className="mt-en mt-label" style={{ color: "var(--mt-gray)" }}>
                                    Case Studies
                                </p>
                                <h2 className="mt-h2 mt-6">공개 사례는 고객사 동의 범위에서 정리합니다.</h2>
                                <p className="mt-body mt-8 max-w-[620px]">
                                    성과 수치는 고객사의 영업 정보와 맞닿아 있어, 공개 범위를 먼저 합의한
                                    사례부터 순서대로 등록합니다. 지금 확인이 필요하시면 상담에서 공개 가능한
                                    범위의 사례를 직접 보여드립니다.
                                </p>

                                <div className="mt-11 flex flex-col sm:flex-row sm:items-center gap-6 sm:gap-9">
                                    <Button href={path(PRIMARY_CTA.href)}>
                                        {PRIMARY_CTA.label} <span aria-hidden>→</span>
                                    </Button>
                                    <div className="flex flex-wrap gap-x-8 gap-y-3">
                                        <ArrowLink href={path("/lawfirm-marketing")}>운영 방식 보기</ArrowLink>
                                        <ArrowLink href={path("/about")}>팀 보기</ArrowLink>
                                    </div>
                                </div>
                            </div>
                        </Reveal>
                    </Container>
                </Section>
            )}
        </>
    );
}
