"use client";

import { Mail, Phone, Settings2, Upload } from "lucide-react";
import Link from "next/link";
import { useRef } from "react";

import { StatusBadge } from "@/components/shared/status-badge";
import { useAllSchoolYears } from "@/hooks/academic/use-school-years";
import { useAllTrimesters } from "@/hooks/assessments/use-trimesters";
import { DEFAULT_LOGO } from "@/lib/brand/brand-store";
import { isHexColor } from "@/lib/brand/theme";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";

import { BRAND_COLORS, type SettingsFormProps } from "../_lib/settings";
import { Field, outlineButton, SelectInput, SettingsSection, SettingsTable, TextInput } from "./settings-ui";

const MAX_FILE_BYTES = 2 * 1024 * 1024;
const MAX_SVG_BYTES = 200 * 1024;
const LOGO_SIZE = 512;

function readAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

async function logoFromFile(file: File) {
  if (file.type === "image/svg+xml") {
    if (file.size > MAX_SVG_BYTES) throw new Error("O SVG tem de ter no máximo 200 KB.");
    return readAsDataUrl(file);
  }
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Não foi possível ler a imagem."));
      img.src = url;
    });
    const scale = Math.min(1, LOGO_SIZE / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/png");
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function IdentitySection({ value, onChange }: SettingsFormProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const color = value.primary_color.toUpperCase();

  return (
    <SettingsSection
      id="identidade"
      title="Identidade da instituição"
      description="Nome, logótipo, contactos e cor que aparecem no sistema, no login e nas pautas"
    >
      <div className="flex flex-wrap items-center gap-4">
        <div className="relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed bg-table-head">
          {/* eslint-disable-next-line @next/next/no-img-element -- data URL ou logótipo por omissão */}
          <img src={value.logo || DEFAULT_LOGO} alt="Logótipo" className="size-full object-contain p-2" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-[13px] font-medium">Logótipo</span>
          <span className="text-xs text-muted-foreground">
            PNG, JPG, WebP ou SVG, até 2 MB. É reduzido a {LOGO_SIZE} px para carregar depressa.
          </span>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          className="sr-only"
          aria-label="Carregar novo logótipo"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            if (file.size > MAX_FILE_BYTES) {
              notify.error("O logótipo tem de ter no máximo 2 MB.");
              return;
            }
            logoFromFile(file).then(
              (logo) => onChange({ logo }),
              (cause) => notify.error(cause, "Não foi possível carregar o logótipo."),
            );
          }}
        />
        <button type="button" onClick={() => fileRef.current?.click()} className={outlineButton}>
          <Upload className="size-4 text-neutral" />
          Carregar novo
        </button>
        <button
          type="button"
          disabled={!value.logo}
          onClick={() => onChange({ logo: "" })}
          className="text-[13px] font-medium text-primary hover:underline disabled:opacity-40 disabled:no-underline"
        >
          Repor original
        </button>
      </div>

      <div className="flex flex-wrap gap-4">
        <Field label="Nome do sistema">
          {(id) => (
            <TextInput id={id} maxLength={60} value={value.system_name} onChange={(system_name) => onChange({ system_name })} />
          )}
        </Field>
        <Field label="Subtítulo do sistema">
          {(id) => (
            <TextInput
              id={id}
              maxLength={80}
              value={value.system_subtitle}
              onChange={(system_subtitle) => onChange({ system_subtitle })}
            />
          )}
        </Field>
      </div>
      <div className="flex flex-wrap gap-4">
        <Field label="Nome da instituição">
          {(id) => (
            <TextInput
              id={id}
              maxLength={150}
              value={value.institution_name}
              onChange={(institution_name) => onChange({ institution_name })}
            />
          )}
        </Field>
        <Field label="Sigla" className="max-w-40 min-w-32">
          {(id) => <TextInput id={id} maxLength={20} value={value.acronym} onChange={(acronym) => onChange({ acronym })} />}
        </Field>
      </div>
      <div className="flex flex-wrap gap-4">
        <Field label="Email da secretaria">
          {(id) => (
            <TextInput id={id} type="email" icon={Mail} value={value.email} onChange={(email) => onChange({ email })} />
          )}
        </Field>
        <Field label="Telefone">
          {(id) => (
            <TextInput id={id} type="tel" icon={Phone} maxLength={30} value={value.phone} onChange={(phone) => onChange({ phone })} />
          )}
        </Field>
      </div>
      <Field label="Morada">
        {(id) => <TextInput id={id} maxLength={200} value={value.address} onChange={(address) => onChange({ address })} />}
      </Field>

      <div className="flex flex-col gap-2">
        <span id="cor-principal" className="text-xs font-medium text-neutral">
          Cor principal
        </span>
        <div role="radiogroup" aria-labelledby="cor-principal" className="flex flex-wrap items-center gap-2.5">
          {BRAND_COLORS.map((preset) => {
            const selected = preset.toUpperCase() === color;
            return (
              <button
                key={preset}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-label={preset}
                onClick={() => onChange({ primary_color: preset.toUpperCase() })}
                className={cn(
                  "flex size-8 items-center justify-center rounded-full border-2 transition-colors",
                  selected ? "border-current" : "border-transparent",
                )}
                style={{ color: preset }}
              >
                <span className="size-6 rounded-full" style={{ backgroundColor: preset }} />
              </button>
            );
          })}
          <label
            className={cn(
              "relative flex size-8 cursor-pointer items-center justify-center rounded-full border-2",
              BRAND_COLORS.some((p) => p.toUpperCase() === color) ? "border-dashed border-border" : "border-current",
            )}
            style={{ color }}
            title="Escolher outra cor"
          >
            <span
              className="size-6 rounded-full"
              style={{ background: "conic-gradient(red, yellow, lime, aqua, blue, magenta, red)" }}
            />
            <input
              type="color"
              aria-label="Escolher outra cor"
              value={isHexColor(value.primary_color) ? value.primary_color : "#1b7a34"}
              onChange={(event) => onChange({ primary_color: event.target.value.toUpperCase() })}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
          </label>
          <span className="text-xs text-muted-foreground">
            {color} · botões, destaques e menu. A pré-visualização já está activa; guarde para aplicar a todos.
          </span>
        </div>
      </div>
    </SettingsSection>
  );
}

