/** Small DOM helpers. */

/**
 * @param {string} id
 * @returns {HTMLElement}
 */
export function byId(id) {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing element #${id}`);
  return element;
}

/**
 * @param {string} id
 * @returns {HTMLInputElement}
 */
export function inputById(id) {
  return /** @type {HTMLInputElement} */ (byId(id));
}

/**
 * Escapes text inserted into HTML templates.
 * @param {unknown} value
 */
export function escapeHtml(value) {
  /** @type {Record<string, string>} */
  const entities = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };
  return String(value ?? "").replace(
    /[&<>"']/g,
    (character) => entities[character],
  );
}

const TOAST_DURATION_MS = 2600;
/** @type {ReturnType<typeof setTimeout> | undefined} */
let toastTimer;

/**
 * Shows a short message at the bottom of the screen.
 * @param {string} message
 * @param {{ label: string, run: () => void }} [action] A button, e.g. to undo.
 */
export function toast(message, action) {
  let element = document.querySelector(".toast");
  if (!element) {
    element = document.createElement("div");
    element.className = "toast";
    element.setAttribute("role", "status");
    document.body.appendChild(element);
  }
  element.textContent = message;
  if (action) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = action.label;
    const shown = element;
    button.addEventListener("click", () => {
      shown.remove();
      action.run();
    });
    element.append(" ", button);
  }
  clearTimeout(toastTimer);
  const shown = element;
  // Longer with an action, to leave time to use it.
  toastTimer = setTimeout(
    () => shown.remove(),
    action ? 2 * TOAST_DURATION_MS : TOAST_DURATION_MS,
  );
}
