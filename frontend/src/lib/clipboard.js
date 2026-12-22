/*
 * clipboard.js - copyText(text): put some text on the visitor's clipboard.
 *
 * It returns a promise that resolves to true if the text was copied and false if not.
 * Callers say "copied" only on true, so the page never claims a copy that did not happen.
 *
 * Two methods are tried, in this order:
 *   1. navigator.clipboard.writeText - the modern way. It needs a secure page (https or
 *      localhost) and sometimes a permission, so it can fail.
 *   2. a temporary textarea plus document.execCommand('copy') - the old way. It works in
 *      more places, including some embedded views.
 */
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fall through to the textarea method.
  }
  try {
    // A temporary textarea that nobody sees: select its text, then ask the browser to copy
    // the selection.
    const ta = document.createElement('textarea');
    ta.value = text;

    // readonly keeps phones from opening the on-screen keyboard.
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();

    // Old, but widely supported. It returns true if the browser copied the text.
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}
