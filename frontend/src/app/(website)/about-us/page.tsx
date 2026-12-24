import { getAboutContent } from "./actions";
import { getContactContent } from "@/lib/data/contact";
import { AboutHero } from "./components/about-hero";
import { OurStory } from "./components/our-story";
import { Founder } from "./components/founder";
import { OurMission } from "./components/our-mission";
import { OurPurpose } from "./components/our-purpose";
import { TrustCredentials } from "./components/trust-credentials";
import { WhyBhutan } from "./components/why-bhutan";
import CallToAction from "@/components/common/call-to-action";

import type { Metadata } from "next";
import { buildMetadata } from "@/lib/site";
import { BHUTAN_PHOTOS, realPhoto } from "@/lib/content/placeholder-photos";

export const metadata: Metadata = buildMetadata({
    title: "About Us",
    description:
        "Bhutan Upward Travels designs bespoke journeys through the Kingdom of Bhutan, rooted in sustainable travel and deep local expertise.",
    path: "/about-us",
});

export default async function AboutPage() {
  // Fetch the main about content that matches admin structure
  const aboutContent = await getAboutContent();
  const contact = await getContactContent();

  // Transform simple data to component props format
  const heroProps = {
    title: aboutContent.hero.title.toUpperCase(),
    subtitle: aboutContent.hero.subtitle,
    description: aboutContent.hero.content,
    backgroundImage: realPhoto(aboutContent.hero.image, BHUTAN_PHOTOS.jakarDzong),
  };

  const storyProps = {
    id: "our-story",
    title: aboutContent.story.title,
    subtitle: aboutContent.story.subtitle,
    content: aboutContent.story.content.split("\n\n").filter((p: string) => p.trim()),
    image: realPhoto(aboutContent.story.image, BHUTAN_PHOTOS.tigersNest),
    order: 1,
  };

  const purposeProps = {
    id: "our-purpose",
    title: aboutContent.purpose.title,
    subtitle: aboutContent.purpose.subtitle,
    content: aboutContent.purpose.content.split("\n\n").filter((p: string) => p.trim()),
    image: realPhoto(aboutContent.purpose.image, BHUTAN_PHOTOS.maskedDance),
    order: 2,
  };

  return (
    <main className="flex flex-col min-h-screen bg-white">
      <AboutHero hero={heroProps} />
      <div className="relative">
        <OurStory story={storyProps} />
        <Founder founder={aboutContent.founder} />
        <OurMission items={aboutContent.mission.items} title={aboutContent.mission.title} subtitle={aboutContent.mission.subtitle} />
        <OurPurpose purpose={purposeProps} />
        <TrustCredentials
          credentials={aboutContent.credentials}
          address={contact.address}
          phone={contact.phone}
          whatsapp={contact.whatsapp}
        />
        <WhyBhutan
          items={aboutContent.whyBhutan.items}
          title={aboutContent.whyBhutan.title}
          subtitle={aboutContent.whyBhutan.subtitle}
        />
      </div>
      <CallToAction />
    </main>
  );
}
