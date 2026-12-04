const nodemailer = require("nodemailer");
const axios = require("axios");
// Sesuaikan path jika notifier.js berada di root backend: ganti ke "./utils/orderPricing"
const { formatRupiah } = require("./orderPricing");

// =======================================================================
// UTILS: LOGIKA PENGIRIMAN NOTIFIKASI EMAIL & WHATSAPP
// =======================================================================
class Notifier {
  // 1. Mengambil konfigurasi dari database settings
  static async getConfig(db) {
    const [rows] = await db.query(
      "SELECT setting_key, setting_value FROM settings",
    );
    const config = {};
    rows.forEach((item) => {
      config[item.setting_key] = item.setting_value;
    });
    return config;
  }

  // Helper: Membaca base URL frontend dari .env tanpa trailing slash
  static getFrontendUrl() {
    const rawUrl = process.env.FRONTEND_URL || "";
    if (!rawUrl) {
      console.warn(
        "⚠️ FRONTEND_URL belum diatur di file .env! Tautan pembayaran tidak akan terbentuk.",
      );
      return "";
    }
    return rawUrl.trim().replace(/\/+$/, "");
  }

  // Helper: Menyusun rincian biaya konsisten untuk WA (teks) dan Email (tabel HTML)
  static buildCostBreakdown(orderData) {
    const subtotal = Number(orderData.subtotal_products || 0);
    const discount = Number(orderData.discount_amount || 0);
    const taxRate = Number(orderData.tax_rate || 0);
    const taxAmount = Number(orderData.tax_amount || 0);
    const shippingCost = Number(orderData.shipping_cost || 0);
    const totalAmount = Number(orderData.total_amount || 0);

    const hasDiscount = discount > 0;
    const hasTax = taxRate > 0 && taxAmount > 0;

    // Format Teks WhatsApp
    const waLines = [`• Subtotal Produk : ${formatRupiah(subtotal)}`];
    if (hasDiscount) {
      waLines.push(`• Diskon Voucher  : -${formatRupiah(discount)}`);
    }
    if (hasTax) {
      waLines.push(`• PPn (${taxRate}%)       : ${formatRupiah(taxAmount)}`);
    }
    waLines.push(`• Ongkos Kirim    : ${formatRupiah(shippingCost)}`);
    waLines.push(`• *Total Tagihan  : ${formatRupiah(totalAmount)}*`);

    // Format Tabel HTML Email
    const emailRows = [
      `<tr>
        <td style="padding: 6px 0; color: #555;">Subtotal Produk</td>
        <td style="padding: 6px 0; text-align: right; font-weight: bold; color: #333;">${formatRupiah(subtotal)}</td>
      </tr>`,
    ];

    if (hasDiscount) {
      emailRows.push(
        `<tr>
          <td style="padding: 6px 0; color: #059669;">Diskon Voucher</td>
          <td style="padding: 6px 0; text-align: right; font-weight: bold; color: #059669;">-${formatRupiah(discount)}</td>
        </tr>`,
      );
    }

    if (hasTax) {
      emailRows.push(
        `<tr>
          <td style="padding: 6px 0; color: #555;">PPn (${taxRate}%)</td>
          <td style="padding: 6px 0; text-align: right; font-weight: bold; color: #333;">${formatRupiah(taxAmount)}</td>
        </tr>`,
      );
    }

    emailRows.push(
      `<tr>
        <td style="padding: 6px 0; color: #555;">Ongkos Kirim</td>
        <td style="padding: 6px 0; text-align: right; font-weight: bold; color: #333;">${formatRupiah(shippingCost)}</td>
      </tr>`,
    );

    emailRows.push(
      `<tr>
        <td style="padding: 12px 0 4px; border-top: 1px dashed #ddd; font-size: 16px; font-weight: bold; color: #111;">Total Tagihan</td>
        <td style="padding: 12px 0 4px; border-top: 1px dashed #ddd; text-align: right; font-size: 16px; font-weight: bold; color: #db2777;">${formatRupiah(totalAmount)}</td>
      </tr>`,
    );

    return {
      waBreakdown: waLines.join("\n"),
      emailBreakdownTable: `
        <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin-top: 12px;">
          ${emailRows.join("")}
        </table>
      `,
      totalBayar: formatRupiah(totalAmount),
    };
  }

