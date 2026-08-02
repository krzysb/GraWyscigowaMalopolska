# DK28 Rajd — Wadowice → Sucha Beskidzka

Prototyp przeglądarkowej gry wyścigowej (arcade rally) na trasie stylizowanej
na przebieg drogi krajowej DK28 między Wadowicami a Suchą Beskidzką.

## Stack

- Vite + TypeScript
- Three.js (rendering)
- `@dimforge/rapier3d-compat` (fizyka pojazdu, raycast wheels)

## Uruchomienie

```bash
npm install
npm run dev
```

Sterowanie: `W`/`↑` gaz, `S`/`↓` hamulec, `A`/`D` lub strzałki lewo/prawo - skręt.

## Dane trasy

`src/data/route.json` zawiera **przybliżoną** rekonstrukcję trasy (punkty
lat/lon/elevation) opartą o znane miejscowości na DK28 (Wadowice, Klecza
Dolna, Frydrychowice, Tarnawa Dolna/Górna, Zembrzyce, Sucha Beskidzka) i
orientacyjne wysokości terenu. Powstała tak, bo środowisko, w którym budowany
był ten prototyp, nie miało dostępu do Overpass API / Open-Elevation API.

Żeby zastąpić ją prawdziwymi danymi z OpenStreetMap, uruchom (w środowisku
z pełnym dostępem do internetu):

```bash
npm run route:fetch
```

To nadpisze `src/data/route.json` w tym samym formacie
(`{lat, lon, elevation}[]`), pobranym z Overpass API + Open-Elevation.
Skrypt: `scripts/fetch-route.ts`.

Weryfikacja kształtu trasy (wykres 2D + profil wysokości) - `scripts/plot-route-check.mjs`.

## Struktura kodu

- `src/geo.ts` - projekcja lat/lon → metry lokalne
- `src/route.ts` - wczytanie trasy, krzywa Catmull-Rom, checkpointy
- `src/road.ts` - siatka jezdni (wizualna) + kolizje fizyczne (łańcuch skrzyń)
- `src/terrain.ts`, `src/trees.ts`, `src/landmarks.ts` - otoczenie
- `src/vehicle.ts` - pojazd (Rapier `DynamicRayCastVehicleController`)
- `src/physics.ts` - świat fizyki, kolizje podłoża, siatka bezpieczeństwa
- `src/hud.ts`, `src/checkpoints.ts` - UI, timer, checkpointy

## Znane uproszczenia prototypu

- Trasa jest przybliżona (patrz wyżej), nie pochodzi z OSM.
- Fizyczny pas jezdny jest szerszy niż wizualna jezdnia (margines na zjazd),
  ale nadal ograniczony (~45 m) - poza nim auto spada na siatkę bezpieczeństwa
  daleko pod mapą zamiast lecieć w nieskończoność.
- Model przyczepności jest uproszczony/arcade'owy (nie symulacja).
