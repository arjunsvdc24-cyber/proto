// apps/persona-runtime/src/llm/anthropic.ts
// Anthropic Claude implementation

import Anthropic from '@anthropic-ai/sdk';
import type { LLMClient, LLMMessage, LLMChatOptions, LLMChatResult } from './vendor.js';

export class AnthropicClient implements LLMClient {
  vendor = 'anthropic';
  private client: Anthropic;
  private defaultModel: string;

  constructor() {
    if (!process.env.ANTHROPIC_API_KEY) {
      throw new Error('ANTHROPIC_API_KEY is not set');
    }
    this.client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    this.defaultModel = process.env.ANTHROPIC_MODEL ?? 'claude-sonnet-4-6';
  }

  async chat(messages: LLMMessage[], opts: LLMChatOptions = {}): Promise<LLMChatResult> {
    const system = messages.find((m) => m.role === 'system')?.content;
    const userAssistant = messages.filter((m) => m.role !== 'system');

    const response = await this.client.messages.create({
      model: opts.model ?? this.defaultModel,
      max_tokens: opts.maxTokens ?? 800,
      temperature: opts.temperature ?? 0.6,
      system: system ?? '',
      messages: userAssistant.map((m) => ({
        role: m.role as 'user' | 'assistant',
        content: m.content,
      })),
    });

    const content = response.content[0];
    if (!content || content.type !== 'text') {
      throw new Error('No text content in Anthropic response');
    }
    return {
      content: content.text,
      usage: {
        tokensIn: response.usage.input_tokens,
        tokensOut: response.usage.output_tokens,
      },
    };
  }
}
