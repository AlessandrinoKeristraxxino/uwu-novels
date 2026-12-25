// auth.ts

import { hash } from "bcrypt-ts";
import { compare } from "bcrypt-ts";

export async function hashPassword(plainPassword: string): Promise<string> {
  if (new TextEncoder().encode(plainPassword).length > 72) {
    throw new Error("The password is more than 72 bytes");
  }

  const saltRounds = 12;
  const hashedPassword = await hash(plainPassword, saltRounds);

  return hashedPassword;
}

export async function verifyPassword(
  plainPassword: string,
  storedHash: string,
): Promise<boolean> {
  try {
    const isMatch = await compare(plainPassword, storedHash);
    return isMatch;
  } catch (error) {
    throw new Error("An Error occurred while verifying the password.", {
      cause: error,
    });
  }
}
