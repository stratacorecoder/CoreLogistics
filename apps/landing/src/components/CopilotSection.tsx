import { Bot, MessageSquare, Radar, ShieldCheck, Sparkles, Zap } from "lucide-react";
import { flowIn, scrubEach, useScrollReveal } from "@/lib/motion";

const CAPABILITIES = [
  {
    icon: Radar,
    title: "Watches the live operation",
    body: "Follows trip issues, updates, dispatches, departures, arrivals, stop handoffs, completions, and cancellations as they happen. Heartbeat, backlog, and failed jobs stay visible.",
  },
  {
    icon: Sparkles,
    title: "Explains what went wrong",
    body: "Every recommendation gives a severity, the root cause, the impact, and the exact effects it proposes, such as moving a dock or rescheduling an appointment.",
  },
  {
    icon: ShieldCheck,
    title: "Safe one-click apply",
    body: "Apply re-checks the facts the recommendation was built on and rejects stale revisions. If the yard has moved on, the card stays so you can read the new one.",
  },
  {
    icon: Zap,
    title: "Auto-Pilot, tightly scoped",
    body: "Only low and medium appointment reschedules run automatically. Dock swaps and high or critical disruptions always stay on the card for Tower.",
  },
  {
    icon: MessageSquare,
    title: "Ask the operation",
    body: "Ask what needs you, which trips are late, or which docks are free. Answers cite the records they came from and link to the right screen. Chat is read-only.",
  },
] as const;

function CopilotPreview() {
  return (
    <div className="glass-panel flex flex-1 flex-col gap-5 rounded-[24px] p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className="w-9 h-9 rounded-[10px] inline-flex items-center justify-center text-white shrink-0"
            style={{ background: "linear-gradient(135deg, #0066cc, #5856d6)" }}
            aria-hidden="true"
          >
            <Bot className="w-4 h-4" />
          </span>
          <div>
            <p className="text-sm font-bold text-foreground m-0">Agentic Copilot</p>
            <p className="text-xs text-muted-foreground m-0 mt-0.5">Control Tower</p>
          </div>
        </div>
        <span className="text-xs font-medium text-muted-foreground">Sample view</span>
      </div>

      <div aria-hidden="true" className="pointer-events-none flex flex-1 flex-col gap-4">
        <div data-seq className="rounded-[18px] border border-[var(--cl-border)] bg-[var(--cl-surface-subtle)] p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-[var(--cl-orange)] bg-[color-mix(in_srgb,var(--cl-orange)_14%,transparent)]">
              HIGH
            </span>
            <span className="text-xs text-muted-foreground">Revision 2 · 4 min ago</span>
          </div>
          <p className="text-sm font-bold text-foreground m-0">Late inbound will leave Dock D03 idle</p>
          <div className="rounded-[12px] bg-black/[0.03] dark:bg-white/[0.05] p-3 space-y-1.5 text-xs text-muted-foreground leading-relaxed">
            <p className="m-0">
              <span className="font-semibold text-foreground">Cause: </span>
              ETA moved past the booked dock window.
            </p>
            <p className="m-0">
              <span className="font-semibold text-foreground">Impact: </span>
              The door sits empty while outbound loads wait.
            </p>
          </div>
          <p className="text-xs font-semibold text-foreground m-0">Proposed: reschedule appointment to the next free window</p>
          <p className="text-[11px] text-muted-foreground m-0">
            Auto-Pilot skips high severity. Tower decides.
          </p>
          <div className="flex items-center justify-end gap-2">
            <span className="cl-btn-ghost inline-flex items-center px-3 py-1.5 text-xs">Dismiss</span>
            <span className="cl-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs">
              <Sparkles className="w-3.5 h-3.5" />
              1-Click Apply
            </span>
          </div>
        </div>

        {/* The conversation sits at the bottom of the panel, like a live chat */}
        <div className="mt-auto space-y-2.5 text-xs">
          <div data-seq className="ml-auto w-fit max-w-[80%] rounded-[12px] px-3 py-2 text-foreground bg-[color-mix(in_srgb,var(--cl-blue)_14%,transparent)]">
            Which trips are late?
          </div>
          <div data-seq className="max-w-[92%] rounded-[12px] px-3 py-2.5 text-foreground leading-relaxed bg-black/[0.04] dark:bg-white/[0.06]">
            Two active trips are past the on-time tolerance. Both are listed with their ETA and dock.
            <div className="mt-2 flex flex-wrap gap-1.5">
              <span className="rounded-full px-2.5 py-1 text-[11px] font-semibold text-[var(--cl-blue)] bg-[color-mix(in_srgb,var(--cl-blue)_12%,transparent)]">
                Open in Dispatch
              </span>
              <span className="rounded-full px-2.5 py-1 text-[11px] font-semibold text-[var(--cl-blue)] bg-[color-mix(in_srgb,var(--cl-blue)_12%,transparent)]">
                Show on live site
              </span>
            </div>
          </div>
        </div>
      </div>

      <p className="mt-auto text-[11px] text-muted-foreground m-0">
        Illustrative example. The live app shows the records from your own operation.
      </p>
    </div>
  );
}

