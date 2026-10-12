import { database, error, json } from "@/lib/database";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const code = String(body?.code ?? "").trim().toUpperCase(), subtotalCents = Math.max(0, Number(body?.subtotalCents ?? 0));
  if (!code) return error("Digite um cupom.");
  const coupon = await database().prepare("SELECT type, value, minimum_subtotal_cents AS minimumSubtotalCents FROM coupons WHERE code = ? AND active = 1").bind(code).first<{ type: string; value: number; minimumSubtotalCents: number }>();
  if (!coupon) return error("Cupom inválido ou indisponível.", 404);
  if (subtotalCents < coupon.minimumSubtotalCents) return error(`Este cupom exige subtotal mínimo de R$ ${(coupon.minimumSubtotalCents / 100).toFixed(2).replace(".", ",")}.`);
  const discountCents = coupon.type === "percent" ? Math.floor(subtotalCents * coupon.value / 100) : Math.min(coupon.value, subtotalCents);
  return json({ code, discountCents });
}
