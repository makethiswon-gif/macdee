import { NextResponse } from "next/server";
import { isIdeaAuthed, requestCookies } from "@/lib/oyk-idea/server";
import { BadInput, readBoard, readHot, saveBlogs } from "@/lib/blogcheck/server";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };
const denied = () => NextResponse.json({ error: "login_required" }, { status: 401 });

export async function GET(req: Request) {
    if (!isIdeaAuthed(requestCookies(req))) return denied();
    try {
        const hot = new URL(req.url).searchParams.get("hot");
        return NextResponse.json(hot ? { hot: await readHot() } : await readBoard(), { headers: NO_STORE });
    } catch (e) {
        console.error("[blogcheck] read", e);
        return NextResponse.json({ error: "불러오지 못했습니다. 잠시 뒤 다시 열어 주세요." }, { status: 500 });
    }
}

// PUT: 관리하는 블로그 목록 바꾸기
export async function PUT(req: Request) {
    if (!isIdeaAuthed(requestCookies(req))) return denied();
    try {
        return NextResponse.json({ managed: await saveBlogs((await req.json())?.blogs) }, { headers: NO_STORE });
    } catch (e) {
        if (e instanceof BadInput) return NextResponse.json({ error: e.message }, { status: 400 });
        console.error("[blogcheck] blogs", e);
        return NextResponse.json({ error: "저장하지 못했습니다." }, { status: 500 });
    }
}
