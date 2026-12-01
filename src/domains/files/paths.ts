/** Convenção de caminhos no bucket privado `workspace-files`: {workspace}/{obra|_}/{tipo}/{uuid}.{ext} */
export const FILE_KINDS = ["receipts", "covers", "invoices", "documents", "photos"] as const;
export type FileKind = (typeof FILE_KINDS)[number];

export const ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp", "image/heic", "application/pdf"] as const;
export const MAX_FILE_BYTES = 20 * 1024 * 1024;

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const PATH_RE = new RegExp(`^(${UUID})/(${UUID}|_)/(${FILE_KINDS.join("|")})/(${UUID})\\.(jpg|png|webp|heic|pdf)$`);

export function buildPath(workspaceId: string, projectId: string | null, kind: FileKind, fileName: string, id: string) {
  const ext = (fileName.split(".").pop() ?? "bin").toLowerCase().replace("jpeg", "jpg");
  return `${workspaceId}/${projectId ?? "_"}/${kind}/${id}.${ext}`;
}

/** Valida que o caminho segue a convenção e pertence ao workspace informado. */
export function isValidPath(path: string, workspaceId: string, kind?: FileKind): boolean {
  const m = PATH_RE.exec(path);
  if (!m) return false;
  if (m[1] !== workspaceId) return false;
  if (kind && m[3] !== kind) return false;
  return true;
}
