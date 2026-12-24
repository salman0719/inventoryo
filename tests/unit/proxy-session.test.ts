import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

/**
 * The proxy decides whether a request is signed in, and is the only place that
 * checks. Two things have to hold: local JWKS verification may only be the answer
 * when it produced a subject (otherwise `getUser()` must run, since it is both the
 * authority and what refreshes the session), and whichever path decided must hand
 * the identity on as a request header the render path can read.
 */

const mocks = vi.hoisted(() => ({
  getClaims: vi.fn(),
  getUser: vi.fn(),
  getDemoSession: vi.fn(),
  next: vi.fn(),
  redirect: vi.fn(),
  setCookie: vi.fn(),
  requestCookieSet: vi.fn(),
  cookiesAdapter: undefined as
    { setAll?: (cookies: unknown[]) => void } | undefined,
}));

vi.mock("@supabase/ssr", () => ({
  createServerClient: (
    _url: string,
    _key: string,
    options: { cookies: { setAll?: (cookies: unknown[]) => void } },
  ) => {
    mocks.cookiesAdapter = options.cookies;
    return { auth: { getClaims: mocks.getClaims, getUser: mocks.getUser } };
  },
}));

vi.mock("next/server", () => ({
  NextResponse: {
    next: (init?: unknown) => mocks.next(init),
    redirect: (url: URL) => mocks.redirect(url),
  },
}));

vi.mock("@/lib/demo-access", () => ({
  getDemoSession: mocks.getDemoSession,
}));

const { proxy } = await import("@/proxy");

const USER_ID = "33333333-3333-4333-8333-333333333333";
const OTHER_ID = "44444444-4444-4444-8444-444444444444";

/** A request with the three things the proxy touches: URL, headers, cookies. */
function requestFor(
  pathname: string,
  headers: Record<string, string> = {},
  cookies: Record<string, string> = {},
) {
  function nextUrlFor(href: string) {
    const url = new URL(href);
    return Object.assign(url, { clone: () => nextUrlFor(href) });
  }

  const jar = Object.entries(cookies).map(([name, value]) => ({ name, value }));

  return {
    nextUrl: nextUrlFor(`http://localhost:3000${pathname}`),
    headers: new Headers(headers),
    cookies: { getAll: () => jar, set: mocks.requestCookieSet },
  } as unknown as NextRequest;
}

/** What the mock `NextResponse.next` returned for the last pass-through. */
function lastNextInit(): { request: NextRequest } {
  const call = mocks.next.mock.calls.at(-1);
  return call?.[0] as { request: NextRequest };
}

beforeEach(() => {
  for (const fn of [
    mocks.getClaims,
    mocks.getUser,
    mocks.getDemoSession,
    mocks.next,
    mocks.redirect,
    mocks.setCookie,
    mocks.requestCookieSet,
  ]) {
    fn.mockReset();
  }
  mocks.getDemoSession.mockResolvedValue({ status: "invalid" });
  mocks.cookiesAdapter = undefined;
  mocks.next.mockImplementation(() => ({
    kind: "next",
    headers: new Headers(),
    cookies: { set: mocks.setCookie },
  }));
  mocks.redirect.mockImplementation((url: URL) => ({
    kind: "redirect",
    url,
    headers: new Headers(),
  }));
});

