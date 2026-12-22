"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { toNaverCleanHtml, ownTextToMarkdown, NAVER_FIRM_STYLES, firmStyleForOffice, type NaverDecor, type NaverImageSlot } from "@/lib/blog-naver-clean";
import { pasteImagePlan, pasteImageSets, profilePhotoPlan, promoImagePlan, copyStitchedImagesToClipboard, copyImageToClipboard, type PasteImage } from "@/lib/naver-paste-images";
import { copyBlogHtml } from "@/lib/blog-publish-workflow";
import { PenLine, Sparkles, Copy, Check, Loader2, RefreshCw, Lightbulb, ExternalLink, Wand2, ImagePlus, X } from "lucide-react";

const FIRM_KEY = "macdee:naver-firm-style";
const PROFILE_KEY = "macdee:claude-blog-profile";
const STITCH_SLOT_KEY = "macdee:claude-blog-stitch-slot";

interface WriterProfile {
    id: string;
    lawyerName: string;
    officeName: string;
    fields: string[];
}

function profileLabel(p: WriterProfile): string {
    const name = (p.lawyerName || "").trim();
    if (!name || name === p.officeName || /^(?:법무법인|법률사무소)$/.test(name) || p.officeName.includes(name)) return p.officeName || name;
    return `${name} · ${p.officeName}`;
}

// 2026-12-08 대표 지시: 사진은 한 장으로 이어 붙여 한 번에 붙인다 — 그 한 장의 자리
type StitchSlot = "top" | "end";
const STITCH_SLOT_LABEL: Record<StitchSlot, string> = { top: "글 맨 위", end: "글 끝" };

interface TopicSuggestion {
    fieldId: string;
    fieldLabel: string;
    topic: string;
    keyword: string;
    intent: string;
    angle: string;
    titleIdeas: string[];
    talkingPoints: string[];
    conversionPoint: string;
    newsRefs: Array<{ title: string; url: string; source?: string }>;
    score: number;
}

interface TopicResponse {
    date: string;
    generatedAt: string;
    cached?: boolean;
    fields: Array<{
        id: string;
        label: string;
        topics: TopicSuggestion[];
    }>;
}

const TOPIC_CACHE_VERSION = "v3";

