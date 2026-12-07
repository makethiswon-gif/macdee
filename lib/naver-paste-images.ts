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
    const cards = set.lawyers.flatMap((k) => [1, 2, 3].map((n) => ({ k, n })));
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
