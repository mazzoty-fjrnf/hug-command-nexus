/**
 * QRCode da mesa — apenas helpers de URL nesta fase.
 * Geração de SVG/PNG fica para a fase de UI no admin.
 */

const DEFAULT_BASE = "https://app.agilizamesa.com";

export function mesaQrUrl(token: string, baseUrl?: string): string {
  const base = baseUrl ?? (typeof window !== "undefined" ? window.location.origin : DEFAULT_BASE);
  return `${base.replace(/\/+$/, "")}/m/${encodeURIComponent(token)}`;
}

/** Stub: na próxima fase usar uma lib (qrcode.react, qrcode-svg). */
export function mesaQrSvg(_token: string): string {
  return "";
}
