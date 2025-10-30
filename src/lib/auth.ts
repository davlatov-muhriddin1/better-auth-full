// better-auth kutubxonasidan kerakli modullarni import qilish
import { APIError, betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma"; // better-auth’ni Prisma bilan bog‘lash uchun adapter
import { nextCookies } from "better-auth/next-js"; // Next.js uchun cookie bilan ishlash plaginini ulash
import { createAuthMiddleware } from "better-auth/api"; // Auth jarayonida middleware ishlatish uchun
import { getValidDomains, normalizeName } from "./utils"; // foydalanuvchi email domenini va ismni tekshirish uchun yordamchi funksiyalar

import { prisma } from "./prisma"; // Prisma client’ni import qilish
import { hashPassword, verifyPassowrd } from "./argon2"; // parollarni xeshlash va tekshirish funksiyalari
import { UserRole } from "@/generated/prisma/enums"; // User’ning role (ADMIN yoki USER) enum tipi
import { admin } from "better-auth/plugins"; // rollar asosida (USER / ADMIN) kirish huquqlarini boshqaradi
import { ac, roles } from "@/lib/permission"; // ADMIN yoki USER ning ruxsatlari uchun
import { sendEmailAction } from "@/actions/send-email.action";

// Asosiy autentifikatsiya konfiguratsiyasi
export const auth = betterAuth({
  // === DATABASE QISMI ===
  database: prismaAdapter(prisma, { provider: "postgresql" }), // better-auth’ni PostgreSQL bilan ishlaydigan Prisma adapterga ulash

  // === EMAIL VA PAROL BILAN LOGIN/REGISTER SOZLAMALARI ===
  emailAndPassword: {
    enabled: true, // Email orqali ro‘yxatdan o‘tish imkoniyatini yoqish
    minPasswordLength: 6, // Parol uchun minimal uzunlik
    autoSignIn: false, // Ro‘yxatdan o‘tgan zahoti avtomatik login bo‘lmasin
    password: {
      hash: hashPassword, // Parolni xeshlash funksiyasi
      verify: verifyPassowrd, // Parolni tekshirish funksiyasi
    },

    requireEmailVerification: true, // Ro‘yxatdan o‘tgan foydalanuvchi emailini tasdiqlamasa, tizimga kira olmasligi (email verification majburiy)

    sendResetPassword: async ({ user, url }) => {
      await sendEmailAction({
        to: user.email,
        subject: "Rest Your Password",
        meta: {
          description: "Please click the link below to reset password",
          link: String(url),
        },
      });
    },
  },

  // === Emailni Tasdiqlash Jarayonini Boshqarish ===
  emailVerification: {
    // Foydalanuvchi ro‘yxatdan o‘tganda avtomatik tarzda emailga tasdiqlash xabari yuboriladi
    sendOnSignUp: true,

    // Tasdiqlash havolasining amal qilish muddati (sekundlarda) — bu holda 1 soat (60 * 60)
    expiresIn: 60 * 60,

    // Email tasdiqlangandan so‘ng foydalanuvchi avtomatik tarzda tizimga kiritiladi (sign in bo‘ladi)
    autoSignInAfterVerification: true,

    // Email yuborish jarayonini o‘zingiz belgilaysiz
    // 'user' — ro‘yxatdan o‘tgan foydalanuvchi ma’lumotlari (email, ism, va h.k.)
    // 'url' — foydalanuvchi bosishi kerak bo‘lgan email verification havolasi (tasdiqlash linki)
    sendVerificationEmail: async ({ user, url }) => {
      const link = new URL(url);
      link.searchParams.set("callbackURL", "/auth/verify");

      await sendEmailAction({
        to: user.email, // Kimga yuboriladi — foydalanuvchining email manzili
        subject: "Verify Your Email Address", // Email sarlavhasi
        meta: {
          description:
            "Please verify your email address to complete registration", // Emaildagi xabar mazmuni
          link: String(link), // Foydalanuvchi bosadigan verification link
        },
      });
    },
  },

  // socialProviders ijtimoiy tarmoqlar orqali login qilish uchun ishlatiladi
  socialProviders: {
    // Google orqali login qilish
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID as string, // GOOGLE_CLIENT_ID Google Cloud Console dan olinadi
      clientSecret: process.env.GOOGLE_CLIENT_SECRET as string, // GOOGLE_CLIENT_SECRET Google Cloud Console dan olinadi
    },

    // Github orqali login qilish
    github: {
      clientId: process.env.GITHUB_CLIENT_ID as string, // GITHUB_CLIENT_ID Github saytidan olinadi
      clientSecret: process.env.GITHUB_CLIENT_SECRET as string, // GITHUB_CLIENT_SECRET Github saytidan olinadi
    },
  },

  // === HOOKLAR (RO‘YXATDAN O‘TISH OLDIDAN TEKSHIRUVLAR) ===
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      // Agar foydalanuvchi sign-up qilayotgan bo‘lsa
      if (ctx.path === "/sign-up/email") {
        const email = String(ctx.body.email); // emailni olish
        const domain = email.split("@")[1]; // domen qismini ajratish

        const VALID_DOMAINS = getValidDomains(); // ruxsat berilgan domenlarni olish (masalan: gmail.com, company.com)
        // Agar email domen ruxsat etilganlar ichida bo‘lmasa — xatolik
        if (!VALID_DOMAINS.includes(domain)) {
          throw new APIError("BAD_REQUEST", {
            message: "Invalid domain. Please use a valid email.",
          });
        }

        // Ismni normalizeName() yordamida tozalash (masalan, bosh harf bilan boshlash)
        const name = normalizeName(ctx.body.name);

        // Yangilangan kontekstni qaytarish
        return {
          context: {
            ...ctx,
            body: {
              ...ctx.body,
              name,
            },
          },
        };
      }
    }),
  },

  // === DATABASE HOOKLAR ===
  databaseHooks: {
    user: {
      create: {
        // Yangi foydalanuvchi yaratilishidan oldin ishlaydigan hook
        before: async (user) => {
          // .env fayldan ADMIN_EMAILS o‘qiladi (masalan: admin@gmail.com;owner@company.com)
          const ADMIN_EMAILS = process.env.ADMIN_EMAILS?.split(";") ?? [];

          // Agar yaratilayotgan foydalanuvchining emaili shu ro‘yxatda bo‘lsa
          // u holda unga avtomatik ADMIN roli beriladi
          if (ADMIN_EMAILS.includes(user.email)) {
            return { data: { ...user, role: UserRole.ADMIN } };
          }

          // Aks holda oddiy USER sifatida saqlanadi
          return { data: user };
        },
      },
    },
  },

  // === USER OBYEKTIGA QO‘SHIMCHA MAYDONLAR ===
  user: {
    additionalFields: {
      // Har bir user uchun role maydonini qo‘shish (USER yoki ADMIN)
      role: {
        type: ["USER", "ADMIN"] as Array<UserRole>, // Enum qiymatlar
        input: false, // Foydalanuvchi tomonidan to‘g‘ridan-to‘g‘ri kiritilmaydi
      },
    },
  },

  // === SESSION SOZLAMALARI ===
  session: {
    expiresIn: 30 * 24 * 60 * 60, // Session 30 kun davomida amal qiladi
  },

  // === ACCOUNT SOZLAMALARI ===
  account: {
    // bitta foydalanuvchi bir nechta provayder — Google, GitHub, Email orqali login qilganda, ularning barchasi bitta akkauntga biriktiriladimi yoki yo‘qmi degan sozlamalar shu yerda boshqariladi.
    // Turli autentifikatsiya provayderlarini bitta foydalanuvchi akkauntiga bog‘lash imkonini boshqaradi.
    accountLinking: {
      // Bu qiymat false bo‘lsa, foydalanuvchi har bir login provayder uchun alohida akkaunt yaratadi. Ya’ni, masalan:
      // – Email orqali kirsa → 1-akkaunt
      // – GitHub orqali kirsa → 2-akkaunt
      // – Google orqali kirsa → 3-akkaunt.
      enabled: false,

      // enabled: true (bo‘lsa)
      // Foydalanuvchi turli provayderlar bilan kirganda, tizim email orqali ularni bitta akkaunt sifatida tanib oladi.
      // Masalan: Google va GitHub bir xil emailga ega bo‘lsa — ular bitta foydalanuvchiga biriktiriladi.
    },
  },

  // === ILG‘OR SOZLAMALAR ===
  advanced: {
    database: {
      generateId: false, // Prisma’da ID generatsiyasini qo‘lda boshqarish (masalan, UUID ishlatish uchun)
    },
  },

  // === PLUGINLAR ===
  plugins: [
    // Next.js ilovasida cookie-based autentifikatsiyani yoqadi.
    // Bu orqali foydalanuvchi login qilganda cookie orqali sessiya saqlanadi,
    // sahifa qayta yuklanganda ham foydalanuvchi tizimda qoladi.
    nextCookies(),

    // better-auth uchun role-based access control (RBAC) ni boshqaruvchi plagin.
    // Ya’ni foydalanuvchining roli (USER yoki ADMIN) asosida unga ruxsatlarni belgilaydi.
    admin({
      // Yangi foydalanuvchilar avtomatik USER rolida yaratiladi
      defaultRole: UserRole.USER,

      // ADMIN roliga ega foydalanuvchilar barcha imtiyozlarga ega bo‘ladi
      adminRoles: UserRole.ADMIN,

      // ac (Access Control) — bu foydalanuvchi ruxsatlari (permissions) obyektidir.
      ac,

      // roles — bu tizimda mavjud bo‘lgan barcha rollar ro‘yxati.
      roles,
    }),
  ],
});

// Xatolik turlari uchun TypeScript tipi
export type ErrorCode = keyof typeof auth.$ERROR_CODES | "UNKNOWN";
