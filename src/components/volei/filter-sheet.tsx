"use client";

import type { ReactNode } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet,SheetTrigger,SheetClose,SheetContent,SheetHeader,SheetFooter,SheetTitle,SheetDescription } from "@/components/ui/sheet";

/** Sheet portals keep the volleyball control tokens without adding another page/main. */
export function VolleyFilterSheet({ open,onOpenChange,trigger,children,shown,onApply,onClear,title = "Filtrar membros", mobileBottom = false }: {
  open: boolean; onOpenChange: (open: boolean) => void; trigger: ReactNode; children: ReactNode; shown: number;
  onApply: () => void; onClear: () => void; title?: string;
  mobileBottom?: boolean;
}) {
  return <Sheet open={open} onOpenChange={onOpenChange}>
    <SheetTrigger asChild data-slot="button">{trigger}</SheetTrigger>
    <SheetContent className="volley-app volley-filter-sheet" data-mobile-bottom={mobileBottom || undefined} data-ui="quadra" showCloseButton={false}>
      <form className="volley-content volley-sheet-layout" onSubmit={event => { event.preventDefault(); onApply(); onOpenChange(false); }}>
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle><SheetDescription>Combine os filtros para encontrar as pessoas do seu grupo.</SheetDescription>
          <SheetClose asChild data-slot="button"><Button type="button" className="volley-sheet-close" variant="ghost" size="icon" aria-label="Fechar filtros"><X aria-hidden="true" /></Button></SheetClose>
        </SheetHeader>
        <div className="volley-sheet-fields">{children}</div>
        <SheetFooter><p role="status">{shown} {shown === 1 ? "membro encontrado" : "membros encontrados"}</p><Button type="submit">Aplicar filtros</Button><Button type="button" variant="outline" onClick={onClear}>Limpar seleção</Button></SheetFooter>
      </form>
    </SheetContent>
  </Sheet>;
}
