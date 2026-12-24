import { siteUrl, SITE_NAME } from "@/lib/site";
import type { ContactContent } from "@/lib/data/contact";
import { publishedTourPrice } from "@/lib/pricing/tour-display";

function abs(path: string): string {
    if (/^https?:\/\//.test(path)) return path;
    return `${siteUrl()}${path.startsWith("/") ? "" : "/"}${path}`;
}

export interface OrganizationCredentials {
    founderName?: string;
    foundingYear?: string;
    licenseNumber?: string;
}

const MIN_REVIEWS_FOR_RATING = 5;

interface TestimonialLike {
    name: string;
    quote: string;
    rating: number;
}

export function organizationJsonLd(
    contact: ContactContent | null,
    credentials?: OrganizationCredentials,
    testimonials?: TestimonialLike[]
) {
    const sameAs = contact
        ? Object.values(contact.socials).filter((url) => {
              // A bare platform root (e.g. "https://www.facebook.com/") is a
              // placeholder, not a profile — don't declare it as the business's.
              try {
                  return new URL(url).pathname.replace(/\/+$/, "") !== "";
              } catch {
                  return false;
              }
          })
        : [];

    const reviews = testimonials && testimonials.length > 0 ? testimonials : undefined;
    // One review is not an aggregate; Google treats thin 5.0 ratings as
    // self-serving markup, so only declare one once there is a real sample.
    const aggregateRating = reviews && reviews.length >= MIN_REVIEWS_FOR_RATING
        ? {
              "@type": "AggregateRating",
              ratingValue: (reviews.reduce((sum, t) => sum + t.rating, 0) / reviews.length).toFixed(1),
              reviewCount: reviews.length,
          }
        : undefined;

    // foundingYear is admin-entered free text (e.g. "2015" or "2015-06-01"); only
    // pass it through as a schema.org Date if it looks like one, otherwise omit
    // rather than emit an invalid foundingDate.
    const foundingYear = credentials?.foundingYear?.trim();
    const foundingDate = foundingYear && /^\d{4}(-\d{2}(-\d{2})?)?$/.test(foundingYear) ? foundingYear : undefined;

    return {
        "@context": "https://schema.org",
        "@type": "TravelAgency",
        name: SITE_NAME,
        description:
            "Licensed Bhutan travel agency and tour operator offering guided tours, custom itineraries, experiences and hotel stays across Bhutan.",
        areaServed: { "@type": "Country", name: "Bhutan" },
        url: siteUrl(),
        logo: abs("/images/logo.png"),
        image: abs("/images/logo.png"),
        ...(contact?.email ? { email: contact.email } : {}),
        ...(contact?.phone ? { telephone: contact.phone } : {}),
        ...(contact?.address ? { address: { "@type": "PostalAddress", streetAddress: contact.address, addressCountry: "BT" } } : {}),
        ...(sameAs.length > 0 ? { sameAs } : {}),
        ...(aggregateRating ? { aggregateRating } : {}),
        ...(reviews
            ? {
                  review: reviews.map((t) => ({
                      "@type": "Review",
                      author: { "@type": "Person", name: t.name },
                      reviewBody: t.quote,
                      reviewRating: { "@type": "Rating", ratingValue: t.rating, bestRating: 5 },
                  })),
              }
            : {}),
        ...(credentials?.founderName ? { founder: { "@type": "Person", name: credentials.founderName } } : {}),
        ...(foundingDate ? { foundingDate } : {}),
        ...(credentials?.licenseNumber
            ? {
                  hasCredential: {
                      "@type": "EducationalOccupationalCredential",
                      credentialCategory: "Tour Operator License",
                      identifier: credentials.licenseNumber,
                  },
              }
            : {}),
    };
}

export function websiteJsonLd() {
    return {
        "@context": "https://schema.org",
        "@type": "WebSite",
        name: SITE_NAME,
        url: siteUrl(),
    };
}

interface CollectionItemLike {
    name: string;
    path: string;
    image?: string;
}

export function collectionPageJsonLd(params: {
    name: string;
    description: string;
    path: string;
    items: CollectionItemLike[];
}) {
    return {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: params.name,
        description: params.description,
        url: abs(params.path),
        mainEntity: {
            "@type": "ItemList",
            itemListElement: params.items.map((item, index) => ({
                "@type": "ListItem",
                position: index + 1,
                name: item.name,
                url: abs(item.path),
                ...(item.image ? { image: abs(item.image) } : {}),
            })),
        },
    };
}

export function faqPageJsonLd(items: { question: string; answer: string }[]) {
    return {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: items.map((item) => ({
            "@type": "Question",
            name: item.question,
            acceptedAnswer: {
                "@type": "Answer",
                text: item.answer,
            },
        })),
    };
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
    return {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: items.map((item, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: item.name,
            item: abs(item.path),
        })),
    };
}

