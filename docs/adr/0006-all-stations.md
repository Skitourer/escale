# ADR 0006: City "all stations"

[Français](0006-all-stations.fr.md) · Status: accepted · Date: 2026-11-29

## Context

In cities with several main-line stations (Paris, Lyon, Brussels…), the traveller should
not have to pick the right one first, as on rail operators' sites ("Paris (all
stations)"). A Transitous plan request starts from a single stop or coordinate.

## Decision

- Station suggestions offer "<city> (all stations)" when at least two main-line stations
  (long distance, high speed, night or regional trains; not metro or tram) share the city
  that the typed text matched (`areas[].default` with `matched`).
- The place keeps its stations (`stations`, at most 6, by `importance`) in saved journeys
  and share links; links without it still work.
- A segment involving a city sends one plan request per station pair, in parallel, at
  most 6 (owner's decision): when both ends are cities, the least important stations are
  dropped first. Answers are merged (duplicates removed, the 8 earliest arrivals kept);
  each itinerary shows its actual stations.

## Consequences

- Up to 6 requests instead of 1 for such segments, still user-triggered.
- Grouping depends on the city name in Transitous data; a city may be split or missed.

## Rejected alternatives

- Routing from the city centre coordinates: one request, but the walk or metro ride to
  each station skews the ranking (a station far from the centre loses).
