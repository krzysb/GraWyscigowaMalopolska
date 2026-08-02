import { readFileSync, writeFileSync } from "node:fs";

const pts = JSON.parse(readFileSync(new URL("../src/data/route.json", import.meta.url)));

const EARTH_LAT_M = 110540;
function earthLonM(lat) {
  return 111320 * Math.cos((lat * Math.PI) / 180);
}
const lat0 = pts[0].lat;
const lon0 = pts[0].lon;
const xz = pts.map((p) => ({
  x: (p.lon - lon0) * earthLonM(lat0),
  z: (p.lat - lat0) * EARTH_LAT_M,
  y: p.elevation,
}));

const W = 500, H = 700, pad = 30;
const xs = xz.map((p) => p.x), zs = xz.map((p) => p.z);
const minX = Math.min(...xs), maxX = Math.max(...xs);
const minZ = Math.min(...zs), maxZ = Math.max(...zs);
const sx = (W - 2 * pad) / (maxX - minX);
const sz = (H - 2 * pad) / (maxZ - minZ);
const s = Math.min(sx, sz);

function px(x) { return pad + (x - minX) * s; }
function pz(z) { return H - pad - (z - minZ) * s; }

let path = xz.map((p, i) => `${i === 0 ? "M" : "L"} ${px(p.x).toFixed(1)} ${pz(p.z).toFixed(1)}`).join(" ");
let dots = xz.map((p) => `<circle cx="${px(p.x).toFixed(1)}" cy="${pz(p.z).toFixed(1)}" r="2.5" fill="red"/>`).join("");

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" style="background:#eee">
<path d="${path}" fill="none" stroke="black" stroke-width="3"/>
${dots}
<text x="${px(xz[0].x)}" y="${pz(xz[0].z) - 10}" font-size="14">START (Wadowice)</text>
<text x="${px(xz[xz.length-1].x) - 60}" y="${pz(xz[xz.length-1].z) + 20}" font-size="14">META (Sucha B.)</text>
</svg>`;
writeFileSync(new URL("../route-check-topdown.svg", import.meta.url), svg);

// elevation profile
let dist = 0;
const distElev = [{ d: 0, y: xz[0].y }];
for (let i = 1; i < xz.length; i++) {
  dist += Math.hypot(xz[i].x - xz[i-1].x, xz[i].z - xz[i-1].z);
  distElev.push({ d: dist, y: xz[i].y });
}
const W2 = 700, H2 = 250, pad2 = 30;
const minY = Math.min(...distElev.map(p=>p.y)) - 5;
const maxY = Math.max(...distElev.map(p=>p.y)) + 5;
const sxe = (W2 - 2*pad2) / dist;
const sye = (H2 - 2*pad2) / (maxY - minY);
function pxe(d) { return pad2 + d*sxe; }
function pye(y) { return H2 - pad2 - (y - minY) * sye; }
const pathE = distElev.map((p,i)=>`${i===0?"M":"L"} ${pxe(p.d).toFixed(1)} ${pye(p.y).toFixed(1)}`).join(" ");
const svg2 = `<svg xmlns="http://www.w3.org/2000/svg" width="${W2}" height="${H2}" style="background:#eee">
<path d="${pathE}" fill="none" stroke="darkgreen" stroke-width="3"/>
<text x="10" y="20" font-size="14">Profil wysokosci (m n.p.m.), dystans total: ${(dist/1000).toFixed(1)} km</text>
</svg>`;
writeFileSync(new URL("../route-check-elevation.svg", import.meta.url), svg2);

console.log("total distance km:", (dist/1000).toFixed(2));
console.log("elevation range:", minY+5, "-", maxY-5);
