import { ImageResponse } from "next/og";

export const alt = "FrontDesk AI: the AI receptionist that never misses a customer";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "linear-gradient(135deg, #fbfaf7 0%, #eef0ff 100%)",
          color: "#0f172a",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 34, fontWeight: 700 }}>
          <div style={{ width: 64, height: 64, borderRadius: 16, background: "#4f46e5", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 36 }}>
            F
          </div>
          FrontDesk AI
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 82, fontWeight: 800, lineHeight: 1.02, letterSpacing: -2 }}>Never miss another customer.</div>
          <div style={{ fontSize: 34, color: "#576072", maxWidth: 980 }}>
            An AI receptionist that answers calls and chats 24/7, books appointments and hands emergencies to your team.
          </div>
        </div>
        <div style={{ display: "flex", gap: 16, fontSize: 26, fontWeight: 600 }}>
          {["Live voice demo", "Books real appointments", "Owner ROI dashboard"].map((t) => (
            <div key={t} style={{ display: "flex", padding: "10px 22px", borderRadius: 999, background: "#ffffff", border: "2px solid #e6e3dc" }}>
              {t}
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