interface TourDayLike {
    day: number;
    title: string;
    description: string;
}

interface TourLike {
    slug: string;
    title: string;
    description: string;
    image: string;
    duration: string;
    price: number;
    priceCurrency?: string | null;
    priceBasis?: string | null;
    category?: string;
    days: TourDayLike[];
}

export function tourJsonLd(tour: TourLike) {
    const url = abs(`/tours/${tour.slug}`);
    const price = publishedTourPrice(tour.price, tour);
    return {
        "@context": "https://schema.org",
        "@type": "TouristTrip",
        name: tour.title,
        description: tour.description,
        image: tour.image ? abs(tour.image) : undefined,
        url,
        ...(tour.category ? { touristType: tour.category } : {}),
        itinerary: {
            "@type": "ItemList",
            itemListElement: [...tour.days]
                .sort((a, b) => a.day - b.day)
                .map((day) => ({
                    "@type": "ListItem",
                    position: day.day,
                    name: day.title,
                    description: day.description,
                })),
        },
        // Only with an approved price, in the currency the page shows (T09.3).
        ...(price
            ? {
                  offers: {
                      "@type": "Offer",
                      price: price.amount,
                      priceCurrency: price.currency,
                      availability: "https://schema.org/InStock",
                      url,
                  },
              }
            : {}),
    };
}

interface DestinationLike {
    slug: string;
    name: string;
    description: string;
    image: string;
    region: string;
    coordinates: [number, number];
}

export function destinationJsonLd(destination: DestinationLike) {
    return {
        "@context": "https://schema.org",
        "@type": "TouristDestination",
        name: destination.name,
        description: destination.description,
        image: destination.image ? abs(destination.image) : undefined,
        url: abs(`/destinations/${destination.slug}`),
        containedInPlace: {
            "@type": "AdministrativeArea",
            name: destination.region,
            containedInPlace: { "@type": "Country", name: "Bhutan" },
        },
        ...(destination.coordinates
            ? {
                  geo: {
                      "@type": "GeoCoordinates",
                      latitude: destination.coordinates[0],
                      longitude: destination.coordinates[1],
                  },
              }
            : {}),
    };
}

interface HotelLike {
    slug?: string;
    name: string;
    description: string;
    image: string;
    location?: string;
    rating: number;
    priceRange: string;
    amenities?: string[];
    coordinates?: [number, number];
}

export function hotelJsonLd(hotel: HotelLike & { slug: string }) {
    return {
        "@context": "https://schema.org",
        "@type": "LodgingBusiness",
        name: hotel.name,
        description: hotel.description,
        image: hotel.image ? abs(hotel.image) : undefined,
        url: abs(`/hotels/${hotel.slug}`),
        priceRange: hotel.priceRange,
        starRating: { "@type": "Rating", ratingValue: hotel.rating },
        ...(hotel.location
            ? { address: { "@type": "PostalAddress", addressLocality: hotel.location, addressCountry: "BT" } }
            : {}),
        ...(hotel.coordinates
            ? {
                  geo: {
                      "@type": "GeoCoordinates",
                      latitude: hotel.coordinates[0],
                      longitude: hotel.coordinates[1],
                  },
              }
            : {}),
        ...(hotel.amenities && hotel.amenities.length > 0
            ? {
                  amenityFeature: hotel.amenities.map((amenity) => ({
                      "@type": "LocationFeatureSpecification",
                      name: amenity,
                  })),
              }
            : {}),
    };
}

interface ExperienceLike {
    slug: string;
    title: string;
    description: string;
    image: string;
    category: string;
    duration?: string;
    coordinates?: [number, number] | null;
}

export function experienceJsonLd(experience: ExperienceLike) {
    return {
        "@context": "https://schema.org",
        "@type": "TouristAttraction",
        name: experience.title,
        description: experience.description,
        image: experience.image ? abs(experience.image) : undefined,
        url: abs(`/experiences/${experience.slug}`),
        touristType: experience.category,
        ...(experience.coordinates
            ? {
                  geo: {
                      "@type": "GeoCoordinates",
                      latitude: experience.coordinates[0],
                      longitude: experience.coordinates[1],
                  },
              }
            : {}),
    };
}
