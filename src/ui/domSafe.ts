const BLOCKED_TAGS = new Set(['script', 'iframe', 'object', 'embed', 'link', 'meta', 'base']);

export function escapeAttr(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function sanitizeNodeTree(root: Element): void {
  const stack: Element[] = [root];
  while (stack.length > 0) {
    const el = stack.pop()!;
    const children = Array.from(el.children);
    for (const child of children) {
      const tag = child.tagName.toLowerCase();
      if (BLOCKED_TAGS.has(tag)) {
        child.remove();
        continue;
      }
      for (const attr of Array.from(child.attributes)) {
        const name = attr.name.toLowerCase();
        const val = attr.value.trim().toLowerCase();
        if (name.startsWith('on')) {
          child.removeAttribute(attr.name);
        } else if (
          (name === 'href' || name === 'src' || name === 'xlink:href' || name === 'formaction') &&
          (val.startsWith('javascript:') || val.startsWith('data:text/html'))
        ) {
          child.removeAttribute(attr.name);
        }
      }
      stack.push(child);
    }
  }
}

const lastHtmlCache = new WeakMap<Element, string>();

/**
 * Parses HTML into a detached document, strips executable tags/event handlers,
 * and adopts the resulting DOM nodes into `container` without raw `innerHTML` sinks.
 * Skips DOMParser work completely when `html` matches the container's last applied markup.
 */
export function setSafeHtml(container: Element, html: string): void {
  if (lastHtmlCache.get(container) === html) {
    return;
  }
  lastHtmlCache.set(container, html);
  if (!html) {
    container.replaceChildren();
    return;
  }
  const doc = new DOMParser().parseFromString(html, 'text/html');
  sanitizeNodeTree(doc.body);
  const nodes = Array.from(doc.body.childNodes).map((n) => document.adoptNode(n));
  container.replaceChildren(...nodes);
}
