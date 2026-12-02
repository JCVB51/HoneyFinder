import { config } from "../config.js";

/**
 * Honest capability status for health and API clients.
 * Values: not_configured | not_implemented | available
 * Never report "configured"/"available" unless a working adapter can actually send/store.
 */
export function getEmailDeliveryStatus(cfg = config) {
  if (!cfg.emailEnabled) return "not_configured";
  // Transport adapter is not implemented yet (see services/email.js).
  return "not_implemented";
}

export function getImageStorageStatus(cfg = config) {
  if (!cfg.imageStorageConfigured) return "not_configured";
  return "not_implemented";
}

export function emailCanSend(cfg = config) {
  return getEmailDeliveryStatus(cfg) === "available";
}

export function imageStorageCanUpload(cfg = config) {
  return getImageStorageStatus(cfg) === "available";
}
