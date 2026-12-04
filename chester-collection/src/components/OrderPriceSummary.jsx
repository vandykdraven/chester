import { formatRupiah } from "../utils/orderPricing";

export default function OrderPriceSummary({
  order,
  totalLabel = "Total Bayar",
  totalSubtext = "",
  showCourierDetail = true,
}) {
  if (!order) return null;

  const subtotal = Number(order.subtotal_products || 0);
  const discount = Number(order.discount_amount || 0);
  const taxRate = Number(order.tax_rate || 0);
  const taxAmount = Number(order.tax_amount || 0);
  const shippingCost = Number(order.shipping_cost || 0);
  const totalAmount = Number(order.total_amount ?? order.grand_total ?? 0);

  const courierLabel =
    showCourierDetail && order.courier_name
      ? `Ongkos Kirim (${String(order.courier_name).toUpperCase()}${
          order.courier_service ? ` - ${order.courier_service}` : ""
        })`
      : "Ongkos Kirim";

  return (
    <div className="flex flex-col gap-2.5 text-sm">
      <div className="flex justify-between text-gray-600">
        <span>Subtotal Produk</span>
        <span className="font-semibold text-gray-800">
          {formatRupiah(subtotal)}
        </span>
      </div>

      {discount > 0 && (
        <div className="flex justify-between text-emerald-600">
          <span>Diskon Voucher</span>
          <span className="font-semibold">-{formatRupiah(discount)}</span>
        </div>
      )}

      {taxRate > 0 && taxAmount > 0 && (
        <div className="flex justify-between text-gray-600">
          <span>PPn ({taxRate}%)</span>
          <span className="font-semibold text-gray-800">
            {formatRupiah(taxAmount)}
          </span>
        </div>
      )}

      <div className="flex justify-between text-gray-600">
        <span>{courierLabel}</span>
        <span className="font-semibold text-gray-800">
          {formatRupiah(shippingCost)}
        </span>
      </div>

      <div className="flex justify-between items-center pt-3 mt-1 border-t border-dashed border-gray-200">
        <div>
          <p className="text-base font-bold text-gray-900">{totalLabel}</p>
          {totalSubtext && (
            <p className="text-xs text-red-500 mt-0.5">{totalSubtext}</p>
          )}
        </div>
        <span className="text-lg font-black text-chester-pink">
          {formatRupiah(totalAmount)}
        </span>
      </div>
    </div>
  );
}