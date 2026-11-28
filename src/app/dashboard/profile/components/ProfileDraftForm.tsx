/**
 * @component ProfileDraftForm
 * @description Formulario de "Redactar mi perfil con IA" desde cero (petición
 * del humano, 2026-11-28): en vez de exigir textos ya escritos, el asistente
 * parte de lo que el productor le cuenta -- unas preguntas con ejemplo, texto
 * pegado, páginas web públicas y fotos de contexto. Con 1 o 2 respuestas basta;
 * lo opcional va plegado para no abrumar. Texto de 14 px o más y controles
 * táctiles de 44 px.
 */

'use client';

import { useState } from 'react';
import { Camera, Link2, Plus, X } from 'lucide-react';
import { Input, Label, Textarea } from '@arcediano/ux-library';
import { resizeLabelImage } from '@/lib/ai-assist/resize-label-image';
import {
  PROFILE_DRAFT_MAX_PHOTOS,
  PROFILE_DRAFT_MAX_URLS,
  PROFILE_DRAFT_QUESTIONS,
  type ProfileDraftAnswers,
  type ProfileDraftInput,
} from '@/lib/ai-assist/profile-review';

/** Id del formulario: el botón de envío vive en el pie del diálogo (`<Button form=…>`). */
export const PROFILE_DRAFT_FORM_ID = 'profile-draft-form';

const MAX_ANSWER = 1500;
const MAX_NOTES = 4000;

