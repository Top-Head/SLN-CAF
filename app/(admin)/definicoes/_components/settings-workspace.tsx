"use client";

import { Info, Loader2, RotateCcw, Save } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { PageContext } from "@/components/shared/page-context";
import {
  DEFAULT_SYSTEM_SETTINGS,
  loadBrand,
  previewBrandColor,
  setBrand,
  useBrand,
} from "@/lib/brand/brand-store";
import { notify } from "@/lib/notify";
import { updateSystemSettings, type SystemSettings, type SystemSettingsPatch } from "@/services/settings";
import { useAuth } from "@/hooks/auth/use-auth";
import { useAllTrimesters } from "@/hooks/assessments/use-trimesters";

import { DEFAULT_SETTINGS } from "../_lib/settings";
import { CodesSection, NotificationsSection, SecuritySection, UsersSection } from "./access-sections";
import { ApprovalSection, FormulasSection, RoundingSection, ScalesSection } from "./grading-sections";
import { IdentitySection, YearSection } from "./institution-sections";
import { SettingsNav } from "./settings-nav";
import { ComingSoon, outlineButton } from "./settings-ui";
import { AuditSection, DangerZone, DataSection } from "./system-sections";

type FieldKey = keyof SystemSettingsPatch;

const GROUPS: { label: string; fields: FieldKey[] }[] = [
  {
    label: "Identidade",
    fields: [
      "system_name",
      "system_subtitle",
      "institution_name",
      "acronym",
      "email",
      "phone",
      "address",
      "primary_color",
      "logo",
    ],
  },
  { label: "Ano lectivo", fields: ["active_school_year", "active_trimester"] },
  { label: "Segurança", fields: ["inactivity_minutes", "min_password_length", "max_login_attempts"] },
  { label: "Notificações", fields: ["push_notifications", "reminder_days"] },
];

const RESETTABLE: FieldKey[] = GROUPS.filter((g) => g.label !== "Ano lectivo").flatMap((g) => g.fields);

const noop = () => {};

function formatSaved(settings: SystemSettings) {
  if (!settings.updated_at) return "ainda não alteradas";
  const when = new Date(settings.updated_at).toLocaleString("pt-PT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  return settings.updated_by_name ? `última alteração por ${settings.updated_by_name}, ${when}` : `última alteração ${when}`;
}

export function SettingsWorkspace() {
  const saved = useBrand();
  const { accessToken } = useAuth();
  const trimesters = useAllTrimesters();
  const [draft, setDraft] = useState<SystemSettingsPatch>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void loadBrand();
  }, []);

  const value = useMemo<SystemSettings>(() => ({ ...saved, ...draft }), [saved, draft]);

  const changed = (Object.keys(draft) as FieldKey[]).filter(
    (key) => JSON.stringify(draft[key] ?? null) !== JSON.stringify(saved[key] ?? null),
  );
  const changedGroups = GROUPS.filter((g) => g.fields.some((f) => changed.includes(f))).map((g) => g.label);

  const previewColor = draft.primary_color ?? null;
  useEffect(() => {
    previewBrandColor(previewColor);
  }, [previewColor]);

  // Ao sair da página repõe a cor guardada, não a pré-visualizada.
  useEffect(() => () => previewBrandColor(null), []);

  const onChange = (patch: SystemSettingsPatch) => setDraft((current) => ({ ...current, ...patch }));

  const discard = () => setDraft({});

  const resetDefaults = () =>
    setDraft((current) => {
      const next = { ...current };
      for (const key of RESETTABLE) Object.assign(next, { [key]: DEFAULT_SYSTEM_SETTINGS[key] });
      return next;
    });

  const save = async () => {
    if (!changed.length || saving) return;
    const patch = Object.fromEntries(changed.map((key) => [key, draft[key]])) as SystemSettingsPatch;
    setSaving(true);
    try {
      const updated = await updateSystemSettings(patch, accessToken ?? undefined);
      setBrand(updated);
      setDraft({});
      if ("active_trimester" in patch || "active_school_year" in patch) void trimesters.refetch();
      notify.success("Definições guardadas.");
    } catch (cause) {
      notify.error(cause, "Não foi possível guardar as definições.");
    } finally {
      setSaving(false);
    }
  };

  const saveButton = (
    <button
      type="button"
      data-tour="definicoes-guardar"
      onClick={save}
      disabled={!changed.length || saving}
      className="flex h-[38px] items-center gap-2 rounded-md bg-primary px-3.5 text-[13px] font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
    >
      {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
      Guardar alterações
    </button>
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <PageContext
          title="Definições do sistema"
          subtitle={`Instituição, calendário, acessos e notificações · ${formatSaved(saved)}`}
        />
        <button data-tour="definicoes-repor" type="button" onClick={resetDefaults} className={outlineButton}>
          <RotateCcw className="size-4 text-neutral" />
          Repor padrão
        </button>
        {saveButton}
      </div>

      <div className="flex items-start gap-6">
        <SettingsNav />

        <div className="flex min-w-0 flex-1 flex-col gap-6">
          <IdentitySection value={value} onChange={onChange} />
          <YearSection value={value} onChange={onChange} />
          <SecuritySection value={value} onChange={onChange} />
          <NotificationsSection value={value} onChange={onChange} />

          <ComingSoon>
            <ScalesSection />
          </ComingSoon>
          <ComingSoon>
            <FormulasSection value={DEFAULT_SETTINGS.formulas} onChange={noop} />
          </ComingSoon>
          <ComingSoon>
            <RoundingSection value={DEFAULT_SETTINGS.rounding} onChange={noop} />
          </ComingSoon>
          <ComingSoon>
            <ApprovalSection value={DEFAULT_SETTINGS.approval} onChange={noop} />
          </ComingSoon>
          <ComingSoon>
            <UsersSection />
          </ComingSoon>
          <ComingSoon>
            <CodesSection value={DEFAULT_SETTINGS.codes} onChange={noop} />
          </ComingSoon>
          <ComingSoon>
            <DataSection value={DEFAULT_SETTINGS.data} onChange={noop} />
          </ComingSoon>
          <ComingSoon>
            <AuditSection value={DEFAULT_SETTINGS.audit} onChange={noop} />
          </ComingSoon>
          <ComingSoon>
            <DangerZone onFactoryReset={noop} />
          </ComingSoon>

          {changed.length > 0 && (
            <div
              role="status"
              className="sticky bottom-4 z-20 flex flex-wrap items-center gap-3 rounded-[10px] bg-foreground px-5 py-3.5 text-background shadow-lg"
            >
              <Info className="size-[18px] shrink-0" />
              <p className="min-w-0 flex-1 text-[13px] font-medium">
                {changed.length} {changed.length === 1 ? "alteração" : "alterações"} por guardar ·{" "}
                {changedGroups.join(", ")}
              </p>
              <button
                type="button"
                onClick={discard}
                className="h-[38px] px-3.5 text-[13px] font-medium text-[#ccccd1] transition-colors hover:text-background"
              >
                Descartar
              </button>
              {saveButton}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
