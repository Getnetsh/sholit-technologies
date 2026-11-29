import { ImageResponse } from "next/og";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    <div style={{
      width: "100%",
      height: "100%",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      position: "relative",
      borderRadius: 7,
      background: "#061b40",
    }}>
      <span style={{
        color: "#20adf3",
        fontSize: 28,
        fontWeight: 900,
        fontStyle: "italic",
        lineHeight: 1,
      }}>S</span>
      <span style={{
        position: "absolute",
        left: 3,
        top: 17,
        width: 26,
        height: 12,
        border: "2px solid #ffab24",
        borderTopColor: "transparent",
        borderRadius: "50%",
        transform: "rotate(-28deg)",
      }} />
    </div>,
    size,
  );
}
