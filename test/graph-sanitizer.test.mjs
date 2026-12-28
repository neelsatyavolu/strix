import test from 'node:test';
import assert from 'node:assert/strict';
import sanitizeHtml from 'sanitize-html';
import { SVG_ATTRIBUTES, SVG_TAGS } from '../lib/cb/svgAllowlist.ts';

// Same parser setting as lib/cb/normalize.ts.
const clean = (html) => sanitizeHtml(html, {
  allowedTags: SVG_TAGS,
  allowedAttributes: SVG_ATTRIBUTES,
  parser: { lowerCaseTags: false, lowerCaseAttributeNames: false },
});

test('graph lines keep the dashes and markers that tell them apart', () => {
  const out = clean('<svg><line x1="0" stroke-dasharray="9 6" marker-end="url(#m)"></line></svg>');
  assert.match(out, /stroke-dasharray="9 6"/);
  assert.match(out, /marker-end="url\(#m\)"/);
});

test('graphs keep bar patterns, clipping and marker shapes', () => {
  const html = '<svg><defs><pattern id="p" patternUnits="userSpaceOnUse" width="4" height="4"></pattern>'
    + '<clipPath id="c"></clipPath><marker id="m" refX="3" markerWidth="6" orient="auto"></marker></defs></svg>';
  assert.equal(clean(html), html);
});

test('lowercase names from College Board survive, so graphs scale instead of cropping', () => {
  const html = '<svg viewbox="0 0 450 505"><clippath id="c"></clippath><marker markerwidth="6" refx="3"></marker></svg>';
  assert.equal(clean(html), html);
});

test('scripts and event handlers are still removed', () => {
  const out = clean('<svg onload="x()"><script>x()</script><path d="M0 0" onclick="x()"></path></svg>');
  assert.equal(out, '<svg><path d="M0 0"></path></svg>');
});
