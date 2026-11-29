/**
 * Korean (Hangul) in Latin letters with the Revised Romanization of Korean (2000), the
 * system of Korean road and station signs: "서울" → "Seoul", "KTX-산천" →
 * "KTX-Sancheon". Pure module, no data: each syllable block decomposes into letters.
 */

const FIRST_SYLLABLE = 0xac00;
const LAST_SYLLABLE = 0xd7a3;
const VOWEL_COUNT = 21;
const FINAL_COUNT = 28;

/** Initial consonants, in Unicode order. */
const INITIALS = "g,kk,n,d,tt,r,m,b,pp,s,ss,,j,jj,ch,k,t,p,h".split(",");

/** Vowels, in Unicode order. */
const VOWELS =
  "a,ae,ya,yae,eo,e,yeo,ye,o,wa,wae,oe,yo,u,wo,we,wi,yu,eu,ui,i".split(",");

/** Final consonants as pronounced at the end of a syllable, in Unicode order. */
const FINALS = ",k,k,k,n,n,n,t,l,k,m,l,l,l,p,l,m,p,p,t,t,ng,t,t,k,t,p,t".split(
  ",",
);

/** Index of ㄹ among final and among initial consonants. */
const FINAL_L = 8;
const INITIAL_R = 5;

/** @param {number} code */
const isSyllable = (code) => code >= FIRST_SYLLABLE && code <= LAST_SYLLABLE;

/**
 * A text with its Hangul syllables in Latin letters, each word capitalised; other
 * characters stay as they are.
 * @param {string} text
 */
export function romanizeHangul(text) {
  let latin = "";
  let previousFinal = -1;
  let wordStart = true;
  for (const character of text) {
    const code = character.codePointAt(0) ?? 0;
    if (!isSyllable(code)) {
      latin += character;
      previousFinal = -1;
      wordStart = !/[\p{L}\p{N}]/u.test(character);
      continue;
    }
    const offset = code - FIRST_SYLLABLE;
    const initial = Math.floor(offset / (VOWEL_COUNT * FINAL_COUNT));
    const vowel = Math.floor(offset / FINAL_COUNT) % VOWEL_COUNT;
    const final = offset % FINAL_COUNT;
    // ㄹ followed by ㄹ is written "ll" (별래: Byeollae).
    const onset =
      previousFinal === FINAL_L && initial === INITIAL_R
        ? "l"
        : INITIALS[initial];
    let syllable = onset + VOWELS[vowel] + FINALS[final];
    if (wordStart) syllable = syllable[0].toUpperCase() + syllable.slice(1);
    latin += syllable;
    previousFinal = final;
    wordStart = false;
  }
  return latin;
}

/**
 * Whether a text holds Hangul syllables.
 * @param {string} text
 */
export function hasHangul(text) {
  return [...text].some((character) =>
    isSyllable(character.codePointAt(0) ?? 0),
  );
}
