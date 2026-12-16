import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import SculptureScene from "./SculptureScene";
import type { ArtworkState, FormId, MaterialId, View } from "./types";

const FORMS: FormId[] = ["Bloom", "Drift", "Pulse", "Orbit", "Melt", "Echo", "Veil", "Static"];
const MATERIALS: MaterialId[] = [
  "Frosted glass",
  "Iridescent pearl",
  "Liquid chrome",
  "Soft clay",
  "Transparent resin",
  "Brushed metal",
  "Velvet",
  "Holographic film"
];

const PALETTES = [
  { name: "Morning Fog", colors: ["#C8BCE3", "#BFD6E8", "#F6F4EF"] },
  { name: "Strawberry Milk", colors: ["#E8BFC9", "#F6F4EF", "#C8BCE3"] },
  { name: "Blue Hour", colors: ["#86A8C4", "#BFD6E8", "#E8BFC9"] },
  { name: "Faded Polaroid", colors: ["#D8C8A8", "#BFC9D5", "#E8BFC9"] },
  { name: "Afterglow", colors: ["#E8BFC9", "#F2E5B4", "#C8BCE3"] },
  { name: "Peach Static", colors: ["#E5B18F", "#F2E5B4", "#BFD6E8"] },
  { name: "Lavender Noise", colors: ["#AFA1CF", "#C8BCE3", "#E8BFC9"] },
  { name: "Deep Sleep", colors: ["#3D405C", "#7C8199", "#C8BCE3"] },
  { name: "Silver Lining", colors: ["#BFC3C7", "#F6F4EF", "#AAB8C6"] },
  { name: "Midnight Bloom", colors: ["#26324A", "#9A87B5", "#D9A7B6"] }
] as const;

const POETIC_NAMES = [
  "Somewhere Between",
  "Quiet Electricity",
  "The Shape of Yesterday",
  "A Softer Frequency",
  "Almost Weightless",
  "Things Left Unsaid",
  "A Room of Light",
  "When the Blue Begins",
  "Held in Passing",
  "A Gentle Distortion"
];

const DEFAULT_ART: ArtworkState = {
  seed: 204861,
  name: "A Softer Frequency",
  form: "Bloom",
  complexity: 64,
  distortion: 68,
  smoothness: 48,
  thickness: 42,
  twist: 48,
  symmetry: 72,
  frequency: 56,
  scale: 78,
  material: "Iridescent pearl",
  roughness: 18,
  reflectivity: 92,
  transparency: 72,
  iridescence: 88,
  colors: ["#9D8ED0", "#75A5C9", "#D783A4"],
  paletteName: "Lavender Noise",
  background: "#F6F4EF",
  speed: 36,
  breathing: 42,
  rotation: 46,
  deformation: 38,
  lightDirection: 38,
  lightIntensity: 74,
  shadowSoftness: 56,
  grain: 22,
  paused: true,
  fidgetMode: "Tilt",
  sensitivity: 64,
  spring: 48,
  dragPower: 52,
  ripplePower: 58,
  gravityPower: 28,
  clickPulse: 72
};

function randomSeed() {
  const values = new Uint32Array(1);
  if (window.crypto?.getRandomValues) window.crypto.getRandomValues(values);
  return values[0] || Math.floor(Math.random() * 4294967295);
}

