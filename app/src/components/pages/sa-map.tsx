// Our Story: every Platō café with published details, on a 16:9 vintage-print map
// of South Africa (base art from scripts/build-sa-map.py). Pins pop in in opening
// order as the map comes into view; hovering or focusing one names it.
import { useEffect, useRef } from "react";
import type { CSSProperties } from "react";

import { prefersReducedMotion } from "@/lib/motion/smooth";
import { MAP_FRAMES, place } from "@/lib/sa-map";
import type { MapFrame } from "@/lib/sa-map";
import { BRANCHES } from "@/lib/site";

import "./sa-map.css";

const CAFES = BRANCHES.filter((b) => b.lat && b.lon).sort((a, b) => a.cafe - b.cafe);

/** A few towns for orientation (lighter than the cafés). */
const TOWNS: { name: string; lat: number; lon: number; side?: "l" | "r" }[] = [
  { name: "Cape Town", lat: -33.92, lon: 18.42, side: "l" },
  { name: "Johannesburg", lat: -26.2, lon: 28.04, side: "l" },
  { name: "Pretoria", lat: -25.75, lon: 28.19 },
  { name: "Durban", lat: -29.86, lon: 31.02 },
  { name: "Gqeberha", lat: -33.96, lon: 25.6 },
  { name: "Bloemfontein", lat: -29.12, lon: 26.21 },
  { name: "Kimberley", lat: -28.74, lon: 24.76 },
  { name: "Polokwane", lat: -23.9, lon: 29.45 },
];
const COUNTRIES: { name: string; lat: number; lon: number }[] = [
  { name: "Namibia", lat: -24.6, lon: 17.6 },
  { name: "Botswana", lat: -23.0, lon: 23.6 },
  { name: "Lesotho", lat: -29.55, lon: 28.25 },
  { name: "Mozambique", lat: -22.6, lon: 33.6 },
];
const SEAS: { name: string; lat: number; lon: number }[] = [
  { name: "Atlantic Ocean", lat: -31.5, lon: 13.3 },
  { name: "Indian Ocean", lat: -28.2, lon: 36.4 },
];

function at(frame: MapFrame, lat: number, lon: number) {
  const p = place(frame, lat, lon);
  return { left: `${(p.x * 100).toFixed(3)}%`, top: `${(p.y * 100).toFixed(3)}%` };
}

function inside(frame: MapFrame, lat: number, lon: number) {
  return lon >= frame.lon0 && lon <= frame.lon1 && lat >= frame.lat0 && lat <= frame.lat1;
}

function Pins({ frame }: { frame: MapFrame }) {
  const cafes = CAFES.filter((c) => inside(frame, c.lat, c.lon));
  return (
    <ul aria-label="Platō cafés on the map" className="sa-map__pins">
      {cafes.map((c) => {
        const order = CAFES.indexOf(c);
        return (
          <li
            className="sa-pin"
            key={c.name}
            style={{ ...at(frame, c.lat, c.lon), "--n": order } as CSSProperties}
            tabIndex={0}
          >
            <span aria-hidden="true" className="sa-pin__dot" />
            <span className="sa-pin__label">
              <span className="sa-pin__name">{c.name}</span>
              <span className="sa-pin__meta">
                Café #{c.cafe} · {c.opened.split(" ").at(-1)}
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function PlatoMap() {
  const ref = useRef<HTMLDivElement>(null);
  const sa = MAP_FRAMES.sa;

  // Pins arrive (in opening order) once the map is well into view.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Reduced motion: the stylesheet shows every pin at once.
    if (prefersReducedMotion()) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          el.dataset.shown = "";
          io.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div className="sa-map" ref={ref}>
      <figure className="sa-map__main">
        <div className="sa-map__sheet" style={{ aspectRatio: `${sa.width} / ${sa.height}` } as CSSProperties}>
          <img
            alt=""
            className="sa-map__art"
            decoding="async"
            height={sa.height}
            loading="lazy"
            src="/assets/our-story/sa-map.svg"
            width={sa.width}
          />
          <div aria-hidden="true" className="sa-map__labels">
            {COUNTRIES.map((c) => (
              <span className="sa-map__country" key={c.name} style={at(sa, c.lat, c.lon)}>
                {c.name}
              </span>
            ))}
            {SEAS.map((c) => (
              <span className="sa-map__sea" key={c.name} style={at(sa, c.lat, c.lon)}>
                {c.name}
              </span>
            ))}
            {TOWNS.map((t) => (
              <span className="sa-map__town" data-side={t.side} key={t.name} style={at(sa, t.lat, t.lon)}>
                {t.name}
              </span>
            ))}
          </div>
          <Pins frame={sa} />
          <div aria-hidden="true" className="sa-map__cartouche">
            <span className="sa-map__title">South Africa</span>
            <span className="sa-map__sub">
              <span className="sa-map__rule" />
              Platō cafés
              <span className="sa-map__rule" />
            </span>
            <span className="sa-map__coords">30.5595°S / 22.9375°E</span>
          </div>
        </div>
        <figcaption className="sa-map__caption">
          {CAFES.length} of our cafés with published details. About 150 across the country.
        </figcaption>
      </figure>
    </div>
  );
}
