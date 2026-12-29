import { STANDARD_OFFER, GROWTH_OFFER } from "./upgrade";

// MAKETHIS1 리뉴얼 — 사이트 공통 데이터
//
// 여기 들어간 사실은 전부 검증 가능한 것이어야 한다(§42).
// 팀 6명·파트너 17곳·업력 수치는 현재 /makethisone 정적 페이지에서 이미 대외
// 공표 중인 값을 그대로 가져온 것이다. 새 수치를 만들지 않는다.

/* ═══════════════ 경로 ═══════════════
   데모 기간에는 /renewal 접두어가 붙는다. 교체 시 DEMO_BASE만 ""로 바꾸면
   전 페이지 링크가 최종 URL로 정렬된다. */

// string 명시 — 리터럴 타입으로 좁혀지면 "교체 후인가(=== '')" 비교가
// 타입 에러가 된다(매거진 상세의 조회수 가드가 이 비교를 쓴다).
export const DEMO_BASE: string = "";

export function path(p: string): string {
    if (p.startsWith("http") || p.startsWith("#")) return p;

    // 기존 /diagnose는 맥디 제품이다. 마케팅 CTA·query·anchor만 /consult로 승격한다.
    if (DEMO_BASE === "") p = p.replace(/^\/diagnose(?=[?#/]|$)/, "/consult");

    // "/#system" 처럼 앵커가 붙은 경로도 데모 베이스를 타야 한다
    const hash = p.indexOf("#");
    const base = hash === -1 ? p : p.slice(0, hash);
    const frag = hash === -1 ? "" : p.slice(hash);

    // 라이브 페이지(약관 등)는 데모에서도 실제 URL을 그대로 쓴다
    if (LIVE_PATHS.some((l) => base === l || base.startsWith(l + "/"))) return base + frag;

    // 교체 후(DEMO_BASE="")에는 path("/") 가 빈 문자열이 된다.
    // href="" 는 현재 페이지를 가리키므로 "/" 로 보정한다.
    return `${DEMO_BASE}${base === "/" ? (DEMO_BASE ? "" : "/") : base}${frag}` || "/";
}

/* ═══════════════ canonical / OG 절대 URL ═══════════════
   메타데이터의 canonical·og:url 은 전부 이 함수를 거친다.
   데모 기간에는 /renewal 이 붙은 자기 URL, 교체 후에는 최종 URL 이 된다 —
   교체 작업이 "DEMO_BASE 를 '' 로 바꾼다" 하나로 정리되도록.
   (매거진은 예외 — 라이브 카운터파트가 있어 항상 최종 URL 을 하드코딩한다.) */

export const SITE_BASE = "https://www.makethis1.com";

export function absUrl(p: string): string {
    const rel = path(p);
    return `${SITE_BASE}${rel === "/" ? "" : rel}`;
}

/** 공용 OG 이미지 — app/renewal/og.png 라우트가 코드로 그린다.
    파일 컨벤션(opengraph-image)을 쓰지 않는 이유는 그 라우트 주석 참고.
    매거진 상세처럼 자체 커버가 있는 페이지는 이걸 쓰지 않는다. */
/** 페이지별 공유 이미지. page 는 app/renewal/og.png/route.tsx 의 OG_COPY 키. 없으면 공용 문구. */
export function ogImage(page?: string) {
    return {
        url: `${absUrl("/og.png")}${page ? `?p=${encodeURIComponent(page)}` : ""}`,
        width: 1200,
        height: 630,
        alt: "MAKETHIS1 — 로펌 마케팅 통합 운영",
    };
}

// 데모 안에서도 실제 URL 을 그대로 써야 하는 라이브 페이지.
//
// ⚠️ /diagnose 를 여기 넣지 말 것.
//    /diagnose 는 "블로그 URL 넣으면 AI가 1분 만에 무료 진단" 하는 맥디 제품 화면이다.
//    리뉴얼의 "마케팅 진단 요청"과는 전혀 다른 경험이라 톤이 무너진다.
//    리뉴얼 CTA 는 /renewal/diagnose (로펌 마케팅 구조 진단) 로 간다.
//
// /magazine 은 리스킨(/renewal/magazine)이 생기면서 여기서 빠졌다.
// 데모 내비게이션은 이제 데모 매거진으로 간다. URL 자체는 교체 때까지 불변이다.
const LIVE_PATHS = ["/terms", "/refund", "/login"];

/* ═══════════════ 네비게이션 ═══════════════ */

export interface NavChild {
    label: string;
    href: string;
    desc: string;
}

export interface NavItem {
    label: string;
    href: string;
    children?: NavChild[];
}

export const NAV: NavItem[] = [
    {
        label: "업무분야",
        href: "/lawfirm-marketing",
        children: [
            { label: "업무분야 전체", href: "/lawfirm-marketing", desc: "업종과 업무별로 찾기" },
            { label: "변호사 광고", href: "/lawfirm-marketing/lawyer-ads", desc: "개인 브랜딩 · 첫 상담" },
            { label: "법무법인 광고", href: "/lawfirm-marketing/law-firm-ads", desc: "분야별 · 지점별 광고 운영" },
            { label: "네이버 광고", href: "/naver-ads", desc: "파워링크 · 검색어별 비용" },
            { label: "구글 광고", href: "/lawfirm-marketing/google-ads", desc: "Google Ads · 기업 자문 문의" },
            { label: "검색 노출", href: "/lawfirm-seo", desc: "홈페이지와 글을 검색에 맞게" },
            { label: "AI 검색", href: "/geo", desc: "AI가 읽는 로펌 정보 정리" },
            { label: "블로그·콘텐츠", href: "/lawfirm-blog", desc: "사례 · 판례 · 법률 정보" },
            { label: "홈페이지", href: "/lawfirm-website", desc: "제작 · 개편 · 관리" },
            { label: "상담·수임 분석", href: "/conversion", desc: "상담이 들어온 경로와 비용" },
        ],
    },
    { label: "운영 방식", href: "/#system" },
    { label: "사례", href: "/work" },
    // 가격 공개는 이 사이트의 핵심 전환 자산 — 헤더에서 바로 도달하게 한다
    { label: "비용", href: "/#plans" },
    { label: "매거진", href: "/magazine" },
    { label: "팀 소개", href: "/about" },
];

export const PRIMARY_CTA = { label: "마케팅 상담", href: "/diagnose" }; // path() 가 /renewal/diagnose 로 바꾼다

/* ═══════════════ HERO 채널 ═══════════════ */

export const HERO_CHANNELS = [
    "NAVER",
    "GOOGLE",
    "CHATGPT",
    "YOUTUBE",
    "SEO",
    "GEO",
    "CONTENT",
    "WEB",
];

/* ═══════════════ SECTION 02 — 흩어진 대행사 ═══════════════ */

export const SCATTERED_AGENCIES = [
    { channel: "NAVER ADS", agency: "Agency A" },
    { channel: "BLOG", agency: "Agency B" },
    { channel: "WEBSITE", agency: "Agency C" },
    { channel: "SEO", agency: "Agency D" },
    { channel: "VIDEO", agency: "Agency E" },
    { channel: "GOOGLE ADS", agency: "Agency F" },
];

/* ═══════════════ SECTION 03 — 마케팅 시스템 ═══════════════ */

export interface SystemStep {
    no: string;
    en: string;
    title: string;
    desc: string;
    tags: string[];
}

export const SYSTEM_STEPS: SystemStep[] = [
    {
        no: "01",
        en: "DISCOVERY",
        title: "발견됩니다.",
        desc: "고객이 필요한 순간, 로펌이 검색되고 발견되도록 만듭니다.",
        tags: ["NAVER", "GOOGLE", "CHATGPT", "GEMINI", "NAVER AI SEARCH", "YOUTUBE"],
    },
    {
        no: "02",
        en: "ACQUISITION",
        title: "고객을 데려옵니다.",
        desc: "유료 광고로 즉시 고객 접점을 만듭니다. 새로운 AI 광고 채널이 법률서비스를 허용하는 시점부터 같은 시스템 안으로 편입합니다.",
        tags: ["NAVER POWERLINK", "GOOGLE ADS", "YOUTUBE ADS", "PERFORMANCE", "RETARGETING"],
    },
    {
        no: "03",
        en: "TRUST",
        title: "선임할 이유를 만듭니다.",
        desc: "찾아온 사람이 왜 이 로펌이어야 하는지 스스로 납득하게 만드는 근거를 쌓습니다.",
        tags: ["BLOG", "WEBSITE", "CASE STUDY", "LEGAL CONTENT", "VIDEO", "FAQ", "BRANDING"],
    },
    {
        no: "04",
        en: "CONVERSION",
        title: "방문자를 상담으로 바꿉니다.",
        desc: "들어온 트래픽이 어디에서 이탈하는지 찾아내고, 상담까지 가는 경로를 다시 설계합니다.",
        tags: ["LANDING PAGE", "PHONE", "KAKAO", "FORM", "UX", "CRO"],
    },
    {
        no: "05",
        en: "REVENUE",
        title: "클릭이 아니라 사건을 봅니다.",
        desc: "노출과 클릭이 아니라, 실제로 상담이 잡히고 사건이 들어왔는지를 성과로 봅니다.",
        tags: ["LEAD", "QUALIFIED LEAD", "CONSULTATION", "CASE", "CPA", "ROAS"],
    },
    {
        no: "06",
        en: "OPTIMIZATION",
        title: "데이터가 다시 전략이 됩니다.",
        desc: "성과 데이터를 광고·콘텐츠·검색 전략·랜딩페이지·예산에 되돌려 계속 고쳐 나갑니다.",
        tags: ["ANALYTICS", "BUDGET", "KEYWORD", "CONTENT PLAN", "A/B TEST"],
    },
];

/* ═══════════════ SECTION 04 — 채널 그리드 ═══════════════ */

export interface ChannelCategory {
    key: string;
    en: string;
    title: string;
    desc: string;
    items: string[];
    href: string;
}

export const CHANNELS: ChannelCategory[] = [
    {
        key: "paid",
        en: "PAID MEDIA",
        title: "오늘 고객을 확보합니다.",
        desc: "검색량이나 클릭수가 아니라 실제 상담 성과를 기준으로 광고 예산을 조정합니다.",
        items: [
            "NAVER Powerlink",
            "NAVER Ads",
            "Google Ads",
            "YouTube Ads",
            "Retargeting",
            "Performance Campaign",
        ],
        href: "/naver-ads",
    },
    {
        key: "search",
        en: "SEARCH",
        title: "검색할 때 발견되게 만듭니다.",
        desc: "광고를 끄면 사라지는 노출이 아니라, 남는 검색 자산을 만듭니다.",
        items: [
            "NAVER SEO",
            "Google SEO",
            "Technical SEO",
            "Local SEO",
            "Content Cluster",
            "Internal Linking",
            "Site Architecture",
        ],
        href: "/lawfirm-seo",
    },
    {
        key: "ai",
        en: "AI SEARCH",
        title: "AI가 로펌을 이해할 수 있는 구조를 만듭니다.",
        desc: "AI가 로펌의 전문성과 정보를 이해하고 발견하기 쉬운 구조를 설계합니다.",
        items: [
            "로펌 정보 일관성",
            "사건·인물·분야 정보 구조",
            "질문형 콘텐츠와 FAQ",
            "AI 답변 언급 모니터링",
            "검색환경 변화 대응",
        ],
        href: "/geo",
    },
    {
        key: "content",
        en: "CONTENT",
        title: "경험을 검색 자산으로 만듭니다.",
        desc: "몇 건을 썼는지가 아니라, 어떤 검색 의도를 해결하고 어디로 연결되는지를 봅니다.",
        items: [
            "NAVER Blog",
            "Case Content",
            "Legal Column",
            "FAQ",
            "Legal Guide",
            "Video",
            "Short Form",
        ],
        href: "/lawfirm-blog",
    },
    {
        key: "website",
        en: "WEBSITE",
        title: "홈페이지를 영업사원으로 만듭니다.",
        desc: "보기 좋은 홈페이지가 아니라, 상담 전화가 오는 홈페이지를 만듭니다.",
        items: [
            "Website Design",
            "Landing Page",
            "Mobile UX",
            "SEO Structure",
            "GEO Structure",
            "CRO",
            "Content Management",
        ],
        href: "/lawfirm-website",
    },
];

/* ═══════════════ 홈 개편 — "필요한 전부, 한 팀" (대표 지시 2026-08-29) ═══════════════
   계약서·조항 은유는 폐기했다. 사용자 노출 문구에 계약/별지/서명/직인을 쓰지 않는다.
   ⚠️ §42 — 확정된 것과 조건부인 것을 badge 로 구분한다.
      조건부 품목을 배지 없이 쓰면 확정 서비스처럼 읽힌다. */

/* ── HERO ── */

export const HERO_OVERLINE = "LAW FIRM MARKETING, MADE SIMPLE.";

export const HERO_BODY =
    "법무법인·법률사무소를 위한 통합 마케팅. 광고부터 상담 분석까지 맡습니다.";

// 기존 취소선 질문 5줄을 한 줄 Before→After 로 압축했다.
export const HERO_BEFORE = ["광고대행사", "블로그 업체", "제작사", "SEO 업체"];

// 히어로 우측 카드 — "메이크디스원이 맡는 일"
export const HERO_CARD_TITLE = "메이크디스원이 맡는 일";
export const HERO_CARD_FOOT = "한 팀에서 함께 운영합니다.";

/* ── 의뢰인 여정 3단계 ── */

export interface JourneyStep {
    no: string;
    title: string;
    desc: string;
    labels: string[];
}

// 카피 확정: 대표 수정본 2026-08-29 (2차).
export const JOURNEY: JourneyStep[] = [
    {
        no: "01",
        title: "검색에서 만나고",
        desc: "광고와 검색 결과에 로펌을 알립니다.",
        labels: ["네이버", "구글", "AI 검색"],
    },
    {
        no: "02",
        title: "경험을 확인하고",
        desc: "사건 사례와 변호사 소개로 신뢰를 쌓습니다.",
        labels: ["콘텐츠", "홈페이지"],
    },
    {
        no: "03",
        title: "상담으로 이어지도록",
        desc: "문의하기 쉽게 만들고, 상담이 온 경로를 확인합니다.",
        labels: ["상담 경로", "데이터 분석"],
    },
];

// 3단계 끝에 붙는 압축 데이터 흐름.
export const JOURNEY_CHAIN = ["전화 · 카카오 · 폼", "상담", "수임"];
export const JOURNEY_NOTE = "수임 데이터는 로펌이 제공한 범위 안에서만 연결합니다.";

/* ── 맡기기 전 / 메이크디스원과 일하면 ── */

export const BEFORE_AFTER = {
    //   — "이유"가 외톨이 줄로 떨어지지 않게 앞 단어와 묶는다
    title: ["여러 업체 대신,", "한 팀이면 됩니다."],
    before: {
        label: "맡기기 전",
        items: ["업체마다 따로 연락", "보고서도 따로 확인", "성과 기준도 제각각"],
    },
    after: {
        label: "메이크디스원과 함께",
        items: ["담당 창구 하나", "월간 운영 계획 하나", "상담 기준 성과표 하나"],
    },
};

/* ── 서비스 범위 — 01~06 ──
   한글 업무명이 주 제목, 영어는 작은 보조 레이블. */

export interface ServiceItem {
    label: string;
    /** 조건부 품목만 갖는다: "필요 시" | "허용 시 편입" | "등장 시 검토" */
    badge?: string;
}

export interface Service {
    no: string;
    ko: string;
    en: string;
    summary: string;
    href: string; // 해당 서비스 상세 — 내부링크 축
    items: ServiceItem[];
}

export const SERVICES: Service[] = [
    {
        no: "01",
        ko: "광고 운영",
        en: "PAID MEDIA",
        summary: "네이버·구글 광고를 만들고 예산을 관리합니다.",
        href: "/naver-ads",
        items: [
            { label: "네이버 파워링크" },
            { label: "네이버 광고" },
            { label: "구글 광고" },
            { label: "유튜브 광고" },
            { label: "메타 광고", badge: "필요 시" },
            { label: "ChatGPT 광고", badge: "허용 시 편입" },
            { label: "AI 광고 플랫폼", badge: "등장 시 검토" },
        ],
    },
    {
        no: "02",
        ko: "검색 노출",
        en: "SEARCH",
        summary: "홈페이지와 글을 검색에 잘 잡히도록 다듬습니다.",
        href: "/lawfirm-seo",
        items: [
            { label: "네이버 검색 노출 정비" },
            { label: "구글 검색 노출 정비" },
            { label: "검색을 위한 홈페이지 기술 정비" },
            { label: "지역 검색 최적화" },
            { label: "검색 콘텐츠 전략" },
            { label: "사건별 검색어·관련 글 구성" },
        ],
    },
    {
        no: "03",
        ko: "AI 검색",
        en: "AI SEARCH",
        summary: "AI가 읽을 수 있도록 로펌 정보와 글을 정리합니다.",
        href: "/geo",
        items: [
            { label: "AI 검색 대응(GEO)" },
            { label: "답변형 검색 대응(AEO)" },
            { label: "ChatGPT 검색 대응" },
            { label: "Google AI 검색 대응" },
            { label: "네이버 AI 검색 대응" },
            { label: "로펌·변호사 정보 연결" },
            { label: "AI가 참고하기 쉬운 글 구조" },
        ],
    },
    {
        no: "04",
        ko: "블로그·콘텐츠",
        en: "CONTENT",
        summary: "법률 글을 쓰고, 영상을 기획·재가공합니다.",
        href: "/lawfirm-blog",
        items: [
            { label: "네이버 블로그 운영" },
            { label: "홈페이지 전문 콘텐츠" },
            { label: "실제 사건·사례 콘텐츠" },
            { label: "판례 콘텐츠" },
            { label: "자주 묻는 질문" },
            { label: "영상 기획·재가공" },
            { label: "짧은 영상" },
        ],
    },
    {
        no: "05",
        ko: "홈페이지",
        en: "WEBSITE",
        summary: "제작부터 관리까지, 상담하기 편하게 만듭니다.",
        href: "/lawfirm-website",
        items: [
            { label: "홈페이지 제작·개편" },
            { label: "사건별 전용 페이지" },
            { label: "콘텐츠 등록·관리" },
            { label: "모바일 최적화" },
            { label: "상담까지 가는 동선 개선" },
            { label: "검색·AI 검색을 위한 기술 정비" },
        ],
    },
    {
        no: "06",
        ko: "상담·수임 분석",
        en: "CONVERSION",
        summary: "상담이 들어온 경로와 비용을 비교합니다.",
        href: "/conversion",
        items: [
            { label: "전화" },
            { label: "상담폼" },
            { label: "카카오톡" },
            { label: "광고별 유입 추적" },
            { label: "유효상담 분석" },
            { label: "사건별 상담 1건당 비용" },
            { label: "수임 데이터 연계" },
            { label: "마케팅 성과 분석" },
            // 로펌의 기록을 자산으로 — 대표 지시 2026-08-28 추가.
            // 수임·상담·성공사례가 DB로 쌓여야 콘텐츠·전략의 근거가 된다.
            { label: "사건 수임 기록·상담 기록·성공사례 데이터베이스화" },
        ],
    },
];

// 히어로 우측 카드 항목 — SERVICES 와 같은 여섯 영역의 짧은 이름.
export const HERO_CARD_ITEMS = SERVICES.map((s) => ({ ko: s.ko, no: s.no }));

/* ── 새 채널 대응 (구 Whatever Changes — 대폭 축소) ── */

export const NEW_CHANNEL_TITLE = ["새로운 광고도,", "같은 팀에서."];

export const NEW_CHANNEL_BODY =
    "법률 광고가 허용되고, 로펌에 필요한 채널만 검토해 추가합니다.";

export interface LedgerRow {
    channel: string;
    status: "운영 중" | "조건부" | "대기" | "관찰";
    note?: string;
}

// 상세 현황 — 접힌 상세 정보로만 노출한다. ChatGPT Ads 를 메인 판매 문구로 쓰지 않는다.
export const CHANNEL_LEDGER: LedgerRow[] = [
    { channel: "NAVER Powerlink · NAVER Ads", status: "운영 중" },
    { channel: "Google Ads · YouTube Ads", status: "운영 중" },
    { channel: "NAVER SEO · Google SEO", status: "운영 중" },
    { channel: "GEO · AEO — ChatGPT · Gemini · 네이버 AI", status: "운영 중" },
    { channel: "Meta Ads", status: "조건부", note: "필요 시" },
    {
        channel: "ChatGPT Ads",
        status: "대기",
        note: "2026.6 한국 파일럿 시작 · 법률서비스 광고 허용 시 검토",
    },
    { channel: "신규 AI 광고 플랫폼", status: "관찰", note: "등장 시 기존 운영에 연결" },
];

// 사실 각주 — 검증: OpenAI 2026-06-19 한국 광고 파일럿 시작(무료·Go 요금제 노출).
// 법률서비스 카테고리 허용 여부는 미확인 → "허용 시" 조건부 유지(§42).
export const LEDGER_FOOTNOTE =
    "ChatGPT 광고는 2026년 6월 한국에서 파일럿을 시작했습니다. 법률서비스 광고 허용 범위가 확대되는 시점에 채널 편입을 검토합니다.";

/* ── #plans — 세 가지 운영안 ──
   ⚠️ 금액은 대표가 지정한 공개 기준가(2026-08-29). 임의로 바꾸지 않는다.
   SaaS 가격표가 아니라 미니 견적서 톤 — 보장 표현을 쓰지 않는다. */

export interface Plan {
    key: string;
    en: string;
    ko: string;
    price: string;
    priceNote: string;
    desc: string;
    includesLabel: string;
    includes: string[];
    featured?: boolean;
    badge?: string;
}

export const PLANS: Plan[] = [
    {
        key: "standard",
        en: "STANDARD",
        ko: STANDARD_OFFER.name,
        price: STANDARD_OFFER.price,
        priceNote: STANDARD_OFFER.priceNote,
        desc: "블로그 월 20회부터 검색·SNS·광고·상담까지.",
        includesLabel: "포함",
        includes: STANDARD_OFFER.includes,
    },
    {
        key: "growth",
        en: "GROWTH",
        ko: "분야 확장",
        price: GROWTH_OFFER.price,
        priceNote: "광고 매체비 별도",
        desc: "사건 분야를 넓히고, 유튜브까지 함께 운영합니다.",
        includesLabel: "STANDARD 전체 +",
        includes: [
            ...GROWTH_OFFER.videoIncludes,
            "사건 분야별 전용 페이지",
            "사건 주제별 검색 콘텐츠",
            "실제 사건·판례 콘텐츠",
            "AI 검색 정비 강화",
            "광고 비교 테스트·상담 경로 개선",
            "경쟁 로펌 모니터링",
            "영상 재가공",
        ],
        featured: true,
        badge: "주력 운영안",
    },
    {
        key: "market-leader",
        en: "MARKET LEADER",
        ko: "시장 선점",
        price: "월 1,300만원부터",
        priceNote: "광고 매체비 별도",
        desc: "지역·분야 점유율 확대를 위한 외부 마케팅 본부.",
        includesLabel: "GROWTH 전체 +",
        includes: [
            "대규모 검색어·콘텐츠 계획",
            "다수의 사건별 전용 페이지",
            "변호사 개인 브랜딩",
            "유튜브·쇼츠 기획",
            "홍보·언론 전략",
            "경쟁 로펌 심층 분석",
            "전략회의·예산 재배분",
        ],
    },
];

export const PLANS_FOOTNOTE =
    "STANDARD는 월 250만원, GROWTH는 월 500만원입니다. 상품 범위 밖의 추가 제작·확장 업무는 별도 협의합니다. 광고 매체비는 별도이며, 부가세 여부는 최종 견적서에서 확인합니다.";

// 가격표 옆에 붙는 미니 FAQ — 상담 전에 걸리는 질문을 미리 치운다.
// ⚠️ §42 — 확정되지 않은 기간·금액·절차를 지어내지 않는다. 협의 사항은 협의라고 쓴다.
export const PLANS_FAQ = [
    {
        q: "광고비가 포함된 금액인가요?",
        a: "아닙니다. 위 금액은 운영비입니다. 네이버·구글 등에 내는 광고비는 별도이며, 사건 분야와 지역 경쟁도에 맞춰 제안합니다.",
    },
    {
        q: "기간은 어떻게 정하나요?",
        a: "로펌 상황에 맞춰 협의하고, 시작 전 범위와 기간을 서면으로 정합니다. 콘텐츠와 검색 노출은 수개월 단위 운영을 권합니다.",
    },
    {
        q: "시작하면 첫 달에 무엇을 하나요?",
        a: "광고·홈페이지·블로그·상담 경로를 점검합니다. 우선순위와 월간 계획을 정한 뒤 운영 준비를 시작합니다.",
    },
    {
        q: "운영안은 중간에 바꿀 수 있나요?",
        a: "네. 성과와 목표에 따라 운영 범위를 늘리거나 줄일 수 있습니다.",
    },
    {
        q: "우리 로펌에는 어떤 운영안이 맞나요?",
        a: "기본 운영을 모으려면 STANDARD, 사건 분야와 검색 유입을 넓히려면 GROWTH가 일반적입니다. 상담에서 맞는 구성을 제안합니다.",
    },
];

/* ═══════════════ 운영 기반 — Data & Conversion ═══════════════
   이건 여섯 번째 서비스가 아니다. 위 네 영역 전부를 판단하게 해주는 기반이라
   카드 하나로 늘어놓지 않고 별도 섹션으로 격상한다(LeadToCase).
   메뉴에는 남겨둔다 — 찾는 사람이 있기 때문이다. */

export const LEAD_TO_CASE = {
    en: "Lead to Case",
    title: "광고·검색·콘텐츠·홈페이지의 성과를 상담과 수임 데이터에 연결합니다.",
    lead: "이 연결이 없으면 어느 채널이 잘 돌아가는지 판단할 근거가 없고, 예산을 어디로 옮겨야 하는지도 알 수 없습니다.",
    href: "/conversion",
    chain: [
        { en: "CHANNEL", ko: "광고 · 검색 · 콘텐츠 · 홈페이지" },
        { en: "VISIT", ko: "유입" },
        { en: "LEAD", ko: "전화 · 카카오 · 폼" },
        { en: "CONSULTATION", ko: "상담" },
        { en: "CASE", ko: "수임" },
    ],
    points: [
        "전화·카카오·폼이 각각 어느 채널에서 왔는지 구분됩니다",
        "상담·유효 상담·수임의 정의를 하나로 맞춥니다",
        "채널별 비용과 상담 기여를 같은 표에서 봅니다",
        "그 표를 근거로 다음 달 예산을 옮깁니다",
    ],
};

/* ═══════════════ SECTION 06 — 팀 ═══════════════
   사진은 /makethisone/team/*.webp 에 이미 있다. */

/* ── 대표 ──
   기존 /makethisone 의 founder-spotlight 에 이미 공개돼 있던 이력 그대로.
   법률사무소 실무와 대기업 마케팅을 둘 다 거친 이력이 이 회사의 성립 근거라
   팀 목록 안에 섞지 않고 앞에 따로 세운다. */

export const FOUNDER = {
    name: "김원영",
    role: "CEO",
    photo: "/makethisone/ceo.webp",
    lead: "법률사무소 안에서 사건이 어떻게 들어오는지 보고, 대기업에서 마케팅을 배웠습니다.",
    career: {
        legal: ["법무법인 혜안", "법무법인 고구려", "JY법률사무소", "법무법인 산하"],
        marketing: ["삼성메디슨 영업 · 마케팅", "KT 유통 · 영업 · 마케팅"],
    },
};

export interface TeamMember {
    name: string;
    role: string;
    badge: string;
    background: string;
    photo: string;
}

export const TEAM: TeamMember[] = [
    {
        name: "김나빈",
        role: "Director",
        badge: "해외 마케팅",
        background: "Boston University Marketing · 글로벌 마케팅 전략",
        photo: "/makethisone/team/kimnabin.webp",
    },
    {
        name: "임유진",
        role: "General Manager",
        badge: "경제학 전공",
        background: "아주대학교 경제학과 · 파트너 파트 마케팅 총괄",
        photo: "/makethisone/team/imyujin.webp",
    },
    {
        name: "임미영",
        role: "Manager",
        badge: "KBS 작가 출신",
        background: "KBS 방송작가 출신 · 스토리텔링 기반 콘텐츠",
        photo: "/makethisone/team/immiyoung.webp",
    },
    {
        name: "문희원",
        role: "Assistant Manager",
        badge: "MBC 기자 출신",
        background: "지역 MBC 기자 출신 · 취재 기반 콘텐츠 기획",
        photo: "/makethisone/team/munheewon.webp",
    },
    {
        name: "정경재",
        role: "Editor",
        badge: "법학 전공",
        background: "아주대학교 법학과 · 법률 전문 콘텐츠 편집",
        photo: "/makethisone/team/jungkyungjae.webp",
    },
    {
        name: "신재선",
        role: "Editor",
        badge: "영문학 전공",
        background: "중앙대학교 영문과 · 법률 콘텐츠 기획/작성",
        photo: "/makethisone/team/shinjaeseon.webp",
    },
];

/* ── 운영 체계 ──
   "하나의 마케팅팀"이라는 약속의 실체.
   누가 전체를 책임지고 무엇이 나뉘어 있는지 보여준다.

   ⚠️ 실제 담당자가 없는 역할을 만들지 않는다.
      owners 는 확인된 사람만 넣는다. 확인 안 된 역할은 아예 넣지 않는다.
      Design/CRO 와 Data 담당은 아직 확인되지 않아 여기 없다 —
      대표 확인 후 추가한다.

   ⚠️ owners 는 화면에 렌더하지 않는다(대표 지시 2026-08-28) —
      소기업 특성상 역할을 같이/나눠 맡아 이름을 역할에 고정하면
      실제 운영과 어긋난다. 데이터는 내부 참고용으로만 남긴다. */

export interface OperatingRole {
    en: string;
    ko: string;
    scope: string;
    owners: string[];
}

export const OPERATING_ROLES: OperatingRole[] = [
    {
        en: "Account Strategy",
        ko: "전체 전략과 예산을 한 사람이 책임집니다",
        scope: "채널별 담당자가 각자 판단하지 않습니다. 어디에 얼마를 쓸지, 무엇을 멈출지 한 곳에서 정합니다.",
        owners: ["김원영 · CEO"],
    },
    {
        en: "Marketing Operation",
        ko: "집행과 성과 관리",
        scope: "광고 계정 운영, 예산 배분 실행, 성과 정리. 로펌과 직접 소통하는 창구이기도 합니다.",
        owners: ["김나빈 · Director", "임유진 · General Manager"],
    },
    {
        en: "Editorial",
        ko: "쓰는 사람과 검수하는 사람이 다릅니다",
        scope: "기자·방송작가 출신이 쓰고, 법학 전공자가 법률 표현을 확인합니다. 한 사람이 쓰고 스스로 검수하지 않습니다.",
        owners: ["임미영 · KBS 작가 출신", "문희원 · MBC 기자 출신", "정경재 · 법학 전공", "신재선 · 콘텐츠 기획"],
    },
];

export const DISCIPLINES = [
    { en: "LEGAL", ko: "법률 콘텐츠 이해" },
    { en: "EDITORIAL", ko: "기자 · 방송작가 출신 제작" },
    { en: "PERFORMANCE", ko: "검색광고 · 데이터 분석" },
    { en: "DESIGN", ko: "홈페이지 · 브랜드 · 크리에이티브" },
    { en: "SEARCH", ko: "SEO · GEO · 검색 전략" },
];

/* ═══════════════ SECTION 09 — 고객 ═══════════════
   현재 /makethisone 에 실명으로 공개 중인 목록 그대로.

   ⚠️ 법무법인·법률사무소·변호사 고객과 기업 고객을 반드시 나눠서 쓴다.
      한 목록에 섞으면 Samsung Medison·KT 가 '로펌'으로 읽힌다.
      두 회사는 대표 근무 이력이 아니라 실제로 함께한 기업 고객이다(대표 확인 2026-08-28).
      홈과 /work 는 이 두 배열을 그대로 같은 규칙으로 렌더한다. */

export const LAW_FIRM_PARTNERS = [
    "법무법인 BHSN",
    "법무법인 아이엘",
    "법무법인 양영&정훈",
    "법무법인 새록",
    "법무법인 오른",
    "법무법인 해밀",
    "법무법인 세안",
    "법무법인 율빛",
    "법무법인 류현",
    "법무법인 그날",
    "법무법인 안세",
    "HANEUM Law",
    "법률사무소 로앤탑",
    "카라 법률사무소",
    "이정도 변호사",
];

// 로펌이 아닌 기업 고객. 대표 확인(2026-08-28): 두 곳 모두 실제로 함께한 고객사이며,
// 대표 근무경력에도 같은 이름이 있어 한때 근무처로만 오해했으나 고객사가 맞다.
export const CORPORATE_CLIENTS = ["Samsung Medison", "KT"];

// 이미 대외 공표 중인 수치만. 새로 만들지 않는다.
export const PROOF_STATS = [
    { value: "20", suffix: "+", label: "파트너 로펌" },
    { value: "100", suffix: "+", label: "완료 프로젝트" },
    { value: "7", suffix: "년+", label: "업력" },
];

/* ═══════════════ 회사 정보 ═══════════════ */

export const COMPANY = {
    brand: "MAKETHIS1",
    legalName: "메이크디스원",
    phone: "010-8935-3010",
    address: "경기도 용인시 기흥구 한일로21번길 31, B동 201호 (공세동)",
    site: "https://www.makethis1.com",
};
