/** Next.js Server Action — call from a form / RSC. */
"use server";

import { createInfraiAction } from "@infrai/sdk/nextjs";

export const chatAction = createInfraiAction(
  async (client, input: { prompt: string }) => {
    const r = await client.ai.chat({ messages: input.prompt });
    return { content: r.content, usage: r.usage };
  },
);
