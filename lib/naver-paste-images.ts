// 2026-12-07 대표 지시 "이미지도 바로 붙여넣을 수 있게": 클로드 블로그 글쓰기 → 네이버 붙여넣기용 사진.
//
// 스마트에디터 실측(2026-12-07): 붙여넣는 HTML 속 <img>(외부 주소)는 외부 링크로만 남아 네이버에 올라가지 않고,
// data: 주소 사진을 글과 섞어 붙이면 사진이 통째로 빠진다. 사진 '파일'(image/png)만 클립보드에 있을 때만 네이버가 직접 올린다.
// → 글은 '네이버 양식 복사'로 한 번, 사진은 자리마다 '사진 복사' 버튼으로 한 장씩 붙인다.
//
// 사진 원본은 Supabase 공개 버킷 card-covers/naver-paste/<로펌>/ 에 있다(원본 폴더 C:/클로드/준일-블로그-이미지).
// 자리 배치는 자동 발행기(C:/클로드/naver-autopost/run-junil.sh)와 같다:
//   맨 위 = 분야 A(분야 소개) · 중반 = 분야 B(절차) · 끝 = 담당 변호사 스튜디오 카드(AI 활용) · 맨 끝 = 공통 05 상담 안내(전화 링크)

import type { NaverImageSlot } from "@/lib/blog-naver-clean";

export interface PasteImage {
    key: string;
    label: string;
    url: string;
    /** AI로 만든 사진 — 붙인 뒤 사진의 'AI 활용'을 켠다 */
    ai?: boolean;
    /** 사진에 걸 링크(예: tel:) */
    link?: string;
}

export interface PasteImageSet {
    id: string;
    label: string;
}

export interface PasteImagePlan {
    setId: string;
    slots: Array<{ slot: NaverImageSlot; image: PasteImage }>;
}

const BASE = `${process.env.NEXT_PUBLIC_SUPABASE_URL || ""}/storage/v1/object/public/card-covers/naver-paste`;

/** 법률사무소 준일(blog_profiles.id) */
export const JUNIL_PROFILE_ID = "mxcou8h9n73jc";

const JUNIL_SETS: Array<PasteImageSet & { file: string; match: RegExp; lawyers: string[] }> = [
    { id: "crim", label: "형사", file: "crim", match: /./, lawyers: ["moon", "kim", "han", "cha"] },
    { id: "civil", label: "손해배상·부동산", file: "civil", match: /재개발|재건축|부동산|임대차|전세|월세|보증금|권리금|손해배상|건설|조합|분양|매매|명도/, lawyers: ["kim", "moon"] },
    { id: "dui", label: "음주·사이버·학교폭력", file: "dui", match: /음주|면허|술타기|사이버|명예훼손|모욕|악플|학교폭력|학폭/, lawyers: ["han", "cha"] },
];
const JUNIL_LAWYER_NAME: Record<string, string> = { kim: "김준우", moon: "문호준", cha: "차현준", han: "한석일" };

function hashOf(s: string): number {
    let h = 2166136261;
    for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
    return h;
}

/** 이 프로필에 미리 만든 사진 세트가 있으면 세트 목록을 준다. */
export function pasteImageSets(profileId: string): PasteImageSet[] {
    if (profileId === JUNIL_PROFILE_ID) return JUNIL_SETS.map(({ id, label }) => ({ id, label }));
    return [];
}

/** 글 분야·제목으로 세트를 고르고(setId 를 주면 그 세트) 자리별 사진을 정한다. 세트가 없는 프로필이면 null. */
export function pasteImagePlan(profileId: string, topicText: string, setId?: string): PasteImagePlan | null {
    if (profileId !== JUNIL_PROFILE_ID) return null;
    const dir = `${BASE}/junil`;
    const set = JUNIL_SETS.find((s) => s.id === setId)
        || JUNIL_SETS.slice(1).find((s) => s.match.test(topicText))
        || JUNIL_SETS[0];
    // 끝 사진(담당 변호사 카드)은 글마다 돌려 쓴다 — 같은 제목이면 같은 카드
    // 2026-12-20 대표 지시 "당분간 블로그 포스팅용 사진은 오늘 생성하고 선택한 사진들 위주로": 화보 카드 e1~e5(제미나이 ②③ · 챗GPT ②③④)만 돌린다.
    // 옛 스튜디오 카드 lawyer-<키>-1~3.jpg 는 버킷에 그대로 있다(되돌릴 때 e 를 빼고 [1, 2, 3]).
    const cards = set.lawyers.flatMap((k) => [1, 2, 3, 4, 5].map((n) => ({ k, n: `e${n}` })));
    const card = cards[hashOf(topicText || set.id) % cards.length];
    return {
        setId: set.id,
        slots: [
            { slot: "top", image: { key: `${set.file}-a`, label: `${set.label} 분야 소개`, url: `${dir}/${set.file}-a.jpg` } },
            { slot: "middle", image: { key: `${set.file}-b`, label: `${set.label} 절차`, url: `${dir}/${set.file}-b.jpg` } },
            { slot: "end", image: { key: `lawyer-${card.k}-${card.n}`, label: `${JUNIL_LAWYER_NAME[card.k]} 변호사 카드`, url: `${dir}/lawyer-${card.k}-${card.n}.jpg`, ai: true } },
            { slot: "end", image: { key: "common-05", label: "상담 안내", url: `${dir}/common-05-contact.jpg`, link: "tel:02-6951-1355" } },
        ],
    };
}

