import { useState, useEffect, useRef } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import {
  Plus,
  Minus,
  Share2,
  ChevronLeft,
  ChevronRight,
  Heart,
  CheckCircle,
  AlertCircle,
  Star,
  Edit,
  X,
} from "lucide-react";
import api from "../api";
import { getImageUrl } from "../utils/imageHelper";
import SEO from "../components/SEO";

const formatRupiah = (angka) => {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(angka);
};

const stripHtmlTags = (html) => {
  if (!html) return "";
  return html.replace(/<[^>]*>?/gm, "").substring(0, 160) + "...";
};

const getYouTubeEmbedUrl = (url) => {
  if (!url) return null;
  const ytRegex =
    /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/i;
  const match = url.match(ytRegex);
  if (match && match[1]) {
    return `https://www.youtube.com/embed/${match[1]}?autoplay=1&mute=1&loop=1&playlist=${match[1]}`;
  }
  return url;
};

// =======================================================================
// SUB-KOMPONEN BARU: PEMUAT GAMBAR CERDAS (SKELETON LOADER)
// =======================================================================
const ImageLayer = ({ src, alt, isActive, isHovered, stockStatus }) => {
  const [isLoaded, setIsLoaded] = useState(false);

  return (
    <>
      {/* SKELETON: Kotak abu-abu berkedip */}
      {!isLoaded && isActive && (
        <div className="absolute inset-0 bg-gray-200 animate-pulse z-0 flex items-center justify-center">
           <span className="text-[10px] text-gray-400 font-bold tracking-widest uppercase">Memuat</span>
        </div>
      )}

      {/* GAMBAR ASLI: Muncul perlahan saat sudah loaded */}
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
          setIsLoaded(true);
        }}
      />
    </>
  );
};

