import React, { useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Copy, Mail, Send } from "lucide-react";
import { flowIn, useScrollReveal } from "@/lib/motion";

const CONSULTATION_ENDPOINT = import.meta.env.VITE_CONSULTATION_ENDPOINT?.trim() || "";
const CONTACT_EMAIL = import.meta.env.VITE_CONTACT_EMAIL?.trim() || "marketing@stratacore.tech";

// `value` is what gets stored and sent; `title` and `detail` are only for display.
const STATION_OPTIONS: readonly { value: string; title: string; detail?: string }[] = [
  { value: "Control Tower (Live Site & Dispatch)", title: "Control Tower", detail: "Live Site & Dispatch" },
  { value: "Gate & Yard Check-In", title: "Gate & Yard Check-In" },
  { value: "Warehouse Floor (Receive, Sort, Pick)", title: "Warehouse Floor", detail: "Receive, Sort, Pick" },
  { value: "Driver Cab & e-POD", title: "Driver Cab & e-POD" },
];

interface FormDataState {
  name: string;
  email: string;
  company: string;
  sites: string;
  stations: string[];
  notes: string;
}

const INITIAL_FORM: FormDataState = {
  name: "",
  email: "",
  company: "",
  sites: "1–3 sites",
  stations: ["Control Tower (Live Site & Dispatch)", "Gate & Yard Check-In"],
  notes: "",
};

function revealConsultation(root: HTMLElement) {
  const left = root.querySelector("[data-reveal='left']");
  if (left) flowIn(left, { y: 60 }, { drift: 3 });

  const form = root.querySelector("[data-reveal='form']");
  if (form) flowIn(form, { x: 80, y: 0 }, { drift: 2 });
}

