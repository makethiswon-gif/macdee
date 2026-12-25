// 특정 고객 전용 조건(전용 결제 페이지 /pay/<코드>). 공개 요금표에는 보이지 않는다.
// 결제 방식: 매월 결제(정기결제 OFFER_PLANS — months 가 있으면 그 횟수 뒤 자동 종료, 없으면 해지할 때까지 1개월 단위 자동 연장)
// 와 한 번에 결제(CREDIT_PACKS 의 offer 상품, lumpPackId 가 있을 때만).
// 주소 코드(비밀)는 서버 전용 lib/makethisone/offer-codes.ts 에 둔다 — 이 파일은 브라우저에서도 쓰므로 코드를 넣지 않는다.
import { getCreditPack } from "@/lib/billing/one-time";
import { getPlan } from "@/lib/makethisone/products";

export interface ClientOffer {
    id: string;
    /** 계약서 광고주 칸에 미리 넣는 이름 */
    client: string;
    /** 결제 화면 머리 문구 */
    headline: string;
    /** 결제 화면 머리의 금액 아래 한 줄(없으면 '부가세 별도') */
    note?: string;
    /** 기간 약정 개월 수. 없으면 기간 없이 매월 자동 연장 */
    months?: number;
    /** 월 콘텐츠 횟수(매월 결제 조건) */
    perMonth?: number;
    /** 월 공급가(부가세 별도, 매월 결제 조건) */
    monthlySupply?: number;
    /** 매월 결제 상품. 없으면 한 번에 결제만 */
    monthlyPlanId?: string;
    /** '한 번에 결제' 상품. 없으면 매월 결제만 */
    lumpPackId?: string;
    /** 계약서 제4조(광고 상세 품목)와 결제 화면 '포함 업무'에 같은 문구를 쓴다. 홈페이지 제작 계약(site)이면 제2조(제작 범위) */
    items: string[];
    /** 계약서 제6조(계약 기간) 끝에 붙는 문장 */
    termNote?: string;
    /** 홈페이지 제작 계약 조건. 있으면 광고업무대행계약서 대신 홈페이지 제작 계약서를 쓴다 */
    site?: SiteTerms;
}

/** 홈페이지 제작 계약에만 있는 조건. 계약서와 결제 화면이 같은 값을 쓴다 */
export interface SiteTerms {
    /** 계약서 제1조에 쓰는 홈페이지 이름 */
    project: string;
    domain: string;
    /** 공개 목표일 */
    openTarget: string;
    /** 자료를 받은 뒤 걸리는 제작 기간 */
    buildPeriod: string;
    /** 공개일부터 받는 월 유지보수비(원) */
    maintenanceMonthly: number;
    /** 유지보수비를 더해 받을, 이용 중인 마케팅 상품의 월 금액(원) */
    marketingMonthly: number;
    /** 연 호스팅 비용(원) */
    hostingYearly: number;
    /** 유지보수비·호스팅 비용의 부가세 표시. 정해지기 전에는 비워 둔다 */
    runningCostVat?: "부가세 별도" | "부가세 포함";
}

