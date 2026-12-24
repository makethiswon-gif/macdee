// 맥디 블로그 체크 — 화면과 서버가 같이 쓰는 형식·낱말표.

export type Status = "good" | "soso" | "bad" | "wait";
export type RankResult = { rank: number | null; of: number; limited: boolean; pc: number | null; mo: number | null; sum: number | null; at: string };
export type Post = {
    no: string; title: string; date: string; cat: string; likes: number; comments: number; photos: number; tags: string[];
    st?: Status; rank?: number | null; limited?: boolean; checkedAt?: string | null; titleChangedAt?: string; oldTitle?: string;
    score?: number; force?: boolean; ranks?: Record<string, RankResult>; history?: { st: Status; at: string }[];
};
export type Blog = {
    id: string; name?: string; topic?: string; influencer?: boolean; today: number | null; total: number | null; neighbors: number | null; avg: number | null;
    level: number; exp: number; score: number; month: number; rate: number | null; parts: { n: string; max: number; v: number }[];
    visitors: { d: string; n: number }[]; totals: Record<string, number>; posts: Post[]; updatedAt: string; error?: string;
};
export type Worker = { at: string; doing: string; used: number; limit: number; blockedUntil: string | null; ads: boolean; open?: boolean; tts: boolean; left: number };
export type Managed = { id: string; label: string };
export type Job = { id: string; type: JobType; input: Record<string, unknown>; status: "queued" | "running" | "done" | "error"; progress?: string; error?: string; result?: unknown; createdAt?: string; doneAt?: string };
export type HotItem = { k: string; traffic: string; news?: { t: string; u: string; s: string }[] };
export type Hot = { at: string; items: HotItem[] };

export const JOB_TYPES = ["blogs", "refresh", "recheck", "rank", "keyword", "kwindex", "gold", "recommend", "infinite", "level", "tts"] as const;
export type JobType = (typeof JOB_TYPES)[number];

/** 처음 열었을 때의 관리 블로그. 화면의 '블로그 관리'에서 바꾼다. */
export const DEFAULT_BLOGS: Managed[] = [
    { id: "lawandlow", label: "정음 천안" },
    { id: "lawstudypage", label: "정음 법학한쪽" },
    { id: "whileaway", label: "그날 이지은" },
    { id: "calla-law-blog", label: "카라 유지은" },
    { id: "wonillaw", label: "액시스 오승준" },
    { id: "junillawfirm", label: "준일" },
    { id: "parkuni-law", label: "박윤희" },
];

/** "https://blog.naver.com/abc/123", "blog.naver.com/abc", "abc" → "abc" */
export function blogIdOf(text: string): string | null {
    const t = text.trim();
    const m = t.match(/blog\.naver\.com\/(?:PostList\.naver\?blogId=|PostView\.naver\?blogId=)?([\w-]{2,40})/i);
    if (m) return m[1];
    return /^[\w-]{2,40}$/.test(t) ? t : null;
}

export type BanGroup = { key: string; label: string; why: string; words: string[] };
export const BAN_WORDS: BanGroup[] = [
    { key: "hide", label: "검색에서 막히는 말", why: "로그인하지 않은 검색에서 결과가 0건으로 나온 말(2026-12-25 실측)", words: ["불법촬영", "필로폰", "불법 토토", "불법토토"] },
    { key: "avoid", label: "피하기로 한 말", why: "민감 단어로 보고 쓰지 않기로 한 말", words: ["마약", "투약"] },
    { key: "ad", label: "변호사 광고규정 확인", why: "결과 보장·최상급·비교로 읽힐 수 있는 말", words: ["100%", "보장", "최고", "최초", "유일", "1위", "1등", "승소율", "무조건", "전액 환불", "업계", "전문변호사", "전문 변호사"] },
];
export const findBan = (text: string) => BAN_WORDS.flatMap((g) => g.words.filter((w) => text.includes(w)).map((w) => ({ w, g })));

export const STATUS_LABEL: Record<Status, string> = { good: "Good", soso: "SoSo", bad: "Bad", wait: "대기" };
export const STATUS_HELP: Record<Status, string> = {
    good: "제목으로 검색하면 나옵니다",
    soso: "제목을 따옴표로 묶으면 안 나오고, 그냥 검색하면 나옵니다",
    bad: "제목으로 검색해도 나오지 않습니다",
    wait: "올리거나 고친 지 얼마 안 돼 아직 판단하지 않습니다",
};
