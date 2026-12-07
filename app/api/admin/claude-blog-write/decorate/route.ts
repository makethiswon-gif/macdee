import { NextResponse } from "next/server";
import { verifyAdminToken as verifyAdmin } from "@/lib/admin-auth";
import { planNaverDecor } from "@/lib/blog-naver-decor";

// 2026-12-07: '클로드 블로그 글쓰기' 원고를 네이버 깔끔 양식으로 붙여넣기 위한 꾸밈 설계(인용구·강조 문장·네이버 제목·태그).
export const maxDuration = 120;

export async function POST(request: Request) {
    if (!verifyAdmin(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) return NextResponse.json({ error: "ANTHROPIC_API_KEY가 설정되지 않았습니다." }, { status: 500 });
    try {
        const { title, body } = await request.json();
        if (typeof body !== "string" || !body.trim() || body.length > 40000 || (title != null && (typeof title !== "string" || title.length > 300))) {
            return NextResponse.json({ error: "제목·본문 형식을 확인해주세요." }, { status: 400 });
        }
        return NextResponse.json(await planNaverDecor(title || "", body, apiKey));
    } catch (err) {
        console.error("[naver decorate]", err instanceof Error ? err.message : err);
        return NextResponse.json({ error: "꾸밈 설계를 받지 못했습니다. 잠시 후 다시 시도해주세요." }, { status: 502 });
    }
}
