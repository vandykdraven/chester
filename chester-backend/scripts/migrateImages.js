const fs = require("fs");
const path = require("path");
const sharp = require("sharp");
const mysql = require("mysql2/promise");
require("dotenv").config({ path: path.resolve(__dirname, "..", ".env") });

const UPLOADS_ROOT = path.resolve(__dirname, "..", "uploads");
const IS_DRY_RUN = process.argv.includes("--dry-run");
const DELETE_ORIGINALS = process.argv.includes("--delete-originals");

// Pola ekstensi yang akan dikonversi
const IMAGE_REGEX = /\.(png|jpe?g)$/i;

/**
 * Memindai seluruh file di dalam folder uploads/ beserta subfoldernya (recursive scan)
 */
function scanImageFiles(dir, results = []) {
  if (!fs.existsSync(dir)) return results;

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      scanImageFiles(fullPath, results);
    } else if (entry.isFile() && IMAGE_REGEX.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

function formatMB(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function runMigration() {
  console.log("====================================================");
  console.log("🚀 MIGRASI MASSAL GAMBAR LAMA KE WEBP");
  console.log(
    `Mode: ${IS_DRY_RUN ? "DRY-RUN (Simulasi, tidak mengubah data)" : "EKSEKUSI NYATA"}`,
  );
  console.log(
    `Hapus file asli (.png/.jpg): ${DELETE_ORIGINALS ? "YA" : "TIDAK (Aman)"}`,
  );
  console.log("====================================================\n");

  const imageFiles = scanImageFiles(UPLOADS_ROOT);
  if (imageFiles.length === 0) {
    console.log("✅ Tidak ditemukan file .png / .jpg di folder uploads/.");
    return;
  }

  console.log(`📂 Ditemukan ${imageFiles.length} file gambar lama.\n`);

  let db = null;
  if (!IS_DRY_RUN) {
    db = await mysql.createPool({
      host: process.env.DB_HOST,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_DATABASE,
      waitForConnections: true,
      connectionLimit: 5,
    });
  }

  let totalOldBytes = 0;
  let totalNewBytes = 0;
  let convertedCount = 0;
  let skippedCount = 0;
  let deletedCount = 0;
  let errorCount = 0;

  try {
    for (const oldFullPath of imageFiles) {
      const relativePath = path
        .relative(UPLOADS_ROOT, oldFullPath)
        .split(path.sep)
        .join("/");

      const newFullPath = oldFullPath.replace(IMAGE_REGEX, ".webp");
      const newRelativePath = relativePath.replace(IMAGE_REGEX, ".webp");

      // Cocok untuk "/uploads/...", "uploads/...", maupun "https://domain/uploads/..."
      const oldMatchPath = `uploads/${relativePath}`;
      const newMatchPath = `uploads/${newRelativePath}`;
      const newFilename = path.basename(newFullPath);

      const oldStat = fs.statSync(oldFullPath);
      totalOldBytes += oldStat.size;

      // Avatar cukup 400px, produk/galeri/banner dibatasi 1600px agar tetap tajam
      const isProfile = relativePath.startsWith("profiles/");
      const maxDim = isProfile ? 400 : 1600;

      if (IS_DRY_RUN) {
        console.log(
          `[SIMULASI] ${oldMatchPath} (${(oldStat.size / 1024).toFixed(0)} KB) -> ${newMatchPath} (maks ${maxDim}px)`,
        );
        continue;
      }

      try {
        let newSize = 0;

        if (fs.existsSync(newFullPath)) {
          // File WebP sudah pernah dibuat pada eksekusi sebelumnya
          newSize = fs.statSync(newFullPath).size;
          skippedCount++;
        } else {
          const sharpInfo = await sharp(oldFullPath)
            .rotate()
            .resize({
              width: maxDim,
              height: maxDim,
              fit: "inside",
              withoutEnlargement: true,
            })
            .webp({ quality: 78, effort: 4 })
            .toFile(newFullPath);

          newSize = sharpInfo.size;
          convertedCount++;
        }

        totalNewBytes += newSize;

        // Perbarui referensi path di seluruh tabel database terkait
        const likePattern = `%${oldMatchPath}%`;

        await db.query(
          `UPDATE gallery_media
           SET filename = ?, file_path = REPLACE(file_path, ?, ?), file_size = ?
           WHERE file_path LIKE ?`,
          [newFilename, oldMatchPath, newMatchPath, newSize, likePattern],
        );

        await db.query(
          `UPDATE product_images
           SET image_url = REPLACE(image_url, ?, ?)
           WHERE image_url LIKE ?`,
          [oldMatchPath, newMatchPath, likePattern],
        );

        await db.query(
          `UPDATE product_variants
           SET image_url = REPLACE(image_url, ?, ?)
           WHERE image_url LIKE ?`,
          [oldMatchPath, newMatchPath, likePattern],
        );

        await db.query(
          `UPDATE size_guides
           SET image_url = REPLACE(image_url, ?, ?)
           WHERE image_url LIKE ?`,
          [oldMatchPath, newMatchPath, likePattern],
        );

        await db.query(
          `UPDATE users
           SET avatar = REPLACE(avatar, ?, ?)
           WHERE avatar LIKE ?`,
          [oldMatchPath, newMatchPath, likePattern],
        );

        // REPLACE aman untuk path langsung maupun yang berada di dalam teks JSON pada tabel settings
        await db.query(
          `UPDATE settings
           SET setting_value = REPLACE(setting_value, ?, ?)
           WHERE setting_value LIKE ?`,
          [oldMatchPath, newMatchPath, likePattern],
        );

        const savedPercent = (
          ((oldStat.size - newSize) / Math.max(oldStat.size, 1)) *
          100
        ).toFixed(1);

        console.log(
          `✅ ${relativePath} (${(oldStat.size / 1024).toFixed(0)} KB -> ${(newSize / 1024).toFixed(0)} KB | Hemat ${savedPercent}%)`,
        );

        if (DELETE_ORIGINALS && fs.existsSync(newFullPath)) {
          fs.unlinkSync(oldFullPath);
          deletedCount++;
        }
      } catch (fileErr) {
        errorCount++;
        console.error(`❌ Gagal memproses ${relativePath}:`, fileErr.message);
      }
    }

    console.log("\n====================================================");
    console.log("📊 RINGKASAN MIGRASI");
    if (IS_DRY_RUN) {
      console.log(`Total file siap dikonversi : ${imageFiles.length}`);
      console.log(`Total ukuran saat ini      : ${formatMB(totalOldBytes)}`);
      console.log(
        "Jalankan tanpa --dry-run setelah backup selesai untuk mengeksekusi.",
      );
    } else {
      const totalSaved = Math.max(totalOldBytes - totalNewBytes, 0);
      const totalPercent =
        totalOldBytes > 0
          ? ((totalSaved / totalOldBytes) * 100).toFixed(1)
          : "0.0";

      console.log(`Berhasil dikonversi baru : ${convertedCount} file`);
      console.log(`Sudah ada (.webp)        : ${skippedCount} file`);
      console.log(`File asli dihapus        : ${deletedCount} file`);
      console.log(`Gagal                    : ${errorCount} file`);
      console.log(`Ukuran sebelum           : ${formatMB(totalOldBytes)}`);
      console.log(`Ukuran sesudah (.webp)   : ${formatMB(totalNewBytes)}`);
      console.log(
        `Total ruang dihemat      : ${formatMB(totalSaved)} (${totalPercent}%)`,
      );
    }
    console.log("====================================================");
  } finally {
    if (db) await db.end();
  }
}

runMigration().catch((err) => {
  console.error("Fatal Migration Error:", err);
  process.exit(1);
});