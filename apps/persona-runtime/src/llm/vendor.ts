// apps/persona-runtime/src/llm/vendor.ts
// LLM vendor abstraction — pluggable Claude/OpenAI/Local
//
// W4.9.1: default is now 'local' so a fresh `pnpm dev` (no env keys)
// boots the candidate loop end-to-end. The 'local' vendor picks:
//   - LocalTemplateClient when OLLAMA_URL is unset (offline template mode,
//     returns deterministic short responses from ./templates/*.md)
//   - LocalOllamaClient when OLLAMA_URL is set (real local LLM via Ollama)
//
// Set LLM_VENDOR explicitly to one of {anthropic, openai, opusmax, local}
// to override.

export interface LLMMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface LLMChatOptions {
  temperature?: number;
  maxTokens?: number;
  model?: string;
}

export interface LLMChatResult {
  content: string;
  usage: { tokensIn: number; tokensOut: number };
}

export interface LLMClient {
  chat(messages: LLMMessage[], opts?: LLMChatOptions): Promise<LLMChatResult>;
  vendor: string;
}

export async function getLLMClient(): Promise<LLMClient> {
  const vendor = process.env.LLM_VENDOR ?? 'local';
  console.log('[vendor] LLM_VENDOR=', JSON.stringify(vendor), 'OPUSMAX_API_KEY set=', Boolean(process.env.OPUSMAX_API_KEY));
  switch (vendor) {
    case 'anthropic': {
      const { AnthropicClient } = await import('./anthropic.js');
      return new AnthropicClient();
    }
    case 'openai': {
      const { OpenAIClient } = await import('./openai.js');
      return new OpenAIClient();
    }
    case 'local': {
      // W4.9.1: dispatch by OLLAMA_URL. No URL → offline template mode
      // (deterministic short responses, no network). URL set → real Ollama.
      if (process.env.OLLAMA_URL) {
        const { LocalOllamaClient } = await import('./local.js');
        return new LocalOllamaClient();
      }
      const { LocalTemplateClient } = await import('./local.js');
      return new LocalTemplateClient();
    }
    case 'opusmax': {
      const { OpusMaxClient } = await import('./opusmax.js');
      return new OpusMaxClient();
    }
    default:
      throw new Error(`Unknown LLM_VENDOR: ${vendor}`);
  }
}
