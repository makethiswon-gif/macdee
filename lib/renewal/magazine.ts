import { unstable_cache } from "next/cache";
import { createServiceClient } from "@/lib/supabase/server";
import { directory, topicHref, type TopicSlug } from "@/data/renewal/directory";
import { insightLinks } from "@/data/renewal/insight-links";
import { path, SITE_BASE } from "@/data/renewal/site";
import { cleanExcerpt, displayAuthor } from "@/lib/renewal/magazine-display";
import { queryDeadline, readPublished } from "@/lib/renewal/magazine-read";

export interface InsightItem {
    id: string;
    title: string;
    slug: string;
    excerpt: string | null;
    category: string | null;
    cover_image_url: string | null;
    published_at: string | null;
    author: string | null;
    tags: string[] | null;
}

export const INSIGHTS_PAGE_SIZE = 18;

// The archive and service pages share one light, cached catalogue. Read in batches
// so Supabase's response limit never silently hides older published articles.
export const getInsightCatalogue = unstable_cache(async (): Promise<InsightItem[]> => {
    const supabase = createServiceClient();
    const articles: InsightItem[] = [];
    const batchSize = 200;
    for (let offset = 0; ; offset += batchSize) {
        // 읽지 못하면 예외 — unstable_cache 가 예전 목록을 계속 보여 주고(재생성 실패는 캐시하지 않음), 연속 실패 중에는 조회를 쉰다.
        const data = await readPublished<InsightItem[]>("매거진 목록", () => supabase.from("magazines")
            .select("id, title, slug, excerpt, category, cover_image_url, published_at, author, tags")
            .eq("status", "published")
            .order("published_at", { ascending: false, nullsFirst: false })
            .order("created_at", { ascending: false })
            .order("id", { ascending: true })
            .range(offset, offset + batchSize - 1)
            .abortSignal(queryDeadline()));
        // 옛 칼럼의 요약 찌꺼기("\n\t\t…makethis1.com한국에서…")와 옛 제품명 작성자 표기를 표시용으로 정리한다.
        articles.push(...(data || []).map((row) => ({ ...row, excerpt: cleanExcerpt(row.excerpt) || null, author: displayAuthor(row.author) })));
        if (!data || data.length < batchSize) break;
    }
    return articles;
}, ["published-insights-catalogue-v2"], { revalidate: 600, tags: ["magazines"] });

export function insightIndexHref(page = 1, category?: string | null): string {
    const query = new URLSearchParams();
    if (category) query.set("category", category);
    if (page > 1) query.set("page", String(page));
    const suffix = query.toString();
    return path(`/magazine${suffix ? `?${suffix}` : ""}`);
}

export function insightUrl(slug: string): string {
    return `${SITE_BASE}${path(`/magazine/${encodeURIComponent(slug)}`)}`;
}

export function insightAuthor(author: string | null) {
    const name = displayAuthor(author);
    // A byline naming an editorial team or this company is not a person.
    const isOrganization = /에디터|편집|팀|macdee|makethis1|메이크디스원/i.test(name);
    return {
        "@type": isOrganization ? "Organization" : "Person",
        name,
        ...(isOrganization ? { url: `${SITE_BASE}${path("/about")}` } : {}),
    };
}

export function insightJsonLd(value: unknown): string {
    return JSON.stringify(value).replace(/</g, "\\u003c");
}

