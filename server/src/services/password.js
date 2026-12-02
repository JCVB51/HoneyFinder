import bcrypt from "bcrypt";
import { config } from "../config.js";

export async function hashPassword(plain) {
  return bcrypt.hash(plain, config.bcryptCost);
}

export async function verifyPassword(plain, passwordHash) {
  if (!plain || !passwordHash) return false;
  return bcrypt.compare(plain, passwordHash);
}

export function validatePasswordStrength(password) {
  if (typeof password !== "string" || password.length < 10) {
    return { ok: false, error: "password must be at least 10 characters" };
  }
  if (password.length > 200) {
    return { ok: false, error: "password is too long" };
  }
  return { ok: true };
}
