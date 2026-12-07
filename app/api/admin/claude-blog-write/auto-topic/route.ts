import { NextResponse } from "next/server";
import { verifyAdminToken as verifyAdmin } from "@/lib/admin-auth";
import { createAdminClient } from "@/lib/supabase/server";
import { validProfileId } from "@/lib/blog-strengths";
import { autoTopicContent, collectSuggestions, naverRecentTitles, pickAutoTopic, seedTerms } from "@/lib/blog-auto-topic";

// 2026-12-07: '클로드 블로그 글쓰기'에서 작성할 내용을 비우면 분야(또는 변호사 담당 분야)만으로 주제를 자동으로 고른다
// (네이버 자동완성 세부 키워드 + 최근 글 겹침 피하기 + 상담 전환 기준). lib/blog-auto-topic.ts
export const maxDuration = 120;

function kstToday(): string {
    const k = new Date(Date.now() + 9 * 3600e3);
    return `${k.getUTCFullYear()}년 ${k.getUTCMonth() + 1}월 ${k.getUTCDate()}일`;
}

export async function POST(request: Request) {
    if (!verifyAdmin(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) return NextResponse.json({ error: "ANTHROPIC_API_KEY가 설정되지 않았습니다." }, { status: 500 });
    try {
        const { field, profileId, avoid } = await request.json();
        // 같은 화면에서 이미 자동으로 고른 주제(다시 고를 때 피함)
        const avoidTopics = Array.isArray(avoid) ? avoid.filter((x): x is string => typeof x === "string").map((x) => x.slice(0, 200)).slice(0, 10) : [];
        if ((field != null && (typeof field !== "string" || field.length > 200)) || (profileId != null && profileId !== "" && (typeof profileId !== "string" || !validProfileId(profileId)))) {
            return NextResponse.json({ error: "분야·변호사 형식을 확인해주세요." }, { status: 400 });
        }
        const fieldText = typeof field === "string" ? field.trim() : "";

        let profileFields: string[] = [];
        let specialty: string[] = [];
        let officeName = "";
        let recentTitles: string[] = [];
        if (profileId) {
            const db = await createAdminClient();
            const [{ data: profile }, { data: recent }] = await Promise.all([
                db.from("blog_profiles").select("office_name, specialty, fields, naver_blog_id").eq("id", profileId).single(),
                db.from("blog_posts").select("title").eq("profile_id", profileId).order("created_at", { ascending: false }).limit(30),
            ]);
            if (profile) {
                profileFields = ((profile.fields as string[]) || []).filter(Boolean);
                specialty = ((profile.specialty as string[]) || []).filter(Boolean);
                officeName = (profile.office_name as string) || "";
                const blogIds = String(profile.naver_blog_id || "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 2);
                const naverTitles = (await Promise.all(blogIds.map(naverRecentTitles))).flat();
                recentTitles = naverTitles;
            }
            recentTitles = [...new Set([...recentTitles, ...(recent || []).map((p) => String(p.title || "")).filter(Boolean)])].slice(0, 60);
        }
        recentTitles = [...avoidTopics, ...recentTitles];
        if (!fieldText && profileFields.length === 0) {
            return NextResponse.json({ error: "분야를 고르거나 작성할 내용을 적어주세요." }, { status: 400 });
        }

        const terms = seedTerms(fieldText, profileFields);
        const suggestions = await collectSuggestions(terms);
        const topic = await pickAutoTopic({ field: fieldText, profileFields, specialty, officeName, suggestions, recentTitles, todayLabel: kstToday(), apiKey });
        return NextResponse.json({
            content: autoTopicContent(topic),
            topic,
            field: fieldText || topic.field,
            suggestionCount: Object.values(suggestions).reduce((n, l) => n + l.length, 0),
            recentCount: recentTitles.length,
        });
    } catch (err) {
        console.error("[auto topic]", err instanceof Error ? err.message : err);
        return NextResponse.json({ error: "주제를 자동으로 고르지 못했습니다. 잠시 후 다시 시도하거나 작성할 내용을 직접 적어주세요." }, { status: 502 });
    }
}
