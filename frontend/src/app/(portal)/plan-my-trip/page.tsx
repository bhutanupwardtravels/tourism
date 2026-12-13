import { Suspense } from "react";
import { getPlanMyTripData } from "./actions";
import PlanMyTripClient from "./components/plan-my-trip-client";
import { PlanMyTripHero } from "./components/plan-my-trip-hero";

import type { Metadata } from "next";
import { buildMetadata } from "@/lib/site";

export const metadata: Metadata = buildMetadata({
    title: "Plan My Trip",
    description:
        "Build a custom Bhutan itinerary or choose from curated packages — design your journey with our specialists in a few guided steps.",
    path: "/plan-my-trip",
});

// A scheduled rule can become active without another admin save.
export const revalidate = 900;

export default async function PlanMyTripPage() {
    const data = await getPlanMyTripData();

    return (
        // The planner reads ?package= from the URL, so the static HTML carries
        // only this fallback and the real content arrives after hydration. At
        // hero height the footer sat on screen and jumped down when the content
        // came in (CLS 0.14 on mobile Lighthouse, T04.2). A full-screen minimum
        // keeps the footer below the fold until then.
        <Suspense fallback={<div className="pb-20 min-h-svh"><PlanMyTripHero /></div>}>
            <PlanMyTripClient
                packages={data.packages}
                destinations={data.destinations}
                allDestinations={data.allDestinations}
                experiences={data.experiences}
                hotels={data.hotels}
                costs={data.costs}
            />
        </Suspense>
    );
}
