/**
 * Two-letter avatar initials for a user: the first letter of the first name and
 * the first letter of the last name, upper-cased (e.g. "Alex Kim" → "AK").
 *
 * Names will eventually be mandatory, but until then this degrades gracefully:
 * with only one name it returns that single letter, and with no name it falls
 * back to the email's first letter, then "?", so the avatar is never empty.
 */
export function getInitials(
  firstName?: string | null,
  lastName?: string | null,
  email?: string | null,
): string {
  const first = firstName?.trim().charAt(0) ?? "";
  const last = lastName?.trim().charAt(0) ?? "";
  const initials = (first + last).toUpperCase();
  if (initials) return initials;

  const fromEmail = email?.trim().charAt(0).toUpperCase() ?? "";
  return fromEmail || "?";
}
