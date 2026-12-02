import { translate, t, getLocale, setLocale, LOCALES } from '../src/renderer/i18n.js';

describe('translate', () => {
  test('returns Russian by default and interpolates values', () => {
    expect(translate('status.env', 'ru', { name: 'Prod' })).toBe('ENV: Prod');
    expect(translate('status.collection', 'ru', { name: 'Demo' })).toBe('Коллекция: Demo');
  });

  test('returns English strings and interpolation', () => {
    expect(translate('status.collection', 'en', { name: 'Demo' })).toBe('Collection: Demo');
    expect(translate('status.counts', 'en', { collections: 2, steps: 5 })).toBe('Collections: 2 · Requests: 5');
    expect(translate('runner.run', 'en')).toBe('▶ Run');
  });

  test('t() uses the active locale', () => {
    setLocale('en', { persist: false, apply: false });
    expect(t('runner.run')).toBe('▶ Run');
    setLocale('ru', { persist: false, apply: false });
    expect(t('runner.run')).toBe('▶ Запустить');
  });

  test('falls back to Russian and then to the key', () => {
    expect(translate('missing.key', 'en')).toBe('missing.key');
    expect(translate('runner.run', 'de')).toBe('▶ Запустить');
  });

  test('all keys exist in both locales', () => {
    expect(Object.keys(LOCALES.en).sort()).toEqual(Object.keys(LOCALES.ru).sort());
  });
});

describe('locale state', () => {
  test('setLocale switches the active locale', () => {
    expect(setLocale('en', { persist: false, apply: false })).toBe(true);
    expect(getLocale()).toBe('en');
    expect(translate('status.runnerReady')).toBe('Runner: ready');
    setLocale('ru', { persist: false, apply: false });
    expect(translate('status.runnerReady')).toBe('Runner: готов');
  });

  test('setLocale rejects unknown locales', () => {
    expect(setLocale('de', { persist: false })).toBe(false);
  });
});
