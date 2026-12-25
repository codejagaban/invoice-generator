import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "Invoicer — Professional Invoice Generator";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OGImage() {
  return new ImageResponse(
    (
      <div
        style={{
          background: "linear-gradient(135deg, #000 0%, #1a1a2e 100%)",
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <svg
          width="420"
          height="90"
          viewBox="27 28 934 200"
          style={{ marginBottom: 28 }}
        >
          <path
            fill="#fff"
            fillRule="evenodd"
            d="M32.3 124.95A21.5 21.5 0 0 1 75.3 124.95V175.26A7.74 7.74 0 0 0 89.74 179.13L150.32 74.21A21.5 21.5 0 0 1 187.56 95.71L126.98 200.63A50.74 50.74 0 0 1 32.3 175.26ZM28 55.72A25.8 25.8 0 1 1 79.6 55.72A25.8 25.8 0 1 1 28 55.72ZM226.94 126A12.5 12.5 0 0 1 251.94 126V212A12.5 12.5 0 0 1 226.94 212ZM223.94 85A15.5 15.5 0 1 1 254.94 85A15.5 15.5 0 1 1 223.94 85ZM270.94 126A12.5 12.5 0 0 1 283.44 113.5H314.44A43.5 43.5 0 0 1 357.94 157V212A12.5 12.5 0 0 1 332.94 212V157A18.5 18.5 0 0 0 295.94 157V212A12.5 12.5 0 0 1 270.94 212ZM373.91 130.83A12.5 12.5 0 0 1 396.97 121.17L421.44 179.63L445.91 121.17A12.5 12.5 0 0 1 468.97 130.83L432.97 216.83A12.5 12.5 0 0 1 409.91 216.83ZM482.94 169A56.5 56.5 0 1 1 595.94 169A56.5 56.5 0 1 1 482.94 169ZM507.94 169A31.5 31.5 0 1 1 570.94 169A31.5 31.5 0 1 1 507.94 169ZM612.94 126A12.5 12.5 0 0 1 637.94 126V212A12.5 12.5 0 0 1 612.94 212ZM609.94 85A15.5 15.5 0 1 1 640.94 85A15.5 15.5 0 1 1 609.94 85ZM752.69 128.36A56.5 56.5 0 1 0 752.69 209.64A12.5 12.5 0 0 0 735.32 191.66A31.5 31.5 0 1 1 735.32 146.34A12.5 12.5 0 0 0 752.69 128.36ZM882.5 169A56.5 56.5 0 1 0 852.53 218.89A12.5 12.5 0 0 0 840.79 196.81A31.5 31.5 0 0 1 797.09 181.5H870A12.5 12.5 0 0 0 882.5 169ZM797.09 156.5A31.5 31.5 0 0 1 854.92 156.5ZM899.5 126A12.5 12.5 0 0 1 912 113.5H946A12.5 12.5 0 0 1 946 138.5A21.5 21.5 0 0 0 924.5 160V212A12.5 12.5 0 0 1 899.5 212Z"
          />
        </svg>
        <div
          style={{
            fontSize: 28,
            color: "#a1a1aa",
            maxWidth: 600,
            textAlign: "center",
            lineHeight: 1.4,
          }}
        >
          Create, manage, and send professional invoices in minutes.
        </div>
        <div
          style={{
            display: "flex",
            gap: 16,
            marginTop: 40,
          }}
        >
          {["PDF Export", "Email Delivery", "170+ Currencies", "Analytics"].map(
            (feature) => (
              <div
                key={feature}
                style={{
                  background: "rgba(255,255,255,0.1)",
                  borderRadius: 999,
                  padding: "8px 20px",
                  color: "#e4e4e7",
                  fontSize: 16,
                  fontWeight: 500,
                }}
              >
                {feature}
              </div>
            ),
          )}
        </div>
      </div>
    ),
    { ...size },
  );
}
