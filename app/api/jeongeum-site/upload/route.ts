import { NextResponse } from "next/server";
import { verifyAdminToken } from "@/lib/admin-auth";
import { BadInput, saveImage } from "@/lib/jeongeum-cases/store";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

// POST (multipart, file) — 관리 화면에서 가린 결정문 사진. 주소(/m/…)를 돌려준다. 원본은 이 컴퓨터를 떠나지 않는다.
export async function POST(req: Request) {
    if (!verifyAdminToken(req)) return NextResponse.json({ error: "login_required" }, { status: 401 });
    let file: unknown;
    try { file = (await req.formData()).get("file"); } catch { return NextResponse.json({ error: "파일을 읽지 못했습니다." }, { status: 400 }); }
    if (!(file instanceof File)) return NextResponse.json({ error: "파일이 없습니다." }, { status: 400 });
    try {
        return NextResponse.json({ url: await saveImage(file) }, { headers: { "Cache-Control": "no-store" } });
    } catch (e) {
        if (e instanceof BadInput) return NextResponse.json({ error: e.message }, { status: 400 });
        console.error("[jeongeum-cases] upload", e);
        return NextResponse.json({ error: "사진을 올리지 못했습니다. 잠시 뒤 다시 시도해 주세요." }, { status: 500 });
    }
}
