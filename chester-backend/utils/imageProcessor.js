const sharp = require("sharp");
const path = require("path");
const fs = require("fs");

/**
 * Mengompresi buffer gambar ke format WebP dengan batasan dimensi otomatis.
 * @param {Buffer} buffer - Buffer file dari multer.memoryStorage()
 * @param {Object} options
 * @param {string} options.subFolder - Subfolder di dalam /uploads (misal: "products" atau "profiles")
 * @param {string} options.prefix - Awalan nama file (misal: "prod-12", "gallery", "avatar-5")
 * @param {number} [options.maxWidth=1000] - Lebar maksimal dalam piksel
 * @param {number} [options.maxHeight=1000] - Tinggi maksimal dalam piksel
 * @param {number} [options.quality=78] - Kualitas WebP (1-100)
 */
async function processAndSaveImage(
  buffer,
  {
    subFolder = "products",
    prefix = "img",
    maxWidth = 1000,
    maxHeight = 1000,
    quality = 78,
  } = {},
) {
  const uploadsDir = path.resolve(__dirname, "..", "uploads", subFolder);
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  const filename = `${prefix}-${Date.now()}-${Math.round(Math.random() * 1000)}.webp`;
  const outputPath = path.join(uploadsDir, filename);

  const sharpInfo = await sharp(buffer)
    .rotate() // Otomatis benarkan orientasi EXIF foto dari HP
    .resize({
      width: maxWidth,
      height: maxHeight,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality, effort: 4 })
    .toFile(outputPath);

  return {
    filename,
    dbPath: `/uploads/${subFolder}/${filename}`,
    size: sharpInfo.size,
    width: sharpInfo.width,
    height: sharpInfo.height,
  };
}

module.exports = { processAndSaveImage };