export type View = "landing" | "studio" | "gallery" | "about";

export type FormId = "Bloom" | "Drift" | "Pulse" | "Orbit" | "Melt" | "Echo" | "Veil" | "Static";

export type MaterialId =
  | "Frosted glass"
  | "Iridescent pearl"
  | "Liquid chrome"
  | "Soft clay"
  | "Transparent resin"
  | "Brushed metal"
  | "Velvet"
  | "Holographic film";

export interface ArtworkState {
  seed: number;
  name: string;
  form: FormId;
  complexity: number;
  distortion: number;
  smoothness: number;
  thickness: number;
  twist: number;
  symmetry: number;
  frequency: number;
  scale: number;
  material: MaterialId;
  roughness: number;
  reflectivity: number;
  transparency: number;
  iridescence: number;
  colors: [string, string, string];
  paletteName: string;
  background: string;
  speed: number;
  breathing: number;
  rotation: number;
  deformation: number;
  lightDirection: number;
  lightIntensity: number;
  shadowSoftness: number;
  grain: number;
  paused: boolean;
  fidgetMode: "Still" | "Tilt" | "Magnetic" | "Elastic" | "Ripple" | "Orbit" | "Gravity" | "Melt" | "Pulse" | "Curl";
  sensitivity: number;
  spring: number;
  dragPower: number;
  ripplePower: number;
  gravityPower: number;
  clickPulse: number;
}
