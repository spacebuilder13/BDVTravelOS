const KEEP = new Set(['P', 'BR', 'DIV', 'B', 'STRONG', 'I', 'EM', 'U', 'UL', 'OL', 'LI', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6']);
const DROP = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH', 'NOSCRIPT', 'HEAD', 'TITLE', 'TEXTAREA', 'SELECT', 'BUTTON']);

/** Keeps the paragraphs, lists and tables of pasted content. Links, pictures, styles and anything that could run are left out. */
export function cleanHtml(html) {
  const source = new DOMParser().parseFromString(String(html), 'text/html'); // never runs what it reads
  const out = document.implementation.createHTMLDocument('');
  const copy = (from, to) => {
    for (const node of from.childNodes) {
      if (node.nodeType === 3) to.append(out.createTextNode(node.data));
      if (node.nodeType !== 1 || DROP.has(node.tagName.toUpperCase())) continue;
      let into = to;
      if (KEEP.has(node.tagName)) {
        into = out.createElement(node.tagName);
        for (const span of ['colspan', 'rowspan']) {
          const n = Number(node.getAttribute(span));
          if (Number.isInteger(n) && n > 1 && n <= 50) into.setAttribute(span, n);
        }
        to.append(into);
      }
      copy(node, into);
    }
  };
  copy(source.body, out.body);
  return out.body.innerHTML;
}
export const textToHtml = (text) => {
  const p = document.implementation.createHTMLDocument('').createElement('p');
  return String(text).split(/\r?\n/).map(line => { p.textContent = line; return `<div>${p.innerHTML || '<br>'}</div>`; }).join('');
};
