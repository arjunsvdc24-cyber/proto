// apps/persona-runtime/src/llm/openai.ts
// OpenAI implementation

import OpenAI from 'openai';
import type { LLMClient, LLMMessage, LLMChatOptions, LLMChatResult } from './vendor.js';

export class OpenAIClient implements LLMClient {
  vendor = 'openai';
  private client: OpenAI;

  constructor() {
    if (!process.env.OPENAI_API_KEY) {
      throw new Error('OPENAI_API_KEY is not set');
    }
    this.client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }

  async chat(messages: LLMMessage[], opts: LLMChatOptions = {}): Promise<LLMChatResult> {
    const response = await this.client.chat.completions.create({
      model: opts.model ?? 'gpt-4o',
      max_tokens: opts.maxTokens ?? 800,
      temperature: opts.temperature ?? 0.6,
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
    });
    const choice = response.choices[0];
    if (!choice) throw new Error('No completion in OpenAI response');
    return {
      content: choice.message.content ?? '',
      usage: {
        tokensIn: response.usage?.prompt_tokens ?? 0,
        tokensOut: response.usage?.completion_tokens ?? 0,
      },
    };
  }
}
