import Link from 'next/link';
import { cn } from '@/lib/cn';
import { formatXof } from '@/lib/format';
import { billingPaths } from '@/features/billing';
import { cleaningPaths } from '@/features/cleaning';
import { recoveryPaths } from '@/features/recovery';
import type { LedgerObject } from '@/features/wallet/ledger-schemas';
import { activityName, categoryName, ledgerObjectName } from '@/features/wallet/ledger-texts';

/*
 * Morceaux communs des écrans du grand livre (transactions, portefeuille de la plateforme).
 */

/** Montant signé : « + 15 000 F CFA », « − 30 000 F CFA » (signe du contrat, jamais recalculé). */
export function signedXof(amount: number): string {
  if (amount > 0) return `+ ${formatXof(amount)}`;
  if (amount < 0) return `− ${formatXof(-amount)}`;
  return formatXof(0);
}

/** Montant signé, en couleur (vert : KSP gagne ; rouge : un produit est rendu). */
export function SignedAmount({ amount, className }: { amount: number; className?: string }) {
  return (
    <span
      className={cn(
        'font-semibold whitespace-nowrap tabular-nums',
        amount > 0 && 'text-success',
        amount < 0 && 'text-danger',
        className,
      )}
    >
      {signedXof(amount)}
    </span>
  );
}

/** Activité et poste d'une ligne. */
export function ActivityCell({ activity, category }: { activity: string; category: string }) {
  return (
    <span className="grid gap-0.5">
      <span className="text-ink">{activityName(activity)}</span>
      <span className="text-small text-ink-muted">{categoryName(category)}</span>
    </span>
  );
}

/**
 * Écran du back-office qui montre l'objet payé, quand il existe et que l'identifiant de l'objet suffit
 * à l'ouvrir. Une séance du Nettoyage s'ouvre depuis son programme (identifiant absent de la ligne) :
 * pas de lien. Le droit d'ouvrir l'écran reste vérifié par cet écran.
 */
export function objectHref(object: LedgerObject): string | null {
  switch (object.objectType) {
    case 'billing_invoice':
      return billingPaths.invoice(object.objectId);
    case 'billing_commission_invoice':
      return recoveryPaths.invoice(object.objectId);
    case 'recovery_case_fee':
      return recoveryPaths.case(object.objectId);
    case 'cleaning_request':
      return cleaningPaths.request(object.objectId);
    case 'cleaning_claim':
      return cleaningPaths.claim(object.objectId);
    case 'cleaning_mission':
      return `${cleaningPaths.missionPrefix}/${encodeURIComponent(object.objectId)}`;
    default:
      return null;
  }
}

/** Objet payé : nom, lien vers son écran quand il existe, identifiant. */
export function ObjectCell({ object, className }: { object: LedgerObject | null; className?: string }) {
  if (!object) return null;
  const name = ledgerObjectName(object);
  const href = objectHref(object);
  return (
    <span className={cn('grid gap-0.5', className)}>
      {href ? (
        <Link href={href} className="text-accent-ink underline">
          {name}
        </Link>
      ) : (
        <span className="text-ink">{name}</span>
      )}
      <span className="text-small text-ink-muted font-mono break-all">{object.objectId}</span>
    </span>
  );
}