const isHttpUrl = (value: string): boolean => {
  try {
    const u = new URL(value);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
};

/** Normaliza lo que el productor escribe en el campo de web ("miweb.es" → "https://miweb.es"). */
export function normalizeUrl(raw: string): string {
  const value = raw.trim();
  if (!value) return '';
  return /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`;
}

export function ProfileDraftForm({
  submitting,
  onSubmit,
}: {
  submitting?: boolean;
  onSubmit: (input: ProfileDraftInput) => void;
}) {
  const [answers, setAnswers] = useState<ProfileDraftAnswers>({});
  const [notes, setNotes] = useState('');
  const [urls, setUrls] = useState<string[]>(['']);
  const [photos, setPhotos] = useState<File[]>([]);
  const [error, setError] = useState('');

  const filledAnswers = Object.fromEntries(
    Object.entries(answers).filter(([, v]) => typeof v === 'string' && v.trim()),
  ) as ProfileDraftAnswers;
  const cleanUrls = urls.map(normalizeUrl).filter(Boolean);
  const hasContent =
    Object.keys(filledAnswers).length > 0 || notes.trim() !== '' || cleanUrls.length > 0 || photos.length > 0;

  async function handleSubmit() {
    setError('');
    if (!hasContent) {
      setError('Cuéntanos algo: responde a una pregunta, pega un texto o una web, o sube una foto.');
      return;
    }
    const badUrl = cleanUrls.find((u) => !isHttpUrl(u));
    if (badUrl) {
      setError(`«${badUrl}» no parece una dirección web válida.`);
      return;
    }
    try {
      const resized = await Promise.all(photos.map((f) => resizeLabelImage(f)));
      onSubmit({
        ...(Object.keys(filledAnswers).length > 0 ? { answers: filledAnswers } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        ...(cleanUrls.length > 0 ? { urls: cleanUrls } : {}),
        ...(resized.length > 0
          ? { photos: resized.map((r) => ({ mediaType: r.mediaType, imageBase64: r.data })) }
          : {}),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se han podido preparar las fotos.');
    }
  }

  return (
    <form
      id={PROFILE_DRAFT_FORM_ID}
      noValidate
      className="space-y-5"
      data-testid="profile-draft-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!submitting) void handleSubmit();
      }}
    >
      <div className="max-h-[55vh] space-y-5 overflow-y-auto px-6 pb-2">
        <p className="text-sm text-text-subtle">
          Responde a lo que quieras, con tus palabras. <strong className="text-origen-bosque">Con una o dos respuestas
          basta</strong>; cuanto más cuentes, mejor queda.
        </p>

        {PROFILE_DRAFT_QUESTIONS.map(({ key, label, placeholder }) => (
          <div key={key} className="space-y-1.5">
            <Label htmlFor={`draft-${key}`} className="text-base">
              {label}
            </Label>
            <Textarea
              id={`draft-${key}`}
              value={answers[key] ?? ''}
              onChange={(e) => setAnswers((prev) => ({ ...prev, [key]: e.target.value }))}
              placeholder={placeholder}
              maxLength={MAX_ANSWER}
              rows={3}
              className="min-h-[88px] resize-y bg-white text-base leading-6"
            />
          </div>
        ))}

        <details className="group rounded-2xl border border-border-subtle bg-surface-alt p-4">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-base font-semibold text-origen-bosque focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera">
            <span>¿Tienes más información? (opcional)</span>
            <Plus className="h-5 w-5 shrink-0 transition-transform group-open:rotate-45" aria-hidden="true" />
          </summary>
          <div className="mt-4 space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="draft-notes" className="text-base">
                Pega aquí un texto
              </Label>
              <p className="text-sm text-text-subtle">De tu web, un folleto, una red social o una ficha de otra tienda.</p>
              <Textarea
                id="draft-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={MAX_NOTES}
                rows={4}
                className="min-h-[110px] resize-y bg-white text-base leading-6"
              />
            </div>

            <fieldset className="space-y-2">
              <legend className="flex items-center gap-1.5 text-base font-medium text-origen-oscuro">
                <Link2 className="h-4 w-4" aria-hidden="true" /> Páginas web donde hablan de ti
              </legend>
              <p className="text-sm text-text-subtle">
                Solo páginas públicas (tu web, una ficha, un artículo). El asistente lee el texto, nada más.
              </p>
              {urls.map((value, i) => (
                <div key={i} className="flex items-center gap-2">
                  <Input
                    type="text"
                    inputMode="url"
                    autoCapitalize="none"
                    autoCorrect="off"
                    value={value}
                    aria-label={`Dirección web ${i + 1}`}
                    placeholder="www.mimiel.es"
                    onChange={(e) => setUrls((prev) => prev.map((u, j) => (j === i ? e.target.value : u)))}
                    className="bg-white text-base"
                  />
                  {urls.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Quitar la dirección ${i + 1}`}
                      onClick={() => setUrls((prev) => prev.filter((_, j) => j !== i))}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border-subtle text-text-subtle hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              ))}
              {urls.length < PROFILE_DRAFT_MAX_URLS && (
                <button
                  type="button"
                  onClick={() => setUrls((prev) => [...prev, ''])}
                  className="min-h-11 text-sm font-semibold text-origen-bosque underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera"
                >
                  Añadir otra web
                </button>
              )}
            </fieldset>

            <fieldset className="space-y-2">
              <legend className="flex items-center gap-1.5 text-base font-medium text-origen-oscuro">
                <Camera className="h-4 w-4" aria-hidden="true" /> Fotos de tu negocio
              </legend>
              <p className="text-sm text-text-subtle">
                Hasta {PROFILE_DRAFT_MAX_PHOTOS}: tu obrador, tu equipo, tu proceso. Sirven de contexto; no se guardan
                (las de tu perfil las subes después).
              </p>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                aria-label="Subir fotos de contexto"
                onChange={(e) => {
                  const picked = Array.from(e.target.files ?? []);
                  setPhotos((prev) => [...prev, ...picked].slice(0, PROFILE_DRAFT_MAX_PHOTOS));
                  e.target.value = '';
                }}
                className="block min-h-11 w-full text-sm file:mr-3 file:min-h-11 file:rounded-lg file:border file:border-border-subtle file:bg-white file:px-4 file:text-sm file:font-medium"
              />
              {photos.length > 0 && (
                <ul className="space-y-1">
                  {photos.map((f, i) => (
                    <li key={`${f.name}-${i}`} className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-1.5 text-sm">
                      <span className="min-w-0 truncate">{f.name}</span>
                      <button
                        type="button"
                        aria-label={`Quitar la foto ${f.name}`}
                        onClick={() => setPhotos((prev) => prev.filter((_, j) => j !== i))}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-text-subtle hover:bg-surface"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </fieldset>
          </div>
        </details>
      </div>

      {error && (
        <p role="alert" className="text-sm font-medium text-feedback-danger-text">
          {error}
        </p>
      )}

    </form>
  );
}
