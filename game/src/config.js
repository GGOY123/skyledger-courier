// Skyledger Courier — shared constants, palette and mission definitions.
// The game renders at a fixed 1280x720 logical size; canvas scales to window.
export const VIEW = { width: 1280, height: 720, horizon: 318 };
export const PLANE = {
  stallSpeed: 62, cruiseSpeed: 148, maxSpeed: 215, boostSpeed: 248,
  takeoffSpeed: 78, landingSpeed: 125, maxBank: 0.85, maxPitch: 0.42,
  fuelBurn: 0.55, boostBurn: 2.4, startFuel: 100, startHull: 100,
};
export const PALETTE = {
  ink: "#0a1024", panel: "rgba(8,14,32,0.82)", line: "rgba(255,214,150,0.35)",
  cream: "#fff3d6", amber: "#ffc857", amberSoft: "#ffe3a3", teal: "#7fe7dc",
  green: "#8fe388", red: "#ff7a6b", skyTop: "#1b2350", skyMid: "#6b4a8f",
  skyLow: "#f2a56b", seaDeep: "#173a63", seaLight: "#2e6b96",
  island: "#2f7a4d", islandDark: "#1d5535", sand: "#e8cf9a",
};
export const MISSIONS = [
  { id: "rings", title: "RING RUN", brief: "Thread all six amber rings above the islands" },
  { id: "cargo", title: "CARGO DROP", brief: "Release the courier case over the marked island" },
  { id: "landing", title: "HOME LANDING", brief: "Set down on the home strip under 125 kt" },
];
export const SCORE = { ring: 250, cargo: 650, landingA: 1200, landingB: 800, landingC: 450 };
export function clamp(value, low, high) { return Math.max(low, Math.min(high, value)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function wrapAngle(angle) {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}
export function headingDegrees(heading) {
  const deg = Math.round(((heading * 180) / Math.PI) % 360);
  return String((deg + 360) % 360).padStart(3, "0");
}
export function formatClock(seconds) {
  const m = Math.floor(seconds / 60), s = Math.floor(seconds % 60);
  return `T+${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
export function gradeFor(score, hull) {
  if (score >= 3400 && hull >= 70) return "A";
  if (score >= 2700) return "B";
  if (score >= 1900) return "C";
  return "D";
}
