# ADR 0009: Carbon comparison

[Français](0009-carbon.fr.md) · Status: accepted · Date: 2026-11-29

## Context

Travellers choosing the train like to see what they save. The figures must come from a
public, citable source, without any request at run time.

## Decision

- Factors in g CO2e per passenger-km from ADEME's Impact CO2 (Base Empreinte, Licence
  Ouverte 2.0), read once on 2026-11-29 and written in `src/carbon.js` with their
  source: TGV 2.3, Intercités 5.8 (long distance and night trains), TER 22.9 (regional
  and unknown modes), RER 6.6, coach 33.1; plane 224.2 under 1,000 km, 184.3 to
  3,500 km, 166.5 beyond; petrol or diesel car with one person 110.6.
- Trains count along their drawn route; plane and car between origin and destination as
  the crow flies, roads 1.3 times longer.
- One muted line under the timeline summary; its tooltip says it is an order of
  magnitude with French factors.

## Consequences

- French electricity is low-carbon: rail figures elsewhere are underestimated, the
  comparison stays meaningful (an order of magnitude between train and plane).
- Factors to update by hand when ADEME revises them.

## Rejected alternatives

- EEA averages (EU-27): only published as a chart, no citable numbers.
- Calling the Impact CO2 API at run time: a request per journey, and an API key is
  required beyond light anonymous use.
