import { NextResponse } from "next/server";
import { isIdeaAuthed, requestCookies } from "@/lib/oyk-idea/server";
import { BadInput, addJob, readJob } from "@/lib/blogcheck/server";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };
const denied = () => NextResponse.json({ error: "login_required" }, { status: 401 });
const fail = (e: unknown) => {
    if (e instanceof BadInput) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error("[blogcheck] job", e);
    return NextResponse.json({ error: "요청을 처리하지 못했습니다. 잠시 뒤 다시 해 주세요." }, { status: 500 });
};

// POST: PC 작업기에 일감 넣기 { type, input }
export async function POST(req: Request) {
    if (!isIdeaAuthed(requestCookies(req))) return denied();
    try {
        const body = await req.json();
        return NextResponse.json({ job: await addJob(body?.type, body?.input && typeof body.input === "object" ? body.input : {}) }, { headers: NO_STORE });
    } catch (e) { return fail(e); }
}

// GET ?id= : 일감 상태·결과
export async function GET(req: Request) {
    if (!isIdeaAuthed(requestCookies(req))) return denied();
    try {
        const job = await readJob(new URL(req.url).searchParams.get("id") ?? "");
        return job ? NextResponse.json({ job }, { headers: NO_STORE }) : NextResponse.json({ error: "없는 요청입니다." }, { status: 404 });
    } catch (e) { return fail(e); }
}
