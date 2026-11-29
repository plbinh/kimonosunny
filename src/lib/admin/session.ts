import { getCloudflareContext } from "@opennextjs/cloudflare";
import { headers } from "next/headers";

import { boundDatabase } from "@/lib/booking/server";
import { refundDeposit } from "@/lib/payments/refund";

import { authenticate } from "./auth";
import { createKimonoService, type PhotoBucket } from "./kimono";
import { AdminError, createAdminService, type AdminUser } from "./service";

/** The signed-in admin for this request, or null. See auth.ts for how Cloudflare Access is checked. */
export async function currentAdmin(): Promise<AdminUser | null> {
  const requestHeaders = await headers();
  return authenticate(
    { headers: requestHeaders, host: requestHeaders.get("host") ?? "" },
    {
      teamDomain: process.env.ACCESS_TEAM_DOMAIN,
      audience: process.env.ACCESS_AUD,
      ownerEmails: process.env.ADMIN_OWNER_EMAILS,
    },
  );
}

/** For Server Actions: they can be called with a plain POST, so each one checks the user itself. */
export async function requireAdmin(): Promise<AdminUser> {
  const user = await currentAdmin();
  if (!user) throw new AdminError("forbidden", "Bạn chưa đăng nhập hoặc không có quyền vào trang quản trị.");
  return user;
}

/** The admin works on the D1 database only; without it there is nothing shared to manage. */
export function adminService() {
  const db = boundDatabase();
  if (!db) throw new AdminError("invalid_state", "Chưa kết nối cơ sở dữ liệu D1 (binding DB).");
  return createAdminService(db, { refund: refundDeposit });
}

/** The R2 bucket for kimono photos (binding KIMONO_PHOTOS), when it is bound. */
function photoBucket(): PhotoBucket | undefined {
  try {
    return (getCloudflareContext().env as { KIMONO_PHOTOS?: PhotoBucket }).KIMONO_PHOTOS;
  } catch {
    return undefined;
  }
}

export function kimonoService() {
  const db = boundDatabase();
  if (!db) throw new AdminError("invalid_state", "Chưa kết nối cơ sở dữ liệu D1 (binding DB).");
  return createKimonoService(db, { photos: photoBucket() });
}