export function ConsultationSection() {
  const sectionRef = useScrollReveal<HTMLElement>(revealConsultation);
  const formRef = useRef<HTMLFormElement>(null);
  const announcerRef = useRef<HTMLDivElement>(null);
  const [form, setForm] = useState<FormDataState>(INITIAL_FORM);
  const [status, setStatus] = useState<"idle" | "submitting" | "submitted" | "error">("idle");
  const [statusMessage, setStatusMessage] = useState("");
  const [copied, setCopied] = useState(false);

  // Sync aria-invalid & aria-describedby with native :user-invalid (modern-web-guidance: accessible-error-announcement)
  useEffect(() => {
    const formEl = formRef.current;
    if (!formEl) return;

    const flagged = new WeakSet<HTMLElement>();
    const announced = new WeakSet<HTMLElement>();
    let announceTimer: number | undefined;
    let announcedField: HTMLElement | null = null;

    const linkError = (el: HTMLElement, shown: boolean) => {
      const errorId = el.dataset.error;
      if (!errorId) return;
      const ids = (el.getAttribute("aria-describedby") || "")
        .split(/\s+/)
        .filter((id) => id && id !== errorId);
      if (shown) ids.push(errorId);
      if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
      else el.removeAttribute("aria-describedby");
    };

    const announceError = (el: HTMLElement) => {
      const errorId = el.dataset.error;
      if (!errorId || !announcerRef.current) return;
      const errorEl = document.getElementById(errorId);
      if (!errorEl) return;
      const labelEl = formEl.querySelector(`label[for="${el.id}"]`);
      const prefix = labelEl?.textContent ? `${labelEl.textContent.trim()}: ` : "";
      window.clearTimeout(announceTimer);
      announcerRef.current.textContent = "";
      announcedField = el;
      announceTimer = window.setTimeout(() => {
        if (announcerRef.current) {
          announcerRef.current.textContent = `${prefix}${errorEl.textContent?.trim() ?? ""}`;
        }
      }, 400);
    };

    const supportsUserInvalid = CSS.supports("selector(:user-invalid)");

    const syncAria = (el: EventTarget | null, announce = false) => {
      if (!(el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement)) {
        return;
      }
      const isInvalid = supportsUserInvalid
        ? el.matches(":user-invalid")
        : el.classList.contains("user-invalid-fallback");

      if (isInvalid) {
        if (announce && !announced.has(el)) {
          announceError(el);
          announced.add(el);
        }
        el.setAttribute("aria-invalid", "true");
        linkError(el, true);
        flagged.add(el);
      } else if (flagged.has(el) || el.getAttribute("aria-invalid") !== "true") {
        el.setAttribute("aria-invalid", "false");
        linkError(el, false);
        flagged.delete(el);
        announced.delete(el);
        if (announcedField === el && announcerRef.current) {
          window.clearTimeout(announceTimer);
          announcerRef.current.textContent = "";
        }
      }
    };

    // Start every field at aria-invalid="false" so Firefox/Safari don't announce empty required fields on load
    formEl.querySelectorAll("input, select, textarea").forEach((el) => {
      el.setAttribute("aria-invalid", "false");
    });

    const onBlur = (e: Event) => {
      const target = e.target;
      if (
        !supportsUserInvalid &&
        (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)
      ) {
        target.classList.toggle("user-invalid-fallback", !target.validity.valid);
      }
      syncAria(target, true);
    };
    const onInput = (e: Event) => {
      const target = e.target;
      if (
        !supportsUserInvalid &&
        (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) &&
        target.classList.contains("user-invalid-fallback")
      ) {
        target.classList.toggle("user-invalid-fallback", !target.validity.valid);
      }
      syncAria(target, false);
    };
    const onInvalid = (e: Event) => {
      const target = e.target;
      if (target instanceof HTMLElement) {
        if (!supportsUserInvalid) target.classList.add("user-invalid-fallback");
        announced.add(target);
        syncAria(target, false);
      }
    };

    formEl.addEventListener("blur", onBlur, true);
    formEl.addEventListener("input", onInput);
    formEl.addEventListener("invalid", onInvalid, true);

    return () => {
      window.clearTimeout(announceTimer);
      formEl.removeEventListener("blur", onBlur, true);
      formEl.removeEventListener("input", onInput);
      formEl.removeEventListener("invalid", onInvalid, true);
    };
  }, []);

  const toggleStation = (station: string) => {
    setForm((prev) => ({
      ...prev,
      stations: prev.stations.includes(station)
        ? prev.stations.filter((s) => s !== station)
        : [...prev.stations, station],
    }));
  };

  const buildSummaryText = () =>
    [
      `Name: ${form.name}`,
      `Work Email: ${form.email}`,
      `Company: ${form.company}`,
      `Site Scale: ${form.sites}`,
      `Stations: ${form.stations.join(", ") || "Not specified"}`,
      `Notes: ${form.notes || "None"}`,
    ].join("\n");

  const mailtoHref = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
    `CoreLogistics Consultation Request: ${form.company || form.name}`,
  )}&body=${encodeURIComponent(buildSummaryText())}`;

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formEl = formRef.current;
    if (!formEl) return;

    if (!formEl.checkValidity()) {
      const firstInvalid = formEl.querySelector<HTMLElement>(":invalid");
      firstInvalid?.focus();
      formEl.reportValidity();
      return;
    }

    setStatus("submitting");
    setStatusMessage("");

    if (CONSULTATION_ENDPOINT) {
      try {
        const res = await fetch(CONSULTATION_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...form,
            submittedAt: new Date().toISOString(),
          }),
        });
        if (!res.ok) {
          throw new Error(`Request failed (${res.status})`);
        }
        setStatus("submitted");
        setStatusMessage(
          "Your consultation request has been received. Our operations team will follow up with proposed times.",
        );
      } catch {
        setStatus("error");
        setStatusMessage(
          "We could not reach the consultation endpoint right now. Use the direct email option below to send your request immediately.",
        );
      }
      return;
    }

    // No external webhook configured: confirm details and provide direct mailto + copy handoff
    setStatus("submitted");
    setStatusMessage(
      "Your consultation brief is ready. Send it directly via email or copy the summary below so our team can schedule your site walkthrough.",
    );
  };

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(buildSummaryText());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section
      ref={sectionRef}
      id="consultation"
      aria-labelledby="consultation-heading"
      className="relative scroll-mt-24 py-20 sm:py-28 px-4 sm:px-6"
    >
      <div ref={announcerRef} aria-live="polite" className="visually-hidden" />

      <div className="max-w-6xl mx-auto grid lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Left: Direct Consultation Context */}
        <div data-reveal="left" className="lg:col-span-5">
          <h2
            id="consultation-heading"
            className="text-3xl sm:text-5xl font-extrabold tracking-[-0.03em] text-foreground leading-[1.08] text-balance"
          >
            Schedule a site consultation
          </h2>
          <p className="mt-4 text-base sm:text-lg text-muted-foreground leading-relaxed">
            Tell us about your distribution sites, dock volume, and which stations you want to
            unify. We will prepare a tailored walkthrough using your real operational flow.
          </p>

          <div className="mt-8 glass-panel rounded-[20px] p-6 space-y-5">
            <div>
              <p className="text-xs font-semibold text-muted-foreground">Direct email</p>
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="mt-1 inline-flex items-center gap-2 text-base font-semibold text-[var(--cl-blue)] hover:underline"
              >
                <Mail className="w-4 h-4" aria-hidden="true" />
                <span>{CONTACT_EMAIL}</span>
              </a>
            </div>
            <div className="pt-4 border-t border-[var(--cl-border)]">
              <p className="text-xs font-semibold text-muted-foreground">
                What happens on the call
              </p>
              <ul className="mt-2 space-y-2 pl-5 text-sm text-foreground/90 list-disc marker:text-[var(--cl-blue)] m-0">
                <li>Review your yard layout, dock doors, and current dispatch bottlenecks</li>
                <li>Live guided demonstration of Control Tower, Gate, Warehouse, and Driver</li>
                <li>Scoping a private pilot tailored to your site and hardware</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Right: Accessible Consultation Form */}
        <div data-reveal="form" className="lg:col-span-7 glass-panel rounded-[24px] p-6 sm:p-8">
          {status === "submitted" ? (
            <div className="py-4 space-y-5" role="status">
              <div className="inline-flex items-center gap-2.5 text-[var(--cl-green)] font-bold text-lg">
                <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
                <span>Consultation brief prepared</span>
              </div>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                {statusMessage}
              </p>
              <pre className="data-mono text-xs sm:text-sm p-4 rounded-[14px] bg-black/[0.04] dark:bg-white/[0.05] border border-[var(--cl-border)] whitespace-pre-wrap text-foreground">
                {buildSummaryText()}
              </pre>
              <div className="flex flex-wrap gap-3">
                <a
                  href={mailtoHref}
                  className="cl-btn-primary inline-flex items-center gap-2 px-5 py-3 text-sm no-underline"
                >
                  <Mail className="w-4 h-4" aria-hidden="true" />
                  <span>Open in Email Client</span>
                </a>
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="cl-btn-ghost inline-flex items-center gap-2 px-4 py-3 text-sm cursor-pointer"
                >
                  <Copy className="w-4 h-4" aria-hidden="true" />
                  <span>{copied ? "Copied to clipboard" : "Copy Brief"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStatus("idle");
                    setStatusMessage("");
                  }}
                  className="text-sm font-semibold text-muted-foreground hover:text-foreground px-3 py-2 cursor-pointer"
                >
                  Edit details
                </button>
              </div>
            </div>
          ) : (
            <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-5">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="consult-name" className="block text-sm font-semibold text-foreground mb-1">
                    Full name
                  </label>
                  <input
                    id="consult-name"
                    name="name"
                    type="text"
                    required
                    autoComplete="name"
                    placeholder="Alex Rivera"
                    data-error="consult-name-error"
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    className="cl-input w-full px-3.5 py-2.5 text-sm"
                  />
                  <div id="consult-name-error" className="cl-error-msg">
                    <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Please enter your full name.</span>
                  </div>
                </div>

                <div>
                  <label htmlFor="consult-email" className="block text-sm font-semibold text-foreground mb-1">
                    Work email
                  </label>
                  {/* Hint sits below the input so both columns' inputs line up in the row */}
                  <input
                    id="consult-email"
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="alex@depot-ops.com"
                    aria-describedby="consult-email-hint"
                    data-error="consult-email-error"
                    value={form.email}
                    onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                    className="cl-input w-full px-3.5 py-2.5 text-sm"
                  />
                  <span id="consult-email-hint" className="block text-xs text-muted-foreground mt-1.5">
                    Format: you@company.com
                  </span>
                  <div id="consult-email-error" className="cl-error-msg">
                    <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Enter a valid work email address (e.g. you@company.com).</span>
                  </div>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="consult-company" className="block text-sm font-semibold text-foreground mb-1">
                    Company or operator name
                  </label>
                  <input
                    id="consult-company"
                    name="company"
                    type="text"
                    required
                    autoComplete="organization"
                    placeholder="Northgate Distribution"
                    data-error="consult-company-error"
                    value={form.company}
                    onChange={(e) => setForm((p) => ({ ...p, company: e.target.value }))}
                    className="cl-input w-full px-3.5 py-2.5 text-sm"
                  />
                  <div id="consult-company-error" className="cl-error-msg">
                    <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Please enter your company or site name.</span>
                  </div>
                </div>

                <div>
                  <label htmlFor="consult-sites" className="block text-sm font-semibold text-foreground mb-1">
                    Distribution sites
                  </label>
                  <select
                    id="consult-sites"
                    name="sites"
                    value={form.sites}
                    onChange={(e) => setForm((p) => ({ ...p, sites: e.target.value }))}
                    className="cl-input w-full px-3.5 py-2.5 text-sm"
                  >
                    <option value="1 site">1 distribution site</option>
                    <option value="1–3 sites">2–3 distribution sites</option>
                    <option value="4–10 sites">4–10 distribution sites</option>
                    <option value="10+ sites">10+ regional hubs</option>
                  </select>
                </div>
              </div>

              {/* No m-0 here: it would cancel the form's space-y gap below the stations */}
              <fieldset className="min-w-0 border-0 p-0">
                <legend className="text-sm font-semibold text-foreground mb-2">
                  Stations you want to connect
                </legend>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {STATION_OPTIONS.map((option) => {
                    const checked = form.stations.includes(option.value);
                    return (
                      <label
                        key={option.value}
                        className="flex items-start gap-3 px-3.5 py-3 rounded-[12px] border border-[var(--cl-border-strong)] bg-[var(--cl-surface-subtle)] cursor-pointer transition-colors duration-200 hover:border-[var(--cl-blue)] has-[:checked]:border-[var(--cl-blue)] has-[:checked]:bg-[color-mix(in_srgb,var(--cl-blue)_9%,transparent)]"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleStation(option.value)}
                          className="mt-0.5 w-4 h-4 shrink-0 rounded accent-[var(--cl-blue)] cursor-pointer"
                        />
                        <span className="flex flex-col gap-0.5 min-w-0">
                          <span className="text-sm font-semibold text-foreground leading-snug">
                            {option.title}
                          </span>
                          {option.detail && (
                            <span className="text-xs text-muted-foreground leading-snug">
                              {option.detail}
                            </span>
                          )}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <div>
                <label htmlFor="consult-notes" className="block text-sm font-semibold text-foreground mb-1">
                  Operational goals or site details (optional)
                </label>
                <textarea
                  id="consult-notes"
                  name="notes"
                  rows={3}
                  placeholder="Share your dock count, daily truck volume, or specific workflow handoffs you want to streamline."
                  value={form.notes}
                  onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                  className="cl-input w-full px-3.5 py-2.5 text-sm resize-y"
                />
              </div>

              {status === "error" && (
                <div
                  role="alert"
                  className="rounded-[12px] p-3.5 bg-[var(--cl-error-bg)] text-[var(--cl-error-ink)] text-sm flex items-start gap-2.5"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="m-0">{statusMessage}</p>
                    <a href={mailtoHref} className="inline-block mt-2 font-semibold underline">
                      Send directly via email
                    </a>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                <button
                  type="submit"
                  disabled={status === "submitting"}
                  className="cl-btn-primary inline-flex items-center gap-2 px-6 py-3 text-sm cursor-pointer disabled:opacity-60"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {status === "submitting" ? "Sending request..." : "Request Consultation"}
                  </span>
                </button>
                <p className="text-xs text-muted-foreground m-0">
                  Private consultation only. No public login or shared sandbox.
                </p>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
