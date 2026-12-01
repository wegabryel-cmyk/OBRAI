/** Comandos determinísticos do WhatsApp (não passam pela IA). */
export type Command =
  | { kind: "link"; code: string }
  | { kind: "menu" }
  | { kind: "projects" }
  | { kind: "current" }
  | { kind: "switch"; arg: string }
  | { kind: "disconnect" }
  | { kind: "confirm" }
  | { kind: "cancel" }
  | { kind: "free"; text: string };

export function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[!.?]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** `linked` indica se o número já está vinculado (6 dígitos soltos só viram código quando ainda não está). */
export function parseCommand(text: string, linked: boolean): Command {
  const t = normalize(text);
  const link = /^(?:conectar|vincular|codigo)\s*:?\s*(\d{6})$/.exec(t);
  if (link) return { kind: "link", code: link[1] };
  if (!linked && /^\d{6}$/.test(t)) return { kind: "link", code: t };
  if (["menu", "ajuda", "help", "?", "comandos"].includes(t)) return { kind: "menu" };
  if (["minhas obras", "obras", "listar obras"].includes(t)) return { kind: "projects" };
  if (["obra atual", "qual obra"].includes(t)) return { kind: "current" };
  const sw = /^(?:trocar|mudar) (?:de )?obra\s*(.*)$/.exec(t);
  if (sw) return { kind: "switch", arg: sw[1].trim() };
  if (["desconectar", "desvincular", "sair"].includes(t)) return { kind: "disconnect" };
  if (["confirmar", "confirmo", "sim", "pode registrar", "ok confirmar"].includes(t)) return { kind: "confirm" };
  if (["cancelar", "cancela", "nao"].includes(t)) return { kind: "cancel" };
  return { kind: "free", text: text.trim() };
}

/** Escolhe uma obra pelo número da lista ("2") ou por parte do nome. */
export function pickProject<T extends { id: string; name: string }>(projects: T[], arg: string): T | null {
  if (!arg) return null;
  if (/^\d{1,2}$/.test(arg)) return projects[Number(arg) - 1] ?? null;
  const a = normalize(arg);
  const hits = projects.filter((p) => normalize(p.name).includes(a));
  return hits.length === 1 ? hits[0] : null;
}

/** IDs dos botões: confirmação carrega o hash da versão exibida, para não confirmar algo diferente do que a pessoa viu. */
export function confirmButtonId(id: string, hash: string) {
  return `confirm:${id}:${hash}`;
}
export function cancelButtonId(id: string) {
  return `cancel:${id}`;
}
export function parseButtonId(buttonId: string): { action: "confirm"; id: string; hash: string } | { action: "cancel"; id: string } | null {
  const uuid = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
  const c = new RegExp(`^confirm:(${uuid}):([0-9a-f]{32})$`).exec(buttonId);
  if (c) return { action: "confirm", id: c[1], hash: c[2] };
  const x = new RegExp(`^cancel:(${uuid})$`).exec(buttonId);
  if (x) return { action: "cancel", id: x[1] };
  return null;
}

export const MENU_TEXT = [
  "*Obraí no WhatsApp*",
  "Escreva do seu jeito, por exemplo:",
  "• _Paguei 350 de areia hoje no Pix_",
  "• _Quanto já gastei na obra?_",
  "• _Comprar 20 sacos de cimento_",
  "",
  "Comandos:",
  "• *minhas obras*: lista suas obras",
  "• *obra atual*: mostra a obra selecionada",
  "• *trocar obra 2*: muda a obra selecionada",
  "• *confirmar* / *cancelar*: responde à última ação pendente",
  "• *desconectar*: desliga este número da sua conta",
  "",
  "Nada é registrado sem a sua confirmação.",
].join("\n");

export const NOT_LINKED_TEXT = [
  "Olá! Este número ainda não está conectado a uma conta Obraí.",
  "No app, abra *Mais › WhatsApp*, toque em *Gerar código* e envie aqui: *conectar 123456* (com o seu código).",
].join("\n");
