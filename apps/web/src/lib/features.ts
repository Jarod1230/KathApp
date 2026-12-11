/**
 * Switches for parts of the public site that a deployment opts into.
 *
 * Contributions (suggestion form, login, review links) need accounts. Until a
 * real sign-in exists, the only login is the dev login, which is off in any
 * deployment (AUTH_DEV_LOGIN). Showing "Anmelden" there would offer a button
 * that can only fail. So the links stay hidden unless VITE_CONTRIBUTIONS is
 * exactly "on" — a missing or misspelled value keeps them hidden.
 */
export function contributionsEnabled(env: { VITE_CONTRIBUTIONS?: string }): boolean {
  return env.VITE_CONTRIBUTIONS?.trim() === 'on';
}

export const CONTRIBUTIONS_ENABLED = contributionsEnabled(import.meta.env);
