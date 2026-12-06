import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Shared link preview (Messenger, Facebook, Discord, X, etc.). Mirrors the
// homepage hero: deep-moss gradient, crest medallion, and leaf accents.

export const alt =
  "PSY E4: read, practice, and master. Interactive modules, flashcards, and weekly timed challenges.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const fontDir = join(process.cwd(), "assets/fonts");

type IconNode = [tag: "path" | "line" | "circle", attrs: Record<string, string>][];

// Lucide icon geometry (same icons the app UI uses), inlined for Satori.
const BOOK_OPEN: IconNode = [
  ["path", { d: "M12 5v16" }],
  [
    "path",
    {
      d: "M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z",
    },
  ],
];
const LAYERS: IconNode = [
  [
    "path",
    {
      d: "M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z",
    },
  ],
  ["path", { d: "M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12" }],
  ["path", { d: "M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17" }],
];
const TIMER: IconNode = [
  ["line", { x1: "10", x2: "14", y1: "2", y2: "2" }],
  ["line", { x1: "12", x2: "15", y1: "14", y2: "11" }],
  ["circle", { cx: "12", cy: "14", r: "8" }],
];

function Icon({ node }: { node: IconNode }) {
  return (
    <svg
      width="26"
      height="26"
      viewBox="0 0 24 24"
      fill="none"
      stroke="#A9C78B"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {node.map(([Tag, attrs], i) => (
        <Tag key={i} {...attrs} />
      ))}
    </svg>
  );
}

const FEATURES: { icon: IconNode; label: string }[] = [
  { icon: BOOK_OPEN, label: "Course modules" },
  { icon: LAYERS, label: "Flashcards" },
  { icon: TIMER, label: "Timed sprints" },
];

export default async function Image() {
  const [inter500, inter700, inter800, logoSvg] = await Promise.all([
    readFile(join(fontDir, "Inter-500.ttf")),
    readFile(join(fontDir, "Inter-700.ttf")),
    readFile(join(fontDir, "Inter-800.ttf")),
    readFile(join(process.cwd(), "public/psy-e4-logo.svg")),
  ]);
  const logoSrc = `data:image/svg+xml;base64,${logoSvg.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          fontFamily: "Inter",
          color: "#FFFFFF",
          backgroundColor: "#0F2E12",
          backgroundImage:
            "radial-gradient(circle at 82% 30%, rgba(169,199,139,0.20) 0%, transparent 46%), linear-gradient(135deg, #0F2E12 0%, #153818 56%, #245A1F 100%)",
        }}
      >
        {/* Decorative rings behind the medallion */}
        <div
          style={{
            position: "absolute",
            right: -140,
            top: -170,
            width: 620,
            height: 620,
            borderRadius: 9999,
            border: "2px solid rgba(255,255,255,0.07)",
          }}
        />
        <div
          style={{
            position: "absolute",
            right: 10,
            top: -20,
            width: 320,
            height: 320,
            borderRadius: 9999,
            border: "2px solid rgba(169,199,139,0.16)",
          }}
        />

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
            padding: "0 80px",
          }}
        >
          {/* Copy column */}
          <div style={{ display: "flex", flexDirection: "column", maxWidth: 700 }}>
            <div
              style={{
                display: "flex",
                alignSelf: "flex-start",
                alignItems: "center",
                padding: "10px 20px",
                borderRadius: 9999,
                border: "1.5px solid rgba(255,255,255,0.16)",
                backgroundColor: "rgba(255,255,255,0.06)",
                fontSize: 20,
                fontWeight: 700,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                color: "#CFE1B9",
              }}
            >
              College of Arts &amp; Sciences
            </div>

            <div
              style={{
                marginTop: 26,
                fontSize: 128,
                fontWeight: 800,
                lineHeight: 1,
                letterSpacing: "0.04em",
                color: "#F1F8EB",
              }}
            >
              PSY E4
            </div>

            <div
              style={{
                marginTop: 18,
                fontSize: 44,
                fontWeight: 700,
                lineHeight: 1.15,
                color: "#DCEBCA",
              }}
            >
              Read, practice, and master.
            </div>

            <div
              style={{
                marginTop: 14,
                fontSize: 24,
                fontWeight: 500,
                lineHeight: 1.45,
                color: "rgba(207,225,185,0.88)",
              }}
            >
              Interactive modules, spaced-repetition flashcards, and weekly timed
              challenges.
            </div>

            <div style={{ display: "flex", marginTop: 34 }}>
              {FEATURES.map(({ icon, label }) => (
                <div
                  key={label}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    marginRight: 14,
                    padding: "12px 20px",
                    borderRadius: 9999,
                    border: "1.5px solid rgba(255,255,255,0.10)",
                    backgroundColor: "rgba(22,59,25,0.85)",
                    fontSize: 22,
                    fontWeight: 500,
                    color: "#DCEBCA",
                  }}
                >
                  <Icon node={icon} />
                  <span style={{ marginLeft: 10 }}>{label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Crest medallion (homepage HeroCrestMedallion, scaled up) */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              width: 300,
              height: 300,
              borderRadius: 56,
              border: "2px solid rgba(255,255,255,0.12)",
              backgroundColor: "#153818",
              boxShadow: "0 30px 80px rgba(0,0,0,0.35)",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- Satori renders plain <img>; next/image can't run here */}
            <img
              src={logoSrc}
              width={176}
              height={176}
              style={{ borderRadius: 42 }}
              alt=""
            />
          </div>
        </div>

        {/* Leaf accent bar (echoes the header progress strip) */}
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            height: 10,
            display: "flex",
            backgroundImage: "linear-gradient(90deg, #A9C78B 0%, #87AB69 55%, #3F7A2E 100%)",
          }}
        />
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Inter", data: inter500, style: "normal", weight: 500 },
        { name: "Inter", data: inter700, style: "normal", weight: 700 },
        { name: "Inter", data: inter800, style: "normal", weight: 800 },
      ],
    },
  );
}
