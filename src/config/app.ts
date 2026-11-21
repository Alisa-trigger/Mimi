/** Single place to rename the product and tweak defaults. */
export const APP_NAME = "Mimi";
export const APP_TAGLINE = "A gentle memory for the things you carry.";

export const DEFAULT_TIMEZONE = "Asia/Karachi";
export const DEFAULT_CHECKIN_TIMES = ["10:00", "20:00"];
export const DEFAULT_RENOTIFY_MINUTES = 15;

/** Routes that require a signed-in user (enforced in src/proxy.ts). */
export const PROTECTED_PATHS = [
  "/home",
  "/chat",
  "/lists",
  "/reminders",
  "/checkins",
  "/settings",
  "/onboarding",
];