/** 변호사 박윤희 법률사무소(blog_profiles.id) */
export const PARK_YUNHEE_PROFILE_ID = "mxe56jokr4zzj";

// 2026-12-13 대표 지시 "박윤희 이미지 반영": 홈페이지 A안 톤 홍보 이미지 20장(원본 C:/클로드/박윤희-블로그/홍보이미지, 소스 _src/cards.html).
// 글마다 2장 — 글 분야에 맞는 1장 + 소개·상담 1장. 배경을 힉스필드로 만든 장(ai)은 붙인 뒤 'AI 활용'을 켠다.
const PARK_PROMO: Record<number, { label: string; ai?: boolean }> = {
    1: { label: "19년 부장검사" }, 2: { label: "주요 경력" }, 3: { label: "대검 형사4과장", ai: true }, 4: { label: "여성아동범죄조사부 부장검사" },
    5: { label: "스토킹처벌법 벌칙 해설 집필", ai: true }, 6: { label: "좋은 성범죄 변호사의 3가지 조건" }, 7: { label: "스토킹 잠정조치", ai: true },
    8: { label: "스토킹 피해자·피의자 대응" }, 9: { label: "스토킹은 연인 문제만이 아님", ai: true }, 10: { label: "아동학대 변호사의 역할", ai: true },
    11: { label: "아동 권리와 교사·보호자 권익" }, 12: { label: "직접 상담·직접 변론" }, 13: { label: "상담은 단순한 청취가 아님" },
    14: { label: "사건의 디테일", ai: true }, 15: { label: "부대변인 언론보도 대응", ai: true }, 16: { label: "인사말" }, 17: { label: "인사말 2" },
    18: { label: "학력·자격" }, 19: { label: "상담 안내", ai: true }, 20: { label: "1:1 상담" },
};
const PARK_TOPIC_GROUPS: Array<{ match: RegExp; nums: number[] }> = [
    { match: /스토킹|접근금지|잠정조치|교제폭력|집착|따라다|미행/, nums: [5, 7, 9] },
    { match: /아동|학대|교사|어린이집|유치원|보호자|훈육/, nums: [10] },
    { match: /./, nums: [3, 6, 14] },
];
// 2026-12-15 대표 지시 "영상 캡쳐한 거 같은 변호사 사진은 넣지 마, 깔끔한 프로필 사진만": 유튜브 캡처 사진이 들어간 04·08·11·18 은 돌리지 않는다.
const PARK_INTRO = [1, 2, 12, 13, 15, 16, 17, 19, 20];

/** 홍보 이미지 세트가 있는 변호사면 글마다 돌려 고른 2장(분야 1 + 소개·상담 1). 없으면 빈 목록. 같은 제목·같은 seed 면 같은 사진. */
export function promoImagePlan(profileId: string, topicText: string, seed = 0): PasteImage[] {
    if (profileId !== PARK_YUNHEE_PROFILE_ID) return [];
    const group = PARK_TOPIC_GROUPS.find((g) => g.match.test(topicText)) || PARK_TOPIC_GROUPS[PARK_TOPIC_GROUPS.length - 1];
    const h = hashOf(`${profileId}|promo|${topicText}|${seed}`);
    const a = group.nums[h % group.nums.length];
    const b = PARK_INTRO[Math.floor(h / 7) % PARK_INTRO.length];
    const img = (n: number): PasteImage => {
        const id = String(n).padStart(2, "0");
        return { key: `promo-${id}`, label: `홍보 ${id} · ${PARK_PROMO[n].label}`, url: `${BASE}/parkyunhee/promo-${id}.jpg`, ai: PARK_PROMO[n].ai };
    };
    return [img(a), img(b)];
}

/**
 * 미리 만든 세트가 없는 변호사(2026-12-08): 맥디 변호사 프로필에 넣어 둔 실제 사진에서 글마다 돌려 고른다.
 * 인물 → 사무실 → 인물 순 3장(사무실 사진이 없으면 인물 3장). 같은 제목·같은 seed 면 같은 사진. 사진은 /api/admin/blog-profiles/photo 가 한 장씩 준다.
 */
