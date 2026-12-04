import { connection, NextResponse } from "next/server";

import { describeDbError } from "@/lib/db-error";
import { getAdminForRequest } from "@/server/auth/admin-session";
import { getAdminNotifications } from "@/server/services/admin-notifications";

const headers = { "Cache-Control": "private, no-store" };

/**
 * The signed-in admin and the shop's latest news, for the bell and the Shop Manager button in the
 * store's header and the admin's top bar. Anyone else gets `{ admin: null }`.
 */
export async function GET() {
  // Every answer depends on who is asking, so it is never made at build time. Waiting here, outside
  // the try below, lets the build skip this route quietly instead of logging a failed session check.
  await connection();

  let admin: Awaited<ReturnType<typeof getAdminForRequest>>;
  try {
    admin = await getAdminForRequest();
  } catch (error) {
    // The session could not be checked: say so, so the browser does not take it as signed out.
    console.error(`Could not check the admin session: ${describeDbError(error)}`);
    return NextResponse.json({ error: "unavailable" }, { status: 503, headers });
  }
  if (!admin) return NextResponse.json({ admin: null }, { status: 401, headers });

  try {
    const { notices, todo } = await getAdminNotifications();
    return NextResponse.json({ admin, notices, todo }, { headers });
  } catch (error) {
    console.error(`Could not load the notifications: ${describeDbError(error)}`);
    // The Shop Manager button still works without the news.
    return NextResponse.json({ admin, notices: [], todo: [], failed: true }, { headers });
  }
}
