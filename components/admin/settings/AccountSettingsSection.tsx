"use client";

import { useActionState, useEffect, useState } from "react";
import { Avatar, Input } from "@heroui/react";
import {
  updateDisplayNameAction,
  type SettingsFormState,
} from "@/app/actions/settings";
import { Button } from "@/components/ui/Button";
import { SettingsRow } from "./SettingsRow";
import { SettingsSection } from "./SettingsSection";

const initialState: SettingsFormState = {};

function getInitials(name: string | null, email: string | null): string {
  if (name) {
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return parts[0].slice(0, 2).toUpperCase();
  }
  if (email) {
    return email.slice(0, 2).toUpperCase();
  }
  return "?";
}

type AccountSettingsSectionProps = {
  name: string | null;
  email: string | null;
  image: string | null;
  hasPassword: boolean;
};

export function AccountSettingsSection({
  name,
  email,
  image,
  hasPassword,
}: AccountSettingsSectionProps) {
  const [editingName, setEditingName] = useState(false);
  const [displayName, setDisplayName] = useState(name ?? "");
  const [state, formAction, pending] = useActionState(
    updateDisplayNameAction,
    initialState,
  );

  useEffect(() => {
    setDisplayName(name ?? "");
  }, [name]);

  useEffect(() => {
    if (state.success) {
      setEditingName(false);
    }
  }, [state.success]);

  const initials = getInitials(name, email);
  const signInMethod = hasPassword ? "Email and password" : "Google";

  return (
    <SettingsSection
      title="Account"
      description="Your personal sign-in details."
    >
      <div className="border-b border-border px-5 py-5">
        <div className="flex items-center gap-4">
          <Avatar size="lg">
            {image ? <Avatar.Image alt={name ?? "Account"} src={image} /> : null}
            <Avatar.Fallback delayMs={600}>{initials}</Avatar.Fallback>
          </Avatar>
          <div className="min-w-0">
            <p className="truncate text-base font-semibold text-foreground">
              {name?.trim() || "Account"}
            </p>
            {email ? (
              <p className="truncate text-sm text-muted-foreground">{email}</p>
            ) : null}
          </div>
        </div>
      </div>

      <SettingsRow
        label="Name"
        value={!editingName ? name?.trim() || "—" : undefined}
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
            <p className="text-sm font-medium text-foreground">Name</p>
            <Input
              name="name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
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
                  setDisplayName(name ?? "");
                }}
              >
                Cancel
              </Button>
            </div>
          </form>
        ) : null}
      </SettingsRow>

      <SettingsRow
        label="Email address"
        value={email ?? "—"}
        hint={
          hasPassword
            ? "Contact support to change your email address."
            : "Managed by Google."
        }
      />

      <SettingsRow
        label="Sign-in method"
        value={signInMethod}
        isLast
      />
    </SettingsSection>
  );
}
