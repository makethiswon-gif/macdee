import { JE_SITE, type JeTopic } from "@/lib/jeongeum-cases/shared";
import CasesAdmin from "./CasesAdmin";

export const dynamic = "force-dynamic";

// 정음 공식 홈페이지 성공사례 올리기(/admin/jeongeum-cases). 상세 업무분야 목록은 홈페이지의 topics.json 을 그대로 읽는다
// — 홈페이지에 페이지가 늘어도 여기는 고칠 것이 없다.
export default async function Page() {
    let topics: JeTopic[] = [];
    try {
        const r = await fetch(`${JE_SITE}/topics.json`, { cache: "no-store", signal: AbortSignal.timeout(5000) });
        if (r.ok) topics = await r.json();
    } catch { /* 아래 화면에서 알린다 */ }
    return <CasesAdmin topics={topics} site={JE_SITE} />;
}