function revealCopilot(root: HTMLElement) {
  const head = root.querySelector("[data-reveal='head']");
  if (head) flowIn(head, {}, { drift: 3 });

  // Both columns share one row element, so they get one transform and stay level at every scroll
  // position. Animating each column separately let the preview drift away from the list.
  const row = root.querySelector("[data-reveal='row']");
  if (row) flowIn(row, { y: 80 }, { drift: 4 });

  // Items rise in the same way as the other sections, instead of sliding in from the side.
  const list = root.querySelector("[data-reveal='list']");
  if (list) scrubEach(list.querySelectorAll("[data-reveal='item']"), { y: 30 });

  // The card and chat bubbles resolve in sequence as you scroll.
  const preview = root.querySelector("[data-reveal='preview']");
  if (preview) scrubEach(preview.querySelectorAll("[data-seq]"), { y: 24 }, { start: 80, end: 50 });
}

export function CopilotSection() {
  const sectionRef = useScrollReveal<HTMLElement>(revealCopilot);

  return (
    <section
      ref={sectionRef}
      id="copilot"
      aria-labelledby="copilot-heading"
      className="relative scroll-mt-24 py-20 sm:py-28 px-4 sm:px-6"
    >
      <div className="max-w-6xl mx-auto">
        <div data-reveal="head" className="max-w-3xl mb-10">
          <h2
            id="copilot-heading"
            className="text-3xl sm:text-5xl font-extrabold tracking-[-0.03em] text-foreground leading-[1.08] text-balance"
          >
            A copilot that watches the yard and proposes the fix
          </h2>
          <p className="mt-4 text-base sm:text-lg text-muted-foreground leading-relaxed max-w-[68ch]">
            When a trip slips or a dock stalls, the Copilot works out what changed and what to do
            about it. Planners stay in control: they review each proposal and apply it with one click,
            or let Auto-Pilot handle only the low-risk cases.
          </p>
        </div>

        {/* Same two-panel structure as the consultation section; both columns share one height and one reveal */}
        <div
          data-reveal="row"
          className="grid lg:grid-cols-[1fr_1.05fr] gap-6 lg:gap-8 items-stretch"
        >
          <div data-reveal="list" className="glass-panel rounded-[24px] p-5 sm:p-7">
            <ol className="list-none p-0 m-0 divide-y divide-[var(--cl-border)]">
              {CAPABILITIES.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.title} data-reveal="item" className="flex gap-4 py-5 first:pt-0 last:pb-0">
                    <span className="w-9 h-9 rounded-[10px] inline-flex items-center justify-center shrink-0 bg-[color-mix(in_srgb,var(--cl-blue)_14%,transparent)] text-[var(--cl-blue)]">
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="text-base font-bold tracking-[-0.01em] text-foreground m-0">{item.title}</h3>
                      <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed m-0">{item.body}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>

          <div data-reveal="preview" className="flex flex-col">
            <CopilotPreview />
          </div>
        </div>
      </div>
    </section>
  );
}
