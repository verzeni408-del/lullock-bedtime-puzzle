// Lullock — pintu masuk paket build.
//
// File ini menyiapkan paket yang dinilai juri: menyalin game dan
// screenshot ke folder keluaran, lalu meminta modul vendor menyusun
// dossier.json dari hasil salinan itu. Kalau vendor menolak paketnya,
// file ini mencetak hasil pemindaian lokalnya sendiri ke stderr supaya
// penyebab penolakan langsung kelihatan, lalu keluar dengan kode 1.

import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  buildDossier,
  DossierError,
} from "./vendor/makefun-game.ts";
import type { DossierCaps } from "./vendor/makefun-game.ts";

// Folder tempat file ini berada — inilah akar repo.
const akarRepo = dirname(fileURLToPath(import.meta.url));

// Folder keluaran, dari environment atau /output bila tidak disetel.
const dirKeluaran = process.env.MAKEFUN_OUTPUT_DIR || "/output";

// Batas paket sesuai gate: angkanya harus sama persis.
const batas: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Delapan byte pertama sebuah berkas PNG.
const kepalaPng = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

// Nama berkas gambar yang diizinkan: huruf, angka, titik, garis bawah, strip.
const polaNamaGambar = /^[A-Za-z0-9._-]+$/;

// Menyalin game dan screenshot dari repo ke folder keluaran.
function siapkanPaket(): void {
  mkdirSync(dirKeluaran, { recursive: true });
  cpSync(join(akarRepo, "game"), join(dirKeluaran, "game"), {
    recursive: true,
  });
  const tujuanGambar = join(dirKeluaran, "screenshots");
  mkdirSync(tujuanGambar, { recursive: true });
  const asalGambar = join(akarRepo, "screenshots");
  if (existsSync(asalGambar)) {
    cpSync(asalGambar, tujuanGambar, { recursive: true });
  }
}

// Memindai folder game hasil salinan; tiap masalah jadi satu baris teks.
function periksaGame(dirGame: string): string[] {
  const temuan: string[] = [];
  if (!existsSync(dirGame)) {
    temuan.push("folder game/ tidak ada di dalam direktori keluaran");
    return temuan;
  }
  if (!statSync(dirGame).isDirectory()) {
    temuan.push("game/ di direktori keluaran bukan sebuah folder");
    return temuan;
  }

  let jumlahEntri = 0;
  let totalByte = 0;
  const hitungPerFolder = new Map<string, number>();
  const ukuranBerkas: Array<{ jalur: string; ukuran: number }> = [];
  const jalurKepanjangan: string[] = [];

  const susur = (dir: string, awalan: string): void => {
    for (const entri of readdirSync(dir, { withFileTypes: true })) {
      const relatif = awalan ? `${awalan}/${entri.name}` : entri.name;
      jumlahEntri += 1;
      const folderAtas = relatif.split("/")[0] ?? relatif;
      hitungPerFolder.set(
        folderAtas,
        (hitungPerFolder.get(folderAtas) ?? 0) + 1,
      );
      if (Buffer.byteLength(relatif, "utf8") > GAME_PATH_MAX_BYTES) {
        jalurKepanjangan.push(relatif);
      }
      const penuh = join(dir, entri.name);
      if (entri.isDirectory()) {
        susur(penuh, relatif);
      } else if (entri.isFile()) {
        const ukuran = statSync(penuh).size;
        totalByte += ukuran;
        ukuranBerkas.push({ jalur: relatif, ukuran });
      }
    }
  };
  susur(dirGame, "");

  for (const jalur of jalurKepanjangan) {
    temuan.push(
      `jalur ${jalur} terlalu panjang: ${Buffer.byteLength(jalur, "utf8")} byte, batasnya ${GAME_PATH_MAX_BYTES} byte`,
    );
  }
  if (jumlahEntri > batas.game_max_files) {
    const terpadat = [...hitungPerFolder.entries()]
      .sort((kiri, kanan) => kanan[1] - kiri[1])
      .slice(0, 3)
      .map(([nama, jumlah]) => `${nama} (${jumlah} entri)`)
      .join(", ");
    temuan.push(
      `terlalu banyak entri di game/: ${jumlahEntri} entri, batasnya ${batas.game_max_files}; folder terpadat: ${terpadat}`,
    );
  }
  if (totalByte > batas.game_max_bytes) {
    const terbesar = [...ukuranBerkas]
      .sort((kiri, kanan) => kanan.ukuran - kiri.ukuran)
      .slice(0, 3)
      .map((berkas) => `${berkas.jalur} (${berkas.ukuran} byte)`)
      .join(", ");
    temuan.push(
      `ukuran total game/ ${totalByte} byte melewati batas ${batas.game_max_bytes} byte; berkas terbesar: ${terbesar}`,
    );
  }

  const indeks = join(dirGame, "index.html");
  if (!existsSync(indeks)) {
    temuan.push("index.html tidak ditemukan di dalam game/");
  } else if (statSync(indeks).isDirectory()) {
    temuan.push("index.html di dalam game/ ternyata sebuah folder, bukan berkas");
  } else if (statSync(indeks).size > INDEX_HTML_MAX_BYTES) {
    temuan.push(
      `index.html terlalu besar: ${statSync(indeks).size} byte, batasnya ${INDEX_HTML_MAX_BYTES} byte`,
    );
  }
  return temuan;
}

