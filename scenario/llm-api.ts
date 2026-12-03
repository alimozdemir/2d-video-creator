/** The Anthropic API through the official SDK. Not the default: billed per use, needs ANTHROPIC_API_KEY or another login the SDK finds. */
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import type { Chat, Options } from './llm.ts';
import { instructions } from './prompt.ts';
import { Scenario } from './schema.ts';

export function apiChat({ model, effort }: Options): Chat {
  const client = new Anthropic(), messages: Anthropic.Beta.BetaMessageParam[] = [];
  return {
    async ask(text) {
      messages.push({ role: 'user', content: text });
      try {
        const message = await client.beta.messages.stream({
          model, max_tokens: 64000, messages,
          // the instructions are the same every time, so repeated calls read them from the cache
          system: [{ type: 'text', text: instructions, cache_control: { type: 'ephemeral' } }],
          output_config: { effort, format: betaZodOutputFormat(Scenario) },
          // if a safety check declines by mistake, another model answers in the same call
          betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
        }).finalMessage();
        if (message.stop_reason === 'refusal') throw new Error(`The model declined${message.stop_details?.explanation ? `: ${message.stop_details.explanation}` : ''}`);
        if (message.stop_reason === 'max_tokens') throw new Error('The answer was cut off at the token limit');
        messages.push({ role: 'assistant', content: message.content });
        return JSON.parse(message.content.filter((b) => b.type === 'text').map((b) => b.text).join(''));
      } catch (e) {
        if (e instanceof Anthropic.AuthenticationError) throw new Error('The API did not accept the credentials. Set ANTHROPIC_API_KEY, or leave out --via api to use your subscription.');
        if (e instanceof Anthropic.RateLimitError) throw new Error('The API rate limit is reached. Try again later.');
        throw e;
      }
    },
  };
}
