import { getEmailDeliveryStatus } from "./capabilities.js";

/**
 * Outbound email adapter.
 * Never claims mail was sent unless status is "available" and transport succeeds.
 */
export async function sendEmail({ to, subject, text }) {
  const status = getEmailDeliveryStatus();
  if (status === "not_configured") {
    return {
      sent: false,
      emailDelivery: "not_configured",
      detail: "EMAIL_ENABLED is false; outbound email is not configured.",
    };
  }
  if (status !== "available") {
    return {
      sent: false,
      emailDelivery: status,
      detail: "Outbound email is not available (no working transport adapter).",
    };
  }

  // Real SMTP/API transport would go here and return { sent: true, emailDelivery: "available" }.
  void to;
  void subject;
  void text;
  return {
    sent: false,
    emailDelivery: "not_implemented",
    detail: "Email transport adapter is not implemented.",
  };
}
