"use client";

import { Monitor, Smartphone, Tablet } from "lucide-react";
import { useState, type ReactNode } from "react";
import "./website-editor.css";

const devices = [
  { label: "Desktop", icon: Monitor, width: "1120px" },
  { label: "Tablet", icon: Tablet, width: "768px" },
  { label: "Mobile", icon: Smartphone, width: "390px" },
] as const;

export function DevicePreview({ children }: { children: ReactNode }) {
  const [device, setDevice] = useState<(typeof devices)[number]>(devices[2]);
  return <>
    <div className="device-preview-controls" role="group" aria-label="Preview width">
      {devices.map(({ icon: Icon, ...option }, index) => <button className="merchant-logout" type="button"
        key={option.label} aria-pressed={device.label === option.label} onClick={() => setDevice(devices[index])}>
        <Icon size={16} aria-hidden="true" /> {option.label}
      </button>)}
    </div>
    <div className="merchant-preview-frame device-preview-scroll" style={{ maxWidth: device.width }}>
      <div style={{ width: device.width, maxWidth: device.label === "Mobile" ? "100%" : undefined }}>{children}</div>
    </div>
  </>;
}
