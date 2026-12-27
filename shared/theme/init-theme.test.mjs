import test from 'node:test';
import assert from 'node:assert/strict';
import { initTheme, THEME_STORAGE_KEY } from './index.mjs';

test('initTheme is safe when document is unavailable', () => {
  assert.equal(initTheme(), null);
});

test('initTheme applies the stored theme and toggles on click', () => {
  const attributes = {};
  const listeners = {};
  const stored = new Map([[THEME_STORAGE_KEY, 'dark']]);
  const toggle = {
    setAttribute(name, value) {
      attributes[name] = value;
    },
    addEventListener(type, handler) {
      listeners[type] = handler;
    },
    textContent: ''
  };
  const previousDocument = globalThis.document;
  const previousStorage = globalThis.localStorage;
  globalThis.document = {
    documentElement: {
      setAttribute(name, value) {
        attributes[`html:${name}`] = value;
      }
    },
    querySelector(selector) {
      return selector === '#theme-toggle' ? toggle : null;
    }
  };
  globalThis.localStorage = {
    getItem: (key) => stored.get(key) ?? null,
    setItem: (key, value) => stored.set(key, value)
  };
  try {
    const theme = initTheme('#theme-toggle');
    assert.equal(theme, 'dark');
    assert.equal(attributes['html:data-theme'], 'dark');
    assert.equal(attributes['aria-pressed'], 'true');
    listeners.click();
    assert.equal(attributes['html:data-theme'], 'light');
    assert.equal(stored.get(THEME_STORAGE_KEY), 'light');
  } finally {
    globalThis.document = previousDocument;
    globalThis.localStorage = previousStorage;
  }
});