  // 2. Pengirim WhatsApp via Gateway Fonnte
  static async sendWhatsApp(apiKey, targetNumber, message) {
    const fonnteUrl = process.env.FONNTE_API_URL;
    if (!fonnteUrl) {
      return console.error(
        "❌ WA Gagal: FONNTE_API_URL belum diatur di file .env.",
      );
    }
    if (!apiKey || !targetNumber) {
      return console.log("⚠️ WA Gagal: API Key atau Nomor Tujuan kosong.");
    }

    try {
      await axios.post(
        fonnteUrl,
        {
          target: targetNumber,
          message: message,
          countryCode: "62",
        },
        {
          headers: { Authorization: apiKey },
        },
      );
      console.log(`✅ WA sukses dikirim ke ${targetNumber}`);
    } catch (error) {
      console.error(
        "❌ Fonnte WA Error:",
        error.response?.data || error.message,
      );
    }
  }

  // 3. Pengirim Email via SMTP Transporter Nodemailer
  static async sendEmail(config, toEmail, subject, htmlContent) {
    if (!config.smtp_host || !config.smtp_user || !config.smtp_password) {
      return console.log(
        "⚠️ Email Gagal: Konfigurasi SMTP di settings belum lengkap.",
      );
    }

    if (!toEmail || !toEmail.includes("@")) {
      return console.log(`⚠️ Email Gagal: Alamat tujuan tidak valid (${toEmail}).`);
    }

    const port = parseInt(config.smtp_port, 10) || 465;
    console.log(
      `📧 Mencoba kirim email ke ${toEmail} via ${config.smtp_host}:${port} (secure: ${port === 465})...`,
    );

    try {
      const transporter = nodemailer.createTransport({
        host: config.smtp_host.trim(),
        port,
        secure: port === 465,
        connectionTimeout: 10000, // Maksimal tunggu koneksi 10 detik
        greetingTimeout: 10000,   // Maksimal tunggu sapaan server 10 detik
        socketTimeout: 15000,     // Maksimal tunggu transfer data 15 detik
        auth: {
          user: config.smtp_user.trim(),
          pass: config.smtp_password,
        },
      });

      await transporter.sendMail({
        from: `"${config.shop_name || "Chester Collection"}" <${config.smtp_user.trim()}>`,
        to: toEmail,
        subject: subject,
        html: htmlContent,
      });
      console.log(`✅ Email sukses dikirim ke ${toEmail}`);
    } catch (error) {
      console.error(
        `❌ SMTP Email Error (${toEmail}):`,
        error.code || "NO_CODE",
        "-",
        error.message,
      );
    }
  }

