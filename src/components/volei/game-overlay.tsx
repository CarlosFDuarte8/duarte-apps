"use client";
import { Dialog } from "radix-ui";
import type { ReactNode } from "react";
export function GameOverlay({
  children,
  onExit,
  busy = false,
}: {
  children: ReactNode;
  onExit: () => void;
  busy?: boolean;
}) {
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open && !busy) onExit();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="vc-game-backdrop" />
        <Dialog.Content className="volley-app vc-game-overlay" data-ui="quadra" data-court-operations onEscapeKeyDown={event => { if (busy) event.preventDefault(); }}>
          <Dialog.Title className="sr-only">Modo jogo</Dialog.Title>
          <Dialog.Description className="sr-only">
            Placar, cronômetro e organização dos times na quadra.
          </Dialog.Description>
          <div className="volley-content volley-live-content">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
