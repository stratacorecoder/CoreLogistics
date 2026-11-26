import { ArrowUpRight } from "lucide-react";
import { flowIn, scrubEach, useScrollReveal } from "@/lib/motion";

const ONBOARDING_STAGES = [
  {
    step: "1",
    title: "Operational Discovery",
    body: "We walk through your current gate flow, dock schedule, warehouse receiving/picking steps, and fleet dispatch handoffs to identify bottlenecks.",
  },
  {
    step: "2",
    title: "Site Map & Role Modeling",
    body: "Our team models your physical yard slots, dock doors, staging zones, and rack layout directly inside CoreLogistics Site Designer.",
  },
  {
    step: "3",
    title: "Guided Station Pilot",
    body: "We provision an isolated environment for your planners, guards, floor leads, and drivers to validate live handoffs on real hardware.",
  },
  {
    step: "4",
    title: "Full Site Rollout",
    body: "Once your team signs off on the pilot workflow, we deploy your production instance and support ongoing site additions.",
  },
] as const;

function revealOnboarding(root: HTMLElement) {
  const head = root.querySelector("[data-reveal='head']");
  if (head) flowIn(head, {}, { drift: 3 });

  const steps = root.querySelector("[data-reveal='steps']");
  if (steps) {
    scrubEach(steps.querySelectorAll("[data-reveal='step']"), { y: 60 });
    // Each step number grows into place as its card arrives.
    scrubEach(steps.querySelectorAll("[data-reveal='pill']"), { y: 0, scale: 0.5 }, { start: 84, end: 62 });
  }
}

export function OnboardingSection() {
  const sectionRef = useScrollReveal<HTMLElement>(revealOnboarding);

  return (
    <section
      ref={sectionRef}
      id="onboarding"
      aria-labelledby="onboarding-heading"
      className="relative scroll-mt-24 py-20 sm:py-28 px-4 sm:px-6"
    >
      <div className="max-w-6xl mx-auto">
        <div data-reveal="head" className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div className="max-w-2xl">
            <h2
              id="onboarding-heading"
              className="text-3xl sm:text-5xl font-extrabold tracking-[-0.03em] text-foreground leading-[1.08] text-balance"
            >
              Configured around your site, never self-serve guesswork
            </h2>
            <p className="mt-4 text-base sm:text-lg text-muted-foreground leading-relaxed">
              Every distribution center has its own yard geometry, dock rules, and shift handoffs.
              We onboard every operator through a structured consultation so your stations launch
              cleanly.
            </p>
          </div>
          <a
            href="#consultation"
            className="cl-btn-ghost inline-flex items-center gap-2 px-5 py-3 text-sm no-underline self-start md:self-auto"
          >
            <span>Start Discovery</span>
            <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
          </a>
        </div>

        <ol data-reveal="steps" className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 list-none p-0 m-0">
          {ONBOARDING_STAGES.map((stage) => (
            <li
              key={stage.step}
              data-reveal="step"
              className="glass-panel rounded-[20px] p-6 flex flex-col justify-between"
            >
              <div>
                <span data-reveal="pill" className="data-mono inline-flex items-center justify-center w-9 h-9 rounded-[10px] bg-[color-mix(in_srgb,var(--cl-blue)_14%,transparent)] text-[var(--cl-blue)] text-sm font-bold mb-5">
                  {stage.step}
                </span>
                <h3 className="text-lg font-bold tracking-[-0.02em] text-foreground">
                  {stage.title}
                </h3>
                <p className="mt-2.5 text-sm text-muted-foreground leading-relaxed">{stage.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
