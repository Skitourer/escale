/** Encodes journeys into share links (`?v=`, base64url of UTF-8 JSON) and back. */

/**
 * @param {unknown} journey
 */
export function encodeJourney(journey) {
  const bytes = new TextEncoder().encode(JSON.stringify(journey));
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join(
    "",
  );
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

/**
 * @param {string} encoded
 * @returns {unknown}
 */
export function decodeJourney(encoded) {
  const binary = atob(encoded.replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}
