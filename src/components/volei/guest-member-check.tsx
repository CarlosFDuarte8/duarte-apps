"use client";

import { useEffect, useState } from "react";
import { checkGuestMemberName } from "@/app/volei/guest-member-actions";

export function useGuestMemberCheck(name: string, enabled: boolean) {
  const query = name.trim();
  const [result, setResult] = useState<{
    query: string;
    names: string[];
    error: string;
  }>({ query: "", names: [], error: "" });
  useEffect(() => {
    if (!enabled || query.length < 2) return;
    let current = true;
    const timer = setTimeout(() => {
      checkGuestMemberName(query)
        .then((value) => {
          if (current) setResult({ query, ...value });
        })
        .catch(() => {
          if (current)
            setResult({
              query,
              names: [],
              error:
                "Não foi possível conferir o nome agora. Tente enviar o convite para conferir.",
            });
        });
    }, 350);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [query, enabled]);
  const visible = enabled && result.query === query;
  const names = visible ? result.names : [];
  return {
    duplicate: names.length > 0,
    notice: (
      <>
        {names.length > 0 && (
          <div role="status" className="game-notice is-warning">
            <div className="volley-form">
              <p>Já existe cadastro de membro com este nome:</p>
              <ul>
                {names.map((value) => (
                  <li key={value}>
                    <strong>{value}</strong>
                  </li>
                ))}
              </ul>
              <p>
                Essa pessoa deve acessar com o próprio celular para confirmar
                presença como membro. Se for outra pessoa com o mesmo nome, fale
                com a organização.
              </p>
            </div>
          </div>
        )}
        {visible && result.error && (
          <p role="status" className="volley-muted">
            {result.error}
          </p>
        )}
      </>
    ),
  };
}
