/** Demonstração estática da conversa. Rotulada como exemplo ilustrativo (seção 33). */
export function WhatsAppDemo() {
  const msgs: { from: "me" | "bot"; text: string }[] = [
    { from: "me", text: "Paguei 350 de areia hoje no Pix" },
    { from: "bot", text: "Preparei a despesa:\nAreia · R$ 350,00 · Pix · hoje\nObra: Casa da Serra\n\nConfirma o registro?" },
    { from: "me", text: "✅ Confirmar" },
    { from: "bot", text: "Registrado! Você já pagou R$ 48.200,00 dos R$ 120.000,00 previstos." },
  ];
  return (
    <figure className="mx-auto w-full max-w-sm rounded-2xl border bg-[#efeae2] p-4 shadow-sm dark:bg-surface-muted" aria-label="Exemplo ilustrativo de conversa com o assistente">
      <ul className="space-y-2">
        {msgs.map((m, i) => (
          <li key={i} className={m.from === "me" ? "flex justify-end" : "flex justify-start"}>
            <p className={`max-w-[85%] whitespace-pre-line rounded-lg px-3 py-2 text-sm shadow-sm ${m.from === "me" ? "bg-[#d9fdd3] text-black" : "bg-white text-black"}`}>{m.text}</p>
          </li>
        ))}
      </ul>
      <figcaption className="mt-3 text-center text-xs text-muted-foreground">Exemplo ilustrativo. Valores fictícios.</figcaption>
    </figure>
  );
}
