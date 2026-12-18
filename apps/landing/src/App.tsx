import { BackgroundPixelStars } from "@/components/ui/background-pixel-stars";
import { CinematicHero } from "@/components/ui/cinematic-landing-hero";
import { LandingNav } from "@/components/LandingNav";
import { StationHandoffSimulator } from "@/components/StationHandoffSimulator";
import { SpatialFeaturesShowcase } from "@/components/SpatialFeaturesShowcase";
import { CopilotSection } from "@/components/CopilotSection";
import { OnboardingSection } from "@/components/OnboardingSection";
import { ConsultationSection } from "@/components/ConsultationSection";
import { LandingFooter } from "@/components/LandingFooter";

export function App() {
  return (
    <div id="top" className="ambient-mesh isolate min-h-screen overflow-x-clip">
      {/* Dark theme only: the pixel star field is the page background. Light theme keeps the mesh.
          isolate on this wrapper keeps the stars above the mesh and below the page content. */}
      <div
        aria-hidden="true"
        className="theme-show-when-dark star-field pointer-events-none fixed inset-0 -z-10"
      >
        <BackgroundPixelStars />
      </div>

      <a
        href="#interactive-tour"
        className="visually-hidden focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[60] cl-btn-primary px-4 py-2 text-sm"
      >
        Skip to interactive walkthrough
      </a>

      <LandingNav />

      <main>
        <CinematicHero />
        <StationHandoffSimulator />
        <SpatialFeaturesShowcase />
        <CopilotSection />
        <OnboardingSection />
        <ConsultationSection />
      </main>

      <LandingFooter />
    </div>
  );
}
