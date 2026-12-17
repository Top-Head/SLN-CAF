"use client";

import { Check, Lock, MessageCircle, Minus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { StatusBadge } from "@/components/shared/status-badge";
import { cn } from "@/lib/utils";
import { generateAccessCode } from "@/lib/utils/access-code";

import {
  ADMINS,
  INACTIVITY_OPTIONS,
  OPTIONS,
  PERMISSION_ROLES,
  PERMISSIONS,
  type Permission,
  REMINDER_OPTIONS,
  type SectionProps,
  type SettingsFormProps,
} from "../_lib/settings";
import {
  Divider,
  Field,
  OptionRow,
  SelectInput,
  SettingsGroupLabel,
  SettingsSection,
  SettingsTable,
  TextInput,
  ToggleOption,
} from "./settings-ui";

function PermissionCell({ access }: { access: Permission }) {
  if (access === true) return <Check aria-label="Permitido" className="size-4 text-positive" />;
  if (access === false) return <Minus aria-label="Sem acesso" className="size-4 text-catalog-faint" />;
  return (
    <span className="flex items-center gap-1.5 text-xs text-neutral">
      <Check aria-hidden className="size-3.5 text-pending" />
      {access}
    </span>
  );
}

export function UsersSection() {
  return (
    <SettingsSection
      id="utilizadores"
      title="Utilizadores e permissões"
      description="Cada perfil só acede às funções e aos dados que lhe cabem"
    >
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center gap-4">
          <SettingsGroupLabel>Administradores · Directores</SettingsGroupLabel>
          <Link href="/professores" className="ml-auto text-[13px] font-medium text-primary hover:underline">
            Gerir professores
          </Link>
        </div>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {ADMINS.map((admin) => (
            <li key={admin.email} className="flex items-center gap-2.5 rounded-lg border px-3 py-2.5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-primary">
                {admin.initials}
              </span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate text-[13px] font-medium">{admin.name}</span>
                <span className="truncate text-[11px] text-muted-foreground">{admin.email}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>

      <SettingsTable
        columns={[
          { label: "Permissão" },
          ...PERMISSION_ROLES.map((role, i) => ({
            label: role,
            className: ["w-[100px]", "w-[130px]", "w-[140px]", "w-[130px]"][i],
          })),
        ]}
      >
        {PERMISSIONS.map((permission) => (
          <tr key={permission.name}>
            <td>{permission.name}</td>
            {permission.access.map((access, i) => (
              <td key={PERMISSION_ROLES[i]}>
                <PermissionCell access={access} />
              </td>
            ))}
          </tr>
        ))}
      </SettingsTable>
    </SettingsSection>
  );
}

function NumberSetting({
  id,
  value,
  min,
  max,
  suffix,
  onChange,
}: {
  id: string;
  value: number;
  min: number;
  max: number;
  suffix: string;
  onChange: (value: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft === null) return;
    const parsed = Number(draft.replace(/\D/g, ""));
    onChange(Math.max(min, Math.min(max, Number.isFinite(parsed) && draft.trim() ? parsed : value)));
    setDraft(null);
  };
  return (
    <TextInput
      id={id}
      inputMode="numeric"
      className="w-40"
      suffix={suffix}

      value={draft ?? value}
      onChange={setDraft}
      onBlur={commit}
      onKeyDown={(event) => event.key === "Enter" && commit()}
      title={`Entre ${min} e ${max}`}
    />
  );
}

export function SecuritySection({ value, onChange }: SettingsFormProps) {
  return (
    <SettingsSection
      id="seguranca"
      title="Segurança"
      description="Protecção das contas e dos dados contra acessos indevidos"
    >
      <ToggleOption
        title="Verificação em dois passos para administradores"
        description="Pede um código por SMS ou email ao entrar como director"
        checked={false}
        soon
      />
      <Divider />
      <OptionRow
        title="Terminar sessão por inactividade"
        description="Sai automaticamente quando a conta fica parada, mesmo com a app fechada"
        labelFor="inactividade"
      >
        <SelectInput
          id="inactividade"
          className="w-40"
          value={String(value.inactivity_minutes)}
          options={
            INACTIVITY_OPTIONS.some((o) => o.value === String(value.inactivity_minutes))
              ? INACTIVITY_OPTIONS
              : [...INACTIVITY_OPTIONS, { value: String(value.inactivity_minutes), label: `${value.inactivity_minutes} minutos` }]
          }
          onChange={(minutes) => onChange({ inactivity_minutes: Number(minutes) })}
        />
      </OptionRow>
      <Divider />
      <OptionRow
        title="Tamanho mínimo da palavra-passe"
        description="Entre 6 e 64. Vale para novas palavras-passe de professores e administradores"
        labelFor="palavra-passe-minimo"
      >
        <NumberSetting
          id="palavra-passe-minimo"
          min={6}
          max={64}
          suffix="caracteres"
          value={value.min_password_length}
          onChange={(min_password_length) => onChange({ min_password_length })}
        />
      </OptionRow>
      <Divider />
      <OptionRow
        title="Bloquear após tentativas falhadas"
        description="A conta fica bloqueada 15 minutos. Redefinir a palavra-passe desbloqueia-a"
        labelFor="tentativas"
      >
        <NumberSetting
          id="tentativas"
          min={1}
          max={20}
          suffix="tentativas"
          value={value.max_login_attempts}
          onChange={(max_login_attempts) => onChange({ max_login_attempts })}
        />
      </OptionRow>
      <Divider />
      <OptionRow
        title="Encriptação de dados"
        description="Palavras-passe e códigos de acesso são guardados cifrados e a ligação usa HTTPS"
      >
        <StatusBadge tone="positive">Sempre activa</StatusBadge>
      </OptionRow>
      <Divider />
      <ToggleOption
        title="Registar logs de acesso"
        description="Quem entrou, quando e o que fez. Obrigatório para auditoria"
        checked
        locked
      />
    </SettingsSection>
  );
}

export function CodesSection({ value, onChange }: SectionProps<"codes">) {
  const [example, setExample] = useState("K7QM-4X2P");

  return (
    <SettingsSection
      id="codigos"
      title="Códigos de acesso"
      description="Códigos que o director fornece aos estudantes para consultarem o boletim"
    >
      <div className="flex flex-wrap gap-4">
        <Field label="Formato">
          {(id) => (
            <SelectInput id={id} value={value.format} options={OPTIONS.codeFormats} onChange={(format) => onChange({ format })} />
          )}
        </Field>
        <Field label="Caracteres permitidos">
          {(id) => (
            <SelectInput id={id} value={value.charset} options={OPTIONS.codeCharsets} onChange={(charset) => onChange({ charset })} />
          )}
        </Field>
      </div>
      <div className="flex flex-wrap gap-4">
        <Field label="Validade do código">
          {(id) => (
            <SelectInput
              id={id}
              value={value.validity}
              options={OPTIONS.codeValidity}
              onChange={(validity) => onChange({ validity })}
            />
          )}
        </Field>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="text-xs font-medium text-neutral">Pré-visualização</span>
          <div className="flex items-center gap-2.5">
            <output
              aria-label="Código de exemplo"
              className="flex h-10 items-center rounded-md bg-accent px-3.5 font-mono text-[15px] font-medium tracking-[1.5px] text-primary"
            >
              {example}
            </output>
            <button
              type="button"
              onClick={() => setExample(generateAccessCode())}
              className="text-[13px] font-medium text-primary hover:underline"
            >
              Gerar outro exemplo
            </button>
          </div>
        </div>
      </div>
      <div className="flex flex-col gap-3.5">
        <ToggleOption
          title="Regenerar invalida o código anterior"
          description="O código antigo deixa de funcionar assim que um novo é gerado"
          checked={value.regenerateInvalidates}
          onChange={(regenerateInvalidates) => onChange({ regenerateInvalidates })}
        />
        <Divider />
        <ToggleOption
          title="O mesmo código dá acesso ao boletim"
          description="O estudante usa um único código para entrar e consultar o boletim"
          checked={value.sameCode}
          onChange={(sameCode) => onChange({ sameCode })}
        />
        <Divider />
        <ToggleOption
          title="Permitir descarregar o boletim em PDF"
          description="O estudante pode guardar ou imprimir o boletim a partir da área dele"
          checked={value.allowPdf}
          onChange={(allowPdf) => onChange({ allowPdf })}
        />
      </div>
    </SettingsSection>
  );
}

function ChannelChip({
  label,
  on,
  locked,
  soon,
  onToggle,
}: {
  label: string;
  on: boolean;
  locked?: boolean;
  soon?: boolean;
  onToggle?: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={locked || soon}
      onClick={onToggle}
      title={locked ? "Sempre activo" : soon ? "Em breve" : undefined}
      className={cn(
        "flex h-[30px] items-center gap-1.5 rounded-2xl border px-3 text-xs font-medium transition-colors",
        on ? "border-primary bg-accent text-primary" : "bg-card text-neutral hover:bg-muted",
        soon && "cursor-not-allowed opacity-55 hover:bg-card",
        locked && "cursor-default",
      )}
    >
      {on ? <Check className="size-3.5" /> : <MessageCircle className="size-3.5" />}
      {label}
      {locked && <Lock aria-hidden className="size-3" />}
      {soon && <span className="text-[10px] font-normal">· Em breve</span>}
    </button>
  );
}

export function NotificationsSection({ value, onChange }: SettingsFormProps) {
  return (
    <SettingsSection
      id="notificacoes"
      title="Notificações"
      description="Avisos automáticos enviados a professores e directores"
    >
      <div role="group" aria-label="Canais" className="flex flex-wrap items-center gap-2.5">
        <span className="text-xs font-medium text-neutral">Canais:</span>
        <ChannelChip label="No sistema" on locked />
        <ChannelChip
          label="Push (telemóvel e computador)"
          on={value.push_notifications}
          onToggle={() => onChange({ push_notifications: !value.push_notifications })}
        />
        <ChannelChip label="Email" on={false} soon />
        <ChannelChip label="SMS" on={false} soon />
      </div>
      <p className="-mt-2 text-xs text-muted-foreground">
        O push chega mesmo com a app fechada, a quem o activar no sino de notificações.
      </p>
      <div className="flex flex-col gap-3.5">
        <OptionRow
          title="Lembrar professores antes do fim do prazo"
          description="Enviado a quem ainda tem notas por lançar na disciplina"
          labelFor="lembrete"
        >
          <SelectInput
            id="lembrete"
            className="w-40"
            value={String(value.reminder_days)}
            options={
              REMINDER_OPTIONS.some((o) => o.value === String(value.reminder_days))
                ? REMINDER_OPTIONS
                : [...REMINDER_OPTIONS, { value: String(value.reminder_days), label: `${value.reminder_days} dias antes` }]
            }
            onChange={(days) => onChange({ reminder_days: Number(days) })}
          />
        </OptionRow>
        <Divider />
        <ToggleOption
          title="Avisar os directores quando uma pauta fica completa"
          description="Inclui a ligação directa para rever e publicar"
          checked={false}
          soon
        />
        <Divider />
        <ToggleOption
          title="Alertar alterações de notas fora do prazo"
          description="Notifica os outros directores sempre que uma nota é corrigida depois do prazo"
          checked={false}
          soon
        />
        <Divider />
        <ToggleOption
          title="Resumo semanal do lançamento"
          description="Email às segundas-feiras com o progresso por disciplina e turma"
          checked={false}
          soon
        />
      </div>
    </SettingsSection>
  );
}
