import { scrubIn, useScrollReveal } from "@/lib/motion";

function revealFooter(root: HTMLElement) {
  const panel = root.querySelector("[data-reveal='panel']");
  // The footer sits at the very bottom, so it never climbs much above the bottom of the viewport.
  // Finish the reveal while it is still entering from below, so it is fully visible at max scroll.
  if (panel) scrubIn(panel, { y: 40 }, { start: 110, end: 96 });
}

export function LandingFooter() {
  const year = new Date().getFullYear();
  const footerRef = useScrollReveal<HTMLElement>(revealFooter);

  return (
    <footer ref={footerRef} className="px-4 sm:px-6 pb-10 pt-6">
      <div data-reveal="panel" className="max-w-6xl mx-auto glass-subtle rounded-[20px] px-6 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span
            className="w-7 h-7 rounded-[8px] flex items-center justify-center text-white text-[11px] font-bold"
            style={{ background: "linear-gradient(180deg, #0a74e0 0%, #0066cc 100%)" }}
            aria-hidden="true"
          >
            CL
          </span>
          <div>
            <p className="text-sm font-bold text-foreground m-0">CoreLogistics</p>
            <p className="text-xs text-muted-foreground m-0">
              One operational record across Tower, Gate, Warehouse, and Driver.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-muted-foreground">
          <a href="#interactive-tour" className="hover:text-foreground no-underline">
            How It Interacts
          </a>
          <a href="#spatial-tools" className="hover:text-foreground no-underline">
            3D & DVR
          </a>
          <a href="#onboarding" className="hover:text-foreground no-underline">
            Onboarding
          </a>
          <a href="#consultation" className="hover:text-foreground no-underline">
            Consultation
          </a>
          <span>© {year}</span>
        </div>
      </div>
    </footer>
  );
}
