# ADR 0004: Internationalisation

[Français](0004-internationalisation.fr.md) · Status: accepted · Date: 2026-11-28

## Context

UI texts were hard-coded in French. `AGENTS.md` requires translation resources so that a
new language needs no code change. Requested languages: the main EU languages, Arabic,
Chinese and Ukrainian, not Russian.

## Decision

- One JSON file per language in `locales/`, in the i18next JSON v4 format (nested keys,
  `{{name}}` placeholders, `_one`/`_few`/`_many`/`_other` plural suffixes): standard,
  readable, and supported by translation platforms (Weblate, Crowdin).
- A small translator (`src/i18n.js`, ~100 lines, no dependency) with `Intl.PluralRules`
  for plurals and `Intl` date formatting; English is the fallback for missing keys.
- Language: user choice (saved on the device), else the browser languages, else English.
- 15 languages: en, fr, de, es, it, pl, nl, pt, ro, cs, sv, el, uk, ar, zh.
- Right-to-left: `dir="rtl"` for Arabic, CSS logical properties, values isolated with
  `<bdi>` or Unicode isolates so that Latin station names and times keep their order.
- Station names come from Transitous in the chosen language when available.

## Consequences

- A unit test checks that each file matches the English keys, plural forms,
  placeholders and markup. Translations other than French need native review.

## Rejected alternatives

- i18next library: same file format, but a runtime dependency (~40 kB) without a
  bundler, for features Escale does not use.
- Translations in JavaScript modules: harder for translators and platforms.
