import { NextResponse, type NextRequest } from "next/server";
import { getDemoSession } from "@/lib/demo-access";
import { DEMO_COOKIE, demoTokenSchema } from "@/lib/demo-input";

/**
 * Where a demo link lands (decision 0027).
 *
 * A live token sets an httpOnly cookie holding the token and sends the browser
 * to the dashboard; the proxy resolves that cookie as the demo account's
 * identity on every later request. An invalid or expired token goes to the
 * plain expired page. The cookie expires with the link unless the link never
 * expires, in which case it is a session cookie. The proxy re-checks expiry in
 * the database on every request, so a copied cookie cannot outlive the link.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const parsed = demoTokenSchema.safeParse(token);

  if (!parsed.success) return unavailable(request);

  const session = await getDemoSession(parsed.data);
  if (session.status !== "active") return unavailable(request);

  const target = request.nextUrl.clone();
  target.pathname = "/";
  target.search = "";

  const response = NextResponse.redirect(target);
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  response.cookies.set(DEMO_COOKIE, parsed.data, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    ...(session.expiresAt ? { expires: new Date(session.expiresAt) } : {}),
  });
  return response;
}

function unavailable(request: NextRequest): NextResponse {
  const target = request.nextUrl.clone();
  target.pathname = "/demo/expired";
  target.search = "";
  const response = NextResponse.redirect(target);
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}
