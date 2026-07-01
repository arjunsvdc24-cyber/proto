// apps/persona-runtime/src/llm/local.ts
// Local implementation: two modes
//
//   1. LocalOllamaClient — when OLLAMA_URL is set, talks to a real local
//      LLM via Ollama's HTTP API.
//   2. LocalTemplateClient — when OLLAMA_URL is unset, returns
//      deterministic short responses from ./templates/*.md so the
//      candidate loop runs offline without any external LLM.
//
// LocalTemplateClient dispatches by sniffing the system prompt for
// markers left by the calling routes:
//   - "rubric" + "verdict" markers  → review JSON (review.ts)
//   - "relevance", "depth", "clarity", "roleFit" markers → interview axis JSON
//   - "decision in 2-3 sentences" markers → interview decision prose
//   - default → generic persona message prose
//
// The templates are simple markdown files with one {{var}} interpolation
// and a small heuristic that varies the response by submission length.
// See ./templates/*.md for the actual responses.

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type {
  LLMClient,
  LLMMessage,
  LLMChatOptions,
  LLMChatResult,
} from './vendor.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEMPLATES_DIR = path.resolve(__dirname, 'templates');

function loadTemplate(name: string): string {
  return fs.readFileSync(path.join(TEMPLATES_DIR, name), 'utf8').trim();
}

function lastUserText(messages: LLMMessage[]): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m && m.role === 'user') return m.content;
  }
  return '';
}

function systemPrompt(messages: LLMMessage[]): string {
  return messages.find((m) => m.role === 'system')?.content ?? '';
}

// ============================================================
// LocalTemplateClient — offline deterministic responses
// ============================================================

export class LocalTemplateClient implements LLMClient {
  vendor = 'local';

  async chat(
    messages: LLMMessage[],
    _opts: LLMChatOptions = {},
  ): Promise<LLMChatResult> {
    const sys = systemPrompt(messages);
    const userText = lastUserText(messages);

    // Dispatch by markers in the system prompt. Routes leave stable
    // markers in their prompts (see review.ts, interview.ts, message.ts).
    if (/rubric/i.test(sys) && /verdict/i.test(sys)) {
      return this.reviewResponse(userText);
    }
    if (/\brelevance\b.*\bdepth\b.*\bclarity\b.*\broleFit\b/i.test(sys)) {
      return this.interviewAxisResponse();
    }
    if (/decision in 2-3 sentences/i.test(sys)) {
      return this.interviewDecisionResponse();
    }
    return this.messageResponse();
  }

  private reviewResponse(userText: string): LLMChatResult {
    // Heuristic: longer / more-structured submissions get Approved,
    // short ones get NeedsChanges. Trivial "Rejected" is rare in
    // template mode because there's nothing egregiously wrong to
    // demonstrate — production LLM gives nuance this client can't.
    const len = userText.trim().length;
    const looksStructured =
      /```/.test(userText) || // code block
      /\b(function|class|const|let|return|SELECT|FROM)\b/.test(userText);

    if (len >= 400 && looksStructured) {
      const body = loadTemplate('review-good.md');
      return {
        content: JSON.stringify({
          rubric: { correctness: 4, completeness: 4, clarity: 4, tests: 3 },
          score: 4,
          verdict: 'Approved',
          comments: body,
        }),
        usage: { tokensIn: 0, tokensOut: 0 },
      };
    }
    const body = loadTemplate('review-needs-work.md');
    return {
      content: JSON.stringify({
        rubric: { correctness: 2, completeness: 2, clarity: 3, tests: 1 },
        score: 2,
        verdict: 'NeedsChanges',
        comments: body,
      }),
      usage: { tokensIn: 0, tokensOut: 0 },
    };
  }

  private interviewAxisResponse(): LLMChatResult {
    return {
      content: JSON.stringify({
        relevance: 3,
        depth: 3,
        clarity: 4,
        roleFit: 3,
      }),
      usage: { tokensIn: 0, tokensOut: 0 },
    };
  }

  private interviewDecisionResponse(): LLMChatResult {
    const body = loadTemplate('interview-decision.md');
    return { content: body, usage: { tokensIn: 0, tokensOut: 0 } };
  }

  private messageResponse(): LLMChatResult {
    const body = loadTemplate('message-default.md');
    return { content: body, usage: { tokensIn: 0, tokensOut: 0 } };
  }
}

// ============================================================
// LocalOllamaClient — real local LLM via Ollama
// ============================================================

export class LocalOllamaClient implements LLMClient {
  vendor = 'local';
  private baseUrl: string;

  constructor() {
    this.baseUrl = process.env.OLLAMA_URL ?? 'http://localhost:11434';
  }

  async chat(
    messages: LLMMessage[],
    opts: LLMChatOptions = {},
  ): Promise<LLMChatResult> {
    const response = await fetch(`${this.baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: opts.model ?? 'llama3.1',
        messages: messages.map((m) => ({ role: m.role, content: m.content })),
        stream: false,
        options: { temperature: opts.temperature ?? 0.6 },
      }),
    });
    if (!response.ok) {
      throw new Error(
        `Ollama returned ${response.status}: ${await response.text()}`,
      );
    }
    const data = (await response.json()) as {
      message: { content: string };
      eval_count?: number;
      prompt_eval_count?: number;
    };
    return {
      content: data.message.content,
      usage: {
        tokensIn: data.prompt_eval_count ?? 0,
        tokensOut: data.eval_count ?? 0,
      },
    };
  }
}
