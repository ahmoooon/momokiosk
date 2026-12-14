// Settings that belong to the physical iPad, chosen on /staff/device and kept
// in this browser's localStorage (not the database).
export type QrInput = 'camera' | 'scanner' | 'both';
export const QR_INPUTS: readonly QrInput[] = ['both', 'camera', 'scanner'];
export const QR_INPUT_KEY = 'momo.qrInput';

export function readQrInput(storage: Pick<Storage, 'getItem'> | null): QrInput {
  try {
    const v = storage?.getItem(QR_INPUT_KEY);
    return QR_INPUTS.includes(v as QrInput) ? (v as QrInput) : 'both';
  } catch {
    return 'both';
  }
}

export function writeQrInput(storage: Pick<Storage, 'setItem'>, value: QrInput): void {
  storage.setItem(QR_INPUT_KEY, value);
}

/** The browser's storage, or null where it is blocked. */
export function deviceStorage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}
