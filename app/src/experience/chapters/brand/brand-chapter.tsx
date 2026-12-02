// Chapter three: the brand (frames 10 to 12). The cups (WebGL) and their size
// labels, the same store with a local twist (pinned horizontal gallery with a
// fixed counter band), and the House Blend to take home.
import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";

import { Mic, Pause, Play } from "lucide-react";

import { ambient } from "@/components/site/chrome/audio";
import { GhostHeadline } from "@/components/site/text/reveal";
import { PlatoSymbol, Wordmark } from "@/components/site/wordmark";
import { Frame } from "@/experience/frame";
import { CUP_ROW_SLIDE_VW, cupRowSlide } from "@/experience/gl/modules/brand/choreo";
import { story } from "@/experience/story";
import { cart } from "@/lib/cart";
import { productByHandle } from "@/lib/catalog";
import { BRANCHES, LOCAL_STORES, STORE_COUNT } from "@/lib/site";

import { ArrowGlyph, BeanGlyph, ChapterLabel, ChLink } from "../shared/parts";
import {
  easeInOutCubic,
  playOn,
  range,
  revealOn,
  tickWhileNear,
  useScrollScene,
} from "../shared/motion";
import "./brand.css";

export function BrandChapter() {
  return (
    <div className="ch-chapter ch-brand" data-chapter="brand" id="brand">
      <Interview />
      <CupFamily />
      <Stores />
      <TakeHome />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Frame 10a: humble beginnings (the interview banner)                 */

const INTERVIEW = {
  url: "https://www.youtube.com/watch?v=w31UR7ia-1Y",
  video: "/assets/interview/interview.mp4",
  videoMobile: "/assets/interview/interview-mobile.mp4",
  cover: "/assets/interview/interview-cover.webp",
  coverMobile: "/assets/interview/interview-cover-mobile.webp",
};
/** Seconds the cover holds once the banner is in view, before the film takes over. */
const COVER_HOLD = 3000;
const FADE_IN = 900;
const FADE_OUT = 450;

function Interview() {
  const ref = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [sound, setSound] = useState(false);
  const [paused, setPaused] = useState(false);
  const soundRef = useRef(false);
  const playingRef = useRef(false);
  /** The visitor pressed pause: nothing restarts the film until they press play. */
  const userPausedRef = useRef(false);
  /** Reduced motion: the film never starts or restarts on its own. */
  const reducedRef = useRef(false);
  const fadeTimer = useRef(0);

  // Volume ramps by hand on a timer (animation frames stop in a background tab;
  // iOS ignores volume and simply unmutes/mutes).
  const fadeVolume = (to: number, ms: number, done?: () => void) => {
    const v = videoRef.current;
    if (!v) return;
    window.clearInterval(fadeTimer.current);
    const from = v.volume;
    const t0 = performance.now();
    const step = () => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      v.volume = from + (to - from) * k * k * (3 - 2 * k);
      if (k >= 1) {
        window.clearInterval(fadeTimer.current);
        done?.();
      }
    };
    fadeTimer.current = window.setInterval(step, 25);
    step();
  };

  /** May the film (re)start by itself here? Not once paused by hand, nor under reduced motion unless sound is on. */
  const mayAutoplay = () => !userPausedRef.current && (!reducedRef.current || soundRef.current);

  const reveal = () => {
    const v = videoRef.current;
    if (!v || playingRef.current || document.hidden) return;
    playingRef.current = true;
    v.currentTime = 0;
    void v.play().then(
      () => setPlaying(true),
      () => {
        playingRef.current = false;
      },
    );
  };

  const soundOff = (fast = false) => {
    const v = videoRef.current;
    if (!soundRef.current || !v) return;
    soundRef.current = false;
    setSound(false);
    ambient().duck(false);
    fadeVolume(0, fast ? 200 : FADE_OUT, () => {
      if (soundRef.current) return;
      v.muted = true;
      // Reduced motion: the film only ran because they asked to hear it.
      if (reducedRef.current) v.pause();
    });
  };

  const soundOn = () => {
    const v = videoRef.current;
    if (!v) return;
    soundRef.current = true;
    userPausedRef.current = false;
    setSound(true);
    setPaused(false);
    ambient().duck(true);
    v.volume = 0;
    v.muted = false;
    if (!playingRef.current) reveal();
    else if (v.paused) void v.play().catch(() => undefined);
    fadeVolume(1, FADE_IN);
  };

  const togglePause = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      userPausedRef.current = false;
      setPaused(false);
      void v.play().catch(() => undefined);
    } else {
      userPausedRef.current = true;
      setPaused(true);
      soundOff(true);
      v.pause();
    }
  };

  // Load as the banner approaches; after it has been in view for COVER_HOLD the
  // cover fades and the film plays (muted, looping). Leaving mutes it; out of
  // sight it pauses. Reduced motion: no autoplay, the click plays it with sound.
  useEffect(() => {
    const el = ref.current;
    const v = videoRef.current;
    const card = el?.querySelector<HTMLElement>(".ch-iv");
    if (!el || !v || !card) return;
    reducedRef.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mobile = window.matchMedia("(max-width: 819px)").matches;
    let timer = 0;
    /** The card's last visible share, so a returning tab knows what to do. */
    let ratio = 0;
    const holdCover = () => {
      if (playingRef.current || reducedRef.current || timer || document.hidden) return;
      timer = window.setTimeout(() => {
        timer = 0;
        reveal();
      }, COVER_HOLD);
    };
    const stopHold = () => {
      window.clearTimeout(timer);
      timer = 0;
    };

    const load = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting || v.src) return;
        v.src = mobile ? INTERVIEW.videoMobile : INTERVIEW.video;
        v.preload = "auto";
        v.load();
        load.disconnect();
      },
      { rootMargin: "150% 0px" },
    );
    load.observe(card);

    const watch = new IntersectionObserver(
      ([e]) => {
        const r = e.intersectionRatio;
        ratio = r;
        if (r >= 0.85) {
          if (!playingRef.current) holdCover();
          else if (v.paused && mayAutoplay()) void v.play().catch(() => undefined);
        } else {
          stopHold();
          if (r < 0.5) soundOff(true);
          if (r === 0 && !v.paused) v.pause();
        }
      },
      { threshold: [0, 0.5, 0.85] },
    );
    watch.observe(card);

    const onVisibility = () => {
      if (document.hidden) {
        stopHold();
        soundOff(true);
        v.pause();
      } else if (!playingRef.current) {
        if (ratio >= 0.85) holdCover();
      } else if (ratio >= 0.5 && v.paused && mayAutoplay()) {
        void v.play().catch(() => undefined);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stopHold();
      load.disconnect();
      watch.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearInterval(fadeTimer.current);
      if (soundRef.current) ambient().duck(false);
      soundRef.current = false;
    };
    // The handlers only touch refs and stable setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Motion: the card opens from a small rounded window to the full frame as the
  // section scrolls in, the picture settles inside it, the copy rises line by line.
  useScrollScene(ref, ({ el, gsap, ScrollTrigger, reduced }) => {
    if (reduced) return;
    const frame = el.closest("section")!;
    const mask = el.querySelector<HTMLElement>(".ch-iv__mask");
    const media = el.querySelector<HTMLElement>(".ch-iv__media");
    const card = el.querySelector<HTMLElement>(".ch-iv");
    const label = el.querySelector(".ch-label");
    const copy = el.querySelector(".ch-iv__copy");
    const stopReveal = revealOn(ScrollTrigger, [label, copy], frame, "top 12%");

    const open = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: { trigger: frame, start: "top bottom", end: "top top", scrub: 0.6 },
    });
    open
      .fromTo(
        mask,
        { clipPath: "inset(16% 22% 16% 22% round 28px)" },
        { clipPath: "inset(0% 0% 0% 0% round 0px)", ease: "power2.inOut" },
        0,
      )
      .fromTo(media, { scale: 1.32 }, { scale: 1.06 }, 0)
      .fromTo(card, { y: () => 0.1 * window.innerHeight }, { y: 0 }, 0)
      // The frame's shadow arrives as the mask reaches the full frame.
      .fromTo(card, { "--iv-shadow": 0 }, { "--iv-shadow": 1, duration: 0.25 }, 0.75);

    // While pinned the picture keeps drifting in; on the way out the card eases back.
    const hold = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: { trigger: frame, start: "top top", end: "bottom top", scrub: 0.6 },
    });
    hold
      .fromTo(media, { scale: 1.06 }, { scale: 1, duration: 0.45, immediateRender: false }, 0)
      .to(card, { scale: 0.94, y: () => -0.06 * window.innerHeight, duration: 0.55 }, 0.45);

    return () => {
      stopReveal();
      open.scrollTrigger?.kill();
      open.kill();
      hold.scrollTrigger?.kill();
      hold.kill();
      for (const n of [mask, media, card]) n?.removeAttribute("style");
    };
  });

  return (
    <Frame className="ch-frame ch-f10a" id="f10a" stageClassName="ch-stage ch-f10a__stage">
      <div className="ch-f10a__inner" ref={ref}>
        <ChapterLabel chapter="brand" className="ch-f10a__label" />
        <div className="ch-iv" data-playing={playing ? "" : undefined} data-sound={sound ? "" : undefined}>
          <div className="ch-iv__mask">
            <div className="ch-iv__media">
              <video
                aria-hidden="true"
                className="ch-iv__video"
                loop
                muted
                playsInline
                preload="none"
                ref={videoRef}
                tabIndex={-1}
              />
              <img
                alt="Stephan Bredell, CEO and co-founder of Platō Coffee"
                className="ch-iv__cover"
                decoding="async"
                height={1300}
                loading="lazy"
                sizes="(max-width: 819px) 100vw, 92vw"
                src={INTERVIEW.cover}
                srcSet={`${INTERVIEW.coverMobile} 1280w, ${INTERVIEW.cover} 2567w`}
                width={2567}
              />
              <div aria-hidden="true" className="ch-iv__shade" />
            </div>
            <button
              aria-label="Interview sound"
              aria-pressed={sound}
              className="ch-iv__hit"
              onClick={() => (sound ? soundOff() : soundOn())}
              type="button"
            />
            <div className="ch-iv__controls">
              <button
                aria-label={paused ? "Play the interview film" : "Pause the interview film"}
                className="ch-iv__pause"
                onClick={togglePause}
                tabIndex={playing ? 0 : -1}
                type="button"
              >
                {paused ? (
                  <Play aria-hidden="true" size={14} strokeWidth={1.8} />
                ) : (
                  <Pause aria-hidden="true" size={14} strokeWidth={1.8} />
                )}
              </button>
              <span aria-hidden="true" className="ch-iv__sound">
                <span className="ch-iv__bars">
                  <span />
                  <span />
                  <span />
                  <span />
                </span>
                <span className="ch-iv__sound-text">{sound ? "Sound on" : "Tap for sound"}</span>
              </span>
            </div>
            <div className="ch-iv__copy">
              <h2 className="ch-iv__h">
                <span className="ch-iv__line" style={{ "--i": 0 } as CSSProperties}>
                  <span className="ch-iv__in">Humble beginnings.</span>
                </span>
              </h2>
              <p className="ch-iv__body">
                <span className="ch-iv__line" style={{ "--i": 1 } as CSSProperties}>
                  <span className="ch-iv__in">
                    The Inside Show sits with Stephan Bredell is the CEO and Co-founder of Platō Coffee. What began
                    in 2019 as a container café has blossomed into 150+ locations.
                  </span>
                </span>
              </p>
              <span className="ch-iv__line ch-iv__line--cta" style={{ "--i": 2 } as CSSProperties}>
                <a className="ch-iv__cta ch-iv__in" href={INTERVIEW.url} rel="noopener noreferrer" target="_blank">
                  Watch the full interview
                  <Mic aria-hidden="true" size={18} strokeWidth={1.6} />
                </a>
              </span>
            </div>
          </div>
        </div>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ */
/* Frame 10: the cup family                                            */

const CUPS = [
  { size: "Small", name: "Aristotle", tone: "pink", x: 30, mx: 22, anchor: "cup-s" },
  { size: "Medium", name: "Platō", tone: "sage", x: 50, mx: 50, anchor: "cup-m" },
  { size: "Large", name: "Socrates", tone: "green", x: 70, mx: 78, anchor: "cup-l" },
] as const;

function CupFamily() {
  const ref = useRef<HTMLDivElement>(null);

  useScrollScene(ref, ({ el, gsap, ScrollTrigger, reduced }) => {
    if (reduced) return;
    const frame = el.closest("section")!;
    const list = el.querySelector(".ch-cups");
    const label = el.querySelector(".ch-label");
    const mark = el.querySelector(".ch-f10__mark");
    // The wordmark letters rise with the cups' 80ms stagger; the labels land after their cups.
    const stop = revealOn(ScrollTrigger, [label, list, mark], frame, "top 30%");

    // Exit: the headline lifts away.
    const tl = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: { trigger: frame, start: "top top", end: "bottom bottom", scrub: true },
    });
    tl.to({}, { duration: 0.6 });
    tl.to(
      el.querySelector(".ch-f10__head"),
      { y: () => -0.1 * window.innerHeight, opacity: 0, duration: 0.3 },
      0.7,
    );

    // The labels ride the WebGL cup row's own exit curve (the same pure function
    // the 3D layer uses), so each name leaves the screen with its cup. The moving
    // part is an inner span; the li keeps its place for the GL anchor measure.
    const slides = Array.from(el.querySelectorAll<HTMLElement>(".ch-cup__slide"));
    const slide = () => {
      const vh = window.innerHeight || 1;
      const r = frame.getBoundingClientRect();
      const t = cupRowSlide(-r.top / vh, Math.max(0, r.height / vh - 1));
      const x = t * CUP_ROW_SLIDE_VW * window.innerWidth;
      const v = x > 0.5 ? `translate3d(${(-x).toFixed(1)}px, 0, 0)` : "";
      for (const s of slides) s.style.transform = v;
    };
    const stopSlide = tickWhileNear(ScrollTrigger, gsap, frame, slide, "20%");
    return () => {
      stop();
      stopSlide();
      for (const s of slides) s.style.transform = "";
    };
  });

  return (
    <Frame className="ch-frame ch-f10" id="f10" stageClassName="ch-stage ch-f10__stage">
      <div className="ch-f10__inner" ref={ref}>
        <div className="ch-f10__head">
          <GhostHeadline className="t-statement ch-f10__h">
            A different colour for every size.
          </GhostHeadline>
          <Wordmark className="ch-f10__mark" letterClassName="ch-f10__letter" title="" />
        </div>
        <ul className="ch-cups" aria-label="Cup sizes">
          {CUPS.map((cup, i) => (
            <li
              className="ch-cup"
              data-gl-anchor={cup.anchor}
              data-tone={cup.tone}
              key={cup.name}
              style={{ "--x": `${cup.x}%`, "--mx": `${cup.mx}%`, "--i": i } as CSSProperties}
            >
              <span className="ch-cup__slide">
                <span className="ch-cup__in">
                  <span aria-hidden="true" className="ch-cup__dot" />
                  <span className="ch-cup__size t-label">{cup.size}</span>
                  <span className="ch-cup__name">{cup.name}</span>
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ */
/* Frame 11: same store, local twist                                   */

/** The opening panel: Café #1 in Irene, where it started, told in four photographs. */
const IRENE = BRANCHES.find((b) => b.name === "Irene");
const INTRO = {
  cafe: IRENE?.cafe ?? 1,
  since: IRENE?.opened.split(" ").at(-1) ?? "2019",
  title: "How it all started",
  line: "Centurion: Irene",
  label: "Our first Platō",
  photos: [
    { src: "/assets/stores/irene-main.jpg", width: 1726, height: 1124, alt: "The first Platō: a timber container café on the lawn in Irene" },
    { src: "/assets/stores/irene-menu.jpg", width: 1044, height: 680, alt: "The menu board inside the first Platō" },
    { src: "/assets/stores/irene-bar.jpg", width: 658, height: 428, alt: "Grinders and cups behind the counter" },
    { src: "/assets/stores/irene-kiosk.jpg", width: 370, height: 428, alt: "The container café from the side" },
  ],
};
/** Decorative stops on the intro band's route (only the first is named). */
const INTRO_STOPS = 5;

/** The stores that follow the intro, in café-number order. */
const STORES = LOCAL_STORES.filter((s) => s.name !== "Irene")
  .map((s) => {
    const branch = BRANCHES.find((b) => b.name === s.name);
    return { ...s, cafe: branch?.cafe, since: branch?.opened.split(" ").at(-1) };
  })
  .sort((a, b) => (a.cafe ?? Infinity) - (b.cafe ?? Infinity));
const N = STORES.length;
const pad = (n: number) => String(n).padStart(2, "0");

function Stores() {
  const ref = useRef<HTMLDivElement>(null);
  const [titleIn, setTitleIn] = useState(false);

  useScrollScene(ref, ({ el, gsap, ScrollTrigger, reduced, isMobile }) => {
    const frame = el.closest("section")!;
    // The statement resolves from its ghost as the frame arrives (every layout).
    const stopTitle = reduced ? () => {} : playOn(ScrollTrigger, frame, "top 60%", setTitleIn);
    const track = el.querySelector<HTMLElement>(".ch-track")!;
    const scroller = el.querySelector<HTMLElement>(".ch-track-wrap")!;
    const panels = Array.from(el.querySelectorAll<HTMLElement>(".ch-panel:not(.ch-panel--intro)"));
    const intro = el.querySelector<HTMLElement>(".ch-panel--intro");
    const mainBand = el.querySelector<HTMLElement>(".ch-band--main")!;
    const introBand = el.querySelector<HTMLElement>(".ch-band--intro");
    const shelf = el.querySelector<HTMLElement>(".ch-shelf")!;
    const shelfZoom = el.querySelector<HTMLElement>(".ch-shelf__zoom");
    const route = mainBand.querySelector<HTMLElement>(".ch-route__line")!;
    const pin = mainBand.querySelector<HTMLElement>(".ch-route__pin")!;
    const ticks = Array.from(mainBand.querySelectorAll<HTMLElement>(".ch-route__tick"));
    const fadeable = Array.from(el.querySelectorAll<HTMLElement>(".ch-f11__head, .ch-band"));
    const images = panels.map((p) => p.querySelector<HTMLElement>(".ch-panel__img"));
    let active = -1;

    const setActive = (i: number) => {
      const idx = Math.max(0, Math.min(N - 1, i));
      if (idx === active) return;
      active = idx;
      el.style.setProperty("--ch-i", String(idx));
      ticks.forEach((t, k) => (k === idx ? (t.dataset.active = "") : delete t.dataset.active));
      panels.forEach((p, k) => (k === idx ? (p.dataset.active = "") : delete p.dataset.active));
    };

    // Mobile and reduced motion: a native sideways row with snap points; the row
    // is a real scroller here, so it takes keyboard focus.
    if (isMobile || reduced) {
      scroller.tabIndex = 0;
      let raf = 0;
      const read = () => {
        raf = 0;
        const centre = scroller.scrollLeft + scroller.clientWidth / 2;
        const centres = panels.map((p) => p.offsetLeft + p.offsetWidth / 2);
        let best = 0;
        let bestD = Infinity;
        centres.forEach((c, i) => {
          const d = Math.abs(c - centre);
          if (d < bestD) {
            bestD = d;
            best = i;
          }
        });
        setActive(best);
        // While the Café #1 card is the one in view, its own band stands in for the store band.
        const introD = intro ? Math.abs(intro.offsetLeft + intro.offsetWidth / 2 - centre) : Infinity;
        if (introD < bestD) el.dataset.intro = "";
        else delete el.dataset.intro;
        // The pin rides the route between store ticks, in step with the swipe.
        const u = Math.max(
          0,
          Math.min(1, (centre - centres[0]) / Math.max(1, centres[N - 1] - centres[0])),
        );
        pin.style.transform = `translate3d(${(u * route.clientWidth).toFixed(1)}px, 0, 0)`;
      };
      const onScroll = () => {
        if (!raf) raf = requestAnimationFrame(read);
      };
      scroller.addEventListener("scroll", onScroll, { passive: true });
      window.addEventListener("resize", onScroll);
      read();
      return () => {
        stopTitle();
        cancelAnimationFrame(raf);
        scroller.removeEventListener("scroll", onScroll);
        window.removeEventListener("resize", onScroll);
        scroller.removeAttribute("tabindex");
        delete el.dataset.intro;
        pin.style.removeProperty("transform");
      };
    }

    // Desktop: vertical scroll drives the row sideways behind a fixed counter band.
    let centres: number[] = [];
    let maxX = 0;
    let first = 0;
    let last = 1;
    let routeW = 0;
    /** The intro panel's right edge at rest: its band ends there, and the store band picks up. */
    let introRight = 0;
    const measure = () => {
      const vw = window.innerWidth;
      introRight = intro ? intro.offsetLeft + intro.offsetWidth : 0;
      if (introBand) introBand.style.width = `${introRight}px`;
      centres = panels.map((p) => p.offsetLeft + p.offsetWidth / 2);
      maxX = Math.max(0, shelf.offsetLeft + shelf.offsetWidth / 2 - vw / 2);
      first = centres[0] ?? 0;
      last = centres[N - 1] ?? 1;
      routeW = route.clientWidth;
    };
    measure();
    ScrollTrigger.addEventListener("refreshInit", measure);

    const update = () => {
      const p = story.progress.f11;
      const vw = window.innerWidth;
      const t = easeInOutCubic(range(p, 0.02, 0.82)) * 0.15 + range(p, 0.02, 0.82) * 0.85;
      const x = -maxX * t;
      track.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`;
      // The intro band rides with its panel; the store band follows it in, then
      // holds on screen while the stores pass behind it.
      if (introBand) introBand.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`;
      mainBand.style.transform = `translate3d(${Math.max(0, introRight + x).toFixed(2)}px, 0, 0)`;
      const cx = vw / 2 - x;
      let best = 0;
      let bestD = Infinity;
      centres.forEach((c, i) => {
        const dx = c - cx;
        const d = Math.abs(dx);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
        // The photograph drifts slower than its panel: depth inside each frame.
        const img = images[i];
        if (img && d < vw * 1.5)
          img.style.transform = `translate3d(${(-dx * 0.14).toFixed(2)}px, 0, 0) scale(1.16)`;
      });
      setActive(best);
      const u = Math.max(0, Math.min(1, (cx - first) / Math.max(1, last - first)));
      pin.style.transform = `translate3d(${(u * routeW).toFixed(1)}px, 0, 0)`;
      // The last panel zooms into the shelf of bags: the hand-off to frame 12.
      const fade = 1 - range(p, 0.72, 0.8);
      for (const f of fadeable) f.style.opacity = fade.toFixed(3);
      const z = easeInOutCubic(range(p, 0.84, 1));
      if (shelfZoom) shelfZoom.style.transform = `scale(${(1 + z * 0.9).toFixed(4)})`;
    };
    const stopTick = tickWhileNear(ScrollTrigger, gsap, frame, update, "20%");

    // Title arrives with the frame.
    const head = el.querySelector(".ch-f11__head");
    const stopReveal = revealOn(ScrollTrigger, [head], frame, "top 60%");

    return () => {
      stopTick();
      stopReveal();
      stopTitle();
      ScrollTrigger.removeEventListener("refreshInit", measure);
      track.style.removeProperty("transform");
      pin.style.removeProperty("transform");
      mainBand.style.removeProperty("transform");
      introBand?.style.removeProperty("transform");
      introBand?.style.removeProperty("width");
      shelfZoom?.style.removeProperty("transform");
      for (const f of fadeable) f.style.removeProperty("opacity");
      for (const img of images) img?.style.removeProperty("transform");
    };
  });

  return (
    <Frame className="ch-frame ch-f11" id="f11" stageClassName="ch-stage ch-f11__stage">
      <div
        className="ch-f11__inner"
        ref={ref}
        style={{ "--ch-i": 0, "--ch-n": N } as CSSProperties}
      >
        <header className="ch-f11__head">
          <GhostHeadline className="ch-f11__h" play={titleIn} trigger="manual">
            The same Platō. A little bit local.
          </GhostHeadline>
          <p className="ch-f11__note">
            About {STORE_COUNT} stores share the same white interior. Each one keeps a little of where it is.
          </p>
        </header>

        <div aria-label="Platō stores" className="ch-track-wrap" role="region">
          <ol className="ch-track">
            <li className="ch-panel ch-panel--intro">
              <div className="ch-panel__frame ch-intro">
                {INTRO.photos.map((p, k) => (
                  <img
                    alt={p.alt}
                    className={`ch-intro__img ch-intro__img--${k}`}
                    decoding="async"
                    height={p.height}
                    key={p.src}
                    loading={k === 0 ? "eager" : "lazy"}
                    src={p.src}
                    width={p.width}
                  />
                ))}
              </div>
              <div className="ch-panel__tag">
                <span className="t-num">Café #{pad(INTRO.cafe)}</span>
                <span className="ch-panel__since">Since {INTRO.since}</span>
              </div>
              <p className="ch-panel__caption">
                <span className="ch-panel__name">{INTRO.title}</span>
                <span className="ch-panel__line">{INTRO.line}</span>
              </p>
            </li>
            {STORES.map((s, i) => (
              <li className="ch-panel" key={s.name} style={{ "--i": i } as CSSProperties}>
                <div className="ch-panel__frame">
                  <img
                    alt={`Platō ${s.name}: ${s.line.split(": ")[1] ?? s.line}`}
                    className="ch-panel__img"
                    decoding="async"
                    height={1333}
                    loading="lazy"
                    src={s.image}
                    width={2000}
                  />
                </div>
                <div className="ch-panel__tag">
                  {s.cafe ? <span className="t-num">Café #{s.cafe}</span> : null}
                  {s.since ? <span className="ch-panel__since">Since {s.since}</span> : null}
                </div>
                <p className="ch-panel__caption">
                  <span className="ch-panel__name">{s.name}</span>
                  <span className="ch-panel__line">{s.line}</span>
                </p>
              </li>
            ))}
            <li aria-label="House Blend on the shelf" className="ch-shelf">
              <div className="ch-shelf__zoom">
                <div aria-hidden="true" className="ch-shelf__wall" />
                <p aria-hidden="true" className="ch-shelf__sign">
                  <PlatoSymbol title="" />
                  <span>House Blend</span>
                </p>
                <div className="ch-shelf__bags">
                  <img
                    alt=""
                    className="ch-shelf__bag ch-shelf__bag--sm"
                    decoding="async"
                    height={1800}
                    loading="lazy"
                    src="/assets/brand/house-blend-250g.webp"
                    width={1800}
                  />
                  <img
                    alt=""
                    className="ch-shelf__bag ch-shelf__bag--lg"
                    decoding="async"
                    height={1800}
                    loading="lazy"
                    src="/assets/brand/house-blend-1kg.webp"
                    width={1800}
                  />
                  <img
                    alt=""
                    className="ch-shelf__bag ch-shelf__bag--sm ch-shelf__bag--far"
                    decoding="async"
                    height={1800}
                    loading="lazy"
                    src="/assets/brand/house-blend-250g.webp"
                    width={1800}
                  />
                </div>
                <div aria-hidden="true" className="ch-shelf__ledge" />
              </div>
            </li>
          </ol>
        </div>

        {/* The counter band: fixed on screen while the stores move behind it. */}
        <div className="ch-band ch-band--main" aria-hidden="true">
          <div className="ch-band__top">
            <svg className="ch-band__mark" fill="none" viewBox="0 0 24 24">
              <path
                d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z"
                stroke="currentColor"
                strokeWidth="1.5"
              />
              <circle cx="12" cy="10" r="2.2" stroke="currentColor" strokeWidth="1.5" />
            </svg>
            <div className="ch-band__roll ch-band__roll--name">
              <div className="ch-band__rows">
                {STORES.map((s) => (
                  <span key={s.name}>{s.name}</span>
                ))}
              </div>
            </div>
            <div className="ch-band__roll ch-band__roll--line">
              <div className="ch-band__rows">
                {STORES.map((s) => (
                  <span key={s.name}>{s.line}</span>
                ))}
              </div>
            </div>
            <div className="ch-band__index t-num">
              <span className="ch-band__roll ch-band__roll--num">
                <span className="ch-band__rows">
                  {STORES.map((s, i) => (
                    <span key={s.name}>{pad(i + 1)}</span>
                  ))}
                </span>
              </span>
              <span className="ch-band__of">/ {pad(N)}</span>
            </div>
          </div>
          <div className="ch-route">
            <div className="ch-route__line">
              {STORES.map((s, i) => (
                <span
                  className="ch-route__tick"
                  key={s.name}
                  style={{ "--u": i / (N - 1) } as CSSProperties}
                >
                  <span className="ch-route__tick-label">{s.name}</span>
                </span>
              ))}
              <span className="ch-route__pin">
                <svg fill="currentColor" viewBox="0 0 24 24">
                  <path
                    d="M12 22s-7-6-7-12a7 7 0 0 1 14 0c0 6-7 12-7 12Zm0-9.3a2.7 2.7 0 1 0 0-5.4 2.7 2.7 0 0 0 0 5.4Z"
                    fillRule="evenodd"
                  />
                </svg>
              </span>
            </div>
          </div>
          <div className="ch-band__edge" />
        </div>

        {/* The intro's own band: it rides with the Café #1 panel, then the store band takes over. */}
        <div className="ch-band ch-band--intro" aria-hidden="true">
          <div className="ch-band__top">
            <svg className="ch-band__mark" fill="none" viewBox="0 0 24 24">
              <path
                d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z"
                stroke="currentColor"
                strokeWidth="1.5"
              />
              <circle cx="12" cy="10" r="2.2" stroke="currentColor" strokeWidth="1.5" />
            </svg>
            <span className="ch-band__title">{INTRO.title}</span>
            <span className="ch-band__sub">{INTRO.line}</span>
          </div>
          <div className="ch-route">
            <div className="ch-route__line">
              {Array.from({ length: INTRO_STOPS }, (_, i) => (
                <span className="ch-route__tick" key={i} style={{ "--u": i / (INTRO_STOPS - 1) } as CSSProperties}>
                  {i === 0 ? <span className="ch-route__tick-label">{INTRO.label}</span> : null}
                </span>
              ))}
            </div>
          </div>
          <div className="ch-band__edge" />
        </div>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ */
/* Frame 12: take Platō home                                           */

const BAGS = [
  { handle: "plato-house-blend-250g", size: "250g" },
  { handle: "plato-house-blend", size: "1kg" },
] as const;

function TakeHome() {
  const ref = useRef<HTMLDivElement>(null);
  const [announce, setAnnounce] = useState("");
  const [titleIn, setTitleIn] = useState(false);

  useScrollScene(ref, ({ el, ScrollTrigger, reduced }) => {
    if (reduced) return;
    const frame = el.closest("section")!;
    // The copy rises in order; the statement resolves from its ghost on the same beat.
    const stopReveal = revealOn(ScrollTrigger, [el], frame, "top 45%");
    const stopTitle = playOn(ScrollTrigger, frame, "top 45%", setTitleIn);
    return () => {
      stopReveal();
      stopTitle();
    };
  });

  const chips = BAGS.flatMap((bag) => {
    const product = productByHandle(bag.handle);
    const variant = product?.variants.find((v) => v.title === "Whole Bean");
    return product && variant ? [{ ...bag, product, variant }] : [];
  });

  return (
    <Frame className="ch-frame ch-f12" id="f12" stageClassName="ch-stage ch-f12__stage">
      <div className="ch-f12__copy" ref={ref}>
        <p className="t-label ch-f12__kicker">
          <span className="ch-f12__dot" aria-hidden="true" />
          Take Platō home
        </p>
        <GhostHeadline className="ch-f12__h" delay={120} play={titleIn} trigger="manual">
          Our House Blend, from our roastery to your kitchen.
        </GhostHeadline>
        <p className="ch-f12__body">
          Medium roast, 100% Arabica from Tanzania, Guatemala and Brazil, roasted at Blank. Whole
          beans here; espresso and filter grinds in the shop.
        </p>
        {chips.length ? (
          <div
            aria-label="Add House Blend whole beans to your bag"
            className="ch-f12__chips"
            role="group"
          >
            {chips.map((c) => (
              <PriceChip
                key={c.variant.id}
                label={`${c.product.title}, whole bean`}
                onAdded={() => setAnnounce(`${c.product.title}, whole bean, added to your bag.`)}
                price={c.variant.price}
                size={c.size}
                variantId={c.variant.id}
              />
            ))}
          </div>
        ) : null}
        <ChLink className="ch-f12__more" href="/shop/plato-house-blend-250g">
          <span className="ch-f12__more-text">Choose a grind</span>
          <ArrowGlyph className="ch-f12__more-arrow" />
        </ChLink>
        <AcademyCard />
        <p aria-live="polite" className="sr-only">
          {announce}
        </p>
      </div>
    </Frame>
  );
}

/** PriceChip (frame 12): fills green from the left on hover; a bean drops in on add. */
function PriceChip({
  variantId,
  size,
  price,
  label,
  onAdded,
}: {
  variantId: string;
  size: string;
  price: number;
  label: string;
  onAdded: () => void;
}) {
  const [added, setAdded] = useState(0);
  const [showAdded, setShowAdded] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const value = `R${Math.round(price / 100)}`;

  return (
    <button
      aria-label={`Add ${label}, ${value}, to your bag`}
      className="ch-chip"
      data-added={showAdded ? "" : undefined}
      onClick={() => {
        cart.add(variantId, 1, { open: true });
        setAdded((n) => n + 1);
        setShowAdded(true);
        onAdded();
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setShowAdded(false), 2400);
      }}
      type="button"
    >
      <span aria-hidden="true" className="ch-chip__fill" />
      <span className="ch-chip__size">{size}</span>
      <span aria-hidden="true" className="ch-chip__sep" />
      <span className="ch-chip__price t-num">{value}</span>
      <span aria-hidden="true" className="ch-chip__icon">
        <svg fill="none" viewBox="0 0 20 20">
          <path
            className="ch-chip__plus"
            d="M10 4.5v11M4.5 10h11"
            stroke="currentColor"
            strokeLinecap="round"
            strokeWidth="1.5"
          />
          <path
            className="ch-chip__check"
            d="m5 10.4 3.2 3.1L15 6.8"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.5"
          />
        </svg>
      </span>
      {added > 0 ? (
        <span aria-hidden="true" className="ch-chip__drop" key={added}>
          <BeanGlyph />
        </span>
      ) : null}
    </button>
  );
}

function AcademyCard() {
  return (
    <ChLink className="ch-academy" href="/academy">
      <span className="ch-academy__media">
        <img
          alt=""
          decoding="async"
          height={1024}
          loading="lazy"
          src="/assets/academy/pour-over.webp"
          width={768}
        />
      </span>
      <span className="ch-academy__body">
        <span className="t-label ch-academy__kicker">The Academy</span>
        <span className="ch-academy__title">Learn the craft behind the counter.</span>
        <span className="ch-academy__text">
          Hands-on courses, from home brewing to training as a café barista.
        </span>
      </span>
      <span aria-hidden="true" className="ch-academy__go">
        <ArrowGlyph />
      </span>
    </ChLink>
  );
}
