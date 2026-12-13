import { z } from "@/lib/zod";
import type { TourPricing } from "@/lib/pricing/tour-tier";

// Experience schema for day activities
export const experienceSchema = z.object({
  title: z.string(),
  description: z.string(),
  image: z.string().url(),
  category: z.string().optional(),
});

// Tour day schema
export const tourDaySchema = z.object({
  day: z.number(),
  title: z.string(),
  description: z.string(),
  image: z.string().url().optional(),
  accommodation: z.string().optional(),
  activities: z.array(z.string()).optional(),
  highlights: z.array(z.string()).optional(),
  experiences: z.array(experienceSchema).optional(),
});

// Main tour schema
export const tourSchema = z.object({
  _id: z.string().optional(),
  id: z.string().optional(), // Make ID optional as _id is usually the primary key in Mongo
  slug: z.string(),
  title: z.string(),
  description: z.string(),
  image: z.string().url(),
  duration: z.string(),
  routeSummary: z.string().nullish(),
  hotelStatus: z.string().nullish(),
  seoTitle: z.string().nullish(),
  seoDescription: z.string().nullish(),
  price: z.preprocess((val) => {
    if (typeof val === 'string') {
      const cleaned = val.replace(/[^0-9.]/g, '');
      const num = parseFloat(cleaned);
      return isNaN(num) ? 0 : num;
    }
    if (typeof val === 'number') return val;
    return 0;
  }, z.number()),
  priority: z.preprocess((val) => {
    if (typeof val === 'string') {
      const num = parseFloat(val);
      return isNaN(num) ? 0 : num;
    }
    if (typeof val === 'number') return val;
    return 0;
  }, z.number().default(0)),
  featured: z.preprocess((val) => {
    // Backward compatibility for featured boolean -> simplified logic if needed or just keep optional
    return val === true;
  }, z.boolean().optional()),
  category: z.string().optional(),
  highlights: z.array(z.string()).optional(),
  days: z.array(tourDaySchema),
  // T09.3: currency and basis of the headline price; unset until approved.
  priceCurrency: z.string().nullish(),
  priceBasis: z.enum(["per_person", "per_group"]).nullish(),
  // Derived server-side from the itinerary's hotel rates (lib/pricing/tour-tier),
  // never stored on the row — so it can't drift from the price it explains.
  pricing: z.custom<TourPricing>().optional(),
});

// Export TypeScript types
export type Experience = z.infer<typeof experienceSchema>;
export type TourDay = z.infer<typeof tourDaySchema>;
export type Tour = z.infer<typeof tourSchema>;
