"use client";
import { createContext, useState, useRef } from "react";
type Tray = {
  files: File[];
  setFiles: (files: File[]) => void;
  seen: Set<string>;
};
export const TrayContext = createContext<Tray | null>(null);
export function ReceiptTray({ children }: { children: React.ReactNode }) {
  const [files, setFiles] = useState<File[]>([]);
  const seen = useRef(new Set<string>());
  return (
    <TrayContext.Provider value={{ files, setFiles, seen: seen.current }}>
      {children}
    </TrayContext.Provider>
  );
}
