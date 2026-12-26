import NextAuth, { CredentialsSignin, type DefaultSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import { isAdmin } from "@/app/lib/admin";
import pool from "@/app/lib/pool";
import { allowAttempt, clientIp } from "@/app/lib/rate-limit";
import { authConfig } from "./auth.config";

declare module "next-auth" {
  interface Session {
    /** isAdmin only shows the menu link; /admin checks for itself. */
    user: { isAdmin?: boolean } & DefaultSession["user"];
  }
}

const QUARTER_HOUR = 15 * 60;

/** Reaches the sign-in page as the code "too_many_attempts". */
class TooManyAttempts extends CredentialsSignin {
  code = "too_many_attempts";
}

/** Whether the password was reset after this session began. */
async function signedOutByReset(
  userId: string,
  signedInAt: number,
): Promise<boolean> {
  try {
    const { rows } = await pool.query(
      "SELECT password_changed_at AS changed FROM users WHERE id = $1",
      [userId],
    );
    const { changed } = (rows[0] ?? {}) as { changed?: Date | null };
    return Boolean(changed && changed.getTime() > signedInAt);
  } catch (error) {
    // A database hiccup should not sign everyone out
    console.error("[auth] password check", error);
    return false;
  }
}

export const { handlers, signIn, signOut, auth } = NextAuth({
  ...authConfig,

  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      checks: ["state"],
    }),

    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, request) {
        if (!credentials?.email || !credentials?.password) return null;

        const email = String(credentials.email).trim();
        const ip = clientIp(request);
        // The first limit is per address and visitor, so a stranger guessing
        // from elsewhere does not lock the owner out
        if (
          !(await allowAttempt(
            `login:${email.toLowerCase()}:${ip}`,
            10,
            QUARTER_HOUR,
          )) ||
          !(await allowAttempt(`login:ip:${ip}`, 50, QUARTER_HOUR))
        ) {
          throw new TooManyAttempts();
        }

        const { rows } = await pool.query(
          "SELECT id, name, email, image, password FROM users WHERE lower(email) = lower($1) AND is_anonymous = false ORDER BY (email = $1) DESC LIMIT 1",
          [email],
        );

        const user = rows[0] as
          | {
              id: string;
              name: string | null;
              email: string;
              image: string | null;
              password: string | null;
            }
          | undefined;

        if (!user || !user.password) return null;

        const isValid = await bcrypt.compare(
          credentials.password as string,
          user.password,
        );
        if (!isValid) return null;

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.image,
        };
      },
    }),
  ],

  callbacks: {
    ...authConfig.callbacks,

    signIn({ account, profile }) {
      // Only link by email when Google itself has confirmed the address
      if (account?.provider === "google") {
        return profile?.email_verified === true;
      }
      return true;
    },

    async jwt({ token, user, account }) {
      if (user && account) {
        if (account.provider === "google") {
          const { rows } = await pool.query(
            "SELECT id, name, image FROM users WHERE lower(email) = lower($1) ORDER BY (email = $1) DESC LIMIT 1",
            [user.email ?? ""],
          );

          const existing = rows[0] as
            | { id: string; name: string | null; image: string | null }
            | undefined;

          if (!existing) {
            const id = crypto.randomUUID();
            await pool.query(
              `INSERT INTO users (id, name, email, email_verified, image, password, is_anonymous, expires_at, created_at)
               VALUES ($1, $2, $3, $4, $5, $6, false, NULL, $7)`,
              [
                id,
                user.name ?? null,
                user.email?.toLowerCase() ?? null,
                new Date().toISOString(),
                user.image ?? null,
                null,
                new Date().toISOString(),
              ],
            );
            token.id = id;
          } else {
            token.id = existing.id;
            // Google proves who owns the address. A password set on an
            // account whose email was never confirmed may be someone
            // else's, so it is removed the first time the owner arrives.
            await pool.query(
              `UPDATE users SET
                 name = COALESCE(name, $1),
                 image = COALESCE(image, $2),
                 is_anonymous = false,
                 expires_at = NULL,
                 password = CASE WHEN email_verified IS NULL THEN NULL ELSE password END,
                 email_verified = COALESCE(email_verified, now())
               WHERE id = $3`,
              [user.name ?? null, user.image ?? null, existing.id],
            );
          }
        } else {
          token.id = user.id;
        }
        token.signedInAt = Date.now();
      } else if (
        token.id &&
        (await signedOutByReset(
          token.id as string,
          Number(token.signedInAt ?? 0),
        ))
      ) {
        return null;
      }
      return token;
    },

    session({ session, token }) {
      if (token.id) {
        session.user.id = token.id as string;
        if (isAdmin(session.user.id)) session.user.isAdmin = true;
      }
      return session;
    },
  },
});
