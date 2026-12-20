/**
 * Customer accounts (sign up, sign in, portal, online checkout) are switched off for now.
 * The code is kept. Set NEXT_PUBLIC_AUTH_ENABLED=true in Frontend/.env.local to bring it back.
 */
export const AUTH_ENABLED = process.env.NEXT_PUBLIC_AUTH_ENABLED === "true";