describe("the proxy session check", () => {
  it("trusts a locally verified subject and never calls getUser", async () => {
    mocks.getClaims.mockResolvedValue({
      data: { claims: { sub: USER_ID } },
      error: null,
    });

    await proxy(requestFor("/products"));

    expect(mocks.getClaims).toHaveBeenCalledTimes(1);
    expect(mocks.getUser).not.toHaveBeenCalled();
    expect(mocks.redirect).not.toHaveBeenCalled();
    expect(mocks.next).toHaveBeenCalledTimes(1);
  });

  it("acts on the verified subject: a signed-in visit to sign-in is sent home", async () => {
    mocks.getClaims.mockResolvedValue({
      data: { claims: { sub: USER_ID } },
      error: null,
    });

    await proxy(requestFor("/sign-in"));

    expect(mocks.getUser).not.toHaveBeenCalled();
    expect(mocks.redirect).toHaveBeenCalledTimes(1);
    const url = mocks.redirect.mock.calls[0]?.[0] as URL;
    expect(url.pathname).toBe("/");
  });

  it.each([
    ["a failed verification", { data: null, error: new Error("invalid JWT") }],
    ["no data at all", { data: null, error: null }],
    [
      "claims without a subject",
      { data: { claims: { role: "authenticated" } }, error: null },
    ],
    ["an empty subject", { data: { claims: { sub: "" } }, error: null }],
  ])("falls back to getUser for %s", async (_case, claims) => {
    mocks.getClaims.mockResolvedValue(claims);
    mocks.getUser.mockResolvedValue({
      data: { user: { id: USER_ID } },
      error: null,
    });

    await proxy(requestFor("/products"));

    expect(mocks.getUser).toHaveBeenCalledTimes(1);
    expect(mocks.redirect).not.toHaveBeenCalled();
    expect(mocks.next).toHaveBeenCalledTimes(1);
  });

  it("redirects a rejected refresh instead of erroring", async () => {
    // The session is expired and Supabase refuses its refresh token. Both
    // verification paths return that error, not a session, so the answer is the
    // sign-in page — and the request must not render a page without an identity.
    const rejected = new Error("Invalid Refresh Token");
    mocks.getClaims.mockResolvedValue({ data: null, error: rejected });
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: rejected });

    await proxy(requestFor("/products"));

    expect(mocks.redirect).toHaveBeenCalledTimes(1);
    const url = mocks.redirect.mock.calls[0]?.[0] as URL;
    expect(url.pathname).toBe("/sign-in");
    expect(url.searchParams.get("next")).toBe("/products");
    expect(mocks.next).not.toHaveBeenCalled();
  });

  it("redirects to sign-in when the fallback finds no user", async () => {
    mocks.getClaims.mockResolvedValue({ data: null, error: null });
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });

    await proxy(requestFor("/products?page=2"));

    expect(mocks.redirect).toHaveBeenCalledTimes(1);
    const url = mocks.redirect.mock.calls[0]?.[0] as URL;
    expect(url.pathname).toBe("/sign-in");
    expect(url.searchParams.get("next")).toBe("/products?page=2");
  });
});

