/**
 * Menghitung ringkasan biaya pesanan di sisi server (rupiah bulat tanpa koma).
 * Aturan Chester Collection:
 * 1. Diskon dibatasi maksimal sebesar subtotal barang (tidak memotong ongkir).
 * 2. PPn dihitung dari (subtotal - diskon), ongkir dikecualikan.
 * 3. Jika taxRate <= 0 atau kosong, PPn bernilai 0.
 */
function calculateOrderSummary({
  cartItems = [],
  voucher = null,
  shippingCost = 0,
  taxRate = 0,
}) {
  const subtotal = Math.round(
    cartItems.reduce(
      (total, item) =>
        total + (Number(item.price) || 0) * (Number(item.qty) || 0),
      0,
    ),
  );

  let rawDiscount = 0;
  if (voucher) {
    const minPurchase = Number(voucher.min_purchase || 0);
    if (subtotal >= minPurchase) {
      if (voucher.discount_type === "percent") {
        let calcDiscount =
          (subtotal * Number(voucher.discount_value || 0)) / 100;
        const maxDiscount = Number(voucher.max_discount || 0);
        if (maxDiscount > 0 && calcDiscount > maxDiscount) {
          calcDiscount = maxDiscount;
        }
        rawDiscount = calcDiscount;
      } else {
        rawDiscount = Number(voucher.discount_value || 0);
      }
    }
  }

  const discountAmount = Math.min(Math.max(Math.round(rawDiscount), 0), subtotal);
  const taxableAmount = Math.max(subtotal - discountAmount, 0);

  const parsedTaxRate = Number(taxRate);
  const safeTaxRate =
    Number.isFinite(parsedTaxRate) && parsedTaxRate > 0 ? parsedTaxRate : 0;

  const taxAmount =
    safeTaxRate > 0 ? Math.round((taxableAmount * safeTaxRate) / 100) : 0;

  const safeShippingCost = Math.max(Math.round(Number(shippingCost) || 0), 0);
  const grandTotal = taxableAmount + taxAmount + safeShippingCost;

  return {
    subtotal,
    discountAmount,
    taxableAmount,
    taxRate: safeTaxRate,
    taxAmount,
    shippingCost: safeShippingCost,
    grandTotal,
  };
}

function formatRupiah(angka) {
  const safeNumber = Number(angka) || 0;
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(safeNumber));
}

module.exports = { calculateOrderSummary, formatRupiah };