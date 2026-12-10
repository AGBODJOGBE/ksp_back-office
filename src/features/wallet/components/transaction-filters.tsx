'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { SelectField } from '@/components/ui/select-field';
import type { HolderType } from '@/features/wallet/api';
import type { TransactionFilters } from '@/features/wallet/ledger-api';
import {
  FINANCE_CALLERS,
  FINANCE_CATEGORIES,
  FINANCE_KINDS,
  type FinanceActivity,
} from '@/features/wallet/ledger-schemas';
import {
  activityName,
  callerName,
  CATEGORIES_BY_ACTIVITY,
  categoryName,
  kindName,
  ledgerObjectName,
  transactionTexts,
} from '@/features/wallet/ledger-texts';
import { holderTypeOf, walletPaths } from '@/features/wallet/paths';
import { holderKind } from '@/features/wallet/requests-texts';

const t = transactionTexts.filters;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const OBJECT_TYPE = /^[a-z][a-z0-9_]{2,49}$/;

/** Paramètres de l'adresse (en français) ; les valeurs sont les codes du contrat. */
const PARAMS = {
  activity: 'activite',
  category: 'poste',
  kind: 'sorte',
  caller: 'appelant',
  from: 'du',
  to: 'au',
  holderType: 'type',
  holderId: 'titulaire',
  objectType: 'objet-type',
  objectId: 'objet',
} as const;
type ParamKey = keyof typeof PARAMS;

const oneOf = <T extends string>(list: readonly T[], value: string | null): T | undefined =>
  list.find((item) => item === value);

/**
 * Filtres de l'historique lus dans l'adresse (l'état se partage) et validés : une valeur hors contrat
 * est ignorée. L'activité est limitée à celles que la session peut lire ; sans permission sur toutes les
 * activités, la première lisible est choisie par défaut (chacune a sa route).
 */
export function useTransactionFilters(activities: readonly FinanceActivity[], allActivities: boolean) {
  const params = useSearchParams();
  const pathname = usePathname();
  const { replace } = useRouter();
  const read = (key: ParamKey) => params.get(PARAMS[key]);

  const activity = oneOf(activities, read('activity')) ?? (allActivities ? undefined : activities[0]);
  const category = oneOf(FINANCE_CATEGORIES, read('category'));
  const kind = oneOf(FINANCE_KINDS, read('kind'));
  const caller = oneOf(FINANCE_CALLERS, read('caller'));
  const from = DATE.test(read('from') ?? '') ? (read('from') ?? undefined) : undefined;
  const to = DATE.test(read('to') ?? '') ? (read('to') ?? undefined) : undefined;
  const holderType = holderTypeOf(read('holderType') ?? '');
  const holderId = UUID.test(read('holderId') ?? '') ? read('holderId') : null;
  const objectType = OBJECT_TYPE.test(read('objectType') ?? '') ? read('objectType') : null;
  const objectId = UUID.test(read('objectId') ?? '') ? read('objectId') : null;

  // Objets stables : la lecture en dépend (`usePagedList` exige un `load` stable).
  const holder = useMemo(
    () => (holderType && holderId ? { type: holderType, id: holderId } : undefined),
    [holderType, holderId],
  );
  const object = useMemo(
    () => (objectType && objectId ? { type: objectType, id: objectId } : undefined),
    [objectType, objectId],
  );
  const filters: TransactionFilters = { activity, category, kind, caller, from, to, holder, object };

  function update(changes: Partial<Record<ParamKey, string>>) {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(changes) as Array<[ParamKey, string]>) {
      if (value) next.set(PARAMS[key], value);
      else next.delete(PARAMS[key]);
    }
    const query = next.toString();
    replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  const filtered = Boolean(category || kind || caller || from || to || holder || object);
  return {
    filters,
    filtered: filtered || Boolean(allActivities && activity),
    update,
    clear: () => replace(pathname, { scroll: false }),
  };
}

