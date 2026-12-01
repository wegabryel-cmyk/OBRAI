import { z } from "zod";

/** Mensagem recebida, reduzida ao mínimo necessário para processar (sem guardar o payload inteiro da Meta). */
export type InboundMessage = {
  wamid: string;
  phone: string;
  type: "text" | "button" | "media" | "other";
  text?: string;
  buttonId?: string;
  mediaType?: string;
};

const messageSchema = z.object({
  id: z.string().min(1).max(256),
  from: z.string().regex(/^[0-9]{10,15}$/),
  type: z.string(),
  text: z.object({ body: z.string() }).optional(),
  interactive: z
    .object({
      type: z.string(),
      button_reply: z.object({ id: z.string(), title: z.string().optional() }).optional(),
      list_reply: z.object({ id: z.string(), title: z.string().optional() }).optional(),
    })
    .optional(),
  button: z.object({ payload: z.string().optional(), text: z.string().optional() }).optional(),
});

const payloadSchema = z.object({
  object: z.literal("whatsapp_business_account"),
  entry: z.array(
    z.object({
      changes: z.array(
        z.object({
          field: z.string(),
          value: z.object({ messages: z.array(z.unknown()).optional() }).loose(),
        }),
      ),
    }),
  ),
});

const MEDIA = new Set(["audio", "image", "video", "document", "sticker", "voice"]);

/** Extrai as mensagens de um payload de webhook. Itens inválidos são ignorados; status de entrega não geram mensagens. */
export function parseWebhookPayload(body: unknown): InboundMessage[] {
  const parsed = payloadSchema.safeParse(body);
  if (!parsed.success) return [];
  const out: InboundMessage[] = [];
  for (const entry of parsed.data.entry) {
    for (const change of entry.changes) {
      if (change.field !== "messages") continue;
      for (const raw of change.value.messages ?? []) {
        const m = messageSchema.safeParse(raw);
        if (!m.success) continue;
        const { id, from, type } = m.data;
        if (type === "text" && m.data.text) {
          out.push({ wamid: id, phone: from, type: "text", text: m.data.text.body.slice(0, 4000) });
        } else if (type === "interactive" && m.data.interactive) {
          const reply = m.data.interactive.button_reply ?? m.data.interactive.list_reply;
          if (reply) out.push({ wamid: id, phone: from, type: "button", buttonId: reply.id.slice(0, 256) });
        } else if (type === "button" && m.data.button?.payload) {
          out.push({ wamid: id, phone: from, type: "button", buttonId: m.data.button.payload.slice(0, 256) });
        } else if (MEDIA.has(type)) {
          out.push({ wamid: id, phone: from, type: "media", mediaType: type });
        } else {
          out.push({ wamid: id, phone: from, type: "other" });
        }
      }
    }
  }
  return out;
}
