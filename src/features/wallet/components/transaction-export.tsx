'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { FormMessage } from '@/components/ui/field';
import { apiErrorText } from '@/lib/api';
import { exportTransactions, type TransactionFilters } from '@/features/wallet/ledger-api';
import { transactionTexts } from '@/features/wallet/ledger-texts';

const t = transactionTexts.export;

/** Enregistre le fichier reçu sous son nom, par un lien temporaire (aucune donnée gardée). */
function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/**
 * Export CSV des transactions affichées (mêmes filtres), sur action explicite : la période est
 * obligatoire (93 jours au plus, vérifiés par le service, dont le refus s'affiche tel quel).
 */
export function TransactionExport({ filters }: { filters: TransactionFilters }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const { from, to } = filters;

  async function run() {
    if (!from || !to) return;
    setPending(true);
    setError(null);
    setDone(null);
    try {
      const file = await exportTransactions({ ...filters, from, to });
      const name = file.fileName ?? t.fileName(from, to);
      saveFile(file.blob, name);
      setDone(t.done(name));
    } catch (caught) {
      setError(apiErrorText(caught));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="relative grid justify-items-start gap-2">
      <Button
        variant="secondary"
        onClick={run}
        disabled={pending || !from || !to}
        aria-busy={pending || undefined}
        aria-describedby={!from || !to ? 'export-periode' : undefined}
      >
        {pending ? t.pending : t.open}
      </Button>
      {!from || !to ? (
        <p id="export-periode" className="text-small text-ink-muted max-w-reading">
          {t.needPeriod}
        </p>
      ) : null}
      <FormMessage>{error}</FormMessage>
      <FormMessage tone="success">{done}</FormMessage>
    </div>
  );
}
