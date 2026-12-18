import { Bot, Check, Sparkles } from "lucide-react";
import { scrubTimeline, useScrollReveal } from "@/lib/motion";

// Illustrative values only. The live app shows the records from the operation it is running.
const EVENTS = [
  { time: "14:02", text: "Trip TR-2281 ETA moved 47 min later", flagged: true },
  { time: "14:01", text: "Trip TR-2279 departed Warehouse North" },
  { time: "13:58", text: "Trip TR-2274 dispatched to a driver" },
  { time: "13:55", text: "Trip TR-2270 completed at Gate 2" },
  { time: "13:49", text: "Trip TR-2266 arrived at stop 3 of 4" },
];

const CHECKS = [
  "Trip ETA unchanged since the proposal",
  "Appointment still in its original window",
  "Next free window still open",
];

const FACTS = [
  {
    title: "Re-checked on apply",
    body: "Apply re-checks the facts behind the proposal. If the yard has moved on, the card is re-issued as a new revision and the old one stays on record.",
  },
  {
    title: "Autonomy with a fence",
    body: "Auto-Pilot runs only low and medium appointment reschedules. Dock swaps and high or critical disruptions always wait for Tower.",
  },
  {
    title: "Every decision on record",
    body: "Each card shows who applied or dismissed it. Auto-Pilot changes are recorded as System, so nothing changes without a trace.",
  },
  {
    title: "Read-only chat",
    body: "Ask which trips are late or which docks are free. Answers cite the records they came from and link to the right screen. Chat cannot apply anything.",
  },
] as const;

