import type { PartnerKind } from './litigation-schemas';
import type { Partner } from './partner-schemas';
import type { PartnerInput } from './partners-api';

/*
 * Formulaire d'un partenaire : valeurs saisies ↔ `RecoveryPartnerInput`. Contrôles du contrat seulement
 * (longueurs, nombre d'éléments, formats) ; le service reste juge.
 */

export type PartnerField = 'name' | 'office' | 'communes' | 'phones' | 'email' | 'userId' | 'fees';
export type PartnerErrors = Partial<Record<PartnerField, true>>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const E164 = /^\+[1-9]\d{7,14}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Numéro saisi en E.164 (contrat : `^\+[1-9][0-9]{7,14}$`), ou `null`. Au Bénin, 10 chiffres depuis
 * l'ajout de `01` (ADR-063) : « 01 97 00 00 45 » et « +229 97 00 00 45 » donnent `+2290197000045`.
 */
export function partnerPhone(raw: string): string | null {
  let value = raw.replace(/[\s.\-()/ ]/g, '');
  if (value.startsWith('00')) value = `+${value.slice(2)}`;
  if (!value.startsWith('+')) {
    if (/^01\d{8}$/.test(value)) return `+229${value}`;
    return /^\d{8}$/.test(value) ? `+22901${value}` : null;
  }
  if (value.startsWith('+229') && /^\d{8}$/.test(value.slice(4))) return `+22901${value.slice(4)}`;
  return E164.test(value) ? value : null;
}

const split = (text: string) =>
  text
    .split(/[,\n]/)
    .map((part) => part.trim())
    .filter(Boolean);

/** Valeurs du formulaire tirées d'une fiche existante (modification). */
export function partnerValues(partner: Partner) {
  return {
    kind: partner.kind,
    name: partner.name,
    office: partner.office ?? '',
    communes: partner.communeKeys.join(', '),
    phones: partner.phones.join(', '),
    email: partner.email ?? '',
    userId: partner.userId ?? '',
    fees: partner.fees.map((fee) => `${fee.actType} ; ${fee.amount.amount}`).join('\n'),
  };
}

/** Lecture du formulaire : l'entrée du contrat, ou les champs en erreur. */
export function readPartnerForm(data: FormData): { input: PartnerInput } | { errors: PartnerErrors } {
  const text = (name: string) => String(data.get(name) ?? '').trim();
  const errors: PartnerErrors = {};
  const name = text('name');
  if (name.length < 2 || name.length > 200) errors.name = true;
  const office = text('office');
  if (office.length > 200) errors.office = true;
  const communeKeys = split(text('communes'));
  if (!communeKeys.length || communeKeys.length > 100 || communeKeys.some((key) => key.length > 60)) {
    errors.communes = true;
  }
  const rawPhones = split(text('phones'));
  const phones = rawPhones.map(partnerPhone);
  if (phones.length > 5 || phones.some((phone) => phone === null)) errors.phones = true;
  const email = text('email');
  if (email && !EMAIL.test(email)) errors.email = true;
  const userId = text('userId');
  if (userId && !UUID.test(userId)) errors.userId = true;
  const fees: { actType: string; amount: number }[] = [];
  const feeRows = text('fees')
    .split(/\r?\n/)
    .map((row) => row.trim())
    .filter(Boolean);
  for (const row of feeRows) {
    const cut = row.lastIndexOf(';');
    const actType = cut < 0 ? '' : row.slice(0, cut).trim();
    const digits = cut < 0 ? '' : row.slice(cut + 1).replace(/[\s  ]/g, '');
    if (!actType || actType.length > 40 || !/^\d{1,10}$/.test(digits) || Number(digits) <= 0) {
      errors.fees = true;
      break;
    }
    fees.push({ actType, amount: Number(digits) });
  }
  if (feeRows.length > 50) errors.fees = true;
  if (Object.keys(errors).length) return { errors };
  return {
    input: {
      kind: (text('kind') === 'lawyer' ? 'lawyer' : 'bailiff') as PartnerKind,
      name,
      communeKeys,
      phones: phones as string[],
      fees,
      ...(office ? { office } : {}),
      ...(email ? { email } : {}),
      ...(userId ? { userId: userId.toLowerCase() } : {}),
    },
  };
}