export const OFFERS: Record<string, ClientOffer> = {
    // 2026-11-09 대표 미팅: 첫 3개월만 월 40회, 스탠다드 월 250만 원(부가세 별도).
    // 3분야 랜딩페이지 제작·유튜브 편집 무료·그 밖의 스탠다드 업무 전부. 매월/한 번에 결제는 준일이 고른다.
    // 같은 날 대표 확정: 홈페이지 개편 포함, 랜딩 분야는 협의, 유튜브 편집은 10분 분량 주 2회.
    junil: {
        id: "junil",
        client: "법률사무소 준일",
        headline: "첫 3개월 · 월 40회 · 스탠다드",
        note: "부가세 별도 · 랜딩페이지 제작, 홈페이지 개편, 유튜브 편집 비용은 따로 받지 않습니다",
        months: 3,
        perMonth: 40,
        monthlySupply: 2500000,
        monthlyPlanId: "junil-monthly",
        lumpPackId: "junil3m",
        items: [
            "월 40회 법률 콘텐츠 기획·작성 및 포스팅(3개월 총 120회): 네이버 블로그 포스팅, 맥디 블로그 윤문 포스팅, 분야별 랜딩페이지 법률정보 포스팅",
            "분야별 랜딩페이지 3개 제작(분야는 “갑”과 “을”이 협의하여 정한다)",
            "기존 홈페이지(junil.kr) 개편: 디자인 및 검색 노출(SEO) 구조 정비(세부 범위는 협의하여 정한다)",
            "기존 홈페이지 콘텐츠 연결",
            "로날드(LAWNALD) 법률자문 기사 월 3회",
            "언론사 기사 송출 월 1회",
            "유튜브 영상 편집 무료 제공: 10분 분량 영상 주 2회",
            "키워드 광고 퍼포먼스 마케팅 운영(광고 매체비는 “갑”이 부담한다)",
            "Threads(스레드)·인스타그램 연계 운영",
            "AI 맥디 무제한 이용",
            "심화 키워드 확장 및 경쟁사 분석",
            "블로그 스킨 및 프로필 디자인 1회",
            "월간 성과 리포트 및 화상 미팅",
            "전담 디렉터 배정",
        ],
        termNote: "4개월째부터의 구성과 비용은 첫 3개월 성과 리포트를 바탕으로 “갑”과 “을”이 다시 정한다.",
    },
    // 2026-12-01 대표 미팅 → 12-03 스탠다드 월 250만 원(부가세 별도) 계약. 범위는 2026-11-15 회신 메일의 다섯 가지 업무
    // (개인 브랜딩·네이버 블로그·인스타그램·홈페이지·유튜브 연계)와 콘텐츠 재가공 방식, 홈페이지 무료 제작.
    parkyunhee: {
        id: "parkyunhee",
        client: "변호사 박윤희 법률사무소",
        headline: "월 20회 · 스탠다드 · 매월 자동 연장",
        note: "부가세 별도 · 공식 홈페이지 제작 비용은 따로 받지 않습니다",
        perMonth: 20,
        monthlySupply: 2500000,
        monthlyPlanId: "parkyunhee-monthly",
        items: [
            "월 20회 법률 콘텐츠 기획·작성 및 네이버 블로그 포스팅",
            "노출 목표에 맞춰 고른 콘텐츠의 재가공 발행: 법률매거진 로날드(LAWNALD) 자문 기사, 맥디 블로그 윤문 발행, 공식 홈페이지 블로그 윤문 발행, 주요 언론사 기사 송출(재가공 대상과 형식은 “을”이 정한다)",
            "공식 홈페이지 새로 제작(무료): 디자인 및 검색 노출(SEO·AI 검색) 구조 정비, 기존 홈페이지 문구 사용(도메인·호스팅 비용은 “갑”이 부담한다)",
            "필요 시 사건 분야별 랜딩페이지 제작(분야는 “갑”과 “을”이 협의하여 정한다)",
            "변호사 개인 브랜딩: 소개 문구·프로필·채널별 표기 정리",
            "네이버 블로그 스킨 및 프로필 디자인 1회",
            "인스타그램 연계 운영: “갑”이 제작한 유튜브 영상을 릴스 등으로 재가공",
            "유튜브 채널 연계 자문(영상 촬영·편집은 제외한다)",
            "키워드 광고 운영(광고 매체비는 “갑”이 부담한다)",
            "AI 맥디 무제한 이용",
            "심화 키워드 확장 및 경쟁사 분석",
            "월간 성과 리포트 및 화상 미팅",
            "전담 디렉터 배정",
        ],
    },
    // 2026-12-24 대표 미팅: 법무법인 액시스 보건의료팀 홈페이지 제작 700만 원(부가세 별도).
    // 범위는 2026-12-23 회신 메일 + 12-24 확정(관리자 자체 제작, 주소 medical.axislaw.co.kr, 2027-01-25 공개 목표,
    // 제작비는 한 번에 결제, 메디칼타임즈 칼럼·브런치 글 전부 이전). 액시스 도메인의 하위 주소라 도메인 등록비는 없다.
    // 유지보수 월 5만 원은 이 결제에 넣지 않는다: 이용 중인 월 200만 원 마케팅 상품에 더해 공개일부터 받는다.
    // 글·페이지를 몇 건 올린다는 문구는 넣지 않는다(대표 지시 12-25).
    "axis-medical": {
        id: "axis-medical",
        client: "법무법인 액시스",
        headline: "보건의료팀 홈페이지 제작",
        note: "부가세 별도",
        lumpPackId: "axismedical",
        items: [
            "기획·디자인: 법무법인 액시스 보건의료팀을 중심에 두고, “갑”의 요구에 맞추어 최선의 방향으로 제작한다.",
            "메뉴: 보건의료팀 소개, 구성원(목록·개인별 프로필), 주요 업무분야(분야별 상세 페이지), 업무사례(분야별·변호사별 모아 보기), 법률정보(칼럼·판례·유권해석·기고·인터뷰·영상), 상담 안내·오시는 길",
            "관리자 페이지: 워드프레스를 쓰지 않고 “을”이 자체 제작한 한국어 관리자 페이지를 제공한다. “갑”은 게시물을 직접 등록·수정·삭제하고 업무분야를 추가할 수 있으며, 게시물에 업무분야와 담당변호사를 지정하면 해당 업무분야 페이지와 변호사 프로필에 자동으로 표시된다.",
            "콘텐츠: 업무분야와 업무사례, 법률정보에 들어갈 글은 “을”이 “갑”과 협의하여 최선을 다해 제작하고 등록한다.",
            "칼럼·브런치 글 이전: 오승준 변호사의 메디칼타임즈 칼럼과 브런치 글 전부를 “을”이 윤문하여 새 홈페이지로 옮기고 링크를 연결하며, 새 홈페이지에 싣는 글의 소속 표기는 법무법인 액시스로 한다. 메디칼타임즈 원문의 소속 표기 변경은 “을”의 작업 범위에 포함하지 않는다.",
            "검색 최적화: 업무분야와 게시물마다 고유 주소, 제목·설명·공유 정보(Open Graph), 표준 주소(Canonical)와 구조화 데이터를 두고, 담당변호사와 관련 글을 내부 링크로 연결하며, 사이트맵은 자동으로 갱신되게 한다.",
            "추가 검색 최적화: “갑”이 요청한 검색 최적화 외에도 “을”이 자체적으로 SEO·GEO·AIO(검색엔진과 AI 답변) 최적화 작업을 진행한다.",
            "검색엔진 등록과 분석 도구: 구글 서치콘솔과 네이버 서치어드바이저에 등록하고, 방문자 수와 검색 유입을 볼 수 있는 분석 도구를 설정한다.",
            "수정: “갑”은 위 제작 범위 안에서 횟수 제한 없이 수정을 요청할 수 있으며, 수정에 따른 추가 비용은 없다.",
        ],
        site: {
            project: "법무법인 액시스 보건의료팀 홈페이지",
            domain: "medical.axislaw.co.kr",
            openTarget: "2027년 1월 25일",
            buildPeriod: "약 4주",
            maintenanceMonthly: 50000,
            marketingMonthly: 2000000,
            hostingYearly: 120000,
            runningCostVat: "부가세 포함",
        },
    },
};

export function getOffer(id: string | null | undefined): ClientOffer | null {
    return (id && OFFERS[id]) || null;
}

/** 전용 결제 화면에 보여 줄 두 결제 방식의 금액 */
export function offerPrices(offer: ClientOffer) {
    const plan = offer.monthlyPlanId ? getPlan(offer.monthlyPlanId) : null;
    const pack = offer.lumpPackId ? getCreditPack(offer.lumpPackId) : null;
    if ((!plan && !pack) || (offer.monthlyPlanId && !plan) || (offer.lumpPackId && !pack)) throw new Error(`전용 조건 ${offer.id} 의 상품 정의가 없습니다.`);
    return {
        /** count: 매월 결제 횟수(기간 약정). null 이면 해지할 때까지 매월 */
        monthly: plan ? { id: plan.id, supply: plan.supplyPrice, vat: plan.vat, price: plan.price, count: plan.months || offer.months || null } : null,
        lump: pack ? { id: pack.id, supply: pack.supplyPrice || pack.price, vat: pack.vat || 0, price: pack.price } : null,
    };
}
