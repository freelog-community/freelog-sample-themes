export const WIDTH = 1000;
export const HEIGHT = 680;
export const PLAYER_RADIUS = 32; // Outer radius including the white outline.
export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const mix = (a, b, t) => [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
