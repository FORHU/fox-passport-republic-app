"use client";

import React from "react";
import { PlaceChooser } from "@/shared/components/places/PlaceChooser";

interface PlacePickerProps {
  value: string | null;
  onChange: (placeId: string) => void;
}

/** Where an own-idea event happens: one of the Citizen's own Places. */
export function PlacePicker({ value, onChange }: PlacePickerProps) {
  return <PlaceChooser value={value} onChange={onChange} />;
}