// =======================================================================
// SUB-KOMPONEN: KARTU PRODUK TERKAIT DENGAN AUTO-SLIDE
// =======================================================================
const RelatedProductCard = ({ product }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const cardRef = useRef(null);

  const images = [getImageUrl(product.primary_image)];
  if (product.gallery) {
    try {
      let parsedGallery;
      if (Array.isArray(product.gallery)) {
        parsedGallery = product.gallery;
      } else if (typeof product.gallery === "string") {
        parsedGallery = JSON.parse(product.gallery);
      }
      if (Array.isArray(parsedGallery)) {
        parsedGallery.forEach((img) => {
          if (img) images.push(getImageUrl(img));
        });
      }
    } catch (error) {
      console.error("Gagal memproses galeri terkait:", error);
    }
  }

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

  const currentPrice = product.has_variant === 1 ? Number(product.min_v_price || 0) : Number(product.price || 0);
  const currentOriginalPrice = product.has_variant === 1 ? Number(product.min_v_original_price || 0) : Number(product.original_price || 0);

  return (
    <Link
      to={`/product/${product.slug}`}
      className="group font-geova block cursor-pointer"
    >
      <div
        ref={cardRef}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className="aspect-[4/5] overflow-hidden mb-4 bg-gray-100 relative rounded-lg"
      >
        {/* Menggunakan ImageLayer untuk menangani skeleton loading & auto-slide */}
        {images.map((imgSrc, idx) => (
          <ImageLayer
            key={idx}
            src={imgSrc}
            alt={`${product.name} ${idx}`}
            isActive={idx === currentIndex}
            isHovered={isHovered}
            stockStatus={product.status}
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

        {product.status === "sold" && (
          <span className="absolute top-2 left-2 bg-gray-900 text-white text-[10px] font-bold uppercase tracking-wider px-2 py-1 shadow-sm z-30 rounded">
            Sold Out
          </span>
        )}
      </div>

      <h3 className="text-sm font-medium text-chester-text group-hover:text-chester-pink transition mb-1 line-clamp-1">
        {product.name}
      </h3>

      <div className="flex flex-wrap items-center gap-2 mt-1">
        <p className="text-sm font-semibold text-chester-pink">
          {currentOriginalPrice > 0 ? formatRupiah(currentOriginalPrice) : formatRupiah(currentPrice)}
        </p>
        {currentOriginalPrice > 0 && (
          <p className="text-[11px] text-gray-400 line-through decoration-gray-300 font-medium">
            {formatRupiah(currentPrice)}
          </p>
        )}
      </div>
    </Link>
  );
};

// =======================================================================
// KOMPONEN UTAMA (PRODUCT PAGE)
// =======================================================================
export default function ProductPage() {
  const { slug } = useParams();
  const navigate = useNavigate();

  const [reviews, setReviews] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [reviewSummary, setReviewSummary] = useState({ averageRating: 0, totalReviews: 0 });

  const [product, setProduct] = useState(null);
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedOptions, setSelectedOptions] = useState({});
  const [selectedVariant, setSelectedVariant] = useState(null);
  
  const [quantity, setQuantity] = useState(1);
  const [currentImgIndex, setCurrentImgIndex] = useState(0);
  
  // STATE BARU: Deteksi loading untuk gambar utama produk
  const [isMainImageLoaded, setIsMainImageLoaded] = useState(false);
  
  const [zoomStyle, setZoomStyle] = useState({ transformOrigin: "center", transform: "scale(1)" });
  const [isWishlisted, setIsWishlisted] = useState(false);
  const [customAlert, setCustomAlert] = useState({ show: false, message: "", type: "success" });

  const [editModal, setEditModal] = useState({
    isOpen: false, reviewId: null, rating: 5, comment: "", isSubmitting: false,
  });

  const customerUser = JSON.parse(
    localStorage.getItem("customerUser") || sessionStorage.getItem("customerUser"),
  );

  // Setiap kali index gambar berganti, reset status loading gambar utama
  useEffect(() => {
    setIsMainImageLoaded(false);
  }, [currentImgIndex]);

  useEffect(() => {
    fetchProductDetails();
  }, [slug]);

  const fetchProductReviews = async (productId, page = 1) => {
    try {
      const res = await api.get(`/products/${productId}/reviews?page=${page}&limit=5`);
      if (res.data.success) {
        setReviews(res.data.data);
        if (res.data.pagination) {
          setCurrentPage(res.data.pagination.current_page);
          setTotalPages(res.data.pagination.total_pages);
        }
        if (res.data.summary) {
          setReviewSummary({
            averageRating: res.data.summary.averageRating,
            totalReviews: res.data.summary.totalReviews,
          });
        }
      }
    } catch (error) {
      console.error("Gagal memuat ulasan produk.");
    }
  };

  const showAlert = (message, type = "success") => {
    setCustomAlert({ show: true, message, type });
    setTimeout(() => setCustomAlert({ show: false, message: "", type: "success" }), 3000);
  };

  const fetchProductDetails = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/products/${slug}`);
      if (res.data.success) {
        const prodData = res.data.data;

        let collectedImages = prodData.images && prodData.images.length > 0
            ? prodData.images.map((img) => getImageUrl(img.image_url))
            : [];

        if (prodData.variants && prodData.variants.length > 0) {
          prodData.variants.forEach((v) => {
            const vImg = v.image_url || v.image;
            if (vImg) {
              collectedImages.push(getImageUrl(vImg));
            }
          });
        }

        collectedImages = [...new Set(collectedImages)];
        if (collectedImages.length === 0) collectedImages = ["/placeholder.png"];

        let parsedVariantTypes = [];
        if (prodData.variant_types_json) {
          try {
            parsedVariantTypes = typeof prodData.variant_types_json === "string"
                ? JSON.parse(prodData.variant_types_json)
                : prodData.variant_types_json;
          } catch (e) {
            console.error(e);
          }
        }

        setProduct({
          ...prodData,
          displayImages: collectedImages,
          parsedVariantTypes,
        });

        setCurrentImgIndex(0);

        if (prodData.variants && prodData.variants.length > 0) {
          const firstVariant = prodData.variants[0];
          setSelectedVariant(firstVariant);

          if (parsedVariantTypes.length > 0) {
            const firstVariantKeys = firstVariant.variant_key.split("-");
            const initialOptions = {};
            parsedVariantTypes.forEach((vt, idx) => {
              initialOptions[vt.name] = firstVariantKeys[idx] || vt.options[0];
            });
            setSelectedOptions(initialOptions);
          }
        }

        fetchRelatedProducts(prodData.category_id, prodData.id);
        if (customerUser) checkWishlistStatus(prodData.id);
        fetchProductReviews(prodData.id, 1);
      }
    } catch (error) {
      console.error("Gagal memuat produk:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchRelatedProducts = async (categoryId, currentProductId) => {
    try {
      const res = await api.get(`/products?status=available`);
      if (res.data.success) {
        let filtered = res.data.data.filter((p) => p.id !== currentProductId);
        if (categoryId) {
          const sameCat = filtered.filter((p) => p.category_id === categoryId);
          if (sameCat.length > 0) filtered = sameCat;
        }
        setRelatedProducts(filtered.slice(0, 4));
      }
    } catch (error) {
      console.error("Gagal memuat produk terkait.");
    }
  };

  const checkWishlistStatus = async (currentProductId) => {
    try {
      const res = await api.get(`/users/${customerUser.id}/wishlists`);
      if (res.data.success) {
        const isExist = res.data.data.some((w) => w.product_id === currentProductId);
        setIsWishlisted(isExist);
      }
    } catch (error) {
      console.error("Gagal mengecek status wishlist");
    }
  };

  const toggleWishlist = async () => {
    if (!customerUser) {
      showAlert("Silakan login untuk menyimpan produk ke Wishlist.", "error");
      setTimeout(() => navigate("/login"), 2000);
      return;
    }
    try {
      if (isWishlisted) {
        navigate("/wishlist");
      } else {
        const res = await api.post(`/wishlists`, {
          user_id: customerUser.id,
          product_id: product.id,
        });
        if (res.data.success) {
          setIsWishlisted(true);
          showAlert("Produk ditambahkan ke Wishlist!", "success");
        }
      }
    } catch (error) {
      showAlert(error.response?.data?.message || "Gagal mengubah status Wishlist.", "error");
    }
  };

  const updateQuantity = (type) => {
    if (type === "plus") setQuantity((prev) => prev + 1);
    else setQuantity((prev) => (prev > 1 ? prev - 1 : 1));
  };

  const handleOptionSelect = (typeName, optionValue) => {
    const newOptions = { ...selectedOptions, [typeName]: optionValue };
    setSelectedOptions(newOptions);

    if (product.parsedVariantTypes && product.variants) {
      const expectedKey = product.parsedVariantTypes.map((vt) => newOptions[vt.name]).join("-");
      const matchedVariant = product.variants.find((v) => v.variant_key === expectedKey);

      if (matchedVariant) {
        setSelectedVariant(matchedVariant);
        
        const variantRawImage = matchedVariant.image_url || matchedVariant.image;
        if (variantRawImage) {
          const absoluteImg = getImageUrl(variantRawImage);
          const foundIndex = product.displayImages.findIndex(img => img === absoluteImg);
          
          if (foundIndex !== -1) {
            setCurrentImgIndex(foundIndex);
          }
        }
      } else {
        setSelectedVariant(null);
      }
    }
  };

  const handleAddToCart = async () => {
    if (!customerUser) {
      showAlert("Silakan login untuk menambahkan ke keranjang.", "error");
      setTimeout(() => navigate("/login"), 2000);
      return;
    }
    if (product.has_variant === 1 && !selectedVariant) {
      showAlert("Pilihan variasi ini tidak tersedia atau kehabisan stok.", "error");
      return;
    }

    try {
      const payload = {
        user_id: customerUser.id,
        product_id: product.id,
        variant_id: selectedVariant ? selectedVariant.id : null,
        quantity: quantity,
      };

      const res = await api.post(`/carts`, payload);
      if (res.data.success) {
        showAlert("Berhasil ditambahkan ke keranjang!", "success");
        window.dispatchEvent(new Event("cartUpdated"));

        try {
          if (window.fbq) {
            const trackPrice = selectedVariant ? Number(selectedVariant.price || 0) : Number(product.price || 0);
            window.fbq("track", "AddToCart", {
              content_name: product.name,
              content_ids: [product.id],
              content_type: "product",
              value: trackPrice * quantity,
              currency: "IDR",
            });
          }
        } catch (fbqError) {
          console.error("Meta Pixel Error (AddToCart):", fbqError);
        }
      }
    } catch (error) {
      console.error("Gagal tambah keranjang:", error);
      showAlert("Terjadi kesalahan saat menambah ke keranjang.", "error");
    }
  };

  const handleBuyNow = async () => {
    if (!customerUser) {
      showAlert("Silakan login untuk memproses pesanan.", "error");
      setTimeout(() => navigate("/login"), 2000);
      return;
    }
    if (product.has_variant === 1 && !selectedVariant) {
      showAlert("Pilihan variasi ini tidak tersedia atau kehabisan stok.", "error");
      return;
    }

    try {
      const payload = {
        user_id: customerUser.id,
        product_id: product.id,
        variant_id: selectedVariant ? selectedVariant.id : null,
        quantity: quantity,
      };

      const res = await api.post(`/carts`, payload);
      try {
        if (window.fbq) {
          const trackPrice = selectedVariant ? Number(selectedVariant.price || 0) : Number(product.price || 0);
          window.fbq("track", "AddToCart", {
            content_name: product.name,
            content_ids: [product.id],
            content_type: "product",
            value: trackPrice * quantity,
            currency: "IDR",
          });
        }
      } catch (fbqError) {
        console.error("Meta Pixel Error (AddToCart):", fbqError);
      }

      if (res.data.success) {
        window.dispatchEvent(new Event("cartUpdated"));
        navigate("/checkout");
      }
    } catch (error) {
      console.error("Gagal Beli Sekarang:", error);
      showAlert("Terjadi kesalahan saat memproses Beli Sekarang.", "error");
    }
  };

  const handleShare = async () => {
    if (!product) return;
    const shareData = {
      title: product.name,
      text: `Cek produk keren ini: ${product.name}`,
      url: window.location.href,
    };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(window.location.href);
        showAlert("Link produk berhasil disalin!", "success");
      }
    } catch (err) {
      if (err.name !== "AbortError") console.error("Terjadi kesalahan:", err);
    }
  };

  const handleOpenEditModal = (rev) => {
    setEditModal({
      isOpen: true, reviewId: rev.id, rating: rev.rating, comment: rev.comment || "", isSubmitting: false,
    });
  };

  const handleSubmitEditReview = async (e) => {
    e.preventDefault();
    try {
      setEditModal((prev) => ({ ...prev, isSubmitting: true }));
      const res = await api.put(`/reviews/${editModal.reviewId}`, {
        rating: editModal.rating,
        comment: editModal.comment,
      });

      if (res.data.success) {
        showAlert("Ulasan Anda berhasil diperbarui!", "success");
        setReviews(
          reviews.map((r) =>
            r.id === editModal.reviewId ? { ...r, rating: editModal.rating, comment: editModal.comment } : r,
          ),
        );
        setEditModal((prev) => ({ ...prev, isOpen: false }));
        fetchProductReviews(product.id, currentPage);
      }
    } catch (error) {
      showAlert(error.response?.data?.message || "Gagal memperbarui ulasan.", "error");
    } finally {
      setEditModal((prev) => ({ ...prev, isSubmitting: false }));
    }
  };

  const nextImage = () => {
    setCurrentImgIndex((prev) => (prev + 1) % product.displayImages.length);
  };
  const prevImage = () => {
    setCurrentImgIndex((prev) => (prev - 1 + product.displayImages.length) % product.displayImages.length);
  };
  const handleThumbnailClick = (index) => {
    setCurrentImgIndex(index);
  };

  const handleMouseMove = (e) => {
    if (window.innerWidth < 768) return;
    const { left, top, width, height } = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - left) / width) * 100;
    const y = ((e.clientY - top) / height) * 100;
    setZoomStyle({ transformOrigin: `${x}% ${y}%`, transform: "scale(2)" });
  };
  const handleMouseLeave = () => setZoomStyle({ transformOrigin: "center", transform: "scale(1)" });

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-gray-200 border-t-chester-pink"></div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <h2 className="text-2xl font-bold">Produk Tidak Ditemukan</h2>
        <Link to="/products" className="text-chester-pink underline">
          Kembali Belanja
        </Link>
      </div>
    );
  }

  const currentPrice = selectedVariant ? Number(selectedVariant.price || 0) : Number(product.price || 0);
  const currentOriginalPrice = selectedVariant ? Number(selectedVariant.original_price || 0) : Number(product.original_price || 0);
  const cleanDescriptionForSEO = product.seo_description ? product.seo_description : stripHtmlTags(product.description);

  return (
    <>
      <SEO 
        title={product.seo_title || product.name} 
        description={cleanDescriptionForSEO}
        keywords={product.seo_keywords}
        image={product.displayImages[0]}
        url={`/product/${product.slug}`}
      />
      
      <div className="bg-white min-h-screen font-geova relative">
        {customAlert.show && (
          <div className="fixed top-6 right-6 z-50 animate-bounce">
            <div
              className={`flex items-center gap-3 px-5 py-3.5 rounded-xl shadow-xl border text-sm font-semibold text-white ${customAlert.type === "success" ? "bg-emerald-500 border-emerald-400" : "bg-rose-500 border-rose-400"}`}
            >
              {customAlert.type === "success" ? <CheckCircle size={20} /> : <AlertCircle size={20} />}
              <span>{customAlert.message}</span>
            </div>
          </div>
        )}

        <div className="container mx-auto px-4 py-8 max-w-6xl">
          <nav className="text-xs text-gray-500 mb-8 flex gap-2">
            <Link to="/" className="hover:text-chester-pink">Beranda</Link> /
            <Link to="/products" className="hover:text-chester-pink">Katalog</Link> /
            <span className="text-chester-text font-medium truncate w-32 md:w-auto">{product.name}</span>
          </nav>

          <div className="flex flex-col md:flex-row gap-10 lg:gap-16 items-start">
            <div className="w-full md:w-1/2 flex flex-col gap-4">
              
              {/* WADAH GAMBAR UTAMA DENGAN SKELETON LOADING */}
              <div
                className="relative w-full aspect-[3/4] bg-gray-50 overflow-hidden cursor-crosshair group rounded-lg"
                onMouseMove={handleMouseMove}
                onMouseLeave={handleMouseLeave}
              >
                {!isMainImageLoaded && (
                  <div className="absolute inset-0 bg-gray-200 animate-pulse flex items-center justify-center z-0">
                    <span className="text-sm text-gray-400 font-bold uppercase tracking-widest">Memuat Gambar</span>
                  </div>
                )}
                
                <img
                  src={product.displayImages[currentImgIndex]}
                  alt={`${product.name} Main`}
                  fetchpriority="high"
                  onLoad={() => setIsMainImageLoaded(true)}
                  className={`w-full h-full object-cover transition-opacity duration-300 ease-out z-10 relative ${
                    isMainImageLoaded ? "opacity-100" : "opacity-0"
                  }`}
                  style={zoomStyle}
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = "/placeholder.png";
                    setIsMainImageLoaded(true);
                  }}
                />

                <button
                  onClick={(e) => { e.preventDefault(); e.stopPropagation(); prevImage(); }}
                  className="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 bg-white/80 hover:bg-white text-chester-text flex items-center justify-center opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity rounded-full shadow z-20"
                >
                  <ChevronLeft size={20} />
                </button>
                <button
                  onClick={(e) => { e.preventDefault(); e.stopPropagation(); nextImage(); }}
                  className="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 bg-white/80 hover:bg-white text-chester-text flex items-center justify-center opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity rounded-full shadow z-20"
                >
                  <ChevronRight size={20} />
                </button>
              </div>

              <div className="flex gap-4 overflow-x-auto pb-2 hide-scrollbar">
                {product.displayImages.map((img, index) => (
                  <button
                    key={index}
                    onClick={() => handleThumbnailClick(index)}
                    className={`w-20 lg:w-24 aspect-[3/4] flex-shrink-0 bg-gray-50 border-2 rounded transition-all ${
                      currentImgIndex === index ? "border-chester-pink" : "border-transparent hover:border-gray-200"
                    }`}
                  >
                    <img
                      src={img}
                      alt={`Thumbnail ${index + 1}`}
                      loading="lazy"
                      className="w-full h-full object-cover rounded-sm"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = "/placeholder.png";
                      }}
                    />
                  </button>
                ))}
              </div>

              {product.video_url && (
                <div className="mt-4 border border-gray-100 p-2 rounded-xl bg-gray-50">
                  <div className="w-full aspect-video rounded-lg overflow-hidden shadow-sm bg-gray-900">
                    <iframe
                      width="100%"
                      height="100%"
                      src={getYouTubeEmbedUrl(product.video_url)}
                      title="Product Video"
                      frameBorder="0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    ></iframe>
                  </div>
                </div>
              )}
            </div>

            <div className="w-full md:w-1/2 pt-2">
              <h1 className="text-3xl lg:text-4xl font-bold text-chester-text mb-4 leading-tight">
                {product.name}
              </h1>

              <div className="flex items-end gap-3 mb-8">
                <p className="text-2xl text-chester-pink font-medium">
                  {currentOriginalPrice > 0 ? formatRupiah(currentOriginalPrice) : formatRupiah(currentPrice)}
                </p>

                {currentOriginalPrice > 0 && (
                  <p className="text-lg text-gray-400 line-through decoration-gray-300 font-medium pb-0.5">
                    {formatRupiah(currentPrice)}
                  </p>
                )}
              </div>

              {product.has_variant === 1 && product.parsedVariantTypes && product.parsedVariantTypes.length > 0 && (
                <div className="mb-8 flex flex-col gap-5">
                  {product.parsedVariantTypes.map((vt, idx) => (
                    <div key={idx}>
                      <p className="text-sm font-bold text-chester-text uppercase tracking-wider mb-3">
                        {vt.name}: <span className="font-normal text-gray-500">{selectedOptions[vt.name]}</span>
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {vt.options.map((opt, optIdx) => {
                          const isSelected = selectedOptions[vt.name] === opt;
                          return (
                            <button
                              key={optIdx}
                              onClick={() => handleOptionSelect(vt.name, opt)}
                              className={`px-4 py-2 text-sm font-bold border rounded transition ${isSelected ? "border-chester-text bg-chester-text text-white shadow-sm" : "border-gray-200 text-chester-text hover:border-gray-400"}`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                  
                  {!selectedVariant && (
                    <p className="text-sm font-semibold text-rose-500 mt-2 flex items-center gap-1.5">
                      <AlertCircle size={16} /> Kombinasi variasi ini sedang tidak tersedia.
                    </p>
                  )}
                </div>
              )}

              <div className="flex flex-col gap-4 mb-10">
                <div className="flex items-center border border-gray-300 w-full md:w-32 h-14 md:h-12 rounded-lg">
                  <button
                    onClick={() => updateQuantity("minus")}
                    className="w-12 md:w-10 h-full flex justify-center items-center text-gray-500 hover:text-chester-text"
                  >
                    <Minus size={16} />
                  </button>
                  <span className="flex-1 text-center font-bold text-sm">
                    {quantity}
                  </span>
                  <button
                    onClick={() => updateQuantity("plus")}
                    className="w-12 md:w-10 h-full flex justify-center items-center text-gray-500 hover:text-chester-text"
                  >
                    <Plus size={16} />
                  </button>
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={handleAddToCart}
                    className="flex-1 bg-chester-pink text-white h-14 rounded-lg font-bold text-sm uppercase tracking-widest hover:bg-pink-600 transition shadow-sm"
                  >
                    Tambah ke Keranjang
                  </button>

                  <button
                    onClick={toggleWishlist}
                    className={`w-14 h-14 flex items-center justify-center border-2 rounded-lg transition-colors ${isWishlisted ? "border-chester-pink bg-pink-50 text-chester-pink" : "border-gray-200 text-gray-400 hover:border-chester-pink hover:text-chester-pink"}`}
                    title="Simpan ke Wishlist"
                  >
                    <Heart size={20} fill={isWishlisted ? "currentColor" : "none"} />
                  </button>
                </div>

                <button
                  onClick={handleBuyNow}
                  className="w-full bg-white text-chester-text border-2 border-chester-text h-14 rounded-lg font-bold text-sm uppercase tracking-widest hover:bg-gray-50 transition shadow-sm"
                >
                  Beli Sekarang
                </button>
              </div>

              <div className="pt-8 border-t border-gray-100">
                <div className="mb-6">
                  <h3 className="text-sm font-bold text-chester-text uppercase tracking-wider mb-3">Deskripsi Produk</h3>
                  <div
                    className="text-sm text-gray-600 leading-relaxed [&_ul]:!list-disc [&_ul]:!pl-5 [&_ol]:!list-disc [&_ol]:!pl-5 [&_li]:!mb-2 [&_li]:!ml-4"
                    dangerouslySetInnerHTML={{
                      __html: product.description || "Tidak ada deskripsi.",
                    }}
                  />
                </div>
              </div>

              <div
                onClick={handleShare}
                className="mt-8 pt-6 border-t border-gray-100 flex items-center gap-2 text-sm text-gray-500 cursor-pointer hover:text-chester-pink transition w-fit"
              >
                <Share2 size={16} />
                <span className="underline font-medium">Bagikan Produk Ini</span>
              </div>
            </div>
          </div>

          <div className="mt-16 pt-10 border-t border-gray-100">
            <h3 className="text-xl font-bold text-chester-text mb-6">
              Ulasan Pelanggan ({reviewSummary.totalReviews})
            </h3>
            {reviews.length === 0 ? (
              <div className="bg-gray-50 rounded-xl p-8 text-center text-gray-500 text-sm">
                Belum ada ulasan untuk produk ini. Jadilah yang pertama memberikan penilaian setelah membeli!
              </div>
            ) : (
              <div className="flex flex-col gap-6">
                <div className="flex items-center gap-4 bg-pink-50/50 p-4 rounded-xl border border-pink-100 w-max mb-2">
                  <div className="text-3xl font-black text-chester-pink">
                    {Number(reviewSummary.averageRating).toFixed(1)}
                  </div>
                  <div>
                    <div className="flex text-yellow-400 mb-1">
                      {[...Array(5)].map((_, i) => (
                        <Star key={i} size={16} fill={i < Math.round(reviewSummary.averageRating) ? "currentColor" : "none"} />
                      ))}
                    </div>
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">Dari {reviewSummary.totalReviews} Penilaian</p>
                  </div>
                </div>

                <div className="divide-y divide-gray-100">
                  {reviews.map((rev) => (
                    <div key={rev.id} className="py-6 first:pt-0 group relative">
                      {customerUser && customerUser.id === rev.user_id && (
                        <button
                          onClick={() => handleOpenEditModal(rev)}
                          className="absolute top-6 right-0 flex items-center gap-1.5 text-xs font-bold text-gray-400 hover:text-chester-pink transition-colors bg-white px-2 py-1 rounded border border-gray-200 hover:border-chester-pink shadow-sm opacity-100 md:opacity-0 md:group-hover:opacity-100"
                        >
                          <Edit size={14} /> Edit
                        </button>
                      )}
                      <div className="flex justify-between items-start mb-2">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-gray-200 rounded-full flex items-center justify-center font-bold text-gray-500 overflow-hidden">
                            {rev.avatar ? (
                              <img
                                src={getImageUrl(rev.avatar)}
                                alt="Avatar"
                                loading="lazy"
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                  e.currentTarget.onerror = null;
                                  e.currentTarget.style.display = "none";
                                }}
                              />
                            ) : (
                              rev.customer_name?.charAt(0) || "U"
                            )}
                          </div>
                          <div>
                            <p className="text-sm font-bold text-gray-800">{rev.customer_name || "Pengguna"}</p>
                            <div className="flex items-center gap-2 mt-0.5">
                              <div className="flex text-yellow-400">
                                {[...Array(5)].map((_, i) => (
                                  <Star key={i} size={12} fill={i < rev.rating ? "currentColor" : "none"} strokeWidth={2} />
                                ))}
                              </div>
                              <span className="text-[10px] text-gray-400">
                                {new Date(rev.created_at).toLocaleDateString("id-ID", { year: "numeric", month: "long", day: "numeric" })}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                      {rev.variant_name && (
                        <p className="text-[11px] text-gray-500 font-medium mb-3 mt-2 bg-gray-50 inline-block px-2 py-1 rounded">
                          Varian: {rev.variant_name}
                        </p>
                      )}
                      <p className="text-sm text-gray-700 leading-relaxed mt-2 pr-16 md:pr-0">
                        {rev.comment ? rev.comment : <span className="italic text-gray-400">Pengguna tidak meninggalkan teks ulasan.</span>}
                      </p>
                      {rev.admin_reply && (
                        <div className="mt-4 bg-gray-50 p-4 rounded-xl border-l-4 border-l-chester-pink">
                          <p className="text-xs font-bold text-chester-pink mb-1 flex items-center gap-1">
                            <CheckCircle size={12} /> Balasan Admin :
                          </p>
                          <p className="text-sm text-gray-600 leading-relaxed">{rev.admin_reply}</p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {totalPages > 1 && (
                  <div className="flex justify-center items-center gap-4 mt-4 pt-6 border-t border-gray-100">
                    <button
                      onClick={() => fetchProductReviews(product.id, currentPage - 1)}
                      disabled={currentPage === 1}
                      className="flex items-center justify-center p-2 rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-100 hover:text-chester-pink transition disabled:opacity-40 disabled:cursor-not-allowed shadow-sm"
                    >
                      <ChevronLeft size={20} />
                    </button>
                    <span className="text-sm font-bold text-gray-600 bg-gray-50 px-4 py-2 rounded-lg border border-gray-100">
                      Halaman {currentPage} dari {totalPages}
                    </span>
                    <button
                      onClick={() => fetchProductReviews(product.id, currentPage + 1)}
                      disabled={currentPage === totalPages}
                      className="flex items-center justify-center p-2 rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-100 hover:text-chester-pink transition disabled:opacity-40 disabled:cursor-not-allowed shadow-sm"
                    >
                      <ChevronRight size={20} />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {relatedProducts.length > 0 && (
            <div className="mt-16 pt-10 border-t border-gray-100">
              <div className="flex justify-between items-end mb-10">
                <h2 className="text-2xl lg:text-3xl font-bold text-chester-text">
                  Produk Terkait
                </h2>
                <Link
                  to="/products"
                  className="text-sm font-semibold text-gray-500 hover:text-chester-pink underline hidden sm:block"
                >
                  Lihat Semua
                </Link>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
                {relatedProducts.map((rel) => (
                  <RelatedProductCard key={rel.id} product={rel} />
                ))}
              </div>
              <Link
                to="/products"
                className="sm:hidden block mt-8 text-center text-sm font-bold text-chester-text border border-chester-text py-3 rounded-lg uppercase tracking-widest"
              >
                Lihat Semua Produk
              </Link>
            </div>
          )}
        </div>

        {editModal.isOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200">
              <div className="flex justify-between items-center p-5 border-b border-gray-100 bg-gray-50">
                <h3 className="font-bold text-gray-800">Edit Ulasan Saya</h3>
                <button onClick={() => setEditModal({ ...editModal, isOpen: false })} className="text-gray-400 hover:text-gray-600 transition-colors">
                  <X size={20} />
                </button>
              </div>
              <form onSubmit={handleSubmitEditReview} className="p-6">
                <div className="mb-5 text-center">
                  <label className="block text-sm font-bold text-gray-700 mb-3">Berapa bintang untuk produk ini?</label>
                  <div className="flex justify-center gap-2 text-gray-300">
                    {[1, 2, 3, 4, 5].map((starValue) => (
                      <button
                        type="button"
                        key={starValue}
                        onClick={() => setEditModal({ ...editModal, rating: starValue })}
                        className="hover:scale-110 transition-transform focus:outline-none"
                      >
                        <Star size={32} fill={starValue <= editModal.rating ? "#facc15" : "none"} color={starValue <= editModal.rating ? "#facc15" : "currentColor"} />
                      </button>
                    ))}
                  </div>
                </div>
                <div className="mb-6">
                  <label className="block text-sm font-bold text-gray-700 mb-2">Ceritakan pengalaman Anda</label>
                  <textarea
                    required
                    rows={4}
                    value={editModal.comment}
                    onChange={(e) => setEditModal({ ...editModal, comment: e.target.value })}
                    placeholder="Bagaimana kualitas bahan, jahitan, atau sablonnya?"
                    className="w-full p-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-chester-pink focus:ring-1 focus:ring-chester-pink transition-colors"
                  ></textarea>
                </div>
                <div className="flex justify-end gap-3">
                  <button type="button" onClick={() => setEditModal({ ...editModal, isOpen: false })} className="px-5 py-2.5 text-sm font-bold text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors">
                    Batal
                  </button>
                  <button type="submit" disabled={editModal.isSubmitting} className="px-5 py-2.5 text-sm font-bold text-white bg-chester-pink rounded-lg hover:bg-pink-600 transition-colors disabled:opacity-50 flex items-center gap-2">
                    {editModal.isSubmitting ? <span className="animate-pulse">Menyimpan...</span> : "Simpan Perubahan"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </>
  );
}