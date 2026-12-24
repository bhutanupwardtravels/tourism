"use client";

import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { ArrowUpRight, ImageOff } from "lucide-react";
import { FadeImage } from "@/components/common/fade-image";
import { cn } from "@/lib/utils";

/** The one tag style used on card photos: bottom-left, clear of the subject. */
export const PHOTO_TAG =
    "absolute bottom-4 left-4 z-20 max-w-[calc(100%-2rem)] bg-white/90 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-amber-700 shadow-lg backdrop-blur-sm";

export interface PhotoCardDetail {
    /** Read by screen readers; the icon carries it visually. */
    label: string;
    icon: LucideIcon;
    value: ReactNode;
}

interface PhotoCardProps {
    title: string;
    image?: string;
    tag?: ReactNode;
    details: PhotoCardDetail[];
    description?: string;
    /** Sizes the photo, e.g. a wider crop on the itinerary page. */
    imageClassName?: string;
}

/**
 * Photo on top, words underneath. Experience and hotel cards share it so they
 * read the same as the tour and destination cards, and no text has to compete
 * with the picture.
 */
export function PhotoCard({ title, image, tag, details, description, imageClassName }: PhotoCardProps) {
    return (
        <div className="group relative block cursor-pointer text-black">
            <div className={cn("relative mb-6 aspect-4/3 overflow-hidden rounded-xs border border-black/5 bg-neutral-100", imageClassName)}>
                {image ? (
                    <FadeImage
                        src={image}
                        alt={title}
                        fill
                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                        className="object-cover duration-1000 group-hover:scale-110"
                    />
                ) : (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-gray-500">
                        <ImageOff className="h-6 w-6" aria-hidden />
                        <span className="text-sm">Photo coming soon</span>
                    </div>
                )}
                {tag && <span className={PHOTO_TAG}>{tag}</span>}
            </div>

            <div className="flex items-start justify-between gap-4">
                <h3 className="min-w-0 text-2xl font-light uppercase leading-tight tracking-tighter transition-all duration-500 wrap-break-word line-clamp-3 group-hover:italic md:text-3xl">
                    {title}
                </h3>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-black/10 transition-colors group-hover:border-amber-500">
                    <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-amber-500" aria-hidden />
                </div>
            </div>

            {details.length > 0 && (
                <dl className="mt-4 space-y-2 text-[13px] text-gray-600">
                    {details.map(({ label, icon: Icon, value }) => (
                        <div key={label} className="flex items-start gap-2">
                            <dt className="sr-only">{label}</dt>
                            <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600/60" aria-hidden />
                            <dd className="min-w-0 wrap-break-word">{value}</dd>
                        </div>
                    ))}
                </dl>
            )}

            {description && (
                <p className="mt-4 text-base font-light italic leading-relaxed text-gray-500 line-clamp-2">
                    &quot;{description}&quot;
                </p>
            )}
        </div>
    );
}
