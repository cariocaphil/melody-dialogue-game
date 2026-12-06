import { describe, expect, it } from 'vitest';
import i18n from './index.ts';

describe('i18n', () => {
  it('uses English as the default language', () => {
    expect(i18n.language).toBe('en');
  });

  it('uses English as the fallback language', () => {
    expect(i18n.options.fallbackLng).toEqual(expect.arrayContaining(['en']));
  });

  it('resolves known translation keys', () => {
    expect(i18n.t('hero.title')).toBe('Melodic Dialogue');
    expect(i18n.t('cta.startButton')).toBe('Start Game');
    expect(i18n.t('playback.generate')).toBe('Generate melody');
    expect(i18n.t('playback.tempo', { bpm: 100 })).toBe('Tempo: 100 BPM');
  });

  it('returns the key for missing translations', () => {
    expect(i18n.t('missing.key.that.does.not.exist')).toBe(
      'missing.key.that.does.not.exist',
    );
  });
});
