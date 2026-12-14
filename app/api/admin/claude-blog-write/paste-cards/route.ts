import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { verifyAdminToken } from "@/lib/admin-auth";
import type { EditorialProfile } from "@/lib/blog-images/card-types";
import { articleParagraphs, type ArticleVisualPlan, type PlannedCard } from "@/lib/blog-images/visual-plan-types";
import { extractInfoBrief } from "@/lib/blog-images/info-extract";
import { infoBriefFromWire, type InfoBrief } from "@/lib/blog-images/info-brief";
import { infoCardFromBrief } from "@/lib/blog-images/three-card-plan";
import { renderInfoCard } from "@/lib/blog-images/info-card-renderer";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { EDITORIAL_IMAGE_SIZE } from "@/lib/blog-images/card-types";
import { magazineFonts } from "@/lib/blog-images/magazine-design";
import { BAND_TOP, drawThumbnailCover, gradeCoverArt } from "@/lib/blog-images/thumbnail-cover";
import { profileEdition } from "@/lib/blog-images/profile-editions";
import { resolveLogoTypography } from "@/lib/blog-images/logo-color";

export const runtime = "nodejs";
export const maxDuration = 120;

// 2026-12-08 대표 지적 "사진에 작성할 내용과 관련된 내용이 없음": 클로드 블로그 글쓰기의 붙여넣기 사진을 글 내용으로 만든다.
// 블로그 발행 3장 세트와 같은 조판을 쓴다 — 표지(변호사 실제 사진 + 글 제목, 코드 조판)와 2번 '핵심 정리' 카드(본문 내용, 코드 조판).
// 이미지 생성 AI 는 쓰지 않는다. 핵심 정리 데이터는 원고에서 뽑는 작은 호출(Sonnet, 약 1~2센트, 같은 원고는 보존 응답 재사용).
//   { part: "info",  profileId, title, body, avoid? }      → { image, kicker, heading, kind }  (avoid {heading,kind}: 두 번째 카드는 첫 카드와 다른 절·형식)
//   { part: "cover", profileId, title, photoIndex, kicker } → { image }

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

async function loadProfile(id: string, withPhotos: boolean): Promise<EditorialProfile | null> {
    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL || "", process.env.SUPABASE_SERVICE_ROLE_KEY || "");
    const cols = `id,lawyer_name,office_name,phone,website,brand_color,dna_salt,specialty,logo_image${withPhotos ? ",profile_images" : ""}`;
    const { data } = await supabase.from("blog_profiles").select(cols).eq("id", id).single();
    if (!data) return null;
    const row = data as unknown as Record<string, unknown>;
    const parts = String(row.lawyer_name || "").split("||");
    return {
        id: String(row.id), lawyerName: parts[0] || "", jobTitle: parts[1] || "", career: (parts[2] || "").split(/\n|\\n/).map((s) => s.trim()).filter(Boolean),
        officeName: String(row.office_name || ""), phone: String(row.phone || ""), website: String(row.website || ""),
        brandColor: String(row.brand_color || ""), dnaSalt: String(row.dna_salt || ""), specialty: (row.specialty as string[]) || [],
        profileImages: (row.profile_images as string[]) || [], officeImages: [], logoImage: String(row.logo_image || ""),
    };
}

const plainPlan = (body: string, cards: PlannedCard[]): ArticleVisualPlan =>
    ({ version: "visual-plan-v11", sourceHash: "", question: "", thesis: "", cards, paragraphs: articleParagraphs(body) });