  // =======================================================================
  // TRIGGER 1: NOTIFIKASI SAAT PESANAN BARU MASUK (CHECKOUT)
  // =======================================================================
  static async sendNewOrderNotification(db, orderData, customerData, items) {
    const config = await this.getConfig(db);
    const shopName = config.shop_name || "Chester Collection";
    const invoice = orderData.invoice_number;

    const { waBreakdown, emailBreakdownTable, totalBayar } =
      this.buildCostBreakdown(orderData);

    const detailProduk = items
      .map((item) => {
        const variantText =
          item.variant && item.variant !== "Standar"
            ? ` (${item.variant})`
            : "";
        const qty = Number(item.quantity || item.qty || 1);
        const itemPrice = Number(item.price || 0);
        const priceSuffix =
          itemPrice > 0 ? ` — ${formatRupiah(itemPrice * qty)}` : "";
        return `- ${item.name}${variantText} x${qty}${priceSuffix}`;
      })
      .join("\n");

    const frontendUrl = this.getFrontendUrl();
    const paymentLink = frontendUrl
      ? `${frontendUrl}/payment-confirmation/${orderData.id}`
      : "";

    // --- A. KONTEN UNTUK KONSUMEN ---
    const waPaymentSection = paymentLink
      ? `\n\nSilakan klik tautan berikut untuk melihat instruksi pembayaran dan rekening tujuan:\n${paymentLink}\n\n_(Jika tautan belum bisa diklik, silakan balas pesan ini dengan "OK" atau simpan nomor kami terlebih dahulu)_`
      : "";

    const waCustomer = `Halo Kak ${customerData.fullname}, terima kasih sudah berbelanja di ${shopName}! 🛍️\n\nPesanan Kakak dengan nomor *${invoice}* telah kami terima dan sedang menunggu pembayaran.\n\n*Rincian Produk:*\n${detailProduk}\n\n*Rincian Biaya:*\n${waBreakdown}${waPaymentSection}\n\nTerima kasih! ✨`;

    const emailPaymentBlock = paymentLink
      ? `
        <div style="text-align: center; margin: 28px 0;">
          <a href="${paymentLink}" target="_blank" rel="noopener noreferrer" style="display: inline-block; background-color: #db2777; color: #ffffff; text-decoration: none; font-weight: bold; font-size: 14px; padding: 14px 28px; border-radius: 8px;">
            Lihat Instruksi &amp; Lakukan Pembayaran
          </a>
          <p style="font-size: 12px; color: #666; margin-top: 12px; word-break: break-all;">
            Jika tombol di atas tidak berfungsi, klik atau salin tautan berikut:<br />
            <a href="${paymentLink}" target="_blank" rel="noopener noreferrer" style="color: #db2777;">${paymentLink}</a>
          </p>
        </div>
      `
      : "";

    const emailCustomerHtml = `
      <div style="font-family: Arial, sans-serif; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #f0f0f0; padding: 24px; border-radius: 12px;">
        <h2 style="color: #db2777; margin-top: 0;">Terima Kasih Atas Pesanan Anda!</h2>
        <p>Hai <strong>${customerData.fullname}</strong>,</p>
        <p>Pesanan Anda dengan nomor invoice <strong>${invoice}</strong> telah kami terima dan saat ini sedang menunggu pembayaran.</p>
        <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
        <h3 style="color: #555; margin-bottom: 8px;">Rincian Produk:</h3>
        <p style="white-space: pre-line; line-height: 1.7; background: #fafafa; padding: 12px; border-radius: 8px; border: 1px solid #f0f0f0; margin-top: 0;">${detailProduk}</p>
        <h3 style="color: #555; margin-top: 20px; margin-bottom: 4px;">Rincian Pembayaran:</h3>
        ${emailBreakdownTable}
        ${emailPaymentBlock}
        <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
        <p style="font-size: 12px; color: #999;">Ini adalah email otomatis dari ${shopName}, mohon tidak membalas email ini secara langsung.</p>
      </div>
    `;

    // Kumpulkan semua task pengiriman agar berjalan paralel
    const tasks = [
      this.sendWhatsApp(config.fonnte_api_key, customerData.phone, waCustomer),
      this.sendEmail(
        config,
        customerData.email,
        `Invoice Pesanan Masuk #${invoice}`,
        emailCustomerHtml,
      ),
    ];

    // --- B. KONTEN UNTUK ADMIN TOKO ---
    if (config.shop_phone || config.smtp_user) {
      const waAdmin = `📢 *NOTIFIKASI ORDER BARU MASUK!* 📢\n\nAda pesanan baru dengan nomor *${invoice}* oleh pelanggan *${customerData.fullname}* (${customerData.phone}).\n\n*Item Pesanan:*\n${detailProduk}\n\n*Rincian Nilai Transaksi:*\n${waBreakdown}\n\nHarap segera periksa dashboard admin untuk memproses pesanan tersebut! 🚀`;

      const emailAdminHtml = `
        <div style="font-family: Arial, sans-serif; color: #333; max-width: 600px; margin: 0 auto; background-color: #fff9fb; border: 2px dashed #db2777; padding: 24px; border-radius: 12px;">
          <h2 style="color: #db2777; margin-top: 0;">📢 Pemberitahuan Order Baru Masuk!</h2>
          <p>Halo Admin,</p>
          <p>Sistem mendeteksi transaksi baru yang berhasil dibuat oleh pelanggan berikut:</p>
          <table style="font-size: 14px; text-align: left; margin-bottom: 16px;">
            <tr><th style="padding-right: 12px;">Nama Pelanggan</th><td>: ${customerData.fullname}</td></tr>
            <tr><th style="padding-right: 12px;">No. WA / HP</th><td>: ${customerData.phone}</td></tr>
            <tr><th style="padding-right: 12px;">Invoice No</th><td>: <strong>${invoice}</strong></td></tr>
            <tr><th style="padding-right: 12px;">Total Transaksi</th><td>: <strong style="color: #db2777;">${totalBayar}</strong></td></tr>
          </table>
          <h3 style="color: #555; margin-top: 16px; margin-bottom: 8px;">Daftar Barang Belanjaan:</h3>
          <p style="white-space: pre-line; line-height: 1.6; background: #fff; padding: 12px; border: 1px solid #eee; border-radius: 8px;">${detailProduk}</p>
          <h3 style="color: #555; margin-top: 16px; margin-bottom: 4px;">Rincian Biaya:</h3>
          <div style="background: #fff; padding: 12px; border: 1px solid #eee; border-radius: 8px;">
            ${emailBreakdownTable}
          </div>
          <p style="margin-top: 16px;">Segera periksa pembayaran dan proses pesanan melalui dashboard admin panel.</p>
        </div>
      `;

      if (config.shop_phone) {
        tasks.push(
          this.sendWhatsApp(config.fonnte_api_key, config.shop_phone, waAdmin),
        );
      }
      if (config.smtp_user) {
        tasks.push(
          this.sendEmail(
            config,
            config.smtp_user,
            `[ADMIN NOTIFICATION] Order Baru Masuk #${invoice}`,
            emailAdminHtml,
          ),
        );
      }
    }

    await Promise.allSettled(tasks);
  }