// Memindai folder screenshot hasil salinan; tiap masalah jadi satu baris.
function periksaGambar(dirGambar: string): string[] {
  const temuan: string[] = [];
  const batasJumlah = Math.min(batas.screenshots.max, DOSSIER_MAX_IMAGES);
  const batasUkuran = Math.min(batas.screenshots.max_bytes, DOSSIER_MAX_BYTES);
  if (!existsSync(dirGambar)) {
    temuan.push("folder screenshots/ tidak ada di dalam direktori keluaran");
    return temuan;
  }
  if (!statSync(dirGambar).isDirectory()) {
    temuan.push("screenshots/ di direktori keluaran bukan sebuah folder");
    return temuan;
  }
  const gambar = readdirSync(dirGambar, { withFileTypes: true }).filter(
    (entri) => entri.isFile(),
  );
  if (gambar.length === 0) {
    temuan.push("tidak ada satu pun gambar di dalam screenshots/");
  }
  if (gambar.length > batasJumlah) {
    temuan.push(
      `jumlah gambar di screenshots/ (${gambar.length}) melewati batas ${batasJumlah}`,
    );
  }
  for (const entri of gambar) {
    const nama = entri.name;
    if (
      nama.length < 1 ||
      nama.length > 128 ||
      !polaNamaGambar.test(nama) ||
      nama.startsWith(".") ||
      nama.startsWith("-")
    ) {
      temuan.push(
        `nama gambar tidak sah: "${nama}" (hanya huruf, angka, titik, garis bawah, dan strip; panjang 1-128 karakter; tidak diawali titik atau strip)`,
      );
    }
    const penuh = join(dirGambar, nama);
    const ukuran = statSync(penuh).size;
    if (ukuran > batasUkuran) {
      temuan.push(
        `gambar "${nama}" terlalu besar: ${ukuran} byte, batasnya ${batasUkuran} byte`,
      );
    }
    const kepala = readFileSync(penuh).subarray(0, 8);
    const adalahPng = kepalaPng.every((byte, posisi) => kepala[posisi] === byte);
    const adalahJpeg =
      kepala[0] === 0xff && kepala[1] === 0xd8 && kepala[2] === 0xff;
    if (!adalahPng && !adalahJpeg) {
      temuan.push(
        `gambar "${nama}" bukan PNG atau JPEG (8 byte pertamanya tidak cocok dengan magic number keduanya)`,
      );
    }
  }
  return temuan;
}

// Alur utama: salin, susun dossier, simpan; tolak dengan laporan bila gagal.
function jalan(): void {
  siapkanPaket();
  const tujuanGame = join(dirKeluaran, "game");
  const tujuanGambar = join(dirKeluaran, "screenshots");
  try {
    const hasil = buildDossier(dirKeluaran, batas);
    // buildDossier mengembalikan byte (Uint8Array) atau teks — tulis sebagai teks.
    const teks =
      typeof hasil === "string"
        ? hasil
        : hasil instanceof Uint8Array
          ? new TextDecoder("utf-8").decode(hasil)
          : JSON.stringify(hasil, null, 2);
    writeFileSync(join(dirKeluaran, "dossier.json"), teks);
  } catch (galat) {
    if (galat instanceof DossierError) {
      console.error("dossier ditolak — hasil pemindaian lokal:");
      for (const baris of [...periksaGame(tujuanGame), ...periksaGambar(tujuanGambar)]) {
        console.error(baris);
      }
      console.error(galat.message);
      process.exitCode = 1;
      return;
    }
    throw galat;
  }
}

jalan();
