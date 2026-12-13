import type { CookieOptions } from "express";

export function previewSettings(parent?: string) {
  // Accept one exact HTTPS origin. Never interpolate unchecked input into CSP.
  if (parent) {
    const url = new URL(parent);
    if (
      url.protocol !== "https:" ||
      url.origin !== parent ||
      parent.includes("*")
    )
      throw new Error(
        "PREVIEW_PARENT_ORIGIN должен быть точным HTTPS-адресом без пути",
      );
  }

  const cookieOptions: CookieOptions = {
    httpOnly: true,
    secure: Boolean(parent) || process.env.COOKIE_SECURE === "true",
    sameSite: parent ? "none" : "lax",
    partitioned: Boolean(parent),
  };
  return {
    frameAncestors: parent ? "'self' " + parent : "'self'",
    cookieOptions,
  };
}

export const { frameAncestors, cookieOptions } = previewSettings(
  process.env.PREVIEW_PARENT_ORIGIN,
);
