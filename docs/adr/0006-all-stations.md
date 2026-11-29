# ADR 0006: City "all stations"

[Français](0006-all-stations.fr.md) · Status: accepted · Date: 2026-11-29

## Context

In cities with several main-line stations (Paris, Lyon, Brussels…), the traveller should
not have to pick the right one first, as on rail operators' sites ("Paris (all
stations)"). A Transitous plan request starts from a single stop or coordinate.

## Decision

- Station suggestions offer "<city> (all stations)" when at least two main-line stations
  (long distance, high speed, night or regional trains; not metro or tram) of a city whose
  name starts with the typed text come back from the name search. Transitous' `matched`
  flag cannot be used: it is false even for the typed city.
- The name search does not list all stations (for "Paris" it returned only Est and Nord,
  many times over), so choosing the city sends one `map/stops` request for main-line
  stations within about 10 km; the 6 most important are kept (platforms merged into their
  station). With one station found, the place becomes that station; on failure, the
  stations from the name search stay. The chosen stations are listed under the field.
- The place keeps its stations (`stations`, at most 6) in saved journeys and share links;
  links without it still work.
- A segment involving a city sends one plan request per station pair, in parallel, at
  most 6 (owner's decision): when both ends are cities, the least important stations are
  dropped first. Answers are merged (duplicates removed, the 8 earliest arrivals kept);
  each itinerary shows its actual stations.

## Consequences

- One more request when a city is chosen, and up to 6 plan requests instead of 1 for its
  segments, all user-triggered.
- Grouping depends on the city name in Transitous data; a city may be split or missed.

## Rejected alternatives

- Routing from the city centre coordinates: one request, but the walk or metro ride to
  each station skews the ranking (a station far from the centre loses).
