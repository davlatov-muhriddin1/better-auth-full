// Prisma orqali yaratilgan enum — UserRole ni import qilamiz
// Bu enumda odatda 2 ta qiymat bo‘ladi: "USER" va "ADMIN"
import { UserRole } from "@/generated/prisma/enums";

// better-auth kutubxonasidan access control (ruxsat boshqaruvi) funksiyasini import qilish
import { createAccessControl } from "better-auth/plugins/access";

// better-auth admin pluginidagi tayyor access control sozlamalarini import qilish
import { defaultStatements, adminAc } from "better-auth/plugins/admin/access";

// =============================
// 🔹 1. ACCESS STATEMENTS E'LON QILISH
// =============================
// Bu qismda “qaysi resurs (posts, users, va hokazo) uchun qanday amal bajarish mumkin” degan
// ruxsatlar ro‘yxati aniqlanadi.
const statements = {
  ...defaultStatements, // better-auth’ning default ruxsatlarini olish
  posts: [
    "create", // post yaratish
    "read", // postlarni o‘qish
    "update", // postni tahrirlash (adminlar uchun)
    "delete", // postni o‘chirish (adminlar uchun)
    "update:own", // o‘z yaratgan postini tahrirlash (USER uchun)
    "delete:own", // o‘z yaratgan postini o‘chirish (USER uchun)
  ],
} as const;

// Ushbu statementlardan access control obyekti yaratamiz
export const ac = createAccessControl(statements);

// =============================
// 🔹 2. ROLELARNI ANIQLASH
// =============================
// Bu yerda har bir foydalanuvchi roliga tegishli ruxsatlar belgilanadi
export const roles = {
  // 🧑 USER — oddiy foydalanuvchi
  [UserRole.USER]: ac.newRole({
    posts: [
      "create", // yangi post yarata oladi
      "read", // postlarni o‘qiy oladi
      "update:own", // faqat o‘z postini tahrirlashga ruxsat
      "delete:own", // faqat o‘z postini o‘chirishga ruxsat
    ],
  }),

  // 👑 ADMIN — yuqori huquqli foydalanuvchi
  [UserRole.ADMIN]: ac.newRole({
    // adminAc.statements orqali admin uchun barcha umumiy ruxsatlarni olish
    ...adminAc.statements,
    posts: [
      "create", // post yaratish
      "read", // postlarni o‘qish
      "update", // istalgan postni tahrirlash
      "delete", // istalgan postni o‘chirish
      "update:own", // o‘z postini tahrirlash ham mumkin
      "delete:own", // o‘z postini o‘chirish ham mumkin
    ],
  }),
};
