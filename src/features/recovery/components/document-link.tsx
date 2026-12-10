'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { FormMessage } from '@/components/ui/field';
import { formatDateTime } from '@/lib/format';
import { caseExtraTexts } from '@/features/recovery/case-extra-texts';
import { errorText } from '@/features/recovery/errors';
import { getDocumentUrl } from '@/features/recovery/litigation-api';
import type { DownloadUrl } from '@/features/recovery/litigation-schemas';

const t = caseExtraTexts.documents;
const LINK =
  'text-accent-ink inline-flex min-h-11 items-center font-semibold underline underline-offset-4 break-all';

/**
 * Lecture d'une pièce sur action explicite : le lien signé, de courte durée, est demandé au clic
 * (`GET …/documents/{document}/download-url`, lecture tracée), puis proposé à l'ouverture dans un nouvel
 * onglet. Il n'entre jamais dans l'adresse du back-office ni dans un journal.
 */
export function DocumentLink({
  caseId,
  documentId,
  label,
  openLabel = t.open,
}: {
  caseId: string;
  documentId: string;
  /** Nom de la pièce, repris dans les noms accessibles. */
  label: string;
  openLabel?: string;
}) {
  const [link, setLink] = useState<DownloadUrl | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function prepare() {
    setPending(true);
    setError(null);
    try {
      setLink(await getDocumentUrl(caseId, documentId));
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setPending(false);
    }
  }

  if (link && new Date(link.expiresAt) > new Date()) {
    return (
      <span className="grid gap-1">
        <a href={link.url} target="_blank" rel="noopener noreferrer" className={LINK}>
          {t.ready(label)}
        </a>
        <span className="text-small text-ink-muted">{t.expires(formatDateTime(link.expiresAt))}</span>
      </span>
    );
  }
  return (
    <span className="grid justify-items-start gap-1">
      <Button
        variant="secondary"
        onClick={prepare}
        disabled={pending}
        aria-busy={pending || undefined}
        aria-label={openLabel === t.open ? t.openFor(label) : undefined}
      >
        {pending ? t.loading : openLabel}
      </Button>
      <FormMessage>{error}</FormMessage>
    </span>
  );
}
