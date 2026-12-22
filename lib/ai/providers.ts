import { extractClaudeText, supportsSamplingParams } from "./claude-text";
import { SONNET_MODEL, LIGHT_THINKING_ROOM, STANDARD_EFFORT, lightCall } from "./models";
// ─── AI Provider Abstraction Layer ───
// 모델 교체가 쉽도록 인터페이스로 추상화

export interface AIMessage {
    role: "system" | "user" | "assistant";
    content: string;
}

export interface AIResponse {
    content: string;
    model: string;
    usage?: { input_tokens: number; output_tokens: number };
}

export interface AIProvider {
    name: string;
    generate(messages: AIMessage[], options?: { temperature?: number; maxTokens?: number }): Promise<AIResponse>;
}

// ─── Retry with Exponential Backoff ───
interface RetryOptions {
    maxRetries: number;
    baseDelayMs: number;
    maxDelayMs: number;
}

const DEFAULT_RETRY: RetryOptions = {
    maxRetries: 3,
    baseDelayMs: 1000,
    maxDelayMs: 30000,
};

function isRetryableStatus(status: number): boolean {
    // 429 = Rate limit, 500/502/503/504 = Server errors
    return status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

async function fetchWithRetry(
    url: string,
    init: RequestInit,
    providerName: string,
    retryOpts: RetryOptions = DEFAULT_RETRY
): Promise<Response> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= retryOpts.maxRetries; attempt++) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 240000); // 4 minutes timeout for long generation
        try {
            const res = await fetch(url, { ...init, signal: controller.signal });
            clearTimeout(timeoutId);

            if (res.ok) return res;

            if (!isRetryableStatus(res.status)) {
                const err = await res.text();
                lastError = new Error(`${providerName} API error: ${res.status} ${err}`);
                break; // Break completely out of the retry loop for 400/401/404 errors
            }

            // Retryable error (429, 500, etc.)
            const errBody = await res.text();
            lastError = new Error(`${providerName} API error: ${res.status} ${errBody}`);

            if (attempt < retryOpts.maxRetries) {
                // Calculate delay with exponential backoff + jitter
                const exponentialDelay = retryOpts.baseDelayMs * Math.pow(2, attempt);
                const jitter = Math.random() * retryOpts.baseDelayMs;
                const delay = Math.min(exponentialDelay + jitter, retryOpts.maxDelayMs);

                // Check Retry-After header (common for 429 responses)
                const retryAfter = res.headers.get("retry-after");
                const retryAfterMs = retryAfter
                    ? (Number(retryAfter) > 0 ? Number(retryAfter) * 1000 : delay)
                    : delay;
                const finalDelay = Math.min(retryAfterMs, retryOpts.maxDelayMs);

                console.warn(
                    `[${providerName}] Request failed (${res.status}), retrying in ${Math.round(finalDelay)}ms (attempt ${attempt + 1}/${retryOpts.maxRetries})...`
                );
                await new Promise((resolve) => setTimeout(resolve, finalDelay));
            }
        } catch (err) {
            clearTimeout(timeoutId);
            // Network-level errors (timeout, DNS failure, etc.)
            if (err instanceof Error && err.message.includes("API error:")) {
                // Already a formatted API error from above
                lastError = err;
            } else {
                lastError = err instanceof Error ? err : new Error(String(err));
                console.warn(
                    `[${providerName}] Network error: ${lastError.message}, attempt ${attempt + 1}/${retryOpts.maxRetries + 1}`
                );
            }

            if (attempt < retryOpts.maxRetries) {
                const delay = Math.min(
                    retryOpts.baseDelayMs * Math.pow(2, attempt) + Math.random() * retryOpts.baseDelayMs,
                    retryOpts.maxDelayMs
                );
                await new Promise((resolve) => setTimeout(resolve, delay));
            }
        }
    }

    throw lastError || new Error(`${providerName}: All ${retryOpts.maxRetries + 1} attempts failed`);
}

// ─── OpenAI Provider (fallback only; primary is Claude) ───
export class OpenAIProvider implements AIProvider {
    name = "openai";
    private apiKey: string;
    private model: string;

    constructor(model = "gpt-5-mini") {
        this.apiKey = process.env.OPENAI_API_KEY || "";
        this.model = model;
    }