const FALLBACK_TOPIC_FIELDS: TopicResponse["fields"] = [
    {
        id: "divorce",
        label: "이혼",
        topics: [
            {
                fieldId: "divorce",
                fieldLabel: "이혼",
                topic: "재산분할에서 특유재산이 실제로 나뉘는 경우",
                keyword: "이혼 재산분할 특유재산",
                intent: "결혼 전 재산이나 부모님 지원금도 나눠야 하는지 확인하려는 검색 의도",
                angle: "특유재산이라도 유지·증식 기여가 있으면 다툼이 생긴다는 점을 사례형으로 설명",
                titleIdeas: ["특유재산도 재산분할 대상이 될까", "이혼 재산분할, 결혼 전 재산도 나뉘나"],
                talkingPoints: ["특유재산과 공동재산의 구분", "기여도 입증자료", "초기 재산목록 정리의 중요성"],
                conversionPoint: "재산 흐름 자료를 놓치기 전에 상담을 유도",
                newsRefs: [],
                score: 88,
            },
            {
                fieldId: "divorce",
                fieldLabel: "이혼",
                topic: "양육권 다툼에서 법원이 실제로 보는 생활환경",
                keyword: "양육권 친권 면접교섭",
                intent: "아이를 누가 키우게 될지 불안해하는 부모의 상담 전 검색 의도",
                angle: "소득보다 실제 돌봄, 주거, 양육 계획이 중요하다는 점을 설명",
                titleIdeas: ["양육권 소송에서 법원이 보는 기준", "아이를 키우고 싶다면 먼저 준비할 자료"],
                talkingPoints: ["주양육자 자료", "아이 생활 안정성", "면접교섭 계획"],
                conversionPoint: "감정싸움 전 양육자료 정리가 필요하다는 메시지",
                newsRefs: [],
                score: 86,
            },
            {
                fieldId: "divorce",
                fieldLabel: "이혼",
                topic: "상간소송 증거로 카톡과 사진을 쓸 때 조심할 점",
                keyword: "상간소송 증거",
                intent: "이미 확보한 증거가 소송에서 쓸 수 있는지 확인하려는 검색 의도",
                angle: "증거능력과 불법수집 위험을 함께 짚어 상담 필요성을 높임",
                titleIdeas: ["상간소송 카톡 증거, 그대로 내도 될까", "불륜 증거 모을 때 하면 안 되는 행동"],
                talkingPoints: ["합법 증거와 불법 증거", "위자료 산정 요소", "소장 전 증거 정리"],
                conversionPoint: "증거를 더 모으기 전에 불법 리스크 점검 상담 유도",
                newsRefs: [],
                score: 90,
            },
        ],
    },
    {
        id: "criminal",
        label: "형사",
        topics: [
            {
                fieldId: "criminal",
                fieldLabel: "형사",
                topic: "경찰 조사 전 진술서를 혼자 준비하면 위험한 사건",
                keyword: "경찰조사 진술서",
                intent: "첫 조사 전에 무엇을 말해야 할지 불안한 피의자·피고소인의 검색 의도",
                angle: "첫 진술이 이후 사건 방향을 좌우한다는 점을 실무형으로 설명",
                titleIdeas: ["경찰조사 전 진술서, 혼자 쓰면 위험한 이유", "첫 경찰조사 전에 준비해야 할 것"],
                talkingPoints: ["첫 진술의 중요성", "불리한 표현", "변호인 동석 필요성"],
                conversionPoint: "조사 일정 전 긴급 상담을 유도",
                newsRefs: [],
                score: 92,
            },
            {
                fieldId: "criminal",
                fieldLabel: "형사",
                topic: "스토킹·데이트폭력 고소 후 합의가 가능한 시점",
                keyword: "스토킹 고소 합의",
                intent: "고소 후 처벌 수위와 합의 가능성을 확인하려는 검색 의도",
                angle: "접근금지, 피해자 보호, 합의 전략을 균형 있게 설명",
                titleIdeas: ["스토킹 고소 후 합의, 언제 가능할까", "데이트폭력 고소 뒤 바로 해야 할 일"],
                talkingPoints: ["잠정조치", "합의 시점", "2차 가해 위험"],
                conversionPoint: "연락 방식 하나도 문제가 될 수 있어 상담 유도",
                newsRefs: [],
                score: 87,
            },
            {
                fieldId: "criminal",
                fieldLabel: "형사",
                topic: "보이스피싱 전달책으로 조사받을 때 무죄 주장 포인트",
                keyword: "보이스피싱 전달책",
                intent: "억울하게 가담자로 몰렸다고 느끼는 피의자의 검색 의도",
                angle: "고의 인식 여부와 객관 자료의 중요성을 설명",
                titleIdeas: ["보이스피싱 전달책, 몰랐다는 말만으로 부족합니다", "보이스피싱 가담 혐의 대응 방법"],
                talkingPoints: ["고의성 판단", "구인공고·대화내역", "초기 조사 대응"],
                conversionPoint: "휴대폰 자료 보존과 조사 전 상담 유도",
                newsRefs: [],
                score: 91,
            },
        ],
    },
    {
        id: "real-estate",
        label: "부동산",
        topics: [
            {
                fieldId: "real-estate",
                fieldLabel: "부동산",
                topic: "전세보증금 반환이 늦어질 때 바로 해야 할 조치",
                keyword: "전세보증금 반환",
                intent: "집주인이 돈을 안 줄 때 당장 무엇을 해야 하는지 찾는 검색 의도",
                angle: "내용증명, 임차권등기, 지급명령 순서를 구체적으로 설명",
                titleIdeas: ["전세보증금 못 받을 때 바로 해야 할 일", "이사 전 임차권등기 꼭 해야 할까"],
                talkingPoints: ["임차권등기명령", "보증보험", "지연손해금"],
                conversionPoint: "이사 전 권리 보전 상담 유도",
                newsRefs: [],
                score: 94,
            },
            {
                fieldId: "real-estate",
                fieldLabel: "부동산",
                topic: "명도소송 전에 내용증명을 보내야 하는 이유",
                keyword: "명도소송 내용증명",
                intent: "임차인 퇴거 문제를 빠르게 해결하려는 임대인의 검색 의도",
                angle: "해지 통보와 점유관계 정리가 소송기간에 영향을 준다는 점을 설명",
                titleIdeas: ["명도소송 전 내용증명, 왜 먼저 보내야 할까", "임차인이 안 나갈 때 명도소송 순서"],
                talkingPoints: ["계약해지 통보", "점유자 특정", "강제집행 준비"],
                conversionPoint: "무리한 자력구제 방지와 소송 설계 상담 유도",
                newsRefs: [],
                score: 86,
            },
            {
                fieldId: "real-estate",
                fieldLabel: "부동산",
                topic: "매매계약 해제와 계약금 반환 분쟁",
                keyword: "부동산 계약해제 계약금",
                intent: "계약금을 돌려받거나 지켜야 하는 상황에서 검색하는 의도",
                angle: "해제 사유, 위약금, 중도금 지급 여부를 중심으로 설명",
                titleIdeas: ["부동산 계약 해제, 계약금 돌려받을 수 있을까", "매매계약 파기 전 꼭 확인할 것"],
                talkingPoints: ["해약금과 위약금", "중도금 지급 후 해제", "문자·계약서 증거"],
                conversionPoint: "해제 통보 전 문구 검토 상담 유도",
                newsRefs: [],
                score: 84,
            },
        ],
    },
    {
        id: "construction",
        label: "건설",
        topics: [
            {
                fieldId: "construction",
                fieldLabel: "건설",
                topic: "공사대금 미지급 때 증거로 남겨야 할 자료",
                keyword: "공사대금 미지급",
                intent: "공사를 끝냈는데 돈을 못 받은 시공자의 검색 의도",
                angle: "계약서가 부족해도 기성고와 추가공사 자료로 입증하는 흐름 설명",
                titleIdeas: ["공사대금 못 받았을 때 필요한 증거", "계약서 없어도 공사대금 청구 가능할까"],
                talkingPoints: ["견적서·세금계산서", "현장 사진", "추가공사 승인"],
                conversionPoint: "자료가 사라지기 전 증거 정리 상담 유도",
                newsRefs: [],
                score: 89,
            },
            {
                fieldId: "construction",
                fieldLabel: "건설",
                topic: "하자보수 청구와 손해배상 청구의 차이",
                keyword: "건설 하자보수 손해배상",
                intent: "하자 때문에 수리비나 배상을 받을 수 있는지 확인하려는 검색 의도",
                angle: "감정, 하자 범위, 보수비 산정을 쉽게 설명",
                titleIdeas: ["하자보수와 손해배상, 무엇을 청구해야 할까", "건설 하자 분쟁에서 감정이 중요한 이유"],
                talkingPoints: ["하자 감정", "보수비 산정", "담보책임 기간"],
                conversionPoint: "현장 보존과 감정 전 상담 유도",
                newsRefs: [],
                score: 85,
            },
            {
                fieldId: "construction",
                fieldLabel: "건설",
                topic: "지체상금 약정이 있어도 전액 인정되지 않는 경우",
                keyword: "공사지연 지체상금",
                intent: "공사가 늦어졌거나 지체상금을 청구받은 당사자의 검색 의도",
                angle: "귀책사유와 공기연장 사유가 핵심이라는 점 설명",
                titleIdeas: ["공사지연 지체상금, 전액 내야 할까", "지체상금 분쟁에서 꼭 보는 자료"],
                talkingPoints: ["공기연장 사유", "발주자 귀책", "지체상금 감액"],
                conversionPoint: "공정표와 현장 기록 검토 상담 유도",
                newsRefs: [],
                score: 83,
            },
        ],
    },
    {
        id: "inheritance",
        label: "상속",
        topics: [
            {
                fieldId: "inheritance",
                fieldLabel: "상속",
                topic: "유류분 청구 전에 증여 내역을 확인해야 하는 이유",
                keyword: "유류분 반환청구",
                intent: "형제 중 누가 더 많이 받았는지 다투는 상속인의 검색 의도",
                angle: "생전증여와 특별수익 자료가 결과를 바꾼다는 점을 설명",
                titleIdeas: ["유류분 청구 전 증여 내역부터 확인하세요", "상속에서 생전증여가 문제 되는 경우"],
                talkingPoints: ["특별수익", "금융거래내역", "청구 기간"],
                conversionPoint: "기간 도과 전 자료 추적 상담 유도",
                newsRefs: [],
                score: 90,
            },
            {
                fieldId: "inheritance",
                fieldLabel: "상속",
                topic: "상속포기와 한정승인을 헷갈리면 생기는 문제",
                keyword: "상속포기 한정승인",
                intent: "빚이 많은 상속을 어떻게 처리해야 하는지 찾는 검색 의도",
                angle: "3개월 기간과 선택별 효과 차이를 명확히 설명",
                titleIdeas: ["상속포기와 한정승인, 선택을 잘못하면 생기는 일", "상속 빚이 많을 때 3개월 안에 해야 할 일"],
                talkingPoints: ["숙려기간", "채무 확인", "후순위 상속인"],
                conversionPoint: "3개월 기한 전 긴급 상담 유도",
                newsRefs: [],
                score: 93,
            },
            {
                fieldId: "inheritance",
                fieldLabel: "상속",
                topic: "상속재산분할 협의가 깨졌을 때 소송 흐름",
                keyword: "상속재산분할심판",
                intent: "가족 간 협의가 안 될 때 다음 절차를 찾는 검색 의도",
                angle: "협의, 조정, 심판 절차와 부동산 분할 방식을 설명",
                titleIdeas: ["상속재산분할 협의가 안 될 때 다음 단계", "상속 부동산을 나누는 현실적인 방법"],
                talkingPoints: ["상속인 확정", "재산목록", "기여분·특별수익"],
                conversionPoint: "감정싸움 전에 재산표 정리 상담 유도",
                newsRefs: [],
                score: 85,
            },
        ],
    },
    {
        id: "bankruptcy",
        label: "회생/파산",
        topics: [
            {
                fieldId: "bankruptcy",
                fieldLabel: "회생/파산",
                topic: "개인회생 신청 전 통장거래를 정리해야 하는 이유",
                keyword: "개인회생 통장거래",
                intent: "개인회생을 준비하면서 최근 입출금 내역이 문제가 될지 걱정하는 채무자의 검색 의도",
                angle: "재산 은닉 오해, 편파변제, 소득 입증 문제가 변제계획에 영향을 줄 수 있다는 점을 설명",
                titleIdeas: ["개인회생 전 통장거래, 왜 먼저 봐야 할까", "개인회생 신청 전에 하면 안 되는 이체"],
                talkingPoints: ["최근 입출금 내역", "편파변제 위험", "소득과 생계비 입증"],
                conversionPoint: "신청 전 통장내역을 정리해 기각·보정 리스크 상담 유도",
                newsRefs: [],
                score: 92,
            },
            {
                fieldId: "bankruptcy",
                fieldLabel: "회생/파산",
                topic: "개인파산과 면책이 기각될 수 있는 경우",
                keyword: "개인파산 면책 기각",
                intent: "파산 신청을 해도 빚이 없어지지 않을까 봐 불안한 채무자의 검색 의도",
                angle: "면책불허가 사유와 최근 소비·채무 발생 경위를 중심으로 설명",
                titleIdeas: ["개인파산 면책, 이런 경우 기각될 수 있습니다", "파산 신청 전 꼭 확인해야 할 면책불허가 사유"],
                talkingPoints: ["면책불허가 사유", "도박·투자 채무", "재산 처분 내역"],
                conversionPoint: "신청 가능성 판단과 자료 보완 상담 유도",
                newsRefs: [],
                score: 90,
            },
            {
                fieldId: "bankruptcy",
                fieldLabel: "회생/파산",
                topic: "사업자 채무가 있을 때 회생과 파산 중 무엇을 선택할까",
                keyword: "사업자 회생 파산",
                intent: "매출은 줄고 채무는 늘어난 자영업자·법인 대표의 검색 의도",
                angle: "영업 지속 가능성, 채권자 대응, 보증채무를 기준으로 절차 선택을 설명",
                titleIdeas: ["사업자 채무, 회생과 파산 중 무엇이 맞을까", "자영업자 빚 문제에서 절차 선택 기준"],
                talkingPoints: ["영업 계속 가능성", "보증채무와 세금", "채권자 독촉 대응"],
                conversionPoint: "독촉·압류 전 절차 선택 상담 유도",
                newsRefs: [],
                score: 89,
            },
        ],
    },
    {
        id: "civil",
        label: "민사",
        topics: [
            {
                fieldId: "civil",
                fieldLabel: "민사",
                topic: "차용증 없이 빌려준 돈을 받을 수 있는 방법",
                keyword: "대여금 소송 차용증",
                intent: "차용증은 없지만 계좌이체나 카톡이 있는 채권자의 검색 의도",
                angle: "돈을 빌려준 사실과 변제 약속을 어떻게 입증하는지 설명",
                titleIdeas: ["차용증 없어도 빌려준 돈 받을 수 있을까", "대여금 소송에서 카톡 증거가 중요한 이유"],
                talkingPoints: ["계좌이체 내역", "카톡·문자", "지급명령"],
                conversionPoint: "상대가 재산을 빼기 전 보전처분 상담 유도",
                newsRefs: [],
                score: 91,
            },
            {
                fieldId: "civil",
                fieldLabel: "민사",
                topic: "손해배상 청구에서 입증자료가 부족한 경우",
                keyword: "손해배상 입증",
                intent: "피해는 있는데 어떤 자료를 내야 할지 모르는 사람의 검색 의도",
                angle: "손해 발생, 인과관계, 금액 입증을 분리해 설명",
                titleIdeas: ["손해배상 청구, 증거가 부족하면 어떻게 될까", "피해를 입증하려면 어떤 자료가 필요할까"],
                talkingPoints: ["손해액 산정", "인과관계", "진단서·견적서"],
                conversionPoint: "자료 보완 가능성 상담 유도",
                newsRefs: [],
                score: 84,
            },
            {
                fieldId: "civil",
                fieldLabel: "민사",
                topic: "내용증명을 보냈는데도 상대가 무시할 때 다음 단계",
                keyword: "내용증명 다음 단계",
                intent: "내용증명 이후 소송·지급명령 여부를 고민하는 검색 의도",
                angle: "내용증명은 시작일 뿐이고 이후 절차 선택이 중요하다는 점 설명",
                titleIdeas: ["내용증명 무시당했을 때 다음 단계", "내용증명 후 바로 소송해야 할까"],
                talkingPoints: ["지급명령", "소장 제출", "가압류 검토"],
                conversionPoint: "소송 전 절차 선택 상담 유도",
                newsRefs: [],
                score: 87,
            },
        ],
    },
    {
        id: "medical",
        label: "의료",
        topics: [
            {
                fieldId: "medical",
                fieldLabel: "의료",
                topic: "의료과실을 입증하려면 확보해야 할 진료기록",
                keyword: "의료과실 진료기록",
                intent: "치료 후 문제가 생겨 과실인지 확인하려는 환자·보호자의 검색 의도",
                angle: "진료기록 사본·영상자료 확보와 의료감정의 중요성을 설명",
                titleIdeas: ["의료사고, 진료기록부터 확보해야 하는 이유", "의료과실 입증에 꼭 필요한 자료"],
                talkingPoints: ["진료기록 사본 청구", "의료감정", "인과관계 입증"],
                conversionPoint: "기록이 변경·폐기되기 전 확보 상담 유도",
                newsRefs: [],
                score: 88,
            },
            {
                fieldId: "medical",
                fieldLabel: "의료",
                topic: "요양급여 환수처분을 받았을 때 대응 절차",
                keyword: "요양급여 환수 처분",
                intent: "건보공단 환수·업무정지 처분을 받은 의료기관의 검색 의도",
                angle: "행정처분 절차와 이의신청·행정소송 대응을 설명",
                titleIdeas: ["요양급여 환수처분, 이의신청부터 준비하세요", "환수·업무정지 처분 대응 순서"],
                talkingPoints: ["처분 사유 검토", "이의신청 기한", "행정소송·집행정지"],
                conversionPoint: "처분 통지 후 기한 내 대응 상담 유도",
                newsRefs: [],
                score: 86,
            },
            {
                fieldId: "medical",
                fieldLabel: "의료",
                topic: "의료분쟁 조정과 소송 중 무엇을 선택할까",
                keyword: "의료분쟁 조정 소송",
                intent: "의료분쟁조정중재원 조정과 민사소송 사이에서 고민하는 검색 의도",
                angle: "조정과 소송의 기간·비용·입증 부담 차이를 비교",
                titleIdeas: ["의료분쟁, 조정과 소송 어떻게 다를까", "의료소송 전에 조정을 고려해야 하는 경우"],
                talkingPoints: ["조정 신청 절차", "감정 부담", "소송 전환 시점"],
                conversionPoint: "사안에 맞는 절차 선택 상담 유도",
                newsRefs: [],
                score: 85,
            },
        ],
    },
];

