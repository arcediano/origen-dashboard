import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { VoiceInputButton, appendDictation } from '@/components/shared/VoiceInputButton';

class FakeRecognition {
  static last: FakeRecognition | null = null;
  lang = '';
  continuous = false;
  interimResults = true;
  onresult: ((e: unknown) => void) | null = null;
  onerror: ((e: { error?: string }) => void) | null = null;
  onend: (() => void) | null = null;
  start = vi.fn();
  stop = vi.fn(() => this.onend?.());
  abort = vi.fn();
  constructor() {
    FakeRecognition.last = this;
  }
}

const speak = (rec: FakeRecognition, transcript: string, isFinal = true) =>
  rec.onresult?.({ resultIndex: 0, results: [{ isFinal, 0: { transcript } }] });

describe('appendDictation', () => {
  it('lo primero que se dicta empieza en mayúscula y lo siguiente se añade con un espacio', () => {
    expect(appendDictation('', 'hacemos miel')).toBe('Hacemos miel');
    expect(appendDictation('Hacemos miel.', ' desde 1998 ')).toBe('Hacemos miel. desde 1998');
    expect(appendDictation('Hola', '   ')).toBe('Hola');
  });
});

describe('VoiceInputButton', () => {
  beforeEach(() => {
    FakeRecognition.last = null;
  });
  afterEach(() => {
    delete (window as unknown as Record<string, unknown>).SpeechRecognition;
    delete (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
  });

  it('no aparece si el navegador no soporta el reconocimiento de voz', () => {
    render(<VoiceInputButton onText={vi.fn()} />);
    expect(screen.queryByTestId('voice-input-button')).toBeNull();
  });

  it('dicta en español, entrega solo las frases finales y se puede parar', async () => {
    (window as unknown as Record<string, unknown>).webkitSpeechRecognition = FakeRecognition;
    const onText = vi.fn();
    render(<VoiceInputButton onText={onText} label="Dictar tu historia" />);
    const btn = await screen.findByTestId('voice-input-button');
    expect(btn).toHaveAccessibleName('Dictar tu historia con la voz');

    await userEvent.click(btn);
    const rec = FakeRecognition.last!;
    expect(rec.lang).toBe('es-ES');
    expect(rec.start).toHaveBeenCalled();
    expect(btn).toHaveAttribute('aria-pressed', 'true');
    expect(btn).toHaveAccessibleName('Parar el dictado: Dictar tu historia');

    act(() => speak(rec, 'empezamos con cinco colmenas', true));
    act(() => speak(rec, 'ruido provisional', false));
    expect(onText).toHaveBeenCalledTimes(1);
    expect(onText).toHaveBeenCalledWith('empezamos con cinco colmenas');

    await userEvent.click(btn);
    expect(rec.stop).toHaveBeenCalled();
    expect(btn).toHaveAttribute('aria-pressed', 'false');
  });

  it('si no hay permiso de micrófono, lo explica con un aviso', async () => {
    (window as unknown as Record<string, unknown>).SpeechRecognition = FakeRecognition;
    render(<VoiceInputButton onText={vi.fn()} />);
    await userEvent.click(await screen.findByTestId('voice-input-button'));
    act(() => FakeRecognition.last!.onerror?.({ error: 'not-allowed' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('permiso para usar el micrófono');
  });
});
