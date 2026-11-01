import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import api from "../api"; // Menggunakan file konfigurasi master API
import { getImageUrl } from "../utils/imageHelper";

// KOMPONEN SEO BARU UNTUK OPTIMASI BERANDA
import SEO from "../components/SEO";

const formatRupiah = (angka) => {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(angka);
};

// =======================================================================
// SUB-KOMPONEN BARU: PEMUAT GAMBAR CERDAS (SKELETON LOADER)
// =======================================================================
const ImageLayer = ({ src, alt, isActive, isHovered, stockStatus }) => {
  // State untuk melacak apakah gambar sudah 100% selesai diunduh oleh browser
  const [isLoaded, setIsLoaded] = useState(false);

  return (
    <>
      {/* 1. SKELETON: Kotak abu-abu berkedip tampil selama gambar belum loaded */}
      {!isLoaded && isActive && (
        <div className="absolute inset-0 bg-gray-200 animate-pulse z-0 flex items-center justify-center">
           <span className="text-[10px] text-gray-400 font-bold tracking-widest uppercase">Memuat</span>
        </div>
      )}

      {/* 2. GAMBAR ASLI: Disembunyikan (opacity-0) sampai isLoaded bernilai true */}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onLoad={() => setIsLoaded(true)}
        className={`absolute inset-0 w-full h-full object-cover transition-all duration-700 ease-in-out 
          ${isHovered ? "scale-105" : "scale-100"}
          ${isActive && isLoaded ? "opacity-100 z-10" : "opacity-0 z-0"} 
          ${stockStatus === "sold" ? "grayscale" : ""}
        `}
        onError={(e) => {
          e.currentTarget.onerror = null;
          e.currentTarget.src = "/placeholder.png";
          setIsLoaded(true); // Matikan skeleton jika gambar error/gagal
        }}
      />
    </>
  );
};

// =======================================================================
// KOMPONEN PRODUCT CARD (DENGAN SKELETON LOADER)
// =======================================================================
const ProductCard = ({ slug, images, name, price, original_price, status = "available" }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const cardRef = useRef(null);

  // Sensor Layar
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => setIsVisible(entry.isIntersecting),
      { threshold: 0.6 }
    );
    if (cardRef.current) observer.observe(cardRef.current);
    return () => {
      if (cardRef.current) observer.unobserve(cardRef.current);
    };
  }, []);

  // Logika Auto-Slide
  useEffect(() => {
    let timer;
    let startDelay;
    const isTouchDevice = window.matchMedia("(hover: none) and (pointer: coarse)").matches;
    const shouldSlide = images.length > 1 && ((!isTouchDevice && isHovered) || (isTouchDevice && isVisible));

    if (shouldSlide) {
      const randomOffset = Math.floor(Math.random() * 1000);
      startDelay = setTimeout(() => {
        timer = setInterval(() => {
          setCurrentIndex((prev) => (prev + 1) % images.length);
        }, 3000);
      }, randomOffset);
    } else {
      setCurrentIndex(0);
    }
    return () => {
      clearTimeout(startDelay);
      clearInterval(timer);
    };
  }, [isHovered, isVisible, images.length]);

  return (
    <Link
      to={`/product/${slug}`}
      className="group font-geova block cursor-pointer"
    >
      <div
        ref={cardRef}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className="aspect-[4/5] overflow-hidden mb-4 bg-gray-100 relative rounded-lg"
      >
        {/* REVISI: Memanggil ImageLayer untuk setiap gambar */}
        {images.map((imgSrc, idx) => (
          <ImageLayer 
            key={idx}
            src={imgSrc}
            alt={`${name} ${idx}`}
            isActive={idx === currentIndex}
            isHovered={isHovered}
            stockStatus={status}
          />
        ))}

        {images.length > 1 && (currentIndex > 0 || isHovered) && (
          <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-1.5 z-20 transition-opacity duration-300">
            {images.map((_, idx) => (
              <div
                key={idx}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  idx === currentIndex ? "w-4 bg-chester-pink" : "w-1.5 bg-white/70 shadow-sm"
                }`}
              />
            ))}
          </div>
        )}
      </div>

      <h3 className="text-sm font-medium text-chester-text group-hover:text-chester-pink transition mb-1 line-clamp-1">
        {name}
      </h3>

      <div className="flex flex-wrap items-center gap-2 mt-1">
        <p className="text-sm font-semibold text-chester-pink">
          {original_price > 0 ? formatRupiah(original_price) : formatRupiah(price)}
        </p>
        {original_price > 0 && (
          <p className="text-[11px] text-gray-400 line-through decoration-gray-300 font-medium">
            {formatRupiah(price)}
          </p>
        )}
      </div>
    </Link>
  );
};

const Hero = ({ slides }) => {
  const [currentSlide, setCurrentSlide] = useState(0);

  useEffect(() => {
    if (!slides || slides.length === 0) return;
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev === slides.length - 1 ? 0 : prev + 1));
    }, 5000);
    return () => clearInterval(timer);
  }, [slides]);

  if (!slides || slides.length === 0)
    return (
      <section className="w-full h-[400px] bg-gray-100 flex items-center justify-center">
        <p className="text-gray-400">Loading Banner...</p>
      </section>
    );

  return (
    <section className="relative w-full h-[400px] md:h-[600px] lg:h-[750px] overflow-hidden group">
      {slides.map((slide, index) => (
        <div
          key={index}
          className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${index === currentSlide ? "opacity-100 z-10" : "opacity-0 z-0"}`}
        >
          <img
            src={slide}
            alt={`Banner ${index + 1}`}
            loading={index === 0 ? "eager" : "lazy"} 
            className="w-full h-full object-cover object-center"
          />
        </div>
      ))}
    </section>
  );
};

