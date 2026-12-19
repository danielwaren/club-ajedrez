import { ExperienceLoader } from "@/components/three/ExperienceLoader";
import { Header } from "@/components/layout/Header";
import { ChapterRail } from "@/components/layout/ChapterRail";
import { Footer } from "@/components/layout/Footer";
import { SmoothScroll } from "@/components/layout/SmoothScroll";
import { Reveal } from "@/components/layout/Reveal";
import { Backdrop } from "@/components/layout/Backdrop";
import { Story } from "@/components/story/Story";
import { StoryDirector } from "@/components/story/StoryDirector";
import { Club } from "@/components/sections/Club";
import { Tournaments } from "@/components/sections/Tournaments";
import { Classes } from "@/components/sections/Classes";
import { News } from "@/components/sections/News";
import { Gallery } from "@/components/sections/Gallery";
import { Enrollment } from "@/components/sections/Enrollment";
import { Contact } from "@/components/sections/Contact";
import { classes, site, tournaments } from "@/lib/content";

/** Datos estructurados: el club, sus torneos y sus cursos. */
function JsonLd() {
  const place = {
    "@type": "Place",
    name: site.fullName,
    address: {
      "@type": "PostalAddress",
      streetAddress: site.address.street,
      addressLocality: site.address.city,
      addressRegion: site.address.region,
      postalCode: site.address.postalCode,
      addressCountry: site.address.country,
    },
  };
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SportsClub",
        "@id": `${site.url}/#club`,
        name: site.fullName,
        description: site.description,
        url: site.url,
        email: site.email,
        telephone: site.phone,
        foundingDate: String(site.founded),
        sport: "Ajedrez",
        address: place.address,
        openingHoursSpecification: [
          { "@type": "OpeningHoursSpecification", dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], opens: "17:00", closes: "22:00" },
          { "@type": "OpeningHoursSpecification", dayOfWeek: "Saturday", opens: "10:00", closes: "20:00" },
        ],
        sameAs: site.social.map((s) => s.href),
      },
      ...tournaments.map((t) => ({
        "@type": "SportsEvent",
        name: `${t.name} — ${site.fullName}`,
        description: `${t.description} ${t.format}, ${t.rhythm}. ${t.rated}.`,
        startDate: t.start,
        ...(t.end ? { endDate: t.end } : {}),
        eventStatus: "https://schema.org/EventScheduled",
        eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
        sport: "Ajedrez",
        location: place,
        organizer: { "@id": `${site.url}/#club` },
        url: `${site.url}/#torneos`,
      })),
      ...classes.map((c) => ({
        "@type": "Course",
        name: c.name,
        description: `${c.text} ${c.level}. ${c.schedule}.`,
        provider: { "@id": `${site.url}/#club` },
      })),
    ],
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />;
}

export default function Home() {
  return (
    <>
      <ExperienceLoader />
      <Header />
      <ChapterRail />
      <Backdrop />
      <main id="contenido" className="relative z-10">
        <Story />
        <div className="info-wrap">
          <Club />
          <Tournaments />
          <Classes />
          <News />
          <Gallery />
          <Enrollment />
          <Contact />
        </div>
      </main>
      <div className="relative z-10 bg-ink/95">
        <Footer />
      </div>
      <StoryDirector />
      <SmoothScroll />
      <Reveal />
      <JsonLd />
    </>
  );
}
