import { useState, useEffect } from "react";
import api from "../api"; // Sesuaikan path ini dengan letak api.js kamu

export default function FloatingWhatsApp() {
  const [waNumber, setWaNumber] = useState("");

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const response = await api.get("/settings");
        if (response.data.success) {
          let settingsMap = {};
          if (Array.isArray(response.data.data)) {
            response.data.data.forEach((i) => {
              settingsMap[i.setting_key] = i.setting_value;
            });
          } else {
            settingsMap = response.data.data;
          }

          // Ambil nomor WA dari pengaturan
          const phone = settingsMap.shop_phone;
          if (phone) {
            // Bersihkan format nomor: ubah "08" menjadi "628", hapus spasi/strip
            let cleanPhone = phone.replace(/[-+()\s]/g, "");
            if (cleanPhone.startsWith("0")) {
              cleanPhone = "62" + cleanPhone.substring(1);
            }
            setWaNumber(cleanPhone);
          }
        }
      } catch (error) {
        console.error("Gagal menarik nomor WhatsApp:", error);
      }
    };
    fetchSettings();
  }, []);

  // Jangan render tombol jika nomor WA belum diatur di panel admin
  if (!waNumber) return null;

  return (
    <a
      href={`https://wa.me/${waNumber}?text=Halo%20Admin%20Chester%20Collection,%20saya%20ingin%20bertanya...`}
      target="_blank"
      rel="noopener noreferrer"
      // Efek melayang di pojok kanan bawah
      className="fixed bottom-6 right-6 z-40 group animate-fade-in hover:scale-110 transition-transform duration-300"
      title="Hubungi Admin (WhatsApp)"
    >
      {/* Tooltip teks melayang */}
      <span className="absolute right-full mr-4 top-1/2 -translate-y-1/2 px-4 py-2 bg-white text-gray-800 text-sm font-bold rounded-xl shadow-lg border border-gray-100 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none whitespace-nowrap hidden sm:block">
        Butuh Bantuan?
      </span>
      
      {/* PERUBAHAN DESAIN ADA DI SINI */}
      {/* Latar belakang diubah menjadi putih (bg-white) dengan bayangan pink pudar */}
      <div className="bg-white p-3 rounded-full shadow-[0_8px_30px_rgba(236,72,153,0.25)] border border-pink-50 flex items-center justify-center">
        <img 
          src="/wa-icon.png" 
          alt="WhatsApp CS" 
          className="w-10 h-10 object-contain" 
          onError={(e) => {
            // Jika gambar tidak ditemukan, tampilkan teks WA sebagai fallback
            e.currentTarget.style.display = 'none';
            e.currentTarget.parentElement.innerHTML = '<span class="text-chester-pink font-bold text-lg px-2">WA</span>';
          }}
        />
      </div>
    </a>
  );
}