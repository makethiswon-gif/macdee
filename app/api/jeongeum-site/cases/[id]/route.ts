import { NextResponse } from "next/server";
import { verifyAdminToken } from "@/lib/admin-auth";
import { BadInput, NotFound, remove, update } from "@/lib/jeongeum-cases/store";

export const dynamic = "force-dynamic";
export const maxDuration = 30;
type Ctx = { params: Promise<{ id: string }> };

async function run(req: Request, fn: () => Promise<unknown>) {
    if (!verifyAdminToken(req)) return NextResponse.json({ error: "login_required" }, { status: 401 });
    try {
        return NextResponse.json({ item: await fn() }, { headers: { "Cache-Control": "no-store" } });
    } catch (e) {
        if (e instanceof NotFound) return NextResponse.json({ error: "없는 사례입니다. 목록을 새로 고쳐 주세요." }, { status: 404 });
        if (e instanceof BadInput || e instanceof SyntaxError) return NextResponse.json({ error: e instanceof BadInput ? e.message : "잘못된 요청입니다." }, { status: 400 });
        console.error("[jeongeum-cases] write", e);
        return NextResponse.json({ error: "저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요." }, { status: 500 });
    }
}
export async function PUT(req: Request, { params }: Ctx) { const { id } = await params; return run(req, async () => update(id, await req.json())); }
export async function DELETE(req: Request, { params }: Ctx) { const { id } = await params; return run(req, () => remove(id)); }
