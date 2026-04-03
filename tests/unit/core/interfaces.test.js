// These tests lock T0-2 interface contracts so adapters keep Result-shaped signatures and method names stable.
// Public API under test: API_METHOD_NAMES and STORAGE_METHOD_NAMES plus source-level JSDoc contract markers.
// Constraints: checks are deterministic, Node-only, and avoid any DOM or network dependencies.
import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { API_METHOD_NAMES } from '../../../src/core/interfaces/api-interface.js';
import { STORAGE_METHOD_NAMES } from '../../../src/core/interfaces/storage-interface.js';

const readModuleSource = (relativePath) =>
  readFileSync(new URL(relativePath, import.meta.url), 'utf8');

const hasRuntimeFetchDependency = (sourceText) =>
  /\bglobalThis\.fetch\b/.test(sourceText) || /\bfetch\s*\(/.test(sourceText);

const hasRuntimeDomDependency = (sourceText) =>
  /\bdocument\b/.test(sourceText) || /\bwindow\b/.test(sourceText);

describe('core interfaces', () => {
  it('exports stable API and storage method lists', () => {
    // Method name exports are used by contract checks, so order and immutability are part of the public contract.
    expect(API_METHOD_NAMES).toEqual(['getItem', 'getFeedIds', 'getUpdates']);
    expect(STORAGE_METHOD_NAMES).toEqual(['get', 'set', 'has', 'invalidate', 'clear']);
    expect(Object.isFrozen(API_METHOD_NAMES)).toBe(true);
    expect(Object.isFrozen(STORAGE_METHOD_NAMES)).toBe(true);
  });

  it('documents Result-oriented API signatures in JSDoc', () => {
    const apiInterfaceSource = readModuleSource('../../../src/core/interfaces/api-interface.js');

    // The callback signatures are the formal interface contract for use-cases and adapters.
    expect(apiInterfaceSource).toContain('@callback GetItem');
    expect(apiInterfaceSource).toContain(
      "@returns {Promise<Result<import('../entities/item.js').HnItem | null>>}",
    );
    expect(apiInterfaceSource).toContain('@callback GetFeedIds');
    expect(apiInterfaceSource).toContain('@returns {Promise<Result<number[]>>}');
    expect(apiInterfaceSource).toContain('@callback GetUpdates');
    expect(apiInterfaceSource).toContain('@typedef {Object} ApiInterface');
  });

  it('documents Result-oriented storage signatures in JSDoc', () => {
    const storageInterfaceSource = readModuleSource(
      '../../../src/core/interfaces/storage-interface.js',
    );

    // Storage contracts must stay Result-based so cache failures never escape as uncaught exceptions.
    expect(storageInterfaceSource).toContain('@callback StorageGet');
    expect(storageInterfaceSource).toContain('@returns {Promise<Result<unknown>>}');
    expect(storageInterfaceSource).toContain('@callback StorageSet');
    expect(storageInterfaceSource).toContain('@returns {Promise<Result<void>>}');
    expect(storageInterfaceSource).toContain('@typedef {Object} StorageInterface');
    expect(storageInterfaceSource).toContain(
      '@property {(key: string | number) => Promise<Result<boolean>>} has',
    );
    expect(storageInterfaceSource).toContain(
      '@property {(key: string | number) => Promise<Result<void>>} invalidate',
    );
    expect(storageInterfaceSource).toContain('@property {() => Promise<Result<void>>} clear');
  });

  it('remains runtime-pure with no DOM or fetch calls in core interfaces', () => {
    const apiInterfaceSource = readModuleSource('../../../src/core/interfaces/api-interface.js');
    const storageInterfaceSource = readModuleSource(
      '../../../src/core/interfaces/storage-interface.js',
    );
    const joinedSource = `${apiInterfaceSource}\n${storageInterfaceSource}`;

    // Core contracts must remain side-effect free and transport-agnostic at runtime.
    expect(hasRuntimeDomDependency(joinedSource)).toBe(false);
    expect(hasRuntimeFetchDependency(joinedSource)).toBe(false);
  });
});
