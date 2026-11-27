"use server";

import { z } from "zod";
import { memberApi, unwrap } from "@/lib/api/client";
import { isApiError } from "@/lib/api/errors";
import { getAccessToken } from "@/lib/session/server";

// Result codes, no text: the client shows the message in the Member's language.
export type SetMyServicesResult =
  | { ok: true; serviceIds: number[] }
  | { ok: false; reason: "signed-out" | "failed" };

const serviceIds = z.array(z.number().int().positive()).max(20);

/** PUT /me/services: replaces the Member's whole list (the chips send the full set each time). */
export async function setMyServices(ids: number[]): Promise<SetMyServicesResult> {
  const parsed = serviceIds.safeParse([...new Set(ids)]);
  if (!parsed.success) return { ok: false, reason: "failed" };
  const token = await getAccessToken();
  if (!token) return { ok: false, reason: "signed-out" };
  try {
    const saved = await unwrap(
      memberApi(token).PUT("/me/services", { body: { serviceIds: parsed.data } }),
    );
    return { ok: true, serviceIds: saved.data.map((s) => s.id) };
  } catch (error) {
    if (isApiError(error, "unauthorized")) return { ok: false, reason: "signed-out" };
    return { ok: false, reason: "failed" };
  }
}
