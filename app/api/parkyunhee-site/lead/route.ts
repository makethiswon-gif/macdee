import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { createServiceClient } from "@/lib/supabase/server";
import { rateLimitOk, getClientIp } from "@/lib/ratelimit";

// 변호사 박윤희 법률사무소 홈페이지(성범죄전문박윤희변호사.com)의 상담 신청 접수.
// 홈페이지는 따로 떨어진 정적 Vercel 프로젝트이고, 접수만 이곳에서 받는다(메일 계정·저장소가 여기 있음). 준일 접수(junil-site/lead)와 같은 방식.
// 1) 비공개 저장소(parkyunhee-leads 버킷)에 한 건씩 JSON 으로 남기고 2) 메일로 알린다. 메일이 실패해도 저장은 남는다.
// 받는 사람: 환경변수 PARKYUNHEE_LEAD_TO(쉼표로 여러 명), 없으면 변호사 메일 + 대표 메일(2026-12-14 대표 지시 "변호사 메일로 가게하고, 나한테도 오게해").
// 시험 접수(body.test === true)는 저장하고 대표 메일로만 보낸다 — 변호사에게 시험 메일이 가지 않게.

const ALLOWED = new Set([
    "https://xn--z92bwp1lxf26qxway81aewbm8bf62e00c.com", // 성범죄전문박윤희변호사.com
    "https://www.xn--z92bwp1lxf26qxway81aewbm8bf62e00c.com",
    "https://parkyunhee-demo.vercel.app",
    "http://localhost:8796", // 로컬 미리보기
]);
const BUCKET = "parkyunhee-leads";
const OWNER = "ceo@lawnald.com";
const TO = (process.env.PARKYUNHEE_LEAD_TO || `parkunilaw@gmail.com,${OWNER}`).split(",").map((s) => s.trim()).filter(Boolean);

function cors(origin: string | null) {
    const h: Record<string, string> = { Vary: "Origin" };
    if (origin && ALLOWED.has(origin)) {
        h["Access-Control-Allow-Origin"] = origin;
        h["Access-Control-Allow-Methods"] = "POST, OPTIONS";
        h["Access-Control-Allow-Headers"] = "Content-Type";
        h["Access-Control-Max-Age"] = "86400";
    }
    return h;
}
const reply = (origin: string | null, body: object, status = 200) =>
    NextResponse.json(body, { status, headers: cors(origin) });

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** 국내 번호면 010-1234-5678 꼴로, 아니면 null. +82·82 로 시작하면 0 으로 바꿔 본다. */
function koreanPhone(raw: string): string | null {
    let d = raw.replace(/[^\d+]/g, "");
    if (d.startsWith("+")) {
        if (!d.startsWith("+82")) return null;
        d = "0" + d.slice(3).replace(/^0/, "");
    } else if (d.startsWith("82") && d.length >= 11) {
        d = "0" + d.slice(2).replace(/^0/, "");
    }
    d = d.replace(/\D/g, "");
    const m =
        d.match(/^(01[016789])(\d{3,4})(\d{4})$/) || // 휴대폰
        d.match(/^(02)(\d{3,4})(\d{4})$/) || // 서울
        d.match(/^(0[3-6][1-5])(\d{3,4})(\d{4})$/) || // 지역번호
        d.match(/^(070|050\d?)(\d{3,4})(\d{4})$/) || // 인터넷·안심번호
        d.match(/^(1[5-9]\d{2})(\d{4})$/); // 대표번호 1588-0000
    return m ? m.slice(1).join("-") : null;
}

// 같은 번호가 10분 안에 또 신청하면 메일은 처음 한 번만(같은 서버 인스턴스 안에서 보는 최선 노력).
const sentAt = new Map<string, number>();
const recentlySent = (tel: string) => (sentAt.get(tel) ?? 0) > Date.now() - 10 * 60e3;
const markSent = (tel: string) => {
    sentAt.set(tel, Date.now());
    if (sentAt.size > 500) for (const [k, t] of sentAt) if (t < Date.now() - 10 * 60e3) sentAt.delete(k);
};

let bucketReady = false;
async function ensureBucket() {
    if (bucketReady) return;
    const db = createServiceClient();
    const { data } = await db.storage.getBucket(BUCKET);
    if (!data) {
        const { error } = await db.storage.createBucket(BUCKET, { public: false });
        if (error && !/already exists/i.test(error.message)) throw new Error(`버킷을 만들지 못했습니다: ${error.message}`);
    } else if (data.public) {
        throw new Error("상담 신청 버킷이 공개 상태입니다.");
    }
    bucketReady = true;
}

export function OPTIONS(req: NextRequest) {
    return new NextResponse(null, { status: 204, headers: cors(req.headers.get("origin")) });
}

