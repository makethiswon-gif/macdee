import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { verifyAdminToken as verifyAdmin } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

// 2026-12-08 클로드 블로그 글쓰기 '사진 붙여넣기'용: 변호사 프로필(blog_profiles)에 넣어 둔 사진을 한 장씩 준다.
// 프로필 사진은 data URL 배열이라 목록 API 로 통째로 받으면 수 MB 가 된다 → 필요한 장만 이미지 파일로 내려준다.
//   ?id=<프로필>            → { profile: 장수, office: 장수 }
//   ?id=<프로필>&kind=profile|office&i=<번호> → 그 사진(webp 등)
function getSupabase() {
    return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL || "", process.env.SUPABASE_SERVICE_ROLE_KEY || "");
}

export async function GET(request: NextRequest) {
    if (!verifyAdmin(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const sp = request.nextUrl.searchParams;
    const id = sp.get("id") || "";
    if (!/^[a-z0-9-]{3,40}$/i.test(id)) return NextResponse.json({ error: "id" }, { status: 400 });
    const supabase = getSupabase();

    const iRaw = sp.get("i");
    if (iRaw === null) {
        const { data, error } = await supabase.from("blog_profiles").select("profile_images,office_images").eq("id", id).single();
        if (error || !data) return NextResponse.json({ error: "Not found" }, { status: 404 });
        return NextResponse.json(
            { profile: (data.profile_images as string[] | null)?.length || 0, office: (data.office_images as string[] | null)?.length || 0 },
            { headers: { "Cache-Control": "no-store" } },
        );
    }

    const kind = sp.get("kind") === "office" ? "office_images" : "profile_images";
    const i = Number(iRaw);
    if (!Number.isInteger(i) || i < 0 || i > 999) return NextResponse.json({ error: "i" }, { status: 400 });
    const { data, error } = await supabase.from("blog_profiles").select(`img:${kind}->${i}`).eq("id", id).single();
    const url = !error && data ? (data as { img?: unknown }).img : null;
    const m = typeof url === "string" ? url.match(/^data:(image\/[a-z+.-]+);base64,(.+)$/) : null;
    if (!m) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return new NextResponse(new Uint8Array(Buffer.from(m[2], "base64")), {
        headers: { "Content-Type": m[1], "Cache-Control": "private, max-age=600" },
    });
}
