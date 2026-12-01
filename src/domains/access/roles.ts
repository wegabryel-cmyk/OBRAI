/**
 * Matriz de permissões (espelha as funções private.* do banco).
 * O banco (RLS) é a autoridade final; esta matriz serve para a interface e
 * para verificações antecipadas no servidor, com mensagens claras.
 */
export const ROLES = ["owner", "admin", "partner", "collaborator", "foreman", "engineer", "viewer"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  owner: "Proprietário",
  admin: "Administrador",
  partner: "Familiar ou sócio",
  collaborator: "Colaborador",
  foreman: "Mestre de obras",
  engineer: "Engenheiro convidado",
  viewer: "Visualizador",
};

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  owner: "Acesso total ao workspace, às obras e à assinatura.",
  admin: "Gerencia obras, pessoas, financeiro e configurações.",
  partner: "Administra as obras junto com você.",
  collaborator: "Registra despesas, compras e informações do dia a dia.",
  foreman: "Registra atividades, presença, materiais e avanço da obra.",
  engineer: "Acompanha cronograma, documentos e atividades técnicas.",
  viewer: "Apenas visualiza as informações liberadas.",
};

export type Permission =
  | "workspace.manage"
  | "members.manage"
  | "billing.manage"
  | "project.create"
  | "project.update"
  | "project.delete"
  | "budget.revise"
  | "finance.write"
  | "finance.read"
  | "finance.manage"
  | "purchases.write"
  | "labor.write"
  | "schedule.write"
  | "diary.write"
  | "documents.write"
  | "assistant.use"
  | "progress.update"
  | "audit.read";

const MATRIX: Record<Permission, readonly Role[]> = {
  "workspace.manage": ["owner", "admin"],
  "members.manage": ["owner", "admin"],
  "billing.manage": ["owner"],
  "project.create": ["owner", "admin", "partner"],
  "project.update": ["owner", "admin", "partner"],
  "project.delete": ["owner", "admin"],
  "budget.revise": ["owner", "admin", "partner"],
  "finance.write": ["owner", "admin", "partner", "collaborator", "foreman"],
  "finance.read": ["owner", "admin", "partner", "collaborator", "foreman", "engineer", "viewer"],
  "finance.manage": ["owner", "admin", "partner"],
  "purchases.write": ["owner", "admin", "partner", "collaborator", "foreman"],
  "labor.write": ["owner", "admin", "partner", "collaborator", "foreman"],
  "schedule.write": ["owner", "admin", "partner", "collaborator", "foreman", "engineer"],
  "diary.write": ["owner", "admin", "partner", "collaborator", "foreman", "engineer"],
  "documents.write": ["owner", "admin", "partner", "collaborator", "foreman", "engineer"],
  "assistant.use": ["owner", "admin", "partner", "collaborator", "foreman", "engineer", "viewer"],
  "progress.update": ["owner", "admin", "partner", "collaborator", "foreman"],
  "audit.read": ["owner", "admin"],
};

export function can(role: Role | null | undefined, permission: Permission): boolean {
  return !!role && MATRIX[permission].includes(role);
}

/** Perfis que um usuário pode atribuir em convites. Ninguém convida como proprietário. */
export function assignableRoles(inviter: Role): Role[] {
  if (inviter === "owner") return ["admin", "partner", "collaborator", "foreman", "engineer", "viewer"];
  if (inviter === "admin") return ["partner", "collaborator", "foreman", "engineer", "viewer"];
  return [];
}
