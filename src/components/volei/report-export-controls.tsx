"use client";
import { Button } from "@/components/ui/button";
import styles from "./organization.module.css";

/** The report stays server-rendered; only export actions need browser JavaScript. */
export function ReportExportControls({
  csv,
  filename,
}: {
  csv: string;
  filename: string;
}) {
  function download() {
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <div className={`${styles.actions} ${styles.printActions}`}>
      <Button type="button" onClick={() => window.print()}>
        Imprimir / salvar em PDF
      </Button>
      <Button type="button" variant="outline" onClick={download}>
        Baixar planilha CSV
      </Button>
    </div>
  );
}
