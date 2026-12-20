// 변호사 블로그 글 끝에 붙이는 '변호사 홈페이지 안내' 링크.
// 2026-12-20 대표 지시: 이지은 변호사 학폭 글에서 학교폭력 안내 페이지(geunal-leejieun.vercel.app)로 링크를 건다.
// 글 제목이 주제 규칙에 맞으면 안내 페이지 1개 + 주제가 맞는 칼럼 1개를 보여 준다. 앞으로 올라오는 같은 주제 글에도 자동 적용.
// 새 변호사·주제를 넣을 때: '전문' 표기는 대한변협 등록 분야만 쓴다.

export interface SiteLink {
    href: string;
    label: string;
}

export interface SiteLinkBox {
    heading: string;
    links: SiteLink[];
}

interface TopicRule {
    match: RegExp;
    link: SiteLink;
}

interface LawyerSiteRule {
    lawyerSlug: string;
    /** 글 제목이 이 규칙에 맞을 때만 상자를 보여 준다. */
    titleMatch: RegExp;
    heading: string;
    hub: SiteLink;
    /** 위에서부터 처음 맞는 하나만 쓴다. */
    topics: TopicRule[];
}

const LJE = "https://geunal-leejieun.vercel.app";
const lje = (slug: string, label: string): SiteLink => ({ href: `${LJE}/column/${slug}`, label });

const RULES: LawyerSiteRule[] = [
    {
        lawyerSlug: "whileaway-w32s", // 이지은 변호사(법무법인 그날 수성지사)
        titleMatch: /학교폭력|학폭|학교 폭력/,
        heading: "이지은 변호사 학교폭력 안내",
        hub: { href: `${LJE}/daegu-school-violence-lawyer`, label: "대구 학교폭력 변호사 이지은 · 학교폭력 절차 안내" },
        topics: [
            { match: /손해배상|위자료/, link: lje("school-violence-damages", "학교폭력 손해배상 청구 대상과 위자료·민사소송 기준") },
            { match: /쌍방|맞신고/, link: lje("school-violence-mutual-report", "학교폭력 맞신고가 겹친 쌍방 학폭의 심의 기준과 대응") },
            { match: /허위신고|무고|고소|경찰|수사/, link: lje("daegu-school-violence-police", "학교폭력 경찰 신고 뒤 수사부터 대구가정법원 송치까지") },
            { match: /소년보호|촉법/, link: lje("juvenile-protection-disposition", "소년보호처분 1호~10호와 전과 여부") },
            { match: /SNS|사이버|신상|명예훼손|단톡|딥페이크/, link: lje("school-violence-cyber-deepfake", "단톡방·딥페이크로 번진 사이버 학교폭력과 수사 절차") },
            { match: /사안조사|진술서|확인서|전담조사관/, link: lje("daegu-school-violence-investigator", "전담조사관 사안조사 단계, 대구 학폭 변호사 조력이 필요한 지점") },
            { match: /자체해결/, link: lje("school-violence-self-resolution", "학교장 자체해결로 끝나는 조건과 동의 전 확인할 쟁점") },
            { match: /행정심판|행정소송|집행정지|불복|취소/, link: lje("daegu-school-violence-appeal", "대구 학교폭력 행정심판과 행정소송, 조치 불복 절차") },
            { match: /대입|생활기록부|학생부|기록/, link: lje("school-violence-record-college", "학폭 생활기록부 기재가 대입에 미치는 영향과 삭제 기준") },
            { match: /선임/, link: lje("school-violence-lawyer-role", "학교폭력 변호사가 사안 조사와 심의위원회에서 맡는 역할") },
            { match: /피해/, link: lje("daegu-school-violence-victim", "대구 학교폭력 피해 발생 시 보호조치와 절차 진행 순서") },
            { match: /\d호|전학|조치/, link: lje("school-violence-measures-record", "학교폭력 조치 1호~9호와 생활기록부 보존 기간") },
            { match: /학폭위|심의위원회|심의/, link: lje("daegu-school-violence-committee", "대구 학교폭력 변호사가 정리한 학폭위 절차와 출석 준비") },
            { match: /가해/, link: lje("school-violence-accused-first-steps", "가해 학생 통보 직후 학폭 변호사와 챙길 초기 대응") },
        ],
    },
];

export function siteLinksFor(lawyerSlug: string, title: string): SiteLinkBox | null {
    const rule = RULES.find((r) => r.lawyerSlug === lawyerSlug);
    if (!rule || !rule.titleMatch.test(title)) return null;
    const topic = rule.topics.find((t) => t.match.test(title));
    return { heading: rule.heading, links: topic ? [rule.hub, topic.link] : [rule.hub] };
}
