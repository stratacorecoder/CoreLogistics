const STORAGE_KEY = "corelogistics-landing:color-scheme";

function getSystemScheme(): "light" | "dark" {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function getStoredScheme(): "light" | "dark" | null {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    return val === "light" || val === "dark" ? val : null;
  } catch {
    return null;
  }
}

function applyMetaScheme(scheme: "light" | "dark" | null) {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (meta) {
    meta.content = scheme ?? "light dark";
  }
}

/**
 * Two-state color-scheme toggle following modern-web-guidance `dark-mode-toggle`:
 * - Target is always the opposite of the currently rendered scheme.
 * - If target differs from system preference, store it literally.
 * - If target matches system preference, remove the stored override so the site follows the OS again.
 */
export function toggleColorScheme(): "light" | "dark" {
  const system = getSystemScheme();
  const stored = getStoredScheme();
  const currentRendered = stored ?? system;
  const target: "light" | "dark" = currentRendered === "dark" ? "light" : "dark";

  if (target === system) {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors; still apply to meta
    }
    applyMetaScheme(null);
  } else {
    try {
      localStorage.setItem(STORAGE_KEY, target);
    } catch {
      // Ignore storage errors; still apply to meta
    }
    applyMetaScheme(target);
  }

  return target;
}

export function subscribeColorSchemeStorage(): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) return;
    const val = event.newValue;
    applyMetaScheme(val === "light" || val === "dark" ? val : null);
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}
