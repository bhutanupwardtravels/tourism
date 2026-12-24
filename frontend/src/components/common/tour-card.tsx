"use client";

import { FadeImage } from "@/components/common/fade-image";

import Link from "next/link";
import { ArrowUpRight, BedDouble, Calendar, Check, MapPin, Tag } from "lucide-react";
import { PHOTO_TAG } from "@/components/common/photo-card";
import { Tour } from "@/app/(website)/tours/schema";

import { Reveal } from "@/components/ui/reveal";
import { TIER_META } from "@/lib/pricing/tour-tier";
import { QUOTE_FALLBACK, formatTourPrice, priceBasisLabel, publishedTourPrice, tourDisplayTitle, tourHotelLabel, tourLengthLabel } from "@/lib/pricing/tour-display";
interface TourCardProps {
    tour: Tour;
    onClick?: () => void;
    isSelected?: boolean;
}

export function TourCard({ tour, onClick, isSelected }: TourCardProps) {
    const categoryTitle = tour.category || "Expedition";
    const pricing = tour.pricing;
    const tier = pricing?.tier ?? null;
    const price = publishedTourPrice(tour.price, tour);
    const lengthLabel = tourLengthLabel(pricing, tour.duration);
    const hotelLabel = tourHotelLabel(pricing?.signatureStay, tour.hotelStatus);

    const CardContent = (
        <>
            {/* Image Container */}
            <div className={`relative aspect-16/10 overflow-hidden rounded-xs bg-neutral-100 border transition-colors duration-500 mb-8 ${isSelected ? 'border-amber-600 ring-2 ring-amber-600/20' : 'border-black/5'}`}>
                {tour.image && (
                    <FadeImage
                        src={tour.image}
                        alt={tour.title}
                        fill
                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                        className="object-cover duration-1000 saturate-[1.2] brightness-[1.1] group-hover:scale-110"
                    />
                )}

                <span className={PHOTO_TAG}>
                    {categoryTitle}
                </span>

                {tour.featured && (
                    <span className="absolute top-6 left-6 bg-amber-600 text-white px-3 py-1 text-[11px] uppercase tracking-[0.12em] font-bold z-20 shadow-lg">
                        Featured
                    </span>
                )}

                {isSelected && (
                    <div className="absolute inset-0 bg-amber-600/10 z-10 flex items-center justify-center backdrop-blur-sm transition-all">
                        <div className="bg-white text-amber-600 px-6 py-3 font-mono text-xs font-bold uppercase tracking-widest shadow-xl">
                            Selected
                        </div>
                    </div>
                )}
            </div>

            {/* Render approved editorial fields only when the editor has supplied them. */}
            <div className="flex justify-between items-start">
                <div className="flex-1 min-w-0">
                    <h3 className="text-3xl md:text-4xl font-light tracking-tighter text-black group-hover:italic transition-all duration-500 line-clamp-2 uppercase wrap-break-word">
                        {lengthLabel ? tourDisplayTitle(tour.title) : tour.title}
                    </h3>

                    <dl className="mt-5 space-y-2.5 text-[13px] text-gray-600">
                        <div className="flex items-center gap-2">
                            <dt className="sr-only">Length</dt>
                            <Calendar className="w-3.5 h-3.5 shrink-0 text-amber-600/60" aria-hidden />
                            <dd>{lengthLabel}</dd>
                        </div>

                        {tour.routeSummary && (
                            <div className="flex items-start gap-2">
                                <dt className="sr-only">Route or suitability</dt>
                                <MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-600/60" aria-hidden />
                                <dd className="min-w-0 wrap-break-word">{tour.routeSummary}</dd>
                            </div>
                        )}

                        {/* Accommodation style is plain text with a bed icon, not a chip,
                            so it can't be mistaken for the experience tag on the photo
                            (T09.4). */}
                        {tier && (
                            <div className="flex items-start gap-2">
                                <dt className="sr-only">Accommodation</dt>
                                <BedDouble className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-600/60" aria-hidden />
                                <dd className="min-w-0 wrap-break-word">
                                    <span className="font-medium text-black">{TIER_META[tier].label}</span> accommodation
                                    {hotelLabel && (
                                        <span className="text-gray-500"> · {hotelLabel}</span>
                                    )}
                                    {/* Says what the standard means; "Comfort" alone did not. */}
                                    <span className="mt-0.5 block text-gray-500">{TIER_META[tier].summary}</span>
                                </dd>
                            </div>
                        )}

                        <div className="flex items-start gap-2">
                            <dt className="sr-only">Price</dt>
                            <Tag className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-600/60" aria-hidden />
                            {price ? (
                                <dd className="flex flex-wrap items-baseline gap-x-1.5">
                                    <span className="text-gray-500">From</span>
                                    <span className="text-lg leading-none font-medium text-black">{formatTourPrice(price.amount, price.currency)}</span>
                                    <span className="text-gray-500">{priceBasisLabel(price)}</span>
                                </dd>
                            ) : (
                                <dd className="font-medium text-amber-700">{QUOTE_FALLBACK}</dd>
                            )}
                        </div>
                    </dl>
                </div>

                <div className={`w-12 h-12 rounded-full border flex items-center justify-center transition-colors ml-4 sm:ml-6 shrink-0 ${isSelected ? 'bg-amber-600 border-amber-600 text-white' : 'border-black/10 group-hover:border-amber-500'}`}>
                    {isSelected ? (
                        <Check className="w-5 h-5" />
                    ) : (
                        <ArrowUpRight className="w-5 h-5 text-black transition-transform group-hover:text-amber-500 group-hover:translate-x-1 group-hover:-translate-y-1" />
                    )}
                </div>
            </div>

            <p className="mt-6 text-gray-500 font-light leading-relaxed line-clamp-2 italic text-md">
                &quot;{tour.description}&quot;
            </p>
        </>
    );

    if (onClick) {
        return (
            <Reveal y={30} duration={0.8}>
                <button onClick={onClick} className="group relative block w-full text-left">
                    {CardContent}
                </button>
            </Reveal>
        );
    }

    return (
        <Reveal y={30} duration={0.8}>
            <Link
                href={`/tours/${tour.slug}`}
                className="group relative block"
            >
                {CardContent}
            </Link>
        </Reveal>
    );
}
