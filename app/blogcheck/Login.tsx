"use client";

import { useState } from "react";

export default function Login() {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    async function submit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        setBusy(true); setError("");
        try {
            // 아이디어 창고와 같은 관리자 로그인(180일 유지)을 함께 쓴다.
            const res = await fetch("/api/idea/auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: form.get("username"), password: form.get("password") }) });
            if (res.ok) return window.location.reload();
            setError((await res.json().catch(() => ({}))).error || "로그인하지 못했습니다.");
        } catch { setError("연결이 끊겼습니다. 다시 시도해 주세요."); }
        setBusy(false);
    }
    return (
        <main className="bc-login">
            <form onSubmit={submit}>
                <h1>블로그 체크</h1>
                <p>맥디 관리자 계정으로 들어갑니다. 이 컴퓨터에서는 180일 동안 유지됩니다.</p>
                <label>아이디<input name="username" autoComplete="username" required autoFocus /></label>
                <label>비밀번호<input name="password" type="password" autoComplete="current-password" required /></label>
                {error && <p className="bc-err" role="alert">{error}</p>}
                <button className="bc-btn main" disabled={busy}>{busy ? "확인 중" : "들어가기"}</button>
            </form>
        </main>
    );
}
