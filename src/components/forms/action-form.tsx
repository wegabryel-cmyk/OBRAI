"use client";
import { useActionState, useEffect, useRef, useTransition } from "react";
import { toast } from "sonner";
import type { ActionResult } from "@/lib/action-result";
import { Button, type ButtonProps } from "@/components/ui/button";
import { SubmitButton } from "./submit-button";
import { FormMessage } from "./form-message";

type FormAction = (prev: ActionResult<unknown> | null, form: FormData) => Promise<ActionResult<unknown>>;

/**
 * Formulário genérico para Server Actions que retornam ActionResult:
 * mostra erros acessíveis, avisa sucesso com toast e limpa os campos quando pedido.
 */
export function ActionForm({
  action,
  children,
  submitLabel,
  pendingText,
  resetOnSuccess = true,
  className,
  submitClassName,
  submitVariant,
}: {
  action: FormAction;
  children: React.ReactNode;
  submitLabel: string;
  pendingText?: string;
  resetOnSuccess?: boolean;
  className?: string;
  submitClassName?: string;
  submitVariant?: ButtonProps["variant"];
}) {
  // o aviso é disparado aqui (e não num efeito) porque o formulário pode sumir da tela após salvar
  const [state, formAction] = useActionState(async (prev: ActionResult<unknown> | null, form: FormData) => {
    const r = await action(prev, form);
    if (r?.ok) toast.success(r.message ?? "Salvo.");
    return r;
  }, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);
  const fieldErrors = state && !state.ok && state.fieldErrors ? Object.values(state.fieldErrors).flat().filter(Boolean) : [];
  return (
    <form ref={ref} action={formAction} className={className}>
      {children}
      {state && !state.ok && (
        <div className="sm:col-span-full">
          <FormMessage tone="error">
            {state.error}
            {fieldErrors.length > 0 && (
              <ul className="mt-1 list-disc pl-4">
                {fieldErrors.map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
            )}
          </FormMessage>
        </div>
      )}
      <SubmitButton pendingText={pendingText} className={submitClassName} variant={submitVariant}>
        {submitLabel}
      </SubmitButton>
    </form>
  );
}

/** Botão para ação de um clique (com confirmação opcional). */
export function ActionButton({
  action,
  confirm,
  children,
  ...props
}: Omit<ButtonProps, "onClick" | "action"> & { action: () => Promise<ActionResult<unknown>>; confirm?: string }) {
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      disabled={pending || props.disabled}
      aria-busy={pending}
      onClick={() =>
        start(async () => {
          if (confirm && !window.confirm(confirm)) return;
          const r = await action();
          if (r.ok) toast.success(r.message ?? "Pronto.");
          else toast.error(r.error);
        })
      }
      {...props}
    >
      {children}
    </Button>
  );
}