function seededRandom(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function decodeSharedState() {
  const encoded = new URLSearchParams(location.search).get("signal");
  if (!encoded) return null;
  try {
    return { ...DEFAULT_ART, ...JSON.parse(atob(encoded)) } as ArtworkState;
  } catch {
    return null;
  }
}

function Logo() {
  return (
    <div className="wordmark" aria-label="SoftSignals">
      <svg viewBox="0 0 34 34" aria-hidden="true">
        <path d="M4 23C9 23 9 11 14 11c5 0 5 12 10 12 3 0 5-4 6-7" />
        <path d="M4 17c5 0 5-8 10-8 5 0 5 16 10 16 3 0 5-3 6-6" />
      </svg>
      <span>SoftSignals</span>
    </div>
  );
}

function CustomCursor() {
  const cursor = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const move = (event: PointerEvent) => {
      if (!cursor.current) return;
      cursor.current.style.transform = `translate(${event.clientX}px, ${event.clientY}px)`;
    };
    const over = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      const art = target.closest(".art-canvas");
      const interactive = target.closest("button, input, select, summary, a");
      cursor.current?.classList.toggle("is-art", Boolean(art));
      cursor.current?.classList.toggle("is-interactive", Boolean(interactive));
    };
    window.addEventListener("pointermove", move);
    document.addEventListener("mouseover", over);
    return () => {
      window.removeEventListener("pointermove", move);
      document.removeEventListener("mouseover", over);
    };
  }, []);
  return <div className="custom-cursor" ref={cursor}><span>Drag</span></div>;
}

function Landing({
  art,
  onEnter
}: {
  art: ArtworkState;
  onEnter: () => void;
}) {
  return (
    <motion.main className="landing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="landing-art">
        <SculptureScene state={art} />
      </div>
      <div className="landing-type" aria-hidden="true">SoftSignals</div>
      <div className="landing-copy">
        <h1>Give feeling a form.</h1>
        <p>An experimental playground for creating abstract digital sculptures.</p>
        <button className="enter-button" onClick={onEnter}>Enter Studio <span>↗</span></button>
      </div>
      <div className="gallery-label">
        <span>Live Artwork</span>
        <b>SS — {String(art.seed).slice(-4).padStart(4, "0")}</b>
      </div>
      <div className="drag-note"><span /> Drag to rotate</div>
    </motion.main>
  );
}

interface StudioProps {
  art: ArtworkState;
  setArt: (art: ArtworkState) => void;
  commit: (art: ArtworkState) => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onNewSignal: (locked: Set<string>) => void;
  onSave: () => void;
  onExport: (kind: "png" | "transparent" | "wallpaper" | "json" | "glb") => void;
  onShare: () => void;
  onMood: (mood: string) => void;
  onReady: (scene: THREE.Scene, renderer: THREE.WebGLRenderer) => void;
}

function Slider({
  label,
  value,
  min = 0,
  max = 100,
  onChange
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="control-slider">
      <span><b>{label}</b><output>{value}</output></span>
      <input type="range" min={min} max={max} value={value} onChange={event => onChange(Number(event.target.value))} />
    </label>
  );
}