describe("demo token access", () => {
  const DEMO_TOKEN = "a".repeat(43);

  it("uses a live demo cookie as the identity and never asks Supabase", async () => {
    mocks.getDemoSession.mockResolvedValue({
      status: "active",
      userId: USER_ID,
      email: "demo-abc@demo.inventoryo.invalid",
      expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
    });

    await proxy(requestFor("/products", {}, { inventoryo_demo: DEMO_TOKEN }));

    expect(mocks.getDemoSession).toHaveBeenCalledWith(DEMO_TOKEN);
    expect(mocks.getClaims).not.toHaveBeenCalled();
    expect(mocks.getUser).not.toHaveBeenCalled();
    expect(mocks.redirect).not.toHaveBeenCalled();
    expect(mocks.next).toHaveBeenCalledTimes(1);
    const forwarded = lastNextInit().request.headers;
    expect(forwarded.get("x-verified-user-id")).toBe(USER_ID);
    expect(forwarded.get("x-verified-user-email")).toBe(
      encodeURIComponent("demo-abc@demo.inventoryo.invalid"),
    );
  });

  it("sends a demo session away from sign-in like any signed-in session", async () => {
    mocks.getDemoSession.mockResolvedValue({
      status: "active",
      userId: USER_ID,
      email: null,
      expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
    });

    await proxy(requestFor("/sign-in", {}, { inventoryo_demo: DEMO_TOKEN }));

    expect(mocks.redirect).toHaveBeenCalledTimes(1);
    expect((mocks.redirect.mock.calls[0]?.[0] as URL).pathname).toBe("/");
  });

  it("sends an expired demo cookie to the expired page, not to sign-in", async () => {
    mocks.getDemoSession.mockResolvedValue({
      status: "expired",
      expiresAt: new Date(Date.now() - 1000).toISOString(),
    });
    mocks.getClaims.mockResolvedValue({ data: null, error: null });
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });

    await proxy(requestFor("/products", {}, { inventoryo_demo: DEMO_TOKEN }));

    expect(mocks.getClaims).toHaveBeenCalledTimes(1);
    expect(mocks.redirect).toHaveBeenCalledTimes(1);
    expect((mocks.redirect.mock.calls[0]?.[0] as URL).pathname).toBe(
      "/demo/expired",
    );
    expect(mocks.next).not.toHaveBeenCalled();
  });

  it("lets a signed-out browser open the demo link and the expired notice", async () => {
    mocks.getClaims.mockResolvedValue({ data: null, error: null });
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });

    await proxy(requestFor(`/demo/${DEMO_TOKEN}`));
    await proxy(requestFor("/demo/expired"));

    expect(mocks.redirect).not.toHaveBeenCalled();
    expect(mocks.next).toHaveBeenCalledTimes(2);
  });

  it("marks the token path and every demo-session page noindex", async () => {
    mocks.getClaims.mockResolvedValue({ data: null, error: null });
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });

    const link = (await proxy(requestFor(`/demo/${DEMO_TOKEN}`))) as Response;
    expect(link.headers.get("x-robots-tag")).toBe("noindex, nofollow");

    mocks.getDemoSession.mockResolvedValue({
      status: "active",
      userId: USER_ID,
      email: null,
      expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
    });
    const page = (await proxy(
      requestFor("/products", {}, { inventoryo_demo: DEMO_TOKEN }),
    )) as Response;
    expect(page.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  });

  it("keeps ordinary signed-in pages indexable", async () => {
    mocks.getClaims.mockResolvedValue({
      data: { claims: { sub: USER_ID } },
      error: null,
    });

    const response = (await proxy(requestFor("/products"))) as Response;

    expect(response.headers.get("x-robots-tag")).toBeNull();
  });
});

describe("the app-wide headers on every response", () => {
  it("sets them on a rendered page", async () => {
    mocks.getClaims.mockResolvedValue({
      data: { claims: { sub: USER_ID } },
      error: null,
    });

    const response = (await proxy(requestFor("/products"))) as Response;

    expect(response.headers.get("x-frame-options")).toBe("DENY");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
  });

  it("sets them on a redirect too", async () => {
    mocks.getClaims.mockResolvedValue({ data: null, error: null });
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });

    const response = (await proxy(requestFor("/products"))) as Response;

    expect(response.headers.get("x-frame-options")).toBe("DENY");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
  });
});

