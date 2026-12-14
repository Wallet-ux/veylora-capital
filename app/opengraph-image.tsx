import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
export const alt = "Veylora Capital — Invest Beyond Boundaries.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export default async function Image() {
  const logo = await readFile(process.cwd() + "/public/veylora.png");
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        background: "#0b1426",
        color: "#dfca9b",
        width: "100%",
        height: "100%",
        fontSize: 42,
      }}
    >
      <div
        style={{
          width: 190,
          height: 190,
          backgroundImage:
            "url(data:image/png;base64," + logo.toString("base64") + ")",
          backgroundSize: "contain",
        }}
      />
      <div
        style={{
          fontSize: 74,
          marginBottom: 36,
          letterSpacing: 6,
          color: "white",
        }}
      >
        VEYLORA CAPITAL
      </div>
      Invest Beyond Boundaries.
    </div>,
    size,
  );
}