const NewArrivals = () => {
  const [products, setProducts] = useState([]);

  useEffect(() => {
    const fetchLatestProducts = async () => {
      const cachedLatest = sessionStorage.getItem("chester_latest_arrivals");
      if (cachedLatest) {
        setProducts(JSON.parse(cachedLatest));
        return;
      }

      try {
        const res = await api.get(`/products`); 
        if (res.data.success) {
          const activeProducts = res.data.data.filter(
            (p) => p.status === "available",
          );
          const sortedLatest = activeProducts
            .sort((a, b) => b.id - a.id)
            .slice(0, 4);

          setProducts(sortedLatest);
          sessionStorage.setItem(
            "chester_latest_arrivals",
            JSON.stringify(sortedLatest),
          );
        }
      } catch (err) {
        console.error("Gagal load new arrivals:", err);
      }
    };
    fetchLatestProducts();
  }, []);

  return (
    <section className="py-16 font-geova">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between mb-10">
          <h2 className="text-2xl font-bold text-chester-text">
            Produk Terbaru
          </h2>
          <Link
            to="/products"
            className="text-sm text-gray-500 hover:text-chester-pink font-semibold transition underline"
          >
            Lihat Semua
          </Link>
        </div>

        {products.length === 0 ? (
          <div className="text-center py-10 text-gray-400">
            Belum ada produk aktif yang tersedia.
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
            {products.map((p) => {
              // 1. Masukkan gambar utama ke urutan pertama
              let imageList = [getImageUrl(p.primary_image)];
              
              // 2. PERBAIKAN LOGIKA PARSING GALERI YANG LEBIH CERDAS
              if (p.gallery) {
                try {
                  let parsedGallery;
                  
                  // Cek tipe datanya terlebih dahulu
                  if (Array.isArray(p.gallery)) {
                    // Jika driver database sudah merubahnya jadi Array, langsung gunakan
                    parsedGallery = p.gallery;
                  } else if (typeof p.gallery === 'string') {
                    // Jika masih berupa string teks, kita terjemahkan
                    parsedGallery = JSON.parse(p.gallery);
                  }

                  // Masukkan semua gambar galeri (yang tidak kosong) ke dalam imageList
                  if (Array.isArray(parsedGallery)) {
                    parsedGallery.forEach(img => {
                      if (img) imageList.push(getImageUrl(img)); 
                    });
                  }
                } catch(error) {
                  // Jika masih gagal, tampilkan pesan error di console browser
                  console.error("Gagal memproses galeri untuk produk:", p.name, error);
                }
              }

              // 3. RADAR DEBUGGING (Untuk melihat hasil akhirnya di Console Browser)
              console.log(`Radar Produk [${p.name}]: Punya ${imageList.length} gambar`, imageList);

              const price = p.has_variant === 1 ? Number(p.min_v_price) : Number(p.price);
              const original_price = p.has_variant === 1 ? Number(p.min_v_original_price) : Number(p.original_price);

              return (
                <ProductCard
                  key={p.id}
                  slug={p.slug}
                  images={imageList} // Lempar array gambar yang sudah aman ke komponen ProductCard
                  name={p.name}
                  price={price}
                  original_price={original_price}
                />
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};

const FeaturedCollection = ({ col1, col2 }) => {
  if (!col1 || !col2) return null;

  return (
    <section className="py-16 bg-chester-gray font-geova">
      <div className="container mx-auto px-4">
        <div className="grid md:grid-cols-2 gap-8">
          <div className="relative group overflow-hidden cursor-pointer aspect-square md:aspect-auto md:h-[500px] rounded-xl shadow-md">
            <img
              src={col1.image}
              alt={col1.title}
              loading="lazy" 
              className="w-full h-full object-cover group-hover:scale-105 transition duration-700"
            />
            <div className="absolute inset-0 bg-black/20 group-hover:bg-black/40 transition duration-500"></div>
            <div className="absolute inset-0 flex flex-col justify-center items-center text-white p-8 text-center">
              <h3 className="text-3xl font-bold mb-3 drop-shadow-md">
                {col1.title}
              </h3>
              <Link
                to={col1.linkUrl || "/products"}
                className="border-b-2 border-white pb-1 text-sm font-semibold hover:text-chester-pink hover:border-chester-pink transition mt-4 uppercase drop-shadow-md"
              >
                {col1.linkText}
              </Link>
            </div>
          </div>

          <div className="relative group overflow-hidden cursor-pointer aspect-square md:aspect-auto md:h-[500px] rounded-xl shadow-md">
            <img
              src={col2.image}
              alt={col2.title}
              loading="lazy" 
              className="w-full h-full object-cover group-hover:scale-105 transition duration-700"
            />
            <div className="absolute inset-0 bg-black/20 group-hover:bg-black/40 transition duration-500"></div>
            <div className="absolute inset-0 flex flex-col justify-center items-center text-white p-8 text-center">
              <h3 className="text-3xl font-bold mb-3 drop-shadow-md">
                {col2.title}
              </h3>
              <Link
                to={col2.linkUrl || "/products"}
                className="border-b-2 border-white pb-1 text-sm font-semibold hover:text-chester-pink hover:border-chester-pink transition mt-4 uppercase drop-shadow-md"
              >
                {col2.linkText}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default function Home() {
  const [homeData, setHomeData] = useState({
    heroSlides: [],
    feat1: null,
    feat2: null,
  });

  useEffect(() => {
    const fetchHomeConfig = async () => {
      const cachedConfig = sessionStorage.getItem("chester_home_config");
      if (cachedConfig) {
        setHomeData(JSON.parse(cachedConfig));
        return;
      }

      try {
        const res = await api.get(`/settings`);
        if (res.data.success) {
          let apiData = res.data.data;
          if (Array.isArray(apiData)) {
            const mapped = {};
            apiData.forEach((i) => (mapped[i.setting_key] = i.setting_value));
            apiData = mapped;
          }

          const parsedData = {
            heroSlides: apiData.hero_banners
              ? JSON.parse(apiData.hero_banners)
              : [],
            feat1: apiData.featured_collection_1
              ? JSON.parse(apiData.featured_collection_1)
              : null,
            feat2: apiData.featured_collection_2
              ? JSON.parse(apiData.featured_collection_2)
              : null,
          };

          setHomeData(parsedData);
          sessionStorage.setItem(
            "chester_home_config",
            JSON.stringify(parsedData),
          );
        }
      } catch (err) {
        console.error("Gagal menarik konfigurasi beranda:", err);
      }
    };
    fetchHomeConfig();
  }, []);

  return (
    <>
      <SEO 
        title="Beranda" 
        image={homeData.heroSlides && homeData.heroSlides.length > 0 ? homeData.heroSlides[0] : null}
      />
      
      <main className="animate-fade-in">
        <Hero slides={homeData.heroSlides} />
        <NewArrivals />
        <FeaturedCollection col1={homeData.feat1} col2={homeData.feat2} />
      </main>
    </>
  );
}