describe("the verified identity handed to the render path", () => {
  it("forwards the locally verified subject and its email claim", async () => {
    mocks.getClaims.mockResolvedValue({
      data: { claims: { sub: USER_ID, email: "owner@cafe.test" } },
      error: null,
    });

    await proxy(requestFor("/products"));

    const forwarded = lastNextInit().request.headers;
    expect(forwarded.get("x-verified-user-id")).toBe(USER_ID);
    expect(forwarded.get("x-verified-user-email")).toBe(
      encodeURIComponent("owner@cafe.test"),
    );
  });

  it("forwards the identity the getUser fallback returned", async () => {
    mocks.getClaims.mockResolvedValue({ data: null, error: null });
    mocks.getUser.mockResolvedValue({
      data: { user: { id: USER_ID, email: "owner@cafe.test" } },
      error: null,
    });

    await proxy(requestFor("/products"));

    expect(lastNextInit().request.headers.get("x-verified-user-id")).toBe(
      USER_ID,
    );
  });

  it("overwrites a header the browser supplied", async () => {
    mocks.getClaims.mockResolvedValue({
      data: { claims: { sub: USER_ID } },
      error: null,
    });

    await proxy(
      requestFor("/products", {
        "x-verified-user-id": OTHER_ID,
        "x-verified-user-email": encodeURIComponent("attacker@example.com"),
      }),
    );

    const forwarded = lastNextInit().request.headers;
    expect(forwarded.get("x-verified-user-id")).toBe(USER_ID);
    expect(forwarded.get("x-verified-user-email")).toBeNull();
  });

  it("encodes an email a raw header value could not carry", async () => {
    mocks.getClaims.mockResolvedValue({
      data: { claims: { sub: USER_ID, email: "josé@example.com" } },
      error: null,
    });

    await proxy(requestFor("/products"));

    const forwarded = lastNextInit().request.headers.get(
      "x-verified-user-email",
    );
    expect(forwarded).toBe(encodeURIComponent("josé@example.com"));
  });

  it("does not forward anything for a signed-out request", async () => {
    mocks.getClaims.mockResolvedValue({ data: null, error: null });
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });

    await proxy(requestFor("/products"));

    expect(mocks.next).not.toHaveBeenCalled();
    expect(mocks.redirect).toHaveBeenCalledTimes(1);
  });

  it("keeps refreshed cookies on the response that carries the headers", async () => {
    mocks.getClaims.mockImplementation(async () => {
      mocks.cookiesAdapter?.setAll?.([
        { name: "sb-auth-token", value: "refreshed", options: { path: "/" } },
      ]);
      return { data: { claims: { sub: USER_ID } }, error: null };
    });

    await proxy(requestFor("/products"));

    expect(mocks.setCookie).toHaveBeenCalledWith("sb-auth-token", "refreshed", {
      path: "/",
    });
    expect(lastNextInit().request.headers.get("x-verified-user-id")).toBe(
      USER_ID,
    );
  });

  it("replays the cookies a getUser refresh wrote", async () => {
    // What an expired access token produces: local verification cannot answer, so
    // `getUser()` refreshes the session and the SDK hands the rotated cookies to the
    // adapter. They must reach both the request (the page reads the new session) and
    // the response (the browser has to store it), on a request that still renders.
    mocks.getClaims.mockResolvedValue({
      data: null,
      error: new Error("JWT expired"),
    });
    mocks.getUser.mockImplementation(async () => {
      mocks.cookiesAdapter?.setAll?.([
        { name: "sb-auth-token", value: "rotated", options: { path: "/" } },
      ]);
      return {
        data: { user: { id: USER_ID, email: "owner@cafe.test" } },
        error: null,
      };
    });

    await proxy(requestFor("/products"));

    expect(mocks.getUser).toHaveBeenCalledTimes(1);
    expect(mocks.requestCookieSet).toHaveBeenCalledWith(
      "sb-auth-token",
      "rotated",
    );
    expect(mocks.setCookie).toHaveBeenCalledWith("sb-auth-token", "rotated", {
      path: "/",
    });
    expect(mocks.redirect).not.toHaveBeenCalled();
    expect(lastNextInit().request.headers.get("x-verified-user-id")).toBe(
      USER_ID,
    );
  });

  it("clears the rejected session's cookies on the sign-in page", async () => {
    // A rejected refresh removes the dead session from storage; on the signed-out
    // sign-in pass-through that deletion has to reach the browser, or every later
    // request retries a refresh that cannot succeed.
    const rejected = new Error("Invalid Refresh Token");
    mocks.getClaims.mockImplementation(async () => {
      mocks.cookiesAdapter?.setAll?.([
        {
          name: "sb-auth-token",
          value: "",
          options: { path: "/", maxAge: 0 },
        },
      ]);
      return { data: null, error: rejected };
    });
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: rejected });

    await proxy(requestFor("/sign-in"));

    expect(mocks.redirect).not.toHaveBeenCalled();
    expect(mocks.next).toHaveBeenCalledTimes(1);
    expect(mocks.setCookie).toHaveBeenCalledWith("sb-auth-token", "", {
      path: "/",
      maxAge: 0,
    });
  });
});
