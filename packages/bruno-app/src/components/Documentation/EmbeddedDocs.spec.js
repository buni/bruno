// Mock platform module for Unix before importing
jest.mock('platform', () => ({
  os: {
    family: 'Unix'
  }
}));

import { resolveEmbeddedDocs } from './EmbeddedDocs';

describe('resolveEmbeddedDocs', () => {
  const collectionPathname = '/users/john/collection';
  const basePathname = '/users/john/collection/requests/get-user.bru';
  const resolve = (location) => resolveEmbeddedDocs(location, basePathname, collectionPathname);

  describe('falsy / invalid inputs', () => {
    it('returns null for empty string', () => {
      expect(resolve('')).toBeNull();
    });

    it('returns null for whitespace-only input', () => {
      expect(resolve('   \n  ')).toBeNull();
    });

    it('returns null for null location', () => {
      expect(resolve(null)).toBeNull();
    });

    it('returns null for undefined location', () => {
      expect(resolve(undefined)).toBeNull();
    });

    it('returns null when basePathname is missing', () => {
      const tag = '<doc path="docs.html" />';
      expect(resolveEmbeddedDocs(tag, '', collectionPathname)).toBeNull();
      expect(resolveEmbeddedDocs(tag, null, collectionPathname)).toBeNull();
      expect(resolveEmbeddedDocs(tag, undefined, collectionPathname)).toBeNull();
    });

    it('returns null when collectionPathname is missing', () => {
      const tag = '<doc path="docs.html" />';
      expect(resolveEmbeddedDocs(tag, basePathname, '')).toBeNull();
      expect(resolveEmbeddedDocs(tag, basePathname, null)).toBeNull();
      expect(resolveEmbeddedDocs(tag, basePathname, undefined)).toBeNull();
    });

    it('returns null for plain markdown content (no doc tag)', () => {
      expect(resolve('# Heading\n\nSome documentation')).toBeNull();
    });

    it('returns null for a bare html path without a doc tag', () => {
      expect(resolve('docs.html')).toBeNull();
      expect(resolve('../shared/api.html')).toBeNull();
      expect(resolve('docs.html#/operations/getUser')).toBeNull();
    });
  });

  describe('collection root boundary', () => {
    it('rejects an absolute unix path in the path attribute', () => {
      expect(resolve('<doc path="/etc/passwd" />')).toBeNull();
    });

    it('rejects an absolute path under the user home', () => {
      expect(resolve('<doc path="/Users/anyone/.ssh/id_rsa" />')).toBeNull();
    });

    it('rejects parent traversal that escapes the collection root', () => {
      expect(resolve('<doc path="../../other/file.html" />')).toBeNull();
      expect(resolve('<doc path="../../../etc/passwd" />')).toBeNull();
    });

    it('rejects deeply nested traversal that escapes via redundant segments', () => {
      expect(resolve('<doc path="../../../../../etc/passwd" />')).toBeNull();
      expect(resolve('<doc path="docs/../../../../etc/passwd" />')).toBeNull();
    });

    it('accepts paths inside the collection but outside the request folder', () => {
      const result = resolve('<doc path="../shared/api.html" />');
      expect(result.src).toBe('file:///users/john/collection/shared/api.html');
    });

    it('accepts a path that resolves to a file directly in the collection root', () => {
      const result = resolve('<doc path="../README.html" />');
      expect(result.src).toBe('file:///users/john/collection/README.html');
    });
  });

  describe('<doc> tag form', () => {
    it('trims surrounding whitespace before parsing', () => {
      const result = resolve('  <doc path="docs.html" />  ');
      expect(result.src).toBe('file:///users/john/collection/requests/docs.html');
    });

    it('resolves a nested subdirectory path', () => {
      const result = resolve('<doc path="docs/nested/page.html" />');
      expect(result.src).toBe('file:///users/john/collection/requests/docs/nested/page.html');
    });

    it('parses a self-closing tag with double-quoted path', () => {
      const result = resolve('<doc path="docs.html" />');
      expect(result).toEqual({
        src: 'file:///users/john/collection/requests/docs.html',
        zoomFactor: undefined
      });
    });

    it('parses a self-closing tag without trailing slash', () => {
      const result = resolve('<doc path="docs.html">');
      expect(result.src).toBe('file:///users/john/collection/requests/docs.html');
    });

    it('parses an explicit closing tag form', () => {
      const result = resolve('<doc path="docs.html"></doc>');
      expect(result.src).toBe('file:///users/john/collection/requests/docs.html');
    });

    it('parses a tag with single-quoted attributes', () => {
      const result = resolve('<doc path=\'docs.html\' />');
      expect(result.src).toBe('file:///users/john/collection/requests/docs.html');
    });

    it('parses a tag with unquoted attributes', () => {
      const result = resolve('<doc path=docs.html />');
      expect(result.src).toBe('file:///users/john/collection/requests/docs.html');
    });

    it('parses a zoom attribute as a number', () => {
      const result = resolve('<doc path="docs.html" zoom="0.8" />');
      expect(result).toEqual({
        src: 'file:///users/john/collection/requests/docs.html',
        zoomFactor: 0.8
      });
    });

    it('parses an unquoted zoom attribute', () => {
      const result = resolve('<doc path="docs.html" zoom=0.5 />');
      expect(result.zoomFactor).toBe(0.5);
    });

    it('preserves hash fragments inside the path attribute', () => {
      const result = resolve('<doc path="docs.html#/operations/foo" zoom="0.8" />');
      expect(result).toEqual({
        src: 'file:///users/john/collection/requests/docs.html#/operations/foo',
        zoomFactor: 0.8
      });
    });

    it('is case-insensitive for the tag name', () => {
      const result = resolve('<DOC path="docs.html" />');
      expect(result.src).toBe('file:///users/john/collection/requests/docs.html');
    });

    it('accepts attributes in any order', () => {
      const result = resolve('<doc zoom="0.7" path="docs.html" />');
      expect(result).toEqual({
        src: 'file:///users/john/collection/requests/docs.html',
        zoomFactor: 0.7
      });
    });

    it('returns null when the path attribute is missing', () => {
      expect(resolve('<doc zoom="0.8" />')).toBeNull();
    });

    it('ignores zoom when value is non-numeric', () => {
      const result = resolve('<doc path="docs.html" zoom="big" />');
      expect(result.zoomFactor).toBeUndefined();
    });

    it('ignores zoom when value is zero', () => {
      const result = resolve('<doc path="docs.html" zoom="0" />');
      expect(result.zoomFactor).toBeUndefined();
    });

    it('ignores zoom when value is negative', () => {
      const result = resolve('<doc path="docs.html" zoom="-1" />');
      expect(result.zoomFactor).toBeUndefined();
    });

    it('does not require an .html extension when using the tag form', () => {
      const result = resolve('<doc path="docs/index" />');
      expect(result.src).toBe('file:///users/john/collection/requests/docs/index');
    });
  });
});
