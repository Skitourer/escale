/**
 * Shared JSDoc types for Transitous (MOTIS 2) responses and the journey model.
 * This module exports nothing at runtime.
 */

/**
 * A station the traveller chose (origin, stopover or destination).
 * @typedef {object} Place
 * @property {string} id Transitous stop id.
 * @property {string} name
 * @property {number} lat
 * @property {number} lon
 * @property {string} [tz] IANA time zone of the station.
 * @property {string} [country]
 * @property {Station[]} [stations] For "City (all stations)": its main-line stations.
 * @property {Place[]} [choices] For a stopover with several possible cities (2 or 3,
 *   this one among them): the search keeps the one that reaches the next point first.
 */

/**
 * One station of a city chosen as "all stations".
 * @typedef {object} Station
 * @property {string} id
 * @property {string} name
 * @property {number} lat
 * @property {number} lon
 * @property {string} [tz]
 */

/**
 * How long the traveller stays at a stopover. Stored values are kept as is for
 * compatibility with saved journeys and share links ("nuit" means night).
 * @typedef {{ type: "nuit", dep: string } | { type: "pause", min: number }} Stay
 */

/**
 * @typedef {object} StopPoint
 * @property {string} name
 * @property {string} [stopId]
 * @property {number} lat
 * @property {number} lon
 * @property {string} [tz]
 * @property {string} [arrival]
 * @property {string} [departure]
 */

/**
 * @typedef {object} Leg
 * @property {string} mode
 * @property {string} startTime ISO date-time.
 * @property {string} endTime ISO date-time.
 * @property {number} duration Seconds.
 * @property {StopPoint} from
 * @property {StopPoint} to
 * @property {string} [displayName]
 * @property {string} [routeShortName]
 * @property {string} [tripShortName]
 * @property {string} [tripId]
 * @property {string} [agencyName]
 * @property {string} [agencyUrl] Operator's website.
 * @property {string} [agencyFareUrl] Operator's fare or ticket page, when the feed has one.
 * @property {string} [reservation]
 * @property {boolean} [realTime]
 * @property {StopPoint[]} [intermediateStops]
 * @property {boolean} [bikesAllowed]
 * @property {"ACCESSIBLE" | "NOT_ACCESSIBLE"} [wheelchairAccessible]
 * @property {{ points: string, precision?: number }} [legGeometry]
 */

/**
 * @typedef {object} Itinerary
 * @property {string} startTime
 * @property {string} endTime
 * @property {number} transfers
 * @property {Leg[]} legs
 */

/**
 * @typedef {object} GeocodeMatch
 * @property {string} type
 * @property {string} id
 * @property {string} name
 * @property {number} lat
 * @property {number} lon
 * @property {string} [tz]
 * @property {string} [country]
 * @property {string[]} [modes]
 * @property {{ name: string, default?: boolean, matched?: boolean }[]} [areas]
 * @property {number} [importance] Importance of a stop, from 0 to 1.
 */

/**
 * A stop from the map/stops endpoint (MOTIS "Place").
 * @typedef {object} MapStop
 * @property {string} name
 * @property {string} stopId
 * @property {string} [parentId]
 * @property {number} lat
 * @property {number} lon
 * @property {string} [tz]
 * @property {number} [importance]
 * @property {string[]} [modes]
 */

/**
 * @typedef {object} SearchOptions
 * @property {boolean} trainOnly
 * @property {number} minTransfer Minutes.
 * @property {number} maxTransfers
 * @property {import("./modules.js").ModuleId[]} [modules] Active travel modules (bike, wheelchair).
 */

export {};
