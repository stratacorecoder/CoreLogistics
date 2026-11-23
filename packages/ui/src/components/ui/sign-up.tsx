import type { AppRoleId, RegisterInput, SetupInput } from "@corelogistics/contracts";
import confetti from "canvas-confetti";
import type { CreateTypes as ConfettiInstance, GlobalOptions as ConfettiGlobalOptions, Options as ConfettiOptions } from "canvas-confetti";
import { cva, type VariantProps } from "class-variance-authority";
import { AnimatePresence, motion, MotionConfig, type Transition, useInView, type Variants } from "framer-motion";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader,
  Lock,
  PartyPopper,
  ShieldCheck,
  Truck,
  User,
  UserPlus,
} from "lucide-react";
import React, {
  Children,
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { DEMO_ACCOUNTS } from "../../auth.tsx";
import { cn } from "../../lib/utils.ts";

// --- CONFETTI LOGIC ---
type ConfettiApi = { fire: (options?: ConfettiOptions) => void };
export type ConfettiRef = ConfettiApi | null;

const Confetti = forwardRef<
  ConfettiRef,
  React.ComponentPropsWithRef<"canvas"> & {
    options?: ConfettiOptions;
    globalOptions?: ConfettiGlobalOptions;
    manualstart?: boolean;
  }
>((props, ref) => {
  const {
    options,
    globalOptions = { resize: true, useWorker: true },
    manualstart = false,
    ...rest
  } = props;
  const instanceRef = useRef<ConfettiInstance | null>(null);

  const canvasRef = useCallback(
    (node: HTMLCanvasElement | null) => {
      if (node !== null) {
        if (instanceRef.current) return;
        instanceRef.current = confetti.create(node, { ...globalOptions, resize: true });
      } else if (instanceRef.current) {
        instanceRef.current.reset();
        instanceRef.current = null;
      }
    },
    [globalOptions]
  );

  const fire = useCallback(
    (opts: ConfettiOptions = {}) => instanceRef.current?.({ ...options, ...opts }),
    [options]
  );

  const api = useMemo(() => ({ fire }), [fire]);
  useImperativeHandle(ref, () => api, [api]);

  useEffect(() => {
    if (!manualstart) fire();
  }, [manualstart, fire]);

  return <canvas ref={canvasRef} {...rest} />;
});
Confetti.displayName = "Confetti";

// --- TEXT LOOP ANIMATION COMPONENT ---
type TextLoopProps = {
  children: React.ReactNode[];
  className?: string;
  interval?: number;
  transition?: Transition;
  variants?: Variants;
  onIndexChange?: (index: number) => void;
  stopOnEnd?: boolean;
};

export function TextLoop({
  children,
  className,
  interval = 2.6,
  transition = { duration: 0.3 },
  variants,
  onIndexChange,
  stopOnEnd = false,
}: TextLoopProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const items = Children.toArray(children);

  useEffect(() => {
    const intervalMs = interval * 1000;
    const timer = setInterval(() => {
      setCurrentIndex((current) => {
        if (stopOnEnd && current === items.length - 1) {
          clearInterval(timer);
          return current;
        }
        const next = (current + 1) % items.length;
        onIndexChange?.(next);
        return next;
      });
    }, intervalMs);
    return () => clearInterval(timer);
  }, [items.length, interval, onIndexChange, stopOnEnd]);

  const motionVariants: Variants = {
    initial: { y: 18, opacity: 0 },
    animate: { y: 0, opacity: 1 },
    exit: { y: -18, opacity: 0 },
  };

  return (
    <div className={cn("relative inline-flex items-center overflow-hidden whitespace-nowrap align-bottom", className)}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={currentIndex}
          initial="initial"
          animate="animate"
          exit="exit"
          transition={transition}
          variants={variants || motionVariants}
        >
          {items[currentIndex]}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

// --- BUILT-IN BLUR FADE ANIMATION COMPONENT ---
interface BlurFadeProps {
  children: React.ReactNode;
  className?: string;
  variant?: { hidden: { y: number }; visible: { y: number } };
  duration?: number;
  delay?: number;
  yOffset?: number;
  inView?: boolean;
  blur?: string;
}

function BlurFade({
  children,
  className,
  variant,
  duration = 0.4,
  delay = 0,
  yOffset = 6,
  inView = true,
  blur = "6px",
}: BlurFadeProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const inViewResult = useInView(ref, { once: true, margin: "-50px" });
  const isInView = !inView || inViewResult;

  const defaultVariants: Variants = {
    hidden: { y: yOffset, opacity: 0, filter: `blur(${blur})` },
    visible: { y: 0, opacity: 1, filter: "blur(0px)" },
  };

  return (
    <motion.div
      ref={ref}
      initial="hidden"
      animate={isInView ? "visible" : "hidden"}
      exit="hidden"
      variants={variant || defaultVariants}
      transition={{ delay: 0.04 + delay, duration, ease: "easeOut" }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

// --- BUILT-IN GLASS BUTTON COMPONENT ---
const glassButtonVariants = cva(
  "relative isolate all-unset cursor-pointer rounded-full transition-all",
  {
    variants: {
      size: {
        default: "text-sm font-medium",
        sm: "text-xs font-medium",
        lg: "text-base font-medium",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: { size: "default" },
  }
);

const glassButtonTextVariants = cva(
  "glass-button-text relative block select-none tracking-tight",
  {
    variants: {
      size: {
        default: "px-5 py-2.5",
        sm: "px-3.5 py-2",
        lg: "px-7 py-3.5",
        icon: "flex h-9 w-9 items-center justify-center",
      },
    },
    defaultVariants: { size: "default" },
  }
);

export interface GlassButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof glassButtonVariants> {
  contentClassName?: string;
  buttonClassName?: string;
}

const GlassButton = forwardRef<HTMLButtonElement, GlassButtonProps>(
  ({ className, children, size, contentClassName, buttonClassName, onClick, type = "button", ...props }, ref) => {
    const handleWrapperClick = (e: React.MouseEvent<HTMLDivElement>) => {
      const button = e.currentTarget.querySelector("button");
      if (button && e.target !== button && !button.contains(e.target as Node)) {
        button.click();
      }
    };

    return (
      <div
        className={cn("glass-button-wrap cursor-pointer rounded-full relative", className)}
        onClick={handleWrapperClick}
      >
        <button
          type={type}
          className={cn("glass-button relative z-10", glassButtonVariants({ size }), buttonClassName)}
          ref={ref}
          onClick={onClick}
          {...props}
        >
          <span className={cn(glassButtonTextVariants({ size }), contentClassName)}>
            {children}
          </span>
        </button>
        <div className="glass-button-shadow rounded-full pointer-events-none" />
      </div>
    );
  }
);
GlassButton.displayName = "GlassButton";

// --- THEME-AWARE SVG GRADIENT BACKGROUND WITH SUBTLE ANIMATION ---
const GradientBackground = () => (
  <>
    <style>
      {`
        @keyframes clFloat1 { 0% { transform: translate(0, 0); } 50% { transform: translate(-12px, 12px); } 100% { transform: translate(0, 0); } }
        @keyframes clFloat2 { 0% { transform: translate(0, 0); } 50% { transform: translate(12px, -12px); } 100% { transform: translate(0, 0); } }
      `}
    </style>
    <svg
      width="100%"
      height="100%"
      viewBox="0 0 800 600"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 w-full h-full pointer-events-none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="cl_grad1" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" style={{ stopColor: "var(--color-primary)", stopOpacity: 0.55 }} />
          <stop offset="100%" style={{ stopColor: "var(--color-chart-3)", stopOpacity: 0.45 }} />
        </linearGradient>
        <linearGradient id="cl_grad2" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" style={{ stopColor: "var(--color-chart-4)", stopOpacity: 0.55 }} />
          <stop offset="50%" style={{ stopColor: "var(--color-chart-2)", stopOpacity: 0.4 }} />
          <stop offset="100%" style={{ stopColor: "var(--color-chart-1)", stopOpacity: 0.45 }} />
        </linearGradient>
        <radialGradient id="cl_grad3" cx="50%" cy="50%" r="50%">
          <stop offset="0%" style={{ stopColor: "var(--color-chart-3)", stopOpacity: 0.5 }} />
          <stop offset="100%" style={{ stopColor: "var(--color-chart-5)", stopOpacity: 0.2 }} />
        </radialGradient>
        <filter id="cl_blur1" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="45" />
        </filter>
        <filter id="cl_blur2" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="35" />
        </filter>
        <filter id="cl_blur3" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="55" />
        </filter>
      </defs>
      <g style={{ animation: "clFloat1 22s ease-in-out infinite" }}>
        <ellipse
          cx="180"
          cy="490"
          rx="260"
          ry="180"
          fill="url(#cl_grad1)"
          filter="url(#cl_blur1)"
          transform="rotate(-25 180 490)"
        />
        <rect
          x="500"
          y="90"
          width="300"
          height="240"
          rx="90"
          fill="url(#cl_grad2)"
          filter="url(#cl_blur2)"
          transform="rotate(16 650 210)"
        />
      </g>
      <g style={{ animation: "clFloat2 26s ease-in-out infinite" }}>
        <circle cx="410" cy="290" r="190" fill="url(#cl_grad3)" filter="url(#cl_blur3)" opacity="0.55" />
      </g>
    </svg>
  </>
);

const DefaultLogo = () => (
  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
    <Truck className="h-4 w-4" aria-hidden="true" />
  </div>
);

const ROLE_OPTIONS: { value: AppRoleId; label: string }[] = [
  { value: "driver", label: "Driver" },
];

export interface AuthComponentProps {
  logo?: React.ReactNode;
  brandName?: string;
  onSubmit?: (username: string, password: string) => Promise<void>;
  onRegister?: (input: RegisterInput) => Promise<void>;
  onSetup?: (input: SetupInput) => Promise<void>;
  needsSetup?: boolean;
  defaultRole?: AppRoleId;
}

export const AuthComponent = ({
  logo = <DefaultLogo />,
  brandName = "CoreLogistics",
  onSubmit,
  onRegister,
  onSetup,
  needsSetup = false,
  defaultRole = "driver",
}: AuthComponentProps) => {
  const isSetup = Boolean(needsSetup && onSetup);
  const canSelfRegister = Boolean(!isSetup && onRegister && defaultRole === "driver");
  const [mode, setMode] = useState<"signin" | "register">("signin");

  // Sign-in state
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Registration state
  const [regName, setRegName] = useState("");
  const [regUsername, setRegUsername] = useState("");
  const [regRole, setRegRole] = useState<AppRoleId>(defaultRole);
  const [regPhone, setRegPhone] = useState("");
  const [regLicenseClass, setRegLicenseClass] = useState("CE");
  const [regLicenseExpiry, setRegLicenseExpiry] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");
  const [showRegPassword, setShowRegPassword] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [selectedDemoDriver, setSelectedDemoDriver] = useState("");

  const confettiRef = useRef<ConfettiRef>(null);

  const coreDemoAccounts = useMemo(
    () => DEMO_ACCOUNTS.filter((a) => a.role !== "driver" || a.username === "jose"),
    []
  );
  const extraDriverAccounts = useMemo(
    () => DEMO_ACCOUNTS.filter((a) => a.role === "driver" && a.username !== "jose"),
    []
  );

  const switchMode = (next: "signin" | "register") => {
    setMode(next);
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSubmit || isLoading) return;
    if (!username.trim() || !password) {
      setErrorMessage("Enter both your Operator ID and passcode.");
      return;
    }
    setErrorMessage(null);
    setIsLoading(true);
    try {
      await onSubmit(username.trim(), password);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Invalid operator credentials.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleQuickDemo = async (demoUser: string, demoPass: string) => {
    if (!onSubmit || isLoading) return;
    setErrorMessage(null);
    setUsername(demoUser);
    setPassword(demoPass);
    setIsLoading(true);
    try {
      await onSubmit(demoUser, demoPass);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Demo login failed.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading || (!isSetup && !onRegister)) return;
    setErrorMessage(null);

    if (regName.trim().length < 2) {
      setErrorMessage("Full name must be at least 2 characters.");
      return;
    }
    if (!/^[a-zA-Z0-9._-]{2,64}$/.test(regUsername.trim())) {
      setErrorMessage("Operator ID must be 2–64 characters (letters, numbers, ., _, -).");
      return;
    }
    const minPasswordLen = isSetup ? 8 : 6;
    if (regPassword.length < minPasswordLen) {
      setErrorMessage(`Passcode must be at least ${minPasswordLen} characters.`);
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setErrorMessage("Passcodes do not match.");
      return;
    }

    setIsLoading(true);
    try {
      if (isSetup && onSetup) {
        await onSetup({
          name: regName.trim(),
          username: regUsername.trim(),
          password: regPassword,
        });
        setSuccessMessage("Control Tower admin created. Entering terminal...");
      } else if (onRegister) {
        await onRegister({
          name: regName.trim(),
          username: regUsername.trim(),
          role: "driver",
          password: regPassword,
          phone: regPhone.trim() || undefined,
          licenseClass: regLicenseClass.trim() || undefined,
          licenseExpiry: regLicenseExpiry.trim() || undefined,
        });
        setSuccessMessage("Account created. Entering terminal...");
      }
      confettiRef.current?.fire({
        particleCount: 70,
        spread: 65,
        origin: { y: 0.6 },
      });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Registration failed.");
    } finally {
      setIsLoading(false);
    }
  };

  const direction = mode === "register" ? 1 : -1;

  const formVariants: Variants = {
    initial: (dir: number) => ({
      opacity: 0,
      x: dir * 22,
      filter: "blur(5px)",
    }),
    animate: {
      opacity: 1,
      x: 0,
      filter: "blur(0px)",
      transition: {
        duration: 0.32,
        ease: [0.22, 1, 0.36, 1],
      },
    },
    exit: (dir: number) => ({
      opacity: 0,
      x: dir * -22,
      filter: "blur(5px)",
      transition: {
        duration: 0.2,
        ease: [0.4, 0, 1, 1],
      },
    }),
  };

  return (
    <MotionConfig reducedMotion="user">
    <div className="bg-background min-h-screen w-full relative overflow-y-auto overflow-x-hidden flex flex-col justify-between px-4 py-6 sm:px-6">
      {/* Confetti canvas */}
      <Confetti
        ref={confettiRef}
        manualstart
        className="fixed inset-0 z-50 pointer-events-none w-full h-full"
      />

      {/* Top-left brand mark */}
      <div className="relative z-20 flex items-center justify-between max-w-5xl w-full mx-auto">
        <div className="flex items-center gap-2.5">
          {logo}
          <span className="font-semibold tracking-tight text-foreground text-base">
            {brandName}
          </span>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card/80 backdrop-blur-md px-3 py-1 text-[11px] font-medium text-muted-foreground">
          <ShieldCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          v2.4 · PROD
        </span>
      </div>

      {/* Animated Ambient Gradient Background */}
      <GradientBackground />

      {/* Main Auth Container */}
      <div className="relative z-10 w-full max-w-[430px] mx-auto my-auto py-8">
        <motion.div
          layout
          initial={{ opacity: 0, y: 14, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{
            opacity: { duration: 0.45, ease: [0.22, 1, 0.36, 1] },
            y: { duration: 0.45, ease: [0.22, 1, 0.36, 1] },
            scale: { duration: 0.45, ease: [0.22, 1, 0.36, 1] },
            layout: { type: "spring", stiffness: 320, damping: 32 },
          }}
          className="rounded-3xl border border-border bg-card/85 backdrop-blur-2xl shadow-2xl p-6 sm:p-7 overflow-hidden"
        >
          {isSetup ? (
            <div className="mb-5 rounded-2xl border border-primary/25 bg-primary/10 px-4 py-3 text-xs text-foreground">
              <div className="flex items-center gap-2 font-semibold">
                <ShieldCheck className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                <span>First-Time Setup · Control Tower Admin</span>
              </div>
              <p className="mt-1 text-muted-foreground">
                No accounts exist yet. Create the initial Control Tower administrator account to configure sites, fleet, and staff.
              </p>
            </div>
          ) : null}

          {/* Mode Switcher with gliding spring pill */}
          {canSelfRegister && (
            <div
              className="relative grid grid-cols-2 gap-1 rounded-full bg-secondary/70 p-1 mb-6 border border-border/60"
              role="tablist"
              aria-label="Authentication mode"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === "signin"}
                onClick={() => switchMode("signin")}
                className={cn(
                  "relative z-10 rounded-full py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                  mode === "signin"
                    ? "text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {mode === "signin" && (
                  <motion.span
                    layoutId="auth-mode-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-background shadow-sm"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">Sign in</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "register"}
                onClick={() => switchMode("register")}
                className={cn(
                  "relative z-10 rounded-full py-1.5 text-xs font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5",
                  mode === "register"
                    ? "text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {mode === "register" && (
                  <motion.span
                    layoutId="auth-mode-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-background shadow-sm"
                    aria-hidden="true"
                  />
                )}
                <UserPlus className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
                <span className="relative z-10">Create account</span>
              </button>
            </div>
          )}

          {/* Header */}
          <BlurFade delay={0.05} inView={false}>
            <div className="text-center mb-6">
              <div className="relative min-h-[38px] sm:min-h-[42px] flex items-center justify-center overflow-hidden">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.h1
                    key={mode}
                    initial={{ opacity: 0, y: 8, filter: "blur(4px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    exit={{ opacity: 0, y: -8, filter: "blur(4px)" }}
                    transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                    className="font-serif text-3xl sm:text-[34px] font-light tracking-tight text-foreground leading-tight"
                  >
                    {isSetup ? "Initial setup" : mode === "signin" ? "Operator terminal" : "Join CoreLogistics"}
                  </motion.h1>
                </AnimatePresence>
              </div>
              <div className="mt-1.5 text-xs sm:text-sm text-muted-foreground flex items-center justify-center gap-1.5">
                <span>Live</span>
                <TextLoop interval={2.8} className="font-medium text-foreground">
                  <span>fleet dispatch</span>
                  <span>yard gate control</span>
                  <span>warehouse picking</span>
                  <span>driver navigation</span>
                </TextLoop>
              </div>
            </div>
          </BlurFade>

          {/* Error / Success Banner */}
          <AnimatePresence mode="wait">
            {errorMessage && (
              <motion.div
                key="error-banner"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                role="alert"
                className="mb-4 flex items-start gap-2 rounded-2xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{errorMessage}</span>
              </motion.div>
            )}
            {successMessage && (
              <motion.div
                key="success-banner"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="mb-4 flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-600 dark:text-emerald-400"
              >
                <PartyPopper className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{successMessage}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Form Body */}
          <AnimatePresence mode="wait" custom={direction} initial={false}>
            {!isSetup && mode === "signin" ? (
              <motion.form
                key="signin-form"
                custom={direction}
                variants={formVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                onSubmit={handleSignInSubmit}
                className="space-y-4"
              >
                <div className="space-y-1.5">
                  <label
                    htmlFor="signin-username"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground pl-2"
                  >
                    Operator ID
                  </label>
                  <div className="glass-input-wrap rounded-full flex items-center px-3.5 h-11">
                    <User className="h-4 w-4 text-muted-foreground shrink-0 mr-2.5" aria-hidden="true" />
                    <input
                      id="signin-username"
                      type="text"
                      autoComplete="username"
                      placeholder="e.g. jose or ava"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="signin-password"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground pl-2"
                  >
                    Passcode
                  </label>
                  <div className="glass-input-wrap rounded-full flex items-center px-3.5 h-11">
                    <Lock className="h-4 w-4 text-muted-foreground shrink-0 mr-2.5" aria-hidden="true" />
                    <input
                      id="signin-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder="Enter passcode"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none pr-2"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Hide passcode" : "Show passcode"}
                      className="text-muted-foreground hover:text-foreground transition-colors cursor-pointer p-1"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="pt-1">
                  <GlassButton
                    type="submit"
                    disabled={isLoading}
                    className="w-full"
                    buttonClassName="signin-submit"
                    contentClassName="w-full flex items-center justify-center gap-2 font-semibold text-white"
                  >
                    {isLoading ? (
                      <>
                        <Loader className="h-4 w-4 animate-spin" aria-hidden="true" />
                        <span>Signing in...</span>
                      </>
                    ) : (
                      <>
                        <span>Sign in to terminal</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </>
                    )}
                  </GlassButton>
                </div>

                {/* Demo stations */}
                {DEMO_ACCOUNTS.length > 0 && (
                  <div className="pt-4 mt-4 border-t border-border/70 space-y-2.5">
                    <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-muted-foreground px-1">
                      <span>Assigned demo stations</span>
                      <span>1-click login</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {coreDemoAccounts.map((acc) => (
                        <button
                          key={acc.username}
                          type="button"
                          disabled={isLoading}
                          onClick={() => handleQuickDemo(acc.username, acc.password)}
                          className="text-left rounded-xl border border-border/80 bg-background/50 hover:bg-accent/60 hover:border-primary/40 px-3 py-2 transition-all cursor-pointer disabled:opacity-50"
                        >
                          <div className="text-[11px] font-semibold text-foreground leading-tight">
                            {acc.title}
                          </div>
                          <div className="text-[11px] text-muted-foreground truncate mt-0.5">
                            {acc.name} ({acc.username})
                          </div>
                        </button>
                      ))}
                    </div>

                    {extraDriverAccounts.length > 0 && (
                      <select
                        aria-label="Select active truck driver account"
                        value={selectedDemoDriver}
                        disabled={isLoading}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSelectedDemoDriver(val);
                          const found = extraDriverAccounts.find((a) => a.username === val);
                          if (found) {
                            void handleQuickDemo(found.username, found.password);
                          }
                        }}
                        className="w-full rounded-xl border border-border/80 bg-background/60 px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                      >
                        <option value="">Select active truck driver account...</option>
                        {extraDriverAccounts.map((acc) => (
                          <option key={acc.username} value={acc.username}>
                            {acc.name} ({acc.username})
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                )}
              </motion.form>
            ) : (
              <motion.form
                key="register-form"
                custom={direction}
                variants={formVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                onSubmit={handleRegisterSubmit}
                className="space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label
                      htmlFor="reg-name"
                      className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground pl-2"
                    >
                      Full name
                    </label>
                    <div className="glass-input-wrap rounded-full flex items-center px-3.5 h-10">
                      <input
                        id="reg-name"
                        type="text"
                        placeholder="Juan Dela Cruz"
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                        className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="reg-username"
                      className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground pl-2"
                    >
                      Operator ID
                    </label>
                    <div className="glass-input-wrap rounded-full flex items-center px-3.5 h-10">
                      <input
                        id="reg-username"
                        type="text"
                        placeholder="juan.cruz"
                        value={regUsername}
                        onChange={(e) => setRegUsername(e.target.value)}
                        className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {!isSetup && (
                  <>
                    <div className="space-y-1">
                      <label
                        htmlFor="reg-role"
                        className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground pl-2"
                      >
                        Station role
                      </label>
                      <select
                        id="reg-role"
                        value="driver"
                        onChange={() => setRegRole("driver")}
                        className="w-full rounded-full border border-border bg-background/70 px-3.5 h-10 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                      >
                        {ROLE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <AnimatePresence initial={false}>
                      {regRole === "driver" && (
                        <motion.div
                          key="driver-extra-fields"
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                          className="overflow-hidden"
                        >
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-0.5">
                        <div className="space-y-1 sm:col-span-1">
                          <label
                            htmlFor="reg-license"
                            className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground pl-2"
                          >
                            License
                          </label>
                          <div className="glass-input-wrap rounded-full flex items-center px-3 h-9">
                            <input
                              id="reg-license"
                              type="text"
                              placeholder="CE"
                              value={regLicenseClass}
                              onChange={(e) => setRegLicenseClass(e.target.value)}
                              className="w-full bg-transparent text-xs text-foreground placeholder:text-muted-foreground/70 focus:outline-none"
                            />
                          </div>
                        </div>
                        <div className="space-y-1 sm:col-span-2">
                          <label
                            htmlFor="reg-phone"
                            className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground pl-2"
                          >
                            Phone (optional)
                          </label>
                          <div className="glass-input-wrap rounded-full flex items-center px-3 h-9">
                            <input
                              id="reg-phone"
                              type="tel"
                              placeholder="+63 917 000 0000"
                              value={regPhone}
                              onChange={(e) => setRegPhone(e.target.value)}
                              className="w-full bg-transparent text-xs text-foreground placeholder:text-muted-foreground/70 focus:outline-none"
                            />
                          </div>
                        </div>
                        <div className="space-y-1 sm:col-span-3">
                          <label
                            htmlFor="reg-expiry"
                            className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground pl-2"
                          >
                            License expiry (optional)
                          </label>
                          <div className="glass-input-wrap rounded-full flex items-center px-3 h-9">
                            <input
                              id="reg-expiry"
                              type="date"
                              value={regLicenseExpiry}
                              onChange={(e) => setRegLicenseExpiry(e.target.value)}
                              className="w-full bg-transparent text-xs text-foreground focus:outline-none"
                            />
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                    </AnimatePresence>
                  </>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label
                      htmlFor="reg-password"
                      className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground pl-2"
                    >
                      Passcode
                    </label>
                    <div className="glass-input-wrap rounded-full flex items-center px-3.5 h-10">
                      <input
                        id="reg-password"
                        type={showRegPassword ? "text" : "password"}
                        autoComplete="new-password"
                        placeholder={isSetup ? "Min 8 chars" : "Min 6 chars"}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPassword((v) => !v)}
                        aria-label={showRegPassword ? "Hide passcode" : "Show passcode"}
                        className="text-muted-foreground hover:text-foreground cursor-pointer p-1"
                      >
                        {showRegPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="reg-confirm-password"
                      className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground pl-2"
                    >
                      Confirm
                    </label>
                    <div className="glass-input-wrap rounded-full flex items-center px-3.5 h-10">
                      <input
                        id="reg-confirm-password"
                        type={showRegPassword ? "text" : "password"}
                        autoComplete="new-password"
                        placeholder="Repeat"
                        value={regConfirmPassword}
                        onChange={(e) => setRegConfirmPassword(e.target.value)}
                        className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none"
                      />
                      {regConfirmPassword && regPassword === regConfirmPassword && (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" aria-hidden="true" />
                      )}
                    </div>
                  </div>
                </div>

                <div className="pt-2">
                  <GlassButton
                    type="submit"
                    disabled={isLoading}
                    className="w-full"
                    buttonClassName="signin-submit"
                    contentClassName="w-full flex items-center justify-center gap-2 font-semibold text-white"
                  >
                    {isLoading ? (
                      <>
                        <Loader className="h-4 w-4 animate-spin" aria-hidden="true" />
                        <span>{isSetup ? "Setting up..." : "Creating account..."}</span>
                      </>
                    ) : (
                      <>
                        <span>{isSetup ? "Complete initial setup" : "Create driver account"}</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </>
                    )}
                  </GlassButton>
                </div>
              </motion.form>
            )}
          </AnimatePresence>
        </motion.div>
      </div>

      {/* Footer */}
      <div className="relative z-10 text-center text-[11px] text-muted-foreground">
        CoreLogistics Fleet, Yard &amp; Warehouse Operations
      </div>
    </div>
    </MotionConfig>
  );
};

export default AuthComponent;
