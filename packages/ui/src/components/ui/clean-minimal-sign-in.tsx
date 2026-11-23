import type { AppRoleId, RegisterInput } from "@corelogistics/contracts";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ChevronDown, Eye, EyeOff, Lock, Phone, ShieldCheck, User, UserPlus } from "lucide-react";
import { useRef, useState } from "react";
import { DEMO_ACCOUNTS } from "../../auth.js";
import { useSignInMotion } from "../../motion.js";

gsap.registerPlugin(useGSAP);

const PRIMARY_IDS = ["ava", "rico", "mina", "jose"];
const PRIMARY = DEMO_ACCOUNTS.filter((a) => PRIMARY_IDS.includes(a.username));
const MORE = DEMO_ACCOUNTS.filter((a) => !PRIMARY_IDS.includes(a.username));

export function SignIn2({
  onSubmit,
  onRegister,
  defaultRole = "driver",
}: {
  onSubmit: (username: string, password: string) => Promise<void>;
  onRegister?: (input: RegisterInput) => Promise<void>;
  defaultRole?: AppRoleId;
}) {
  const [mode, setMode] = useState<"signin" | "register">("signin");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [morePick, setMorePick] = useState("");

  // Registration state
  const [regName, setRegName] = useState("");
  const [regUsername, setRegUsername] = useState("");
  const [regRole, setRegRole] = useState<AppRoleId>(defaultRole);
  const [regPhone, setRegPhone] = useState("");
  const [regLicenseClass, setRegLicenseClass] = useState("CE");
  const [regLicenseExpiry, setRegLicenseExpiry] = useState("2028-12-31");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirm, setRegConfirm] = useState("");

  const stageRef = useRef<HTMLDivElement>(null);
  const firstRenderRef = useRef(true);
  useSignInMotion(stageRef);

  useGSAP(
    () => {
      if (firstRenderRef.current) {
        firstRenderRef.current = false;
        return;
      }
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(".signin-form .signin-field, .signin-form .signin-submit, .signin-stations", {
          y: 10,
          autoAlpha: 0,
          duration: 0.22,
          stagger: 0.03,
          ease: "power2.out",
          clearProps: "all",
        });
        gsap.fromTo(
          ".signin-mode-tab.is-on",
          { scale: 0.96 },
          { scale: 1, duration: 0.18, ease: "power2.out", clearProps: "transform" },
        );
      });
      return () => mm.revert();
    },
    { scope: stageRef, dependencies: [mode] },
  );

  const switchMode = (next: "signin" | "register") => {
    setMode(next);
    setError("");
  };

  const signInAs = async (nextUsername: string, nextPassword: string) => {
    const id = nextUsername.trim();
    setUsername(nextUsername);
    setPassword(nextPassword);
    if (!id || !nextPassword) {
      setError("Enter both username and password.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await onSubmit(id, nextPassword);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async () => {
    if (!onRegister) return;
    const name = regName.trim();
    const uname = regUsername.trim();
    if (name.length < 2) {
      setError("Enter your full name (at least 2 characters).");
      return;
    }
    if (uname.length < 2) {
      setError("Enter a username (at least 2 characters).");
      return;
    }
    if (regPassword.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (regPassword !== regConfirm) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await onRegister({
        name,
        username: uname,
        password: regPassword,
        role: regRole,
        ...(regRole === "driver"
          ? {
              phone: regPhone.trim(),
              licenseClass: regLicenseClass.trim() || "CE",
              licenseExpiry: regLicenseExpiry || "2028-12-31",
            }
          : {}),
      });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="signin-stage" ref={stageRef}>
      <div className="signin-card">
        {/* Brand Header */}
        <div className="signin-brand">
          <div className="signin-identity">
            <span className="signin-mark">CL</span>
            <div className="signin-title">CoreLogistics</div>
          </div>
          <span className="signin-version">v2.4 · PROD</span>
          <p className="signin-sub">Fleet, yard &amp; warehouse operations console</p>
        </div>

        {onRegister ? (
          <div className="signin-mode-tabs" role="tablist" aria-label="Authentication mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "signin"}
              className={`signin-mode-tab${mode === "signin" ? " is-on" : ""}`}
              onClick={() => switchMode("signin")}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "register"}
              className={`signin-mode-tab${mode === "register" ? " is-on" : ""}`}
              onClick={() => switchMode("register")}
            >
              Create account
            </button>
          </div>
        ) : null}

        {mode === "register" && onRegister ? (
          <form
            className="signin-form"
            onSubmit={(e) => {
              e.preventDefault();
              void handleRegister();
            }}
          >
            <div className="signin-fields">
              <div className="signin-field">
                <label htmlFor="register-name">Full name</label>
                <div className="signin-control">
                  <UserPlus aria-hidden />
                  <input
                    id="register-name"
                    placeholder="e.g. Carlo Reyes"
                    type="text"
                    autoComplete="name"
                    autoFocus
                    value={regName}
                    onChange={(e) => {
                      setRegName(e.target.value);
                      setError("");
                    }}
                  />
                </div>
              </div>

              <div className="signin-grid-2">
                <div className="signin-field">
                  <label htmlFor="register-username">Username</label>
                  <div className="signin-control">
                    <User aria-hidden />
                    <input
                      id="register-username"
                      placeholder="carlo.reyes"
                      type="text"
                      autoComplete="username"
                      value={regUsername}
                      onChange={(e) => {
                        setRegUsername(e.target.value);
                        setError("");
                      }}
                    />
                  </div>
                </div>

                <div className="signin-field">
                  <label htmlFor="register-role">Station role</label>
                  <div className="signin-select-wrap">
                    <select
                      id="register-role"
                      value={regRole}
                      onChange={(e) => setRegRole(e.target.value as AppRoleId)}
                    >
                      <option value="driver">Driver</option>
                      <option value="warehouse">Warehouse</option>
                      <option value="gate">Gate / Yard</option>
                      <option value="tower">Control Tower</option>
                    </select>
                    <ChevronDown aria-hidden />
                  </div>
                </div>
              </div>

              {regRole === "driver" ? (
                <div className="signin-grid-2">
                  <div className="signin-field">
                    <label htmlFor="register-phone">Mobile number</label>
                    <div className="signin-control">
                      <Phone aria-hidden />
                      <input
                        id="register-phone"
                        placeholder="+63 917 555 0199"
                        type="tel"
                        autoComplete="tel"
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="signin-field">
                    <label htmlFor="register-license">License class</label>
                    <div className="signin-control">
                      <ShieldCheck aria-hidden />
                      <input
                        id="register-license"
                        placeholder="CE"
                        type="text"
                        value={regLicenseClass}
                        onChange={(e) => setRegLicenseClass(e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              ) : null}

              {regRole === "driver" ? (
                <div className="signin-field">
                  <label htmlFor="register-expiry">License expiry</label>
                  <input
                    id="register-expiry"
                    type="date"
                    className="signin-date-input"
                    value={regLicenseExpiry}
                    onChange={(e) => setRegLicenseExpiry(e.target.value)}
                  />
                </div>
              ) : null}

              <div className="signin-grid-2">
                <div className="signin-field">
                  <label htmlFor="register-password">Passcode</label>
                  <div className="signin-control">
                    <Lock aria-hidden />
                    <input
                      id="register-password"
                      placeholder="Min 6 characters"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      value={regPassword}
                      onChange={(e) => {
                        setRegPassword(e.target.value);
                        setError("");
                      }}
                    />
                    <button
                      type="button"
                      className="signin-reveal"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      onClick={() => setShowPassword((v) => !v)}
                    >
                      {showPassword ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
                    </button>
                  </div>
                </div>

                <div className="signin-field">
                  <label htmlFor="register-confirm">Confirm passcode</label>
                  <div className="signin-control">
                    <Lock aria-hidden />
                    <input
                      id="register-confirm"
                      placeholder="Repeat passcode"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      value={regConfirm}
                      onChange={(e) => {
                        setRegConfirm(e.target.value);
                        setError("");
                      }}
                    />
                  </div>
                </div>
              </div>

              {error ? <div className="signin-error" role="alert">{error}</div> : null}
            </div>

            <button type="submit" className="signin-submit" disabled={busy}>
              {busy ? "Creating account…" : "Create account & sign in"}
            </button>
          </form>
        ) : (
          <>
            <form
              className="signin-form"
              onSubmit={(e) => {
                e.preventDefault();
                void signInAs(username, password);
              }}
            >
              <div className="signin-fields">
                <div className="signin-field">
                  <label htmlFor="signin-username">Operator ID</label>
                  <div className="signin-control">
                    <User aria-hidden />
                    <input
                      id="signin-username"
                      placeholder="Username"
                      type="text"
                      name="username"
                      autoComplete="username"
                      autoFocus
                      value={username}
                      onChange={(e) => {
                        setUsername(e.target.value);
                        setError("");
                      }}
                    />
                  </div>
                </div>

                <div className="signin-field">
                  <label htmlFor="signin-password">Passcode</label>
                  <div className="signin-control">
                    <Lock aria-hidden />
                    <input
                      id="signin-password"
                      placeholder="Password"
                      type={showPassword ? "text" : "password"}
                      name="password"
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setError("");
                      }}
                    />
                    <button
                      type="button"
                      className="signin-reveal"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      onClick={() => setShowPassword((v) => !v)}
                    >
                      {showPassword ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
                    </button>
                  </div>
                </div>

                {error ? <div className="signin-error" role="alert">{error}</div> : null}
              </div>

              <button type="submit" className="signin-submit" disabled={busy}>
                {busy ? "Authenticating session…" : "Sign in to terminal"}
              </button>
            </form>

            {DEMO_ACCOUNTS.length > 0 ? (
              <div className="signin-stations">
                <div className="signin-stations-head">
                  <span>Assigned demo stations</span>
                  <span>1-click login</span>
                </div>

                <div className="signin-station-grid">
                  {PRIMARY.map((a) => (
                    <button
                      key={a.username}
                      type="button"
                      className="signin-station"
                      disabled={busy}
                      onClick={() => {
                        setMorePick("");
                        void signInAs(a.username, a.password);
                      }}
                    >
                      <span className="signin-station-title">{a.title}</span>
                      <span className="signin-station-meta">{a.name} ({a.username})</span>
                    </button>
                  ))}
                </div>

                {MORE.length > 0 ? (
                  <div className="signin-more">
                    <select
                      aria-label="More fleet driver accounts"
                      value={morePick}
                      disabled={busy}
                      onChange={(e) => {
                        const id = e.target.value;
                        setMorePick(id);
                        const account = MORE.find((a) => a.username === id);
                        if (account) void signInAs(account.username, account.password);
                      }}
                    >
                      <option value="">Select active truck driver account…</option>
                      {MORE.map((a) => (
                        <option key={a.username} value={a.username}>
                          {a.name} · {a.username} ({a.title})
                        </option>
                      ))}
                    </select>
                    <ChevronDown aria-hidden />
                  </div>
                ) : null}
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