const formatDate = (value?: string | null) =>
  value ? new Date(`${value}T00:00:00`).toLocaleDateString("pt-PT") : "—";

export function YearSection({ value, onChange }: SettingsFormProps) {
  const years = useAllSchoolYears();
  const trimesters = useAllTrimesters();

  const sortedYears = [...years.items].sort((a, b) => b.ano_inicio - a.ano_inicio);
  const yearId = value.active_school_year ?? sortedYears[0]?.id ?? "";
  const yearTrimesters = trimesters.items
    .filter((t) => t.school_year === yearId)
    .sort((a, b) => a.numero - b.numero);

  return (
    <SettingsSection
      id="ano-lectivo"
      title="Ano lectivo"
      description="Ano usado por omissão no sistema e trimestre aberto ao lançamento de notas"
    >
      <div className="flex flex-wrap gap-4">
        <Field label="Ano lectivo activo">
          {(id) => (
            <SelectInput
              id={id}
              value={yearId}
              disabled={sortedYears.length === 0}
              options={
                sortedYears.length
                  ? sortedYears.map((y) => ({ value: y.id, label: `${y.ano_inicio}/${y.ano_fim}` }))
                  : [{ value: "", label: years.status === "success" ? "Sem anos lectivos" : "A carregar…" }]
              }
              onChange={(active_school_year) => onChange({ active_school_year, active_trimester: null })}
            />
          )}
        </Field>
        <Field label="Trimestre aberto ao lançamento">
          {(id) => (
            <SelectInput
              id={id}
              value={value.active_trimester ?? ""}
              disabled={yearTrimesters.length === 0}
              options={[
                { value: "", label: yearTrimesters.length ? "Nenhum (todos fechados)" : "Sem trimestres neste ano" },
                ...yearTrimesters.map((t) => ({ value: t.id, label: `${t.numero}.º trimestre` })),
              ]}
              onChange={(trimester) => onChange({ active_trimester: trimester || null })}
            />
          )}
        </Field>
      </div>

      <SettingsTable
        columns={[
          { label: "Trimestre" },
          { label: "Início do lançamento", className: "w-[170px]" },
          { label: "Fim do lançamento", className: "w-[170px]" },
          { label: "Estado", className: "w-[130px]" },
        ]}
      >
        {yearTrimesters.length === 0 ? (
          <tr>
            <td colSpan={4} className="text-center text-muted-foreground">
              {trimesters.status === "success" ? "Este ano lectivo ainda não tem trimestres." : "A carregar…"}
            </td>
          </tr>
        ) : (
          yearTrimesters.map((t) => (
            <tr key={t.id}>
              <td className="font-medium">{t.numero}.º trimestre</td>
              <td>{formatDate(t.data_inicio)}</td>
              <td>{formatDate(t.data_fim)}</td>
              <td>
                {t.status === "FECHADO" ? (
                  <StatusBadge tone="neutral">Fechado</StatusBadge>
                ) : t.lancamento_bloqueado ? (
                  <StatusBadge tone="pending">Bloqueado</StatusBadge>
                ) : (
                  <StatusBadge tone="positive">Aberto</StatusBadge>
                )}
              </td>
            </tr>
          ))
        )}
      </SettingsTable>

      <div className="flex flex-wrap items-center gap-3">
        <p className="flex-1 text-xs text-muted-foreground">
          Ao guardar, o trimestre escolhido fica aberto e os outros deste ano fecham. As datas de lançamento
          gerem-se em Períodos de lançamento.
        </p>
        <Link href="/periodos-de-lancamento" className={outlineButton}>
          <Settings2 className="size-4 text-neutral" />
          Períodos de lançamento
        </Link>
        <Link href="/turmas" className={outlineButton}>
          Gerir anos lectivos
        </Link>
      </div>
    </SettingsSection>
  );
}
