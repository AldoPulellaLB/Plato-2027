// Chapter one: the bean (frames 01 to 04). Dark, slow and close up. The WebGL
// layer carries the beans, the drum and the cooling tray; this file owns the
// copy over it, positioned to keep the GL subjects clear.
import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";

import { useAudioStarted } from "@/components/site/chrome/audio";
import { GhostHeadline } from "@/components/site/text/reveal";
import { Frame } from "@/experience/frame";
import {
  FIRST_CRACK_AT,
  ROAST_STAGES,
  emitStoryEvent,
  roastBackground,
  roastBackground2,
  roastColor,
  roastTemperature,
  story,
} from "@/experience/story";
import { ensureGsap } from "@/lib/motion/smooth";
import { useUi } from "@/lib/ui";

import { ChapterLabel, ScrollCue } from "../shared/parts";
import { HeroCup } from "./hero-cup";
import {
  linearToCss,
  range,
  revealOn,
  setText,
  tickWhileNear,
  useScrollScene,
} from "../shared/motion";
import "./bean.css";

export function BeanChapter() {
  return (
    <div className="ch-chapter ch-bean" data-chapter="bean" id="bean">
      <div aria-hidden="true" className="ch-grain">
        <div className="ch-grain__sticky">
          <div className="plato-grain" />
        </div>
      </div>
      <ColdOpen />
      <BeansFall />
      <Roast />
      <CoolingTray />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Frame 01: cold open                                                 */

function ColdOpen() {
  const { ready, soundOn } = useUi();
  // Sound is on by default but only plays after a gesture: invite one until then.
  const audioStarted = useAudioStarted();
  const soundPlaying = soundOn && audioStarted;
  const [fallback, setFallback] = useState(false);
  const play = ready || fallback;
  const rootRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLParagraphElement>(null);
  const footRef = useRef<HTMLDivElement>(null);
  const cupRef = useRef<HTMLDivElement>(null);

  // The preloader hands over through ui.ready; never wait more than 2.5s.
  useEffect(() => {
    const id = window.setTimeout(() => setFallback(true), 2500);
    return () => window.clearTimeout(id);
  }, []);

  // Intro: label and foot follow the ghost headline once the curtain lifts.
  useEffect(() => {
    const els = [rootRef.current, labelRef.current].filter(Boolean) as HTMLElement[];
    if (!els.length || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (const el of els) el.dataset.armed = "";
    if (play) {
      const id = window.requestAnimationFrame(() => els.forEach((el) => (el.dataset.in = "")));
      return () => window.cancelAnimationFrame(id);
    }
    for (const el of els) delete el.dataset.in;
  }, [play]);

  // Exit: the headline lifts away 1.4x faster than the background and blurs out.
  useScrollScene(rootRef, ({ el, gsap, reduced }) => {
    if (reduced) return;
    const frame = el.closest("section") ?? el;
    const st = { trigger: frame, start: "top top", end: "bottom top", scrub: true } as const;
    gsap.fromTo(
      titleRef.current,
      { yPercent: 0, y: 0, filter: "blur(0px)", opacity: 1 },
      {
        y: () => -0.4 * window.innerHeight,
        filter: "blur(14px)",
        opacity: 0,
        ease: "none",
        scrollTrigger: { ...st, invalidateOnRefresh: true },
      },
    );
    gsap.fromTo(
      labelRef.current,
      { y: 0, opacity: 1 },
      {
        y: () => -0.3 * window.innerHeight,
        opacity: 0,
        ease: "none",
        scrollTrigger: { ...st, end: "60% top", invalidateOnRefresh: true },
      },
    );
    gsap.fromTo(
      footRef.current,
      { opacity: 1, y: 0 },
      { opacity: 0, y: -24, ease: "none", scrollTrigger: { ...st, end: "22% top" } },
    );
    // The cup rises a little slower than the headline and fades, no blur (it is a canvas).
    gsap.fromTo(
      cupRef.current,
      { y: 0, opacity: 1 },
      {
        y: () => -0.22 * window.innerHeight,
        opacity: 0,
        ease: "none",
        scrollTrigger: { ...st, end: "70% top", invalidateOnRefresh: true },
      },
    );
    // The soft floor behind the foot row fades with it, a touch longer so it melts away.
    gsap.fromTo(
      el,
      { "--ch-floor": 1 },
      { "--ch-floor": 0, ease: "none", scrollTrigger: { ...st, end: "30% top" } },
    );
  });

  return (
    <Frame className="ch-frame ch-f01" id="f01" stageClassName="ch-stage ch-f01__stage">
      <div className="ch-f01__inner" ref={rootRef}>
        <div className="ch-f01__head">
          <HeroCup ref={cupRef} />
          <ChapterLabel chapter="bean" className="ch-f01__label" ref={labelRef} />
          <div className="ch-f01__title-wrap" ref={titleRef}>
            <GhostHeadline as="h1" className="t-display ch-f01__title" play={play} trigger="manual">
              Every cup begins the same way.
            </GhostHeadline>
          </div>
        </div>
        <div className="ch-f01__foot" ref={footRef}>
          <div className="ch-f01__foot-in">
            <p className="ch-sound-hint t-label" data-on={soundPlaying ? "" : undefined}>
              <span aria-hidden="true" className="ch-sound-hint__bars">
                <span />
                <span />
                <span />
                <span />
              </span>
              <span className="ch-sound-hint__text">
                {soundPlaying ? "Sound on: the roastery" : "Best with sound on"}
              </span>
              {soundPlaying ? null : (
                <svg
                  aria-hidden="true"
                  className="ch-sound-hint__arrow"
                  fill="none"
                  viewBox="0 0 16 16"
                >
                  <path
                    d="M12 4 4 12M4 6v6h6"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="1.3"
                  />
                </svg>
              )}
            </p>
            <ScrollCue className="ch-f01__cue" target="f02" />
            <p className="ch-f01__aside t-label">From the roast to the regular</p>
          </div>
        </div>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ */
/* Frame 02: green beans fall into the roaster                         */

const ORIGINS = ["Tanzania.", "Guatemala.", "Brazil."];

function BeansFall() {
  const ref = useRef<HTMLDivElement>(null);

  useScrollScene(ref, ({ el, gsap, reduced }) => {
    if (reduced) return;
    const frame = el.closest("section")!;
    const items = el.querySelectorAll<HTMLElement>(".ch-origin");
    const caption = el.querySelector(".ch-f02__caption");

    // The three origins arrive one at a time across the approach and the pin.
    const tl = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: { trigger: frame, start: "top 55%", end: "bottom bottom", scrub: true },
    });
    items.forEach((item, i) => {
      const at = 0.06 + i * 0.24;
      tl.fromTo(
        item,
        { opacity: 0, y: 46, filter: "blur(12px)" },
        { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.16, ease: "power2.out" },
        at,
      );
      // The previous origin steps back while the next one arrives.
      if (i < items.length - 1) tl.to(item, { opacity: 0.38, duration: 0.1 }, at + 0.24);
    });
    tl.to(items, { opacity: 1, duration: 0.08 }, 0.86);
    tl.fromTo(caption, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.1 }, 0.82);
    tl.to({}, { duration: 0.06 }, 0.94);

    // Exit: the camera pushes into the hopper; the copy lifts away first.
    gsap.to(el, {
      y: () => -0.16 * window.innerHeight,
      opacity: 0,
      filter: "blur(8px)",
      ease: "none",
      scrollTrigger: {
        trigger: frame,
        start: "bottom bottom",
        end: "bottom 55%",
        scrub: true,
        invalidateOnRefresh: true,
      },
    });
  });

  return (
    <Frame className="ch-frame ch-f02" id="f02" stageClassName="ch-stage ch-f02__stage">
      <div className="ch-f02__col" ref={ref}>
        <ol className="ch-origins" aria-label="Tanzania. Guatemala. Brazil.">
          {ORIGINS.map((name, i) => (
            <li className="ch-origin" key={name}>
              <span aria-hidden="true" className="ch-origin__n t-num">
                0{i + 1}
              </span>
              <span className="ch-origin__name">{name}</span>
            </li>
          ))}
        </ol>
        <p className="ch-f02__caption">
          Green coffee from three origins, blended into one House Blend.
        </p>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ */
/* Frame 03: the roast changes colour                                  */

function Roast() {
  const ref = useRef<HTMLDivElement>(null);

  // The page background roasts with the beans: sea green at the start of f03,
  // roasted brown as the temperature climbs, back to sea green when scrolling up.
  // Written to the brand variable on <html>, so the page, scrims and film stage
  // all follow. Runs under reduced motion too (it is colour, not movement).
  useEffect(() => {
    const frame = ref.current?.closest("section");
    if (!frame) return;
    const { ScrollTrigger } = ensureGsap();
    const root = document.documentElement;
    const bg = [0, 0, 0];
    const bg2 = [0, 0, 0];
    let last = "";
    const apply = (p: number) => {
      roastBackground(p, bg);
      const key = bg.join(",");
      if (key === last) return;
      last = key;
      roastBackground2(p, bg2);
      root.style.setProperty("--plato-roast", `rgb(${bg[0]} ${bg[1]} ${bg[2]})`);
      root.style.setProperty("--plato-roast-2", `rgb(${bg2[0]} ${bg2[1]} ${bg2[2]})`);
    };
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const st = ScrollTrigger.create({
      trigger: frame,
      start: reduced ? "top 60%" : "top top",
      end: reduced ? "bottom 40%" : "bottom bottom",
      onUpdate: (self) => apply(self.progress),
      onRefresh: (self) => apply(self.progress),
    });
    apply(st.progress);
    return () => {
      st.kill();
      root.style.removeProperty("--plato-roast");
      root.style.removeProperty("--plato-roast-2");
    };
  }, []);

  useScrollScene(ref, ({ el, gsap, ScrollTrigger, reduced, isMobile }) => {
    if (reduced) return;
    const frame = el.closest("section")!;
    const temp = el.querySelector<HTMLElement>("[data-temp]");
    const stageName = el.querySelector<HTMLElement>("[data-stage-name]");
    const rows = Array.from(el.querySelectorAll<HTMLElement>(".ch-stage-row"));
    const fills = rows.map((r) => r.querySelector<HTMLElement>(".ch-stage-row__fill"));
    const meter = el.querySelector<HTMLElement>(".ch-roast__meter-fill");
    let lastP = story.progress.f03;
    let armed = lastP < FIRST_CRACK_AT;
    let lastStage = -1;
    let lastColour = "";
    let crackTimer = 0;

    const update = () => {
      const p = story.progress.f03;
      setText(temp, String(Math.round(roastTemperature(p))));

      let idx = 0;
      ROAST_STAGES.forEach((s, i) => {
        if (p >= s.from) idx = i;
        const local = range(p, s.from, s.to);
        const fill = fills[i];
        if (fill) fill.style.transform = `scaleX(${local.toFixed(4)})`;
      });
      if (idx !== lastStage) {
        lastStage = idx;
        rows.forEach(
          (row, i) => (row.dataset.state = i < idx ? "done" : i === idx ? "active" : "next"),
        );
        setText(stageName, ROAST_STAGES[idx].label);
      }
      if (meter) meter.style.transform = `scaleY(${p.toFixed(4)})`;

      const colour = linearToCss(roastColor(p));
      if (colour !== lastColour) {
        lastColour = colour;
        el.style.setProperty("--ch-roast", colour);
      }

      // First crack: emit once going forward, re-arm when scrolled back above.
      if (armed && lastP < FIRST_CRACK_AT && p >= FIRST_CRACK_AT) {
        armed = false;
        emitStoryEvent("first-crack", { progress: p });
        el.dataset.crack = "";
        window.clearTimeout(crackTimer);
        crackTimer = window.setTimeout(() => delete el.dataset.crack, 1100);
      } else if (!armed && p < FIRST_CRACK_AT - 0.015) {
        armed = true;
      }
      lastP = p;
    };

    const stopTick = tickWhileNear(ScrollTrigger, gsap, frame, update, "40%");

    // Copy arrives with the frame, and leaves before the cut to the tray.
    const parts = el.querySelectorAll(".ch-f03__title, .ch-roast__body");
    gsap.fromTo(
      parts,
      { opacity: 0, y: isMobile ? 30 : 48, filter: "blur(10px)" },
      {
        opacity: 1,
        y: 0,
        filter: "blur(0px)",
        stagger: 0.12,
        ease: "power2.out",
        scrollTrigger: { trigger: frame, start: "top 70%", end: "top 5%", scrub: true },
      },
    );
    gsap.to(el, {
      y: () => -0.16 * window.innerHeight,
      opacity: 0,
      filter: "blur(8px)",
      ease: "none",
      scrollTrigger: {
        trigger: frame,
        start: "bottom bottom",
        end: "bottom 55%",
        scrub: true,
        invalidateOnRefresh: true,
      },
    });

    return () => {
      stopTick();
      window.clearTimeout(crackTimer);
      delete el.dataset.crack;
    };
  });

  return (
    <Frame className="ch-frame ch-f03" id="f03" stageClassName="ch-stage ch-f03__stage">
      <div className="ch-f03__inner" ref={ref}>
        <div className="ch-f03__title">
          <h2 className="ch-f03__h">The roast changes colour.</h2>
        </div>

        <div className="ch-roast">
          <div className="ch-roast__body">
            <div className="ch-roast__readout">
              <p className="ch-roast__temp" aria-hidden="true">
                <span className="t-num" data-temp>
                  96
                </span>
                <span className="ch-roast__unit">°C</span>
              </p>
              <p className="ch-roast__range t-num">96°C to a 208°C drop</p>
              <div className="ch-roast__meta">
                <span aria-hidden="true" className="ch-roast__swatch" />
                <span className="t-label">
                  Bean temperature
                  <span className="ch-roast__now" aria-hidden="true">
                    {" "}
                    · <span data-stage-name>Drying</span>
                  </span>
                </span>
              </div>
            </div>
            <ol className="ch-stages" aria-label="Roast stages">
              {ROAST_STAGES.map((s, i) => (
                <li className="ch-stage-row" data-state={i === 0 ? "active" : "next"} key={s.id}>
                  <span className="ch-stage-row__n t-num" aria-hidden="true">
                    0{i + 1}
                  </span>
                  <span className="ch-stage-row__body">
                    <span className="ch-stage-row__label">{s.label}</span>
                    <span className="ch-stage-row__note">{s.note}</span>
                  </span>
                  <span aria-hidden="true" className="ch-stage-row__bar">
                    <span className="ch-stage-row__fill" />
                  </span>
                </li>
              ))}
            </ol>
            <span aria-hidden="true" className="ch-roast__meter">
              <span className="ch-roast__meter-fill" />
            </span>
          </div>
        </div>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ */
/* Frame 04: first crack and the cooling tray                          */

/** The Blank roastery mark (from the client's Figma), letter by letter: each letter's
 * outline, its place in the final diamond, and its column in the "B L A N K" row the
 * animation starts from. L, A and N appear twice; one copy of each rises, one drops. */
const BLANK_ROW_Y = 136.55;
const BLANK_LETTERS: { d: string; x: number; y: number; col: number }[] = [
  { col: 0, x: 0, y: 136.55, d: "M0 34.86V0h12.32c6.36 0 10.01 3.31 10.01 9.07 0 2.75-1.42 5.33-3.66 6.71 3.38 1.55 5.38 4.74 5.38 8.63 0 6.45-4.19 10.45-10.94 10.45H0Zm12.46-4.57c4.48 0 6.66-1.92 6.66-5.88s-2.18-5.83-6.66-5.83H4.77v11.7h7.69Zm-.24-16.27c3.3 0 5.19-1.71 5.19-4.69S15.57 4.58 12.22 4.58H4.77v9.44h7.45Z" },
  { col: 1, x: 61.79, y: 68.28, d: "M0 34.85V0h4.77v30.28h17.55v4.57H0Z" },
  { col: 1, x: 61.79, y: 204.83, d: "M0 34.86V0h4.77v30.29h17.55v4.57H0Z" },
  { col: 2, x: 116.07, y: 0, d: "M24.3 34.86 21.2 25.67H8.05l-3.1 9.19H0L12.4 0h4.44l12.4 34.86H24.3Zm-4.68-13.77-5-14.58-5 14.58h10Z" },
  { col: 2, x: 116.07, y: 273.11, d: "M24.3 34.86 21.2 25.67H8.05l-3.1 9.19H0L12.4 0h4.44l12.4 34.86H24.3Zm-4.68-13.76-5-14.58-5 14.58h10Z" },
  { col: 3, x: 178.7, y: 68.28, d: "M18.82 34.85 4.77 8.95v25.9H0V0h5.07l14.05 25.9V0h4.77v34.85h-5.07Z" },
  { col: 3, x: 178.7, y: 204.83, d: "M18.82 34.86 4.77 8.96v25.9H0V0h5.07l14.05 25.89V0h4.77v34.86h-5.07Z" },
  { col: 4, x: 240, y: 136.55, d: "M18.85 34.86 4.77 17.99v16.87H0V0h4.77v13.48L17.63 0h6.27L8.83 15.72l16.11 19.14h-6.09Z" },
];

function BlankLogo() {
  return (
    <svg aria-label="Blank" className="ch-blank" role="img" viewBox="0 0 265 308" fill="currentColor">
      {BLANK_LETTERS.map((l, i) => (
        <g className="ch-blank__l" data-col={l.col} data-dy={(BLANK_ROW_Y - l.y).toFixed(2)} key={i}>
          <path d={l.d} transform={`translate(${l.x} ${l.y})`} />
        </g>
      ))}
    </svg>
  );
}

function CoolingTray() {
  const ref = useRef<HTMLDivElement>(null);

  // A darker ground for the tray: the page dips toward near-black as f04 arrives
  // and eases back to the roasted brown of "one taste" (f05) as it hands over.
  // Colour, not movement, so it runs under reduced motion too.
  useEffect(() => {
    const tray = ref.current?.closest("section");
    if (!tray) return;
    const root = document.documentElement;
    const shade = [0, 0, 0];
    const shade2 = [0, 0, 0];
    let lastStep = -1;
    const ease = (t: number) => t * t * (3 - 2 * t);
    const dip = (q: number) => {
      const d = ease(range(q, 0, 0.35)) * (1 - ease(range(q, 0.55, 1)));
      const step = Math.round(d * 400);
      if (step === lastStep) return;
      lastStep = step;
      story.trayDark = d;
      roastBackground(1, shade);
      roastBackground2(1, shade2);
      root.style.setProperty("--plato-roast", `rgb(${shade[0]} ${shade[1]} ${shade[2]})`);
      root.style.setProperty("--plato-roast-2", `rgb(${shade2[0]} ${shade2[1]} ${shade2[2]})`);
    };
    // Read from the frame's live position (not cached trigger offsets, which go
    // stale while the page above is still settling): 0 as its top reaches 85% of
    // the viewport, 1 as its bottom leaves the top, which is where f05 pins.
    let raf = 0;
    const read = () => {
      raf = 0;
      const r = tray.getBoundingClientRect();
      const lead = 0.85 * window.innerHeight;
      dip(Math.min(1, Math.max(0, (lead - r.top) / (r.height + lead))));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    read();
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      story.trayDark = 0;
    };
  }, []);

  useScrollScene(ref, ({ el, gsap, ScrollTrigger, reduced }) => {
    if (reduced) return;
    const frame = el.closest("section")!;
    // The headline slides in from the left as the frame pins.
    const stopReveal = revealOn(ScrollTrigger, [el], frame, "top 18%");
    gsap.to(el, {
      y: () => -0.16 * window.innerHeight,
      opacity: 0,
      filter: "blur(8px)",
      ease: "none",
      scrollTrigger: {
        trigger: frame,
        start: "bottom bottom",
        end: "bottom 55%",
        scrub: true,
        invalidateOnRefresh: true,
      },
    });

    // The Blank mark, scrubbed with the scroll: B L A N K fades in left to right on
    // one row, then the doubled L, A and N part, one copy up and one down, into the diamond.
    const letters = Array.from(el.querySelectorAll<SVGGElement>(".ch-blank__l")).map((g) => ({
      g,
      col: Number(g.dataset.col),
      dy: Number(g.dataset.dy),
    }));
    const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const draw = (q: number) => {
      const split = inOut(range(q, 0.58, 0.95));
      for (const l of letters) {
        const a = range(q, 0.04 + l.col * 0.07, 0.24 + l.col * 0.07);
        l.g.style.opacity = (a * a * (3 - 2 * a)).toFixed(3);
        l.g.style.transform = `translate(0px, ${(l.dy * (1 - split)).toFixed(2)}px)`;
      }
    };
    const logo = ScrollTrigger.create({
      trigger: frame,
      start: "top 75%",
      end: "top -20%",
      onUpdate: (self) => draw(self.progress),
      onRefresh: (self) => draw(self.progress),
    });
    draw(logo.progress);

    return () => {
      stopReveal();
      logo.kill();
      for (const l of letters) {
        l.g.style.removeProperty("opacity");
        l.g.style.removeProperty("transform");
      }
    };
  });

  return (
    <Frame className="ch-frame ch-f04" id="f04" stageClassName="ch-stage ch-f04__stage">
      <div className="ch-f04__copy" ref={ref}>
        <BlankLogo />
        <div className="ch-f04__text">
          <h2 className="t-statement ch-f04__h">
            <span className="ch-f04__line" style={{ "--i": 0 } as CSSProperties}>
              <span className="ch-f04__in">Roasted by our </span>
            </span>
            <span className="ch-f04__line" style={{ "--i": 1 } as CSSProperties}>
              <span className="ch-f04__in">own roastery.</span>
            </span>
          </h2>
          <p className="ch-f04__detail">
            <span className="ch-f04__line" style={{ "--i": 2 } as CSSProperties}>
              <span className="ch-f04__in">
                <span className="ch-f04__rule" aria-hidden="true" />
                Medium roast. 100% Arabica.
              </span>
            </span>
          </p>
        </div>
      </div>
    </Frame>
  );
}
