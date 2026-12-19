import { ImageResponse } from "next/og";
import { site } from "@/lib/content";

export const alt = `${site.fullName} — Todo comienza con un movimiento.`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  const squares = [];
  for (let r = 0; r < 8; r++)
    for (let f = 0; f < 8; f++)
      squares.push(
        <div key={`${r}${f}`} style={{ width: 34, height: 34, background: (r + f) % 2 ? "#1b1a19" : "#cfc6b2", opacity: 0.9 }} />,
      );
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "80px",
          background: "radial-gradient(circle at 75% 40%, #2a2620 0%, #0b0b0a 55%, #060606 100%)",
          color: "#ece4d2",
          fontFamily: "serif",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", maxWidth: 640 }}>
          <div style={{ fontSize: 22, letterSpacing: 10, color: "#b8955a", textTransform: "uppercase" }}>{`${site.name} · Desde ${site.founded}`}</div>
          <div style={{ fontSize: 84, lineHeight: 1, marginTop: 30 }}>Todo comienza con un movimiento.</div>
          <div style={{ fontSize: 26, marginTop: 30, color: "#a8a091" }}>Clases · Talleres · Torneos · Comunidad</div>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", width: 272, border: "3px solid #b8955a", transform: "rotate(-8deg)" }}>{squares}</div>
      </div>
    ),
    size,
  );
}
