import * as z from 'zod/mini';
import { api, parseResponse } from '@/lib/api';
// Hors de l'index de `lib/api` : seul l'envoi d'une pièce télécharge ce code.
import { putToStorage } from '@/lib/api/upload';

/*
 * Pièce du recouvrement déposée par le back-office (service file, ADR-038, finalité
 * `recovery_evidence` : PDF, JPEG, PNG, WebP, 10 Mo) : déclaration, envoi direct au stockage,
 * confirmation. L'identifiant du fichier est ensuite transmis à la route du dossier qui le rattache.
 */

export const EVIDENCE_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'] as const;
export const EVIDENCE_MAX_BYTES = 10 * 1024 * 1024;

const storedFileSchema = z.object({ id: z.string(), status: z.string() });
const fileUploadSchema = z.object({
  file: storedFileSchema,
  upload: z.object({ url: z.string(), headers: z.record(z.string(), z.string()) }),
});

/** Contrôle local avant l'envoi : `null` si le fichier convient, sinon la raison. */
export function evidenceProblem(file: File): 'type' | 'size' | null {
  if (!(EVIDENCE_TYPES as readonly string[]).includes(file.type)) return 'type';
  return file.size > EVIDENCE_MAX_BYTES ? 'size' : null;
}

/** Dépose la pièce et renvoie l'identifiant du fichier confirmé. */
export async function uploadEvidence(file: File): Promise<string> {
  const declared = parseResponse(
    fileUploadSchema,
    await api.post('/api/v1/file/uploads', {
      purpose: 'recovery_evidence',
      fileName: file.name || 'piece',
      contentType: file.type,
      sizeBytes: file.size,
    }),
  );
  await putToStorage(declared.upload.url, declared.upload.headers, file);
  const id = encodeURIComponent(declared.file.id);
  const done = parseResponse(storedFileSchema, await api.post(`/api/v1/file/files/${id}/complete`));
  return done.id;
}
