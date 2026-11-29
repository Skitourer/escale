# ADR 0005: Travel modules (bike, reduced mobility)

[Français](0005-travel-modules.fr.md) · Status: accepted · Date: 2026-11-29

## Context

Escale must stay simple by default, with options the traveller turns on when a journey
needs them. The first two are travelling with a bike and with reduced mobility.

## Decision

- Each option is a module described in `src/modules.js`: an id, an icon, the Transitous
  plan parameters it adds, an optional minimum transfer time, and a test that flags legs
  that do not suit it. A new module needs no change elsewhere besides its texts.
- Bike: `requireBikeTransport=true` keeps only trips that allow bikes.
- Reduced mobility: `pedestrianProfile=WHEELCHAIR` routes walking parts step-free; trips
  are not filtered by MOTIS, so trains flagged `NOT_ACCESSIBLE` get a warning. The minimum
  transfer time becomes 30 minutes unless the user typed one (agreed with the owner).
- Options are off by default, inside "Search options"; a summary chip under the search
  button shows what is on. They are remembered on the device and stored in saved journeys
  and share links (`opts.modules`); opening a link keeps the device's own modules.

## Consequences

- Accessibility data is incomplete in some countries; the notices say so and point to
  the operators' assistance services.

## Rejected alternatives

- Toggles on the main screen: more visible, but against "simple by default".
- Filtering out non-accessible trains in the app: hides journeys whose data is merely
  missing; a warning lets the traveller decide.