    async generate(messages: AIMessage[], options?: { temperature?: number; maxTokens?: number }): Promise<AIResponse> {
        const res = await fetchWithRetry(
            "https://api.openai.com/v1/chat/completions",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${this.apiKey}`,
                },
                body: JSON.stringify({
                    model: this.model,
                    messages,
                    // gpt-5·o 계열은 max_completion_tokens 사용 + temperature 커스텀 불가(기본 1)
                    max_completion_tokens: options?.maxTokens ?? 4096,
                    ...(/^(o\d|gpt-5(?!-chat))/.test(this.model)
                        ? {}
                        : { temperature: options?.temperature ?? 0.3 }),
                }),
            },
            "OpenAI"
        );

        const data = await res.json();
        return {
            content: data.choices[0].message.content,
            model: data.model,
            usage: data.usage
                ? { input_tokens: data.usage.prompt_tokens, output_tokens: data.usage.completion_tokens }
                : undefined,
        };
    }
}

// ─── Claude Provider (Claude Sonnet 5.5 for content generation) ───
export class ClaudeProvider implements AIProvider {
    name = "claude";
    private apiKey: string;
    private model: string;
    private shortAnswer: boolean;

    // shortAnswer: 정형 JSON·요약처럼 사고가 필요 없는 호출 — 사고를 최소로 해 max_tokens 를 사고가 먹지 않게 한다(예전 Haiku 자리).
    constructor(model: string = SONNET_MODEL, options: { shortAnswer?: boolean } = {}) {
        this.apiKey = process.env.ANTHROPIC_API_KEY || "";
        this.model = model;
        this.shortAnswer = options.shortAnswer === true;
    }

    async generate(messages: AIMessage[], options?: { temperature?: number; maxTokens?: number }): Promise<AIResponse> {
        // Extract system message
        const systemMsg = messages.find((m) => m.role === "system");
        const userMessages = messages.filter((m) => m.role !== "system");

        const res = await fetchWithRetry(
            "https://api.anthropic.com/v1/messages",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "x-api-key": this.apiKey,
                    "anthropic-version": "2023-06-01",
                },
                body: JSON.stringify({
                    model: this.model,
                    max_tokens: (options?.maxTokens ?? 8192) + (this.shortAnswer ? LIGHT_THINKING_ROOM : 0),
                    ...(this.shortAnswer ? lightCall(this.model) : { output_config: { effort: STANDARD_EFFORT } }),
                    // Claude 5 세대는 temperature/top_p/top_k 미지원 (전송 시 400)
                    ...(supportsSamplingParams(this.model)
                        ? { temperature: options?.temperature ?? 0.7 }
                        : {}),
                    system: systemMsg?.content || "",
                    messages: userMessages.map((m) => ({ role: m.role, content: m.content })),
                }),
            },
            "Claude"
        );

        const data = await res.json();
        return {
            content: extractClaudeText(data),
            model: data.model,
            usage: data.usage
                ? { input_tokens: data.usage.input_tokens, output_tokens: data.usage.output_tokens }
                : undefined,
        };
    }
}

// ─── Provider Factory ───
// 전처리: Claude Sonnet 5.5(사고 최소) — 구조화 JSON 추출·PII 마스킹. 2026-09-29 대표 지시로 Haiku 4.5 에서 Sonnet 으로 통일
export function getPreprocessor(): AIProvider {
    if (!process.env.ANTHROPIC_API_KEY) {
        // Fallback to OpenAI if Claude key not set
        return new OpenAIProvider("gpt-5-mini");
    }
    return new ClaudeProvider(SONNET_MODEL, { shortAnswer: true });
}

// AI 검색 프로필 생성: Claude Sonnet 5.5(사고 최소) — 짧은 정형화 출력. 2026-09-29 Haiku 4.5 에서 통일
export function getAISearchGenerator(): AIProvider {
    if (!process.env.ANTHROPIC_API_KEY) {
        return new OpenAIProvider("gpt-5-mini");
    }
    return new ClaudeProvider(SONNET_MODEL, { shortAnswer: true });
}

// 네이버 블로그 옮기기 윤문: Claude Sonnet 5.6, 사고 최소(effort low) — 2026-10-06.
// 5.5 는 기본으로 깊게 생각해 한도 5,000 을 사고가 다 먹고(원고에서 사고 2만 토큰 실측) 60~120초 제한에 걸렸다.
// 기존 글을 다듬는 일이라 깊은 추론보다 빠르고 끊기지 않는 쪽이 낫다(50편 묶음 처리).
export function getMigrationRewriter(): AIProvider {
    if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is required for blog migration.");
    return new ClaudeProvider(SONNET_MODEL, { shortAnswer: true });
}

// 콘텐츠 생성: Claude Sonnet 5.5 (최고 글쓰기 품질)
export function getContentGenerator(): AIProvider {
    if (!process.env.ANTHROPIC_API_KEY) {
        console.error("[AI] ANTHROPIC_API_KEY not set! Claude is required for content generation.");
        throw new Error("ANTHROPIC_API_KEY is required for content generation. Claude produces the best quality content.");
    }
    return new ClaudeProvider(SONNET_MODEL);
}
