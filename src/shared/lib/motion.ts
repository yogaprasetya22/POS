/** Satu bahasa gerak untuk seluruh aplikasi: satu kurva ease-out tanpa pantulan, hanya transform/opacity. */
export const EASE_OUT = [0.22, 1, 0.36, 1] as const
export const liquid = { type: 'tween', duration: 0.28, ease: EASE_OUT } as const
export const liquidSoft = { type: 'tween', duration: 0.4, ease: EASE_OUT } as const
