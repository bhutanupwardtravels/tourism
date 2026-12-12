"use client";

import Image from "next/image";
import { useReducedMotion } from "framer-motion";
import Link from "next/link";

interface HeroProps {
  /** Real, checkable credentials — already stored in the About content. */
  licenseNumber?: string;
  foundingYear?: string;
  reviewCount?: number;
}

export function Hero({ licenseNumber, foundingYear, reviewCount }: HeroProps) {
  // A looping background video is decoration, not content: when the OS asks for
  // reduced motion, hold the poster frame instead.
  const prefersReducedMotion = useReducedMotion();

  // A low review count is worse than none: "1 traveller review" turns a trust
  // widget into evidence of inexperience. Below this many, the count is simply
  // withheld rather than spun.
  const MIN_REVIEWS_TO_SHOW = 5;

  const trustPoints = [
    licenseNumber && `Licence ${licenseNumber}`,
    foundingYear && `Operating since ${foundingYear}`,
    reviewCount &&
      reviewCount >= MIN_REVIEWS_TO_SHOW &&
      `${reviewCount} traveller reviews`,
    "Sustainable Development Fee included",
  ].filter(Boolean) as string[];

  return (
    <section className="relative h-screen w-full overflow-hidden">
      {/* Background Video/Image */}
      <div className="absolute inset-0 z-0">
        <div className="absolute inset-0 bg-black/10 z-10" />
        <div className="absolute inset-0 bg-linear-to-t from-black/40 via-transparent to-black/20 z-10" />
        {prefersReducedMotion ? (
          <Image
            src="/images/hero-poster.jpg"
            alt=""
            aria-hidden="true"
            fill
            priority
            sizes="100vw"
            className="object-cover"
          />
        ) : (
          <video
            autoPlay
            loop
            muted
            playsInline
            aria-hidden="true"
            preload="metadata"
            poster="/images/hero-poster.jpg"
            className="w-full h-full object-cover"
          >
            {/* T04.2: phones were downloading the whole 6.2 MB 16:9 video to show
                only a middle slice of it (object-cover on a tall screen). Screens
                narrower than 3:4 now get a centre-cropped 540x720 (3:4) encode,
                2.5 MB, SSIM 0.98. The hero is h-screen, so on any such screen the
                visible area falls inside that crop and the framing is identical
                to the original. The cut-off is 3:4, not 9:16, because a phone's
                browser toolbars make its viewport shorter than the screen
                (390x664 on a typical iPhone is 0.59, wider than 9:16). Tablets
                in landscape, laptops and desktops keep the original. The browser
                picks once, at load; one that ignores `media` takes the first
                source, i.e. the original. New file name because /videos is
                cached for a year as immutable. */}
            <source
              src="/videos/landing_video.mp4"
              type="video/mp4"
              media="(min-aspect-ratio: 3/4)"
            />
            <source
              src="/videos/landing_video_3x4.mp4"
              type="video/mp4"
            />
          </video>
        )}
      </div>

      {/* Content */}
      <div className="relative z-20 h-full flex flex-col items-center justify-center text-white px-6 text-center">
        <div>
          <span className="font-mono text-xs md:text-sm font-medium tracking-[0.5em] uppercase text-white/90 mb-8 block drop-shadow-md">
                {"// welcome to the kingdom"}
          </span>
        </div>

        <div>
          <h1 className="block text-6xl md:text-9xl font-light text-white tracking-tighter mb-4 uppercase drop-shadow-2xl">
            Bhutan
          </h1>
          <p className="block font-light text-base md:text-xl tracking-wide text-white/90 mb-12 max-w-2xl mx-auto drop-shadow-md">
            Licensed Bhutan travel agency and tour operator: private guided
            tours built with Bhutanese specialists. Sustainable Development
            Fee included, no fixed departures.
          </p>
        </div>

        <div>
          <div className="flex flex-col md:flex-row items-center gap-4 mt-8">
            <Link
              href="/plan-my-trip"
              className="bg-white text-black px-10 py-4 font-mono text-xs uppercase tracking-[0.2em] hover:bg-amber-600 hover:text-white transition-all duration-500"
            >
              Plan my trip
            </Link>
            <Link
              href="/tours"
              className="bg-white/10 backdrop-blur-md border border-white/20 text-white px-10 py-4 font-mono text-xs uppercase tracking-[0.2em] hover:bg-white hover:text-black transition-all duration-500"
            >
              See all tours
            </Link>
          </div>

          {trustPoints.length > 0 && (
            <ul className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-white/90">
              {trustPoints.map((point) => (
                <li key={point} className="flex items-center gap-2 drop-shadow-md">
                  <span className="h-1 w-1 rounded-full bg-amber-500" />
                  {point}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Scroll Indicator */}
      <div className="absolute bottom-12 left-0 right-0 z-20 flex justify-center">
        <div className="flex flex-col items-center gap-4">
          <span className="font-mono text-xs uppercase tracking-[0.3em] text-white/90 drop-shadow-md">Scroll to Discover</span>
          <div className="w-px h-12 bg-linear-to-b from-white/0 via-white/40 to-white/0" />
        </div>
      </div>
    </section>
  );
}
