'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { TextField } from '@/components/ui/field';
import { SelectField, TextAreaField } from '@/components/ui/select-field';
import { PARTNER_KINDS } from '@/features/recovery/litigation-schemas';
import { partnerKindLabel } from '@/features/recovery/litigation-texts';
import {
  type PartnerErrors,
  type PartnerField,
  partnerValues,
  readPartnerForm,
} from '@/features/recovery/partner-form';
import type { Partner } from '@/features/recovery/partner-schemas';
import { partnerTexts } from '@/features/recovery/partner-texts';
import { createPartner, updatePartner } from '@/features/recovery/partners-api';
import { recoveryPaths } from '@/features/recovery/paths';
import { idempotent } from './case-action-parts';
import { FormFooter, useFormSubmit, useIdempotencyKey } from './parts';

const f = partnerTexts.form;
const EMPTY = {
  kind: 'bailiff',
  name: '',
  office: '',
  communes: '',
  phones: '',
  email: '',
  userId: '',
  fees: '',
};

/** Champs de la fiche ; les erreurs locales s'affichent sous chaque champ. */
function PartnerFields({ values, errors }: { values: typeof EMPTY; errors: PartnerErrors }) {
  const error = (name: PartnerField) => (errors[name] ? f.errors[name] : null);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <SelectField id="partenaire-metier" name="kind" label={f.kind} defaultValue={values.kind}>
        {PARTNER_KINDS.map((value) => (
          <option key={value} value={value}>
            {partnerKindLabel(value)}
          </option>
        ))}
      </SelectField>
      <TextField
        id="partenaire-nom"
        name="name"
        label={f.name}
        hint={f.nameHint}
        defaultValue={values.name}
        maxLength={200}
        error={error('name')}
      />
      <TextField
        id="partenaire-etude"
        name="office"
        label={f.office}
        defaultValue={values.office}
        maxLength={200}
        error={error('office')}
      />
      <TextField
        id="partenaire-communes"
        name="communes"
        label={f.communes}
        hint={f.communesHint}
        defaultValue={values.communes}
        error={error('communes')}
      />
      <TextField
        id="partenaire-telephones"
        name="phones"
        inputMode="tel"
        label={f.phones}
        hint={f.phonesHint}
        defaultValue={values.phones}
        error={error('phones')}
      />
      <TextField
        id="partenaire-email"
        name="email"
        type="email"
        label={f.email}
        defaultValue={values.email}
        error={error('email')}
      />
      <TextField
        id="partenaire-compte"
        name="userId"
        label={f.userId}
        hint={f.userIdHint}
        defaultValue={values.userId}
        maxLength={36}
        error={error('userId')}
      />
      <TextAreaField
        id="partenaire-honoraires"
        name="fees"
        label={f.fees}
        hint={f.feesHint}
        defaultValue={values.fees}
        rows={4}
        error={error('fees')}
        className="sm:col-span-2"
      />
    </div>
  );
}

/**
 * Fiche d'un partenaire : création (`POST /recovery/partners`, idempotente) ou modification
 * (`PUT /recovery/partners/{id}`, entrée complète). Après une création, la fiche du partenaire s'ouvre.
 */
export function PartnerForm({ partner, onSaved }: { partner?: Partner; onSaved?: (saved: Partner) => void }) {
  const router = useRouter();
  const key = useIdempotencyKey();
  const form = useFormSubmit([]);
  const [errors, setErrors] = useState<PartnerErrors>({});
  const values = partner ? partnerValues(partner) : EMPTY;
  return (
    <form
      noValidate
      className="grid gap-6"
      onSubmit={(event) => {
        const read = readPartnerForm(new FormData(event.currentTarget));
        const local = 'errors' in read ? read.errors : {};
        setErrors(local);
        const flagged = Object.fromEntries(Object.keys(local).map((name) => [name, name]));
        void form.submit(event, flagged, async () => {
          if (!('input' in read)) return;
          if (partner) {
            const saved = await updatePartner(partner.id, { input: read.input });
            onSaved?.(saved);
            return f.saved;
          }
          const created = await idempotent(key, (value) => createPartner(read.input, value));
          router.push(recoveryPaths.partner(created.id));
          return f.created;
        });
      }}
    >
      <PartnerFields values={values} errors={errors} />
      <FormFooter
        pending={form.pending}
        message={form.message}
        success={form.success}
        label={partner ? f.save : f.create}
      />
    </form>
  );
}
