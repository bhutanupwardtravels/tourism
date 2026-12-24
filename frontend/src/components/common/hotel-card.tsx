"use client";

import Link from "next/link";
import { MapPin, Sparkles, Star } from "lucide-react";
import { Hotel } from "@/app/admin/hotels/schema";
import { PhotoCard, type PhotoCardDetail } from "@/components/common/photo-card";
import { Reveal } from "@/components/ui/reveal";
import { hotelRateShortLabel, publishedHotelRate } from "@/lib/pricing/hotel-display";

interface HotelCardProps {
    hotel: Hotel;
    imageClassName?: string;
    disableLink?: boolean;
    onClick?: () => void;
}

export function HotelCard({ hotel, imageClassName, disableLink, onClick }: HotelCardProps) {
    // Handle rating logic (can be string or number)
    const ratingValue = typeof hotel.rating === "string" ? parseFloat(hotel.rating) : hotel.rating || 5;
    const stars = Math.min(5, Math.floor(ratingValue));

    // A row of hotels that all read "Luxury / Hospitality" gives the eye nothing
    // to choose on, so the rate is shown when it has an approved currency and
    // basis (T02.3). Until then only the price range label appears.
    const rate = publishedHotelRate(hotel.price);
    const nightlyRate = rate ? hotelRateShortLabel(rate) : null;

    const details: PhotoCardDetail[] = [];
    if (stars > 0) details.push({ label: "Rating", icon: Star, value: `${stars} ${stars === 1 ? "star" : "stars"}` });
    if (hotel.location) details.push({ label: "Location", icon: MapPin, value: hotel.location });
    if (hotel.amenities?.[0]) {
        details.push({
            label: "Known for",
            icon: Sparkles,
            value: <span className="inline-block first-letter:uppercase">{hotel.amenities[0]}</span>,
        });
    }

    const card = (
        <PhotoCard
            title={hotel.name}
            image={hotel.image}
            tag={[hotel.priceRange, nightlyRate].filter(Boolean).join(" · ")}
            details={details}
            description={hotel.description}
            imageClassName={imageClassName}
        />
    );

    return (
        <Reveal y={0} scale={0.98} duration={0.6}>
            {disableLink || onClick ? (
                <div onClick={onClick}>{card}</div>
            ) : (
                <Link href={`/hotels/${hotel.slug}`}>{card}</Link>
            )}
        </Reveal>
    );
}
