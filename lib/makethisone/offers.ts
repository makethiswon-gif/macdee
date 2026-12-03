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
    perMonth: number;
    /** 월 공급가(부가세 별도) */
    monthlySupply: number;
    monthlyPlanId: string;
    /** '한 번에 결제' 상품. 없으면 매월 결제만 */
    lumpPackId?: string;
    /** 계약서 제4조(광고 상세 품목)와 결제 화면 '포함 업무'에 같은 문구를 쓴다 */
    items: string[];
    /** 계약서 제6조(계약 기간) 끝에 붙는 문장 */
    termNote?: string;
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
};

export function getOffer(id: string | null | undefined): ClientOffer | null {
    return (id && OFFERS[id]) || null;
}

/** 전용 결제 화면에 보여 줄 두 결제 방식의 금액 */
export function offerPrices(offer: ClientOffer) {
    const plan = getPlan(offer.monthlyPlanId);
    const pack = offer.lumpPackId ? getCreditPack(offer.lumpPackId) : null;
    if (!plan || (offer.lumpPackId && !pack)) throw new Error(`전용 조건 ${offer.id} 의 상품 정의가 없습니다.`);
    return {
        /** count: 매월 결제 횟수(기간 약정). null 이면 해지할 때까지 매월 */
        monthly: { id: plan.id, supply: plan.supplyPrice, vat: plan.vat, price: plan.price, count: plan.months || offer.months || null },
        lump: pack ? { id: pack.id, supply: pack.supplyPrice || pack.price, vat: pack.vat || 0, price: pack.price } : null,
    };
}