  // =======================================================================
  // TRIGGER 2: NOTIFIKASI SAAT PESANAN SELESAI DIKIRIM (RESI TURUN / PICKUP)
  // =======================================================================
  static async sendShippingNotification(
    db,
    invoiceNumber,
    customerData,
    courierCompany,
    airwayBill,
  ) {
    const config = await this.getConfig(db);
    const shopName = config.shop_name || "Chester Collection";
    const namaKurir = String(courierCompany).toUpperCase();

    const waShipping = `Kabar gembira Kak ${customerData.fullname}! 🎉\n\nPesanan Kakak dengan nomor invoice *${invoiceNumber}* telah selesai kami kemas dan *SEDANG DIKIRIM* oleh kurir.\n\n*Ekspedisi:* ${namaKurir}\n*Nomor Resi (AWB):* *${airwayBill}*\n\nKakak sudah bisa melakukan pelacakan resi secara berkala langsung di website ekspedisi terkait atau via menu profil di website kami.\n\nTerima kasih atas kepercayaannya berbelanja di ${shopName}! ❤️`;

    const emailShippingHtml = `
      <div style="font-family: Arial, sans-serif; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #e0e0e0; padding: 20px; border-radius: 12px;">
        <h2 style="color: #16a34a; margin-top: 0;">📦 Paket Anda Sedang Dalam Perjalanan!</h2>
        <p>Hai <strong>${customerData.fullname}</strong>,</p>
        <p>Pesanan Anda dengan nomor invoice <strong>${invoiceNumber}</strong> telah kami serahkan ke pihak logistik ekspedisi untuk dikirimkan ke alamat Anda.</p>
        <div style="background-color: #f4f4f5; padding: 15px; border-radius: 8px; margin: 20px 0;">
          <table style="width: 100%; font-size: 14px;">
            <tr><td style="font-weight: bold; width: 40%;">Jasa Ekspedisi</td><td>: ${namaKurir}</td></tr>
            <tr><td style="font-weight: bold;">Nomor Resi (AWB)</td><td>: <span style="color: #16a34a; font-weight: bold; font-family: monospace;">${airwayBill}</span></td></tr>
          </table>
        </div>
        <p>Silakan gunakan nomor resi di atas untuk melacak posisi paket Anda secara berkala. Selamat menunggu paket Anda tiba!</p>
        <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
        <p style="font-size: 11px; color: #aaa; text-align: center;">&copy; ${new Date().getFullYear()} ${shopName}</p>
      </div>
    `;

    await Promise.allSettled([
      this.sendWhatsApp(config.fonnte_api_key, customerData.phone, waShipping),
      this.sendEmail(
        config,
        customerData.email,
        `Paket Anda Telah Dikirim! #${invoiceNumber}`,
        emailShippingHtml,
      ),
    ]);
  }
}

module.exports = Notifier;