/**
 * The one camera of a journey, in pixels of a 1920x1080 frame: we sit in the carriage and look straight out of the window to the side.
 * X runs along the track in the direction of travel, which is to the left in the picture; z is the distance from us, m;
 * heights are measured from our eyes, down is positive.
 */
export const W = 1920, H = 1080;
/** Focal length, horizon. */
export const F = 1400, CX = 960, HORIZON = 500;
/** How far the wall with the window is, and what one metre there measures in pixels. */
export const WALL = 4.27;
/** Heights below the eye: the floor of the carriage, a platform, the ground beside the rails. */
export const FLOOR = 1.35, PLATFORM = 1.6, GROUND = 3.1;
export const px = (dx: number, z: number) => CX - (dx * F) / z;
export const py = (down: number, z: number) => HORIZON + (down * F) / z;
/** Metres along the wall for a pixel of the picture at a distance: the opposite of px. */
export const across = (x: number, z: number) => ((CX - x) * z) / F;