export async function POST(request: Request) {
    if (!verifyAdminToken(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    let input: Record<string, unknown>;
    try { input = await request.json(); } catch { return NextResponse.json({ error: "요청 형식을 확인해 주세요." }, { status: 400 }); }
    const part = input.part === "cover" ? "cover" : input.part === "info" ? "info" : "";
    const profileId = clean(input.profileId, 40), title = clean(input.title, 180);
    if (!part || !profileId || !title) return NextResponse.json({ error: "변호사·제목을 확인해 주세요." }, { status: 400 });
    try {
        if (part === "info") {
            const body = typeof input.body === "string" ? input.body.slice(0, 40_000) : "";
            if (body.replace(/\s/g, "").length < 200) return NextResponse.json({ error: "본문이 짧아 핵심 정리를 만들 수 없습니다." }, { status: 400 });
            const profile = await loadProfile(profileId, false);
            if (!profile) return NextResponse.json({ error: "변호사 프로필을 찾지 못했습니다." }, { status: 404 });
            // 원고 응답에 이미 핵심 정리 데이터가 있으면 그걸 쓰고(추가 호출 없음), 없으면 작은 추출 호출
            // avoid: 두 번째 카드(2026-12-14) — 첫 카드와 다른 절·형식으로 뽑는다
            const av = input.avoid && typeof input.avoid === "object" ? input.avoid as Record<string, unknown> : null;
            const avoid = av && clean(av.heading, 80) ? { heading: clean(av.heading, 80), kind: clean(av.kind, 20) } : undefined;
            let brief: InfoBrief | null = avoid ? null : infoBriefFromWire(input.infoBrief);
            if (!brief) {
                const extracted = await extractInfoBrief(title, body, { avoid });
                brief = extracted.brief;
                if (!brief) return NextResponse.json({ error: `핵심 정리 데이터를 만들지 못했습니다(${extracted.issues.join(", ")}).` }, { status: 422 });
            }
            const card = infoCardFromBrief(brief, body);
            const result = await renderInfoCard({ plan: plainPlan(body, [card]), card, profile });
            return NextResponse.json({ image: result.imageDataUrl, kicker: brief.kicker, heading: brief.infographic.heading, kind: brief.infographic.kind, issues: result.layoutChecks?.issues || [] });
        }

        const i = Number(input.photoIndex);
        const profile = await loadProfile(profileId, true);
        if (!profile) return NextResponse.json({ error: "변호사 프로필을 찾지 못했습니다." }, { status: 404 });
        const src = Number.isInteger(i) ? profile.profileImages[i] : undefined;
        const m = typeof src === "string" ? src.match(/^data:image\/[a-z+.-]+;base64,(.+)$/) : null;
        if (!m) return NextResponse.json({ error: "표지에 쓸 변호사 사진이 없습니다." }, { status: 404 });
        profile.profileImages = [];
        // 블로그 발행 표지 A안(사진 위 + 짙은 띠에 흰 제목)으로 고정한다 — 실제 인물 사진이라 B안(전면 사진 위 제목)은 얼굴을 가린다.
        // 사진은 위 64% 칸에 꽉 차게(얼굴 쪽 attention 자르기), 같은 색 보정. 조판은 블로그 발행 drawThumbnailCover 그대로.
        magazineFonts();
        const S = EDITORIAL_IMAGE_SIZE, unit = S / 1200;
        const canvas = createCanvas(S, S), c = canvas.getContext("2d");
        c.scale(unit, unit);
        c.textBaseline = "top";
        // 프로필 사진은 얼굴이 위쪽 1/3 에 오게 잘라 둔 세로 사진이다 — attention 은 손·책을 골라 눈이 잘렸다(실측) → 위에서 6% 아래부터 가로 띠로 자른다.
        const srcBuf = await sharp(Buffer.from(m[1], "base64")).rotate().toBuffer();
        const meta = await sharp(srcBuf).metadata();
        const sw = meta.width || 0, sh = meta.height || 0, ratio = 1200 / BAND_TOP;
        let cw = sw, ch = Math.round(sw / ratio);
        if (ch > sh) { ch = sh; cw = Math.round(sh * ratio); }
        const top = Math.min(sh - ch, Math.round(sh * 0.06)), left = Math.round((sw - cw) / 2);
        const art = await sharp(srcBuf).extract({ left, top, width: cw, height: ch }).resize(S, Math.round(BAND_TOP * unit), { fit: "fill" }).png().toBuffer();
        c.drawImage(await loadImage(await gradeCoverArt(art)), 0, 0, 1200, BAND_TOP);
        const accent = profileEdition(profile)?.accent || (await resolveLogoTypography(profile)).primary;
        const cover = drawThumbnailCover(c, { style: "band", heading: title, kicker: clean(input.kicker, 20), brand: profile.officeName || profile.lawyerName, accent });
        // PNG 로 두면 수 MB 라 JPEG 로 줄여 보낸다(글자 가장자리가 무르지 않게 품질 92)
        const jpg = await sharp(canvas.toBuffer("image/png")).jpeg({ quality: 92, mozjpeg: true }).toBuffer();
        return NextResponse.json({ image: `data:image/jpeg;base64,${jpg.toString("base64")}`, issues: cover.issues });
    } catch (e) {
        console.error("[paste-cards]", e);
        return NextResponse.json({ error: e instanceof Error ? e.message : "이미지를 만들지 못했습니다." }, { status: 500 });
    }
}