export function profilePhotoPlan(profileId: string, counts: { profile: number; office: number }, topicText: string, seed = 0): PasteImage[] {
    const url = (kind: "profile" | "office", i: number) => `/api/admin/blog-profiles/photo?id=${encodeURIComponent(profileId)}&kind=${kind}&i=${i}`;
    const P = counts.profile, O = counts.office;
    if (P <= 0 && O <= 0) return [];
    let h = hashOf(`${profileId}|${topicText}|${seed}`);
    const next = (n: number) => { const v = h % n; h = Math.floor(h / n) + 0x9e3779b1 * (v + 1) >>> 0; return v; };
    const people: number[] = [];
    const want = Math.min(P, O > 0 ? 2 : 3);
    for (let tries = 0; people.length < want && tries < 40; tries++) {
        const i = next(P);
        if (!people.includes(i)) people.push(i);
    }
    for (let i = 0; people.length < want; i++) if (!people.includes(i)) people.push(i);
    const person = (i: number): PasteImage => ({ key: `profile-${i}`, label: `변호사 사진 ${i + 1}`, url: url("profile", i) });
    const out: PasteImage[] = [];
    if (people.length) out.push(person(people[0]));
    if (O > 0) { const o = next(O); out.push({ key: `office-${o}`, label: `사무실 사진 ${o + 1}`, url: url("office", o) }); }
    for (const i of people.slice(1)) out.push(person(i));
    return out;
}

/**
 * 2026-12-08 대표 지시 "이미지는 한장으로 쭉 이어붙여줘": 사진들을 순서대로 세로로 이어 붙인 PNG 한 장.
 * 같은 날 실측 — 1440x7204 PNG 를 클립보드에서 Ctrl+V 하면 네이버가 잘림 없이 한 장으로 올린다(blogfiles.pstatic.net).
 * 폭은 가장 넓은 사진(최대 width)에 맞추고, 좁은 사진은 그 폭으로 늘린다. 캔버스 한 변 한계(약 3만 px)를 넘으면 폭을 줄인다.
 */
export async function stitchImagesToPng(urls: string[], width = 1440): Promise<Blob> {
    if (!urls.length) throw new Error("붙일 사진이 없습니다");
    const bmps = await Promise.all(urls.map(async (url) => {
        const res = await fetch(url, { mode: "cors" });
        if (!res.ok) throw new Error(`사진을 받지 못했습니다(${res.status})`);
        return createImageBitmap(await res.blob());
    }));
    try {
        let w = Math.min(width, Math.max(...bmps.map((b) => b.width)));
        const total = (ww: number) => bmps.reduce((sum, b) => sum + Math.round(b.height * (ww / b.width)), 0);
        const MAX_H = 30000;
        if (total(w) > MAX_H) w = Math.floor(w * (MAX_H / total(w)));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = total(w);
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("그리기 실패");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.imageSmoothingQuality = "high";
        let y = 0;
        for (const b of bmps) {
            const h = Math.round(b.height * (w / b.width));
            ctx.drawImage(b, 0, y, w, h);
            y += h;
        }
        return await new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("PNG 변환 실패"))), "image/png"));
    } finally {
        bmps.forEach((b) => b.close());
    }
}

/** 이어 붙인 사진 한 장을 클립보드에 넣는다(사용자 클릭 직후 ClipboardItem 을 만들고 내용은 약속으로 넘긴다). */
export async function copyStitchedImagesToClipboard(urls: string[]): Promise<void> {
    await navigator.clipboard.write([new ClipboardItem({ "image/png": stitchImagesToPng(urls) })]);
}

/**
 * 사진을 PNG 로 바꿔 클립보드에 넣는다(네이버 편집기에 Ctrl+V 하면 사진으로 올라간다).
 * 클릭 직후 ClipboardItem 을 만들어 두고 내용은 약속(Promise)으로 넘겨야 사용자 동작이 끊기지 않는다.
 */
export async function copyImageToClipboard(url: string, maxWidth = 1440): Promise<void> {
    const png = (async () => {
        const res = await fetch(url, { mode: "cors" });
        if (!res.ok) throw new Error(`사진을 받지 못했습니다(${res.status})`);
        const bmp = await createImageBitmap(await res.blob());
        const scale = Math.min(1, maxWidth / bmp.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(bmp.width * scale);
        canvas.height = Math.round(bmp.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("그리기 실패");
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
        bmp.close();
        return await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("PNG 변환 실패"))), "image/png"));
    })();
    await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
}
