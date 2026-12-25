import bcrypt from "bcryptjs";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { cookies } from "next/headers";
import { z } from "zod";
import { APP_ROLES, type AppRole } from "@/lib/auth-roles";
import { prisma } from "@/lib/prisma";
import { isDatabaseUnavailableError } from "@/lib/queries/portal";
import {
  REF_COOKIE_NAME,
  VISITOR_COOKIE_NAME,
  stitchVisitorToPatient,
} from "@/lib/tracking";

const isDevAuthEnabled = process.env.NODE_ENV !== "production";

const credentialsSchema = z.object({
  email: z.email().transform((v) => v.trim().toLowerCase()),
  password: z.string().min(1),
});

export const isGoogleOAuthConfigured = Boolean(
  process.env.AUTH_GOOGLE_ID?.trim() && process.env.AUTH_GOOGLE_SECRET?.trim(),
);

async function resolveAndStitchEntity({
  role,
  email,
  name,
  authUserId,
  stitchGuest,
}: {
  role: AppRole;
  email: string;
  name?: string | null;
  authUserId: string;
  stitchGuest: boolean;
}): Promise<string | null> {
  const normalizedEmail = email.trim().toLowerCase();

  try {
    if (role === APP_ROLES.PATIENT) {
      let patient = await prisma.patient.findFirst({
        where: {
          OR: [{ authUserId }, { email: normalizedEmail }],
        },
        select: { id: true, authUserId: true },
      });

      const isNewPatient = !patient;
      if (!patient) {
        patient = await prisma.patient.create({
          data: {
            authUserId,
            email: normalizedEmail,
            fullName: name?.trim() || "Patient",
            countryOfResidence: "US",
            consentToContact: true,
            consentedAt: new Date(),
          },
          select: { id: true, authUserId: true },
        });
      } else if (!patient.authUserId) {
        await prisma.patient.update({
          where: { id: patient.id },
          data: { authUserId },
        });
      }

      if (stitchGuest || isNewPatient) {
        try {
          const cookieStore = await cookies();
          const visitorId = cookieStore.get(VISITOR_COOKIE_NAME)?.value;
          const refCode = cookieStore.get(REF_COOKIE_NAME)?.value;
          if (visitorId) {
            await stitchVisitorToPatient(visitorId, patient.id, refCode);
          }
        } catch {
          // Ignore cookie context errors outside request lifecycle.
        }
      }

      return patient.id;
    }

    if (role === APP_ROLES.DOCTOR) {
      const doctor = await prisma.doctor.findFirst({
        where: { authUserId },
        select: { id: true },
      });
      return doctor?.id ?? null;
    }

    if (role === APP_ROLES.HOSPITAL) {
      const contact = await prisma.hospitalContact.findFirst({
        where: { email: normalizedEmail, isActive: true },
        select: { hospitalId: true },
      });
      return contact?.hospitalId ?? null;
    }

    if (role === APP_ROLES.REFERRAL_AGENT || role === APP_ROLES.TRAVEL_AGENT) {
      const agent = await prisma.agent.findFirst({
        where: {
          OR: [{ authUserId }, { email: normalizedEmail }],
        },
        select: { id: true },
      });
      return agent?.id ?? null;
    }

    return null;
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return null;
    }
    console.warn("Auth entity lookup skipped:", error);
    return null;
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  secret:
    process.env.AUTH_SECRET ||
    (isDevAuthEnabled
      ? "dev-fullcircle-med-local-secret-change-me"
      : undefined),
  trustHost: true,
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
  },
  providers: [
    Credentials({
      name: "Email & Password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = credentialsSchema.safeParse(credentials);
        if (!parsed.success) return null;

        try {
          const dbUser = await prisma.user.findUnique({
            where: { email: parsed.data.email },
          });
          if (!dbUser || !dbUser.isActive || !dbUser.passwordHash) {
            return null;
          }

          const valid = await bcrypt.compare(
            parsed.data.password,
            dbUser.passwordHash,
          );
          if (!valid) return null;

          const role = dbUser.role as AppRole;
          let entityId = dbUser.entityId;
          if (!entityId) {
            entityId = await resolveAndStitchEntity({
              role,
              email: dbUser.email,
              name: dbUser.name,
              authUserId: dbUser.id,
              stitchGuest: role === APP_ROLES.PATIENT,
            });
            if (entityId) {
              await prisma.user.update({
                where: { id: dbUser.id },
                data: { entityId },
              });
            }
          }

          return {
            id: dbUser.id,
            email: dbUser.email,
            name: dbUser.name,
            role,
            entityId,
          };
        } catch (error) {
          if (isDatabaseUnavailableError(error)) {
            console.warn("Credentials sign-in skipped: database unavailable.");
            return null;
          }
          console.error("Credentials sign-in failed:", error);
          return null;
        }
      },
    }),
    ...(isGoogleOAuthConfigured
      ? [
          Google({
            clientId: process.env.AUTH_GOOGLE_ID!,
            clientSecret: process.env.AUTH_GOOGLE_SECRET!,
          }),
        ]
      : []),
  ],
  callbacks: {
    async signIn({ user, account }) {
      if (account?.provider === "google" && user.email) {
        try {
          const email = user.email.trim().toLowerCase();
          const existing = await prisma.user.findUnique({
            where: { email },
            select: { isActive: true },
          });
          if (existing && !existing.isActive) {
            return false;
          }
        } catch (error) {
          if (!isDatabaseUnavailableError(error)) {
            console.error("Google sign-in active check failed:", error);
          }
        }
      }
      return true;
    },
    async jwt({ token, user, account, trigger, session }) {
      if (trigger === "update" && session?.user?.name) {
        token.name = session.user.name;
      }

      if (user) {
        if (account?.provider === "google" && user.email) {
          const normalizedEmail = user.email.trim().toLowerCase();
          try {
            let dbUser = await prisma.user.findUnique({
              where: { email: normalizedEmail },
            });
            if (!dbUser) {
              dbUser = await prisma.user.create({
                data: {
                  email: normalizedEmail,
                  name: user.name?.trim() || "Patient",
                  role: APP_ROLES.PATIENT,
                  isActive: true,
                },
              });
            }

            const role = dbUser.role as AppRole;
            let entityId = dbUser.entityId;
            if (!entityId) {
              entityId = await resolveAndStitchEntity({
                role,
                email: dbUser.email,
                name: dbUser.name,
                authUserId: dbUser.id,
                stitchGuest: role === APP_ROLES.PATIENT,
              });
              if (entityId) {
                await prisma.user.update({
                  where: { id: dbUser.id },
                  data: { entityId },
                });
              }
            }

            token.id = dbUser.id;
            token.name = dbUser.name;
            token.role = role;
            token.entityId = entityId;
            return token;
          } catch (error) {
            if (!isDatabaseUnavailableError(error)) {
              console.error("Google JWT user resolution failed:", error);
            }
          }
        }

        const role: AppRole = user.role ?? APP_ROLES.PATIENT;
        const userId = user.id ?? token.sub ?? "unknown-user";
        token.id = userId;
        token.role = role;
        token.entityId = user.entityId ?? null;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = (token.id as string | undefined) ?? token.sub ?? "";
        session.user.role =
          (token.role as AppRole | undefined) ?? APP_ROLES.PATIENT;
        session.user.entityId = (token.entityId as string | null) ?? null;
        if (typeof token.name === "string" && token.name.trim()) {
          session.user.name = token.name;
        }
      }
      return session;
    },
  },
});
