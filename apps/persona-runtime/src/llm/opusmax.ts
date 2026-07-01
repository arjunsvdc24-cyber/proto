// apps/persona-runtime/src/llm/opusmax.ts
// OpusMax LLM vendor — OpenAI-compatible /v1/chat/completions.
//
// W4 addition. Env-driven: OPUSMAX_API_KEY (required), OPUSMAX_BASE_URL
// (default https://api.opusmax.pro/v1), OPUSMAX_MODEL (default opusmax-1).
// Selected via LLM_VENDOR=opusmax. Throws on missing key at construction,
// matching the openai.ts pattern.

import type { LLMClient, LLMMessage, LLMChatOptions, LLMChatResult } from './vendor.js';

console.log('[opusmax] MODULE LOADED at', new Date().toISOString());

export class OpusMaxClient implements LLMClient {
  vendor = 'opusmax';
  private baseURL: string;
  private apiKey: string;
  private defaultModel: string;

  constructor() {
    const key = process.env.OPUSMAX_API_KEY;
    console.log('[opusmax] CONSTRUCTOR keyPrefix=', key?.slice(0, 14));
    if (!key) {
      throw new Error('OPUSMAX_API_KEY is not set');
    }
    this.apiKey = key;
    this.baseURL = process.env.OPUSMAX_BASE_URL ?? 'https://api.opusmax.pro/v1';
    this.defaultModel = process.env.OPUSMAX_MODEL ?? 'claude-sonnet-4-6';
  }

  async chat(messages: LLMMessage[], opts: LLMChatOptions = {}): Promise<LLMChatResult> {
    const body = {
      model: opts.model ?? this.defaultModel,
      max_tokens: opts.maxTokens ?? 800,
      temperature: opts.temperature ?? 0.6,
      stream: false,
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
    };

    const fullUrl = `${this.baseURL}/chat/completions`;
    const bodyJson = JSON.stringify(body);
    const response = await fetch(fullUrl, {
      method: 'POST',
      headers: {
        // OpusMax accepts both `Authorization: Bearer` and `x-api-key`,
        // but in practice (June 2026) only `x-api-key` routes to the
        // underlying model gateway; Bearer returns "Invalid API key"
        // even when the key is valid. See docs/runbook.md §11.
        'x-api-key': this.apiKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: bodyJson,
    });

    // DEBUG (W4.8.1): surface what we sent + raw response so we can compare
    // to the working curl from the dev box.
    const rawText = await response.text().catch(() => '<no body>');
    if (!response.ok) {
      console.error('[opusmax] non-2xx response:', response.status, rawText.slice(0, 500));
      throw new Error(`OpusMax ${response.status}: ${rawText.slice(0, 500)}`);
    }
    const data = JSON.parse(rawText) as {
      choices?: Array<{ message?: { content?: string | null } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };

    if (!response.ok) {
      // already threw above
      throw new Error(`unreachable`);
    }

    const choice = data.choices?.[0];
    if (!choice) {
      throw new Error('No completion in OpusMax response');
    }
    return {
      content: choice.message?.content ?? '',
      usage: {
        tokensIn: data.usage?.prompt_tokens ?? 0,
        tokensOut: data.usage?.completion_tokens ?? 0,
      },
    };
  }
}
