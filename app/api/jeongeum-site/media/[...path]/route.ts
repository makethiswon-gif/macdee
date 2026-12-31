import { readImage } from "@/lib/jeongeum-cases/store";

// 정음 홈페이지의 /m/… 사진(jeongeum-law 의 vercel.json 이 이리로 넘긴다). 비공개 버킷에서 꺼내 내려 준다.
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
    const image = await readImage((await params).path.join("/"));
    if (!image) return new Response("Not found", { status: 404 });
    return new Response(image, { headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable", "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex" } });
}
