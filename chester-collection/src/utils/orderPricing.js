export const formatRupiah = (angka) => {
  const safeNumber = Number(angka) || 0;
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(safeNumber));
};

/**
 * Menghitung ringkasan biaya pesanan secara konsisten (rupiah bulat tanpa koma).
 * Aturan:
 * 1. Diskon dibatasi maksimal sebesar subtotal barang (tidak memotong ongkir).
 * 2. PPn dihitung dari (subtotal - diskon), tidak termasuk ongkir.
 * 3. Jika taxRate <= 0 atau kosong, PPn bernilai 0.
 */
export const calculateOrderSummary = ({
  cartItems = [],
  selectedVoucher = null,
  shippingCost = 0,
  taxRate = 0,
}) => {
  const subtotal = Math.round(
    cartItems.reduce(
      (total, item) => total + (Number(item.price) || 0) * (Number(item.qty) || 0),
      0,
    ),
  );

  let rawDiscount = 0;
  if (selectedVoucher) {
    const minPurchase = Number(selectedVoucher.min_purchase || 0);
    if (subtotal >= minPurchase) {
      if (selectedVoucher.discount_type === "percent") {
        let calcDiscount =
          (subtotal * Number(selectedVoucher.discount_value || 0)) / 100;
        const maxDiscount = Number(selectedVoucher.max_discount || 0);
        if (maxDiscount > 0 && calcDiscount > maxDiscount) {
          calcDiscount = maxDiscount;
        }
        rawDiscount = calcDiscount;
      } else {
        rawDiscount = Number(selectedVoucher.discount_value || 0);
      }
    }
  }

  // Pastikan diskon bulat dan tidak melebihi subtotal barang
  const discountAmount = Math.min(Math.max(Math.round(rawDiscount), 0), subtotal);

  // Dasar Pengenaan Pajak (DPP): subtotal setelah diskon, tanpa ongkir
  const taxableAmount = Math.max(subtotal - discountAmount, 0);

  // Sanitasi nilai PPn dari settings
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
};