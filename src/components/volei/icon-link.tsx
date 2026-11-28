"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Tooltip,TooltipTrigger,TooltipContent } from "@/components/ui/tooltip";
import { LinkPending } from "./link-pending";

/** Render within one TooltipProvider per list, retaining an accessible name on touch and keyboard. */
export function VolleyIconLink({ href,label,tooltip,children }: { href: string; label: string; tooltip: string; children: ReactNode }) {
  return <Tooltip><TooltipTrigger asChild data-slot="button"><Button asChild variant="outline" size="icon"><Link href={href} aria-label={label}>{children}<LinkPending /></Link></Button></TooltipTrigger><TooltipContent className="volley-tooltip" sideOffset={6}>{tooltip}</TooltipContent></Tooltip>;
}
