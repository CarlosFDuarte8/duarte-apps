"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ageOn } from "@/lib/volei/profile";
import type { VolleyNotice } from "@/lib/volei/notices";
import { RegistrationNotices } from "./notice-feed";

export function BirthRegistrationNotices({ birthDate, onDate }: { birthDate: string; onDate?: string }) {
  const [notices,setNotices] = useState<VolleyNotice[]>([]);
  const [failed,setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/volei/avisos/conteudo",{ signal: controller.signal,cache: "no-store" }).then(async response => {
      if (!response.ok) throw new Error("Avisos indisponíveis");
      setNotices(await response.json());
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  },[]);
  const age = ageOn(birthDate,onDate);
  return <>
    <RegistrationNotices notices={notices.filter(notice => notice.audience === "all" || age !== null && age < 18)} />
    {failed && <p className="volley-muted">Os avisos não carregaram. <Link className="underline" href="/volei/avisos">Consulte a Central de avisos</Link> antes de se inscrever.</p>}
  </>;
}
