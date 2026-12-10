'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession } from '@/lib/api';
import { cn } from '@/lib/cn';
import { ledgerAccess, walletAccess, walletPaths } from '@/features/wallet/nav';

/**
 * Vue d'ensemble (entrée de l'onglet), puis ce qui attend une action, puis les reversements (lecture),
 * puis le portefeuille de la plateforme (permission à part, ADR-065).
 */
const ITEMS = [
  { href: walletPaths.overview, label: 'Vue d’ensemble', platform: false },
  { href: walletPaths.withdrawals, label: 'Retraits', platform: false },
  { href: walletPaths.creditRequests, label: 'Demandes de crédit', platform: false },
  { href: walletPaths.payouts, label: 'Reversements', platform: false },
  { href: walletPaths.platform, label: 'Plateforme', platform: true },
];

/**
 * Sections de l'onglet Portefeuilles, en pastilles (comme les sections du Nettoyage) : la page courante
 * marquée par `aria-current` ; la vue d'ensemble n'est courante que sur sa propre adresse. Filtrées par
 * les droits de la session (affichage seulement). Rangée ici, comme les onglets de la Finance, pour ne
 * pas alourdir le premier chargement du module.
 */
export function WalletNav() {
  const pathname = usePathname();
  const current = useSession();
  const wallets = current ? walletAccess(current.roles).wallets : true;
  const platform = current ? ledgerAccess(current).platformWallet : true;
  const items = ITEMS.filter((item) => (item.platform ? platform : wallets));
  if (items.length < 2) return null;
  return (
    <nav aria-label="Sections des portefeuilles" className="-mx-gutter overflow-x-auto">
      <ul className="px-gutter flex min-w-max gap-2 pb-1">
        {items.map((item) => {
          const active =
            item.href === walletPaths.overview
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'rounded-control border-line text-ink-muted hover:text-ink hover:border-line-strong flex min-h-11 items-center border px-3 text-[0.9375rem] font-medium whitespace-nowrap',
                  'aria-[current=page]:border-brand aria-[current=page]:bg-brand-soft aria-[current=page]:text-brand-ink aria-[current=page]:font-semibold',
                )}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
