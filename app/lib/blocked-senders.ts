/** Accounts that may not send email, by user ID. */
const BLOCKED_SENDERS = new Set(["c8d937ec-4a07-41e6-b1a7-69a8d7748a65"]);

export const SENDING_BLOCKED_ERROR =
  "Email sending is turned off for this account.";

export function isBlockedSender(userId: string): boolean {
  return BLOCKED_SENDERS.has(userId);
}
