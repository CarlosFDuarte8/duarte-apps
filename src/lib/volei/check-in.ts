import { z } from "zod";
/** Return links never accept an external URL or an arbitrary administrative path. */
export function checkInDestination(value: unknown) {
  if (typeof value !== "string") return null;
  const match = /^\/admin\/volei\/([^/]+)\/check-in\/([^/]+)$/.exec(value);
  return match &&
    z.uuid().safeParse(match[1]).success &&
    z.uuid().safeParse(match[2]).success
    ? value
    : null;
}