type Topic = { slug: string; label: string; terms: RegExp; picks?: readonly string[] };
// Match specific work by title and tags. A broad word in an excerpt alone
// is not enough to recommend an article or a professional service.
const serviceTerms: Record<TopicSlug, RegExp> = {
    "lawyer-ads": /변호사\s*광고|변호사\s*온라인\s*홍보|법률사무소\s*광고/gi,
    "law-firm-ads": /법무법인\s*광고|로펌\s*광고|지점별\s*예산|분야별\s*광고/gi,
    cost: /마케팅\s*(비용|가격|견적|예산)|광고\s*(비용|견적|예산|대행료|수수료)|마케팅\s*대행료|광고비\s*(책정|배분|계산)/gi,
    agency: /(마케팅|광고)\s*(업체|회사|대행사)|대행사\s*(비교|선정)/gi,
    opening: /개업\s*변호사|변호사\s*개업|법률사무소\s*개업|신규\s*로펌/gi,
    brand: /퍼스널\s*브랜딩|변호사\s*(프로필|브랜딩)|로펌\s*브랜딩/gi,
    handover: /대행사(를)?\s*(변경|교체|이전|바꿀|바꾸)|계정\s*이관|마케팅\s*인수인계/gi,
    place: /플레이스|지도\s*검색|구글\s*지도|지역\s*검색/gi,
    "naver-ads": /네이버\s*(검색\s*)?광고|파워링크|네이버\s*키워드/gi,
    "google-ads": /구글\s*(검색\s*)?(광고|애즈)|Google\s*Ads/gi,
    "lawfirm-seo": /\bSEO\b|검색\s*최적화|검색\s*노출|검색\s*순위|상위\s*노출|제로클릭/gi,
    geo: /\bGEO\b|\bAEO\b|AI\s*(검색|답변|추천)|AI가\s*(추천|인용)|생성형\s*검색|답변\s*엔진/gi,
    "lawfirm-blog": /블로그|포스팅|법률\s*글|콘텐츠\s*마케팅/gi,
    "blog-recovery": /(유입|방문자|조회수|트래픽|노출)\s*(이\s*|가\s*)?(줄|감소|하락|급감|떨어)|검색\s*누락/gi,
    "case-content": /(승소|성공)\s*사례|판례\s*(해설|콘텐츠)|법률\s*(칼럼|콘텐츠|기고)/gi,
    youtube: /유튜브|쇼츠|법률\s*영상|영상\s*마케팅/gi,
    social: /인스타그램|[스쓰]레드|릴스|SNS\s*(광고|운영|마케팅)/gi,
    "lawfirm-website": /홈페이지|웹사이트|로펌\s*사이트|변호사\s*사이트/gi,
    landing: /랜딩\s*페이지|사건별\s*페이지|업무\s*분야\s*페이지/gi,
    conversion: /전환율|상담\s*전환|수임\s*분석|상담\s*경로|광고\s*성과|상담\s*비용\s*분석|CPA/gi,
    intake: /상담\s*(예약|폼|신청|전화)|응대\s*속도|인테이크|부재중\s*전화/gi,
    professional: /전문직\s*(마케팅|광고|홍보|브랜딩)/gi,
    tax: /(세무사|세무법인)\s*(마케팅|광고|블로그|홍보)/gi,
    labor: /(노무사|노무법인)\s*(마케팅|광고|블로그|홍보)/gi,
    patent: /(변리사|특허사무소|특허법인)\s*(마케팅|광고|블로그|홍보)/gi,
    accounting: /(회계사|회계법인)\s*(마케팅|광고|블로그|홍보)/gi,
    scrivener: /법무사\s*(마케팅|광고|블로그|홍보)/gi,
};
const TOPICS: Topic[] = [
    { slug: "lawfirm-marketing", label: "법무법인 통합 마케팅", terms: /법무법인\s*마케팅|로펌\s*마케팅|변호사\s*마케팅|법률\s*마케팅|브랜딩|마케팅\s*전략/gi },
    ...directory.map(item => ({
        slug: topicHref(item).slice(1), label: item.name, terms: serviceTerms[item.slug],
        picks: insightLinks[item.slug],
    })),
];

function topicScore(item: Pick<InsightItem, "title" | "tags" | "excerpt">, topic: Topic) {
    const occurrences = (value: string) => Math.min((value.match(topic.terms) || []).length, 3);
    return occurrences(item.title) * 6 + occurrences((item.tags || []).join(" ")) * 3
        + occurrences(item.excerpt || "");
}

// Reviewed introduction → blog outcomes → consultation conversion. These existing
// articles explain buying decisions without relying on expired pricing or forecasts.
const MARKETING_STARTER_SLUGS = ["125402348", "26243995", "13069827"];

type ArticleTopic = Pick<InsightItem, "slug" | "title" | "tags" | "excerpt">;

// 양쪽에서 같은 매칭 규칙을 쓴다. 편집자가 짝지은 글을 우선하고 나머지는 주제 점수순.
function matchedTopics(item: ArticleTopic) {
    return TOPICS.filter(topic => topic.slug !== "lawfirm-marketing")
        .map(topic => ({ topic, score: topicScore(item, topic), selected: !!topic.picks?.includes(item.slug) }))
        .filter(row => row.selected || row.score >= 3)
        .sort((a, b) => Number(b.selected) - Number(a.selected) || b.score - a.score)
        .slice(0, 2);
}

export async function getRelatedInsights(serviceSlug: string, limit = 3): Promise<InsightItem[]> {
    const topic = TOPICS.find((entry) => entry.slug === serviceSlug);
    if (!topic) return [];
    try {
        const catalogue = await getInsightCatalogue();
        const hub = serviceSlug === "lawfirm-marketing";
        const picks = hub ? MARKETING_STARTER_SLUGS : topic.picks ?? [];
        const featured = picks.flatMap(slug => catalogue.filter(item => item.slug === slug));
        if (featured.length >= limit) return featured.slice(0, limit);
        const ranked = catalogue
            .filter(item => !picks.includes(item.slug))
            .map(item => ({ item, score: topicScore(item, topic) }))
            .filter(({ item, score }) => score >= 3 && (hub || matchedTopics(item).some(row => row.topic === topic)))
            .sort((a, b) => b.score - a.score)
            .map(({ item }) => item);
        return [...featured, ...ranked].slice(0, limit);
    } catch {
        return [];
    }
}

export function getInsightServices(item: ArticleTopic) {
    return matchedTopics(item).map(({ topic }) => ({ href: path(`/${topic.slug}`), label: topic.label }));
}

// 카테고리 최신 글만 반복하지 않고, 같은 업무를 다루는 글을 먼저 보여준다.
export function relatedReading(item: ArticleTopic & Pick<InsightItem, "id" | "category">, catalogue: InsightItem[]) {
    const subjects = new Set(matchedTopics(item).map(row => row.topic.slug));
    return catalogue
        .filter(other => other.id !== item.id && other.slug !== item.slug)
        .map(other => ({
            other,
            shared: matchedTopics(other).filter(row => subjects.has(row.topic.slug)).length,
            sameCategory: Number(other.category === item.category),
        }))
        .sort((a, b) => b.shared - a.shared || b.sameCategory - a.sameCategory)
        .slice(0, 3)
        .map(row => row.other);
}
