"use client";

import { Eye, EyeOff } from "lucide-react";
import { useId, useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useBrand } from "@/lib/brand/brand-store";
import { errorMessage } from "@/lib/notify";

export type PasswordValues = {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
};

type PasswordDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  askCurrent?: boolean;
  submitLabel?: string;
  onSubmit: (values: PasswordValues) => Promise<void>;
};

const EMPTY: PasswordValues = { currentPassword: "", newPassword: "", confirmPassword: "" };

export function PasswordDialog(props: PasswordDialogProps) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      {props.open && <PasswordForm {...props} />}
    </Dialog>
  );
}

function PasswordForm({
  onOpenChange,
  title,
  description,
  askCurrent = false,
  submitLabel = "Guardar",
  onSubmit,
}: PasswordDialogProps) {
  const id = useId();
  const minLength = useBrand().min_password_length;
  const [values, setValues] = useState(EMPTY);
  const [visible, setVisible] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = (key: keyof PasswordValues) => (event: React.ChangeEvent<HTMLInputElement>) => {
    setValues((current) => ({ ...current, [key]: event.target.value }));
    setError(null);
  };

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (askCurrent && !values.currentPassword) return setError("Indique a palavra-passe actual.");
    if (values.newPassword.length < minLength) {
      return setError(`A nova palavra-passe deve ter pelo menos ${minLength} caracteres.`);
    }
    if (values.newPassword !== values.confirmPassword) return setError("As palavras-passe não coincidem.");
    setPending(true);
    try {
      await onSubmit(values);
      onOpenChange(false);
    } catch (cause) {
      setError(errorMessage(cause, "Não foi possível alterar a palavra-passe."));
    } finally {
      setPending(false);
    }
  }

  const fields: { key: keyof PasswordValues; label: string; autoComplete: string }[] = [
    ...(askCurrent
      ? [{ key: "currentPassword" as const, label: "Palavra-passe actual", autoComplete: "current-password" }]
      : []),
    { key: "newPassword", label: "Nova palavra-passe", autoComplete: "new-password" },
    { key: "confirmPassword", label: "Confirmar nova palavra-passe", autoComplete: "new-password" },
  ];

  return (
    <DialogContent className="sm:max-w-md">
      <form onSubmit={submit} className="flex flex-col gap-5">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          {fields.map((field, index) => (
            <label key={field.key} htmlFor={`${id}-${field.key}`} className="flex flex-col gap-1.5 text-[13px] font-medium">
              {field.label}
              <span className="flex h-10 items-center gap-2 rounded-md border bg-card px-3 focus-within:ring-2 focus-within:ring-ring">
                <input
                  id={`${id}-${field.key}`}
                  type={visible ? "text" : "password"}
                  autoComplete={field.autoComplete}
                  autoFocus={index === 0}
                  value={values[field.key]}
                  onChange={update(field.key)}
                  className="w-full bg-transparent text-sm font-normal outline-none"
                />
                {index === 0 && (
                  <button
                    type="button"
                    onClick={() => setVisible((v) => !v)}
                    aria-label={visible ? "Esconder palavras-passe" : "Mostrar palavras-passe"}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                )}
              </span>
            </label>
          ))}
          <p className="text-xs text-muted-foreground">
            Use pelo menos {minLength} caracteres, misturando letras e números. Evite palavras-passe comuns.
          </p>
          {error && (
            <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-600">
              {error}
            </p>
          )}
        </div>

        <DialogFooter>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="h-10 rounded-md border bg-card px-4 text-[13px] font-medium transition-colors hover:bg-muted"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={pending}
            className="h-10 rounded-md bg-primary px-4 text-[13px] font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
          >
            {pending ? "A guardar..." : submitLabel}
          </button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
