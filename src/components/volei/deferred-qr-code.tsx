"use client";
import { useState } from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { VolleyLoader } from "./spinner";
import styles from "./organization.module.css";

export function DeferredQrCode({ src, alt }: { src: string; alt: string }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  return (
    <details onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Meu QR code de chegada</summary>
      {open && (
        <div className={styles.qr}>
          {state === "loading" && (
            <VolleyLoader size="small" message="Preparando seu QR code" />
          )}
          {state === "error" ? (
            <>
              <p role="status">
                Não foi possível carregar o código. Confira se sua vaga continua
                confirmada.
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setState("loading");
                  setAttempt((value) => value + 1);
                }}
              >
                Tentar novamente
              </Button>
            </>
          ) : (
            <Image
              key={attempt}
              src={`${src}?v=${attempt}`}
              width={224}
              height={224}
              alt={alt}
              unoptimized
              loading="eager"
              onLoad={() => setState("ready")}
              onError={() => setState("error")}
            />
          )}
          <p>
            Apresente à organização na chegada. O responsável lê com a câmera do
            celular, entra no painel e confirma seu nome. O código não confirma
            chegada sozinho nem dá acesso ao seu cadastro.
          </p>
        </div>
      )}
    </details>
  );
}
