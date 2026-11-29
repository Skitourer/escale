/**
 * Where to buy the ticket for a train: Escale has no prices nor booking, so the
 * operator's name links to its ticket office. Pure module.
 */

/** @typedef {import("./types.js").Leg} Leg */

/**
 * Ticket offices of operators by their name in the feeds ("DB Fernverkehr AG",
 * "SNCF VOYAGEURS", "OEBB Personenverkehr AG Kundenservice"…), most specific first.
 * Home pages only: deep links with stations and date differ by operator and break often.
 * @type {[RegExp, string][]}
 */
const TICKET_OFFICES = [
  [/\bOUIGO\b/i, "https://www.ouigo.com/"],
  [/\bSNCF\b|\bTER\b|Intercit[ée]s/i, "https://www.sncf-connect.com/"],
  [/\bEurostar\b|\bThalys\b/i, "https://www.eurostar.com/"],
  [/^DB\b|Deutsche Bahn/i, "https://www.bahn.de/"],
  [/ÖBB|\bOEBB\b|Nightjet/i, "https://tickets.oebb.at/"],
  [/\bWESTbahn\b/i, "https://westbahn.at/"],
  [/\bSBB\b|\bCFF\b|\bFFS\b/, "https://www.sbb.ch/"],
  [/Trenitalia/i, "https://www.trenitalia.com/"],
  [/\bItalo\b/i, "https://www.italotreno.com/"],
  [/\bRenfe\b/i, "https://www.renfe.com/"],
  [/\biryo\b/i, "https://iryo.eu/"],
  [/Comboios de Portugal|^CP\b/i, "https://www.cp.pt/"],
  [/\bSNCB\b|\bNMBS\b/i, "https://www.belgiantrain.be/"],
  [/Nederlandse Spoorwegen|^NS\b/i, "https://www.nsinternational.com/"],
  [/\bCFL\b/i, "https://www.cfl.lu/"],
  [/PKP Intercity/i, "https://www.intercity.pl/"],
  [/PolRegio/i, "https://polregio.pl/"],
  [/Koleje Mazowieckie/i, "https://mazowieckie.com.pl/"],
  [/České dráhy|Ceske drahy|^ČD\b/i, "https://www.cd.cz/"],
  [/RegioJet/i, "https://www.regiojet.com/"],
  [/\bZSSK\b/i, "https://www.zssk.sk/"],
  [/MÁV|\bMAV\b/i, "https://jegy.mav.hu/"],
  [/European Sleeper/i, "https://www.europeansleeper.eu/"],
  [/FlixTrain|FlixBus/i, "https://www.flixtrain.com/"],
  [/^SJ\b/, "https://www.sj.se/"],
  [/^Vy\b/, "https://www.vy.no/"],
  [/^DSB\b/, "https://www.dsb.dk/"],
  [/^VR\b/, "https://www.vr.fi/"],
  [/Irish Rail|Iarnród/i, "https://www.irishrail.ie/"],
  [/Korail|코레일/i, "https://www.letskorail.com/"],
  [/China Railway|中国国家铁路/, "https://www.12306.cn/"],
];

/**
 * A web address from the feed, only if it is a plain https link.
 * @param {string | undefined} value
 */
function safeUrl(value) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

/**
 * The page where the ticket of a leg can be bought: the fare page the operator gives
 * in its feed, else its known ticket office, else its website; null if none.
 * @param {Leg} leg
 */
export function ticketUrl(leg) {
  const farePage = safeUrl(leg.agencyFareUrl);
  if (farePage) return farePage;
  const name = leg.agencyName ?? "";
  const office = TICKET_OFFICES.find(([pattern]) => pattern.test(name));
  return office ? office[1] : safeUrl(leg.agencyUrl);
}
