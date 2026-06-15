"use client";

import { useActionState, useEffect, useState } from "react";
import { Input } from "@heroui/react";
import {
  updateCompanyNameAction,
  type SettingsFormState,
} from "@/app/actions/settings";
import { Button } from "@/components/ui/Button";
import type { BrandSettings } from "@/lib/services/brandSettingsService";
import { SettingsRow } from "./SettingsRow";
import { SettingsSection } from "./SettingsSection";

const initialState: SettingsFormState = {};

type BrandSettingsSectionProps = {
  brand: BrandSettings;
  intakeUrl: string;
};

export function BrandSettingsSection({
  brand,
  intakeUrl,
}: BrandSettingsSectionProps) {
  const [editingName, setEditingName] = useState(false);
  const [companyName, setCompanyName] = useState(brand.companyName);
  const [copied, setCopied] = useState(false);
  const [state, formAction, pending] = useActionState(
    updateCompanyNameAction,
    initialState,
  );

  useEffect(() => {
    setCompanyName(brand.companyName);
  }, [brand.companyName]);

  useEffect(() => {
    if (state.success) {
      setEditingName(false);
    }
  }, [state.success]);

  const copyIntakeLink = async () => {
    try {
      await navigator.clipboard.writeText(intakeUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <SettingsSection
      title="Brand"
      description="Your workspace identity and creator intake link."
    >
      <SettingsRow
        label="Company name"
        value={!editingName ? brand.companyName : undefined}
        action={
          !editingName ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setEditingName(true)}
            >
              Edit
            </Button>
          ) : null
        }
      >
        {editingName ? (
          <form action={formAction} className="space-y-3">
            <p className="text-sm font-medium text-foreground">Company name</p>
            <Input
              name="companyName"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              autoFocus
              fullWidth
              variant="secondary"
            />
            {state.error ? (
              <p className="text-sm text-danger" role="alert">
                {state.error}
              </p>
            ) : null}
            <div className="flex gap-2">
              <Button type="submit" size="sm" disabled={pending}>
                {pending ? "Saving…" : "Save"}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={pending}
                onClick={() => {
                  setEditingName(false);
                  setCompanyName(brand.companyName);
                }}
              >
                Cancel
              </Button>
            </div>
          </form>
        ) : null}
      </SettingsRow>

      <SettingsRow
        label="Public slug"
        value={brand.slug}
        hint="Used in your creator intake URL. Changing it would break existing links."
      />

      <SettingsRow
        label="Creator intake link"
        value={
          <span className="break-all font-mono text-xs">{intakeUrl}</span>
        }
        action={
          <Button size="sm" variant="ghost" onClick={copyIntakeLink}>
            {copied ? "Copied" : "Copy"}
          </Button>
        }
        isLast
      />
    </SettingsSection>
  );
}
