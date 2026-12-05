const STYLE_TIMEOUT_MS = 2000;

/**
 * Copies the page styles into a print frame, so what it prints keeps its
 * classes. Resolves once the stylesheets load, or after a timeout — a slow
 * stylesheet must not hold the print dialog forever.
 */
export function copyStyles(target: Document): Promise<void> {
  const loads: Promise<void>[] = [];
  document.querySelectorAll('style, link[rel="stylesheet"]').forEach((node) => {
    const clone = node.cloneNode(true) as HTMLElement;
    if (clone instanceof HTMLLinkElement) {
      loads.push(new Promise((resolve) => {
        clone.onload = () => resolve();
        clone.onerror = () => resolve();
      }));
    }
    target.head.appendChild(clone);
  });
  const timeout = new Promise<void>((resolve) => setTimeout(resolve, STYLE_TIMEOUT_MS));
  return Promise.race([Promise.all(loads).then(() => undefined), timeout]);
}
