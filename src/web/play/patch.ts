/**
 * Redraws an element in place: nodes of the same kind are kept and updated, so that CSS transitions, running animations,
 * focus and scrolling survive. A different `data-key` replaces a node.
 */
export function patchChildren(el: Element, html: string): void {
  const template = document.createElement('template');
  template.innerHTML = html;
  morph(el, template.content);
}

function morph(from: Node, to: Node): void {
  const old = [...from.childNodes];
  const next = [...to.childNodes];
  next.forEach((node, i) => {
    const was = old[i];
    if (!was) from.appendChild(node);
    else if (was.nodeName !== node.nodeName || key(was) !== key(node)) from.replaceChild(node, was);
    else if (was instanceof Element) {
      attributes(was, node as Element);
      morph(was, node);
    } else if (was.nodeValue !== node.nodeValue) was.nodeValue = node.nodeValue;
  });
  for (const extra of old.slice(next.length)) from.removeChild(extra);
}

const key = (node: Node) => (node instanceof Element ? node.getAttribute('data-key') : null);

function attributes(from: Element, to: Element): void {
  for (const { name } of [...from.attributes]) if (!to.hasAttribute(name)) from.removeAttribute(name);
  for (const { name, value } of [...to.attributes]) if (from.getAttribute(name) !== value) from.setAttribute(name, value);
}
