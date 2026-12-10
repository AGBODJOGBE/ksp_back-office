'use client';

import { type ChangeEvent, useRef } from 'react';
import { TextField } from '@/components/ui/field';
import { EVIDENCE_TYPES, evidenceProblem, uploadEvidence } from '@/features/recovery/evidence-upload';
import { litigationTexts } from '@/features/recovery/litigation-action-texts';

const f = litigationTexts.file;

export interface Evidence {
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  /** Fichier choisi, `null` si aucun. */
  file: () => File | null;
  /** Dépose le fichier et renvoie l'identifiant du fichier confirmé. */
  upload: (file: File) => Promise<string>;
  /** Oublie le choix (après une action réussie : le formulaire est vidé). */
  reset: () => void;
}

/**
 * Pièce choisie dans une boîte de confirmation : le fichier est gardé au choix (`onChange`), puis déposé
 * à la confirmation. Une nouvelle tentative de l'action (refus, coupure) réutilise le fichier déjà
 * confirmé au lieu de l'envoyer de nouveau.
 */
export function useEvidence(): Evidence {
  const picked = useRef<File | null>(null);
  const last = useRef<{ file: File; id: string } | null>(null);
  return {
    onChange: (event) => {
      picked.current = event.target.files?.[0] ?? null;
    },
    file: () => picked.current,
    upload: async (file) => {
      if (last.current?.file === file) return last.current.id;
      const id = await uploadEvidence(file);
      last.current = { file, id };
      return id;
    },
    reset: () => {
      picked.current = null;
    },
  };
}

/** Champ de pièce : PDF, JPEG, PNG ou WebP, 10 Mo au plus. */
export function EvidenceField({
  id,
  label,
  hint,
  evidence,
}: {
  id: string;
  label: string;
  hint: string;
  evidence: Evidence;
}) {
  return (
    <TextField
      id={id}
      type="file"
      accept={EVIDENCE_TYPES.join(',')}
      label={label}
      hint={hint}
      onChange={evidence.onChange}
      inputClassName="py-2"
    />
  );
}

/** Message d'un fichier refusé avant l'envoi, `null` s'il convient. */
export function fileProblemText(file: File): string | null {
  const problem = evidenceProblem(file);
  return problem ? f[problem] : null;
}
