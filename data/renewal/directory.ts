// The term lists serve the on-page finder. Keep one public URL per distinct task.
export const HUB = "/lawfirm-marketing";
export const categories = ["전략·비용", "검색·광고", "콘텐츠·영상", "홈페이지·상담", "전문직별"] as const;
type Category = typeof categories[number];

export const directory = [
    {
        slug: "lawyer-ads", category: "전략·비용", name: "변호사 광고",
        summary: "변호사 이름과 주력 사건을 알릴 채널, 비용과 광고 문구를 살펴봅니다.",
        terms: ["변호사 광고", "변호사 광고 비용", "변호사 광고 방법", "변호사 광고 대행", "변호사 광고 규정", "변호사 광고 업체"],
    },
    {
        slug: "law-firm-ads", category: "전략·비용", name: "법무법인 광고",
        summary: "사건 분야와 지점별로 예산을 나누고 상담을 배정합니다.",
        terms: ["법무법인 광고", "법무법인 광고 대행", "법무법인 마케팅", "로펌 마케팅", "법률사무소 광고", "법무법인 홍보 전략"],
    },
    {
        slug: "cost", category: "전략·비용", name: "변호사 마케팅 비용",
        summary: "운영비와 광고비를 더해 한 달 예산을 계산해 보세요.",
        terms: ["변호사 마케팅 비용", "로펌 마케팅 가격", "법무법인 광고 비용", "변호사 블로그 대행 비용", "법률사무소 마케팅 견적", "변호사 유튜브 제작 비용"],
    },
    {
        slug: "agency", category: "전략·비용", name: "로펌 마케팅 대행사 선정",
        summary: "견적서에서 확인할 업무 범위와 계약 조건을 비교합니다.",
        terms: ["변호사 마케팅 대행사", "변호사 마케팅 업체", "변호사 마케팅 회사", "로펌 광고 대행사 추천", "법무법인 마케팅 업체", "법률 전문 광고회사"],
    },
    {
        slug: "opening", category: "전략·비용", name: "변호사 개업 마케팅",
        summary: "사무소를 열기 전부터 첫 상담까지 필요한 일을 정리합니다.",
        terms: ["변호사 개업 마케팅", "법률사무소 개업 홍보", "1인 변호사 마케팅", "신규 로펌 광고", "개업 변호사 블로그", "법무법인 지점 마케팅"],
    },
    {
        slug: "naver-ads", category: "검색·광고", name: "변호사 네이버 광고",
        summary: "네이버 파워링크의 키워드별 광고비와 상담 비용을 비교합니다.",
        terms: ["변호사 네이버 광고", "로펌 파워링크 대행", "법무법인 키워드 광고", "변호사 검색광고 비용", "변호사 파워링크 비용", "네이버 법률사무소 광고"],
    },
    {
        slug: "lawfirm-blog", category: "콘텐츠·영상", name: "변호사 블로그 마케팅",
        summary: "실제 상담 질문을 바탕으로 원고를 쓰고 검수해 발행합니다.",
        terms: ["변호사 블로그 마케팅", "법무법인 블로그 마케팅", "변호사 블로그 관리", "변호사 블로그 대행", "로펌 네이버 블로그 운영", "법률 블로그 원고 작성"],
    },
    {
        slug: "lawfirm-website", category: "홈페이지·상담", name: "법무법인 홈페이지 제작",
        summary: "업무분야와 변호사 소개를 연결하고 모바일 문의를 다듬습니다.",
        terms: ["법무법인 홈페이지 제작", "로펌 홈페이지 제작", "변호사 홈페이지 제작 비용", "법률사무소 홈페이지 리뉴얼", "변호사 반응형 홈페이지", "로펌 홈페이지 유지보수"],
    },
    {
        slug: "brand", category: "전략·비용", name: "변호사 퍼스널 브랜딩",
        summary: "의뢰인이 이름을 검색할 때 보이는 소개와 경력을 다듬습니다.",
        terms: ["변호사 퍼스널 브랜딩", "변호사 브랜딩 업체", "로펌 브랜드 전략", "변호사 프로필 제작", "법무법인 브랜딩", "변호사 온라인 평판 관리"],
    },
    {
        slug: "handover", category: "전략·비용", name: "로펌 마케팅 대행사 변경",
        summary: "계정과 기존 콘텐츠를 점검하고 새 운영팀으로 인계합니다.",
        terms: ["변호사 마케팅 대행사 변경", "로펌 광고 대행사 교체", "변호사 블로그 관리 이관", "네이버 광고 계정 이관", "법무법인 마케팅 인수인계", "로펌 마케팅 외주 전환"],
    },
    {
        slug: "place", category: "검색·광고", name: "변호사 네이버 플레이스 관리",
        summary: "사무소를 찾을 때 지도에 뜨는 위치와 전화 정보를 맞춥니다.",
        terms: ["변호사 네이버 플레이스", "법무법인 플레이스 관리", "변호사 지도 검색 노출", "법률사무소 스마트플레이스 등록", "지역 변호사 마케팅", "로펌 구글 지도 등록"],
    },
    {
        slug: "lawfirm-seo", category: "검색·광고", name: "로펌 검색 최적화 (SEO)",
        summary: "구글과 네이버가 홈페이지 글을 찾고 읽을 수 있게 정비합니다.",
        terms: ["로펌 SEO", "변호사 구글 검색 노출", "법무법인 홈페이지 SEO", "네이버 변호사 검색 최적화", "법률사무소 구글 상위노출", "로펌 홈페이지 색인 문제"],
    },
    {
        slug: "geo", category: "검색·광고", name: "변호사 AI 검색 대응",
        summary: "AI가 참고할 수 있도록 변호사 정보와 글의 출처를 정리합니다.",
        terms: ["AI 검색 변호사 노출", "로펌 GEO", "변호사 AI 추천", "챗GPT 변호사 검색", "법무법인 AI 브리핑", "변호사 AEO 최적화"],
    },
    {
        slug: "google-ads", category: "검색·광고", name: "변호사 구글 광고 대행",
        summary: "기업 자문과 개인 사건을 나눠 구글 검색 캠페인을 만듭니다.",
        terms: ["변호사 구글 광고", "로펌 구글 애즈 대행", "법무법인 구글 검색광고", "기업 자문 마케팅", "변호사 구글 광고비", "해외 고객 로펌 광고"],
    },
    {
        slug: "blog-recovery", category: "콘텐츠·영상", name: "변호사 블로그 유입 감소 진단",
        summary: "방문이 줄어든 글과 상담이 끊긴 경로를 따로 확인합니다.",
        terms: ["변호사 블로그 방문자 감소", "법률 블로그 검색 누락", "네이버 블로그 유입 감소", "변호사 블로그 노출 안됨", "로펌 블로그 진단", "블로그 상담 문의 감소"],
    },
    {
        slug: "case-content", category: "콘텐츠·영상", name: "변호사 사례·법률 칼럼 제작",
        summary: "공개 가능한 사건에서 독자가 궁금해할 쟁점을 뽑습니다.",
        terms: ["변호사 성공사례 작성", "로펌 판례 콘텐츠", "법률 칼럼 대행", "변호사 기고문 작성", "법무법인 승소사례 블로그", "법률 콘텐츠 제작"],
    },
    {
        slug: "youtube", category: "콘텐츠·영상", name: "변호사 유튜브 마케팅",
        summary: "기획과 촬영부터 편집, 쇼츠와 채널 운영까지 맡습니다.",
        terms: ["변호사 유튜브 마케팅", "로펌 유튜브 제작", "변호사 쇼츠 제작", "변호사 영상 촬영 편집", "법률 유튜브 채널 운영", "법무법인 영상 제작"],
    },
    {
        slug: "social", category: "콘텐츠·영상", name: "전문직 SNS 마케팅",
        summary: "인스타그램과 스레드에 알맞은 주제와 형식을 정합니다.",
        terms: ["전문직 SNS 마케팅", "변호사 인스타그램 대행", "로펌 SNS 운영", "변호사 스레드 마케팅", "법무법인 릴스 제작", "전문직 인스타 브랜딩"],
    },
    {
        slug: "landing", category: "홈페이지·상담", name: "변호사 광고 랜딩페이지 제작",
        summary: "광고에서 약속한 내용을 첫 화면에서 곧바로 보여줍니다.",
        terms: ["변호사 랜딩페이지 제작", "로펌 광고 랜딩페이지", "법무법인 업무분야 페이지", "이혼 변호사 마케팅", "형사 변호사 광고", "변호사 상담 페이지 제작"],
    },
    {
        slug: "conversion", category: "홈페이지·상담", name: "로펌 상담·수임 경로 분석",
        summary: "어떤 광고와 콘텐츠가 실제 상담으로 이어졌는지 비교합니다.",
        terms: ["로펌 상담 전환 분석", "변호사 광고 효과", "법무법인 수임 마케팅", "변호사 상담 CPA", "로펌 광고 성과 분석", "법률사무소 문의 경로 추적"],
    },
    {
        slug: "intake", category: "홈페이지·상담", name: "로펌 상담 예약 동선 개선",
        summary: "전화와 카카오, 문의 양식에서 놓치는 상담을 찾습니다.",
        terms: ["변호사 상담 문의 늘리기", "법률사무소 상담 예약", "로펌 전화 문의 전환", "변호사 카카오톡 상담 연결", "로펌 문의폼 개선", "변호사 홈페이지 전환율"],
    },
    {
        slug: "professional", category: "전문직별", name: "전문직 마케팅 전략",
        summary: "개인 의뢰와 기업 계약에 맞춰 먼저 운영할 채널을 고릅니다.",
        terms: ["전문직 마케팅", "전문직 광고 대행사", "전문직 블로그 마케팅", "전문직 홈페이지 제작", "전문직 마케팅 비용", "전문직 온라인 홍보"],
    },
    {
        slug: "tax", category: "전문직별", name: "세무사 마케팅",
        summary: "기장 대행과 신고 문의가 섞이지 않게 안내합니다.",
        terms: ["세무사 마케팅", "세무사 블로그 대행", "세무법인 홈페이지 제작", "세무사 기장 고객 확보", "세무사 개업 광고", "세무사 네이버 플레이스"],
    },
    {
        slug: "labor", category: "전문직별", name: "노무사 마케팅",
        summary: "기업 노무 자문과 개인 노동 사건의 문의처를 구분합니다.",
        terms: ["노무사 마케팅", "노무법인 블로그 대행", "노무사 홈페이지 제작", "노무법인 기업자문 마케팅", "공인노무사 광고", "노무사 개업 홍보"],
    },
    {
        slug: "patent", category: "전문직별", name: "변리사 마케팅",
        summary: "상표 출원과 기술 상담의 첫 질문을 다르게 구성합니다.",
        terms: ["변리사 마케팅", "특허법인 블로그", "특허사무소 홈페이지 제작", "변리사 광고 대행", "상표 출원 키워드 광고", "특허사무소 마케팅"],
    },
    {
        slug: "accounting", category: "전문직별", name: "회계사 마케팅",
        summary: "기업 담당자가 필요한 회계 자문을 고르도록 돕습니다.",
        terms: ["회계사 마케팅", "회계법인 홈페이지 제작", "회계사 블로그 운영", "공인회계사 브랜딩", "회계법인 기업마케팅", "회계 자문 고객 유치"],
    },
    {
        slug: "scrivener", category: "전문직별", name: "법무사 마케팅",
        summary: "지역 등기 문의와 기업 의뢰의 방문 절차를 정리합니다.",
        terms: ["법무사 마케팅", "법무사 블로그 대행", "법무사 홈페이지 제작", "법무사 사무소 광고", "법무사 플레이스 등록", "법무사 개업 마케팅"],
    },
] as const satisfies ReadonlyArray<{
    slug: string;
    category: Category;
    name: string;
    summary: string;
    terms: readonly string[];
}>;

export type Topic = typeof directory[number];
export type TopicSlug = Topic["slug"];
export const originalSlugs = ["naver-ads", "lawfirm-seo", "geo", "lawfirm-blog", "lawfirm-website", "conversion"] as const;
export type GuideSlug = Exclude<TopicSlug, typeof originalSlugs[number]>;
export function isGuide(topic: Topic): topic is Extract<Topic, { slug: GuideSlug }> {
    return !originalSlugs.some(slug => slug === topic.slug);
}
export const guides = directory.filter(isGuide);
export function topicHref(topic: Topic) {
    return isGuide(topic) ? `${HUB}/${topic.slug}` : `/${topic.slug}`;
}