function Studio(props: StudioProps) {
  const [tab, setTab] = useState("Form");
  const [panelOpen, setPanelOpen] = useState(true);
  const [mood, setMood] = useState("");
  const [locked, setLocked] = useState<Set<string>>(new Set());
  const art = props.art;

  const update = (key: keyof ArtworkState, value: ArtworkState[keyof ArtworkState]) => {
    props.commit({ ...art, [key]: value });
  };

  const toggleLock = (key: string) => {
    setLocked(previous => {
      const next = new Set(previous);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const lockButton = (key: string) => (
    <button
      className={`lock-control ${locked.has(key) ? "is-locked" : ""}`}
      type="button"
      aria-label={`${locked.has(key) ? "Unlock" : "Lock"} ${key}`}
      onClick={() => toggleLock(key)}
    >
      {locked.has(key) ? "●" : "○"}
    </button>
  );

  return (
    <motion.main className={`studio ${panelOpen ? "" : "panel-is-collapsed"}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <section className="studio-canvas">
        <SculptureScene state={art} className="studio-art" onReady={props.onReady} />
        <div className="studio-caption">
          <span>{art.name}</span>
          <small>Signal {String(art.seed).padStart(6, "0").slice(-6)}</small>
        </div>
        <div className="studio-tools">
          <button onClick={props.undo} disabled={!props.canUndo} aria-label="Undo">Undo</button>
          <button onClick={props.redo} disabled={!props.canRedo} aria-label="Redo">Redo</button>
          <button onClick={props.onSave}>Save</button>
        </div>
        <button className="new-signal" onClick={() => props.onNewSignal(locked)}>New Signal <span>↗</span></button>
      </section>

      <aside className={`control-panel ${panelOpen ? "is-open" : ""}`}>
        <button className="panel-collapse" onClick={() => setPanelOpen(value => !value)} aria-label="Toggle controls">
          {panelOpen ? "×" : "+"}
        </button>
        {panelOpen && (
          <>
            <div className="panel-tabs" role="tablist">
              {["Form", "Fidget", "Material", "Color", "Motion", "Environment"].map(name => (
                <button key={name} className={tab === name ? "active" : ""} onClick={() => setTab(name)}>{name}</button>
              ))}
            </div>

            <div className="panel-content">
              {tab === "Form" && (
                <div className="control-section">
                  <div className="control-title"><span>01 — Form</span>{lockButton("form")}</div>
                  <div className="form-grid">
                    {FORMS.map(form => (
                      <button
                        key={form}
                        className={art.form === form ? "active" : ""}
                        onClick={() => update("form", form)}
                      >
                        <span className={`form-preview preview-${form.toLowerCase()}`} />
                        <b>{form}</b>
                      </button>
                    ))}
                  </div>
                  <div className="control-title structure-title"><span>02 — Structure</span></div>
                  <Slider label="Complexity" value={art.complexity} onChange={value => update("complexity", value)} />
                  <Slider label="Distortion" value={art.distortion} onChange={value => update("distortion", value)} />
                  <Slider label="Smoothness" value={art.smoothness} onChange={value => update("smoothness", value)} />
                  <Slider label="Thickness" value={art.thickness} onChange={value => update("thickness", value)} />
                  <Slider label="Twist" value={art.twist} onChange={value => update("twist", value)} />
                  <Slider label="Symmetry" value={art.symmetry} onChange={value => update("symmetry", value)} />
                  <Slider label="Frequency" value={art.frequency} onChange={value => update("frequency", value)} />
                  <Slider label="Scale" value={art.scale} onChange={value => update("scale", value)} />
                </div>
              )}

              {tab === "Material" && (
                <div className="control-section">
                  <div className="control-title"><span>03 — Material</span>{lockButton("material")}</div>
                  <div className="material-list">
                    {MATERIALS.map(material => (
                      <button key={material} className={art.material === material ? "active" : ""} onClick={() => update("material", material)}>
                        <span className={`material-orb material-${material.toLowerCase().replaceAll(" ", "-")}`} />
                        {material}
                      </button>
                    ))}
                  </div>
                  <Slider label="Roughness" value={art.roughness} onChange={value => update("roughness", value)} />
                  <Slider label="Reflectivity" value={art.reflectivity} onChange={value => update("reflectivity", value)} />
                  <Slider label="Transparency" value={art.transparency} onChange={value => update("transparency", value)} />
                  <Slider label="Iridescence" value={art.iridescence} onChange={value => update("iridescence", value)} />
                </div>
              )}

              {tab === "Color" && (
                <div className="control-section">
                  <div className="control-title"><span>04 — Color</span>{lockButton("color")}</div>
                  <div className="color-swatches">
                    {art.colors.map((color, index) => (
                      <label key={index}>
                        <input
                          type="color"
                          value={color}
                          onChange={event => {
                            const colors = [...art.colors] as [string, string, string];
                            colors[index] = event.target.value.toUpperCase();
                            update("colors", colors);
                          }}
                        />
                        <input
                          className="hex-input"
                          value={color}
                          onChange={event => {
                            if (!/^#[0-9A-Fa-f]{6}$/.test(event.target.value)) return;
                            const colors = [...art.colors] as [string, string, string];
                            colors[index] = event.target.value.toUpperCase();
                            update("colors", colors);
                          }}
                        />
                      </label>
                    ))}
                  </div>
                  <div className="palette-list">
                    {PALETTES.map(palette => (
                      <button
                        key={palette.name}
                        className={art.paletteName === palette.name ? "active" : ""}
                        onClick={() => props.commit({ ...art, paletteName: palette.name, colors: [...palette.colors] as [string, string, string] })}
                      >
                        <span>{palette.colors.map(color => <i key={color} style={{ background: color }} />)}</span>
                        <b>{palette.name}</b>
                      </button>
                    ))}
                  </div>
                  <label className="background-control">
                    <span>Background</span>
                    <input type="color" value={art.background} onChange={event => update("background", event.target.value)} />
                  </label>
                </div>
              )}

              {tab === "Motion" && (
                <div className="control-section">
                  <div className="control-title"><span>05 — Motion</span>{lockButton("motion")}</div>
                  <Slider label="Animation speed" value={art.speed} onChange={value => update("speed", value)} />
                  <Slider label="Breathing" value={art.breathing} onChange={value => update("breathing", value)} />
                  <Slider label="Rotation" value={art.rotation} onChange={value => update("rotation", value)} />
                  <Slider label="Deformation" value={art.deformation} onChange={value => update("deformation", value)} />
                  <button className="pause-button" onClick={() => update("paused", !art.paused)}>
                    {art.paused ? "Resume motion" : "Pause motion"}
                  </button>
                </div>
              )}

              {tab === "Fidget" && (
                <div className="control-section fidget-section">
                  <div className="control-title"><span>Fidget mode</span></div>
                  <div className="fidget-grid">
                    {(["Still", "Tilt", "Magnetic", "Elastic", "Ripple", "Orbit", "Gravity", "Melt", "Pulse", "Curl"] as ArtworkState["fidgetMode"][]).map(mode => (
                      <button
                        key={mode}
                        className={art.fidgetMode === mode ? "active" : ""}
                        onClick={() => update("fidgetMode", mode)}
                      >
                        <span className={`fidget-glyph fidget-${mode.toLowerCase()}`} />
                        <b>{mode}</b>
                      </button>
                    ))}
                  </div>
                  <Slider label="Sensitivity" value={art.sensitivity} onChange={value => update("sensitivity", value)} />
                  <Slider label="Spring" value={art.spring} onChange={value => update("spring", value)} />
                  <Slider label="Drag power" value={art.dragPower} onChange={value => update("dragPower", value)} />
                  <Slider label="Ripple power" value={art.ripplePower} onChange={value => update("ripplePower", value)} />
                  <Slider label="Gravity" value={art.gravityPower} onChange={value => update("gravityPower", value)} />
                  <Slider label="Click pulse" value={art.clickPulse} onChange={value => update("clickPulse", value)} />
                  <p className="fidget-note">The sculpture stays still until you touch it. Hover, drag, or press to wake a response.</p>
                </div>
              )}

              {tab === "Environment" && (
                <div className="control-section">
                  <div className="control-title"><span>06 — Environment</span></div>
                  <Slider label="Light direction" value={art.lightDirection} max={360} onChange={value => update("lightDirection", value)} />
                  <Slider label="Light intensity" value={art.lightIntensity} onChange={value => update("lightIntensity", value)} />
                  <Slider label="Shadow softness" value={art.shadowSoftness} onChange={value => update("shadowSoftness", value)} />
                  <Slider label="Film grain" value={art.grain} onChange={value => update("grain", value)} />
                </div>
              )}

              <div className="mood-generator">
                <span>How do you feel?</span>
                <form onSubmit={event => { event.preventDefault(); props.onMood(mood); }}>
                  <input value={mood} onChange={event => setMood(event.target.value)} placeholder="I feel like floating…" />
                  <button aria-label="Generate from mood">↗</button>
                </form>
              </div>
            </div>

            <div className="export-row">
              <button onClick={() => props.onExport("png")}>PNG</button>
              <button onClick={() => props.onExport("transparent")}>Transparent</button>
              <button onClick={() => props.onExport("wallpaper")}>4K</button>
              <button onClick={() => props.onExport("glb")}>GLB</button>
              <button onClick={() => props.onExport("json")}>JSON</button>
              <button onClick={props.onShare}>Share</button>
            </div>
          </>
        )}
      </aside>
    </motion.main>
  );
}

function Gallery({
  onOpen,
  saved
}: {
  onOpen: (art: ArtworkState) => void;
  saved: ArtworkState[];
}) {
  const curated = useMemo(() => {
    const random = seededRandom(77231);
    return PALETTES.slice(0, 8).map((palette, index) => ({
      ...DEFAULT_ART,
      seed: 400000 + index * 137,
      name: POETIC_NAMES[index],
      form: FORMS[index]!,
      colors: [...palette.colors] as [string, string, string],
      paletteName: palette.name,
      background: index % 3 === 0 ? "#EDE8DE" : index % 3 === 1 ? "#E3E8EC" : "#EEE4E8",
      complexity: 35 + Math.round(random() * 48),
      distortion: 20 + Math.round(random() * 65),
      scale: 62 + Math.round(random() * 26)
    }));
  }, []);

  return (
    <motion.main className="gallery-page" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <header className="page-heading">
        <span>Selected Signals / 2026</span>
        <h1>Feeling, held<br />in form.</h1>
      </header>
      <section className="gallery-grid">
        {curated.map((art, index) => (
          <motion.button
            key={art.seed}
            className={`gallery-card gallery-card-${index + 1}`}
            onClick={() => onOpen(art)}
            whileHover={{ y: -5 }}
          >
            <SculptureScene state={art} />
            <span><b>{art.name}</b><small>SS — {String(art.seed).padStart(6, "0")}</small></span>
          </motion.button>
        ))}
      </section>
      {saved.length > 0 && (
        <section className="collection">
          <div className="collection-heading"><span>Personal Collection</span><b>{saved.length}</b></div>
          <div className="collection-grid">
            {saved.map((art, index) => (
              <button key={`${art.seed}-${index}`} onClick={() => onOpen(art)}>
                <SculptureScene state={art} />
                <span>{art.name}</span>
              </button>
            ))}
          </div>
        </section>
      )}
    </motion.main>
  );
}

function About() {
  return (
    <motion.main className="about-page" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <div className="about-index">SOFT / 01</div>
      <h1>Give feeling<br />a form.</h1>
      <div className="about-copy">
        <p>SoftSignals is an experimental studio for turning an inner state into a physical-looking object.</p>
        <p>Nothing is prescribed. The form, motion, and material begin with your signal and evolve through you.</p>
      </div>
      <div className="about-orbit"><SculptureScene state={{ ...DEFAULT_ART, form: "Veil", colors: ["#C8BCE3", "#E8BFC9", "#BFD6E8"] }} /></div>
    </motion.main>
  );
}

export default function App() {
  const shared = decodeSharedState();
  const [view, setView] = useState<View>("landing");
  const [art, setArt] = useState<ArtworkState>(shared ?? DEFAULT_ART);
  const [past, setPast] = useState<ArtworkState[]>([]);
  const [future, setFuture] = useState<ArtworkState[]>([]);
  const [saved, setSaved] = useState<ArtworkState[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("softsignals-collection") ?? "[]");
    } catch {
      return [];
    }
  });
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (view !== "studio") return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.addEventListener("keydown", onKey);
  });

  const commit = (next: ArtworkState) => {
    setPast(previous => [...previous.slice(-49), art]);
    setFuture([]);
    setArt(next);
  };

  const undo = () => {
    if (!past.length) return;
    const previous = past[past.length - 1];
    setPast(past.slice(0, -1));
    setFuture(value => [art, ...value]);
    setArt(previous);
  };

  const redo = () => {
    if (!future.length) return;
    const next = future[0];
    setFuture(future.slice(1));
    setPast(value => [...value, art]);
    setArt(next);
  };

  const newSignal = (locked: Set<string>) => {
    const seed = randomSeed();
    const random = seededRandom(seed);
    const palette = PALETTES[Math.floor(random() * PALETTES.length)];
    const next: ArtworkState = {
      ...art,
      seed,
      name: POETIC_NAMES[Math.floor(random() * POETIC_NAMES.length)],
      form: locked.has("form") ? art.form : FORMS[Math.floor(random() * FORMS.length)],
      complexity: 24 + Math.round(random() * 68),
      distortion: 14 + Math.round(random() * 72),
      smoothness: 38 + Math.round(random() * 58),
      thickness: 20 + Math.round(random() * 62),
      twist: Math.round(random() * 80),
      symmetry: 32 + Math.round(random() * 68),
      frequency: 18 + Math.round(random() * 72),
      scale: 58 + Math.round(random() * 34),
      material: locked.has("material") ? art.material : MATERIALS[Math.floor(random() * MATERIALS.length)],
      roughness: 10 + Math.round(random() * 82),
      reflectivity: 42 + Math.round(random() * 58),
      transparency: 25 + Math.round(random() * 68),
      iridescence: 25 + Math.round(random() * 75),
      colors: locked.has("color") ? art.colors : [...palette.colors] as [string, string, string],
      paletteName: locked.has("color") ? art.paletteName : palette.name,
      speed: locked.has("motion") ? art.speed : 20 + Math.round(random() * 55),
      breathing: locked.has("motion") ? art.breathing : 22 + Math.round(random() * 62),
      rotation: locked.has("motion") ? art.rotation : 25 + Math.round(random() * 68),
      deformation: locked.has("motion") ? art.deformation : 20 + Math.round(random() * 70),
      paused: true
    };
    commit(next);
  };

  const interpretMood = (text: string) => {
    const lower = text.toLowerCase();
    const calm = /\b(calm|quiet|peace|soft|float|rest|gentle|happy|tired|safe|still)\b/.test(lower);
    const intense = /\b(angry|rage|anxious|panic|chaos|burn|fast|overwhelmed|miss|sad|break|electric)\b/.test(lower);
    const lonely = /\b(miss|alone|empty|distance|left|away|someone)\b/.test(lower);
    const random = seededRandom(randomSeed());
    const palette = intense ? PALETTES[5] : calm ? PALETTES[0] : lonely ? PALETTES[9] : PALETTES[Math.floor(random() * PALETTES.length)];
    const next: ArtworkState = {
      ...art,
      seed: randomSeed(),
      name: POETIC_NAMES[Math.floor(random() * POETIC_NAMES.length)],
      form: intense ? "Melt" : calm ? "Drift" : lonely ? "Echo" : FORMS[Math.floor(random() * FORMS.length)],
      speed: intense ? 76 : calm ? 18 : 42,
      breathing: calm ? 24 : intense ? 68 : 46,
      distortion: intense ? 82 : calm ? 22 : 44,
      complexity: intense ? 86 : calm ? 34 : 54,
      deformation: intense ? 72 : calm ? 20 : 42,
      frequency: intense ? 82 : calm ? 28 : 46,
      colors: [...palette.colors] as [string, string, string],
      paletteName: palette.name,
      paused: true
    };
    commit(next);
  };

  const saveArtwork = () => {
    const next = [art, ...saved.filter(item => item.seed !== art.seed)].slice(0, 24);
    setSaved(next);
    localStorage.setItem("softsignals-collection", JSON.stringify(next));
  };

  const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const exportArtwork = async (kind: "png" | "transparent" | "wallpaper" | "json" | "glb") => {
    if (kind === "json") {
      downloadBlob(new Blob([JSON.stringify(art, null, 2)], { type: "application/json" }), `softsignals-${art.seed}.json`);
      return;
    }
    if (kind === "glb") {
      if (!sceneRef.current) return;
      const { GLTFExporter } = await import("three/examples/jsm/exporters/GLTFExporter.js");
      const exporter = new GLTFExporter();
      exporter.parse(
        sceneRef.current,
        result => {
          if (result instanceof ArrayBuffer) downloadBlob(new Blob([result], { type: "model/gltf-binary" }), `softsignals-${art.seed}.glb`);
        },
        error => console.error(error),
        { binary: true }
      );
      return;
    }
    const canvas = document.querySelector<HTMLCanvasElement>(".studio-art canvas");
    if (!canvas) return;
    if (kind === "png" || kind === "transparent") {
      canvas.toBlob(blob => {
        if (blob) downloadBlob(blob, `softsignals-${art.seed}${kind === "transparent" ? "-transparent" : ""}.png`);
      }, "image/png");
      return;
    }
    const wallpaper = document.createElement("canvas");
    wallpaper.width = 3840;
    wallpaper.height = 2160;
    const context = wallpaper.getContext("2d");
    if (!context) return;
    context.fillStyle = art.background;
    context.fillRect(0, 0, wallpaper.width, wallpaper.height);
    const scale = Math.min(wallpaper.width / canvas.width, wallpaper.height / canvas.height);
    const width = canvas.width * scale;
    const height = canvas.height * scale;
    context.drawImage(canvas, (wallpaper.width - width) / 2, (wallpaper.height - height) / 2, width, height);
    wallpaper.toBlob(blob => {
      if (blob) downloadBlob(blob, `softsignals-${art.seed}-4k.png`);
    }, "image/png");
  };

  const share = async () => {
    const encoded = btoa(JSON.stringify(art));
    const url = new URL(location.href);
    url.search = "";
    url.searchParams.set("signal", encoded);
    try {
      await navigator.clipboard.writeText(url.toString());
    } catch {
      window.prompt("Copy this SoftSignals link", url.toString());
    }
  };

  const openSaved = (next: ArtworkState) => {
    commit(next);
    setView("studio");
  };

  return (
    <div className="app" style={{ "--grain": art.grain / 100 } as React.CSSProperties}>
      <CustomCursor />
      {view !== "studio" && (
        <header className="site-header">
          <button className="logo-button" onClick={() => setView("landing")}><Logo /></button>
          <nav>
            <button onClick={() => setView("studio")}>Studio</button>
            <button className={view === "gallery" ? "active" : ""} onClick={() => setView("gallery")}>Gallery</button>
            <button className={view === "about" ? "active" : ""} onClick={() => setView("about")}>About</button>
          </nav>
        </header>
      )}
      {view === "studio" && (
        <header className="studio-header">
          <button className="logo-button" onClick={() => setView("landing")}><Logo /></button>
          <nav>
            <button onClick={() => setView("gallery")}>Gallery</button>
            <button onClick={() => setView("about")}>About</button>
          </nav>
        </header>
      )}
      <AnimatePresence mode="wait">
        {view === "landing" && (
          <Landing key="landing" art={art} onEnter={() => setView("studio")} />
        )}
        {view === "studio" && (
          <Studio
            key="studio"
            art={art}
            setArt={setArt}
            commit={commit}
            undo={undo}
            redo={redo}
            canUndo={past.length > 0}
            canRedo={future.length > 0}
            onNewSignal={newSignal}
            onSave={saveArtwork}
            onExport={exportArtwork}
            onShare={share}
            onMood={interpretMood}
            onReady={(scene, renderer) => {
              sceneRef.current = scene;
              rendererRef.current = renderer;
            }}
          />
        )}
        {view === "gallery" && <Gallery key="gallery" onOpen={openSaved} saved={saved} />}
        {view === "about" && <About key="about" />}
      </AnimatePresence>
    </div>
  );
}
