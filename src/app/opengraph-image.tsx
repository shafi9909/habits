import { ImageResponse } from "next/og";

export const alt = "Habits – Gewohnheiten verfolgen";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#f6f7f9",
          color: "#111827",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            width: 1040,
            height: 510,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            borderRadius: 40,
            padding: "64px 76px",
            backgroundColor: "#ffffff",
            border: "1px solid #e3e6ea",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div
              style={{
                width: 64,
                height: 64,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 20,
                backgroundColor: "#10b981",
                color: "#ffffff",
                fontSize: 44,
                fontWeight: 700,
              }}
            >
              H
            </div>
            <span style={{ fontSize: 42, fontWeight: 700 }}>Habits</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", marginTop: 48 }}>
            <span style={{ fontSize: 64, fontWeight: 700, letterSpacing: -2 }}>Gute Gewohnheiten.</span>
            <span style={{ fontSize: 64, fontWeight: 700, letterSpacing: -2, color: "#059669" }}>Jeden Tag ein Schritt.</span>
            <span style={{ marginTop: 22, fontSize: 28, color: "#6b7280" }}>
              Kostenlos Gewohnheiten verfolgen und Fortschritt sehen.
            </span>
          </div>
          <div style={{ display: "flex", gap: 12, marginTop: 42 }}>
            {[46, 72, 58, 88, 100, 76, 100].map((height, index) => (
              <div
                key={index}
                style={{
                  width: 28,
                  height: 78,
                  display: "flex",
                  alignItems: "flex-end",
                  borderRadius: 14,
                  backgroundColor: "#ecfdf5",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    width: "100%",
                    height: `${height}%`,
                    borderRadius: 14,
                    backgroundColor: index === 6 ? "#10b981" : "#6ee7b7",
                  }}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    size,
  );
}
