"use client";

import { quietButton } from "./ui";

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className={`${quietButton} print:hidden`}>
      Print / PDF
    </button>
  );
}