function EventFeed() {
  return (
    <div className="flex flex-col gap-5 p-5 sm:p-7 border-b lg:border-b-0 lg:border-r border-[var(--cl-border)]">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-bold text-foreground m-0">Live trip events</p>
        <p className="text-xs text-muted-foreground m-0 tabular-nums">Watching 9 event types</p>
      </div>

      <ol className="list-none p-0 m-0 flex flex-col gap-1">
        {EVENTS.map((event) => (
          <li
            key={event.time}
            data-reveal="event"
            className={`flex gap-3 rounded-[12px] px-3 py-2.5 ${
              event.flagged ? "bg-[color-mix(in_srgb,var(--cl-orange)_12%,transparent)]" : ""
            }`}
          >
            <span className="w-10 shrink-0 pt-0.5 text-xs text-muted-foreground tabular-nums">{event.time}</span>
            <span className="text-sm text-foreground leading-snug">{event.text}</span>
          </li>
        ))}
      </ol>

      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-foreground m-0">Auto-Pilot is on</p>
          <p className="text-xs text-muted-foreground m-0 mt-0.5">Low and medium reschedules only</p>
        </div>
        <span className="rounded-full px-2.5 py-1 text-[11px] font-bold text-[var(--cl-green)] bg-[color-mix(in_srgb,var(--cl-green)_14%,transparent)]">
          On
        </span>
      </div>

      <div className="mt-auto flex flex-col gap-2.5 border-t border-[var(--cl-border)] pt-5 text-sm">
        <p
          data-reveal="chat"
          className="m-0 ml-auto w-fit max-w-[80%] rounded-[14px] px-3.5 py-2 text-foreground bg-[color-mix(in_srgb,var(--cl-blue)_14%,transparent)]"
        >
          Which trips are late?
        </p>
        <div
          data-reveal="chat"
          className="max-w-[92%] rounded-[14px] px-3.5 py-2.5 text-foreground leading-relaxed bg-black/[0.04] dark:bg-white/[0.06]"
        >
          <p className="m-0">Two trips are past the on-time tolerance:</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {["Trip TR-2281", "Trip TR-2274"].map((label) => (
              <span
                key={label}
                className="rounded-full px-2.5 py-1 text-[11px] font-semibold text-muted-foreground bg-black/[0.05] dark:bg-white/[0.08] tabular-nums"
              >
                {label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function DetailRow({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="grid grid-cols-[6.5rem_1fr] gap-4 border-t border-[var(--cl-border)] py-3.5">
      <dt className="text-sm text-muted-foreground m-0">{label}</dt>
      <dd className="text-sm text-foreground leading-relaxed m-0">
        {value}
        {note && <span className="mt-1 block text-xs text-muted-foreground">{note}</span>}
      </dd>
    </div>
  );
}

function Recommendation() {
  return (
    <div className="flex flex-col gap-6 p-5 sm:p-7">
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

      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-[var(--cl-orange)] bg-[color-mix(in_srgb,var(--cl-orange)_14%,transparent)]">
            HIGH
          </span>
          <span className="text-xs text-muted-foreground tabular-nums">Revision 2 · Trip TR-2281 · 4 min ago</span>
        </div>
        <h3 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] leading-[1.1] text-foreground m-0">
          Late inbound will leave Dock D03 idle
        </h3>
      </div>

      <dl className="m-0 flex flex-col">
        <DetailRow label="Root cause" value="ETA moved past the booked dock window." />
        <DetailRow label="Impact" value="The door sits empty while outbound loads wait." />
        <DetailRow
          label="Proposed"
          value="Move appointment APT-4410 to the next free window, 11:30 to 12:30."
          note="Auto-Pilot skips high severity. Tower decides."
        />
      </dl>

      <div>
        <p className="text-sm font-bold text-foreground m-0 mb-3">Checked against the live yard</p>
        <ul className="list-none p-0 m-0 flex flex-col gap-2.5">
          {CHECKS.map((label) => (
            <li key={label} className="flex items-center gap-2.5 text-sm text-foreground">
              <span
                data-reveal="check"
                className="w-5 h-5 shrink-0 rounded-full inline-flex items-center justify-center text-[var(--cl-green)] bg-[color-mix(in_srgb,var(--cl-green)_16%,transparent)]"
              >
                <Check className="w-3 h-3" strokeWidth={3} aria-hidden="true" />
              </span>
              {label}
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-[var(--cl-border)] pt-5">
        <p className="m-0 max-w-[30ch] text-xs text-muted-foreground">Apply re-checks the yard before anything moves.</p>
        <div className="flex items-center gap-2">
          <span className="cl-btn-ghost inline-flex items-center px-4 py-2 text-sm">Dismiss</span>
          <span className="cl-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-sm">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            Apply
          </span>
        </div>
      </div>
    </div>
  );
}

function revealCopilot(root: HTMLElement) {
  const stage = root.querySelector("[data-reveal='stage']");
  if (!stage) return;

  const head = stage.querySelector("[data-reveal='head']");
  const workspace = stage.querySelector("[data-reveal='workspace']");
  const events = stage.querySelectorAll("[data-reveal='event']");
  const checks = stage.querySelectorAll("[data-reveal='check']");
  const chat = stage.querySelectorAll("[data-reveal='chat']");
  const facts = stage.querySelectorAll("[data-reveal='fact']");

  // One scrubbed timeline for the whole feature. The checks tick through in order, which is the
  // single authored moment: the copilot's checks pass before the decision is offered.
  scrubTimeline(stage, (tl) => {
    if (head) tl.from(head, { autoAlpha: 0, y: 28, ease: "expo.out", duration: 0.3 }, 0);
    if (workspace) tl.from(workspace, { autoAlpha: 0, y: 60, ease: "expo.out", duration: 0.5 }, 0.1);
    tl.from(events, { autoAlpha: 0, y: 14, ease: "expo.out", duration: 0.3, stagger: 0.06 }, 0.3);
    tl.from(checks, { autoAlpha: 0, scale: 0.4, ease: "expo.out", duration: 0.3, stagger: 0.14 }, 0.5);
    tl.from(chat, { autoAlpha: 0, y: 12, ease: "expo.out", duration: 0.3, stagger: 0.1 }, 0.6);
    tl.from(facts, { autoAlpha: 0, y: 24, ease: "expo.out", duration: 0.35, stagger: 0.1 }, 0.7);
  });
}

export function CopilotSection() {
  const sectionRef = useScrollReveal<HTMLElement>(revealCopilot);

  return (
    <section
      ref={sectionRef}
      id="copilot"
      aria-labelledby="copilot-heading"
      className="relative scroll-mt-24 py-24 sm:py-32 px-4 sm:px-6"
    >
      <div data-reveal="stage" className="max-w-6xl mx-auto">
        <div data-reveal="head" className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr] lg:items-end mb-12 sm:mb-14">
          <h2
            id="copilot-heading"
            className="text-4xl sm:text-6xl font-extrabold tracking-[-0.03em] text-foreground leading-[1.02] text-balance"
          >
            The Copilot explains each disruption, then checks the fix before anything moves.
          </h2>
          <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-[48ch]">
            It watches live trip events as they happen, works out the root cause and impact, and proposes the
            exact change. Nothing moves until a planner applies it, unless Auto-Pilot handles a low-risk
            reschedule.
          </p>
        </div>

        <div data-reveal="workspace" className="glass-panel rounded-[28px] grid lg:grid-cols-[0.8fr_1.2fr]">
          <EventFeed />
          <Recommendation />
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Illustrative example. The live app shows the records from your own operation.
        </p>

        <ul className="list-none p-0 m-0 mt-14 sm:mt-16 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {FACTS.map((fact) => (
            <li key={fact.title} data-reveal="fact" className="border-t border-[var(--cl-border)] pt-5">
              <h3 className="text-base sm:text-lg font-bold tracking-[-0.01em] text-foreground m-0">{fact.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground leading-relaxed m-0">{fact.body}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
