import type { Metadata, Viewport } from "next";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./blogcheck.css";

// 맥디 블로그 체크 — 관리하는 네이버 블로그의 검색 노출·지수·키워드 도구. 관리자 로그인, 색인 금지.
export const metadata: Metadata = {
    title: { absolute: "맥디 블로그 체크" },
    description: "관리하는 네이버 블로그의 검색 노출과 지수",
    robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
    referrer: "no-referrer",
};
export const viewport: Viewport = { themeColor: "#13233F", width: "device-width", initialScale: 1 };

export default function BlogCheckLayout({ children }: { children: React.ReactNode }) {
    return <div className="bc">{children}</div>;
}