export async function POST(req: NextRequest) {
    const origin = req.headers.get("origin");
    if (!origin || !ALLOWED.has(origin)) return reply(origin, { error: "허용되지 않은 요청입니다." }, 403);
    if (!(await rateLimitOk("parkyunhee-lead", getClientIp(req), 3, "1 m"))) {
        return reply(origin, { error: "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요." }, 429);
    }

    let body: Record<string, unknown>;
    try {
        body = await req.json();
    } catch {
        return reply(origin, { error: "잘못된 요청입니다." }, 400);
    }
    // 봇: 숨김 칸이 채워졌으면 접수한 척하고 버린다.
    if (str(body.website, 200)) return reply(origin, { ok: true });

    const test = body.test === true;
    const lead = {
        name: str(body.name, 40),
        tel: str(body.tel, 30),
        body: str(body.body, 3000),
        agree: body.agree === true,
        page: str(body.page, 200),
    };
    if (!lead.name || !lead.tel) return reply(origin, { error: "이름과 연락처를 적어 주세요." }, 400);
    const tel = koreanPhone(lead.tel);
    if (!tel) return reply(origin, { error: "국내 휴대폰·전화번호로 적어 주세요(예: 010-1234-5678)." }, 400);
    lead.tel = tel;
    if (!/^[가-힣ㄱ-ㅎa-zA-Z][가-힣ㄱ-ㅎa-zA-Z\s.·()-]{0,39}$/.test(lead.name)) return reply(origin, { error: "이름을 다시 확인해 주세요." }, 400);
    if (!lead.agree) return reply(origin, { error: "개인정보 수집·이용에 동의해 주세요." }, 400);
    if (/(https?:\/\/|www\.)/i.test(`${lead.name} ${lead.body}`) || /[Ѐ-ӿ]/.test(`${lead.name} ${lead.body}`)) {
        return reply(origin, { error: "잘못된 요청입니다." }, 400);
    }

    // 사람인지 보는 흔적: 페이지를 연 뒤 걸린 시간(el, ms)과 칸에 직접 입력한 횟수(ki). 홈페이지 신청서 스크립트가 보낸다.
    // 수상하면 저장만 하고 메일은 보내지 않는다. 봇이 눈치채지 않게 응답은 똑같이 '접수됨'.
    const el = typeof body.el === "number" ? body.el : -1;
    const ki = typeof body.ki === "number" ? body.ki : -1;
    const suspect: string[] = [];
    if (el < 3000) suspect.push(el < 0 ? "시간 없음" : `너무 빠름 ${el}ms`);
    if (ki < 1) suspect.push(ki < 0 ? "입력 기록 없음" : "직접 입력 없음");
    if (!test && recentlySent(tel)) suspect.push("같은 번호 10분 안 재신청");

    const now = new Date();
    const kst = new Date(now.getTime() + 9 * 3600e3).toISOString();
    const id = `${kst.slice(0, 19).replace(/[-:T]/g, "")}-${Math.random().toString(36).slice(2, 8)}`;
    const record = { id, receivedAt: now.toISOString(), origin, ...lead, el, ki, ...(test ? { test } : {}), ...(suspect.length ? { suspect } : {}) };

    let saved = false;
    try {
        await ensureBucket();
        const { error } = await createServiceClient().storage.from(BUCKET)
            .upload(`${kst.slice(0, 7)}/${id}.json`, JSON.stringify(record, null, 2), { contentType: "application/json", upsert: false });
        if (error) throw error;
        saved = true;
    } catch (e) {
        console.error("[parkyunhee-lead] 저장 실패:", e instanceof Error ? e.message : e);
    }

    if (suspect.length) {
        console.warn("[parkyunhee-lead] 수상한 신청(메일 안 보냄):", id, suspect.join(", "));
        return reply(origin, { ok: true, id });
    }
    if (!test) markSent(tel);

    let mailed = false;
    if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
        try {
            const site = origin.replace(/^https?:\/\//, "").replace("xn--z92bwp1lxf26qxway81aewbm8bf62e00c.com", "성범죄전문박윤희변호사.com");
            const when = now.toLocaleString("ko-KR", { timeZone: "Asia/Seoul", dateStyle: "medium", timeStyle: "short" });
            const transporter = nodemailer.createTransport({ service: "gmail", auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS } });
            await transporter.sendMail({
                from: `"박윤희 법률사무소 상담 신청" <${process.env.EMAIL_USER}>`,
                to: test ? [OWNER] : TO,
                subject: `${test ? "[시험] " : ""}[상담 신청] ${lead.name} · ${lead.tel}`.slice(0, 150),
                text: [
                    `변호사 박윤희 법률사무소 홈페이지에서 상담 신청이 들어왔습니다.`,
                    "",
                    `이름: ${lead.name}`,
                    `연락처: ${lead.tel}`,
                    `내용:`,
                    lead.body || "-",
                    "",
                    `접수 페이지: ${site}${lead.page ? ` (${lead.page})` : ""}`,
                    `접수 시각: ${when}`,
                    `접수 번호: ${id}`,
                ].join("\n"),
            });
            mailed = true;
        } catch (e) {
            console.error("[parkyunhee-lead] 메일 실패:", e instanceof Error ? e.message : e);
        }
    }

    if (!saved && !mailed) return reply(origin, { error: "접수에 실패했습니다." }, 500);
    return reply(origin, { ok: true, id });
}
