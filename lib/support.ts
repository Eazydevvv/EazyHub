export const SUPPORT_WHATSAPP = "2348073042250";

export function supportLink(message: string) {
  return `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(message)}`;
}
