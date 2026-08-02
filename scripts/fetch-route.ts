// Pobiera prawdziwa geometrie DK28 na odcinku Wadowice -> Sucha Beskidzka
// z Overpass API (OpenStreetMap) i wysokosci terenu z Open-Elevation,
// po czym zapisuje wynik do src/data/route.json.
//
// To trzeba uruchomic RAZ, w srodowisku z dostepem do internetu:
//   npm run route:fetch
//
// Na dzien powstania tego skryptu srodowisko deweloperskie (sandbox Claude
// Code) miala zablokowany dostep do overpass-api.de i api.open-elevation.com,
// wiec repo zawiera na starcie src/data/route.json wygenerowany przez
// scripts/generate-approx-route.mjs (przyblizona rekonstrukcja z pamieci
// geograficznej). Ten skrypt, uruchomiony gdziekolwiek z normalnym dostepem
// do internetu, nadpisze go prawdziwymi danymi w tym samym formacie.

import { writeFileSync } from "node:fs";

const OVERPASS_URL = "https://overpass-api.de/api/interpreter";
const ELEVATION_URL = "https://api.open-elevation.com/api/v1/lookup";

// bbox obejmujacy odcinek Wadowice - Sucha Beskidzka
const BBOX = "49.70,19.40,49.90,19.65";

const QUERIES = [
  `[out:json][timeout:25];way["ref"="28"]["highway"](${BBOX});out geom;`,
  `[out:json][timeout:25];way["ref"~"28"]["highway"](${BBOX});out geom;`,
  `[out:json][timeout:25];way["highway"]["name"~"Krakowska|Wadowicka|Suska|Beskidzka"](${BBOX});out geom;`,
];

interface OverpassWay {
  id: number;
  geometry: { lat: number; lon: number }[];
}

async function fetchWays(): Promise<OverpassWay[]> {
  for (const query of QUERIES) {
    const res = await fetch(OVERPASS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "data=" + encodeURIComponent(query),
    });
    if (!res.ok) continue;
    const json = await res.json();
    const ways: OverpassWay[] = (json.elements ?? []).filter(
      (el: any) => el.type === "way" && Array.isArray(el.geometry)
    );
    if (ways.length > 0) {
      console.log(`Zapytanie zwrocilo ${ways.length} segmentow drogi.`);
      return ways;
    }
  }
  throw new Error(
    "Zadne z zapytan Overpass nie zwrocilo segmentow drogi. Sprawdz recznie na overpass-turbo.eu."
  );
}

// Sklejenie pocietych segmentow OSM w jedna uporzadkowana liste punktow,
// idac od najbardziej na polnocny-zachod (Wadowice) punktu.
function stitchWays(ways: OverpassWay[]): { lat: number; lon: number }[] {
  const segments = ways.map((w) => w.geometry.slice());
  const dist = (
    a: { lat: number; lon: number },
    b: { lat: number; lon: number }
  ) => Math.hypot(a.lat - b.lat, a.lon - b.lon);

  // startowy segment: ten z punktem najbardziej na polnoc (Wadowice jest na
  // polnocnym-zachodnim koncu trasy)
  segments.sort((a, b) => Math.max(...b.map((p) => p.lat)) - Math.max(...a.map((p) => p.lat)));
  const ordered = [segments.shift()!];

  while (segments.length > 0) {
    const chain = ordered[ordered.length - 1];
    const tail = chain[chain.length - 1];
    let bestIdx = -1;
    let bestReversed = false;
    let bestDist = Infinity;

    segments.forEach((seg, i) => {
      const dStart = dist(tail, seg[0]);
      const dEnd = dist(tail, seg[seg.length - 1]);
      if (dStart < bestDist) {
        bestDist = dStart;
        bestIdx = i;
        bestReversed = false;
      }
      if (dEnd < bestDist) {
        bestDist = dEnd;
        bestIdx = i;
        bestReversed = true;
      }
    });

    const next = segments.splice(bestIdx, 1)[0];
    ordered.push(bestReversed ? next.slice().reverse() : next);
  }

  return ordered.flat();
}

async function fetchElevations(
  points: { lat: number; lon: number }[]
): Promise<number[]> {
  const elevations: number[] = [];
  const BATCH = 90;
  for (let i = 0; i < points.length; i += BATCH) {
    const batch = points.slice(i, i + BATCH);
    const res = await fetch(ELEVATION_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        locations: batch.map((p) => ({ latitude: p.lat, longitude: p.lon })),
      }),
    });
    if (!res.ok) {
      throw new Error(`Open-Elevation zwrocilo ${res.status}`);
    }
    const json = await res.json();
    for (const r of json.results) elevations.push(r.elevation);
    console.log(`Wysokosci: ${elevations.length}/${points.length}`);
  }
  return elevations;
}

async function main() {
  const ways = await fetchWays();
  const stitched = stitchWays(ways);
  console.log(`Sklejona trasa: ${stitched.length} punktow.`);

  const elevations = await fetchElevations(stitched);

  const route = stitched.map((p, i) => ({
    lat: p.lat,
    lon: p.lon,
    elevation: elevations[i],
  }));

  writeFileSync(
    new URL("../src/data/route.json", import.meta.url),
    JSON.stringify(route, null, 2) + "\n"
  );
  console.log(`Zapisano ${route.length} punktow do src/data/route.json`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
