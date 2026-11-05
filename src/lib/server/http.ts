import "server-only";

export const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function readBody<T extends object>(req: Request): Promise<Partial<T>> {
  try {
    const b = await req.json();
    return b && typeof b === "object" ? (b as Partial<T>) : {};
  } catch {
    return {};
  }
}

/** Basis-URL der App für Rücksprung-Links (Stripe success/cancel). */
export const appOrigin = (req: Request) => process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || new URL(req.url).origin;
