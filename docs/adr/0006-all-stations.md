# ADR 0006: City "all stations"

[Français](0006-all-stations.fr.md) · Status: accepted · Date: 2026-11-29

## Context

In cities with several main-line stations (Paris, Lyon, Brussels…), the traveller should
not have to pick the right one first, as on rail operators' sites ("Paris (all
stations)"). A Transitous plan request starts from a single stop or coordinate.

## Decision

- Station suggestions offer "<city> (all stations)" for a city found in two ways: at
  least two main-line stations (long distance, high speed, night or regional trains; not
  metro or tram) of a city whose name starts with the typed text come back from the name
  search ("Paris"); otherwise a town search (`type=PLACE`, from 3 letters, one more
  request) finds it by its name in the user's language ("Rome", whose stations are named
  "Roma …"). Transitous' `matched` flag cannot be used: it is false even for the typed
  city.
- The name search does not list all stations (for "Paris" it returned only Est and Nord,
  many times over), so while typing, one `map/stops` request per city (cached for the
  session) fetches main-line stations within about 10 km; they are suggested after the
  city, before other matches. Stops closer than 400 m are one station (each feed lists it
  again); stations listed by the most feeds come first, 6 at most, named after the city
  or their long-distance stop. With one station found, the place becomes that station;
  on failure, the stations from the name search stay. The chosen stations are listed
  under the field.
- The place keeps its stations (`stations`, at most 6) in saved journeys and share links;
  links without it still work.
- A segment involving a city sends one plan request per station pair, in parallel, at
  most 6 (owner's decision): when both ends are cities, the least important stations are
  dropped first. Answers are merged (duplicates removed, the 8 earliest arrivals kept);
  each itinerary shows its actual stations.

## Consequences

- Up to two more requests when a city is typed (town search, then its stations, a few
  hundred kB for Paris), and up to 6 plan requests instead of 1 for its segments, all
  user-triggered.
- Grouping depends on the city name in Transitous data; a city may be split or missed.

## Rejected alternatives

- Routing from the city centre coordinates: one request, but the walk or metro ride to
  each station skews the ranking (a station far from the centre loses).
