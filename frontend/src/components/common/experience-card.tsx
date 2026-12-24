"use client";

import Link from "next/link";
import { Clock, MapPin } from "lucide-react";
import { PhotoCard, type PhotoCardDetail } from "@/components/common/photo-card";
import { Reveal } from "@/components/ui/reveal";
import { formatDuration, placeNameFromSlug } from "@/lib/utils";

export interface Experience {
    slug?: string;
    title: string;
    category?: string;
    description: string;
    image: string;
    duration?: string;
    destinationSlug?: string;
}

export interface ExperienceCardProps {
    experience: Experience;
    disableLink?: boolean;
    imageClassName?: string;
}

export function ExperienceCard({ experience, disableLink, imageClassName }: ExperienceCardProps) {
    const details: PhotoCardDetail[] = [];
    if (experience.duration) {
        details.push({ label: "Duration", icon: Clock, value: formatDuration(experience.duration) });
    }
    if (experience.destinationSlug) {
        details.push({ label: "Place", icon: MapPin, value: placeNameFromSlug(experience.destinationSlug) });
    }

    const card = (
        <PhotoCard
            title={experience.title}
            image={experience.image}
            tag={experience.category}
            details={details}
            description={experience.description}
            imageClassName={imageClassName}
        />
    );

    return (
        <Reveal y={0} scale={0.98} duration={0.6}>
            {experience.slug && !disableLink ? <Link href={`/experiences/${experience.slug}`}>{card}</Link> : card}
        </Reveal>
    );
}
