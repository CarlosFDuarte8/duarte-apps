"use client";
import { useLinkStatus } from "next/link";
import { VolleySpinner } from "./spinner";
export function LinkPending() {
  const { pending } = useLinkStatus();
  return pending ? (
    <span
      className="volley-nav-pending"
      role="status"
      aria-label="Abrindo página"
    >
      <VolleySpinner size="icon" />
    </span>
  ) : null;
}
