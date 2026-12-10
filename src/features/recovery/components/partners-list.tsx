'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { ResponsiveTable, type TableColumn } from '@/components/ui/responsive-table';
import { SelectField } from '@/components/ui/select-field';
import { usePagedList } from '@/lib/use-paged-list';
import { loadErrorText } from '@/features/recovery/errors';
import { PARTNER_KINDS, type PartnerKind } from '@/features/recovery/litigation-schemas';
import { partnerKindLabel, partnerStatusLabel } from '@/features/recovery/litigation-texts';
import { PARTNER_STATUSES, type Partner, type PartnerStatus } from '@/features/recovery/partner-schemas';
import { partnerTexts } from '@/features/recovery/partner-texts';
import { listPartners } from '@/features/recovery/partners-api';
import { PARTNER_PARAMS, recoveryPaths } from '@/features/recovery/paths';
import { formatBps } from '@/features/recovery/texts';
import { ListState, Note, useRecoveryAccess } from './parts';

const t = partnerTexts.list;

export const partnerStatusTone = (status: PartnerStatus): BadgeTone =>
  status === 'active' ? 'success' : status === 'suspended' ? 'danger' : 'warning';

const columns: TableColumn<Partner>[] = [
  {
    key: 'name',
    header: t.name,
    primary: true,
    cell: (partner) => (
      <Link
        href={recoveryPaths.partner(partner.id)}
        className="text-accent-ink stretched-link underline-offset-4 hover:underline"
      >
        {partner.name}
      </Link>
    ),
  },
  { key: 'kind', header: t.kind, cell: (partner) => partnerKindLabel(partner.kind) },
  {
    key: 'status',
    header: t.status,
    cell: (partner) => (
      <Badge tone={partnerStatusTone(partner.status)} dot>
        {partnerStatusLabel(partner.status)}
      </Badge>
    ),
  },
  { key: 'communes', header: t.communes, cell: (partner) => partner.communeKeys.join(', ') },
  { key: 'open', header: t.open, cell: (partner) => String(partner.openAssignments) },
  {
    key: 'rate',
    header: t.rate,
    cell: (partner) => (partner.successRateBps === null ? '' : formatBps(partner.successRateBps)),
  },
];

const oneOf = <T extends string>(values: readonly T[], raw: string | null): T | undefined =>
  raw && (values as readonly string[]).includes(raw) ? (raw as T) : undefined;

/** Partenaires (`GET /recovery/partners`), filtrés dans l'adresse : métier, statut, commune. */
export function PartnersList() {
  const access = useRecoveryAccess();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const kind = oneOf<PartnerKind>(PARTNER_KINDS, params.get(PARTNER_PARAMS.kind));
  const status = oneOf<PartnerStatus>(PARTNER_STATUSES, params.get(PARTNER_PARAMS.status));
  const rawCommune = (params.get(PARTNER_PARAMS.communeKey) ?? '').trim();
  const communeKey = rawCommune && rawCommune.length <= 60 ? rawCommune : undefined;
  const [commune, setCommune] = useState(communeKey ?? '');
  const load = useMemo(() => listPartners({ kind, status, communeKey }), [kind, status, communeKey]);
  const list = usePagedList(load, loadErrorText);

  const setParam = (name: string, value: string) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(name, value);
    else next.delete(name);
    const search = next.toString();
    router.replace(search ? `${pathname}?${search}` : pathname);
  };

  return (
    <div className="grid gap-6">
      {access?.partnersManage ? (
        <div>
          <ButtonLink href={recoveryPaths.newPartner} variant="action">
            {partnerTexts.create}
          </ButtonLink>
        </div>
      ) : null}
      <form
        className="grid gap-4 sm:grid-cols-3 lg:max-w-3xl"
        onSubmit={(event) => {
          event.preventDefault();
          setParam(PARTNER_PARAMS.communeKey, commune.trim().slice(0, 60));
        }}
      >
        <SelectField
          id="partenaires-metier"
          label={t.kind}
          value={kind ?? ''}
          onChange={(event) => setParam(PARTNER_PARAMS.kind, event.target.value)}
        >
          <option value="">{t.all}</option>
          {PARTNER_KINDS.map((value) => (
            <option key={value} value={value}>
              {partnerKindLabel(value)}
            </option>
          ))}
        </SelectField>
        <SelectField
          id="partenaires-statut"
          label={t.status}
          value={status ?? ''}
          onChange={(event) => setParam(PARTNER_PARAMS.status, event.target.value)}
        >
          <option value="">{t.all}</option>
          {PARTNER_STATUSES.map((value) => (
            <option key={value} value={value}>
              {partnerStatusLabel(value)}
            </option>
          ))}
        </SelectField>
        <TextField
          id="partenaires-commune"
          type="search"
          label={t.commune}
          hint={t.communeHint}
          value={commune}
          maxLength={60}
          onChange={(event) => setCommune(event.target.value)}
          onBlur={() => setParam(PARTNER_PARAMS.communeKey, commune.trim().slice(0, 60))}
        />
      </form>
      <ListState list={list} empty={<Note>{t.empty}</Note>}>
        <ResponsiveTable caption={t.caption} columns={columns} rows={list.items} rowKey={(row) => row.id} />
      </ListState>
    </div>
  );
}
