"use client";

import { useId } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { paginationPages } from "@/lib/volei/pagination";
import styles from "./pagination.module.css";

export function VolleyPagination({
  page,
  totalPages,
  start,
  end,
  total,
  pageSize,
  onPage,
  onPageSize,
  label = "Paginação dos membros",
}: {
  page: number;
  totalPages: number;
  start: number;
  end: number;
  total: number;
  pageSize: number;
  onPage: (page: number) => void;
  onPageSize: (size: number) => void;
  label?: string;
}) {
  const id = useId();
  return (
    <footer className={styles.footer}>
      <p className={styles.count} aria-live="polite">
        Exibindo {start}–{end} de {total}
      </p>
      <nav aria-label={label} className={styles.pages}>
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Página anterior"
          disabled={page === 1}
          onClick={() => onPage(page - 1)}
        >
          <ChevronLeft aria-hidden="true" />
        </Button>
        <div className={styles.numbers}>
          {paginationPages(page, totalPages).map((item) =>
            typeof item === "number" ? (
              <Button
                key={item}
                type="button"
                variant={item === page ? "default" : "ghost"}
                size="icon"
                aria-label={`Página ${item}`}
                aria-current={item === page ? "page" : undefined}
                onClick={() => onPage(item)}
              >
                {item}
              </Button>
            ) : (
              <span key={item} aria-hidden="true">
                …
              </span>
            ),
          )}
        </div>
        <div className={styles.compactNumbers}>
          {Array.from(
            { length: Math.min(3, totalPages) },
            (_, index) =>
              Math.max(1, Math.min(page - 1, totalPages - 2)) + index,
          ).map((item) => (
            <Button
              key={item}
              type="button"
              variant={item === page ? "default" : "ghost"}
              size="icon"
              aria-label={`Página ${item}`}
              aria-current={item === page ? "page" : undefined}
              onClick={() => onPage(item)}
            >
              {item}
            </Button>
          ))}
        </div>
        <span className={styles.mobilePage} aria-live="polite">
          {page} de {totalPages}
        </span>
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Próxima página"
          disabled={page === totalPages}
          onClick={() => onPage(page + 1)}
        >
          <ChevronRight aria-hidden="true" />
        </Button>
      </nav>
      <div className={styles.size}>
        <label htmlFor={id}>Itens por página</label>
        <NativeSelect
          id={id}
          value={pageSize}
          onChange={(event) => onPageSize(Number(event.target.value))}
        >
          {[5, 10, 15, 20, 50].map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </NativeSelect>
      </div>
    </footer>
  );
}
