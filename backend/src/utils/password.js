import bcrypt from "bcryptjs";

const SALT_ROUNDS = 10;

export async function hashPassword(plain) {
  return bcrypt.hash(String(plain), SALT_ROUNDS);
}

export async function verifyPassword(plain, hash) {
  if (!hash) return false;
  try {
    return await bcrypt.compare(String(plain), hash);
  } catch {
    return false;
  }
}

/** 判断字符串是否已是 bcrypt 哈希，用于种子数据幂等初始化。 */
export function isHashed(value) {
  return typeof value === "string" && /^\$2[aby]\$\d{2}\$/.test(value);
}

export default { hashPassword, verifyPassword, isHashed };
