# ADR 0008: Station names in the app's language

[Français](0008-station-names.fr.md) · Status: accepted · Date: 2026-11-29

## Context

Transitous gives station names as operators publish them: in Japan, often in Japanese
only, whatever the `language` asked for. Travellers who do not read the script cannot
follow their journey. The owner wants no third-party service at run time and no AI.

## Decision

- `npm run station-names -- <country>` (by hand) asks Wikidata (labels are CC0) for the
  country's railway stations and writes `data/names/<country>.json` (native name,
  position to 0.001°, Latin name from the English label, else the French one) and one
  `data/names/<country>.<language>.json` per app language, holding only the names that
  differ from the Latin one.
- When a name is in the country's script and inside its bounds, the app loads the
  country file and the user's language file once (173 kB + a few kB compressed for
  Japan), then shows "Ōji (王子)": the name in the user's language, else the Latin one,
  with the original, useful to read signs on site.
- A stop matches a station of the same native name within 800 m; otherwise the original
  name stays. Files load on demand and are cached offline after first use.
- Japanese train names need no data: named trains are written in kana, spelled in Latin
  letters by a Hepburn table, and the service category (特急, 快速…) is translated from
  the app's own texts: "特急あずさ5号" reads "Limited Express Azusa (特急あずさ) 5".
- Alphabets need no dictionary: Cyrillic, Greek, Georgian and Armenian names are spelled
  in Latin letters with each country's official system (Ukraine 2010, Bulgaria 2009,
  Serbian Latin alphabet, North Macedonia, ICAO for Russian, ELOT 743, Georgia 2002,
  BGN/PCGN for Armenian), chosen by the script, letters only one language uses, then
  the stop's place: "Kyiv-Pasazhyrskyi (Київ-Пасажирський)". Ukrainian and Greek
  readers keep their own script. Korean (Hangul) follows the Revised Romanization, the
  system of Korean signs, for train names and stations missing from the dictionary.
- Operators named in their own script get their official Latin name from a short list
  (China Railway, Korail, JR East…), else are spelled in Latin letters when possible.
- Countries with a dictionary: Japan (11,807 stations), China (12,747), Korea (1,614),
  Taiwan (664). Each is found by its script and boxes drawn around it, so that
  north-east China is not taken for Japan; Chinese readers keep Chinese names in China
  and Taiwan. French readers get French names where Wikidata has them ("Pékin-Sud").

## Consequences

- At Tokyo, 81 % of rail station names are found; small stops absent from Wikidata keep
  their original name. Train names mixing kanji and kana stay as they are; operators
  are already in Latin letters in Japanese feeds.
- Data files to refresh now and then; the query must stay under Wikidata's 60 s limit.

## Rejected alternatives

- Live lookups in OpenStreetMap or Wikidata: a third-party request per station shown.
- Machine translation (online or in the browser): AI, and proper names come out wrong.
- Transliteration alone: fine for alphabets, impossible for kanji without a large
  dictionary.
