/** Convenção de caminhos no bucket privado `workspace-files`: {workspace}/{obra|_}/{tipo}/{uuid}.{ext} */
export const FILE_KINDS = ["receipts", "covers", "invoices", "documents", "photos", "diary"] as const;
export type FileKind = (typeof FILE_KINDS)[number];

/** Tipo → extensão. A extensão do arquivo salvo vem do tipo (não do nome enviado pelo usuário). */
export const MIME_EXT = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "application/pdf": "pdf",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
  "audio/ogg": "ogg",
  "audio/webm": "webm",
} as const;
export type AllowedMime = keyof typeof MIME_EXT;
export const ALLOWED_MIME = Object.keys(MIME_EXT) as AllowedMime[];
export const DOCUMENT_MIME: AllowedMime[] = ["image/jpeg", "image/png", "image/webp", "image/heic", "application/pdf"];
export const MAX_FILE_BYTES = 20 * 1024 * 1024;

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const PATH_RE = new RegExp(`^(${UUID})/(${UUID}|_)/(${FILE_KINDS.join("|")})/(${UUID})\\.(${Object.values(MIME_EXT).join("|")})$`);

export function buildPath(workspaceId: string, projectId: string | null, kind: FileKind, mime: string, id: string) {
  const ext = MIME_EXT[mime as AllowedMime];
  if (!ext) throw new Error("unsupported_mime");
  return `${workspaceId}/${projectId ?? "_"}/${kind}/${id}.${ext}`;
}

export function isImagePath(path: string | null | undefined) {
  return !!path && /\.(jpg|png|webp|heic)$/.test(path);
}
export function isVideoPath(path: string | null | undefined) {
  return !!path && /\.(mp4|mov)$/.test(path);
}
export function isAudioPath(path: string | null | undefined) {
  return !!path && /\.(mp3|m4a|ogg|webm)$/.test(path);
}

/** Valida que o caminho segue a convenção e pertence ao workspace informado. */
export function isValidPath(path: string, workspaceId: string, kind?: FileKind): boolean {
  const m = PATH_RE.exec(path);
  if (!m) return false;
  if (m[1] !== workspaceId) return false;
  if (kind && m[3] !== kind) return false;
  return true;
}
