import { ApiError } from './errors';

/**
 * Envoi d'un contenu au stockage, à l'adresse présignée donnée par le service file (ADR-038) : `PUT`
 * direct, avec exactement les en-têtes signés, sans jeton ni cookie. Le contenu ne passe jamais par la
 * gateway. L'adresse est un secret de courte durée : jamais journalisée ni gardée. Repris du portail
 * (modèle commun des fronts). L'origine du stockage doit être permise par la CSP
 * (`NEXT_PUBLIC_FILE_STORAGE_ORIGIN`, `next.config.ts`).
 */
export async function putToStorage(
  url: string,
  headers: Record<string, string>,
  body: Blob,
  signal?: AbortSignal,
): Promise<void> {
  let response: Response;
  try {
    response = await fetch(url, { method: 'PUT', headers, body, signal, credentials: 'omit' });
  } catch (error) {
    if ((error as Error).name === 'AbortError') throw error;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) throw ApiError.network();
    throw new ApiError(
      0,
      'FILE_STORAGE_UNREACHABLE',
      'Envoi du fichier impossible pour le moment : le stockage des fichiers ne répond pas. Réessayez dans un instant.',
    );
  }
  if (!response.ok) {
    throw new ApiError(
      response.status,
      'FILE_STORAGE_REJECTED',
      'Le stockage a refusé le fichier. Vérifiez son type et sa taille, puis réessayez.',
    );
  }
}
