"use client";

import type { ComponentProps } from "react";
import { Input } from "@/components/ui/input";
import { formatPersonName } from "@/lib/volei/person-name";

/** Normalize on blur to preserve caret position while the user edits their name. */
export function PersonNameInput({ value, onChange, onBlur, ...props }: Omit<ComponentProps<typeof Input>, "value" | "onChange"> & {
  value: string;
  onChange: (value: string) => void;
}) {
  return <Input autoComplete="name" autoCapitalize="words" {...props} value={value} onChange={event => onChange(event.target.value)} onBlur={event => {
    onChange(formatPersonName(event.target.value));
    onBlur?.(event);
  }} />;
}