export default function ClaudeBlogWritePage() {
    const [field, setField] = useState("");
    const [content, setContent] = useState("");
    // 2026-12-08 대표 지시: 글은 대표가 다 쓰고, 네이버 양식만 만든다(AI 호출 없음)
    const [mode, setMode] = useState<"ai" | "own">("ai");
    const [ownTitle, setOwnTitle] = useState("");
    const [ownBody, setOwnBody] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const [title, setTitle] = useState("");
    const [body, setBody] = useState("");
    const [copied, setCopied] = useState(false);
    const [styledCopied, setStyledCopied] = useState(false);
    const [topicsData, setTopicsData] = useState<TopicResponse | null>(null);
    const [topicsLoading, setTopicsLoading] = useState(false);
    const [topicsError, setTopicsError] = useState("");
    const [selectedField, setSelectedField] = useState("divorce");
    // 네이버 깔끔 양식(2026-12-07): 로펌 색·꾸밈 설계(인용구·강조)·네이버 제목·태그
    const [firmId, setFirmId] = useState("default");
    const [decor, setDecor] = useState<NaverDecor | null>(null);
    const [naverTitle, setNaverTitle] = useState("");
    const [tags, setTags] = useState<string[]>([]);
    const [decorating, setDecorating] = useState(false);
    const [decorError, setDecorError] = useState("");
    const [copiedKey, setCopiedKey] = useState("");
    // 변호사(맥디 blog_profiles) 선택 — 생성에 프로필(작성 줄·전화·문체)을 넘기고, 로펌 색·붙여넣을 사진을 정한다
    const [profiles, setProfiles] = useState<WriterProfile[]>([]);
    const [profileId, setProfileId] = useState("");
    const [imageSetId, setImageSetId] = useState("");
    const [extraImages, setExtraImages] = useState<PasteImage[]>([]);
    const [imageError, setImageError] = useState("");
    const [stitchSlot, setStitchSlot] = useState<StitchSlot>("top");
    const [stitching, setStitching] = useState(false);
    // 미리 만든 세트가 없는 변호사는 프로필에 넣어 둔 실제 사진에서 고른다(장수만 받아 두고 사진은 한 장씩 받는다)
    const [photoCounts, setPhotoCounts] = useState<{ id: string; profile: number; office: number } | null>(null);
    const [photoSeed, setPhotoSeed] = useState(0);
    const [droppedPhotos, setDroppedPhotos] = useState<string[]>([]);
    // 글 내용으로 만드는 사진(2026-12-08): 표지(변호사 사진 + 글 제목)·핵심 정리 카드 — 블로그 발행 3장 세트와 같은 조판
    const [cardsTick, setCardsTick] = useState(0);
    // 2026-12-14 대표 지시 "생성된 이미지들 글 연관된 내용이 포함되게": 핵심 정리 카드를 두 장(다른 절·다른 형식)으로, 준일 세트 변호사에게도
    const [infoCards, setInfoCards] = useState<Array<{ key: string; url: string; kicker: string; heading: string }>>([]);
    const [infoState, setInfoState] = useState<"" | "loading" | "error">("");
    const [coverCard, setCoverCard] = useState<{ key: string; url: string } | null>(null);
    const [coverLoading, setCoverLoading] = useState(false);
    const latestText = useRef({ title: "", body: "" });
    // 작성할 내용을 비우면 분야만으로 주제를 자동으로 고른다(/api/admin/claude-blog-write/auto-topic)
    const [loadingStep, setLoadingStep] = useState<"" | "topic" | "write">("");
    const [autoTopic, setAutoTopic] = useState<{ keyword: string; subKeywords: string[]; reason: string } | null>(null);
    const [autoPicked, setAutoPicked] = useState<string[]>([]);

    useEffect(() => {
        const saved = localStorage.getItem(FIRM_KEY);
        if (saved && NAVER_FIRM_STYLES.some((f) => f.id === saved)) setFirmId(saved);
        const savedSlot = localStorage.getItem(STITCH_SLOT_KEY);
        if (savedSlot === "top" || savedSlot === "end") setStitchSlot(savedSlot);
        fetch("/api/admin/blog-settings", { credentials: "include" })
            .then((r) => r.json())
            .then((d) => {
                const list: WriterProfile[] = (Array.isArray(d.profiles) ? d.profiles : [])
                    .filter((p: WriterProfile) => p.officeName && !/^(?:TestLawyer|FixTest)$/.test(p.lawyerName))
                    .map((p: WriterProfile) => ({ id: p.id, lawyerName: p.lawyerName, officeName: p.officeName, fields: p.fields || [] }));
                setProfiles(list);
                const savedProfile = localStorage.getItem(PROFILE_KEY);
                if (savedProfile && list.some((p) => p.id === savedProfile)) setProfileId(savedProfile);
            })
            .catch(() => { /* 목록을 못 읽어도 프로필 없이 쓸 수 있다 */ });
    }, []);
    const firm = NAVER_FIRM_STYLES.find((f) => f.id === firmId) || NAVER_FIRM_STYLES[0];
    const profile = profiles.find((p) => p.id === profileId) || null;
    const imageSets = useMemo(() => pasteImageSets(profileId), [profileId]);
    const imagePlan = useMemo(() => (profileId ? pasteImagePlan(profileId, `${field} ${title}`, imageSetId || undefined) : null), [profileId, field, title, imageSetId]);
    useEffect(() => {
        setDroppedPhotos([]);
        setPhotoSeed(0);
        if (!profileId) return;
        let alive = true;
        fetch(`/api/admin/blog-profiles/photo?id=${encodeURIComponent(profileId)}`, { credentials: "include" })
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => { if (alive && d) setPhotoCounts({ id: profileId, profile: Number(d.profile) || 0, office: Number(d.office) || 0 }); })
            .catch(() => { /* 사진을 못 읽으면 '사진 추가'만 쓴다 */ });
        return () => { alive = false; };
    }, [profileId]);
    const profilePhotos = useMemo(() => {
        if (!photoCounts || photoCounts.id !== profileId) return [];
        return profilePhotoPlan(profileId, photoCounts, `${field} ${title}`, photoSeed);
    }, [photoCounts, profileId, field, title, photoSeed]);
    // 홍보 이미지 세트가 있는 변호사(박윤희): 분야 1장 + 소개·상담 1장을 글마다 돌려 고른다('다른 사진'이면 다시 고름)
    const promoPhotos = useMemo(() => (profileId && !imagePlan ? promoImagePlan(profileId, `${field} ${title}`, photoSeed) : []), [profileId, imagePlan, field, title, photoSeed]);
    latestText.current = { title, body };
    const coverPhoto = profilePhotos.find((img) => img.key.startsWith("profile-"));
    const coverIndex = coverPhoto ? Number(coverPhoto.key.slice("profile-".length)) : -1;
    const coverKey = coverIndex >= 0 && title.trim() && body.trim() ? `${profileId}|${coverIndex}|${title.trim()}` : "";
    // 핵심 정리: 글을 새로 만들었을 때(또는 '다시' 눌렀을 때)만 — 본문을 고칠 때마다 부르지 않는다
    useEffect(() => {
        const { title: t, body: b } = latestText.current;
        if (!cardsTick || !profileId || !t.trim() || b.replace(/\s/g, "").length < 200) return;
        const key = `${profileId}|${t.length}|${b.length}|${cardsTick}`;
        let alive = true;
        setInfoState("loading");
        setInfoCards([]);
        const ask = (avoid?: { heading: string; kind: string }) => fetch("/api/admin/claude-blog-write/paste-cards", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ part: "info", profileId, title: t, body: b, avoid }) })
            .then(async (r) => ({ ok: r.ok, d: await r.json().catch(() => ({})) }));
        (async () => {
            // 첫 카드 → 그 카드와 다른 절·형식으로 두 번째 카드. 두 번째가 안 되면 한 장만 쓴다.
            const one = await ask();
            if (!alive) return;
            if (!one.ok || typeof one.d.image !== "string") {
                setInfoState("error"); setImageError(one.d.error ? `핵심 정리: ${one.d.error}` : "핵심 정리 카드를 만들지 못했습니다."); return;
            }
            const first = { key: `${key}|1`, url: one.d.image as string, kicker: one.d.kicker || "", heading: one.d.heading || "" };
            setInfoCards([first]);
            const two = await ask({ heading: first.heading, kind: one.d.kind || "" }).catch(() => null);
            if (!alive) return;
            if (two?.ok && typeof two.d.image === "string") setInfoCards([first, { key: `${key}|2`, url: two.d.image, kicker: two.d.kicker || "", heading: two.d.heading || "" }]);
            setInfoState("");
        })().catch(() => { if (alive) { setInfoState("error"); setImageError("핵심 정리 카드를 만들지 못했습니다."); } });
        return () => { alive = false; };
    }, [cardsTick, profileId]);
    // 표지: 고른 변호사 사진 위에 글 제목(코드 조판, AI 없음). 사진·제목이 바뀌면 다시 그린다.
    useEffect(() => {
        if (!coverKey || coverCard?.key === coverKey) return;
        let alive = true;
        const timer = setTimeout(() => {
            setCoverLoading(true);
            fetch("/api/admin/claude-blog-write/paste-cards", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ part: "cover", profileId, title: title.trim(), photoIndex: coverIndex, kicker: infoCards[0]?.kicker || "" }) })
                .then(async (r) => ({ ok: r.ok, d: await r.json().catch(() => ({})) }))
                .then(({ ok, d }) => { if (alive && ok && typeof d.image === "string") setCoverCard({ key: coverKey, url: d.image }); })
                .catch(() => { /* 표지를 못 만들면 사진 그대로 */ })
                .finally(() => { if (alive) setCoverLoading(false); });
        }, 700);
        return () => { alive = false; clearTimeout(timer); };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [coverKey]);
    // 붙일 순서: 표지(사진+제목) → 핵심 정리 2장(본문 내용) → 사무실 사진(홍보 이미지 세트가 있으면 사무실 사진 대신 홍보 2장,
    // 준일처럼 미리 만든 세트가 있으면 그 세트의 변호사 카드·상담 안내가 뒤에 붙는다). 카드가 아직 없으면 사진 그대로.
    const contentPhotos = useMemo(() => {
        if (!profilePhotos.length && !promoPhotos.length && !infoCards.length) return [];
        const people = profilePhotos.filter((img) => img.key.startsWith("profile-"));
        const office = profilePhotos.filter((img) => img.key.startsWith("office-"));
        const first = people[0];
        const cover = first && coverCard?.key === coverKey ? { key: `cover-${first.key}`, label: "표지 · 글 제목", url: coverCard.url } : first;
        const infos: PasteImage[] = infoCards.filter((c) => c.key.startsWith(`${profileId}|`))
            .map((c, i) => ({ key: `info-card-${i + 1}`, label: `핵심 정리 ${i + 1} · ${c.heading.replace(/\n/g, " ")}`, url: c.url }));
        const rest = imagePlan ? [] : promoPhotos.length ? promoPhotos
            : infos.length ? (office.length ? office.slice(0, 1) : people.slice(1, 2)) : [...office, ...people.slice(1)];
        return [cover, ...infos, ...rest].filter((img): img is PasteImage => !!img).filter((img) => !droppedPhotos.includes(img.key));
    }, [profilePhotos, promoPhotos, coverCard, coverKey, infoCards, profileId, droppedPhotos, imagePlan]);
    const hasInfoCards = contentPhotos.some((img) => img.key.startsWith("info-card-"));
    const profilePhotoTotal = photoCounts && photoCounts.id === profileId ? photoCounts.profile + photoCounts.office : 0;
    // 이어 붙일 사진 순서(위에서 아래로) — 글 내용 사진(표지·핵심 정리) → 세트 사진(변호사 카드·상담 안내) → 직접 추가한 사진.
    // 세트의 분야 소개·절차(글과 상관없는 고정 사진)는 핵심 정리 카드가 생기면 뺀다 — 카드가 없을 때만 대신 쓴다.
    const pasteList = useMemo(() => [
        ...contentPhotos.map((img) => ({ ...img, extra: false, profile: true })),
        ...(imagePlan?.slots || []).filter((s) => !hasInfoCards || s.slot === "end").map((s) => ({ ...s.image, extra: false, profile: false })),
        ...extraImages.map((img) => ({ ...img, extra: true, profile: false })),
    ], [imagePlan, contentPhotos, extraImages, hasInfoCards]);
    const stitchAi = pasteList.some((img) => img.ai);
    const stitchLink = pasteList.find((img) => img.link)?.link || "";
    const naverHtml = useMemo(() => (body ? toNaverCleanHtml(body, { title, firm, decor }) : ""), [body, title, firm, decor]);
    // 미리보기에만 사진 자리 표시(붙여넣는 HTML 에는 넣지 않는다)
    const previewHtml = useMemo(() => {
        if (!body) return "";
        if (!pasteList.length) return naverHtml;
        // 이어 붙인 사진 한 장 자리(맨 위 또는 글 끝)에만 표시 — 붙여넣는 HTML 에는 넣지 않는다
        const block = `<div class="naver-img-stitch"><span>사진 1장 · ${pasteList.length}장 이어 붙임</span>${pasteList.map((img) => `<img src="${img.url}" alt="">`).join("")}</div>`;
        return toNaverCleanHtml(body, {
            title, firm, decor,
            imageMarker: (slot: NaverImageSlot) => (slot === stitchSlot ? block : ""),
        });
    }, [body, title, firm, decor, naverHtml, pasteList, stitchSlot]);

    const todayKey = useMemo(() => new Intl.DateTimeFormat("sv-SE", {
        timeZone: "Asia/Seoul",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(new Date()), []);

    const loadTopics = async (force = false) => {
        setTopicsLoading(true);
        setTopicsError("");
        try {
            const cacheKey = `macdee:claude-blog-topics:${TOPIC_CACHE_VERSION}:${todayKey}`;
            if (!force) {
                const cached = localStorage.getItem(cacheKey);
                if (cached) {
                    const parsed = JSON.parse(cached) as TopicResponse;
                    if (parsed.fields?.some((item) => item.id === "medical")) {
                        setTopicsData(parsed);
                        setTopicsLoading(false);
                        return;
                    }
                }
            }

            const res = await fetch(`/api/admin/claude-blog-write/topics${force ? "?force=1" : ""}`, {
                credentials: "include",
            });
            const data = await res.json();
            if (!res.ok) {
                setTopicsError(data.error || "추천 주제를 불러오지 못했습니다.");
                return;
            }
            setTopicsData(data);
            localStorage.setItem(cacheKey, JSON.stringify(data));
        } catch {
            setTopicsError("추천 주제를 불러오는 중 오류가 발생했습니다.");
        } finally {
            setTopicsLoading(false);
        }
    };

    useEffect(() => {
        loadTopics();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // 공백 제외 글자 수 (목표 3000~3500)
    const charCount = body.replace(/\s/g, "").length;
    const inRange = charCount >= 3000 && charCount <= 3500;

    const handleGenerate = async () => {
        if (!content.trim() && !field.trim() && !(profile && profile.fields.length > 0)) {
            setError("분야를 고르거나 작성할 내용을 적어주세요.");
            return;
        }
        setLoading(true);
        setError("");
        setCopied(false);
        try {
            let contentToUse = content.trim();
            let fieldToUse = field.trim();
            if (!contentToUse) {
                // 내용이 비어 있으면 네이버 자동완성 세부 키워드·최근 글을 보고 전환이 잘 되는 주제를 먼저 고른다
                setLoadingStep("topic");
                setAutoTopic(null);
                const tr = await fetch("/api/admin/claude-blog-write/auto-topic", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    credentials: "include",
                    body: JSON.stringify({ field: fieldToUse, avoid: autoPicked, ...(profileId ? { profileId } : {}) }),
                });
                const td = await tr.json();
                if (!tr.ok || !td.content) {
                    setError(td.error || "주제를 자동으로 고르지 못했습니다.");
                    return;
                }
                contentToUse = td.content;
                setContent(td.content);
                if (!fieldToUse && td.field) { fieldToUse = td.field; setField(td.field); }
                setAutoTopic({ keyword: td.topic?.keyword || "", subKeywords: td.topic?.subKeywords || [], reason: td.topic?.reason || "" });
                if (td.topic?.topic) setAutoPicked((prev) => [...prev, td.topic.topic].slice(-10));
            }
            setLoadingStep("write");
            const res = await fetch("/api/admin/claude-blog-write", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({ content: contentToUse, field: fieldToUse, quick: true, ...(profileId ? { profileId } : {}) }),
            });
            const data = await res.json();
            if (!res.ok) {
                setError(data.error || "생성에 실패했습니다.");
                return;
            }
            setTitle(data.title || "");
            setBody(data.body || "");
            setDecor(null); setNaverTitle(""); setTags([]);
            setCardsTick((n) => n + 1);
            if (data.body) void runDecorate(data.title || "", data.body);
        } catch {
            setError("네트워크 오류가 발생했습니다. 잠시 후 다시 시도해주세요.");
        } finally {
            setLoading(false);
            setLoadingStep("");
        }
    };

    // 직접 쓴 글은 문장을 그대로 두고 구조(소제목·문단)만 양식이 읽는 모양으로 바꾼다. 인용구·강조는 '꾸밈 다시'를 눌렀을 때만(AI).
    const handleOwnFormat = () => {
        if (!ownBody.trim()) {
            setError("본문을 적어 주세요.");
            return;
        }
        setError("");
        setCopied(false);
        setTitle(ownTitle.trim());
        setBody(ownTextToMarkdown(ownBody));
        setDecor(null); setNaverTitle(""); setTags([]);
        setDecorError("");
        setCardsTick((n) => n + 1);
        setTimeout(() => document.getElementById("claude-blog-result")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    };

    // 원고는 그대로 두고, 네이버에 올릴 때의 인용구·강조 문장·제목·태그만 정한다(/api/admin/claude-blog-write/decorate).
    const runDecorate = async (t = title, b = body) => {
        if (!b.trim()) return;
        setDecorating(true);
        setDecorError("");
        try {
            const res = await fetch("/api/admin/claude-blog-write/decorate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({ title: t, body: b }),
            });
            const data = await res.json();
            if (!res.ok) { setDecorError(data.error || "꾸밈 설계에 실패했습니다. 구조만 적용됩니다."); return; }
            setDecor(data.decor || null);
            setNaverTitle(data.naverTitle || "");
            setTags(Array.isArray(data.tags) ? data.tags : []);
        } catch {
            setDecorError("꾸밈 설계 중 오류가 발생했습니다. 구조만 적용됩니다.");
        } finally {
            setDecorating(false);
        }
    };

    const handleCopyStyled = async () => {
        setStyledCopied(false);
        setError("");
        try {
            await copyBlogHtml(naverHtml);
            setStyledCopied(true);
            setTimeout(() => setStyledCopied(false), 2000);
        } catch {
            setError("서식 복사에 실패했습니다. 브라우저를 Chrome으로 열어보세요.");
        }
    };

    const copyText = async (key: string, text: string) => {
        try {
            await navigator.clipboard.writeText(text);
            setCopiedKey(key);
            setTimeout(() => setCopiedKey(""), 2000);
        } catch {
            setError("복사에 실패했습니다.");
        }
    };

    const chooseFirm = (id: string) => {
        setFirmId(id);
        localStorage.setItem(FIRM_KEY, id);
    };

    const chooseProfile = (id: string) => {
        setProfileId(id);
        setImageSetId("");
        if (id) localStorage.setItem(PROFILE_KEY, id); else localStorage.removeItem(PROFILE_KEY);
        const p = profiles.find((x) => x.id === id);
        const style = p ? firmStyleForOffice(p.officeName) : null;
        if (style) chooseFirm(style.id);
    };

    const chooseStitchSlot = (slot: StitchSlot) => {
        setStitchSlot(slot);
        localStorage.setItem(STITCH_SLOT_KEY, slot);
    };

    const copyStitched = async () => {
        setImageError("");
        setStitching(true);
        try {
            await copyStitchedImagesToClipboard(pasteList.map((img) => img.url));
            setCopiedKey("img:stitch");
            setTimeout(() => setCopiedKey(""), 3000);
        } catch (e) {
            setImageError(`사진 복사에 실패했습니다${e instanceof Error && e.message ? `(${e.message})` : ""}. Chrome에서 열어 다시 눌러 주세요.`);
        } finally {
            setStitching(false);
        }
    };

    // 2026-12-14 대표 지시 "한장으로 복사하는거 말고 각각 복사도 가능하게": 사진 한 장씩 클립보드로(네이버에서 Ctrl+V)
    const copyOneImage = async (img: PasteImage) => {
        setImageError("");
        try {
            await copyImageToClipboard(img.url);
            setCopiedKey(`img:${img.key}`);
            setTimeout(() => setCopiedKey(""), 3000);
        } catch (e) {
            setImageError(`사진 복사에 실패했습니다${e instanceof Error && e.message ? `(${e.message})` : ""}. Chrome에서 열어 다시 눌러 주세요.`);
        }
    };

    const addExtraImages = (files: FileList | null) => {
        if (!files?.length) return;
        const added = [...files].filter((f) => f.type.startsWith("image/")).map((f, i) => ({
            key: `extra-${Date.now()}-${i}`,
            label: f.name.replace(/\.[^.]+$/, "").slice(0, 30) || "추가 사진",
            url: URL.createObjectURL(f),
        }));
        setExtraImages((prev) => [...prev, ...added]);
    };

    const removeExtraImage = (key: string) => {
        setExtraImages((prev) => {
            const hit = prev.find((x) => x.key === key);
            if (hit) URL.revokeObjectURL(hit.url);
            return prev.filter((x) => x.key !== key);
        });
    };

    const handleCopy = async () => {
        const text = title ? `${title}\n\n${body}` : body;
        try {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            setError("복사에 실패했습니다.");
        }
    };

    const handleUseTopic = (topic: TopicSuggestion) => {
        setField(topic.fieldLabel);
        setContent([
            `[추천 주제] ${topic.topic}`,
            `[핵심 키워드] ${topic.keyword}`,
            `[검색 의도] ${topic.intent}`,
            `[글의 관점] ${topic.angle}`,
            `[본문에 반드시 넣을 쟁점]`,
            ...topic.talkingPoints.map((point, index) => `${index + 1}. ${point}`),
            `[상담 전환 포인트] ${topic.conversionPoint}`,
            topic.newsRefs.length > 0
                ? `[참고 뉴스/자료]\n${topic.newsRefs.map((ref) => `- ${ref.title}${ref.source ? ` (${ref.source})` : ""}: ${ref.url}`).join("\n")}`
                : "",
        ].filter(Boolean).join("\n\n"));
        setTitle("");
        setBody("");
        setDecor(null); setNaverTitle(""); setTags([]);
        setError("");
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const topicFields = topicsData?.fields?.length ? topicsData.fields : FALLBACK_TOPIC_FIELDS;
    const selectedTopics = topicFields.find((item) => item.id === selectedField)?.topics || [];

    return (
        <div className="max-w-5xl">
            {/* Header */}
            <div className="flex items-center gap-3 mb-2">
                <div className="w-9 h-9 rounded-lg bg-[#3563AE]/15 flex items-center justify-center">
                    <PenLine size={18} className="text-[#3563AE]" />
                </div>
                <h1 className="text-xl font-bold text-white">클로드 블로그 글쓰기</h1>
            </div>
            <p className="text-[13px] text-[#6B7280] mb-7 leading-relaxed">
                쓰고 싶은 내용을 요약해서 넣거나, 두서없이 떠오르는 대로 적어도 됩니다. Claude Opus 5.6이
                의뢰인이 상담 전화를 결심하도록 설계된 3,000~3,500자 법률 콘텐츠로 다듬어 줍니다.
            </p>

            <div className="mb-6 bg-[#0F1320] border border-[#1A2035] rounded-xl p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-amber-500/15 flex items-center justify-center">
                            <Lightbulb size={16} className="text-amber-300" />
                        </div>
                        <div>
                            <h2 className="text-[14px] font-semibold text-white">오늘의 추천 주제</h2>
                            <p className="text-[11px] text-[#6B7280]">
                                {topicsData ? `${topicsData.date} 기준` : "분야별 3개씩 자동 추천"}
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={() => loadTopics(true)}
                        disabled={topicsLoading}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#1A2035] hover:bg-[#222a44] disabled:opacity-50 text-[#9CA3B0] hover:text-white text-[12px] rounded-lg transition-colors"
                    >
                        <RefreshCw size={13} className={topicsLoading ? "animate-spin" : ""} />
                        새로고침
                    </button>
                </div>

                {topicsError && <p className="text-[13px] text-red-400 mb-3">{topicsError}</p>}

                <div className="flex gap-1.5 overflow-x-auto pb-2 mb-4">
                    {topicFields.map((item) => (
                        <button
                            key={item.id}
                            onClick={() => setSelectedField(item.id)}
                            className={`px-3 py-1.5 rounded-lg text-[12px] font-medium whitespace-nowrap transition-colors ${selectedField === item.id
                                ? "bg-[#3563AE] text-white"
                                : "bg-[#0B0F1A] border border-[#1A2035] text-[#9CA3B0] hover:text-white"
                                }`}
                        >
                            {item.label}
                        </button>
                    ))}
                </div>

                {topicsLoading && !topicsData && (
                    <div className="flex items-center gap-2 text-[12px] text-[#9CA3B0] mb-3">
                        <Loader2 size={14} className="animate-spin" />
                        최신 뉴스 기반 추천을 불러오는 중입니다. 먼저 기본 추천 주제를 표시합니다.
                    </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                    {selectedTopics.map((topic) => (
                            <div key={`${topic.fieldId}-${topic.topic}`} className="bg-[#0B0F1A] border border-[#1A2035] rounded-lg p-4">
                                <div className="flex items-start justify-between gap-3 mb-2">
                                    <h3 className="text-[14px] font-semibold text-white leading-snug">{topic.topic}</h3>
                                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 shrink-0">
                                        {topic.score}
                                    </span>
                                </div>
                                <p className="text-[12px] text-[#9CA3B0] leading-relaxed mb-3">{topic.intent}</p>
                                <div className="space-y-1.5 mb-3">
                                    {topic.titleIdeas.slice(0, 2).map((idea) => (
                                        <p key={idea} className="text-[12px] text-[#D1D5DE] leading-relaxed">“{idea}”</p>
                                    ))}
                                </div>
                                {topic.newsRefs[0] && (
                                    <a
                                        href={topic.newsRefs[0].url}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex items-center gap-1 text-[11px] text-[#6B94E0] hover:text-[#8AB4F8] mb-3 max-w-full"
                                    >
                                        <ExternalLink size={11} />
                                        <span className="truncate">{topic.newsRefs[0].source || "참고자료"}</span>
                                    </a>
                                )}
                                <button
                                    onClick={() => handleUseTopic(topic)}
                                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#1A2035] hover:bg-[#3563AE] text-[#D1D5DE] hover:text-white text-[12px] rounded-lg transition-colors"
                                >
                                    <PenLine size={13} />
                                    이 주제로 쓰기
                                </button>
                            </div>
                    ))}
                </div>
            </div>

            {/* Input */}
            <div className="bg-[#0F1320] border border-[#1A2035] rounded-xl p-5 space-y-4">
                <div className="inline-flex p-0.5 bg-[#0B0F1A] border border-[#1A2035] rounded-lg">
                    {([["ai", "AI로 글 생성"], ["own", "내가 쓴 글 → 네이버 양식만"]] as const).map(([k, label]) => (
                        <button
                            key={k}
                            onClick={() => { setMode(k); setError(""); }}
                            className={`px-3.5 py-1.5 rounded-md text-[12px] font-medium transition-colors ${mode === k ? "bg-[#3563AE] text-white" : "text-[#9CA3B0] hover:text-white"}`}
                        >
                            {label}
                        </button>
                    ))}
                </div>

                <div>
                    <label className="block text-[12px] font-medium text-[#9CA3B0] mb-1.5">
                        변호사 <span className="text-[#4B5563]">(선택 — 작성 줄·대표번호·문체·로펌 색·붙일 사진이 정해집니다)</span>
                    </label>
                    <select
                        value={profileId}
                        onChange={(e) => chooseProfile(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-[#0B0F1A] border border-[#1A2035] rounded-lg text-[14px] text-white focus:outline-none focus:border-[#3563AE] transition-colors"
                    >
                        <option value="">선택 안 함 (변호사 정보 없이 쓰기)</option>
                        {profiles.map((p) => <option key={p.id} value={p.id}>{profileLabel(p)}</option>)}
                    </select>
                    {profile && profile.fields.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 mt-2">
                            <span className="text-[11px] text-[#6B7280]">담당 분야</span>
                            {profile.fields.map((f) => (
                                <button key={f} onClick={() => setField(f)} className={`px-2 py-0.5 rounded-full text-[11px] transition-colors ${field === f ? "bg-[#3563AE] text-white" : "bg-[#1A2035] text-[#9CA3B0] hover:text-white"}`}>{f}</button>
                            ))}
                        </div>
                    )}
                </div>

                {mode === "own" ? (
                    <>
                        <div>
                            <label className="block text-[12px] font-medium text-[#9CA3B0] mb-1.5">제목</label>
                            <input
                                type="text"
                                value={ownTitle}
                                onChange={(e) => setOwnTitle(e.target.value)}
                                placeholder="네이버에 쓸 제목"
                                className="w-full px-3.5 py-2.5 bg-[#0B0F1A] border border-[#1A2035] rounded-lg text-[14px] text-white placeholder-[#4B5563] focus:outline-none focus:border-[#3563AE] transition-colors"
                            />
                        </div>
                        <div>
                            <label className="block text-[12px] font-medium text-[#9CA3B0] mb-1.5">
                                본문 <span className="text-[#4B5563]">(문장은 그대로 씁니다 — 문단 사이는 빈 줄, 소제목은 짧게 한 줄로 따로 두면 번호 상자 소제목이 됩니다)</span>
                            </label>
                            <textarea
                                value={ownBody}
                                onChange={(e) => setOwnBody(e.target.value)}
                                rows={16}
                                placeholder={"예)\n남편의 외도를 알게 된 뒤 가장 먼저 하는 일은 증거를 모으는 것입니다.\n\n상간자 소송 증거 수집\n\n카톡 대화를 몰래 보는 것만으로 처벌되지는 않지만, …"}
                                className="w-full px-3.5 py-3 bg-[#0B0F1A] border border-[#1A2035] rounded-lg text-[14px] text-white placeholder-[#4B5563] leading-relaxed focus:outline-none focus:border-[#3563AE] transition-colors resize-y"
                            />
                        </div>
                        {error && <p className="text-[13px] text-red-400">{error}</p>}
                        <button
                            onClick={handleOwnFormat}
                            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#3563AE] hover:bg-[#2A4F8A] text-white text-[14px] font-medium rounded-lg transition-colors"
                        >
                            <Wand2 size={16} /> 네이버 양식 만들기
                        </button>
                        <p className="text-[11px] text-[#6B7280] leading-relaxed">AI를 쓰지 않아 바로 만들어집니다. 인용구·강조 문장·네이버 제목·태그가 필요하면 아래 결과에서 &lsquo;꾸밈 다시&rsquo;를 누르세요(문장은 그대로, 인용구 문구만 AI가 붙입니다).</p>
                    </>
                ) : (<>
                <div>
                    <label className="block text-[12px] font-medium text-[#9CA3B0] mb-1.5">
                        분야 / 사건 유형 <span className="text-[#4B5563]">(선택)</span>
                    </label>
                    <input
                        type="text"
                        value={field}
                        onChange={(e) => setField(e.target.value)}
                        placeholder="예: 이혼·재산분할 / 형사 성범죄 / 상속 유류분 / 교통사고"
                        className="w-full px-3.5 py-2.5 bg-[#0B0F1A] border border-[#1A2035] rounded-lg text-[14px] text-white placeholder-[#4B5563] focus:outline-none focus:border-[#3563AE] transition-colors"
                    />
                </div>

                <div>
                    <label className="block text-[12px] font-medium text-[#9CA3B0] mb-1.5">
                        작성할 내용 <span className="text-[#4B5563]">(비워 두면 분야에 맞춰 상담으로 이어질 주제·세부 키워드를 자동으로 고릅니다)</span>
                    </label>
                    <textarea
                        value={content}
                        onChange={(e) => setContent(e.target.value)}
                        rows={9}
                        placeholder={
                            "비워 두면 분야(또는 변호사 담당 분야)만으로 주제를 자동으로 고릅니다.\n\n직접 쓰려면 사건 개요, 쟁점, 결과, 강조하고 싶은 점 등을 적어주세요.\n예) 음주운전 2회 적발된 의뢰인. 면허취소에 형사처벌까지 걱정. 초범 아니라 실형 가능성. 결국 벌금형으로 마무리함. 빨리 변호사 선임한 게 컸음. 양형자료 준비가 핵심이었다는 점 강조하고 싶음."
                        }
                        className="w-full px-3.5 py-3 bg-[#0B0F1A] border border-[#1A2035] rounded-lg text-[14px] text-white placeholder-[#4B5563] leading-relaxed focus:outline-none focus:border-[#3563AE] transition-colors resize-y"
                    />
                </div>

                {autoTopic && (
                    <div className="bg-[#0B0F1A] border border-[#1A2035] rounded-lg px-3 py-2 text-[12px] leading-relaxed">
                        <span className="text-[#6B7280]">자동 주제</span>{" "}
                        <b className="text-white">{autoTopic.keyword}</b>
                        {autoTopic.subKeywords.length > 0 && <span className="text-[#9CA3B0]"> · 세부 키워드 {autoTopic.subKeywords.join(", ")}</span>}
                        {autoTopic.reason && <p className="text-[#6B7280] mt-0.5">{autoTopic.reason}</p>}
                        <button onClick={() => { setContent(""); setAutoTopic(null); }} disabled={loading} className="mt-1 text-[11px] text-[#6B94E0] hover:text-white disabled:opacity-50">
                            내용 비우기 (다시 누르면 다른 주제로)
                        </button>
                    </div>
                )}

                {error && (
                    <p className="text-[13px] text-red-400">{error}</p>
                )}

                <button
                    onClick={handleGenerate}
                    disabled={loading}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#3563AE] hover:bg-[#2A4F8A] disabled:opacity-50 disabled:cursor-not-allowed text-white text-[14px] font-medium rounded-lg transition-colors"
                >
                    {loading ? (
                        <>
                            <Loader2 size={16} className="animate-spin" />
                            {loadingStep === "topic" ? "주제·세부 키워드 고르는 중… (20초 안팎)" : "글을 쓰는 중… (3~6분 걸립니다)"}
                        </>
                    ) : (
                        <>
                            <Sparkles size={16} />
                            {content.trim() ? "글 생성하기" : "주제 자동 선택 + 글 생성"}
                        </>
                    )}
                </button>
                </>)}
            </div>

            {/* Output */}
            {(title || body) && (
                <div id="claude-blog-result" className="mt-6 bg-[#0F1320] border border-[#1A2035] rounded-xl p-5">
                    <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2.5">
                            <span className="text-[13px] font-medium text-white">{mode === "own" ? "내 글" : "생성 결과"}</span>
                            <span
                                className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${inRange
                                    ? "bg-emerald-500/15 text-emerald-400"
                                    : "bg-amber-500/15 text-amber-400"
                                    }`}
                            >
                                공백 제외 {charCount.toLocaleString()}자
                                {inRange ? " · 적정" : " · 3,000~3,500 권장"}
                            </span>
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                onClick={handleCopyStyled}
                                disabled={!naverHtml}
                                title="번호 상자 소제목·짧은 문단·강조색·인용구가 적용된 상태로 네이버 본문에 붙여넣어집니다"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#3563AE] hover:bg-[#2d559a] disabled:opacity-50 text-white text-[12px] rounded-lg transition-colors"
                            >
                                {styledCopied ? <Check size={13} /> : <Copy size={13} />}
                                {styledCopied ? "복사됨" : "네이버 양식 복사"}
                            </button>
                            <button
                                onClick={handleCopy}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1A2035] hover:bg-[#222a44] text-[#9CA3B0] hover:text-white text-[12px] rounded-lg transition-colors"
                            >
                                {copied ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
                                {copied ? "복사됨" : "원문 복사"}
                            </button>
                        </div>
                    </div>

                    <div>
                        <label className="block text-[11px] font-medium text-[#6B7280] mb-1.5">제목</label>
                        <input
                            type="text"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            className="w-full px-3.5 py-2.5 mb-4 bg-[#0B0F1A] border border-[#1A2035] rounded-lg text-[15px] font-semibold text-white focus:outline-none focus:border-[#3563AE] transition-colors"
                        />

                        <label className="block text-[11px] font-medium text-[#6B7280] mb-1.5">본문 (수정 가능)</label>
                        <textarea
                            value={body}
                            onChange={(e) => setBody(e.target.value)}
                            rows={24}
                            className="w-full px-3.5 py-3 bg-[#0B0F1A] border border-[#1A2035] rounded-lg text-[14px] text-[#D1D5DE] leading-[1.8] focus:outline-none focus:border-[#3563AE] transition-colors resize-y"
                        />
                    </div>

                    {/* 네이버 깔끔 양식 */}
                    <div className="mt-6 pt-5 border-t border-[#1A2035]">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-3">
                            <div className="flex items-center gap-2.5">
                                <span className="text-[13px] font-medium text-white">네이버 양식</span>
                                {decorating ? (
                                    <span className="inline-flex items-center gap-1 text-[11px] text-[#9CA3B0]"><Loader2 size={12} className="animate-spin" /> 인용구·강조 문장 고르는 중…</span>
                                ) : decor ? (
                                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400">
                                        인용구 {(decor.hook ? 1 : 0) + (decor.keys?.length || 0) + (decor.summary ? 1 : 0)} · 강조 {decor.marks?.length || 0}
                                    </span>
                                ) : (
                                    <span className="text-[11px] text-[#6B7280]">구조만 적용(인용구·강조 없음)</span>
                                )}
                            </div>
                            <div className="flex items-center gap-2">
                                <label className="text-[11px] text-[#6B7280]">로펌 색</label>
                                <span className="w-3.5 h-3.5 rounded-sm" style={{ backgroundColor: firm.labelBg }} />
                                <select
                                    value={firmId}
                                    onChange={(e) => chooseFirm(e.target.value)}
                                    className="px-2 py-1.5 bg-[#0B0F1A] border border-[#1A2035] rounded-lg text-[12px] text-white focus:outline-none focus:border-[#3563AE]"
                                >
                                    {NAVER_FIRM_STYLES.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
                                </select>
                                <button
                                    onClick={() => runDecorate()}
                                    disabled={decorating || !body.trim()}
                                    title="본문을 고친 뒤 인용구·강조 문장·제목·태그를 다시 고릅니다"
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1A2035] hover:bg-[#222a44] disabled:opacity-50 text-[#9CA3B0] hover:text-white text-[12px] rounded-lg transition-colors"
                                >
                                    <Wand2 size={13} /> 꾸밈 다시
                                </button>
                            </div>
                        </div>
                        {decorError && <p className="text-[12px] text-amber-400 mb-3">{decorError}</p>}

                        {(naverTitle || tags.length > 0) && (
                            <div className="grid gap-2 mb-3">
                                {naverTitle && (
                                    <div className="flex items-center gap-2 bg-[#0B0F1A] border border-[#1A2035] rounded-lg px-3 py-2">
                                        <span className="text-[11px] text-[#6B7280] shrink-0">네이버 제목</span>
                                        <span className="text-[13px] text-white flex-1 min-w-0 truncate">{naverTitle}</span>
                                        <span className={`text-[11px] shrink-0 ${[...naverTitle].length === 30 ? "text-emerald-400" : "text-amber-400"}`}>{[...naverTitle].length}자</span>
                                        <button onClick={() => copyText("title", naverTitle)} className="text-[11px] text-[#6B94E0] hover:text-white shrink-0">{copiedKey === "title" ? "복사됨" : "복사"}</button>
                                    </div>
                                )}
                                {tags.length > 0 && (
                                    <div className="flex items-center gap-2 bg-[#0B0F1A] border border-[#1A2035] rounded-lg px-3 py-2">
                                        <span className="text-[11px] text-[#6B7280] shrink-0">태그</span>
                                        <span className="text-[12px] text-[#D1D5DE] flex-1 min-w-0 truncate">{tags.map((t) => `#${t}`).join(" ")}</span>
                                        <button onClick={() => copyText("tags", tags.join(","))} className="text-[11px] text-[#6B94E0] hover:text-white shrink-0">{copiedKey === "tags" ? "복사됨" : "복사"}</button>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* 사진 붙여넣기 — 네이버는 글과 섞인 사진을 받지 않아 클립보드로 따로 넘긴다. 2026-12-08부터 모든 사진을 세로로 이어 붙인 한 장 */}
                        <div className="mb-3 bg-[#0B0F1A] border border-[#1A2035] rounded-lg p-3">
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                                <span className="text-[12px] font-medium text-white">사진 붙여넣기</span>
                                <div className="flex items-center gap-2">
                                    {profilePhotoTotal > 1 && (
                                        <button
                                            onClick={() => { setPhotoSeed((n) => n + 1); setDroppedPhotos([]); }}
                                            title="프로필에 넣어 둔 사진에서 다시 고릅니다"
                                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#1A2035] hover:bg-[#222a44] text-[#9CA3B0] hover:text-white text-[11px] rounded-lg transition-colors"
                                        >
                                            <RefreshCw size={12} /> 다른 사진 ({profilePhotoTotal}장 중)
                                        </button>
                                    )}
                                    {imageSets.length > 0 && (
                                        <>
                                            <label className="text-[11px] text-[#6B7280]">사진 세트</label>
                                            <select
                                                value={imagePlan?.setId || ""}
                                                onChange={(e) => setImageSetId(e.target.value)}
                                                className="px-2 py-1 bg-[#0F1320] border border-[#1A2035] rounded-lg text-[12px] text-white focus:outline-none focus:border-[#3563AE]"
                                            >
                                                {imageSets.map((st) => <option key={st.id} value={st.id}>{st.label}</option>)}
                                            </select>
                                        </>
                                    )}
                                    <label className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#1A2035] hover:bg-[#222a44] text-[#9CA3B0] hover:text-white text-[11px] rounded-lg cursor-pointer transition-colors">
                                        <ImagePlus size={12} /> 사진 추가
                                        <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => { addExtraImages(e.target.files); e.target.value = ""; }} />
                                    </label>
                                </div>
                            </div>
                            {pasteList.length === 0 ? (
                                <p className="text-[11px] text-[#6B7280] leading-relaxed">
                                    {!profileId ? "변호사를 고르면 그 변호사 프로필 사진이 나옵니다." : profilePhotoTotal > 0 ? "고른 사진을 모두 뺐습니다. '다른 사진'을 누르면 다시 고릅니다." : "이 변호사 프로필에 넣어 둔 사진이 없습니다."} &lsquo;사진 추가&rsquo;로 가진 사진을 넣으면 순서대로 한 장으로 이어 붙입니다.
                                </p>
                            ) : (
                                <>
                                    <div className="flex gap-2 overflow-x-auto pb-1">
                                        {pasteList.map((img, i) => (
                                            <div key={img.key} className="shrink-0 w-[92px] bg-[#0F1320] border border-[#1A2035] rounded-lg overflow-hidden">
                                                <div className="relative aspect-[4/5] bg-[#05070d]">
                                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                                    <img src={img.url} alt={img.label} className="w-full h-full object-cover" loading="lazy" />
                                                    <span className="absolute top-1 left-1 px-1 py-0.5 rounded bg-black/70 text-[10px] text-white">{i + 1}</span>
                                                    {(img.extra || img.profile) && (
                                                        <button onClick={() => (img.extra ? removeExtraImage(img.key) : setDroppedPhotos((prev) => [...prev, img.key]))} className="absolute top-1 right-1 p-0.5 rounded bg-black/70 text-white" title="빼기"><X size={11} /></button>
                                                    )}
                                                </div>
                                                <p className="px-1.5 pt-1 text-[10px] text-[#9CA3B0] truncate" title={img.label}>{img.label}</p>
                                                <button onClick={() => copyOneImage(img)} className="w-full px-1.5 pb-1.5 pt-0.5 inline-flex items-center justify-center gap-1 text-[10px] text-[#6B94E0] hover:text-white" title="이 사진만 복사 — 네이버에서 Ctrl+V">
                                                    {copiedKey === `img:${img.key}` ? <><Check size={10} /> 복사됨</> : <><Copy size={10} /> 이 사진 복사</>}
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                    <div className="mt-2 flex flex-wrap items-center gap-2">
                                        <button
                                            onClick={copyStitched}
                                            disabled={stitching}
                                            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#3563AE] hover:bg-[#2d559a] disabled:opacity-60 text-white text-[12px] font-medium rounded-lg transition-colors"
                                        >
                                            {stitching ? <Loader2 size={13} className="animate-spin" /> : copiedKey === "img:stitch" ? <Check size={13} /> : <Copy size={13} />}
                                            {stitching ? "이어 붙이는 중…" : copiedKey === "img:stitch" ? "복사됨 — 네이버에서 Ctrl+V" : `사진 ${pasteList.length}장을 한 장으로 복사`}
                                        </button>
                                        <label className="text-[11px] text-[#6B7280]">자리</label>
                                        <select
                                            value={stitchSlot}
                                            onChange={(e) => chooseStitchSlot(e.target.value as StitchSlot)}
                                            className="px-2 py-1 bg-[#0F1320] border border-[#1A2035] rounded-lg text-[12px] text-white focus:outline-none focus:border-[#3563AE]"
                                        >
                                            {(Object.keys(STITCH_SLOT_LABEL) as StitchSlot[]).map((k) => <option key={k} value={k}>{STITCH_SLOT_LABEL[k]}</option>)}
                                        </select>
                                        {stitchLink && (
                                            <button onClick={() => copyText("link:stitch", stitchLink)} className="text-[11px] text-[#6B94E0] hover:text-white">
                                                {copiedKey === "link:stitch" ? "복사됨" : `사진 링크 복사 (${stitchLink.replace(/^tel:/, "전화 ")})`}
                                            </button>
                                        )}
                                    </div>
                                    {profileId && body.trim() && (
                                        <p className="mt-1.5 text-[10px] text-[#6B7280]">
                                            {infoState === "loading" ? (infoCards.length ? "두 번째 핵심 정리 카드를 만드는 중…(10~30초)" : "본문으로 핵심 정리 카드를 만드는 중…(10~30초)") : coverLoading ? "표지에 글 제목을 넣는 중…" : hasInfoCards ? `표지(변호사 사진 + 글 제목) · 핵심 정리 ${infoCards.length}장(본문 내용) 뒤에 ${imagePlan ? "변호사 카드·상담 안내" : promoPhotos.length ? "홍보 이미지" : "사무실 사진"} 순서입니다.` : ""}
                                            {infoState !== "loading" && (
                                                <button onClick={() => setCardsTick((n) => n + 1)} className="ml-1.5 text-[#6B94E0] hover:text-white">
                                                    {infoCards.length ? "본문 고친 뒤 핵심 정리 다시" : "핵심 정리 카드 만들기"}
                                                </button>
                                            )}
                                        </p>
                                    )}
                                    {stitchAi && <p className="mt-1.5 text-[10px] text-[#6B7280]">AI로 만든 사진이 들어 있어, 붙인 뒤 사진을 눌러 &lsquo;AI 활용&rsquo;을 켭니다.</p>}
                                </>
                            )}
                            {imageError && <p className="text-[11px] text-amber-400 mt-2">{imageError}</p>}
                        </div>

                        <p className="text-[12px] text-[#9CA3B0] leading-relaxed mb-3">
                            ① <b className="text-white">네이버 양식 복사</b> → 네이버 글쓰기 본문에 붙여넣기(Ctrl+V) → 본문을 한 번 클릭하고 <b className="text-white">Ctrl+A 두 번</b> → 글꼴 <b className="text-white">마루부리</b>.
                            네이버가 붙여넣은 글의 글꼴은 나눔고딕·명조만 받아들여 이 한 번은 직접 바꿔야 합니다. 인용구는 기본형(큰따옴표)으로 들어갑니다.
                            {pasteList.length > 0 && <> ② <b className="text-white">사진 {pasteList.length}장을 한 장으로 복사</b>(따로 붙이려면 사진마다 &lsquo;이 사진 복사&rsquo;) → {stitchSlot === "top" ? "본문 맨 앞을 클릭" : "본문 맨 끝을 클릭"} → Ctrl+V. 사진들이 세로로 이어진 한 장으로 네이버에 직접 올라갑니다.{stitchAi ? " 붙인 뒤 사진을 눌러 AI 활용을 켭니다." : ""}{stitchLink ? " 사진을 눌러 링크(전화)를 넣습니다." : ""}</>}
                        </p>
                        {previewHtml && (
                            <div className="rounded-lg bg-white p-6 max-h-[640px] overflow-y-auto naver-clean-preview" dangerouslySetInnerHTML={{ __html: previewHtml }} />
                        )}
                        <style>{`
                            .naver-clean-preview { color:#222; font-family:'MaruBuri','Nanum Myeongjo',serif; max-width:740px; }
                            .naver-clean-preview p { margin:0; }
                            .naver-clean-preview table td { padding:6px 14px; }
                            .naver-clean-preview blockquote { margin:18px 0; padding:14px 22px; text-align:center; font-family:'Nanum Myeongjo',serif; font-size:19px; color:#333; border:0; }
                            .naver-clean-preview blockquote::before { content:'\\201C'; display:block; font-size:34px; line-height:1; color:#bbb; }
                            .naver-clean-preview hr { border:0; border-top:1px solid #ddd; margin:22px 0; }
                            .naver-clean-preview .naver-img-stitch { margin:14px auto; width:240px; padding:6px; border:2px dashed #3563AE; border-radius:8px; background:#f3f7ff; font-family:Pretendard,sans-serif; }
                            .naver-clean-preview .naver-img-stitch img { display:block; width:100%; height:auto; }
                            .naver-clean-preview .naver-img-stitch span { display:block; margin-bottom:6px; font-size:12px; font-weight:700; color:#1d3f7a; text-align:center; }
                        `}</style>
                    </div>
                </div>
            )}
        </div>
    );
}
