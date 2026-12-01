export const PROJECT_TYPES = {
  residential_construction: "Construção residencial",
  residential_renovation: "Reforma residencial",
  commercial_construction: "Construção comercial",
  commercial_renovation: "Reforma comercial",
  build_to_sell: "Construção para revenda",
  build_to_rent: "Construção para aluguel",
  other: "Outro",
} as const;
export type ProjectType = keyof typeof PROJECT_TYPES;

export const PROJECT_SITUATIONS = {
  planning: "Estou planejando",
  not_started: "Ainda não iniciei",
  in_progress: "Minha obra já está em andamento",
  finishing: "Estou finalizando",
} as const;
export type ProjectSituation = keyof typeof PROJECT_SITUATIONS;

export const PROJECT_STATUSES = {
  planning: "Planejamento",
  in_progress: "Em andamento",
  paused: "Pausada",
  finishing: "Em finalização",
  completed: "Concluída",
  archived: "Arquivada",
  cancelled: "Cancelada",
} as const;
export type ProjectStatus = keyof typeof PROJECT_STATUSES;

export const ACTIVE_STATUSES: ProjectStatus[] = ["planning", "in_progress", "paused", "finishing"];

export const DEFAULT_STAGES = [
  "Planejamento e documentação",
  "Preparação do terreno",
  "Fundação",
  "Estrutura",
  "Alvenaria",
  "Cobertura",
  "Instalações elétricas",
  "Instalações hidráulicas",
  "Revestimentos",
  "Pintura",
  "Acabamentos",
  "Limpeza e entrega",
] as const;

export const UF = ["AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"] as const;
