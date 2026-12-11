import QRCode from 'qrcode';

/** Server-rendered SVG QR (no third-party image service). The payload is an opaque token only. */
export async function QrCode({ value, label, size = 240 }: { value: string; label: string; size?: number }) {
  const svg = await QRCode.toString(value, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
  return (
    <figure data-qr-payload={value} aria-label={label} role="img" className="m-0 bg-paper p-2" style={{ width: size, height: size }}>
      {/* SVG markup generated locally by `qrcode` from a hex token. */}
      <div className="size-full [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} />
    </figure>
  );
}