/** Choix des filtres : activité (celles lisibles), poste (ceux de l'activité), sorte, appelant, période. */
export function TransactionFilterFields({
  activities,
  allActivities,
  filters,
  update,
}: {
  activities: readonly FinanceActivity[];
  allActivities: boolean;
  filters: TransactionFilters;
  update: (changes: Partial<Record<ParamKey, string>>) => void;
}) {
  const categories = filters.activity
    ? (CATEGORIES_BY_ACTIVITY[filters.activity] ?? FINANCE_CATEGORIES)
    : FINANCE_CATEGORIES;
  return (
    <fieldset className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <legend className="sr-only">{t.title}</legend>
      {activities.length > 1 || allActivities ? (
        <SelectField
          id="filtre-activite"
          label={t.activity}
          value={filters.activity ?? ''}
          onChange={(event) => update({ activity: event.target.value, category: '' })}
        >
          {allActivities ? <option value="">{transactionTexts.all}</option> : null}
          {activities.map((code) => (
            <option key={code} value={code}>
              {activityName(code)}
            </option>
          ))}
        </SelectField>
      ) : null}
      <SelectField
        id="filtre-poste"
        label={t.category}
        value={filters.category ?? ''}
        onChange={(event) => update({ category: event.target.value })}
      >
        <option value="">{transactionTexts.allMasc}</option>
        {categories.map((code) => (
          <option key={code} value={code}>
            {categoryName(code)}
          </option>
        ))}
      </SelectField>
      <SelectField
        id="filtre-sorte"
        label={t.kind}
        value={filters.kind ?? ''}
        onChange={(event) => update({ kind: event.target.value })}
      >
        <option value="">{transactionTexts.all}</option>
        {FINANCE_KINDS.map((code) => (
          <option key={code} value={code}>
            {kindName(code)}
          </option>
        ))}
      </SelectField>
      <SelectField
        id="filtre-appelant"
        label={t.caller}
        value={filters.caller ?? ''}
        onChange={(event) => update({ caller: event.target.value })}
      >
        <option value="">{transactionTexts.allMasc}</option>
        {FINANCE_CALLERS.map((code) => (
          <option key={code} value={code}>
            {callerName(code)}
          </option>
        ))}
      </SelectField>
      <TextField
        id="filtre-du"
        type="date"
        label={t.from}
        value={filters.from ?? ''}
        max={filters.to}
        onChange={(event) => update({ from: event.target.value })}
      />
      <TextField
        id="filtre-au"
        type="date"
        label={t.to}
        value={filters.to ?? ''}
        min={filters.from}
        onChange={(event) => update({ to: event.target.value })}
      />
    </fieldset>
  );
}

/** Filtres posés par un lien (titulaire, objet payé) : rappelés, avec leur retrait. */
export function SelectionChips({
  filters,
  update,
}: {
  filters: TransactionFilters;
  update: (changes: Partial<Record<ParamKey, string>>) => void;
}) {
  const { holder, object } = filters;
  if (!holder && !object) return null;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {holder ? (
        <Chip
          title={t.byHolder}
          label={`${holderKind(holder.type)} · ${holder.id}`}
          href={walletPaths.holder(holder.type as HolderType, holder.id)}
          remove={t.removeHolder}
          onRemove={() => update({ holderType: '', holderId: '' })}
        />
      ) : null}
      {object ? (
        <Chip
          title={t.byObject}
          label={`${ledgerObjectName({ objectType: object.type, part: null })} · ${object.id}`}
          remove={t.removeObject}
          onRemove={() => update({ objectType: '', objectId: '' })}
        />
      ) : null}
    </div>
  );
}

function Chip({
  title,
  label,
  href,
  remove,
  onRemove,
}: {
  title: string;
  label: string;
  href?: string;
  remove: string;
  onRemove: () => void;
}) {
  return (
    <div className="border-line rounded-control flex flex-wrap items-center gap-3 border p-3">
      <span className="text-small grid min-w-0 flex-1 gap-0.5">
        <span className="text-ink font-semibold">{title}</span>
        {href ? (
          <Link href={href} className="text-accent-ink break-all underline">
            {label}
          </Link>
        ) : (
          <span className="text-ink-muted break-all">{label}</span>
        )}
      </span>
      <Button variant="secondary" onClick={onRemove} aria-label={remove}>
        {t.remove}
      </Button>
    </div>
  );
}
