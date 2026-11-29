/**
 * Order of magnitude of a journey's greenhouse gas emissions for one traveller, by
 * train and, for comparison, by plane and by car. Pure module.
 *
 * Factors in g CO2e per passenger-km from ADEME's Impact CO2 (Base Empreinte), read on
 * 2026-11-29 (https://impactco2.fr, Licence Ouverte 2.0). They describe France, whose
 * electricity is low-carbon: train figures elsewhere are higher, hence an order of
 * magnitude only.
 */
import { decodePolyline, transitLegs } from "./itinerary.js";

/** @typedef {import("./types.js").Itinerary} Itinerary */
/** @typedef {import("./types.js").Leg} Leg */

/** @type {Record<string, number>} */
const RIDE_FACTORS = {
  HIGHSPEED_RAIL: 2.3, // TGV
  LONG_DISTANCE: 5.8, // Intercités
  NIGHT_RAIL: 5.8, // Intercités
  REGIONAL_RAIL: 22.9, // TER
  REGIONAL_FAST_RAIL: 22.9, // TER
  RAIL: 22.9, // TER
  SUBURBAN: 6.6, // RER or Transilien
  SUBWAY: 4.2, // Métro
  METRO: 4.2, // Métro
  TRAM: 3.8, // Tramway
  COACH: 33.1, // Autocar thermique
  BUS: 113.5, // Bus thermique
};
/** Unknown modes count as a regional train, the highest rail factor. */
const DEFAULT_RIDE_FACTOR = 22.9;

/** Plane, by flight length: short (under 1,000 km), medium (to 3,500 km), long. */
const PLANE_FACTORS = [
  { upToKm: 1000, factor: 224.2 },
  { upToKm: 3500, factor: 184.3 },
  { upToKm: Infinity, factor: 166.5 },
];

/** Petrol or diesel car, one person aboard ("Voiture thermique"). */
const CAR_FACTOR = 110.6;
/** Roads are longer than the straight line: a usual ratio for long trips. */
const ROAD_DETOUR = 1.3;

/** Mean Earth radius (IUGG). */
const EARTH_RADIUS_KM = 6371.0088;

/**
 * Great-circle distance in km.
 * @param {{ lat: number, lon: number }} a
 * @param {{ lat: number, lon: number }} b
 */
export function kilometresBetween(a, b) {
  const radians = Math.PI / 180;
  const dLat = (b.lat - a.lat) * radians;
  const dLon = (b.lon - a.lon) * radians;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * radians) *
      Math.cos(b.lat * radians) *
      Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

/**
 * Length of a ride: along its drawn route when the API gives one, else as the crow flies.
 * @param {Leg} leg
 */
export function rideKilometres(leg) {
  const points = leg.legGeometry?.points
    ? decodePolyline(leg.legGeometry.points, leg.legGeometry.precision)
    : [];
  if (points.length < 2) return kilometresBetween(leg.from, leg.to);
  let total = 0;
  for (let index = 1; index < points.length; index++) {
    const [lat1, lon1] = points[index - 1];
    const [lat2, lon2] = points[index];
    total += kilometresBetween(
      { lat: lat1, lon: lon1 },
      { lat: lat2, lon: lon2 },
    );
  }
  return total;
}

/**
 * Emissions in kg CO2e for one traveller: the chosen trains, and a direct flight or
 * car trip between the same origin and destination.
 * @param {Itinerary[]} chosen The selected itinerary of each segment, in order.
 * @returns {{ trainKg: number, planeKg: number, carKg: number } | null}
 */
export function journeyCarbon(chosen) {
  const rides = chosen.flatMap(transitLegs);
  if (rides.length === 0) return null;
  const trainGrams = rides.reduce(
    (total, leg) =>
      total +
      rideKilometres(leg) * (RIDE_FACTORS[leg.mode] ?? DEFAULT_RIDE_FACTOR),
    0,
  );
  const crowFlies = kilometresBetween(
    rides[0].from,
    rides[rides.length - 1].to,
  );
  const plane = PLANE_FACTORS.find(({ upToKm }) => crowFlies < upToKm);
  return {
    trainKg: trainGrams / 1000,
    planeKg: (crowFlies * (plane?.factor ?? 0)) / 1000,
    carKg: (crowFlies * ROAD_DETOUR * CAR_FACTOR) / 1000,
  };
}
