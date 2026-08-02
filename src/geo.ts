// Prosta projekcja rownokatna (equirectangular) lat/lon -> metry lokalne,
// wystarczajaco dokladna na dystansie ~15-20km jakim jest trasa DK28.

export interface GeoPoint {
  lat: number;
  lon: number;
  elevation: number;
}

export interface LocalPoint {
  x: number;
  y: number;
  z: number;
}

const METERS_PER_DEG_LAT = 110540;

function metersPerDegLon(lat: number): number {
  return 111320 * Math.cos((lat * Math.PI) / 180);
}

export function makeProjector(refLat: number, refLon: number) {
  const mLon = metersPerDegLon(refLat);
  return (p: GeoPoint): LocalPoint => ({
    x: (p.lon - refLon) * mLon,
    y: p.elevation,
    z: (p.lat - refLat) * METERS_PER_DEG_LAT,
  });
}
