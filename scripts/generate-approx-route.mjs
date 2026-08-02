// Tymczasowy generator trasy DK28 Wadowice -> Sucha Beskidzka.
//
// UWAGA: To NIE są dane z OpenStreetMap. Środowisko, w którym powstawał ten
// prototyp, nie miało dostępu do Overpass API / Open-Elevation API (polityka
// sieciowa blokowała te domeny). Punkty poniżej to przybliżona rekonstrukcja
// przebiegu drogi na podstawie znanych miejscowości leżących na trasie
// (Wadowice, Klecza Dolna, Frydrychowice, Tarnawa Dolna, Zembrzyce, Sucha
// Beskidzka) i orientacyjnych wysokości n.p.m. Kształt i wysokości są
// wiarygodne, ale nie dokładne co do metra.
//
// Gdy będzie dostęp do internetu, użyj scripts/fetch-route.ts, żeby pobrać
// prawdziwą geometrię z OSM i podmienić src/data/route.json (ten sam format).

import { writeFileSync } from "node:fs";

// Kotwice: prawdziwe miejscowości na trasie DK28, w kolejności przejazdu.
const anchors = [
  { lat: 49.8828, lon: 19.4913, elevation: 250, note: "Wadowice - Rynek" },
  { lat: 49.8700, lon: 19.5000, elevation: 254, note: "Wadowice - wyjazd pd." },
  { lat: 49.8580, lon: 19.5090, elevation: 259, note: "Klecza Dolna" },
  { lat: 49.8447, lon: 19.5194, elevation: 268, note: "Frydrychowice" },
  { lat: 49.8290, lon: 19.5230, elevation: 279, note: "Frydrychowice - Zakrzow" },
  { lat: 49.8150, lon: 19.5280, elevation: 284, note: "Tarnawa Dolna" },
  { lat: 49.7960, lon: 19.5310, elevation: 296, note: "Tarnawa Gorna" },
  { lat: 49.7761, lon: 19.5372, elevation: 302, note: "Zembrzyce" },
  { lat: 49.7600, lon: 19.5550, elevation: 312, note: "most na Skawie" },
  { lat: 49.7480, lon: 19.5800, elevation: 322, note: "Sucha Beskidzka - wjazd" },
  { lat: 49.7386, lon: 19.5936, elevation: 331, note: "Sucha Beskidzka - Rynek" },
];

const EARTH_LAT_M = 110540;
function earthLonM(lat) {
  return 111320 * Math.cos((lat * Math.PI) / 180);
}

// Gesciej miedzy kotwicami + boczne "wygiecia" prostopadle do kierunku jazdy,
// zeby droga nie byla idealnie prosta miedzy miejscowosciami (rzeczywiste
// drogi w dolinach rzek petla wokol zakoli).
const SEGMENTS_PER_ANCHOR = 4;
const points = [];

for (let i = 0; i < anchors.length - 1; i++) {
  const a = anchors[i];
  const b = anchors[i + 1];
  const dx = (b.lon - a.lon) * earthLonM((a.lat + b.lat) / 2);
  const dz = (b.lat - a.lat) * EARTH_LAT_M;
  const segLen = Math.hypot(dx, dz);
  // wektor prostopadly (znormalizowany)
  const perpX = -dz / segLen;
  const perpZ = dx / segLen;

  for (let s = 0; s < SEGMENTS_PER_ANCHOR; s++) {
    const t = s / SEGMENTS_PER_ANCHOR;
    const lat = a.lat + (b.lat - a.lat) * t;
    const lon = a.lon + (b.lon - a.lon) * t;
    const elevation = a.elevation + (b.elevation - a.elevation) * t;

    // boczne wygiecie: 1-1.5 okresu sinusa na segment, amplituda ~40-90m,
    // plus mala nieregularnosc zalezna od indeksu kotwicy
    const amp = 40 + 25 * Math.sin(i * 1.7);
    const wiggleM = Math.sin(t * Math.PI * 1.3 + i * 0.8) * amp;
    const wiggleLat = (wiggleM * perpZ) / EARTH_LAT_M;
    const wiggleLon = (wiggleM * perpX) / earthLonM(lat);

    // drobne lokalne pofalowanie terenu (male wzniesienia/spadki)
    const bump = Math.sin(t * Math.PI * 2 + i * 2.3) * 6;

    points.push({
      lat: lat + wiggleLat,
      lon: lon + wiggleLon,
      elevation: Math.round((elevation + bump) * 10) / 10,
    });
  }
}
// ostatnia kotwica (meta)
const last = anchors[anchors.length - 1];
points.push({ lat: last.lat, lon: last.lon, elevation: last.elevation });

writeFileSync(
  new URL("../src/data/route.json", import.meta.url),
  JSON.stringify(points, null, 2) + "\n"
);

console.log(`Zapisano ${points.length} punktow trasy do src/data/route.json`);
