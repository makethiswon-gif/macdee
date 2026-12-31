import { NextResponse } from "next/server";
import { verifyAdminToken } from "@/lib/admin-auth";
import { BadInput, create, listAll, listPublic } from "@/lib/jeongeum-cases/store";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

// GET        — 공개한 사례(정음 공식 홈페이지 서버가 읽는다)
// GET ?all=1 — 관리 화면용 전체(맥디 관리자 로그인 필요)
export async function GET(req: Request) {
    const all = new URL(req.url).searchParams.get("all") === "1";
    if (all && !verifyAdminToken(req)) return NextResponse.json({ error: "login_required" }, { status: 401 });
    try {
        return NextResponse.json({ cases: all ? await listAll() : await listPublic() }, { headers: { "Cache-Control": "no-store" } });
    } catch (e) {
        console.error("[jeongeum-cases] list", e);
        return NextResponse.json({ error: "사례를 불러오지 못했습니다." }, { status: 500 });
    }
}

export async function POST(req: Request) {
    if (!verifyAdminToken(req)) return NextResponse.json({ error: "login_required" }, { status: 401 });
    try {
        return NextResponse.json({ item: await create(await req.json()) }, { headers: { "Cache-Control": "no-store" } });
    } catch (e) {
        if (e instanceof BadInput || e instanceof SyntaxError) return NextResponse.json({ error: e instanceof BadInput ? e.message : "잘못된 요청입니다." }, { status: 400 });
        console.error("[jeongeum-cases] create", e);
        return NextResponse.json({ error: "저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요." }, { status: 500 });
    }
}
