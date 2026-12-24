import { type NextRequest, NextResponse } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";
import { lawyerBlogPaging } from "@/lib/lawyer-blog-paging";
import { isRemovedBlogPath, REMOVED_BLOG_HTML } from "@/lib/removed-blogs";

// 비공개 앱 경로 — noindex, nofollow (X-Robots-Tag). 크롤은 허용해 봇이 noindex를 읽고 색인에서 제외.
// /makethisone(공개 대행사 페이지)는 제외하고 /makethisone/subscribe만 매칭되도록 정확 prefix 검사.
const PRIVATE_PREFIXES = [
    "/admin", "/dashboard", "/login",
    "/upload", "/contents", "/publish", "/analytics",
    "/billing", "/profile", "/settings", "/migrate",
    "/consulting", "/tone", "/blog-write", "/site-builder", "/guide",
    "/makethisone/subscribe",
    "/pay", // 고객 전용 결제 페이지(/pay/<코드>) — 주소를 받은 고객만, 색인 금지
    "/deepmakai", // 딥마카이 크루룸 — 주소를 아는 사람만(토큰 경로), 색인 금지
    "/idea", // OYK 아이디어 창고 — 대표 개인용(관리자 로그인), 색인 금지
    "/blogcheck", // 맥디 블로그 체크 — 관리 블로그 노출·지수(관리자 로그인), 색인 금지
    "/junil-site/admin", // 준일 홈페이지 관리자 모드(관리자 로그인), 색인 금지
    // ⚠️ /renewal 을 여기 넣지 말 것.
    // X-Robots-Tag: noindex 를 달면 OpenAI 계열 크롤러(GPTBot·ChatGPT-User·
    // OAI-SearchBot)가 noindex 를 존중해 본문을 읽지 않고 "fetch 실패"로 처리한다.
    // 데모의 색인 차단은 robots.txt 에서 색인 봇만 Disallow 하는 방식으로 한다
    // (app/robots.txt/route.ts 참고).
];

export async function middleware(request: NextRequest) {
    // Redirect non-canonical domains to www.makethis1.com (SEO) — except RSS/sitemap for Naver
    const host = request.headers.get("host") || "";
    const path = request.nextUrl.pathname;
    const nonCanonical = ["makethis1.com", "aimacdee.com", "www.aimacdee.com"];
    if (nonCanonical.includes(host) && !path.startsWith("/rss") && !path.startsWith("/sitemap")) {
        const url = request.nextUrl.clone();
        url.host = "www.makethis1.com";
        url.protocol = "https";
        return NextResponse.redirect(url, 301);
    }

    // 계정까지 지운 변호사 블로그는 410(영구 삭제) — 구글이 404보다 빨리 색인에서 뺀다(lib/removed-blogs.ts).
    if (isRemovedBlogPath(path)) {
        return new NextResponse(REMOVED_BLOG_HTML, {
            status: 410,
            headers: {
                "Content-Type": "text/html; charset=utf-8",
                "X-Robots-Tag": "noindex",
                "Cache-Control": "public, max-age=3600, s-maxage=86400",
            },
        });
    }

    // 변호사 블로그 ?page=N(2쪽부터)은 캐시되는 내부 경로로 넘긴다(lib/lawyer-blog-paging.ts).
    const paging = lawyerBlogPaging(path, request.nextUrl.searchParams.get("page"));
    if (paging && "redirect" in paging) {
        return NextResponse.redirect(new URL(paging.redirect, request.url), 308);
    }

    const res = await updateSession(request);

    // 비공개 페이지는 색인 금지 헤더 부여 (홈페이지 canonical 중복·로그인 화면 색인 방지)
    const isPrivate = PRIVATE_PREFIXES.some((p) => path === p || path.startsWith(p + "/"));
    if (isPrivate) {
        res.headers.set("X-Robots-Tag", "noindex, nofollow");
    }

    if (paging && !res.headers.has("location")) {
        const url = request.nextUrl.clone();
        url.pathname = paging.rewrite;
        const rewritten = NextResponse.rewrite(url);
        // 로그인 세션을 새로 고친 쿠키가 있으면 그대로 실어 보낸다.
        for (const cookie of res.cookies.getAll()) rewritten.cookies.set(cookie);
        return rewritten;
    }

    return res;
}

export const config = {
    matcher: [
        /*
         * Match all request paths except:
         * - _next/static (static files)
         * - _next/image (image optimization)
         * - favicon.ico (favicon)
         * - public files (images, etc.)
         */
        "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
    ],
};
