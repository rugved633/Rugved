export type ControlButtonId =
  | 'joystick'
  | 'fire'
  | 'aim'
  | 'jump'
  | 'car'
  | 'weapon'
  | 'reload'
  | 'gang'
  | 'gate'
  | 'interact'
  | 'sprint'
  | 'cam'
  | 'horn'
  | 'lift'
  | 'hud_phone'
  | 'hud_map'
  | 'hud_song'
  | 'hud_tools';

export interface ButtonCustomConfig {
  x: number;
  y: number;
  scale: number;
  opacity: number;
  visible: boolean;
}

export interface ButtonLayoutConfig {
  handedness: 'right' | 'left';
  buttons: Record<ControlButtonId, ButtonCustomConfig>;
}

export interface ButtonMetaItem {
  id: ControlButtonId;
  label: string;
  shortLabel: string;
  category: 'combat' | 'movement' | 'vehicle' | 'hud';
  accent: string;
}

export const BUTTON_META: ButtonMetaItem[] = [
  { id: 'joystick', label: 'Move / Steer Joystick', shortLabel: 'JOYSTICK', category: 'movement', accent: '#10b981' },
  { id: 'fire', label: 'Fire / Strike Button', shortLabel: 'FIRE', category: 'combat', accent: '#e11d48' },
  { id: 'aim', label: 'Aim / Scope Focus (ADS)', shortLabel: 'AIM', category: 'combat', accent: '#22d3ee' },
  { id: 'jump', label: 'Jump / Drift', shortLabel: 'JUMP', category: 'movement', accent: '#94a3b8' },
  { id: 'car', label: 'Enter / Exit Vehicle', shortLabel: 'CAR', category: 'vehicle', accent: '#0284c7' },
  { id: 'weapon', label: 'Weapon Cycle', shortLabel: 'GUN', category: 'combat', accent: '#f59e0b' },
  { id: 'reload', label: 'Reload Weapon', shortLabel: 'RLD', category: 'combat', accent: '#fbbf24' },
  { id: 'gang', label: 'Gang Recruit / Squad', shortLabel: 'GANG', category: 'combat', accent: '#22c55e' },
  { id: 'gate', label: 'Car Door Gate', shortLabel: 'GATE', category: 'vehicle', accent: '#06b6d4' },
  { id: 'interact', label: 'Context Use / Meet / Race', shortLabel: 'USE', category: 'combat', accent: '#f59e0b' },
  { id: 'sprint', label: 'Run / Cruise Toggle', shortLabel: 'RUN', category: 'movement', accent: '#fbbf24' },
  { id: 'cam', label: 'Camera View', shortLabel: 'CAM', category: 'movement', accent: '#38bdf8' },
  { id: 'horn', label: 'Vehicle Horn', shortLabel: 'HORN', category: 'vehicle', accent: '#f59e0b' },
  { id: 'lift', label: 'Chopper / Sub Altitude', shortLabel: 'UP/DN', category: 'vehicle', accent: '#38bdf8' },
  { id: 'hud_phone', label: 'Phone Bar Button', shortLabel: 'PHONE', category: 'hud', accent: '#10b981' },
  { id: 'hud_map', label: 'Map Bar Button', shortLabel: 'MAP', category: 'hud', accent: '#f59e0b' },
  { id: 'hud_song', label: 'Next Song Button', shortLabel: 'SONG', category: 'hud', accent: '#f59e0b' },
  { id: 'hud_tools', label: 'Tools Bar Button', shortLabel: 'TOOLS', category: 'hud', accent: '#38bdf8' },
];

export const ALL_CONTROL_IDS: ControlButtonId[] = BUTTON_META.map((m) => m.id);

function makeDefaultButtons(): Record<ControlButtonId, ButtonCustomConfig> {
  const out = {} as Record<ControlButtonId, ButtonCustomConfig>;
  for (const id of ALL_CONTROL_IDS) {
    out[id] = { x: 0, y: 0, scale: 1, opacity: 1, visible: true };
  }
  return out;
}

export function createDefaultButtonLayout(): ButtonLayoutConfig {
  return {
    handedness: 'right',
    buttons: makeDefaultButtons(),
  };
}

export function cloneButtonLayout(cfg: ButtonLayoutConfig): ButtonLayoutConfig {
  const buttons = {} as Record<ControlButtonId, ButtonCustomConfig>;
  for (const id of ALL_CONTROL_IDS) {
    const src = cfg.buttons[id];
    buttons[id] = src ? { ...src } : { x: 0, y: 0, scale: 1, opacity: 1, visible: true };
  }
  return {
    handedness: cfg.handedness === 'left' ? 'left' : 'right',
    buttons,
  };
}

export function createPresetLayout(preset: 'default' | 'left_handed' | 'claw_pro' | 'minimal'): ButtonLayoutConfig {
  const base = createDefaultButtonLayout();
  if (preset === 'left_handed') {
    base.handedness = 'left';
  } else if (preset === 'claw_pro') {
    base.buttons.fire = { x: -10, y: -18, scale: 1.18, opacity: 1, visible: true };
    base.buttons.aim = { x: -16, y: -28, scale: 1.12, opacity: 1, visible: true };
    base.buttons.jump = { x: -12, y: -12, scale: 1.08, opacity: 1, visible: true };
    base.buttons.joystick = { x: 10, y: -8, scale: 1.1, opacity: 0.96, visible: true };
    base.buttons.car = { x: -8, y: -6, scale: 1.05, opacity: 1, visible: true };
  } else if (preset === 'minimal') {
    base.buttons.joystick = { x: 0, y: 0, scale: 0.92, opacity: 0.78, visible: true };
    base.buttons.fire = { x: 0, y: 0, scale: 0.95, opacity: 0.85, visible: true };
    base.buttons.aim = { x: 0, y: 0, scale: 0.9, opacity: 0.85, visible: true };
    base.buttons.cam.visible = false;
    base.buttons.gate.visible = false;
    base.buttons.horn.visible = false;
    base.buttons.hud_song.visible = false;
  }
  return base;
}

const STORAGE_KEY = 'bharat_vice_controls_v2';

export function loadButtonLayout(): ButtonLayoutConfig {
  const def = createDefaultButtonLayout();
  if (typeof window === 'undefined') return def;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return def;
    const parsed = JSON.parse(raw) as Partial<ButtonLayoutConfig>;
    const handedness = parsed.handedness === 'left' ? 'left' : 'right';
    const merged = makeDefaultButtons();
    if (parsed.buttons && typeof parsed.buttons === 'object') {
      for (const id of ALL_CONTROL_IDS) {
        const b = parsed.buttons[id];
        if (!b) continue;
        merged[id] = {
          x: typeof b.x === 'number' && Number.isFinite(b.x) ? Math.max(-220, Math.min(220, b.x)) : 0,
          y: typeof b.y === 'number' && Number.isFinite(b.y) ? Math.max(-220, Math.min(220, b.y)) : 0,
          scale: typeof b.scale === 'number' && Number.isFinite(b.scale) ? Math.max(0.65, Math.min(1.55, b.scale)) : 1,
          opacity: typeof b.opacity === 'number' && Number.isFinite(b.opacity) ? Math.max(0.3, Math.min(1, b.opacity)) : 1,
          visible: typeof b.visible === 'boolean' ? b.visible : true,
        };
      }
    }
    return { handedness, buttons: merged };
  } catch {
    return def;
  }
}

export function saveButtonLayout(cfg: ButtonLayoutConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore storage quota errors
  }
}
