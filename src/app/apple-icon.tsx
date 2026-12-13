import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#183f2c", borderRadius: 38 }}>
      <svg width="116" height="116" viewBox="0 0 64 64" fill="none">
        <path d="M5 34h12l8-18 12 34 8-18h14" stroke="#c8f36b" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>,
    { ...size }
  );
}
