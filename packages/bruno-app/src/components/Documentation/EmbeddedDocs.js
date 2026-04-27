import { useEffect, useRef } from 'react';
import path, { getAbsoluteFilePath } from 'utils/common/path';

const DOC_TAG_PATTERN = /^<doc\b([^>]*?)\s*\/?>(?:\s*<\/doc>)?$/i;
const ATTR_PATTERN = /(\w+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g;

const toFileUrl = (absolutePath) => {
  const posix = absolutePath.replace(/\\/g, '/');
  return posix.startsWith('/') ? `file://${posix}` : `file:///${posix}`;
};

const parseAttributes = (attrString) => {
  const attrs = {};
  let match;
  while ((match = ATTR_PATTERN.exec(attrString)) !== null) {
    const value = match[2] !== undefined ? match[2] : match[3] !== undefined ? match[3] : match[4];
    attrs[match[1].toLowerCase()] = value;
  }
  return attrs;
};

const parseDocsLocation = (input) => {
  const tagMatch = input.match(DOC_TAG_PATTERN);
  if (!tagMatch) return null;
  const attrs = parseAttributes(tagMatch[1] || '');
  if (!attrs.path) return null;
  const zoom = attrs.zoom !== undefined ? Number(attrs.zoom) : undefined;
  return {
    pathStr: attrs.path,
    zoomFactor: Number.isFinite(zoom) && zoom > 0 ? zoom : undefined
  };
};

const isWithinRoot = (root, target) => {
  const rel = path.relative(root, target);
  if (rel === '') return true;
  return !rel.startsWith(`..${path.sep}`) && rel !== '..' && !path.isAbsolute(rel);
};

export const resolveEmbeddedDocs = (location, basePathname, collectionPathname) => {
  const trimmed = (location || '').trim();
  if (!trimmed || !basePathname || !collectionPathname) return null;

  const parsed = parseDocsLocation(trimmed);
  if (!parsed) return null;

  const { pathStr, zoomFactor } = parsed;
  const hashIndex = pathStr.indexOf('#');
  const relPath = hashIndex === -1 ? pathStr : pathStr.slice(0, hashIndex);
  const hash = hashIndex === -1 ? '' : pathStr.slice(hashIndex);

  if (path.isAbsolute(relPath)) return null;

  const absolute = getAbsoluteFilePath(path.dirname(basePathname), relPath);
  if (!isWithinRoot(collectionPathname, absolute)) return null;

  return { src: `${toFileUrl(absolute)}${hash}`, zoomFactor };
};

const STYLE = { flex: 1, width: '100%', minHeight: 0, border: 0, display: 'flex' };

const EmbeddedDocs = ({ src, zoomFactor = 0.8, partition = 'persist:bruno-docs' }) => {
  const webviewRef = useRef(null);

  useEffect(() => {
    const webview = webviewRef.current;
    if (!webview || !src) return;
    const onDomReady = () => webview.setZoomFactor(zoomFactor);
    webview.addEventListener('dom-ready', onDomReady);
    return () => webview.removeEventListener('dom-ready', onDomReady);
  }, [src, zoomFactor]);

  if (!src) return null;
  return <webview ref={webviewRef} src={src} partition={partition} style={STYLE} />;
};

export default EmbeddedDocs;
