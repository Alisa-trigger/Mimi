import type { ChatMsg } from "./types";

/** Swappable LLM boundary: implement this to move to Gemini or Claude later. */
export interface LLMProvider {
  chat(messages: ChatMsg[], opts?: { json?: boolean; maxTokens?: number }): Promise<string>;
}

export class GroqProvider implements LLMProvider {
  constructor(
    private apiKey = process.env.GROQ_API_KEY,
    private model = "llama-3.3-70b-versatile",
  ) {}

  async chat(messages: ChatMsg[], opts: { json?: boolean; maxTokens?: number } = {}) {
    if (!this.apiKey) throw new Error("GROQ_API_KEY missing");
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: this.model,
        messages,
        temperature: 0.2,
        max_tokens: opts.maxTokens ?? 500,
        ...(opts.json ? { response_format: { type: "json_object" } } : {}),
      }),
      signal: AbortSignal.timeout(9000),
    });
    if (!res.ok) throw new Error(`Groq ${res.status}`);
    const data = await res.json();
    return (data.choices?.[0]?.message?.content ?? "") as string;
  }
}

export function defaultLLM(): LLMProvider {
  return new GroqProvider();
}
