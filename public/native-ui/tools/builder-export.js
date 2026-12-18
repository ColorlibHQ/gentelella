import { activate, snapshot } from './builder-runtime.js';
import { el } from './core.js';

function pageCopy(preview) {
  const page = snapshot(preview);
  page.classList.remove('pb-mobile');
  page.classList.replace('pb-sample', 'pb-page');
  return el('section', 'native-tools', page);
}

// Fragments never execute code. Expose all tabs and preserve labels on inert controls.
export function fragment(preview) {
  const page = pageCopy(preview);
  page.querySelectorAll('.pb-pane').forEach(pane => {
    pane.hidden = false;
  });
  page.querySelectorAll('[data-widget] input').forEach(input => {
    input.disabled = true;
  });
  page.querySelectorAll('button').forEach(button => {
    if (button.closest('[data-widget]')) {
      button.type = 'button';
      button.disabled = true;
    } else button.remove();
  });
  page.querySelectorAll('form').forEach(form => {
    // Drop submit behavior and transient values, including autofilled details.
    const group = el('div', form.className);
    group.setAttribute('role', 'group');
    form.querySelectorAll('input').forEach(input => input.removeAttribute('value'));
    form.querySelectorAll('.tool-notice').forEach(notice => notice.remove());
    group.append(...form.childNodes);
    form.replaceWith(group);
  });
  return page.outerHTML;
}

// Copy presentation values instead of embedding an entire dashboard stylesheet
// with external fonts, relative paths and layout rules for the inactive shell.
function presentation(preview) {
  const rules = [];
  function capture(selector, element, properties) {
    if (!element) return;
    const style = getComputedStyle(element);
    const values = properties
      .split(' ')
      .map(property => property + ':' + style.getPropertyValue(property));
    rules.push(selector + '{' + values.join(';') + '}');
  }
  const type = 'font-family font-size font-weight color line-height letter-spacing';
  const skin = 'background-color border-radius border box-shadow padding';
  capture('body', preview, type + ' color-scheme');
  capture(
    'body',
    document.documentElement,
    '--legacy-bg --legacy-muted --legacy-accent --legacy-line --legacy-soft --legacy-text --legacy-surface'
  );
  for (const selector of [
    '.tool-card',
    '.tool-body',
    'button',
    'input:not([type=checkbox])',
    'th',
    'td'
  ]) {
    capture(selector, preview.querySelector(selector), skin + ' ' + type);
  }
  for (const selector of ['h2', '.tool-section', '.tool-metric', '.tool-muted']) {
    capture(selector, preview.querySelector(selector), type);
  }
  for (const selector of ['.tool-stack', '.tool-grid', '.tool-body', '.tool-field']) {
    capture(selector, preview.querySelector(selector), 'gap');
  }
  return rules.join('\n').replaceAll('<', '\\3c ');
}

export function standalone(preview, title) {
  const html = el('html');
  const page = pageCopy(preview);
  const body = el('body', '', page);
  let scripts = '';
  if (page.querySelector('[data-widget]')) {
    const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18))));
    scripts = "script-src 'nonce-" + nonce + "'; ";
    const script = el('script');
    script.setAttribute('nonce', nonce);
    script.textContent =
      "document.querySelectorAll('[data-widget]').forEach(" + activate.toString() + ');';
    body.append(script);
  }
  html.lang = document.documentElement.lang || 'en';
  html.dir = preview.dir;
  const styles = `
*{box-sizing:border-box}
body{margin:0;padding:clamp(12px,3vw,42px);font:16px/1.5 system-ui,sans-serif;background:var(--legacy-bg)}
.native-tools{display:block;max-width:90rem;margin:auto;overflow-wrap:anywhere}
.tool-stack,.tool-grid,.tool-body,.tool-form,.tool-field{display:grid;grid-template-columns:minmax(0,1fr);align-content:start;gap:1rem}
.pb-page{container-type:inline-size}
.tool-grid{align-items:stretch}
@container (min-width:26rem){.tool-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@container (min-width:52rem){.tool-grid{grid-template-columns:repeat(4,minmax(0,1fr))}}
.tool-card,.tool-field input{min-width:0}
.tool-field input{width:100%;min-height:40px}
h2,p{margin:0}
.tool-note{white-space:pre-wrap}
.tool-muted{color:var(--legacy-muted)}
.tool-table{overflow-x:auto}
table{width:100%;border-collapse:collapse}
th,td{text-align:start;white-space:nowrap;border-bottom:1px solid var(--legacy-line)}
progress{width:100%;accent-color:var(--legacy-accent)}
.pb-pair,.pb-check{display:flex;align-items:center;gap:.5rem}
.pb-pair{justify-content:space-between}
summary{cursor:pointer;font-weight:600}
[hidden]{display:none!important}
.tool-actions{display:flex;flex-wrap:wrap;gap:.65rem}
.tool-actions .tool-field{flex:1 1 9rem;min-width:0}
button{cursor:pointer;white-space:normal;overflow-wrap:anywhere;max-width:100%}
button[aria-pressed=true]{border-color:var(--legacy-accent);background:var(--legacy-soft);color:var(--legacy-accent)}
.tool-chip{background:var(--legacy-soft);color:var(--legacy-accent);padding:.25rem .4rem}
.tool-table,.pb-pair,.tool-grid>*{min-width:0}
.pb-pair{flex-wrap:wrap}
.pb-entry{display:grid;gap:.35rem;border-inline-start:3px solid var(--legacy-accent);padding-inline-start:.85rem}
.pb-trend{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:.3rem;text-align:center}
.pb-trend>div>div{height:8rem;display:flex;align-items:end;justify-content:center}
.pb-trend>div>div>span{display:block;width:70%;background:var(--legacy-accent);border-radius:4px 4px 0 0}
.pb-canvas>[data-width]{min-width:0;container-type:inline-size}
@container (min-width:36rem){.pb-canvas{grid-template-columns:repeat(6,minmax(0,1fr))}.pb-canvas>*{grid-column:span 6}.pb-canvas>[data-width=half]{grid-column:span 3}}
@container (min-width:48rem){.pb-canvas>[data-width=third]{grid-column:span 2}}
.tool-notice{padding:1rem;border-inline-start:3px solid var(--legacy-accent);background:var(--legacy-soft)}
`;
  const viewport = el('meta');
  viewport.name = 'viewport';
  viewport.content = 'width=device-width, initial-scale=1';
  const encoding = el('meta');
  encoding.setAttribute('charset', 'utf-8');
  const policy = el('meta');
  policy.httpEquiv = 'Content-Security-Policy';
  policy.content =
    scripts + "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'";
  const head = el(
    'head',
    '',
    encoding,
    viewport,
    policy,
    el('title', '', title),
    el('style', '', styles + presentation(preview))
  );
  html.append(head, body);
  return '<!doctype html>\n' + html.outerHTML;
}
