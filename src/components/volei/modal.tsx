"use client";

import type { ReactNode } from "react";
import { Dialog } from "radix-ui";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";

type ModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: ReactNode;
  title: string;
  description: string;
  busy?: boolean;
  children?: ReactNode;
};

export function VolleyModal({
  open,
  onOpenChange,
  trigger,
  title,
  description,
  busy = false,
  children,
}: ModalProps) {
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(value) => {
        if (!busy) onOpenChange(value);
      }}
    >
      <Dialog.Trigger asChild data-slot="button">
        {trigger}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="volley-modal-overlay" />
        <Dialog.Content
          className="volley-app volley-modal"
          data-ui="quadra"
          onEscapeKeyDown={(event) => {
            if (busy) event.preventDefault();
          }}
          onPointerDownOutside={(event) => {
            if (busy) event.preventDefault();
          }}
        >
          <div className="volley-content volley-modal-layout">
            <header className="volley-modal-header">
              <Dialog.Title>{title}</Dialog.Title>
              <Dialog.Description>{description}</Dialog.Description>
              <Dialog.Close asChild data-slot="button">
                <Button
                  className="volley-modal-close"
                  type="button"
                  size="icon"
                  variant="ghost"
                  disabled={busy}
                  aria-label="Fechar janela"
                >
                  <X aria-hidden="true" />
                </Button>
              </Dialog.Close>
            </header>
            <div className="volley-modal-body">{children}</div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** A failed action stays open. The caller closes only after a successful server response. */
export function VolleyConfirmation({
  open,
  onOpenChange,
  trigger,
  title,
  description,
  busy = false,
  children,
  confirmLabel,
  onConfirm,
  destructive = false,
}: ModalProps & {
  confirmLabel: string;
  onConfirm: () => void;
  destructive?: boolean;
}) {
  return (
    <AlertDialog
      open={open}
      onOpenChange={(value) => {
        if (!busy) onOpenChange(value);
      }}
    >
      <AlertDialogTrigger asChild data-slot="button">
        {trigger}
      </AlertDialogTrigger>
      <AlertDialogContent
        className="volley-app volley-modal volley-confirmation"
        data-ui="quadra"
        onEscapeKeyDown={(event) => {
          if (busy) event.preventDefault();
        }}
      >
        <form
          className="volley-content volley-modal-layout"
          onSubmit={(event) => {
            event.preventDefault();
            onConfirm();
          }}
        >
          <AlertDialogHeader className="volley-modal-header">
            <AlertDialogTitle>{title}</AlertDialogTitle>
            <AlertDialogDescription>{description}</AlertDialogDescription>
          </AlertDialogHeader>
          {children && (
            <div className="volley-modal-body">
              <fieldset
                className="volley-modal-fields volley-form"
                disabled={busy}
              >
                {children}
              </fieldset>
            </div>
          )}
          <AlertDialogFooter className="volley-modal-footer">
            <AlertDialogCancel data-slot="button" disabled={busy}>
              Cancelar
            </AlertDialogCancel>
            <Button
              type="submit"
              variant={destructive ? "destructive" : "default"}
              loading={busy}
            >
              {confirmLabel}
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
