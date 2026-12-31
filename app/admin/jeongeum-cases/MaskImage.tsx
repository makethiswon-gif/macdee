"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

type Rect = { x: number; y: number; w: number; h: number };
const W = 1240;

/** 결정문 사진에서 가릴 곳을 끌어 검게 칠한 뒤, 칠한 결과만 올린다. 원본 파일은 서버로 가지 않는다. */
export default function MaskImage({ current, onDone, onClear }: { current: string; onDone: (url: string) => void; onClear: () => void }) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const source = useRef<ImageBitmap | null>(null);
    const start = useRef<{ x: number; y: number } | null>(null);
    const [size, setSize] = useState<{ w: number; h: number } | null>(null);
    const [rects, setRects] = useState<Rect[]>([]);
    const [live, setLive] = useState<Rect | null>(null);
    const [busy, setBusy] = useState(false);

    const paint = useCallback(() => {
        const c = canvas.current, s = source.current;
        if (!c || !s) return;
        const g = c.getContext("2d")!;
        g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
        g.drawImage(s, 0, 0, c.width, c.height);
        g.fillStyle = "#111";
        for (const r of live ? [...rects, live] : rects) g.fillRect(r.x, r.y, r.w, r.h);
    }, [rects, live]);
    useEffect(() => { paint(); }, [paint, size]);

    const pick = async (file?: File) => {
        if (!file) return;
        try {
            const s = await createImageBitmap(file);
            source.current = s;
            const k = Math.min(1, W / s.width);
            setRects([]); setSize({ w: Math.round(s.width * k), h: Math.round(s.height * k) });
        } catch { toast.error("사진을 읽지 못했습니다. JPG나 PNG로 올려 주세요. PDF는 화면을 캡처해 올리면 됩니다."); }
    };
    const at = (e: React.PointerEvent) => {
        const b = canvas.current!.getBoundingClientRect();
        return { x: ((e.clientX - b.left) / b.width) * size!.w, y: ((e.clientY - b.top) / b.height) * size!.h };
    };
    const rect = (a: { x: number; y: number }, b: { x: number; y: number }): Rect => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) });

    const upload = async () => {
        paint();
        setBusy(true);
        try {
            const blob = await new Promise<Blob | null>((r) => canvas.current!.toBlob(r, "image/webp", 0.88));
            if (!blob) throw new Error("사진을 만들지 못했습니다.");
            const f = new FormData();
            f.append("file", new File([blob], "case.webp", { type: blob.type }));
            const r = await fetch("/api/jeongeum-site/upload", { method: "POST", body: f });
            const j = await r.json().catch(() => ({}));
            if (!r.ok) throw new Error(j.error === "login_required" ? "로그인이 끊겼습니다. 다시 로그인해 주세요." : j.error || "사진을 올리지 못했습니다.");
            onDone(j.url); setSize(null); source.current = null;
            toast.success("가린 사진을 넣었습니다.");
        } catch (e) { toast.error((e as Error).message); }
        setBusy(false);
    };

    if (size) return (
        <div className="rounded-xl border border-slate-300 p-3">
            <p className="mb-3 text-sm text-slate-600">이름, 사건번호, 주소, 도장, QR 위를 끌어서 검게 가려 주세요.</p>
            <div className="max-h-[70vh] overflow-auto rounded border border-slate-200">
                <canvas ref={canvas} width={size.w} height={size.h} className="block w-full cursor-crosshair touch-none"
                    onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); start.current = at(e); }}
                    onPointerMove={(e) => { if (start.current) setLive(rect(start.current, at(e))); }}
                    onPointerUp={(e) => { if (start.current) { const r = rect(start.current, at(e)); if (r.w > 5 && r.h > 5) setRects((x) => [...x, r]); } start.current = null; setLive(null); }} />
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
                <button type="button" disabled={busy} onClick={upload} className="flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white">{busy && <Loader2 className="h-4 w-4 animate-spin" />}이 사진 쓰기</button>
                <button type="button" disabled={!rects.length} onClick={() => setRects((x) => x.slice(0, -1))} className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 disabled:opacity-40">하나 되돌리기</button>
                <button type="button" onClick={() => { setSize(null); source.current = null; }} className="px-3 py-2 text-sm text-slate-500">취소</button>
                <span className="ml-auto text-sm text-slate-500">가린 곳 {rects.length}</span>
            </div>
        </div>
    );
    return (
        <div className="flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {current && <img src={current} alt="지금 사진" className="h-32 rounded border border-slate-200" />}
            <label className="cursor-pointer rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:border-slate-900">{current ? "다른 사진" : "사진 고르기"}<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} /></label>
            {current && <button type="button" onClick={onClear} className="text-sm text-slate-500">사진 빼기</button>}
        </div>
    );
}
