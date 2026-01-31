"use client";

import { useEffect, useState } from "react";

type SerialQueryFormProps = {
  onSubmit: (serial: string) => void;
  placeholder: string;
  submitLabel: string;
  isLoading: boolean;
    resetSignal: number;
};

export function SerialQueryForm({
  onSubmit,
  placeholder,
  submitLabel,
  isLoading,
    resetSignal,
}: SerialQueryFormProps) {
  const [serial, setSerial] = useState("");

    useEffect(() => {
        setSerial("");
    }, [resetSignal]);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(serial);
              setSerial("");
      }}
      style={{ display: "flex", gap: 8, alignItems: "center" }}
    >
      <input
        value={serial}
        onChange={(event) => setSerial(event.target.value)}
        placeholder={placeholder}
        style={{ flex: 1, padding: 8 }}
      />
      <button type="submit" disabled={isLoading} style={{ padding: "8px 12px" }}>
        {submitLabel}
      </button>
    </form>
  );
}
