// Sumber panel admin. JANGAN edit admin/app.js — file itu hasil build.
// Setelah mengubah file ini jalankan: npm run build:admin
import React from "react";
import ReactDOM from "react-dom/client";

const { useState, useEffect, useMemo, useRef } = React;

/* ============ KONFIG ============ */
const WORK_KEY = "yakesma_admin_data"; // buffer pemulihan jika simpan gagal, bukan draft

const FALLBACK_CATEGORIES = ["Kajian", "Webinar", "Kelas", "Seminar", "Sosial", "Relawan", "Running", "Lari Virtual"];
// Ikon garis kecil (pengganti emoji) untuk tombol admin.
const TrashIcon = () => <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13" /></svg>;
const LockIcon = () => <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2" /><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" /></svg>;
const GRADIENTS = [
  ["#28a840","#185838"],["#1f9036","#0e6b4e"],["#f6b700","#f58634"],
  ["#185838","#28a840"],["#f58634","#f6b700"],["#28a840","#1f9036"],
  ["#f6b700","#28a840"],["#f58634","#185838"],["#1f9036","#f6b700"],
];

/* ============ HELPERS ============ */
const clone = (x) => JSON.parse(JSON.stringify(x));
function slugify(s) {
  return (s || "").toString().toLowerCase()
    .replace(/['"]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
}
function formatRupiah(n) {
  if (!n || n <= 0) return "Gratis";
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);
}
function formatTanggal(iso) {
  if (!iso) return "-";
  const d = new Date(iso + "T00:00:00");
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" }).format(d);
}
function download(name, text, type) {
  const blob = new Blob([text], { type: type || "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name; document.body.appendChild(a); a.click();
  document.body.removeChild(a); URL.revokeObjectURL(url);
}
// Pengganti prompt(): sebagian browser (mis. browser di dalam aplikasi Claude) tidak mendukung
// prompt(), sehingga tombol yang memakainya diam saja. tanya() menampilkan dialog di halaman dan
// mengembalikan teks yang diisi, atau null kalau dibatalkan — sama seperti prompt().
let bukaTanya = null;
function tanya(pesan, awal) {
  return new Promise((resolve) => {
    if (!bukaTanya) { let v = null; try { v = window.prompt(pesan, awal || ""); } catch (e) {} resolve(v); return; }
    bukaTanya({ pesan, awal: awal || "", resolve });
  });
}
function TanyaHost() {
  const [d, setD] = useState(null);
  const [val, setVal] = useState("");
  const inputRef = useRef(null);
  useEffect(() => { bukaTanya = (x) => { setVal(x.awal); setD(x); }; return () => { bukaTanya = null; }; }, []);
  useEffect(() => { if (d && inputRef.current) { inputRef.current.focus(); inputRef.current.select(); } }, [d]);
  if (!d) return null;
  const tutup = (hasil) => { d.resolve(hasil); setD(null); };
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 px-4" onMouseDown={(e) => { if (e.target === e.currentTarget) tutup(null); }}>
      <form onSubmit={(e) => { e.preventDefault(); tutup(val); }} onKeyDown={(e) => { if (e.key === "Escape") tutup(null); }}
        role="dialog" aria-modal="true" className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
        <p className="whitespace-pre-line text-sm text-ink/80">{d.pesan}</p>
        <input ref={inputRef} value={val} onChange={(e) => setVal(e.target.value)} aria-label="Isian" className={inputCls + " mt-3"} />
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={() => tutup(null)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-ink/70 hover:bg-slate-50">Batal</button>
          <button type="submit" className="rounded-lg bg-brand px-4 py-1.5 text-sm font-bold text-white hover:bg-brand-600">OK</button>
        </div>
      </form>
    </div>
  );
}
function emptyEvent() {
  return {
    slug: "", title: "", category: "Kajian", speaker: "",
    location: "", city: "", online: false,
    date: "", dateEnd: "", registrationStart: "", registrationEnd: "", timeStart: "", timeEnd: "",
    price: 0, quota: 100, registered: 0,
    gradient: ["#28a840", "#185838"], emoji: "", imageSquare: "", imageWide: "", sizeChartImage: "", gallery: [],
    excerpt: "", about: [""], benefits: [""], featured: false,
    requiresShipping: false,
    donationEnabled: false, donationLabel: "", donationTitle: "", preLaunch: false, followProofRequired: false,
    runSubmission: false, runMinKm: 5, submissionEnd: "", certificateTemplate: "", certificateLayout: null, certificateTemplateAlt: "", certificateLayoutAlt: null,
    packages: [],
  };
}
async function loadContent() {
  try {
    const res = await apiFetch("/api/content");
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: body.error || "Gagal memuat konten." };
    return {
      ok: true,
      data: {
        site: body.site || {},
        categories: body.categories && body.categories.length ? body.categories : FALLBACK_CATEGORIES.slice(),
        events: body.events || [],
      },
      updatedAt: body.updatedAt,
    };
  } catch (e) {
    return { ok: false, error: "Tidak bisa terhubung ke server." };
  }
}
async function saveContent(data, expectedUpdatedAt) {
  try {
    const res = await apiFetch("/api/content", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        site: data.site,
        categories: data.categories,
        events: data.events,
        expectedUpdatedAt,
      }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: body.error || "Gagal menyimpan.", status: res.status };
    return { ok: true, updatedAt: body.updatedAt };
  } catch (e) {
    return { ok: false, error: "Tidak bisa terhubung ke server." };
  }
}

/* ============ FIELD UI ============ */
function Label({ children }) { return <label className="mb-1 block text-sm font-semibold text-ink/80">{children}</label>; }
const inputCls = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20";

function Text({ label, value, onChange, placeholder, type, hint }) {
  return (
    <div>
      <Label>{label}</Label>
      <input type={type || "text"} className={inputCls} value={value == null ? "" : value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      {hint && <p className="mt-1 text-xs text-ink/45">{hint}</p>}
    </div>
  );
}
function Num({ label, value, onChange, min, hint }) {
  return <div><Label>{label}</Label><input type="number" min={min == null ? 0 : min} className={inputCls} value={value == null ? "" : value} onChange={(e) => onChange(e.target.value === "" ? 0 : Number(e.target.value))} />{hint && <p className="mt-1 text-xs text-ink/45">{hint}</p>}</div>;
}
function Area({ label, value, onChange, rows, hint }) {
  return <div><Label>{label}</Label><textarea rows={rows || 3} className={inputCls} value={value == null ? "" : value} onChange={(e) => onChange(e.target.value)} />{hint && <p className="mt-1 text-xs text-ink/45">{hint}</p>}</div>;
}
function Select({ label, value, onChange, options }) {
  return <div><Label>{label}</Label><select className={inputCls} value={value} onChange={(e) => onChange(e.target.value)}>{options.map((o) => <option key={o} value={o}>{o}</option>)}</select></div>;
}
/** Family Package per event: satu pesanan berisi `size` peserta dengan satu harga paket `price`. */
function familyPackageOf(e) {
  const f = e && e.familyPackage && typeof e.familyPackage === "object" ? e.familyPackage : {};
  return { enabled: !!f.enabled, name: f.name == null ? "Family Package" : String(f.name), size: Number(f.size) || 5, price: Number(f.price) || 0 };
}
/** Minimal donasi aktif? Data lama (sebelum ada toggle): donasi wajib selalu punya minimal. */
function donationMinOn(e) {
  if (!e.donationEnabled) return false;
  return e.donationMinEnabled === undefined ? !!e.donationRequired : !!e.donationMinEnabled;
}

const SLEEVE_KEYS = ["pendek", "panjang"];
const SLEEVE_NAME = { pendek: "Lengan pendek", panjang: "Lengan panjang" };
/** Tipe lengan jersey event + tambahan harganya. Data lama hanya punya sleeveChoice (dua tipe, harga sama).
 *  Harus sama dengan server (yakesma-api/src/lib/sleeves.ts) dan yakesma-site/index.html. */
function sleeveOptionsOf(e) {
  const raw = e && e.sleeveOptions && typeof e.sleeveOptions === "object" ? e.sleeveOptions : null;
  const one = (k) => {
    const o = raw && raw[k] && typeof raw[k] === "object" ? raw[k] : null;
    return { active: raw ? !!(o && o.active) : !!(e && e.sleeveChoice), price: Math.max(0, Math.round(Number(o && o.price) || 0)) };
  };
  return { pendek: one("pendek"), panjang: one("panjang") };
}

const SHIRT_SIZES = ["S", "M", "L", "XL", "2XL", "3XL", "4XL"];
/** Tambahan harga per jersey menurut ukuran, diatur per event (sizeSurcharge). Event tanpa pengaturan ini
 *  memakai tarif bawaan: rata Rp30.000 untuk 2XL ke atas. Harus sama dengan server (yakesma-api/src/lib/shirtSizes.ts) dan yakesma-site/index.html. */
const DEFAULT_SIZE_SURCHARGE = { S: 0, M: 0, L: 0, XL: 0, "2XL": 30000, "3XL": 30000, "4XL": 30000 };
function sizeSurchargeOf(e) {
  const raw = e && e.sizeSurcharge && typeof e.sizeSurcharge === "object" ? e.sizeSurcharge : null;
  if (!raw) return Object.assign({}, DEFAULT_SIZE_SURCHARGE);
  const out = {};
  SHIRT_SIZES.forEach((sz) => { out[sz] = Math.min(1000000, Math.max(0, Math.round(Number(raw[sz]) || 0))); });
  return out;
}
/** "Ukuran 2XL ke atas: tambahan Rp 30.000 per jersey." atau rincian per ukuran; "" bila tanpa tambahan. */
function sizeSurchargeText(t) {
  const priced = SHIRT_SIZES.filter((sz) => t[sz] > 0);
  if (!priced.length) return "";
  const first = SHIRT_SIZES.indexOf(priced[0]);
  const rata = priced.length === SHIRT_SIZES.length - first && priced.every((sz) => t[sz] === t[priced[0]]);
  if (rata) {
    const siapa = first === 0 ? "Semua ukuran" : "Ukuran " + priced[0] + (priced.length > 1 ? " ke atas" : "");
    return siapa + ": tambahan " + formatRupiah(t[priced[0]]) + " per jersey.";
  }
  const groups = [];
  SHIRT_SIZES.forEach((sz, i) => {
    if (!(t[sz] > 0)) return;
    const g = groups[groups.length - 1];
    if (g && g.last === i - 1 && g.price === t[sz]) { g.to = sz; g.last = i; }
    else groups.push({ from: sz, to: sz, last: i, price: t[sz] });
  });
  return "Tambahan ukuran per jersey: " + groups.map((g) => (g.from === g.to ? g.from : g.from + "\u2013" + g.to) + " " + formatRupiah(g.price)).join(", ") + ".";
}

function Toggle({ label, checked, onChange }) {
  return (
    <button type="button" onClick={() => onChange(!checked)} className="flex items-center gap-3">
      <span className={"relative h-6 w-11 rounded-full transition " + (checked ? "bg-brand" : "bg-slate-300")}>
        <span className={"absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition " + (checked ? "left-[22px]" : "left-0.5")} />
      </span>
      <span className="text-sm font-semibold text-ink/80">{label}</span>
    </button>
  );
}

function ImageUploadField({ label, hint, value, onChange }) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  async function handleUpload(e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    setUploading(true);
    const res = await uploadEventImage(file);
    setUploading(false);
    if (!res.ok) { setError(res.error); return; }
    onChange(res.url);
  }
  return (
    <div>
      <Label>{label}</Label>
      <div className="flex flex-wrap items-center gap-3">
        <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-ink/70 hover:bg-slate-50">
          {uploading ? "Mengunggah…" : value ? "Ganti Gambar" : "Unggah Gambar"}
          <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleUpload} disabled={uploading} />
        </label>
        {value && (
          <button type="button" onClick={() => onChange("")} className="text-sm font-semibold text-orange hover:underline">Hapus</button>
        )}
      </div>
      {error && <p className="mt-1 text-xs text-orange">{error}</p>}
      {hint && <p className="mt-1 text-xs text-ink/45">{hint}</p>}
    </div>
  );
}

function GalleryUploadField({ label, hint, max, value, onChange }) {
  const items = value || [];
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  async function handleAdd(e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (items.length >= max) { setError("Maksimal " + max + " foto."); return; }
    setError("");
    setUploading(true);
    const res = await uploadEventImage(file);
    setUploading(false);
    if (!res.ok) { setError(res.error); return; }
    onChange([...items, res.url]);
  }
  function remove(i) { onChange(items.filter((_, k) => k !== i)); }
  function move(i, dir) {
    const j = i + dir;
    if (j < 0 || j >= items.length) return;
    const arr = items.slice();
    const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    onChange(arr);
  }
  return (
    <div className="sm:col-span-2">
      <Label>{label}</Label>
      {items.length > 0 && (
        <div className="mb-3 space-y-2">
          {items.map((url, i) => (
            <div key={url + i} className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-2">
              <img src={url} alt="" className="h-12 w-12 shrink-0 rounded-md object-cover" />
              <span className="min-w-0 flex-1 truncate text-xs text-ink/45">Foto {i + 1}</span>
              <div className="flex shrink-0 items-center gap-1">
                <button type="button" onClick={() => move(i, -1)} title="Naik" className="grid h-7 w-7 place-items-center rounded text-ink/50 hover:bg-slate-100">▲</button>
                <button type="button" onClick={() => move(i, 1)} title="Turun" className="grid h-7 w-7 place-items-center rounded text-ink/50 hover:bg-slate-100">▼</button>
                <button type="button" onClick={() => remove(i)} title="Hapus" className="grid h-7 w-7 place-items-center rounded text-orange hover:bg-orange/10"><TrashIcon /></button>
              </div>
            </div>
          ))}
        </div>
      )}
      {items.length < max ? (
        <label className="inline-block cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-ink/70 hover:bg-slate-50">
          {uploading ? "Mengunggah…" : "+ Tambah Foto"}
          <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleAdd} disabled={uploading} />
        </label>
      ) : (
        <p className="text-xs text-ink/45">Maksimal {max} foto tercapai.</p>
      )}
      {error && <p className="mt-1 text-xs text-orange">{error}</p>}
      {hint && <p className="mt-1 text-xs text-ink/45">{hint}</p>}
    </div>
  );
}

/* ============ SERTIFIKAT (template resmi + tata letak) ============
   Pratinjau di sini HARUS menghasilkan gambar yang sama dengan renderTemplateCertificate
   di yakesma-site/index.html (yang dipakai peserta saat mengunduh). */
const CERT_FIELD_LABELS = [
  ["name", "Nama peserta"], ["distance", "Jarak"], ["duration", "Waktu tempuh"],
  ["pace", "Pace"], ["runDate", "Tanggal lari"], ["certificateNo", "No. sertifikat"],
];
const DEFAULT_CERT_LAYOUT = {
  name: { show: true, x: 50, y: 45, size: 6, color: "#185838", align: "center", bold: true, label: "" },
  distance: { show: true, x: 30, y: 65, size: 3.2, color: "#185838", align: "center", bold: true, label: "" },
  duration: { show: true, x: 50, y: 65, size: 3.2, color: "#185838", align: "center", bold: true, label: "" },
  pace: { show: true, x: 70, y: 65, size: 3.2, color: "#185838", align: "center", bold: true, label: "" },
  runDate: { show: true, x: 50, y: 76, size: 2.2, color: "#5b6b63", align: "center", bold: false, label: "Tanggal lari: " },
  certificateNo: { show: true, x: 8, y: 92, size: 1.6, color: "#8a968f", align: "left", bold: false, label: "No. Sertifikat: " },
};
// Bawaan template kedua ("nama saja"): hanya nama yang tampil.
const DEFAULT_CERT_LAYOUT_NAME_ONLY = Object.fromEntries(Object.keys(DEFAULT_CERT_LAYOUT).map((k) =>
  [k, Object.assign({}, DEFAULT_CERT_LAYOUT[k], { show: k === "name" })]));
/** Nama di sertifikat: huruf besar hanya di awal kata ("RIFKI ALAUDDIN" / "rifki alauddin" → "Rifki Alauddin"),
    juga setelah titik/tanda hubung ("m.soc.sc" → "M.Soc.Sc"). Gelar setelah koma dibiarkan seperti diketik
    ("budi santoso, SE, MM" → "Budi Santoso, SE, MM"). Sinkron dengan index.html. */
function titleCaseName(name) {
  const s = String(name || "").trim().replace(/\s+/g, " ");
  const i = s.indexOf(",");
  const head = i < 0 ? s : s.slice(0, i), tail = i < 0 ? "" : s.slice(i);
  return head.toLowerCase()
    .replace(/(^|[\s.\-(\/])(\p{L})/gu, (m, sep, ch) => sep + ch.toUpperCase())
    .replace(/(^|\s)(ii|iii|iv)(?=\s|$)/gi, (m, sep, r) => sep + r.toUpperCase()) + tail;
}
const SAMPLE_CERT = { name: "Nama Peserta Contoh", distanceKm: 5.02, durationSeconds: 1694, paceSeconds: 337, runDate: "2026-11-22", certificateNo: "YKS-AB12CD-1" };

function certFieldText(key, c) {
  if (key === "name") return titleCaseName(c.name);
  if (key === "distance") return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(c.distanceKm) + " km";
  if (key === "duration") return formatDurasi(c.durationSeconds);
  if (key === "pace") return formatPace(c.paceSeconds) + " /km";
  if (key === "runDate") return new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(c.runDate + "T00:00:00")).replace("Minggu", "Ahad");
  if (key === "certificateNo") return c.certificateNo;
  return "";
}
function loadCertImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}
/** Lebar maksimum teks sertifikat supaya tidak keluar dari tepi: dihitung dari posisi x dan perataannya (margin 4%). */
function certMaxWidth(f, W) {
  const m = W * 0.04, px = (f.x / 100) * W;
  const w = f.align === "left" ? W - m - px : f.align === "right" ? px - m : 2 * Math.min(px, W - px) - 2 * m;
  return Math.max(W * 0.1, w);
}
async function renderTemplateCertificate(templateUrl, layout, c) {
  const img = await loadCertImage(templateUrl);
  if (!img) return null;
  const W = img.naturalWidth, H = img.naturalHeight;
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");
  try { await Promise.all(["500", "800"].map((w) => document.fonts.load(w + " 40px 'Plus Jakarta Sans'"))); } catch (e) {}
  ctx.drawImage(img, 0, 0, W, H);
  ctx.textBaseline = "middle";
  Object.keys(layout).forEach((key) => {
    const f = layout[key];
    if (!f || !f.show) return;
    const text = (f.label || "") + certFieldText(key, c);
    let size = Math.round((f.size / 100) * H);
    const font = (sz) => (f.bold ? "800 " : "500 ") + sz + "px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.font = font(size);
    const maxW = certMaxWidth(f, W);
    while (ctx.measureText(text).width > maxW && size > 8) { size -= 2; ctx.font = font(size); }
    ctx.fillStyle = f.color;
    ctx.textAlign = f.align;
    ctx.fillText(text, (f.x / 100) * W, (f.y / 100) * H);
  });
  return canvas;
}

/** Template sertifikat perlu resolusi lebih tinggi dari gambar event biasa (dicetak/diunduh A4). */
async function uploadCertTemplate(file) {
  let toUpload = file;
  try { toUpload = await compressImageForUpload(file, 2480, 0.9); } catch (e) {}
  if (toUpload.size > 3 * 1024 * 1024) {
    try { toUpload = await compressImageForUpload(file, 2000, 0.85); } catch (e) {}
  }
  try {
    const form = new FormData();
    form.append("file", toUpload);
    const res = await apiFetch("/api/content/image", { method: "POST", body: form });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: body.error || "Gagal mengunggah template." };
    return { ok: true, url: body.url };
  } catch (e) {
    return { ok: false, error: "Tidak bisa terhubung ke server." };
  }
}

function CertificateSettings({ template, layout, onChange, title, hint, defaultLayout }) {
  const baseLayout = defaultLayout || DEFAULT_CERT_LAYOUT;
  const lay = layout || baseLayout;
  const [selected, setSelected] = useState("name");
  const [preview, setPreview] = useState("");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!template) { setPreview(""); return; }
    let stale = false;
    const t = setTimeout(() => {
      renderTemplateCertificate(template, lay, SAMPLE_CERT).then((canvas) => {
        if (stale) return;
        if (!canvas) { setError("Template gagal dimuat."); return; }
        setPreview(canvas.toDataURL("image/jpeg", 0.8));
      });
    }, 150);
    return () => { stale = true; clearTimeout(t); };
  }, [template, JSON.stringify(lay)]);

  async function onUpload(e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    setError(""); setUploading(true);
    const res = await uploadCertTemplate(file);
    setUploading(false);
    if (!res.ok) { setError(res.error); return; }
    onChange(res.url, layout || baseLayout);
  }
  function setField(k, v) {
    onChange(template, Object.assign({}, lay, { [selected]: Object.assign({}, lay[selected], { [k]: v }) }));
  }
  function placeAt(e) {
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - r.left) / r.width) * 1000) / 10;
    const y = Math.round(((e.clientY - r.top) / r.height) * 1000) / 10;
    onChange(template, Object.assign({}, lay, { [selected]: Object.assign({}, lay[selected], { x, y, show: true }) }));
  }
  const f = lay[selected];

  return (
    <div className="col-span-2 space-y-3 border-t border-brand-100 pt-3">
      <p className="text-sm font-bold text-brand-dark">{title || "Sertifikat"}</p>
      {hint ? <p className="text-xs text-ink/55">{hint}</p> : <p className="text-xs text-ink/55">
        Unggah desain sertifikat resmi yang <b>belum berisi nama/hasil</b> (JPG/PNG, idealnya A4 lanskap ~3508×2480px).
        Tanpa template, peserta mendapat desain bawaan. PDF khusus per peserta bisa diunggah di tab Hasil Lari.
      </p>}
      <div className="flex flex-wrap items-center gap-3">
        <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-ink/70 hover:bg-slate-50">
          {uploading ? "Mengunggah…" : template ? "Ganti Template" : "Unggah Template"}
          <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onUpload} disabled={uploading} />
        </label>
        {template && <button type="button" onClick={() => onChange("", null)} className="text-sm font-semibold text-orange hover:underline">Hapus template</button>}
      </div>
      {error && <p className="text-xs text-orange">{error}</p>}

      {template && (
        <React.Fragment>
          <div className="flex flex-wrap gap-1.5">
            {CERT_FIELD_LABELS.map(([k, lbl]) => (
              <button key={k} type="button" onClick={() => setSelected(k)}
                className={"rounded-full border px-3 py-1 text-xs font-semibold " + (selected === k ? "border-brand bg-brand text-white" : "border-slate-300 bg-white text-ink/70") + (lay[k].show ? "" : " opacity-50")}>
                {lbl}
              </button>
            ))}
          </div>
          <p className="text-xs text-ink/55">Klik pada pratinjau untuk memindahkan <b>{(CERT_FIELD_LABELS.find((x) => x[0] === selected) || [])[1]}</b> ke titik itu.</p>
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
            {preview
              ? <img src={preview} alt="Pratinjau sertifikat" onClick={placeAt} className="w-full cursor-crosshair" />
              : <p className="p-6 text-center text-xs text-ink/45">Menyiapkan pratinjau…</p>}
          </div>
          <div className="grid grid-cols-2 gap-3 rounded-lg bg-white p-3 sm:grid-cols-3">
            <label className="col-span-2 flex items-center gap-2 text-sm font-semibold text-ink/80 sm:col-span-3">
              <input type="checkbox" checked={!!f.show} onChange={(e) => setField("show", e.target.checked)} /> Tampilkan di sertifikat
            </label>
            <div className="col-span-2 sm:col-span-3"><Text label="Teks di depan (opsional)" value={f.label} onChange={(v) => setField("label", v)} placeholder="mis. Jarak: " /></div>
            <div><Label>Ukuran ({f.size}%)</Label><input type="range" min="0.5" max="20" step="0.1" value={f.size} onChange={(e) => setField("size", Number(e.target.value))} className="w-full" /></div>
            <div><Label>Posisi X ({f.x}%)</Label><input type="range" min="0" max="100" step="0.5" value={f.x} onChange={(e) => setField("x", Number(e.target.value))} className="w-full" /></div>
            <div><Label>Posisi Y ({f.y}%)</Label><input type="range" min="0" max="100" step="0.5" value={f.y} onChange={(e) => setField("y", Number(e.target.value))} className="w-full" /></div>
            <div><Label>Warna</Label><input type="color" value={f.color} onChange={(e) => setField("color", e.target.value)} className="h-9 w-full rounded" /></div>
            <Select label="Rata" value={f.align} onChange={(v) => setField("align", v)} options={["left", "center", "right"]} />
            <label className="flex items-end gap-2 pb-2 text-sm font-semibold text-ink/80">
              <input type="checkbox" checked={!!f.bold} onChange={(e) => setField("bold", e.target.checked)} /> Tebal
            </label>
          </div>
        </React.Fragment>
      )}
    </div>
  );
}

/* ============ KATALOG PAKET ============ */
const PUBLIC_SITE_URL = "https://yakesma-event.morningflow.id"; // domain publik resmi (2026-11-25)
function emptyPackage() {
  return { id: "", name: "", description: "", price: 0, medal: false, jersey: false, active: true, internal: false, mode: "" };
}
// Format event (sama dengan situs): online | offline | hybrid. Event lama hanya punya `online`.
function eventFormat(e) {
  if (e.format === "online" || e.format === "offline" || e.format === "hybrid") return e.format;
  return e.online ? "online" : "offline";
}
const FORMAT_LABEL = { offline: "Offline", online: "Online", hybrid: "Hybrid" };
function PackagesEditor({ slug, packages, onChange, hybrid }) {
  const list = packages || [];
  const [copied, setCopied] = useState("");
  function update(i, patch) { onChange(list.map((p, j) => (j === i ? Object.assign({}, p, patch) : p))); }
  function setName(i, v) {
    const p = list[i];
    const autoId = !p.id || p.id === slugify(p.name).slice(0, 20);
    update(i, autoId ? { name: v, id: slugify(v).slice(0, 20) } : { name: v });
  }
  function move(i, dir) {
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    const arr = list.slice(); const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    onChange(arr);
  }
  function copyLink(link) {
    try { navigator.clipboard.writeText(link); setCopied(link); setTimeout(() => setCopied(""), 1800); } catch (e) { tanya("Salin link ini:", link); }
  }
  return (
    <div className="sm:col-span-2 space-y-3 rounded-xl border border-brand-100 bg-brand-50/40 p-3">
      <div>
        <p className="text-sm font-bold text-brand-dark">Katalog Paket (opsional)</p>
        <p className="text-xs text-ink/55">
          Kalau ada paket aktif, pendaftar memilih paket dan harga di bawah tidak dipakai. Paket dengan medali/jersey
          berarti ada racepack: peserta online mengisi alamat & ongkir, peserta offline mengambil di RPC.
          Ukuran jersey hanya diminta untuk paket berisi jersey.
          {hybrid && " Event hybrid: paket bisa dikhususkan untuk peserta online atau offline saja."}
          Paket <b>internal</b> tersembunyi dari publik, hanya bisa dipilih lewat link khususnya, dan tidak dikirim ke Meta Ads.
        </p>
      </div>
      {list.map((p, i) => {
        const link = PUBLIC_SITE_URL + "/#/event/" + (slug || "...") + "?paket=" + (p.id || "...");
        return (
          <div key={i} className={"space-y-2 rounded-lg border bg-white p-3 " + (p.internal ? "border-gold/60" : "border-slate-200")}>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="col-span-2"><Text label="Nama paket" value={p.name} onChange={(v) => setName(i, v)} placeholder="mis. Paket A" /></div>
              <Text label="Kode" value={p.id} onChange={(v) => update(i, { id: v.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 20) })} placeholder="paket-a" />
              <Num label="Harga (Rp)" value={p.price} onChange={(v) => update(i, { price: v })} />
              <div className="col-span-2 sm:col-span-4"><Text label="Isi paket (tampil ke pendaftar)" value={p.description} onChange={(v) => update(i, { description: v })} placeholder="mis. Donasi pohon + medali finisher" /></div>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-semibold text-ink/75">
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={!!p.medal} onChange={(e) => update(i, { medal: e.target.checked })} /> Medali</label>
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={!!p.jersey} onChange={(e) => update(i, { jersey: e.target.checked })} /> Jersey</label>
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={!!p.active} onChange={(e) => update(i, { active: e.target.checked })} /> Aktif</label>
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={!!p.internal} onChange={(e) => update(i, { internal: e.target.checked })} /> Internal / testing</label>
              {hybrid && (
                <select value={p.mode || ""} onChange={(e) => update(i, { mode: e.target.value })}
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold">
                  <option value="">Untuk online & offline</option>
                  <option value="online">Khusus online</option>
                  <option value="offline">Khusus offline</option>
                </select>
              )}
              <span className="ml-auto flex items-center gap-1">
                <button type="button" onClick={() => move(i, -1)} title="Naik" className="grid h-7 w-7 place-items-center rounded text-ink/50 hover:bg-slate-100">▲</button>
                <button type="button" onClick={() => move(i, 1)} title="Turun" className="grid h-7 w-7 place-items-center rounded text-ink/50 hover:bg-slate-100">▼</button>
                <button type="button" onClick={() => onChange(list.filter((_, j) => j !== i))} title="Hapus paket" className="grid h-7 w-7 place-items-center rounded text-orange hover:bg-orange/10"><TrashIcon /></button>
              </span>
            </div>
            {p.internal && (
              <div className="flex flex-wrap items-center gap-2 rounded-md bg-gold/10 px-2.5 py-2 text-xs">
                <span className="font-semibold text-ink/70">Link khusus:</span>
                <code className="break-all text-ink/70">{link}</code>
                <button type="button" onClick={() => copyLink(link)} className="rounded border border-slate-300 bg-white px-2 py-0.5 font-semibold text-ink/70 hover:bg-slate-50">{copied === link ? "Tersalin ✓" : "Salin"}</button>
              </div>
            )}
          </div>
        );
      })}
      <button type="button" onClick={() => onChange(list.concat(emptyPackage()))}
        className="rounded-lg border border-dashed border-brand px-3 py-1.5 text-sm font-semibold text-brand hover:bg-white">+ Tambah Paket</button>
    </div>
  );
}

/* ============ EVENT EDITOR ============ */
function EventEditor({ initial, categories, onSave, onCancel, existingSlugs }) {
  const [ev, setEv] = useState(clone(initial));
  const [slugTouched, setSlugTouched] = useState(!!initial.slug);
  const set = (k, v) => setEv((p) => ({ ...p, [k]: v }));
  // sleeveChoice ikut disimpan (= dua tipe aktif) karena situs versi lama masih membacanya.
  const setSleeve = (k, patch) => setEv((p) => {
    const cur = sleeveOptionsOf(p);
    const next = { ...cur, [k]: { ...cur[k], ...patch } };
    return { ...p, sleeveOptions: next, sleeveChoice: next.pendek.active && next.panjang.active };
  });
  const setSizePrice = (sz, v) => setEv((p) => ({ ...p, sizeSurcharge: { ...sizeSurchargeOf(p), [sz]: Math.min(1000000, Math.max(0, Math.round(v) || 0)) } }));
  const sizePrice = sizeSurchargeOf(ev);
  const fam = familyPackageOf(ev);
  const setFam = (patch) => setEv((p) => ({ ...p, familyPackage: { ...familyPackageOf(p), ...patch } }));
  const famNormal = (Number(ev.price) || 0) * fam.size;
  const famCatalog = (ev.packages || []).some((p) => p.active);
  const sleeveOpts = sleeveOptionsOf(ev);
  const sleeveKinds = SLEEVE_KEYS.filter((k) => sleeveOpts[k].active);
  const sleevePriceText = (k) => SLEEVE_NAME[k].toLowerCase() + (sleeveOpts[k].price ? " (+" + formatRupiah(sleeveOpts[k].price) + ")" : " (tanpa tambahan)");

  function setTitle(v) {
    setEv((p) => ({ ...p, title: v, slug: slugTouched ? p.slug : slugify(v) }));
  }
  function save() {
    const e = clone(ev);
    e.title = (e.title || "").trim();
    if (!e.title) { alert("Judul wajib diisi."); return; }
    if (!e.date) { alert("Tanggal wajib diisi."); return; }
    e.slug = slugify(e.slug || e.title);
    if (existingSlugs.filter((s) => s === e.slug).length > 0) {
      // pastikan unik
      let base = e.slug, i = 2;
      while (existingSlugs.indexOf(e.slug) !== -1) { e.slug = base + "-" + i; i++; }
    }
    e.price = Number(e.price) || 0;
    e.quota = Number(e.quota) || 0;
    e.registered = Number(e.registered) || 0;
    e.format = eventFormat(e);
    e.online = e.format === "online";
    e.onlineQuota = e.format === "hybrid" ? Number(e.onlineQuota) || 0 : 0;
    e.offlineQuota = e.format === "hybrid" ? Number(e.offlineQuota) || 0 : 0;
    e.donationRequired = !!e.donationEnabled && !!e.donationRequired;
    e.donationMinEnabled = donationMinOn(e);
    e.donationMin = Number(e.donationMin) || 0; // disimpan walau toggle mati, supaya tidak perlu diketik ulang
    if (e.donationMinEnabled && e.donationMin < 1000) { alert("Isi minimal donasi (paling sedikit Rp1.000), atau matikan toggle Minimal donasi."); return; }
    const f = familyPackageOf(e);
    f.name = f.name.trim() || "Family Package";
    f.size = Math.round(f.size); f.price = Math.round(f.price);
    if (f.enabled) {
      if ((e.packages || []).some((p) => p.active)) { alert("Family Package belum bisa dipakai bersama katalog paket. Matikan salah satunya."); return; }
      if (!(e.price > 0)) { alert("Family Package hanya untuk event berbayar. Isi harga event atau matikan Family Package."); return; }
      if (!(f.size >= 2 && f.size <= 10)) { alert("Jumlah peserta Family Package harus 2 sampai 10."); return; }
      if (!(f.price >= 1000)) { alert("Isi harga Family Package."); return; }
      if (f.price >= e.price * f.size) { alert("Harga Family Package harus lebih murah daripada " + f.size + " × harga normal (" + formatRupiah(e.price * f.size) + ")."); return; }
    } else if (!(f.size >= 2 && f.size <= 10)) f.size = 5;
    e.familyPackage = f;
    if (e.rpcDateEnd && !e.rpcDate) { alert("Isi tanggal mulai RPC."); return; }
    if (e.rpcDate && e.rpcDateEnd && e.rpcDateEnd < e.rpcDate) { alert("Tanggal selesai RPC tidak boleh sebelum tanggal mulai RPC."); return; }
    if (e.rpcDate && e.date && e.rpcDate > (e.dateEnd || e.date)) { alert("Tanggal RPC tidak boleh setelah pelaksanaan event."); return; }
    e.about = (typeof e.about === "string" ? e.about.split("\n") : e.about).map((x) => x.trim()).filter(Boolean);
    e.benefits = (typeof e.benefits === "string" ? e.benefits.split("\n") : e.benefits).map((x) => x.trim()).filter(Boolean);
    if (!e.about.length) e.about = [""];
    if (!e.benefits.length) e.benefits = [""];
    onSave(e);
  }

  const aboutText = Array.isArray(ev.about) ? ev.about.join("\n") : ev.about;
  const benefitsText = Array.isArray(ev.benefits) ? ev.benefits.join("\n") : ev.benefits;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-extrabold text-brand-dark">{initial.slug ? "Edit Event" : "Tambah Event"}</h2>
        <button onClick={onCancel} className="text-sm font-semibold text-ink/50 hover:text-ink">Batal</button>
      </div>

      {/* Poster preview (pratinjau versi lebar) */}
      {(() => {
        const previewImg = ev.imageWide || ev.imageSquare;
        return (
          <div className="relative overflow-hidden rounded-xl" style={{ aspectRatio: "16/7", backgroundImage: previewImg ? undefined : "linear-gradient(145deg," + ev.gradient[0] + "," + ev.gradient[1] + ")" }}>
            {previewImg && <img src={previewImg} alt="" className="absolute inset-0 h-full w-full object-cover" />}
            {previewImg && <div className="absolute inset-0" style={{ backgroundImage: "linear-gradient(to top, rgba(0,0,0,0.55), rgba(0,0,0,0.05) 55%, transparent)" }} />}
            <div className="relative flex h-full flex-col justify-between p-4 text-white">
              <div className="flex justify-between"><span className="text-[11px] font-extrabold uppercase tracking-widest opacity-90">YAKESMA</span><span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-semibold">{ev.category}</span></div>
              <div className="text-xl font-extrabold drop-shadow">{ev.title || "Judul Event"}</div>
            </div>
          </div>
        );
      })()}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><Text label="Judul Event" value={ev.title} onChange={setTitle} placeholder="mis. Kajian Akbar: Keajaiban Sedekah" /></div>
        <div className="sm:col-span-2">
          <Label>Slug (URL)</Label>
          <input className={inputCls} value={ev.slug} onChange={(e) => { setSlugTouched(true); set("slug", e.target.value); }} placeholder="otomatis-dari-judul" />
          <p className="mt-1 text-xs text-ink/45">Alamat: <code>#/event/{ev.slug || "..."}</code></p>
        </div>
        <Select label="Kategori" value={ev.category} onChange={(v) => set("category", v)} options={categories} />
        <Text label="Pemateri (opsional)" value={ev.speaker} onChange={(v) => set("speaker", v)} placeholder="mis. Ustadz Ahmad Zaki" />
        <Text label="Nama Lokasi" value={ev.location} onChange={(v) => set("location", v)} placeholder="mis. Masjid Raya Bintaro / Online (Zoom)" />
        <Text label="Kota" value={ev.city} onChange={(v) => set("city", v)} placeholder="mis. Jakarta / Online" />
        <div>
          <Label>Format Event</Label>
          <select className={inputCls} value={eventFormat(ev)} onChange={(e) => setEv((p) => ({ ...p, format: e.target.value, online: e.target.value === "online" }))}>
            <option value="offline">Offline — peserta datang ke lokasi</option>
            <option value="online">Online — virtual, lari di mana saja</option>
            <option value="hybrid">Hybrid — peserta memilih offline atau online</option>
          </select>
        </div>
        <div className="flex items-end pb-1"><Toggle label="Tampilkan sebagai unggulan" checked={!!ev.featured} onChange={(v) => set("featured", v)} /></div>
        <div className="sm:col-span-2 flex items-end pb-1">
          <Toggle label="Ada racepack (jersey + medali) — online: dikirim ke alamat, offline: diambil di RPC"
            checked={!!ev.requiresShipping} onChange={(v) => set("requiresShipping", v)} />
        </div>
        {(ev.packages || []).some((p) => p.active) && (
          <p className="sm:col-span-2 -mt-2 text-xs text-ink/45">Event ini memakai katalog paket — racepack ditentukan oleh medali/jersey di tiap paket, bukan oleh tombol di atas.</p>
        )}
        {eventFormat(ev) !== "online" && (ev.requiresShipping || (ev.packages || []).some((p) => p.active && (p.medal || p.jersey))) && (
          <div className="sm:col-span-2 space-y-3 rounded-xl border border-brand-100 bg-brand-50/40 p-3">
            <div>
              <p className="text-sm font-bold text-brand-dark">RPC — Pengambilan Racepack Peserta Offline</p>
              <p className="text-xs text-ink/55">
                Ditampilkan di halaman event, form pendaftaran, tiket, dan email peserta offline.
                {eventFormat(ev) === "hybrid" && " Peserta online tetap mendapat racepack lewat pengiriman ke alamatnya."}
                {" "}Kalau dikosongkan, peserta melihat "lokasi & jadwal RPC akan diumumkan panitia".
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Text label="Lokasi RPC" value={ev.rpcLocation} onChange={(v) => set("rpcLocation", v)} placeholder="mis. Masjid Agung Al-Azhar, Aula Lt. 2"
                hint="Tempat pengambilan racepack — boleh berbeda dari lokasi lari." />
              <Text label="Jam RPC" value={ev.rpcTime} onChange={(v) => set("rpcTime", v)} placeholder="mis. 10.00–20.00 WIB" />
              <Text label="Tanggal mulai RPC" type="date" value={ev.rpcDate || ""} onChange={(v) => set("rpcDate", v)}
                hint="Boleh sebelum hari pelaksanaan lari." />
              <Text label="Tanggal selesai RPC (opsional)" type="date" value={ev.rpcDateEnd || ""} onChange={(v) => set("rpcDateEnd", v)}
                hint="Isi kalau RPC lebih dari satu hari." />
              <div className="sm:col-span-2"><Text label="Alamat RPC" value={ev.rpcAddress} onChange={(v) => set("rpcAddress", v)} placeholder="Jl. Sisingamangaraja, Kebayoran Baru, Jakarta Selatan" /></div>
              <div className="sm:col-span-2"><Text label="Link Google Maps (opsional)" value={ev.rpcMapsUrl} onChange={(v) => set("rpcMapsUrl", v)} placeholder="https://maps.app.goo.gl/..." /></div>
              <div className="sm:col-span-2"><Area label="Catatan pengambilan (opsional)" value={ev.rpcNotes} onChange={(v) => set("rpcNotes", v)} rows={2}
                hint="mis. Tunjukkan kode tiket. Pengambilan diwakilkan wajib membawa screenshot tiket peserta." /></div>
            </div>
          </div>
        )}
        {ev.requiresShipping && (
          <div className="sm:col-span-2">
            <ImageUploadField
              label="Panduan Ukuran Jersey (opsional)"
              hint="Ditampilkan sebagai tautan 'Lihat Panduan Ukuran' di dekat pilihan ukuran jersey saat pendaftaran."
              value={ev.sizeChartImage}
              onChange={(v) => set("sizeChartImage", v)}
            />
          </div>
        )}
        {(ev.requiresShipping || (ev.packages || []).some((p) => p.jersey)) && (
          <div className="sm:col-span-2 rounded-xl border border-slate-200 p-4">
            <p className="text-sm font-bold text-ink/80">Tipe jersey</p>
            <p className="mt-0.5 text-xs text-ink/45">
              Centang tipe yang tersedia di event ini. Dua tipe dicentang: setiap peserta memilih. Satu tipe: tidak ada pilihan, tipe itu dicatat otomatis.
              Tambahan harga dihitung per jersey di atas harga tiket/paket; isi 0 bila tanpa tambahan.
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {SLEEVE_KEYS.map((k) => (
                <div key={k} className="rounded-lg border border-slate-200 p-3">
                  <label className="flex items-center gap-2 text-sm font-semibold text-ink/80">
                    <input type="checkbox" checked={sleeveOpts[k].active} onChange={(e) => setSleeve(k, { active: e.target.checked })} /> {SLEEVE_NAME[k]}
                  </label>
                  <div className={"mt-2 " + (sleeveOpts[k].active ? "" : "opacity-50")}>
                    <Num label="Tambahan harga per jersey (Rp)" value={sleeveOpts[k].price} onChange={(v) => setSleeve(k, { price: Math.max(0, Math.round(v) || 0) })} />
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-2 text-xs text-ink/45">
              {sleeveKinds.length === 2
                ? "Peserta memilih " + sleevePriceText("pendek") + " atau " + sleevePriceText("panjang") + "."
                : sleeveKinds.length === 1
                  ? "Semua jersey " + sleevePriceText(sleeveKinds[0]) + "; peserta tidak memilih."
                  : "Tidak ada tipe yang dicentang: tipe lengan tidak ditanyakan dan tidak dicatat."}
            </p>
            <p className="mt-5 text-sm font-bold text-ink/80">Tambahan harga ukuran</p>
            <p className="mt-0.5 text-xs text-ink/45">
              Tambahan per jersey untuk tiap ukuran (Rp), di atas harga tiket/paket dan terpisah dari tipe lengan. Isi 0 bila tanpa tambahan.
            </p>
            <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-7">
              {SHIRT_SIZES.map((sz) => (
                <label key={sz} className="block">
                  <span className="mb-1 block text-xs font-semibold text-ink/60">{sz}</span>
                  <input type="number" min="0" step="1000" aria-label={"Tambahan harga ukuran " + sz}
                    className={inputCls.replace("px-3", "px-2")}
                    value={sizePrice[sz]} onChange={(e) => setSizePrice(sz, e.target.value === "" ? 0 : Number(e.target.value))} />
                </label>
              ))}
            </div>
            <p className="mt-2 text-xs text-ink/45">
              {sizeSurchargeText(sizePrice) || "Semua ukuran tanpa tambahan harga."} Perubahan hanya berlaku untuk pendaftaran berikutnya.
            </p>
          </div>
        )}
        <div className="sm:col-span-2 space-y-3 rounded-xl border border-slate-200 p-4">
          <Toggle label="Kolom donasi tambahan" checked={!!ev.donationEnabled}
            onChange={(v) => setEv((p) => ({ ...p, donationEnabled: v }))} />
          {ev.donationEnabled && (
            <div className="space-y-3 border-l-2 border-brand-100 pl-4">
              <div>
                <Toggle label="Wajib diisi" checked={!!ev.donationRequired}
                  onChange={(v) => setEv((p) => ({ ...p, donationRequired: v }))} />
                <p className="mt-1 text-xs text-ink/45">{ev.donationRequired ? "Pendaftar harus berdonasi untuk bisa mendaftar." : "Pendaftar boleh tidak berdonasi."}</p>
              </div>
              <div>
                <Toggle label="Minimal donasi" checked={donationMinOn(ev)}
                  onChange={(v) => setEv((p) => ({ ...p, donationMinEnabled: v,
                    donationMin: v && !(Number(p.donationMin) >= 1000) ? 25000 : p.donationMin }))} />
                {donationMinOn(ev) && (
                  <div className="mt-2 max-w-md">
                    <Num label="Nominal minimal per pendaftaran (Rp)" value={ev.donationMin} onChange={(v) => set("donationMin", v)} min={1000}
                      hint={(ev.donationRequired ? "Pendaftar wajib berdonasi minimal angka ini." : "Boleh dikosongkan; bila diisi minimal angka ini.") +
                        " Berlaku per pendaftaran, bukan per peserta. Catatan minimal tampil di bawah judul kotak donasi."} />
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
        {ev.donationEnabled && (
          <div className="sm:col-span-2">
            <Text label="Judul Kotak Donasi" value={ev.donationTitle} onChange={(v) => set("donationTitle", v)} placeholder={ev.donationRequired ? "Donasi" : "Donasi Pohon Tambahan (Opsional)"}
              hint="Judul kotak donasi di form pendaftaran. Kosongkan untuk memakai judul bawaan." />
            <div className="mt-3">
              <Text label="Tujuan Donasi" value={ev.donationLabel} onChange={(v) => set("donationLabel", v)} placeholder="mis. Penanaman Pohon di Bali" />
            </div>
          </div>
        )}
        <div className="sm:col-span-2 flex items-end pb-1">
          <Toggle label="Aktifkan setor bukti lari, peringkat & e-sertifikat (lari virtual)"
            checked={!!ev.runSubmission} onChange={(v) => set("runSubmission", v)} />
        </div>
        {ev.runSubmission && (
          <div className="sm:col-span-2 grid grid-cols-2 gap-3 rounded-xl border border-brand-100 bg-brand-50/40 p-3">
            <Num label="Jarak minimal (km)" value={ev.runMinKm == null ? 5 : ev.runMinKm} onChange={(v) => set("runMinKm", v)} min={1}
              hint="Satu kali lari (single run)." />
            <Text label="Batas setor bukti lari (opsional)" type="date" value={ev.submissionEnd || ""} onChange={(v) => set("submissionEnd", v)}
              hint="Kosongkan = sama dengan tanggal selesai pelaksanaan." />
            <p className="col-span-2 text-xs text-ink/55">
              Peserta dengan tiket Lunas/Gratis bisa setor dari tanggal mulai pelaksanaan sampai batas setor, lewat menu
              "Setor Lari" di situs. Hasil langsung masuk peringkat; periksa & tolak yang tidak valid di tab Hasil Lari.
            </p>
            <CertificateSettings template={ev.certificateTemplate || ""} layout={ev.certificateLayout || null}
              onChange={(url, layout) => setEv((p) => ({ ...p, certificateTemplate: url, certificateLayout: layout }))} />
            <CertificateSettings template={ev.certificateTemplateAlt || ""} layout={ev.certificateLayoutAlt || null}
              title="Sertifikat versi nama saja (opsional)" defaultLayout={DEFAULT_CERT_LAYOUT_NAME_ONLY}
              hint={'Dipakai untuk peserta yang bukti larinya tidak menampilkan data lengkap. Tandai pesertanya di tab Hasil Lari, kolom Sertifikat. Tanpa template ini, semua peserta memakai template di atas.'}
              onChange={(url, layout) => setEv((p) => ({ ...p, certificateTemplateAlt: url, certificateLayoutAlt: layout }))} />
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Text label="Tanggal Mulai" type="date" value={ev.date} onChange={(v) => set("date", v)} />
          <Text label="Tanggal Selesai (opsional)" type="date" value={ev.dateEnd} onChange={(v) => set("dateEnd", v)}
            hint="Isi kalau pelaksanaan berbentuk rentang, mis. lari virtual." />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Text label="Mulai" value={ev.timeStart} onChange={(v) => set("timeStart", v)} placeholder="08:00" />
          <Text label="Selesai" value={ev.timeEnd} onChange={(v) => set("timeEnd", v)} placeholder="11:00" />
        </div>
        <div className="sm:col-span-2 grid grid-cols-2 gap-3">
          <Text label="Pendaftaran Dibuka (opsional)" type="date" value={ev.registrationStart} onChange={(v) => set("registrationStart", v)}
            hint="Kosongkan jika pendaftaran boleh kapan saja." />
          <Text label="Pendaftaran Ditutup (opsional)" type="date" value={ev.registrationEnd} onChange={(v) => set("registrationEnd", v)} />
        </div>
        <div className="sm:col-span-2">
          <Toggle label="Pre-launch: terima pendaftaran sebelum tanggal Pendaftaran Dibuka"
            checked={!!ev.preLaunch} onChange={(v) => set("preLaunch", v)} />
          <p className="mt-1 text-xs text-ink/45">
            Jika aktif, peserta sudah bisa mendaftar sekarang; tanggal "Pendaftaran Dibuka" hanya tampil sebagai info peluncuran resmi.
            Pendaftaran tetap otomatis ditutup setelah tanggal "Pendaftaran Ditutup".
          </p>
        </div>
        <div className="sm:col-span-2">
          <Toggle label="Syarat daftar: wajib unggah bukti follow Instagram"
            checked={!!ev.followProofRequired} onChange={(v) => set("followProofRequired", v)} />
          <p className="mt-1 text-xs text-ink/45">
            Jika aktif, formulir pendaftaran event ini menampilkan tombol follow akun Instagram lembaga (diatur di menu Pengaturan)
            dan kolom unggah screenshot buktinya; pendaftaran tanpa bukti ditolak. Buktinya bisa dibuka dari rincian peserta di menu Pendaftaran.
          </p>
        </div>
        <PackagesEditor slug={ev.slug} packages={ev.packages} onChange={(arr) => set("packages", arr)} hybrid={eventFormat(ev) === "hybrid"} />
        <Num label="Harga (Rp)" value={ev.price} onChange={(v) => set("price", v)} hint={(ev.packages || []).some((p) => p.active) ? "Tidak dipakai — event ini memakai katalog paket." : "0 = Gratis"} />
        <div className="grid grid-cols-2 gap-3">
          <Num label="Kuota" value={ev.quota} onChange={(v) => set("quota", v)} hint={eventFormat(ev) === "hybrid" ? "Kuota total online + offline." : undefined} />
          <Num label="Peserta tambahan (manual)" value={ev.registered} onChange={(v) => set("registered", v)}
            hint={"Terkonfirmasi otomatis (Lunas + Gratis): " + (ev.confirmedCount || 0) + ". Tampil di situs: " + ((ev.confirmedCount || 0) + (Number(ev.registered) || 0)) + " terisi."} />
        </div>
        {eventFormat(ev) === "hybrid" && (
          <div className="grid grid-cols-2 gap-3">
            <Num label="Kuota offline (opsional)" value={ev.offlineQuota || 0} onChange={(v) => set("offlineQuota", v)}
              hint="Batas peserta offline (kapasitas lokasi). 0 = hanya ikut kuota total." />
            <Num label="Kuota online (opsional)" value={ev.onlineQuota || 0} onChange={(v) => set("onlineQuota", v)}
              hint="0 = hanya ikut kuota total." />
          </div>
        )}
        <div className="sm:col-span-2 space-y-3 rounded-xl border border-slate-200 p-4">
          <Toggle label="Family Package" checked={fam.enabled}
            onChange={(v) => setFam({ enabled: v })} />
          <p className="text-xs text-ink/45">
            Satu pesanan berisi beberapa peserta dengan satu harga paket. Di form pendaftaran peserta memilih Reguler atau paket ini.
            Tambahan jersey, ongkir, dan donasi tetap dihitung di atas harga paket.
          </p>
          {fam.enabled && (
            <div className="space-y-3 border-l-2 border-brand-100 pl-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <Text label="Nama paket" value={fam.name} onChange={(v) => setFam({ name: v.slice(0, 40) })} placeholder="Family Package" />
                <Num label="Jumlah peserta" value={fam.size} min={2} onChange={(v) => setFam({ size: v })} />
                <Num label="Harga paket (Rp)" value={fam.price} onChange={(v) => setFam({ price: v })} />
              </div>
              <p className={"text-xs " + (famCatalog || !(famNormal > 0) || !(fam.price >= 1000) || fam.price >= famNormal ? "font-semibold text-orange" : "text-ink/55")}>
                {famCatalog ? "Tidak bisa dipakai bersama katalog paket. Matikan salah satunya."
                  : !(famNormal > 0) ? "Hanya untuk event berbayar. Isi harga event terlebih dahulu."
                  : !(fam.price >= 1000) ? "Isi harga paket."
                  : fam.price >= famNormal ? "Harga paket harus lebih murah daripada harga normal " + fam.size + " peserta (" + formatRupiah(famNormal) + ")."
                  : "Harga normal " + fam.size + " peserta " + formatRupiah(famNormal) + ", jadi peserta hemat " + formatRupiah(famNormal - fam.price) +
                    " (" + formatRupiah(Math.round(fam.price / fam.size)) + " per peserta)." +
                    (donationMinOn(ev) && ev.donationRequired ? " Ditambah donasi wajib minimal " + formatRupiah(Number(ev.donationMin) || 0) + " per pesanan." : "")}
              </p>
              {ev.slug && <p className="text-xs text-ink/45">Link yang langsung memilih paket ini: <code>#/event/{ev.slug}?paket=family</code></p>}
            </div>
          )}
        </div>
        <div className="sm:col-span-2"><Area label="Ringkasan singkat" value={ev.excerpt} onChange={(v) => set("excerpt", v)} rows={2} hint="1 kalimat, muncul di kartu & detail." /></div>
        <div className="sm:col-span-2"><Area label="Deskripsi" value={aboutText} onChange={(v) => set("about", v)} rows={4} hint="Satu paragraf per baris." /></div>
        <div className="sm:col-span-2"><Area label="Yang Anda Dapatkan" value={benefitsText} onChange={(v) => set("benefits", v)} rows={3} hint="Satu poin per baris." /></div>

        <GalleryUploadField
          label="Galeri Foto (opsional)"
          hint="Ditampilkan sebagai slide foto sebelum Deskripsi, di halaman detail event — dokumentasi event sebelumnya untuk menambah kepercayaan calon pendaftar. Maks 10 foto."
          max={10}
          value={ev.gallery}
          onChange={(arr) => set("gallery", arr)}
        />

        <ImageUploadField
          label="Gambar Kotak (opsional)"
          hint="Untuk kartu event di beranda & daftar event. Rekomendasi 1200×1200px (rasio 1:1)."
          value={ev.imageSquare}
          onChange={(url) => set("imageSquare", url)}
        />
        <ImageUploadField
          label="Gambar Lebar (opsional)"
          hint="Untuk halaman detail event & pratinjau saat dibagikan. Rekomendasi 1600×900px (rasio 16:9)."
          value={ev.imageWide}
          onChange={(url) => set("imageWide", url)}
        />
        <p className="sm:col-span-2 -mt-2 text-xs text-ink/45">
          Kalau cuma salah satu diisi, gambar itu dipakai untuk keduanya. Tanpa gambar sama
          sekali, poster memakai warna gradient di bawah. Format JPG/PNG/WEBP,
          maks 3MB per gambar.
        </p>
        <div className="sm:col-span-2">
          <Label>Warna poster</Label>
          <div className="flex flex-wrap gap-2">
            {GRADIENTS.map((g, i) => (
              <button key={i} type="button" onClick={() => set("gradient", g.slice())} title={g.join(" → ")}
                className={"h-9 w-14 rounded-lg border-2 " + (ev.gradient[0] === g[0] && ev.gradient[1] === g[1] ? "border-brand-dark" : "border-white shadow")}
                style={{ backgroundImage: "linear-gradient(145deg," + g[0] + "," + g[1] + ")" }} />
            ))}
            <div className="flex items-center gap-1">
              <input type="color" value={ev.gradient[0]} onChange={(e) => set("gradient", [e.target.value, ev.gradient[1]])} className="h-9 w-9 rounded" />
              <input type="color" value={ev.gradient[1]} onChange={(e) => set("gradient", [ev.gradient[0], e.target.value])} className="h-9 w-9 rounded" />
            </div>
          </div>
        </div>
      </div>

      <div className="flex gap-3 pt-2">
        <button onClick={save} className="rounded-xl bg-brand px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-600">Simpan Event</button>
        <button onClick={onCancel} className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-ink/70 hover:bg-slate-50">Batal</button>
      </div>
    </div>
  );
}

/* ============ EVENT LIST ============ */
function EventList({ data, setData, onEdit, onNew }) {
  const events = data.events;
  function move(i, dir) {
    const j = i + dir; if (j < 0 || j >= events.length) return;
    const arr = events.slice(); const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    setData({ ...data, events: arr });
  }
  function del(i) {
    if (!confirm("Hapus event \"" + events[i].title + "\"?")) return;
    setData({ ...data, events: events.filter((_, k) => k !== i) });
  }
  function dup(i) {
    const c = clone(events[i]); c.slug = ""; c.title = c.title + " (salinan)";
    const arr = events.slice(); arr.splice(i + 1, 0, c); setData({ ...data, events: arr });
  }
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-extrabold text-brand-dark">Event <span className="text-ink/40">({events.length})</span></h2>
        <button onClick={onNew} className="rounded-xl bg-brand px-4 py-2 text-sm font-bold text-white hover:bg-brand-600">+ Tambah Event</button>
      </div>
      {events.length === 0 && <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-ink/50">Belum ada event. Klik "Tambah Event".</p>}
      <div className="space-y-2.5">
        {events.map((e, i) => (
          <div key={e.slug || i} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
            {(e.imageSquare || e.imageWide) ? (
              <img src={e.imageSquare || e.imageWide} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
            ) : (
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-lg text-xl text-white" style={{ backgroundImage: "linear-gradient(145deg," + e.gradient[0] + "," + e.gradient[1] + ")" }}>{e.emoji}</div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="truncate font-bold text-ink">{e.title}</p>
                {e.featured && <span className="rounded bg-gold/20 px-1.5 py-0.5 text-[10px] font-bold text-orange">unggulan</span>}
              </div>
              <p className="truncate text-xs text-ink/55">{e.store
                ? e.category + " · " + formatTanggal(e.date) + (e.dateEnd ? " – " + formatTanggal(e.dateEnd) : "") + " · Toko (kelola di menu Toko)"
                : e.category + " · " + formatTanggal(e.date) + " · " + (eventFormat(e) === "offline" ? e.city : FORMAT_LABEL[eventFormat(e)]) + " · " + formatRupiah(e.price)}</p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button onClick={() => move(i, -1)} title="Naik" className="grid h-8 w-8 place-items-center rounded text-ink/50 hover:bg-slate-100">▲</button>
              <button onClick={() => move(i, 1)} title="Turun" className="grid h-8 w-8 place-items-center rounded text-ink/50 hover:bg-slate-100">▼</button>
              <button onClick={() => dup(i)} title="Duplikat" className="grid h-8 w-8 place-items-center rounded text-ink/50 hover:bg-slate-100">⧉</button>
              <button onClick={() => onEdit(i)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-ink/70 hover:bg-slate-50">Edit</button>
              <button onClick={() => del(i)} title="Hapus" className="grid h-8 w-8 place-items-center rounded text-orange hover:bg-orange/10"><TrashIcon /></button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ============ SETTINGS ============ */
/** Kategori event (dropdown di editor event & filter di situs). Kategori yang masih dipakai event tidak bisa dihapus. */
function CategoryEditor({ data, setData }) {
  const cats = data.categories && data.categories.length ? data.categories : FALLBACK_CATEGORIES;
  const [draft, setDraft] = useState("");
  function add() {
    const name = draft.trim().replace(/\s+/g, " ").slice(0, 60);
    if (!name) return;
    if (cats.some((c) => c.toLowerCase() === name.toLowerCase())) { alert("Kategori \"" + name + "\" sudah ada."); return; }
    setData({ ...data, categories: cats.concat(name) });
    setDraft("");
  }
  function remove(c) {
    const used = data.events.filter((e) => e.category === c).map((e) => e.title);
    if (used.length) { alert("Kategori \"" + c + "\" masih dipakai: " + used.join(", ") + ". Ganti kategori event tersebut dulu."); return; }
    if (cats.length <= 1) { alert("Minimal harus ada satu kategori."); return; }
    if (!confirm("Hapus kategori \"" + c + "\"?")) return;
    setData({ ...data, categories: cats.filter((x) => x !== c) });
  }
  return (
    <div>
      <Label>Kategori Event</Label>
      <div className="flex flex-wrap gap-2">
        {cats.map((c) => (
          <span key={c} className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white py-1 pl-3 pr-1 text-sm font-semibold text-ink/75">
            {c}
            <button type="button" onClick={() => remove(c)} title={"Hapus " + c} aria-label={"Hapus " + c}
              className="grid h-6 w-6 place-items-center rounded-full text-ink/35 hover:bg-orange/10 hover:text-orange">×</button>
          </span>
        ))}
      </div>
      <div className="mt-2 flex max-w-md gap-2">
        <input className={inputCls} value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }}
          placeholder="Kategori baru, mis. Running" />
        <button type="button" onClick={add} className="shrink-0 rounded-lg bg-brand px-4 py-2 text-sm font-bold text-white hover:bg-brand-600">Tambah</button>
      </div>
    </div>
  );
}

function Settings({ data, setData }) {
  const s = data.site || {};
  const setS = (k, v) => setData({ ...data, site: { ...s, [k]: v } });
  const colors = s.colors || { green: "#28a840", dark: "#185838", gold: "#f6b700", orange: "#f58634" };
  const setColor = (k, v) => setData({ ...data, site: { ...s, colors: { ...colors, [k]: v } } });
  return (
    <div className="space-y-6">
      <h2 className="text-lg font-extrabold text-brand-dark">Pengaturan Situs</h2>
      <CategoryEditor data={data} setData={setData} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Text label="Nama Brand" value={s.name} onChange={(v) => setS("name", v)} />
        <Text label="Tagline" value={s.tagline} onChange={(v) => setS("tagline", v)} />
        <div className="sm:col-span-2"><Area label="Intro (di beranda)" value={s.intro} onChange={(v) => setS("intro", v)} rows={2} /></div>
        <Text label="Nomor WhatsApp" value={s.whatsapp} onChange={(v) => setS("whatsapp", v)} placeholder="62812xxxxxxx (tanpa +, tanpa spasi)" />
        <Text label="Email" value={s.email} onChange={(v) => setS("email", v)} />
        <Text label="Instagram (username)" value={s.instagram} onChange={(v) => setS("instagram", v)} placeholder="yakesma.official" />
        <Text label="Website" value={s.website} onChange={(v) => setS("website", v)} />
        <div className="sm:col-span-2"><Text label="Alamat" value={s.address} onChange={(v) => setS("address", v)} /></div>
      </div>
      <div>
        <Label>Rekening untuk Transfer Manual</Label>
        <p className="mb-2 text-xs text-ink/45">Ditampilkan ke pendaftar event berbayar sebagai tujuan transfer.</p>
        <div className="grid gap-4 sm:grid-cols-3">
          <Text label="Nama Bank" value={s.bankName} onChange={(v) => setS("bankName", v)} placeholder="mis. Bank Syariah Indonesia (BSI)" />
          <Text label="Nomor Rekening" value={s.accountNumber} onChange={(v) => setS("accountNumber", v)} placeholder="1234567890" />
          <Text label="Atas Nama" value={s.accountHolder} onChange={(v) => setS("accountHolder", v)} placeholder="Yayasan YAKESMA" />
        </div>
      </div>
      <div>
        <Label>QRIS Pembayaran</Label>
        <div className="mb-2">
          <Toggle label="Aktifkan pembayaran QRIS" checked={!!s.qris && s.qrisEnabled !== false}
            onChange={(v) => setS("qrisEnabled", v)} />
        </div>
        <p className="mb-2 text-xs text-ink/45">
          Isi (teks) QRIS statis lembaga, diawali <span className="font-mono">000201</span>. Saat aktif, pendaftar event berbayar
          langsung melihat QRIS dengan nominal + kode unik (Rp1–999) terisi otomatis, dan tombol "Saya sudah bayar".
          Saat dimatikan, pendaftaran baru kembali ke pembayaran lewat CS WhatsApp / transfer; isi QRIS tetap tersimpan.
        </p>
        {s.qris && s.qrisEnabled === false && (
          <p className="mb-2 rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-ink/60">QRIS tersimpan tetapi sedang dimatikan.</p>
        )}
        <Area label="Payload QRIS" value={s.qris} onChange={(v) => setS("qris", v.replace(/[\r\n\t]+/g, ""))} rows={3} />
        {s.qris ? (
          qrisValid(s.qris) ? (
            <p className="mt-1 text-xs font-semibold text-brand-700">✓ QRIS valid — a.n. {qrisInfo(s.qris).merchant}{qrisInfo(s.qris).nmid ? " · NMID " + qrisInfo(s.qris).nmid : ""}</p>
          ) : (
            <p className="mt-1 text-xs font-semibold text-orange">✗ QRIS tidak valid (CRC tidak cocok / terpotong). Pengaturan tidak bisa disimpan sampai QRIS diperbaiki atau dikosongkan.</p>
          )
        ) : null}
      </div>
      <div>
        <Label>Meta Pixel & Conversions API</Label>
        <p className="mb-2 text-xs text-ink/45">Dari Events Manager Meta Business → Pixel → Settings. Kosongkan untuk mematikan tracking.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Text label="Pixel ID" value={s.pixelId} onChange={(v) => setS("pixelId", v)} placeholder="mis. 1234567890123456" />
        </div>
        <p className="mt-1 text-xs text-ink/45">Access Token untuk Conversions API (server) diisi terpisah oleh developer sebagai environment variable di Vercel — bukan di sini, karena itu rahasia.</p>
      </div>
      <div>
        <Label>Warna Brand</Label>
        <div className="flex flex-wrap gap-4">
          {[["green","Hijau utama"],["dark","Hijau tua"],["gold","Emas"],["orange","Oranye"]].map(([k, lbl]) => (
            <label key={k} className="flex items-center gap-2 text-sm">
              <input type="color" value={colors[k]} onChange={(e) => setColor(k, e.target.value)} className="h-9 w-9 rounded" />
              <span className="text-ink/70">{lbl}</span>
            </label>
          ))}
        </div>
        <p className="mt-2 text-xs text-ink/45">Logo diganti dengan menimpa file <code>yakesma-logo.png</code> / <code>yakesma-mark.png</code> di repo.</p>
      </div>
    </div>
  );
}

/* ============ PREVIEW ============ */
function Preview() {
  const [nonce, setNonce] = useState(Date.now());
  const [wide, setWide] = useState(true);
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-extrabold text-brand-dark">Pratinjau Langsung</h2>
        <div className="flex items-center gap-2">
          <button onClick={() => setWide(!wide)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-ink/70 hover:bg-slate-50">{wide ? "Tampilan HP" : "Tampilan desktop"}</button>
          <button onClick={() => setNonce(Date.now())} className="rounded-lg bg-brand px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-600">↻ Segarkan</button>
        </div>
      </div>
      <p className="text-xs text-ink/50">Menampilkan situs publik saat ini sebagai pengunjung baru — setiap perubahan yang tersimpan langsung terlihat di sini. Form pendaftaran bisa dicoba tanpa mengirim data.</p>
      <div className="mx-auto overflow-hidden rounded-xl border border-slate-300 bg-white transition-all" style={{ width: wide ? "100%" : "390px" }}>
        <iframe key={nonce} src={"../?preview=1&t=" + nonce} title="Pratinjau" className="h-[70vh] w-full" />
      </div>
    </div>
  );
}

/* ============ PENDAFTARAN (backend nyata: yakesma-api) ============ */
const API_BASE = "https://yakesma-event-api.vercel.app";
const API_TOKEN_KEY = "yakesma_admin_api_token";

function getApiToken() {
  try { return JSON.parse(sessionStorage.getItem(API_TOKEN_KEY) || "null"); } catch (e) { return null; }
}
function setApiToken(tok) { sessionStorage.setItem(API_TOKEN_KEY, JSON.stringify(tok)); }
function clearApiToken() { sessionStorage.removeItem(API_TOKEN_KEY); }

async function apiLogin(password) {
  try {
    const res = await fetch(API_BASE + "/api/admin/login", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: body.error || "Gagal masuk." };
    return { ok: true, token: body.token, expiresAt: body.expiresAt };
  } catch (e) {
    return { ok: false, error: "Tidak bisa terhubung ke server." };
  }
}

/** fetch ke yakesma-api dengan header Authorization otomatis dari token tersimpan. */
async function apiFetch(path, opts) {
  const tok = getApiToken();
  const headers = Object.assign({}, (opts && opts.headers) || {}, tok ? { Authorization: "Bearer " + tok.token } : {});
  const res = await fetch(API_BASE + path, Object.assign({}, opts, { headers }));
  if (res.status === 401) clearApiToken();
  return res;
}

/** Cabut SEMUA sesi admin (termasuk sesi ini) — dipakai kalau perangkat admin hilang/dipinjam. */
async function revokeAllSessions() {
  if (!confirm("Keluarkan semua perangkat yang sedang login admin, termasuk perangkat ini? Semua admin harus login ulang.")) return;
  const res = await apiFetch("/api/admin/revoke", { method: "POST" });
  if (!res.ok && res.status !== 401) { alert("Gagal mencabut sesi. Coba lagi."); return; }
  clearApiToken();
  location.reload();
}

/**
 * Kecilkan & padatkan gambar di browser sebelum diunggah — foto langsung dari HP
 * (kamera 4000×3000px, PNG multi-MB) kalau diunggah apa adanya bikin situs publik
 * lambat dimuat di internet lemah. Skala ke maks 1600px sisi terpanjang, encode
 * ulang jadi JPEG kualitas 82% (biasanya 1-3MB → 100-300KB, tanpa penurunan
 * kualitas yang kelihatan). Kalau gagal (browser lama tanpa dukungan canvas),
 * kirim file asli apa adanya — jangan sampai fitur upload jadi tak bisa dipakai.
 */
function compressImageForUpload(file, maxDim, quality) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        if (width >= height) { height = Math.round(height * (maxDim / width)); width = maxDim; }
        else { width = Math.round(width * (maxDim / height)); height = maxDim; }
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) { reject(new Error("canvas tidak didukung")); return; }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob) { reject(new Error("gagal memproses gambar")); return; }
          const name = (file.name || "gambar").replace(/\.[^.]+$/, "") + ".jpg";
          resolve(new File([blob], name, { type: "image/jpeg" }));
        },
        "image/jpeg",
        quality
      );
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("gagal membaca gambar")); };
    img.src = url;
  });
}

/** Unggah gambar thumbnail event, balikan {ok:true,url} atau {ok:false,error}. */
async function uploadEventImage(file) {
  try {
    let toUpload = file;
    try {
      toUpload = await compressImageForUpload(file, 1600, 0.82);
    } catch (e) {
      // kompresi gagal — lanjutkan dengan file asli, jangan gagalkan upload
    }
    const form = new FormData();
    form.append("file", toUpload);
    const res = await apiFetch("/api/content/image", { method: "POST", body: form });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: body.error || "Gagal mengunggah gambar." };
    return { ok: true, url: body.url };
  } catch (e) {
    return { ok: false, error: "Tidak bisa terhubung ke server." };
  }
}

// Sinkron dengan yakesma-api/src/lib/validate.ts dan yakesma-site/index.html —
// dipakai untuk menampilkan rincian biaya di panel Detail pendaftaran.
// Tarif ukuran kini diatur per event (sizeSurcharge). Pendaftaran menyimpan nominalnya sendiri
// (shirt_surcharge); tabel lama hanya untuk pendaftaran sebelum kolom itu ada.
const SHIRT_SIZE_SURCHARGE_LAMA = { S: 0, M: 0, L: 0, XL: 0, "2XL": 25000, "3XL": 50000, "4XL": 75000 };
const SLEEVE_LABEL = { pendek: "lengan pendek", panjang: "lengan panjang" };
/** "L (lengan panjang), 2XL (lengan pendek)" — ukuran + model lengan bila tercatat. */
function jerseyText(r) {
  const sleeves = Array.isArray(r.shirt_sleeves) ? r.shirt_sleeves : [];
  return sizesOf(r).map((sz, i) => sz + (sleeves[i] ? " (" + (SLEEVE_LABEL[sleeves[i]] || sleeves[i]) + ")" : "")).join(", ");
}
const REG_STATUS_LABEL = {
  free: { text: "Gratis", cls: "bg-brand-50 text-brand-700" },
  pending_transfer: { text: "Menunggu Konfirmasi", cls: "bg-gold/20 text-orange" },
  paid: { text: "Lunas", cls: "bg-brand text-white" },
  cancelled: { text: "Dibatalkan", cls: "bg-slate-200 text-ink/50" },
};
/* QRIS — sama dengan versi di index.html (situs), di sini hanya untuk validasi di Pengaturan. */
function qrisCrc16(str) {
  let crc = 0xffff;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}
function qrisTlv(str) {
  const out = [];
  for (let i = 0; i + 4 <= str.length; ) {
    const len = parseInt(str.slice(i + 2, i + 4), 10);
    if (isNaN(len)) return null;
    out.push([str.slice(i, i + 2), str.slice(i + 4, i + 4 + len)]);
    i += 4 + len;
  }
  return out;
}
function qrisValid(payload) {
  return typeof payload === "string" && /^000201/.test(payload) && payload.length > 12 &&
    payload.slice(-8, -4) === "6304" && qrisCrc16(payload.slice(0, -4)) === payload.slice(-4).toUpperCase();
}
function qrisInfo(payload) {
  const top = qrisTlv(payload) || [];
  const get = (t) => (top.find((x) => x[0] === t) || [])[1] || "";
  const sub = qrisTlv(get("51")) || [];
  return { merchant: get("59"), city: get("60"), nmid: (sub.find((x) => x[0] === "02") || [])[1] || "" };
}

function RegStatusBadge({ status }) {
  const s = REG_STATUS_LABEL[status] || REG_STATUS_LABEL.free;
  return <span className={"inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold " + s.cls}>{s.text}</span>;
}

function sizesOf(r) { return Array.isArray(r.shirt_sizes) ? r.shirt_sizes : (r.shirt_size ? [r.shirt_size] : []); }

/* ============ INPUT PESERTA KOLEKTIF (komunitas offline) ============ */
const emptyManualRow = () => ({ name: "", phone: "", email: "", quantity: 1, packageId: "", participationMode: "", shirtSizes: "", totalAmount: "", note: "" });
const MANUAL_COLS = ["name", "phone", "email", "quantity", "packageId", "shirtSizes", "participationMode", "totalAmount", "note"];

// Tempelan dari Excel/Google Sheets (kolom dipisah tab) atau teks dipisah titik koma.
function parseManualPaste(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) return [];
  const sep = lines.some((l) => l.includes("\t")) ? "\t" : ";";
  const rows = lines.map((l) => l.split(sep).map((c) => c.trim()));
  if (/^nama/i.test(rows[0][0] || "")) rows.shift();
  return rows.map((cells) => {
    const r = emptyManualRow();
    MANUAL_COLS.forEach((k, i) => { if (cells[i] != null && cells[i] !== "") r[k] = cells[i]; });
    r.quantity = parseInt(String(r.quantity).replace(/\D/g, ""), 10) || 1;
    r.phone = String(r.phone).replace(/\D/g, "");
    const m = String(r.participationMode).toLowerCase();
    r.participationMode = m.startsWith("on") || m.startsWith("vir") ? "online" : m.startsWith("off") ? "offline" : "";
    r.totalAmount = String(r.totalAmount).replace(/\D/g, "");
    return r;
  });
}

function ManualEntryPanel({ events, onClose, onSaved }) {
  const usable = (events || []).filter((e) => e.slug);
  const [eventSlug, setEventSlug] = useState(usable.length ? usable[0].slug : "");
  const [community, setCommunity] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("paid");
  const [defaultMode, setDefaultMode] = useState("offline");
  const [defaultPackageId, setDefaultPackageId] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [affiliateCode, setAffiliateCode] = useState("");
  const [rows, setRows] = useState([emptyManualRow()]);
  const [paste, setPaste] = useState("");
  const [showPaste, setShowPaste] = useState(false);
  const [check, setCheck] = useState(null); // hasil periksa terakhir { key, summary, rows }
  const [saved, setSaved] = useState([]); // baris yang sudah tersimpan (punya kode tiket)
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const ev = usable.find((e) => e.slug === eventSlug) || null;
  const hybrid = ev ? eventFormat(ev) === "hybrid" : false;
  const packages = ev && Array.isArray(ev.packages) ? ev.packages.filter((p) => p.id && p.name) : [];
  const anyShipping = ev && (eventFormat(ev) === "online" || hybrid);

  function payload(dryRun, list) {
    return {
      eventSlug, community: community.trim(), paymentStatus, defaultMode: hybrid ? defaultMode : "", defaultPackageId,
      shippingAddress: shippingAddress.trim(), affiliateCode: affiliateCode.trim(), dryRun,
      rows: (list || rows).map((r) => Object.assign({}, r, { totalAmount: String(r.totalAmount).trim() === "" ? null : r.totalAmount })),
    };
  }
  const currentKey = JSON.stringify(payload(false));
  const checked = check && check.key === currentKey;

  function setRow(i, patch) { setRows((list) => list.map((r, j) => (j === i ? Object.assign({}, r, patch) : r))); }
  function addPasted() {
    const parsed = parseManualPaste(paste);
    if (!parsed.length) { alert("Tidak ada baris yang terbaca."); return; }
    setRows((list) => list.filter((r) => r.name.trim()).concat(parsed));
    setPaste(""); setShowPaste(false);
  }

  async function send(dryRun) {
    setError("");
    if (!eventSlug) { setError("Pilih event."); return; }
    if (!community.trim()) { setError("Isi nama komunitas/sumber pendaftaran."); return; }
    // Baris kosong dibuang dulu supaya nomor baris di hasil periksa sama dengan tabel.
    const filled = rows.filter((r) => r.name.trim() || r.phone || r.email);
    if (!filled.length) { setError("Isi minimal satu peserta."); return; }
    if (filled.length !== rows.length) setRows(filled);
    const key = JSON.stringify(payload(false, filled));
    setBusy(true);
    const res = await apiFetch("/api/registrations/manual", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload(dryRun, filled)),
    });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (res.status === 401) { location.reload(); return; }
    if (!res.ok) { setError(body.error || "Gagal memproses data."); return; }
    if (dryRun) { setCheck({ key, summary: body.summary, rows: body.rows }); return; }
    // Baris tersimpan dipindah ke daftar hasil; baris gagal tetap di editor beserta alasannya.
    const ok = body.rows.filter((r) => r.ticketCode);
    const failed = body.rows.filter((r) => !r.ticketCode);
    setSaved((s) => s.concat(ok));
    const left = failed.map((r) => filled[r.index]);
    setRows(left.length ? left : [emptyManualRow()]);
    setCheck(failed.length ? { key: "stale", summary: null, rows: failed.map((r, i) => Object.assign({}, r, { index: i })) } : null);
    if (ok.length) onSaved();
  }

  function copySaved() {
    const text = (ev ? ev.title + " — " : "") + "Kolektif " + community.trim() + "\n" +
      saved.map((r, i) => (i + 1) + ". " + r.name + " — " + r.ticketCode + (r.quantity > 1 ? " (" + r.quantity + " peserta)" : "")).join("\n");
    navigator.clipboard.writeText(text).then(() => alert("Daftar kode tiket disalin."), () => alert("Gagal menyalin."));
  }

  const reportOf = (i) => (check && check.rows ? check.rows.find((r) => r.index === i) : null);
  const cell = "w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs outline-none focus:border-brand";

  return (
    <div className="space-y-4 rounded-xl border border-brand-100 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-bold text-brand-dark">Tambah peserta kolektif</h3>
          <p className="text-xs text-ink/55">Untuk peserta yang mendaftar & membayar lewat komunitas/koordinator offline. Langsung tercatat Lunas, ikut kuota event, dan tidak mengirim email/WhatsApp ke peserta.</p>
        </div>
        <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-ink/70 hover:bg-slate-50">Tutup</button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <Label>Event</Label>
          <select className={inputCls} value={eventSlug} onChange={(e) => { setEventSlug(e.target.value); setDefaultPackageId(""); }}>
            {usable.map((e) => <option key={e.slug} value={e.slug}>{e.title}</option>)}
          </select>
        </div>
        <Text label="Nama komunitas / sumber" value={community} onChange={setCommunity} placeholder="mis. Komunitas SEKAR JICT" hint="Tercatat di kolom status (via Admin) & catatan." />
        <div>
          <Label>Status pembayaran</Label>
          <select className={inputCls} value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value)}>
            <option value="paid">Lunas (sudah dibayar lewat komunitas)</option>
            <option value="free">Gratis</option>
          </select>
        </div>
        {packages.length > 0 && (
          <div>
            <Label>Paket bawaan</Label>
            <select className={inputCls} value={defaultPackageId} onChange={(e) => setDefaultPackageId(e.target.value)}>
              <option value="">{packages.length === 1 ? packages[0].name : "— pilih per baris —"}</option>
              {packages.map((p) => <option key={p.id} value={p.id}>{p.name} · {formatRupiah(p.price)}{p.active ? "" : " (nonaktif)"}</option>)}
            </select>
          </div>
        )}
        {hybrid && (
          <div>
            <Label>Cara ikut bawaan</Label>
            <select className={inputCls} value={defaultMode} onChange={(e) => setDefaultMode(e.target.value)}>
              <option value="offline">Offline (racepack diambil di RPC)</option>
              <option value="online">Online (racepack dikirim)</option>
            </select>
          </div>
        )}
        <Text label="Kode affiliate (opsional)" value={affiliateCode} onChange={(v) => setAffiliateCode(v.toUpperCase().replace(/[^A-Z0-9]/g, ""))} placeholder="mis. JICT" hint="Kalau komunitas ini affiliate, pesertanya ikut terhitung di dashboard-nya." />
        {anyShipping && (
          <div className="sm:col-span-2 lg:col-span-3">
            <Text label="Alamat kirim racepack kolektif (opsional, peserta online)" value={shippingAddress} onChange={setShippingAddress}
              placeholder="mis. Kantor JICT, Jl. Digul No.1, Tanjung Priok, Jakarta Utara 14310 (u.p. Koordinator)" hint="Dipakai untuk semua peserta online di daftar ini (racepack dikirim kolektif ke alamat ini)." />
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setShowPaste((v) => !v)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-ink/70 hover:bg-slate-50">{showPaste ? "Batal tempel" : "Tempel dari Excel / Sheets"}</button>
        <button type="button" onClick={() => setRows((l) => l.concat(emptyManualRow()))} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-ink/70 hover:bg-slate-50">+ Baris</button>
        <span className="text-xs text-ink/45">{rows.length} baris</span>
      </div>
      {showPaste && (
        <div className="space-y-2 rounded-lg bg-slate-50 p-3">
          <p className="text-xs text-ink/60">Salin sel dari spreadsheet dengan urutan kolom: <b>Nama · WhatsApp · Email · Jumlah · Paket · Ukuran jersey · Cara ikut · Total dibayar · Catatan</b>. Kolom boleh kosong, baris judul dilewati otomatis. Ukuran jersey untuk beberapa peserta dipisah koma (mis. <span className="font-mono">L, M</span>).</p>
          <textarea value={paste} onChange={(e) => setPaste(e.target.value)} rows={6} className={inputCls + " font-mono text-xs"} placeholder={"Budi Santoso\t081234567890\t\t2\tPaket C\tL, M\toffline"} />
          <button type="button" onClick={addPasted} className="rounded-lg bg-brand px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-600">Masukkan ke tabel</button>
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="w-full min-w-[900px] text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left text-[10px] uppercase tracking-wide text-ink/45">
              <th className="px-2 py-1.5 w-6">#</th>
              <th className="px-2 py-1.5">Nama*</th>
              <th className="px-2 py-1.5">WhatsApp</th>
              <th className="px-2 py-1.5">Email</th>
              <th className="px-2 py-1.5 w-14">Jml</th>
              {packages.length > 0 && <th className="px-2 py-1.5">Paket</th>}
              {hybrid && <th className="px-2 py-1.5">Cara ikut</th>}
              <th className="px-2 py-1.5">Ukuran jersey</th>
              <th className="px-2 py-1.5">Total dibayar</th>
              <th className="px-2 py-1.5">Catatan</th>
              <th className="px-2 py-1.5 w-8"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const rep = reportOf(i);
              return (
                <React.Fragment key={i}>
                  <tr className={"border-b border-slate-100 align-top " + (rep && !rep.ok ? "bg-orange/5" : "")}>
                    <td className="px-2 py-1.5 text-ink/40">{i + 1}</td>
                    <td className="px-2 py-1.5"><input className={cell} value={r.name} onChange={(e) => setRow(i, { name: e.target.value })} /></td>
                    <td className="px-2 py-1.5"><input className={cell} value={r.phone} inputMode="numeric" onChange={(e) => setRow(i, { phone: e.target.value.replace(/\D/g, "").slice(0, 15) })} placeholder="opsional" /></td>
                    <td className="px-2 py-1.5"><input className={cell} value={r.email} onChange={(e) => setRow(i, { email: e.target.value.trim() })} placeholder="opsional" /></td>
                    <td className="px-2 py-1.5"><input className={cell} type="number" min="1" max="20" value={r.quantity} onChange={(e) => setRow(i, { quantity: parseInt(e.target.value, 10) || 1 })} /></td>
                    {packages.length > 0 && (
                      <td className="px-2 py-1.5">
                        <select className={cell} value={packages.some((p) => p.id === r.packageId) ? r.packageId : r.packageId ? "__raw" : ""} onChange={(e) => setRow(i, { packageId: e.target.value })}>
                          <option value="">(bawaan)</option>
                          {r.packageId && !packages.some((p) => p.id === r.packageId) && <option value="__raw">{r.packageId}</option>}
                          {packages.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                        </select>
                      </td>
                    )}
                    {hybrid && (
                      <td className="px-2 py-1.5">
                        <select className={cell} value={r.participationMode} onChange={(e) => setRow(i, { participationMode: e.target.value })}>
                          <option value="">(bawaan)</option>
                          <option value="offline">Offline</option>
                          <option value="online">Online</option>
                        </select>
                      </td>
                    )}
                    <td className="px-2 py-1.5"><input className={cell} value={r.shirtSizes} onChange={(e) => setRow(i, { shirtSizes: e.target.value.toUpperCase() })} placeholder="mis. L, M" /></td>
                    <td className="px-2 py-1.5"><input className={cell} value={r.totalAmount} inputMode="numeric" onChange={(e) => setRow(i, { totalAmount: e.target.value.replace(/\D/g, "") })} placeholder="harga paket" /></td>
                    <td className="px-2 py-1.5"><input className={cell} value={r.note} onChange={(e) => setRow(i, { note: e.target.value })} /></td>
                    <td className="px-2 py-1.5">
                      <button type="button" title="Hapus baris" onClick={() => setRows((l) => (l.length > 1 ? l.filter((_, j) => j !== i) : [emptyManualRow()]))} className="grid h-6 w-6 place-items-center rounded text-orange hover:bg-orange/10"><TrashIcon /></button>
                    </td>
                  </tr>
                  {rep && (rep.error || rep.warnings.length > 0 || rep.ok) && (
                    <tr className="border-b border-slate-100">
                      <td></td>
                      <td colSpan={20} className="px-2 pb-1.5 text-[11px]">
                        {rep.error ? <span className="font-semibold text-orange">{rep.error}</span>
                          : <span className="text-brand-dark">Siap: {rep.quantity} peserta{rep.packageName ? " · " + rep.packageName : ""}{hybrid ? " · " + rep.participationMode : ""} · {formatRupiah(rep.totalAmount)}</span>}
                        {rep.warnings.map((w, k) => <span key={k} className="ml-2 text-amber-700">· {w}</span>)}
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {error && <p className="rounded-lg bg-orange/10 px-3 py-2 text-sm text-orange">{error}</p>}
      {checked && check.summary && (
        <p className="text-sm text-ink/70">
          <b>{check.summary.okRows}</b> dari {check.summary.rows} baris siap disimpan · {check.summary.participants} peserta · total {formatRupiah(check.summary.totalAmount)}
          {check.summary.okRows < check.summary.rows && <span className="text-orange"> · perbaiki atau hapus baris yang bermasalah, baris itu tidak ikut disimpan</span>}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={() => send(true)} className="rounded-lg border border-brand px-4 py-2 text-sm font-bold text-brand hover:bg-brand-50 disabled:opacity-50">{busy && !checked ? "Memeriksa…" : "Periksa data"}</button>
        <button type="button" disabled={busy || !checked || !check.summary || check.summary.okRows === 0}
          onClick={() => { if (confirm("Simpan " + check.summary.okRows + " pendaftaran (" + check.summary.participants + " peserta) dari " + community.trim() + " sebagai " + (paymentStatus === "free" ? "Gratis" : "Lunas") + "?")) send(false); }}
          className="rounded-lg bg-brand px-4 py-2 text-sm font-bold text-white hover:bg-brand-600 disabled:opacity-40">
          {busy && checked ? "Menyimpan…" : checked && check.summary ? "Simpan " + check.summary.okRows + " baris" : "Simpan"}
        </button>
        {!checked && <span className="self-center text-xs text-ink/45">Periksa data dulu sebelum menyimpan.</span>}
      </div>

      {saved.length > 0 && (
        <div className="space-y-2 rounded-lg border border-brand-100 bg-brand-50/50 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-bold text-brand-dark">{saved.length} pendaftaran tersimpan</p>
            <button type="button" onClick={copySaved} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-ink/70 hover:bg-slate-50">Salin daftar kode tiket</button>
          </div>
          <ol className="grid gap-x-4 gap-y-0.5 text-xs sm:grid-cols-2">
            {saved.map((r, i) => <li key={r.ticketCode}>{i + 1}. {r.name} — <span className="font-mono font-semibold">{r.ticketCode}</span>{r.quantity > 1 ? " (" + r.quantity + " peserta)" : ""}</li>)}
          </ol>
          <p className="text-[11px] text-ink/50">Peserta bisa melihat tiketnya di menu Event Saya dengan nomor WhatsApp atau kode tiket ini.</p>
        </div>
      )}
    </div>
  );
}

/** Rincian pesanan toko pada satu baris pendaftaran (kolom order_items), atau null. */
function orderOf(r) {
  const o = r && r.order_items;
  return o && Array.isArray(o.items) && o.items.length ? o : null;
}
const orderQty = (o) => o.items.reduce((s, i) => s + (Number(i.qty) || 0), 0);

function PendaftaranPanel({ initialAffiliate, initialEvent, events }) {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [affiliate, setAffiliate] = useState(initialAffiliate || "");
  const [mode, setMode] = useState("");
  const [racepack, setRacepack] = useState("");
  const [eventSlug, setEventSlug] = useState(initialEvent || "");
  // Filter yang sedang TAMPIL di tabel (hasil "Cari" terakhir) — dipakai ekspor CSV supaya isinya sama dengan tabel.
  const [applied, setApplied] = useState("");
  const [editPhone, setEditPhone] = useState(null); // { id, value } saat nomor WhatsApp sedang dibetulkan
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const PAGE_SIZE = 50;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  // Isi kolom filter di atas tabel → parameter API. Dipakai daftar dan ekspor CSV.
  function filterParams() {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (eventSlug) params.set("eventSlug", eventSlug);
    if (status) params.set("status", status);
    if (affiliate) params.set("affiliate", affiliate);
    if (mode) params.set("mode", mode);
    if (racepack) params.set("racepack", racepack);
    return params;
  }

  async function load(targetPage) {
    const p = targetPage || page;
    setLoading(true); setError("");
    const params = filterParams();
    const terpakai = params.toString();
    params.set("page", String(p));
    params.set("pageSize", String(PAGE_SIZE));
    setPage(p);
    const res = await apiFetch("/api/registrations?" + params.toString());
    if (res.status === 401) { location.reload(); return; }
    const body = await res.json().catch(() => ({}));
    if (!res.ok) { setError(body.error || "Gagal memuat data."); setLoading(false); return; }
    setItems(body.items || []); setTotal(body.total || 0); setApplied(terpakai); setLoading(false);
  }

  useEffect(() => { load(); }, []);

  // Betulkan nomor WhatsApp peserta (salah ketik saat mendaftar). Pemeriksaan akhir ada di server.
  async function simpanNomor(r) {
    const baru = ((editPhone && editPhone.value) || "").trim();
    if (!baru) { alert("Nomor WhatsApp baru wajib diisi."); return; }
    if (baru === String(r.phone || "")) { setEditPhone(null); return; }
    if (!confirm("Ganti nomor WhatsApp " + r.ticket_code + " (" + r.name + ")?\n\n" + (r.phone || "(kosong)") + "\nmenjadi\n" + baru + "\n\nPesan WhatsApp yang sudah terkirim ke nomor lama tidak dikirim ulang otomatis.")) return;
    setBusyId(r.id);
    const res = await apiFetch("/api/registrations/" + r.id, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: baru }),
    });
    setBusyId(null);
    if (res.status === 401) { location.reload(); return; }
    const b = await res.json().catch(() => ({}));
    if (!res.ok) { alert(b.error || "Gagal menyimpan nomor WhatsApp."); return; }
    setEditPhone(null);
    // Cukup baris ini yang diperbarui, supaya posisi gulir dan halaman tidak berubah.
    setItems((list) => list.map((x) => (x.id === r.id ? Object.assign({}, x, { phone: b.phone }) : x)));
  }

  async function ubahStatus(id, paymentStatus) {
    if (paymentStatus === "cancelled" && !confirm("Batalkan pendaftaran ini?")) return;
    setBusyId(id);
    const res = await apiFetch("/api/registrations/" + id, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paymentStatus, confirmedBy: "Admin" }),
    });
    setBusyId(null);
    if (!res.ok) { const b = await res.json().catch(() => ({})); alert(b.error || "Gagal mengubah status."); return; }
    load();
  }

  async function aturAffiliate(r) {
    const v = await tanya("Kode affiliate untuk " + r.ticket_code + " (kosongkan untuk melepas):", r.affiliate_code || "");
    if (v === null) return;
    setBusyId(r.id);
    const res = await apiFetch("/api/registrations/" + r.id, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ affiliateCode: v.trim() ? v.trim().toUpperCase() : null }),
    });
    setBusyId(null);
    if (!res.ok) { const b = await res.json().catch(() => ({})); alert(b.error || "Gagal menyimpan affiliate."); return; }
    load();
  }

  // Kirim ulang email ke peserta. Yang dikirim mengikuti status: lunas → "Pembayaran diterima",
  // gratis → "Pendaftaran berhasil", belum bayar → "Selesaikan pembayaran".
  // Alamat tujuan ditampilkan dulu dan boleh dibetulkan; pembetulan ikut mengganti alamat di pendaftaran.
  async function kirimUlangEmail(r) {
    const jenis = r.payment_status === "paid" ? "Pembayaran diterima" : r.payment_status === "free" ? "Pendaftaran berhasil" : "Selesaikan pembayaran";
    const lama = String(r.email || "").toLowerCase();
    const v = await tanya("Kirim ulang email \"" + jenis + "\" untuk " + r.ticket_code + " (" + r.name + ").\n\nAlamat tujuan (betulkan di sini kalau salah ketik):", /\.local$/.test(lama) ? "" : lama);
    if (v === null) return;
    const tujuan = v.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(tujuan) || /\.local$/.test(tujuan)) { alert("Alamat email belum benar."); return; }
    const berubah = tujuan !== lama;
    if (berubah && !confirm("Alamat email pendaftaran " + r.ticket_code + " akan DIGANTI:\n\n" + (lama || "(kosong)") + "\nmenjadi\n" + tujuan + "\n\nPeserta memakai alamat baru ini untuk cek tiket dan setor lari. Lanjutkan?")) return;
    setBusyId(r.id);
    const res = await apiFetch("/api/registrations/" + r.id + "/resend-email", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(berubah ? { email: tujuan } : {}),
    });
    setBusyId(null);
    const b = await res.json().catch(() => ({}));
    if (res.status === 401) { location.reload(); return; }
    if (!res.ok) { alert(b.error || "Gagal mengirim ulang email."); if (b.emailChanged) load(page); return; }
    alert("Email \"" + jenis + "\" dikirim ke " + b.email + ".");
    if (b.emailChanged) load(page);
  }

  // Racepack: tandai diambil di RPC (cek kode tiket peserta dulu) / dikirim dengan nomor resi, atau batalkan tandanya.
  async function aturRacepack(r, next) {
    let note = null;
    if (next === "picked_up") {
      const v = await tanya("Racepack " + r.ticket_code + " — " + r.name + " (" + r.quantity + " peserta" + (sizesOf(r).length ? ", jersey " + jerseyText(r) : "") + ").\n\nNama pengambil (kosongkan jika peserta sendiri):", "");
      if (v === null) return;
      note = v.trim() || null;
    } else if (next === "shipped") {
      const v = await tanya("Nomor resi pengiriman " + (orderOf(r) ? "pesanan " : "racepack ") + r.ticket_code + ":", r.racepack_note || "");
      if (v === null) return;
      if (!v.trim()) { alert("Nomor resi wajib diisi."); return; }
      note = v.trim();
    } else if (!confirm("Batalkan tanda racepack " + r.ticket_code + "?")) return;
    setBusyId(r.id);
    const res = await apiFetch("/api/registrations/" + r.id, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ racepackStatus: next, racepackNote: note }),
    });
    setBusyId(null);
    if (!res.ok) { const b = await res.json().catch(() => ({})); alert(b.error || "Gagal menyimpan status racepack."); }
    load();
  }

  // Cara ikut: peserta online pindah menjadi offline (event hybrid). Racepack ikut jadi "ambil di RPC".
  const hybridSlugs = new Set((events || []).filter((e) => eventFormat(e) === "hybrid").map((e) => e.slug));
  const bisaKeOffline = (r) =>
    r.participation_mode === "online" && hybridSlugs.has(r.event_slug) && r.payment_status !== "cancelled" && !r.racepack_status;
  async function ubahKeOffline(r) {
    const pesan = "Ubah " + r.ticket_code + " (" + r.name + ") dari ONLINE menjadi OFFLINE?\n\n"
      + (r.racepack_method ? "- Racepack tidak lagi dikirim: peserta mengambil sendiri di RPC.\n" : "")
      + "- Total pembayaran tidak berubah" + (r.address ? " (ongkir yang sudah termasuk tidak dikembalikan otomatis)" : "") + ".\n"
      + "- Peserta tidak diberi tahu otomatis, kabari lewat WhatsApp.\n"
      + "- Perubahan ini tidak bisa dibalik dari panel admin.";
    if (!confirm(pesan)) return;
    setBusyId(r.id);
    const res = await apiFetch("/api/registrations/" + r.id, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ participationMode: "offline" }),
    });
    setBusyId(null);
    if (!res.ok) { const b = await res.json().catch(() => ({})); alert(b.error || "Gagal mengubah cara ikut."); }
    load();
  }

  // Ekspor mengikuti filter yang sedang TAMPIL di tabel (semua halaman), bukan isi kolom yang belum dicari.
  async function ekspor() {
    const res = await apiFetch("/api/registrations/export" + (applied ? "?" + applied : ""));
    if (res.status === 401) { location.reload(); return; }
    if (!res.ok) { alert("Gagal mengekspor."); return; }
    const text = await res.text();
    const ap = new URLSearchParams(applied);
    const slugTerpakai = ap.get("eventSlug");
    ap.delete("eventSlug");
    download("pendaftaran-" + (slugTerpakai || "yakesma") + (ap.toString() ? "-terfilter" : "") + ".csv", text, "text/csv;charset=utf-8");
  }
  const filterBelumDiterapkan = !loading && filterParams().toString() !== applied;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-extrabold text-brand-dark">Pendaftaran <span className="text-ink/40">({total})</span></h2>
        <div className="flex items-center gap-2">
          {!adding && <button onClick={() => setAdding(true)} className="rounded-lg bg-brand px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-600">+ Tambah peserta</button>}
          <button onClick={ekspor} disabled={loading}
            title={applied ? "Mengunduh " + total + " pendaftaran sesuai filter yang tampil di tabel" : "Mengunduh semua pendaftaran"}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-ink/70 hover:bg-slate-50 disabled:opacity-50">{applied ? "Ekspor CSV (" + total + ")" : "Ekspor CSV"}</button>
        </div>
      </div>
      {adding && <ManualEntryPanel events={events} onClose={() => setAdding(false)} onSaved={() => load(1)} />}

      <div className="flex flex-wrap gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && load(1)}
          placeholder="Cari nama/email/telepon/kode tiket, atau nominal mutasi (mis. 128047)…" className={inputCls + " min-w-[240px] max-w-xl flex-1"} />
        <select value={eventSlug} onChange={(e) => setEventSlug(e.target.value)} aria-label="Saring menurut event" className={inputCls + " max-w-[240px]"}>
          <option value="">Semua event</option>
          {(events || []).map((e) => <option key={e.slug} value={e.slug}>{e.title}</option>)}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className={inputCls + " max-w-[220px]"}>
          <option value="">Semua status</option>
          <option value="free">Gratis</option>
          <option value="pending_transfer">Menunggu Konfirmasi</option>
          <option value="claimed">Sudah bayar (cek mutasi)</option>
          <option value="paid">Lunas</option>
          <option value="cancelled">Dibatalkan</option>
        </select>
        <input value={affiliate} onChange={(e) => setAffiliate(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} onKeyDown={(e) => e.key === "Enter" && load(1)}
          placeholder="Kode affiliate" className={inputCls + " max-w-[150px] font-mono"} />
        <select value={mode} onChange={(e) => setMode(e.target.value)} className={inputCls + " max-w-[170px]"}>
          <option value="">Semua cara ikut</option>
          <option value="offline">Offline</option>
          <option value="online">Online</option>
        </select>
        <select value={racepack} onChange={(e) => setRacepack(e.target.value)} className={inputCls + " max-w-[220px]"}>
          <option value="">Racepack: semua</option>
          <option value="pickup_pending">Belum diambil di RPC</option>
          <option value="shipping_pending">Belum dikirim</option>
          <option value="done">Sudah diambil/dikirim</option>
        </select>
        <button onClick={() => load(1)} className="rounded-lg bg-brand px-4 py-2 text-sm font-bold text-white hover:bg-brand-600">Cari</button>
        {filterBelumDiterapkan && <span className="self-center text-xs font-semibold text-orange">Filter diubah, klik Cari untuk menerapkan.</span>}
      </div>

      {error && <p className="rounded-lg bg-orange/10 px-3 py-2 text-sm text-orange">{error}</p>}
      {loading ? (
        <p className="py-8 text-center text-sm text-ink/40">Memuat…</p>
      ) : items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-ink/50">{applied ? "Tidak ada pendaftaran yang cocok dengan filter ini." : "Belum ada pendaftaran."}</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[1040px] text-sm">
            <thead>
              <tr className="whitespace-nowrap border-b border-slate-200 text-left text-xs uppercase tracking-wide text-ink/40">
                <th className="min-w-[224px] px-3 py-2">Pendaftar</th>
                <th className="min-w-[170px] px-3 py-2">Event</th>
                <th className="px-3 py-2">Qty</th>
                <th className="px-3 py-2">Total</th>
                <th className="px-3 py-2">Kode</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Racepack / Kirim</th>
                <th className="px-3 py-2">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {items.map((r) => {
                const hasShipping = !!r.address;
                const donationAmount = Number(r.donation_amount) || 0;
                const sizesArr = sizesOf(r);
                // Domisili tanpa alamat kirim (mis. kelas gratis yang menanyakan provinsi & kota peserta).
                const domicile = !hasShipping ? [r.city, r.province].filter(Boolean).join(", ") : "";
                const hasFollowProof = !!r.follow_proof_path;
                const order = orderOf(r);
                const hasDetail = hasShipping || donationAmount > 0 || sizesArr.length > 0 || !!domicile || hasFollowProof || !!order;
                const expanded = expandedId === r.id;
                const settled = r.payment_status === "paid" || r.payment_status === "free";
                const shirtSurcharge = r.shirt_surcharge != null
                  ? Number(r.shirt_surcharge) || 0
                  : sizesArr.reduce((sum, sz) => sum + (SHIRT_SIZE_SURCHARGE_LAMA[sz] || 0), 0);
                // Ongkir = sisa total setelah tiket, tambahan jersey, dan donasi — selalu sama dengan yang ditagih server.
                const uniqueCode = Number(r.unique_code) || 0;
                const shippingFee = hasShipping ? Math.max(0, r.total_amount - r.unit_price * r.quantity - shirtSurcharge - donationAmount - uniqueCode) : 0;
                return (
                  <React.Fragment key={r.id}>
                    <tr className="border-b border-slate-100 last:border-0">
                      <td className="px-3 py-2">
                        <p className="font-semibold text-ink">{r.name}</p>
                        <p className="text-xs text-ink/50 [overflow-wrap:anywhere]">{r.email} · <span className="whitespace-nowrap">{r.phone}</span>
                          {!(editPhone && editPhone.id === r.id) && (
                            <button type="button" disabled={busyId === r.id} onClick={() => setEditPhone({ id: r.id, value: r.phone || "" })} title="Betulkan nomor WhatsApp peserta"
                              className="ml-1.5 whitespace-nowrap font-semibold text-ink/40 underline decoration-dotted underline-offset-2 hover:text-brand-700 disabled:opacity-50">ubah nomor</button>
                          )}
                        </p>
                        {editPhone && editPhone.id === r.id && (
                          <form onSubmit={(e) => { e.preventDefault(); simpanNomor(r); }} className="mt-1 flex flex-wrap items-center gap-1.5">
                            <input autoFocus value={editPhone.value} onChange={(e) => setEditPhone({ id: r.id, value: e.target.value })}
                              onKeyDown={(e) => { if (e.key === "Escape") setEditPhone(null); }}
                              inputMode="tel" aria-label={"Nomor WhatsApp baru untuk " + r.ticket_code} placeholder="081234567890"
                              className="w-28 rounded-md border border-slate-300 px-2 py-1 text-xs outline-none focus:border-brand focus:ring-2 focus:ring-brand/20" />
                            <button type="submit" disabled={busyId === r.id} className="rounded-md bg-brand px-2 py-1 text-[11px] font-bold text-white hover:bg-brand-600 disabled:opacity-50">Simpan</button>
                            <button type="button" onClick={() => setEditPhone(null)} className="rounded-md px-1.5 py-1 text-[11px] font-semibold text-ink/50 hover:text-ink">Batal</button>
                          </form>
                        )}
                        {(settled || (r.payment_status === "pending_transfer" && !r.payment_claimed_at)) && (
                          <button disabled={busyId === r.id} onClick={() => kirimUlangEmail(r)}
                            title={r.payment_status === "paid" ? "Kirim ulang email Pembayaran diterima" : r.payment_status === "free" ? "Kirim ulang email Pendaftaran berhasil" : "Kirim ulang email Selesaikan pembayaran"}
                            className="mt-1 block whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-bold text-ink/40 hover:bg-brand-50 hover:text-brand-700 disabled:opacity-50">
                            Kirim ulang email
                          </button>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <p className="text-ink/80">{r.event_title}</p>
                        {r.package_name && (
                          <p className="text-xs font-semibold text-brand-700">
                            {r.package_name}{r.is_internal && <span className="ml-1 rounded-full bg-gold/25 px-1.5 py-0.5 text-[10px] text-orange">Internal</span>}
                          </p>
                        )}
                        {order && (
                          <p className="max-w-[260px] text-xs text-ink/60">{order.items.map((i) => i.qty + "× " + i.name + (i.variant ? " (" + i.variant + ")" : "")).join("; ")}</p>
                        )}
                        {!order && <p className="whitespace-nowrap text-xs text-ink/40">{formatTanggal(r.event_date)}</p>}
                        {order && <span className="mt-0.5 inline-block rounded-full bg-gold/25 px-1.5 py-0.5 text-[10px] font-bold text-orange">Pesanan toko{order.phase === "preorder" ? " · pre-order" : ""}</span>}
                        {!order && r.participation_mode && (
                          <span className={"mt-0.5 inline-block rounded-full px-1.5 py-0.5 text-[10px] font-bold " + (r.participation_mode === "offline" ? "bg-gold/25 text-orange" : "bg-brand-50 text-brand-700")}>
                            {r.participation_mode === "offline" ? "Offline" : "Online"}
                          </span>
                        )}
                        {bisaKeOffline(r) && (
                          <button type="button" disabled={busyId === r.id} onClick={() => ubahKeOffline(r)}
                            className="mt-1 block whitespace-nowrap text-[11px] font-semibold text-ink/50 underline decoration-dotted underline-offset-2 hover:text-orange disabled:opacity-50">
                            Ubah ke offline
                          </button>
                        )}
                      </td>
                      <td className="px-3 py-2">{order ? orderQty(order) : r.quantity}</td>
                      <td className="whitespace-nowrap px-3 py-2 font-semibold">
                        {formatRupiah(r.total_amount)}
                        {uniqueCode > 0 && <p className="text-[10px] font-normal text-ink/45">kode unik {uniqueCode}</p>}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-xs">
                        {r.ticket_code}
                        <button disabled={busyId === r.id} onClick={() => aturAffiliate(r)} title="Atur kode affiliate"
                          className={"mt-1 block rounded px-1.5 py-0.5 text-[10px] font-bold " + (r.affiliate_code ? "bg-brand-50 text-brand-700" : "text-ink/30 hover:text-brand-700")}>
                          {r.affiliate_code ? "Aff: " + r.affiliate_code : "+ affiliate"}
                        </button>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">
                        <RegStatusBadge status={r.payment_status} />
                        {r.payment_status === "paid" && r.confirmed_by && (
                          <p className="mt-1 text-[10px] text-ink/40">via {r.confirmed_by}</p>
                        )}
                        {r.payment_status === "cancelled" && r.cancel_reason === "expired" && (
                          <p className="mt-1 text-[10px] text-orange">Otomatis: belum bayar 24 jam</p>
                        )}
                        {r.payment_status === "pending_transfer" && r.payment_claimed_at && (
                          <p className="mt-1 w-fit rounded bg-brand-50 px-1.5 py-0.5 text-[10px] font-bold text-brand-700" title={"Diklik " + new Date(r.payment_claimed_at).toLocaleString("id-ID")}>Sudah bayar — cek mutasi</p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">
                        {r.racepack_method && (
                          <div className="mb-1 text-[11px]">
                            <p className="font-semibold text-ink/60">{r.racepack_method === "pickup" ? "Ambil di RPC" : "Dikirim"}</p>
                            {r.racepack_status ? (
                              <p className="font-bold text-brand-700" title={r.racepack_at ? new Date(r.racepack_at).toLocaleString("id-ID") : ""}>
                                ✓ {r.racepack_status === "picked_up" ? "Diambil" : "Resi " + (r.racepack_note || "")}
                                {r.racepack_status === "picked_up" && r.racepack_note ? " (" + r.racepack_note + ")" : ""}
                                <button disabled={busyId === r.id} onClick={() => aturRacepack(r, null)} title="Batalkan tanda racepack"
                                  className="ml-1 font-normal text-ink/35 hover:text-orange">↺</button>
                              </p>
                            ) : settled ? (
                              <button disabled={busyId === r.id} onClick={() => aturRacepack(r, r.racepack_method === "pickup" ? "picked_up" : "shipped")}
                                className="mt-0.5 rounded-md bg-brand px-2 py-0.5 text-[11px] font-bold text-white hover:bg-brand-600 disabled:opacity-50">
                                {r.racepack_method === "pickup" ? "Tandai diambil" : "Isi resi"}
                              </button>
                            ) : (
                              <p className="text-ink/35">Menunggu lunas</p>
                            )}
                          </div>
                        )}
                        {hasDetail ? (
                          <button onClick={() => setExpandedId(expanded ? null : r.id)}
                            className="rounded-lg border border-brand-100 px-2.5 py-1 text-xs font-semibold text-brand-dark hover:bg-brand-50">
                            {expanded ? "Tutup" : "Detail"}
                          </button>
                        ) : !r.racepack_method && (
                          <span className="text-xs text-ink/30">—</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">
                        <div className="flex gap-2">
                          {r.payment_status === "pending_transfer" && (
                            <button disabled={busyId === r.id} onClick={() => ubahStatus(r.id, "paid")}
                              className="rounded-lg bg-brand px-2.5 py-1 text-xs font-bold text-white hover:bg-brand-600 disabled:opacity-50">Tandai Lunas</button>
                          )}
                          {r.payment_status === "cancelled" && r.cancel_reason === "expired" && (
                            <button disabled={busyId === r.id} title="Peserta sudah transfer tapi pesanannya keburu dibatalkan otomatis"
                              onClick={() => { if (confirm("Pulihkan pesanan " + r.ticket_code + " dan tandai Lunas? Pastikan transfernya sudah masuk.")) ubahStatus(r.id, "paid"); }}
                              className="rounded-lg bg-brand px-2.5 py-1 text-xs font-bold text-white hover:bg-brand-600 disabled:opacity-50">Pulihkan & Tandai Lunas</button>
                          )}
                          {(r.payment_status === "pending_transfer" || r.payment_status === "free") && (
                            <button disabled={busyId === r.id} onClick={() => ubahStatus(r.id, "cancelled")}
                              className="rounded-lg border border-orange/40 px-2.5 py-1 text-xs font-semibold text-orange hover:bg-orange/10 disabled:opacity-50">Batalkan</button>
                          )}
                        </div>
                      </td>
                    </tr>
                    {expanded && hasDetail && (
                      <tr className="border-b border-slate-100 bg-brand-50/40 last:border-0">
                        <td colSpan={8} className="px-3 py-3">
                          <div className="grid gap-x-6 gap-y-1 text-xs sm:grid-cols-2">
                            {hasShipping && (
                              <React.Fragment>
                                <p><span className="font-semibold text-ink/60">Alamat:</span> {r.address}</p>
                                <p><span className="font-semibold text-ink/60">Kode Pos:</span> {r.postal_code}</p>
                                <p><span className="font-semibold text-ink/60">Kelurahan:</span> {r.subdistrict}</p>
                                <p><span className="font-semibold text-ink/60">Kecamatan:</span> {r.district}</p>
                                <p><span className="font-semibold text-ink/60">Kota/Kabupaten:</span> {r.city}</p>
                                <p><span className="font-semibold text-ink/60">Provinsi:</span> {r.province}</p>
                                {!order && <p><span className="font-semibold text-ink/60">Jersey:</span> {sizesArr.length ? jerseyText(r) : "-"}</p>}
                                <p><span className="font-semibold text-ink/60">Kurir:</span> {r.courier}</p>
                              </React.Fragment>
                            )}
                            {domicile && (
                              <p><span className="font-semibold text-ink/60">Domisili:</span> {domicile}</p>
                            )}
                            {hasFollowProof && (
                              <p><span className="font-semibold text-ink/60">Bukti follow Instagram:</span>{" "}
                                {r.follow_proof_url
                                  ? <a href={r.follow_proof_url} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand underline">Lihat gambar</a>
                                  : <span className="text-ink/50">ada, muat ulang daftar untuk membukanya</span>}
                              </p>
                            )}
                            {!hasShipping && sizesArr.length > 0 && (
                              <p><span className="font-semibold text-ink/60">Jersey:</span> {jerseyText(r)}</p>
                            )}
                            {donationAmount > 0 && !order && (
                              <p><span className="font-semibold text-ink/60">Donasi:</span> {formatRupiah(donationAmount)}</p>
                            )}
{order ? (
                              <div className="sm:col-span-2">
                                <p className="font-semibold text-ink/60">Rincian pesanan:</p>
                                <ul className="mt-0.5 space-y-0.5">
                                  {order.items.map((it, n) => <li key={n}>{it.qty} × {it.name}{it.variant ? " (" + it.variant + ")" : ""} @ {formatRupiah(it.price)}</li>)}
                                </ul>
                                <p className="mt-1">Subtotal {formatRupiah(order.subtotal)} + Ongkir {formatRupiah(order.shippingFee)} ({order.weightKg} kg){order.infak > 0 ? " + Infak " + formatRupiah(order.infak) : ""}{uniqueCode > 0 ? " + Kode unik " + formatRupiah(uniqueCode) : ""} = {formatRupiah(r.total_amount)}</p>
                              </div>
                            ) : (
                                                              <p className="sm:col-span-2"><span className="font-semibold text-ink/60">Rincian Biaya:</span> Tiket {formatRupiah(r.unit_price * r.quantity)}{shirtSurcharge > 0 ? " + Tambahan jersey " + formatRupiah(shirtSurcharge) : ""}{shippingFee > 0 ? " + Ongkir " + formatRupiah(shippingFee) : ""}{donationAmount > 0 ? " + Donasi " + formatRupiah(donationAmount) : ""}{uniqueCode > 0 ? " + Kode unik " + formatRupiah(uniqueCode) : ""} = {formatRupiah(r.total_amount)}</p>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {!loading && pageCount > 1 && (
        <div className="flex items-center justify-between gap-3 text-sm">
          <button disabled={page <= 1} onClick={() => load(page - 1)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 font-semibold text-ink/70 hover:bg-slate-50 disabled:opacity-40">‹ Sebelumnya</button>
          <span className="text-ink/55">Halaman {page} dari {pageCount} · {total} pendaftaran</span>
          <button disabled={page >= pageCount} onClick={() => load(page + 1)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 font-semibold text-ink/70 hover:bg-slate-50 disabled:opacity-40">Berikutnya ›</button>
        </div>
      )}
    </div>
  );
}

/* ============ AFFILIATE (pembawa peserta: komunitas/ambassador) ============ */
const emptyAffiliate = { code: "", name: "", phone: "", email: "", eventSlug: "", parentCode: "", commissionType: "none", commissionAmount: 0, notes: "" };
const MAX_AFFILIATE_LEVELS = 4;
/** Kode semua turunan (mitra, mitra dari mitra, …) dari `code`. */
function affiliateDescendants(all, code) {
  const out = new Set();
  const walk = (c) => all.forEach((a) => { if (a.parent_code === c && !out.has(a.code)) { out.add(a.code); walk(a.code); } });
  walk(code);
  return out;
}
/** Tingkat affiliate dalam jenjang (1 = affiliate utama). */
function affiliateLevel(all, code) {
  let level = 1, cur = all.find((a) => a.code === code);
  while (cur && cur.parent_code && level <= MAX_AFFILIATE_LEVELS) { level += 1; cur = all.find((a) => a.code === cur.parent_code); }
  return level;
}
/** Tinggi subpohon `code` (1 = tidak punya mitra). */
function affiliateHeight(all, code, depth) {
  const kids = all.filter((a) => a.parent_code === code);
  if (!kids.length || (depth || 1) > MAX_AFFILIATE_LEVELS) return 1;
  return 1 + Math.max.apply(null, kids.map((k) => affiliateHeight(all, k.code, (depth || 1) + 1)));
}
function affiliateReward(a) {
  return a.commission_type === "fixed" ? formatRupiah(a.commission_amount) + " / peserta lunas" : "Hanya pelacakan";
}
/** Teks untuk pencarian: huruf kecil tanpa tanda diakritik. */
const foldCari = (v) => String(v == null ? "" : v).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const kataCari = (v) => foldCari(v).split(/\s+/).filter(Boolean);
/** Affiliate berurutan sebagai jenjang (induk lalu mitranya), tiap tingkat urut nama A–Z. `depth` 0 = affiliate utama. */
function affiliateTreeOrder(all) {
  const codes = new Set(all.map((a) => a.code));
  const kids = new Map();
  const roots = [];
  all.forEach((a) => {
    if (a.parent_code && a.parent_code !== a.code && codes.has(a.parent_code)) {
      if (!kids.has(a.parent_code)) kids.set(a.parent_code, []);
      kids.get(a.parent_code).push(a);
    } else roots.push(a);
  });
  const byName = (x, y) => String(x.name || "").localeCompare(String(y.name || ""), "id");
  const out = [], seen = new Set();
  const walk = (a, depth) => {
    if (seen.has(a.code)) return;
    seen.add(a.code);
    out.push({ a, depth });
    (kids.get(a.code) || []).slice().sort(byName).forEach((k) => walk(k, depth + 1));
  };
  roots.slice().sort(byName).forEach((a) => walk(a, 0));
  all.forEach((a) => walk(a, 0)); // jaga-jaga: jenjang melingkar di data lama tetap tampil
  return out;
}

/**
 * Pemilih affiliate induk: daftar yang bisa dicari dan digulir, memuat SEMUA affiliate.
 * `rows`: [{ a, depth, reason, adjustEvent }]. `reason` terisi = tidak bisa dipilih (alasannya ditampilkan);
 * `adjustEvent` terisi = bisa dipilih, dan "Berlaku untuk" ikut disesuaikan oleh form.
 * `onPick(row | null)`; null = tidak ada induk.
 */
function AffiliateParentPicker({ value, rows, onPick, eventTitle, nameOf }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const wrapRef = useRef(null), btnRef = useRef(null), inputRef = useRef(null), listRef = useRef(null);
  const viaKeyboard = useRef(false); // gulir otomatis hanya untuk perpindahan lewat keyboard, bukan saat kursor lewat

  const cocok = (r, words) => { const hay = foldCari(r.a.name + " " + r.a.code); return words.every((w) => hay.includes(w)); };
  const words = kataCari(q);
  const searching = words.length > 0;
  const shown = searching ? rows.filter((r) => cocok(r, words)) : rows;
  // Tanpa pencarian, pilihan pertama adalah null = "Tidak ada (affiliate utama)".
  const options = searching ? shown : [null].concat(shown);
  const selected = rows.find((r) => r.a.code === value);
  const hasAdjust = rows.some((r) => r.adjustEvent);

  function openList() {
    setQ("");
    setActive(value ? rows.findIndex((r) => r.a.code === value) + 1 : 0);
    viaKeyboard.current = true;
    setOpen(true);
  }
  function close(refocus) {
    setOpen(false);
    if (refocus && btnRef.current) btnRef.current.focus();
  }
  function pick(o) {
    if (o && o.reason) return;
    onPick(o);
    close(true);
  }
  function move(step) {
    for (let i = active + step; i >= 0 && i < options.length; i += step) {
      if (!options[i] || !options[i].reason) { viaKeyboard.current = true; setActive(i); return; }
    }
  }
  function onSearch(v) {
    setQ(v);
    const w = kataCari(v);
    viaKeyboard.current = true;
    setActive(w.length ? rows.filter((r) => cocok(r, w)).findIndex((r) => !r.reason) : 0);
  }
  function onKey(e) {
    if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
    else if (e.key === "Enter") { e.preventDefault(); if (active >= 0 && active < options.length) pick(options[active]); } // jangan sampai form ikut tersimpan
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(true); }
    else if (e.key === "Tab") setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    if (inputRef.current) inputRef.current.focus();
    const onDown = (e) => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);
  useEffect(() => {
    const list = listRef.current;
    if (!open || !list || !viaKeyboard.current) return;
    viaKeyboard.current = false;
    const el = active >= 0 ? list.children[active] : null;
    if (!el) { list.scrollTop = 0; return; }
    if (el.offsetTop < list.scrollTop) list.scrollTop = el.offsetTop;
    else if (el.offsetTop + el.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = el.offsetTop + el.offsetHeight - list.clientHeight;
  }, [open, active, q]);

  const check = <svg viewBox="0 0 24 24" className="mt-0.5 h-4 w-4 shrink-0 text-brand" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
  return (
    <div ref={wrapRef} className="relative">
      <button type="button" ref={btnRef} aria-haspopup="listbox" aria-expanded={open}
        onClick={() => (open ? close(false) : openList())}
        onKeyDown={(e) => { if (!open && e.key === "ArrowDown") { e.preventDefault(); openList(); } }}
        className={inputCls + " flex items-center justify-between gap-2 text-left"}>
        <span className="min-w-0 truncate">{selected ? selected.a.name + " (" + selected.a.code + ")" : value ? value + " (tidak ditemukan)" : "Tidak ada (affiliate utama)"}</span>
        <svg viewBox="0 0 24 24" className={"h-4 w-4 shrink-0 text-ink/50 transition-transform " + (open ? "rotate-180" : "")} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {open && (
        <div className="absolute left-0 right-0 z-30 mt-1 rounded-lg border border-slate-300 bg-white shadow-lg">
          <div className="border-b border-slate-200 p-2">
            <input ref={inputRef} type="search" value={q} onChange={(e) => onSearch(e.target.value)} onKeyDown={onKey}
              role="combobox" aria-expanded="true" aria-controls="aff-parent-list" aria-autocomplete="list"
              placeholder="Cari nama atau kode affiliate…" aria-label="Cari affiliate induk" className={inputCls} />
          </div>
          <ul ref={listRef} id="aff-parent-list" role="listbox" aria-label="Affiliate induk" className="relative max-h-80 overflow-y-auto overscroll-contain py-1">
            {options.map((o, i) => {
              if (!o) return (
                <li key="(tanpa-induk)" role="option" aria-selected={!value} onMouseDown={(e) => e.preventDefault()} onMouseEnter={() => setActive(i)} onClick={() => pick(null)}
                  className={"flex cursor-pointer items-start gap-2 px-3 py-1.5 text-sm " + (i === active ? "bg-brand-50" : "")}>
                  <span className="min-w-0 flex-1 font-semibold text-ink/70">Tidak ada (affiliate utama)</span>
                  {!value && check}
                </li>
              );
              const a = o.a, off = !!o.reason;
              const info = off ? o.reason : [
                a.event_slug ? "Khusus " + eventTitle(a.event_slug) : "Semua event",
                searching && a.parent_code ? "di bawah " + nameOf(a.parent_code) : "",
              ].filter(Boolean).join(" · ");
              return (
                <li key={a.code} role="option" aria-selected={a.code === value} aria-disabled={off}
                  onMouseDown={(e) => e.preventDefault()} onMouseEnter={() => { if (!off) setActive(i); }} onClick={() => pick(o)}
                  style={{ paddingLeft: 12 + (searching ? 0 : o.depth * 14) }}
                  className={"flex items-start gap-2 py-1.5 pr-3 text-sm " + (off ? "cursor-not-allowed text-ink/35" : "cursor-pointer " + (i === active ? "bg-brand-50" : ""))}>
                  <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-1.5">
                    <span className="font-semibold">{a.name}</span>
                    <span className={"rounded px-1 font-mono text-[11px] " + (off ? "bg-slate-100" : "bg-brand-50 text-brand-700")}>{a.code}</span>
                    <span className={"text-[11px] " + (off ? "" : "text-ink/45")}>{info}</span>
                  </span>
                  {a.code === value && check}
                </li>
              );
            })}
            {options.length === 0 && <li className="px-3 py-4 text-center text-xs text-ink/45">Tidak ada affiliate yang cocok dengan pencarian ini.</li>}
          </ul>
          <p className="border-t border-slate-200 px-3 py-1.5 text-[11px] text-ink/45">
            {searching ? shown.length + " cocok dari " + rows.length + " affiliate" : rows.length + " affiliate"}
            {hasAdjust ? " · Memilih induk khusus satu event ikut mengubah “Berlaku untuk”." : ""}
          </p>
        </div>
      )}
    </div>
  );
}

function AffiliateForm({ initial, events, affiliates, onSaved, onCancel }) {
  const editing = !!initial.id;
  const [f, setF] = useState(editing ? {
    code: initial.code, name: initial.name, phone: initial.phone || "", email: initial.email || "", eventSlug: initial.event_slug || "",
    parentCode: initial.parent_code || "",
    commissionType: initial.commission_type, commissionAmount: initial.commission_amount, notes: initial.notes || "",
  } : emptyAffiliate);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [eventNote, setEventNote] = useState(""); // keterangan saat "Berlaku untuk" disesuaikan otomatis mengikuti induk
  const set = (k) => (v) => setF((x) => Object.assign({}, x, { [k]: v }));

  async function save(e) {
    e.preventDefault();
    setSaving(true); setError("");
    const payload = { name: f.name, phone: f.phone, email: f.email.trim(), eventSlug: f.eventSlug, parentCode: f.parentCode, commissionType: f.commissionType,
      commissionAmount: f.commissionType === "fixed" ? f.commissionAmount : 0, notes: f.notes };
    const res = editing
      ? await apiFetch("/api/admin/affiliates/" + initial.id, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
      : await apiFetch("/api/admin/affiliates", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.assign({ code: f.code }, payload)) });
    const body = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) { setError(body.error || "Gagal menyimpan."); return; }
    onSaved(body);
  }

  // Calon induk: bukan dirinya/turunannya, cakupan event cocok, dan jenjang tidak lebih dari 4 tingkat.
  const own = editing ? affiliateDescendants(affiliates, initial.code) : new Set();
  const height = editing ? affiliateHeight(affiliates, initial.code) : 1;
  // Semua affiliate tetap ditampilkan di daftar; yang tidak memenuhi syarat diberi alasannya, bukan disembunyikan.
  const eventTitle = (slug) => { const ev = events.find((e) => e.slug === slug); return ev ? ev.title : slug; };
  const nameOf = (code) => { const a = affiliates.find((x) => x.code === code); return a ? a.name : code; };
  const parentRows = affiliateTreeOrder(affiliates.filter((a) => a.code !== initial.code)).map(({ a, depth }) => {
    let reason = "", adjustEvent = "";
    if (own.has(a.code)) reason = "Mitra di bawah affiliate ini";
    else if (!a.active && a.code !== f.parentCode) reason = "Nonaktif";
    else if (affiliateLevel(affiliates, a.code) + height > MAX_AFFILIATE_LEVELS) reason = "Jenjang sudah penuh (maks. " + MAX_AFFILIATE_LEVELS + " tingkat)";
    else if (a.event_slug && a.event_slug !== f.eventSlug) {
      // Induk khusus satu event hanya boleh membawahi affiliate event itu. Affiliate baru: "Berlaku untuk" ikut disesuaikan
      // saat induk ini dipilih. Affiliate lama: cakupan event tidak diubah diam-diam, admin mengubahnya sendiri dulu.
      if (editing) reason = "Khusus " + eventTitle(a.event_slug) + " · ubah “Berlaku untuk” dulu";
      else adjustEvent = a.event_slug;
    }
    return { a, depth, reason, adjustEvent };
  });
  const parentRow = parentRows.find((r) => r.a.code === f.parentCode);
  const parentMissing = !!f.parentCode && (!parentRow || !!parentRow.reason || !!parentRow.adjustEvent);
  function pickParent(row) {
    if (row && row.adjustEvent) {
      setF((x) => Object.assign({}, x, { parentCode: row.a.code, eventSlug: row.adjustEvent }));
      setEventNote("Disesuaikan ke " + eventTitle(row.adjustEvent) + ", karena induk " + row.a.name + " (" + row.a.code + ") khusus event itu.");
      return;
    }
    set("parentCode")(row ? row.a.code : "");
    setEventNote("");
  }

  return (
    <form onSubmit={save} className="space-y-3 rounded-xl border border-brand-100 bg-white p-4">
      <h3 className="font-bold text-brand-dark">{editing ? "Ubah Affiliate " + initial.code : "Affiliate Baru"}</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        {editing ? (
          <div><Label>Kode</Label><p className="py-2 font-mono text-sm font-bold">{initial.code}</p></div>
        ) : (
          <Text label="Kode" value={f.code} onChange={(v) => set("code")(v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20))}
            placeholder="mis. JICT atau RUNNERSBKS" hint="3–20 huruf/angka. Tidak bisa diubah setelah dibuat (tercetak di link)." />
        )}
        <Text label="Nama Affiliate" value={f.name} onChange={set("name")} placeholder="Nama komunitas / orang" />
        <Text label="WhatsApp (opsional)" value={f.phone} onChange={(v) => set("phone")(v.replace(/\D/g, "").slice(0, 15))} placeholder="08xxxxxxxxxx" hint="Untuk tombol kirim link lewat WhatsApp." />
        <Text label="Email (opsional)" type="email" value={f.email} onChange={set("email")} placeholder="nama@email.com"
          hint="Supaya affiliate bisa masuk sendiri lewat menu Akun → Dashboard Affiliate di situs; link dikirim ke email ini." />
        <div>
          <Label>Berlaku untuk</Label>
          <select className={inputCls} value={f.eventSlug} onChange={(e) => { set("eventSlug")(e.target.value); setEventNote(""); }}>
            <option value="">Semua event</option>
            {events.map((ev) => <option key={ev.slug} value={ev.slug}>{ev.title}</option>)}
          </select>
          {eventNote && <p className="mt-1 text-xs font-semibold text-brand-700">{eventNote}</p>}
        </div>
        <div>
          <Label>Di bawah affiliate</Label>
          <AffiliateParentPicker value={f.parentCode} rows={parentRows} onPick={pickParent} eventTitle={eventTitle} nameOf={nameOf} />
          <p className="mt-1 text-xs text-ink/45">Induk dapat melihat perolehan affiliate ini di dashboard-nya. Imbalan tetap hanya dari pendaftar langsung. Maks. {MAX_AFFILIATE_LEVELS} tingkat.</p>
          {parentMissing && <p className="mt-1 text-xs font-semibold text-orange">Induk ini tidak cocok dengan "Berlaku untuk" atau jenjangnya terlalu dalam. Pilih induk lain.</p>}
        </div>
        <div>
          <Label>Imbalan</Label>
          <select className={inputCls} value={f.commissionType} onChange={(e) => set("commissionType")(e.target.value)}>
            <option value="none">Hanya pelacakan</option>
            <option value="fixed">Komisi nominal tetap</option>
          </select>
        </div>
        {f.commissionType === "fixed" && (
          <Num label="Komisi per peserta lunas (Rp)" value={f.commissionAmount} onChange={set("commissionAmount")}
            hint="Dihitung dari jumlah peserta berstatus Lunas — tidak dari donasi atau ongkir." />
        )}
      </div>
      <Area label="Catatan internal (opsional)" value={f.notes} onChange={set("notes")} rows={2} />
      {error && <p className="rounded-lg bg-orange/10 px-3 py-2 text-sm text-orange">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={saving} className="rounded-lg bg-brand px-4 py-2 text-sm font-bold text-white hover:bg-brand-600 disabled:opacity-50">{saving ? "Menyimpan…" : "Simpan"}</button>
        <button type="button" onClick={onCancel} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-ink/70 hover:bg-slate-50">Batal</button>
      </div>
    </form>
  );
}

/* ---------- Impor affiliate massal dari CSV ---------- */
const AFFILIATE_IMPORT_MAX = 300;
const AFFILIATE_CSV_COLUMNS = ["kode", "nama", "whatsapp", "email", "event", "kode_induk", "komisi_per_peserta", "catatan"];
// Judul kolom → field. Urutan kolom bebas; judul dicocokkan tanpa huruf besar/spasi/garis bawah.
const AFFILIATE_CSV_HEADERS = {
  kode: "code", code: "code", kodeaffiliate: "code",
  nama: "name", name: "name", namaaffiliate: "name",
  whatsapp: "phone", wa: "phone", nomorwhatsapp: "phone", nowa: "phone", hp: "phone", telepon: "phone", phone: "phone",
  email: "email",
  event: "event", berlakuuntuk: "event", eventslug: "event",
  kodeinduk: "parentCode", induk: "parentCode", dibawahaffiliate: "parentCode", parentcode: "parentCode",
  komisiperpeserta: "commission", komisiperpesertalunas: "commission", komisi: "commission", nominalperpeserta: "commission",
  catatan: "notes", catataninternal: "notes", notes: "notes",
};

/** CSV → baris sel. Mengenali pemisah koma, titik koma (Excel Indonesia), atau tab; sel bertanda kutip boleh memuat pemisah/baris baru. */
function parseCsvText(text) {
  text = text.replace(/^﻿/, "");
  const firstLine = text.split(/\r?\n/).find((l) => l.trim() && !/^sep=/i.test(l.trim())) || "";
  const outside = firstLine.replace(/"[^"]*"/g, "");
  const sep = [";", "\t", ","].map((s) => [s, outside.split(s).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = [];
  let row = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === sep) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  // Baris "sep=;" (penanda pemisah dari Excel) ikut terbelah pemisahnya sendiri — buang.
  return rows.filter((r) => !(/^sep=/i.test((r[0] || "").trim()) && r.slice(1).every((c) => !c.trim())));
}

/** Baris CSV → { rows: [{ line, code, name, ... }] } atau { error }. Baris kosong & baris diawali # dilewati. */
function affiliateRowsFromCsv(text) {
  const all = parseCsvText(text);
  const headerAt = all.findIndex((r) => r.some((c) => c.trim()));
  if (headerAt < 0) return { error: "File kosong." };
  const fields = all[headerAt].map((h) => AFFILIATE_CSV_HEADERS[h.toLowerCase().replace(/[^a-z0-9]/g, "")] || null);
  if (!fields.includes("code") || !fields.includes("name")) {
    return { error: "Judul kolom tidak dikenali. Baris pertama harus berisi judul kolom seperti di template (minimal kode dan nama)." };
  }
  const rows = [];
  all.slice(headerAt + 1).forEach((cells, i) => {
    if (!cells.some((c) => c.trim())) return;
    if ((cells[0] || "").trim().startsWith("#")) return;
    const r = { line: headerAt + i + 2 };
    fields.forEach((f, j) => {
      if (!f) return;
      let v = (cells[j] || "").trim();
      if (/^'[=+\-@]/.test(v)) v = v.slice(1); // awalan ' dari ekspor CSV situs ini
      r[f] = v;
    });
    rows.push(r);
  });
  if (!rows.length) return { error: "Tidak ada baris affiliate di file (baris diawali # adalah contoh dan tidak diimpor)." };
  if (rows.length > AFFILIATE_IMPORT_MAX) return { error: "Maksimal " + AFFILIATE_IMPORT_MAX + " baris per impor. File ini berisi " + rows.length + " baris; pecah menjadi beberapa file." };
  return { rows };
}

function downloadAffiliateTemplate(events) {
  const ev = events.find((e) => e.slug === "run-for-palestine") || events[0];
  const slug = ev ? ev.slug : "";
  const lines = [
    AFFILIATE_CSV_COLUMNS,
    ["#CONTOH1", "Komunitas Lari Contoh", "081234567890", "koordinator@contoh.com", slug, "", "0", "Baris diawali # tidak diimpor. Hapus baris contoh ini."],
    ["#CONTOH2", "Mitra Contoh", "", "", slug, "CONTOH1", "10000", "Di bawah CONTOH1, komisi Rp10.000 per peserta lunas"],
  ];
  download("template-affiliate-yakesma.csv", "﻿" + lines.map((r) => r.map(csvCell).join(",")).join("\n") + "\n", "text/csv;charset=utf-8");
}

const IMPORT_STATUS = {
  create: { text: "Akan dibuat", cls: "text-brand-700" },
  skip: { text: "Dilewati", cls: "text-ink/50" },
  error: { text: "Ditolak", cls: "text-orange" },
};

function AffiliateImportPanel({ fileName, rows, initialCheck, events, onCreated, onClose, waLink }) {
  const [check, setCheck] = useState(initialCheck);
  const [created, setCreated] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const eventTitle = (slug) => { const ev = events.find((e) => e.slug === slug); return ev ? ev.title : slug; };
  const s = check.summary;
  const withCommission = check.rows.filter((r) => r.status === "create" && r.commissionAmount > 0).length;
  const withParent = check.rows.filter((r) => r.status === "create" && r.parentCode).length;

  async function save() {
    if (!confirm("Buat " + s.create + " affiliate baru? Kode tidak bisa diubah atau dihapus setelah tersimpan.")) return;
    setBusy(true); setError("");
    const res = await apiFetch("/api/admin/affiliates/import", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dryRun: false, rows }) });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (res.status === 401) { location.reload(); return; }
    if (!res.ok) { setError(body.error || "Gagal menyimpan."); return; }
    setCheck({ summary: body.summary, rows: body.rows });
    setCreated(body.created || []);
    if ((body.created || []).length) onCreated(body.created);
  }

  function downloadLinks() {
    const head = ["Kode", "Nama", "Induk", "WhatsApp", "Email", "Berlaku untuk", "Link dashboard affiliate (pribadi)", "Link kirim via WhatsApp"];
    const data = created.map((a) => [a.code, a.name, a.parent_code || "", a.phone || "", a.email || "", a.event_slug ? eventTitle(a.event_slug) : "Semua event",
      a.dashboardUrl, a.phone ? waLink(a) : ""]);
    download("link-affiliate-baru.csv", "﻿" + [head].concat(data).map((r) => r.map(csvCell).join(",")).join("\n") + "\n", "text/csv;charset=utf-8");
  }

  return (
    <div className="space-y-3 rounded-xl border border-brand-100 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-bold text-brand-dark">{created ? "Hasil impor" : "Periksa impor"} · <span className="font-mono text-sm font-semibold">{fileName}</span></h3>
          <p className="text-xs text-ink/55">
            {s.total} baris · <span className="font-semibold text-brand-700">{created ? created.length + " tersimpan" : s.create + " akan dibuat"}</span>
            {s.skip > 0 && <span> · {s.skip} dilewati (sudah ada)</span>}
            {s.error > 0 && <span className="font-semibold text-orange"> · {s.error} ditolak</span>}
          </p>
        </div>
        <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-ink/70 hover:bg-slate-50">Tutup</button>
      </div>

      {!created && (
        <div className="rounded-lg bg-slate-50 px-3 py-2.5 text-xs text-ink/70">
          <p className="mb-1 font-bold text-brand-dark">Sebelum menyimpan</p>
          <ul className="list-disc space-y-0.5 pl-4">
            <li><b>Kode permanen.</b> Kode tercetak di link pendaftaran (?ref=), jadi tidak bisa diubah atau dihapus. Affiliate yang keliru hanya bisa dinonaktifkan.</li>
            <li><b>Hanya membuat affiliate baru.</b> Kode yang sudah ada dilewati; datanya tidak diubah. Untuk mengubah, pakai tombol Ubah.</li>
            {s.error > 0 && <li><b>{s.error} baris ditolak tidak ikut disimpan.</b> Perbaiki di file lalu impor ulang file yang sama — baris yang sudah tersimpan otomatis dilewati.</li>}
            <li><b>Tidak ada pesan otomatis.</b> Sistem tidak mengirim email/WhatsApp ke affiliate. Setelah simpan, unduh daftar link lalu kirim ke masing-masing.</li>
            {withCommission > 0 && <li><b>{withCommission} affiliate memakai komisi</b> nominal tetap per peserta lunas; jumlahnya masuk total komisi yang dibayarkan keuangan.</li>}
            {withParent > 0 && <li><b>{withParent} affiliate punya induk.</b> Induknya dapat melihat perolehan mereka di dashboard induk.</li>}
          </ul>
        </div>
      )}

      <div className="max-h-[420px] overflow-auto rounded-lg border border-slate-200">
        <table className="w-full min-w-[760px] text-xs">
          <thead className="sticky top-0 bg-slate-50">
            <tr className="border-b border-slate-200 text-left text-[10px] uppercase tracking-wide text-ink/45">
              <th className="px-2 py-1.5">Baris</th><th className="px-2 py-1.5">Kode</th><th className="px-2 py-1.5">Nama</th>
              <th className="px-2 py-1.5">Berlaku untuk</th><th className="px-2 py-1.5">Induk</th><th className="px-2 py-1.5">Imbalan</th><th className="px-2 py-1.5">Hasil</th>
            </tr>
          </thead>
          <tbody>
            {check.rows.map((r) => {
              const st = created && r.status === "create" ? { text: "Tersimpan", cls: "text-brand-700" } : IMPORT_STATUS[r.status];
              return (
                <tr key={r.index} className={"border-b border-slate-100 align-top " + (r.status === "error" ? "bg-orange/5" : "")}>
                  <td className="px-2 py-1.5 text-ink/45">{r.line}</td>
                  <td className="px-2 py-1.5 font-mono font-bold">{r.code || "—"}</td>
                  <td className="px-2 py-1.5">{r.name || "—"}</td>
                  <td className="px-2 py-1.5">{r.status === "error" && !r.eventSlug ? "—" : r.eventSlug ? eventTitle(r.eventSlug) : "Semua event"}</td>
                  <td className="px-2 py-1.5 font-mono">{r.parentCode || "—"}</td>
                  <td className="px-2 py-1.5">{r.commissionAmount > 0 ? formatRupiah(r.commissionAmount) + "/lunas" : "Pelacakan"}</td>
                  <td className="px-2 py-1.5">
                    <span className={"font-bold " + st.cls}>{st.text}</span>
                    {r.error && <span className="block text-orange">{r.error}</span>}
                    {r.warnings.map((w, i) => <span key={i} className="block text-ink/50">{w}</span>)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {error && <p className="rounded-lg bg-orange/10 px-3 py-2 text-sm text-orange">{error}</p>}
      {created ? (
        created.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={downloadLinks} className="rounded-lg bg-brand px-4 py-2 text-sm font-bold text-white hover:bg-brand-600">Unduh daftar link ({created.length})</button>
            <span className="text-xs text-ink/50">Berisi link dashboard pribadi tiap affiliate — kirim ke masing-masing, jangan dibagikan ke grup.</span>
          </div>
        )
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" disabled={busy || s.create === 0} onClick={save} className="rounded-lg bg-brand px-4 py-2 text-sm font-bold text-white hover:bg-brand-600 disabled:opacity-50">
            {busy ? "Menyimpan…" : s.create === 0 ? "Tidak ada yang bisa dibuat" : "Simpan " + s.create + " affiliate"}
          </button>
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-ink/70 hover:bg-slate-50">Batal</button>
        </div>
      )}
    </div>
  );
}

function AffiliatePanel({ events, onShowRegistrations }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null); // null | "new" | row
  const [busyId, setBusyId] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [network, setNetwork] = useState(""); // "" = semua; kode = affiliate itu + seluruh mitranya
  const [q, setQ] = useState("");
  const [fEvent, setFEvent] = useState("");   // "" = semua; "*" = hanya kode lintas event; slug = kode event itu + kode lintas event (karena berlaku juga di sana)
  const [fStatus, setFStatus] = useState(""); // "" | "active" | "inactive"
  const [fResult, setFResult] = useState(""); // "" | "has" | "paid" | "pending" | "none"
  const [sort, setSort] = useState("");       // "" = terbaru (urutan dari server) | "participants" | "paid" | "name"
  const [importing, setImporting] = useState(null); // { fileName, rows, check } — pratinjau impor CSV
  const [importBusy, setImportBusy] = useState(false);
  const [importError, setImportError] = useState("");
  const fileRef = useRef(null);
  const eventTitle = (slug) => { const ev = events.find((e) => e.slug === slug); return ev ? ev.title : slug; };

  async function onImportFile(e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = ""; // supaya file yang sama bisa dipilih lagi setelah diperbaiki
    if (!file) return;
    setImportError(""); setImporting(null);
    if (/\.(xlsx?|numbers|ods)$/i.test(file.name)) {
      setImportError("File " + file.name + " bukan CSV. Di Excel/Google Sheets pilih Simpan sebagai / Download → CSV, lalu unggah file .csv-nya.");
      return;
    }
    const parsed = affiliateRowsFromCsv(await file.text());
    if (parsed.error) { setImportError(parsed.error); return; }
    setImportBusy(true);
    const res = await apiFetch("/api/admin/affiliates/import", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dryRun: true, rows: parsed.rows }) });
    const body = await res.json().catch(() => ({}));
    setImportBusy(false);
    if (res.status === 401) { location.reload(); return; }
    if (!res.ok) { setImportError(body.error || "Gagal memeriksa file."); return; }
    setEditing(null);
    setImporting({ fileName: file.name, rows: parsed.rows, check: { summary: body.summary, rows: body.rows } });
  }

  async function load() {
    setLoading(true); setError("");
    const res = await apiFetch("/api/admin/affiliates");
    if (res.status === 401) { location.reload(); return; }
    const body = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) { setError(body.error || "Gagal memuat data."); return; }
    setItems(body.items || []);
  }
  useEffect(() => { load(); }, []);

  async function patch(a, payload, confirmText) {
    if (confirmText && !confirm(confirmText)) return;
    setBusyId(a.id);
    const res = await apiFetch("/api/admin/affiliates/" + a.id, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const body = await res.json().catch(() => ({}));
    setBusyId(null);
    if (!res.ok) { alert(body.error || "Gagal menyimpan."); return; }
    setItems((list) => list.map((x) => (x.id === a.id ? body : x)));
  }

  async function copyLink(a) {
    try { await navigator.clipboard.writeText(a.dashboardUrl); setCopiedId(a.id); setTimeout(() => setCopiedId(null), 2000); }
    catch (e) { tanya("Salin link halaman affiliate:", a.dashboardUrl); }
  }
  function waLink(a) {
    const phone = (a.phone || "").replace(/^0/, "62");
    const text = "Assalamu'alaikum " + a.name + ",\n\nTerima kasih sudah bersedia menjadi affiliate event LAZNAS YAKESMA. Kode affiliate Anda: " + a.code +
      "\n\nBuka halaman berikut untuk mengambil link pendaftaran yang bisa dibagikan dan memantau jumlah pendaftar:\n" + a.dashboardUrl +
      "\n\nMohon link halaman ini tidak dibagikan ke orang lain." +
      (a.email ? "\n\nLain kali Anda juga bisa membukanya sendiri dari menu Akun → Dashboard Affiliate di situs, dengan email " + a.email + "." : "");
    return "https://wa.me/" + phone + "?text=" + encodeURIComponent(text);
  }

  function ekspor() {
    const head = ["Kode", "Nama", "Induk", "WhatsApp", "Email", "Berlaku untuk", "Imbalan", "Nominal per peserta", "Pesanan aktif", "Peserta", "Peserta lunas", "Menunggu bayar", "Komisi", "Aktif"];
    const rows = shown.map((a) => [a.code, a.name, a.parent_code || "", a.phone || "", a.email || "", a.event_slug ? eventTitle(a.event_slug) : "Semua event",
      a.commission_type === "fixed" ? "Komisi tetap" : "Pelacakan", a.commission_amount, a.stats.registrations, a.stats.participants,
      a.stats.paidParticipants, a.stats.pendingParticipants, a.stats.commission, a.active ? "Ya" : "Tidak"]);
    const csv = "\uFEFF" + [head].concat(rows).map((r) => r.map(csvCell).join(",")).join("\n") + "\n";
    download("affiliate-yakesma.csv", csv, "text/csv;charset=utf-8");
  }

  const nameOf = (code) => { const a = items.find((x) => x.code === code); return a ? a.name : code; };
  const childCount = (code) => items.filter((x) => x.parent_code === code).length;
  const parents = items.filter((a) => childCount(a.code) > 0);
  const inNetwork = network ? affiliateDescendants(items, network) : null;
  // Pencarian: tiap kata harus cocok di nama/kode/email/catatan/induk/event, atau (bila berupa angka) di nomor WhatsApp.
  const fold = (v) => String(v || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const phoneKey = (v) => String(v || "").replace(/\D/g, "").replace(/^(62|0)/, "");
  const words = fold(q).split(/\s+/).filter(Boolean);
  const matchesSearch = (a) => {
    if (!words.length) return true;
    const hay = fold([a.name, a.code, a.email, a.notes, a.parent_code, a.parent_code ? nameOf(a.parent_code) : "", a.event_slug ? eventTitle(a.event_slug) : "semua event"].join(" "));
    const phone = phoneKey(a.phone);
    return words.every((w) => {
      if (hay.includes(w)) return true;
      const d = /^[\d+\-]+$/.test(w) ? phoneKey(w) : "";
      return d.length >= 3 && phone.includes(d);
    });
  };
  const matchesFilter = (a) =>
    (!network || a.code === network || inNetwork.has(a.code)) &&
    (!fEvent || !a.event_slug || (fEvent !== "*" && a.event_slug === fEvent)) &&
    (!fStatus || (fStatus === "active" ? a.active : !a.active)) &&
    (!fResult || (fResult === "has" ? a.stats.participants > 0 : fResult === "paid" ? a.stats.paidParticipants > 0 :
      fResult === "pending" ? a.stats.pendingParticipants > 0 : a.stats.participants === 0));
  const filtered = items.filter((a) => matchesFilter(a) && matchesSearch(a));
  const shown = !sort ? filtered : filtered.slice().sort((a, b) =>
    sort === "name" ? a.name.localeCompare(b.name, "id") :
    sort === "paid" ? b.stats.paidParticipants - a.stats.paidParticipants || b.stats.participants - a.stats.participants :
    b.stats.participants - a.stats.participants || b.stats.paidParticipants - a.stats.paidParticipants);
  const filtering = !!(words.length || network || fEvent || fStatus || fResult);
  const resetFilters = () => { setQ(""); setNetwork(""); setFEvent(""); setFStatus(""); setFResult(""); };
  const eventOptions = events.filter((ev) => items.some((a) => a.event_slug === ev.slug));
  const hasGlobal = items.some((a) => !a.event_slug);
  const totalCommission = items.reduce((sum, a) => sum + a.stats.commission, 0);
  const totalParticipants = items.reduce((sum, a) => sum + a.stats.participants, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-brand-dark">Affiliate <span className="text-ink/40">({items.length})</span></h2>
          <p className="text-xs text-ink/50">{totalParticipants} peserta lewat affiliate · total komisi {formatRupiah(totalCommission)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {items.length > 0 && <button onClick={ekspor} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-ink/70 hover:bg-slate-50">{filtering ? "Ekspor CSV (" + shown.length + ")" : "Ekspor CSV"}</button>}
          <button onClick={() => downloadAffiliateTemplate(events)} title="Unduh template CSV untuk membuat banyak affiliate sekaligus"
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-ink/70 hover:bg-slate-50">Template CSV</button>
          <button onClick={() => fileRef.current && fileRef.current.click()} disabled={importBusy}
            className="rounded-lg border border-brand-100 px-3 py-1.5 text-xs font-semibold text-brand-dark hover:bg-brand-50 disabled:opacity-50">{importBusy ? "Memeriksa…" : "Impor CSV"}</button>
          <input ref={fileRef} type="file" accept=".csv,text/csv,text/plain" className="hidden" onChange={onImportFile} />
          {!editing && <button onClick={() => { setImporting(null); setEditing("new"); }} className="rounded-lg bg-brand px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-600">+ Affiliate Baru</button>}
        </div>
      </div>

      {importError && (
        <div className="flex items-start justify-between gap-3 rounded-lg bg-orange/10 px-3 py-2 text-sm text-orange">
          <p>{importError}</p>
          <button onClick={() => setImportError("")} className="shrink-0 text-xs font-semibold hover:underline">Tutup</button>
        </div>
      )}

      {importing && (
        <AffiliateImportPanel key={importing.fileName + importing.rows.length} fileName={importing.fileName} rows={importing.rows} initialCheck={importing.check}
          events={events} waLink={waLink} onClose={() => setImporting(null)}
          onCreated={(created) => setItems((list) => created.concat(list.filter((x) => !created.some((c) => c.id === x.id))))} />
      )}

      {editing && (
        <AffiliateForm initial={editing === "new" ? {} : editing} events={events} affiliates={items}
          onCancel={() => setEditing(null)}
          onSaved={(row) => {
            setItems((list) => (editing === "new" ? [row].concat(list) : list.map((x) => (x.id === row.id ? row : x))));
            setEditing(null);
          }} />
      )}

      {items.length > 0 && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setQ("")}
              placeholder="Cari nama, kode, WhatsApp, atau email…" aria-label="Cari affiliate" className={inputCls + " max-w-xs"} />
            {(eventOptions.length + (hasGlobal ? 1 : 0)) > 1 && (
              <select value={fEvent} onChange={(e) => setFEvent(e.target.value)} aria-label="Saring menurut event" className={inputCls + " max-w-[220px]"}>
                <option value="">Semua event</option>
                {eventOptions.map((ev) => <option key={ev.slug} value={ev.slug}>{ev.title}</option>)}
                {hasGlobal && <option value="*">Kode lintas event</option>}
              </select>
            )}
            <select value={fResult} onChange={(e) => setFResult(e.target.value)} aria-label="Saring menurut jumlah peserta" className={inputCls + " max-w-[210px]"}>
              <option value="">Semua hasil</option>
              <option value="has">Sudah ada peserta</option>
              <option value="paid">Ada peserta lunas</option>
              <option value="pending">Ada yang menunggu bayar</option>
              <option value="none">Belum ada peserta</option>
            </select>
            <select value={fStatus} onChange={(e) => setFStatus(e.target.value)} aria-label="Saring menurut status" className={inputCls + " max-w-[150px]"}>
              <option value="">Semua status</option>
              <option value="active">Aktif</option>
              <option value="inactive">Nonaktif</option>
            </select>
            {parents.length > 0 && (
              <select value={network} onChange={(e) => setNetwork(e.target.value)} aria-label="Saring menurut jaringan" className={inputCls + " max-w-[240px]"}>
                <option value="">Semua jaringan</option>
                {parents.map((a) => <option key={a.code} value={a.code}>Jaringan {a.name} ({a.code})</option>)}
              </select>
            )}
            <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Urutan" className={inputCls + " max-w-[200px]"}>
              <option value="">Urut: terbaru</option>
              <option value="participants">Urut: peserta terbanyak</option>
              <option value="paid">Urut: lunas terbanyak</option>
              <option value="name">Urut: nama A–Z</option>
            </select>
          </div>
          {filtering && (
            <p className="text-xs text-ink/55">
              Menampilkan <span className="font-bold text-ink/80">{shown.length}</span> dari {items.length} affiliate
              <button onClick={resetFilters} className="ml-2 font-semibold text-brand-700 hover:underline">Hapus filter</button>
            </p>
          )}
        </div>
      )}

      {error && <p className="rounded-lg bg-orange/10 px-3 py-2 text-sm text-orange">{error}</p>}
      {loading ? (
        <p className="py-8 text-center text-sm text-ink/40">Memuat…</p>
      ) : items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-ink/50">Belum ada affiliate. Buat kode untuk komunitas atau ambassador yang membawa peserta.</p>
      ) : shown.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-ink/50">
          Tidak ada affiliate yang cocok dengan pencarian atau filter ini.{" "}
          <button onClick={resetFilters} className="font-semibold text-brand-700 hover:underline">Hapus filter</button>
        </p>
      ) : (
        <div className="space-y-3">
          {shown.map((a) => (
            <div key={a.id} className={"rounded-xl border bg-white p-4 " + (a.active ? "border-slate-200" : "border-dashed border-slate-300 opacity-70")}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-bold text-ink">
                    {a.name} <span className="ml-1 rounded bg-brand-50 px-1.5 py-0.5 font-mono text-xs text-brand-700">{a.code}</span>
                    {!a.active && <span className="ml-1 rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-ink/50">Nonaktif</span>}
                  </p>
                  <p className="mt-0.5 text-xs text-ink/50">
                    {a.event_slug ? eventTitle(a.event_slug) : "Semua event"} · {affiliateReward(a)}{a.phone ? " · " + a.phone : ""}{a.email ? " · " + a.email : ""}
                  </p>
                  {(a.parent_code || childCount(a.code) > 0) && (
                    <p className="mt-0.5 text-xs font-semibold text-brand-700">
                      {a.parent_code ? "Di bawah " + nameOf(a.parent_code) + " (" + a.parent_code + ")" : ""}
                      {a.parent_code && childCount(a.code) > 0 ? " · " : ""}
                      {childCount(a.code) > 0 ? childCount(a.code) + " mitra langsung" : ""}
                    </p>
                  )}
                  {a.notes && <p className="mt-0.5 text-xs italic text-ink/45">{a.notes}</p>}
                </div>
                <div className="flex gap-4 text-right text-xs">
                  <div><p className="text-lg font-extrabold text-brand-dark">{a.stats.participants}</p><p className="text-ink/45">peserta</p></div>
                  <div><p className="text-lg font-extrabold text-brand">{a.stats.paidParticipants}</p><p className="text-ink/45">lunas</p></div>
                  <div><p className="text-lg font-extrabold text-orange">{a.stats.pendingParticipants}</p><p className="text-ink/45">menunggu</p></div>
                  {a.commission_type === "fixed" && <div><p className="text-lg font-extrabold text-brand-dark">{formatRupiah(a.stats.commission)}</p><p className="text-ink/45">komisi</p></div>}
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                <button onClick={() => copyLink(a)} className="rounded-lg border border-brand-100 px-2.5 py-1 text-xs font-semibold text-brand-dark hover:bg-brand-50">{copiedId === a.id ? "✓ Tersalin" : "Salin link halaman affiliate"}</button>
                {a.phone && <a href={waLink(a)} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-brand-100 px-2.5 py-1 text-xs font-semibold text-brand-dark hover:bg-brand-50">Kirim via WhatsApp</a>}
                <button onClick={() => onShowRegistrations(a.code)} className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-ink/70 hover:bg-slate-50">Lihat pendaftar</button>
                <button onClick={() => setEditing(a)} className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-ink/70 hover:bg-slate-50">Ubah</button>
                <button disabled={busyId === a.id} onClick={() => patch(a, { active: !a.active }, a.active ? "Nonaktifkan " + a.code + "? Pendaftar baru tidak lagi tercatat atas kode ini (data lama tetap)." : null)}
                  className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-ink/70 hover:bg-slate-50 disabled:opacity-50">{a.active ? "Nonaktifkan" : "Aktifkan"}</button>
                <button disabled={busyId === a.id} onClick={() => patch(a, { resetLink: true }, "Buat link halaman affiliate baru untuk " + a.code + "? Link lama langsung tidak berlaku. (Link pendaftaran ?ref= tetap berlaku.)")}
                  className="rounded-lg border border-orange/40 px-2.5 py-1 text-xs font-semibold text-orange hover:bg-orange/10 disabled:opacity-50">Reset link</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ============ HASIL LARI (setor bukti lari virtual) ============ */
function formatDurasi(sec) {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  const mm = String(m).padStart(2, "0"), ss = String(s).padStart(2, "0");
  return h > 0 ? h + ":" + mm + ":" + ss : m + ":" + ss;
}
function formatPace(sec) { return Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0"); }
// Awalan ' untuk isian yang diawali = + - @ supaya Excel tidak menjalankannya sebagai rumus (CSV injection).
function csvCell(v) {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function HasilLariPanel({ events }) {
  const runEvents = events.filter((e) => e.runSubmission);
  const [slug, setSlug] = useState(runEvents.length ? runEvents[0].slug : "");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("");
  const [q, setQ] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [uploads, setUploads] = useState([]); // [{name, status: "menunggu"|"mengunggah"|"ok"|"gagal", message}]

  async function uploadCertificates(e) {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length) return;
    const list = files.map((f) => ({ name: f.name, status: "menunggu", message: "" }));
    setUploads(list.slice());
    const update = (i, patch) => { list[i] = Object.assign({}, list[i], patch); setUploads(list.slice()); };
    let next = 0;
    // 3 sekaligus — satu file per request supaya tidak melewati batas ukuran request server.
    async function worker() {
      while (next < files.length) {
        const i = next++;
        update(i, { status: "mengunggah" });
        const form = new FormData();
        form.append("event", slug);
        form.append("file", files[i]);
        try {
          const res = await apiFetch("/api/runs/certificates", { method: "POST", body: form });
          const body = await res.json().catch(() => ({}));
          if (res.ok) update(i, { status: "ok", message: body.certificateNo + " · " + (body.registrantName || "") });
          else update(i, { status: "gagal", message: body.error || "Gagal mengunggah." });
        } catch (err) {
          update(i, { status: "gagal", message: "Tidak bisa terhubung ke server." });
        }
      }
    }
    await Promise.all([worker(), worker(), worker()]);
    load();
  }

  async function hapusSertifikat(item) {
    if (!confirm("Hapus PDF khusus " + item.certificateNo + "? Peserta akan kembali mendapat sertifikat otomatis.")) return;
    setBusyId(item.id);
    const res = await apiFetch("/api/runs/certificates?event=" + encodeURIComponent(slug) + "&certificateNo=" + encodeURIComponent(item.certificateNo), { method: "DELETE" });
    setBusyId(null);
    if (!res.ok) { alert("Gagal menghapus."); return; }
    load();
  }

  async function load() {
    if (!slug) return;
    setLoading(true); setError("");
    const res = await apiFetch("/api/runs?event=" + encodeURIComponent(slug));
    if (res.status === 401) { location.reload(); return; }
    const body = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) { setError(body.error || "Gagal memuat data."); return; }
    setItems(body.items || []);
  }
  useEffect(() => { load(); }, [slug]);

  async function review(item, status) {
    let rejectReason = "";
    if (status === "rejected") {
      rejectReason = await tanya("Alasan penolakan (ditampilkan ke peserta):", "Screenshot tidak menunjukkan jarak/waktu/tanggal dengan jelas.");
      if (rejectReason == null) return;
      rejectReason = rejectReason.trim();
      if (!rejectReason) { alert("Alasan wajib diisi."); return; }
    }
    setBusyId(item.id);
    const res = await apiFetch("/api/runs/" + item.id, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, rejectReason }),
    });
    setBusyId(null);
    if (!res.ok) { const b = await res.json().catch(() => ({})); alert(b.error || "Gagal menyimpan."); return; }
    load();
  }
  // Versi sertifikat per peserta: nama saja (bukti tidak menampilkan data lengkap) atau lengkap dengan hasil lari.
  async function setVariant(item, nameOnly) {
    setBusyId(item.id);
    const res = await apiFetch("/api/runs/" + item.id, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ certNameOnly: nameOnly }),
    });
    setBusyId(null);
    if (!res.ok) { const b = await res.json().catch(() => ({})); alert(b.error || "Gagal menyimpan."); return; }
    load();
  }

  function eksporPeringkat() {
    const rows = items.filter((i) => i.status === "accepted").sort((a, b) => a.rank - b.rank);
    const header = ["Peringkat", "No. Sertifikat", "Versi Sertifikat", "Nama Peserta", "Kode Tiket", "Pendaftar", "Email", "Telepon", "Jarak (km)", "Waktu", "Pace (/km)", "Tanggal Lari", "Aplikasi"];
    const lines = [header.join(",")].concat(rows.map((r) => [r.rank, r.certificateNo, r.certNameOnly ? "Nama saja" : "Dengan hasil lari", r.participantName, r.ticketCode, r.registrantName, r.email, r.phone, r.distanceKm, formatDurasi(r.durationSeconds), formatPace(r.paceSeconds), r.runDate, r.appName].map(csvCell).join(",")));
    download("peringkat-" + slug + ".csv", "﻿" + lines.join("\n"), "text/csv;charset=utf-8");
  }

  if (!runEvents.length) {
    return (
      <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-ink/50">
        Belum ada event yang mengaktifkan setor bukti lari. Aktifkan di tab Event → Edit → "Aktifkan setor bukti lari".
      </p>
    );
  }

  const accepted = items.filter((i) => i.status === "accepted");
  const totalKm = accepted.reduce((s, i) => s + i.distanceKm, 0);
  const needle = q.trim().toLowerCase();
  const shown = items
    .filter((i) => !filter || i.status === filter)
    .filter((i) => !needle || (i.participantName + " " + i.ticketCode + " " + i.email + " " + i.registrantName).toLowerCase().includes(needle))
    .sort((a, b) => (a.rank || 1e9) - (b.rank || 1e9) || b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-extrabold text-brand-dark">Hasil Lari</h2>
        <button onClick={eksporPeringkat} disabled={!accepted.length} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-ink/70 hover:bg-slate-50 disabled:opacity-50">Ekspor Peringkat CSV</button>
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-3"><p className="text-xs text-ink/45">Finisher (diterima)</p><p className="text-xl font-extrabold text-brand-dark">{accepted.length}</p></div>
        <div className="rounded-xl border border-slate-200 bg-white p-3"><p className="text-xs text-ink/45">Ditolak</p><p className="text-xl font-extrabold text-orange">{items.length - accepted.length}</p></div>
        <div className="rounded-xl border border-slate-200 bg-white p-3"><p className="text-xs text-ink/45">Total jarak</p><p className="text-xl font-extrabold text-brand-dark">{totalKm.toLocaleString("id-ID", { maximumFractionDigits: 1 })} km</p></div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-brand-dark">Sertifikat PDF khusus (opsional)</p>
            <p className="text-xs text-ink/55">
              Menggantikan sertifikat otomatis untuk peserta tertentu. Nama file = No. Sertifikat,
              mis. <code>YKS-AB12CD-1.pdf</code> (lihat kolom Sertifikat atau Ekspor Peringkat CSV). Maks 4MB per file.
            </p>
          </div>
          <label className="cursor-pointer rounded-lg bg-brand px-3 py-2 text-xs font-bold text-white hover:bg-brand-600">
            Unggah PDF (bisa banyak)
            <input type="file" accept="application/pdf,.pdf" multiple className="hidden" onChange={uploadCertificates} />
          </label>
        </div>
        {uploads.length > 0 && (
          <div className="mt-3 max-h-56 space-y-1 overflow-y-auto border-t border-slate-100 pt-2 text-xs">
            <p className="font-semibold text-ink/60">
              {uploads.filter((u) => u.status === "ok").length} berhasil · {uploads.filter((u) => u.status === "gagal").length} gagal · {uploads.length} file
            </p>
            {uploads.map((u, i) => (
              <p key={i} className={u.status === "gagal" ? "text-orange" : u.status === "ok" ? "text-brand-700" : "text-ink/45"}>
                {u.status === "ok" ? "✓" : u.status === "gagal" ? "✗" : "…"} {u.name}{u.message ? " — " + u.message : ""}
              </p>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {runEvents.length > 1 && (
          <select value={slug} onChange={(e) => setSlug(e.target.value)} className={inputCls + " max-w-xs"}>
            {runEvents.map((e) => <option key={e.slug} value={e.slug}>{e.title}</option>)}
          </select>
        )}
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama/kode tiket/email…" className={inputCls + " max-w-xs"} />
        <select value={filter} onChange={(e) => setFilter(e.target.value)} className={inputCls + " max-w-[180px]"}>
          <option value="">Semua status</option>
          <option value="accepted">Diterima</option>
          <option value="rejected">Ditolak</option>
        </select>
        <button onClick={load} className="rounded-lg bg-brand px-4 py-2 text-sm font-bold text-white hover:bg-brand-600">Muat ulang</button>
      </div>

      {error && <p className="rounded-lg bg-orange/10 px-3 py-2 text-sm text-orange">{error}</p>}
      {loading ? (
        <p className="py-8 text-center text-sm text-ink/40">Memuat…</p>
      ) : shown.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-ink/50">Belum ada setoran bukti lari.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-ink/40">
                <th className="px-3 py-2">#</th>
                <th className="px-3 py-2">Peserta</th>
                <th className="px-3 py-2">Hasil</th>
                <th className="px-3 py-2">Tanggal</th>
                <th className="px-3 py-2">Bukti</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Sertifikat</th>
                <th className="px-3 py-2">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id} className="border-b border-slate-100 align-top last:border-0">
                  <td className="px-3 py-2 font-extrabold text-brand-dark">{r.rank || "—"}</td>
                  <td className="px-3 py-2">
                    <p className="font-semibold text-ink">{r.participantName}</p>
                    <p className="text-xs text-ink/50"><span className="font-mono">{r.ticketCode}</span>{r.participantNo > 1 ? " · peserta " + r.participantNo : ""}</p>
                    <p className="text-xs text-ink/40">{r.email} · {r.phone}</p>
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    <p className="font-semibold">{r.distanceKm.toLocaleString("id-ID")} km · {formatDurasi(r.durationSeconds)}</p>
                    <p className="text-xs text-ink/50">pace {formatPace(r.paceSeconds)}/km{r.appName ? " · " + r.appName : ""}</p>
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap text-xs text-ink/60">{formatTanggal(r.runDate)}</td>
                  <td className="px-3 py-2">
                    {r.proofUrl ? (
                      <a href={r.proofUrl} target="_blank" rel="noopener noreferrer" title="Buka screenshot">
                        <img src={r.proofUrl} alt="" className="h-14 w-14 rounded-md border border-slate-200 object-cover" />
                      </a>
                    ) : <span className="text-xs text-ink/30">—</span>}
                  </td>
                  <td className="px-3 py-2">
                    {r.status === "accepted"
                      ? <span className="rounded-full bg-brand px-2.5 py-1 text-[11px] font-bold text-white">Diterima</span>
                      : <span className="rounded-full bg-orange/15 px-2.5 py-1 text-[11px] font-bold text-orange">Ditolak</span>}
                    {r.status === "rejected" && r.rejectReason && <p className="mt-1 max-w-[180px] text-[11px] text-ink/50">{r.rejectReason}</p>}
                  </td>
                  <td className="px-3 py-2 text-xs">
                    {r.customCertificateUrl ? (
                      <React.Fragment>
                        <a href={r.customCertificateUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand hover:underline">PDF khusus ↗</a>
                        <button disabled={busyId === r.id} onClick={() => hapusSertifikat(r)} className="ml-2 text-orange hover:underline disabled:opacity-50">hapus</button>
                      </React.Fragment>
                    ) : (
                      <React.Fragment>
                        <span className={r.certNameOnly ? "font-semibold text-orange" : "text-ink/60"}>{r.certNameOnly ? "Nama saja" : "Dengan hasil lari"}</span>
                        <button disabled={busyId === r.id} onClick={() => setVariant(r, !r.certNameOnly)} className="ml-2 text-brand hover:underline disabled:opacity-50">
                          {r.certNameOnly ? "jadikan lengkap" : "jadikan nama saja"}
                        </button>
                      </React.Fragment>
                    )}
                    <p className="mt-0.5 font-mono text-[10px] text-ink/40">{r.certificateNo}</p>
                  </td>
                  <td className="px-3 py-2">
                    {r.status === "accepted" ? (
                      <button disabled={busyId === r.id} onClick={() => review(r, "rejected")}
                        className="rounded-lg border border-orange/40 px-2.5 py-1 text-xs font-semibold text-orange hover:bg-orange/10 disabled:opacity-50">Tolak</button>
                    ) : (
                      <button disabled={busyId === r.id} onClick={() => review(r, "accepted")}
                        className="rounded-lg bg-brand px-2.5 py-1 text-xs font-bold text-white hover:bg-brand-600 disabled:opacity-50">Terima</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-ink/45">Link screenshot berlaku 1 jam — klik "Muat ulang" kalau gambar tidak terbuka.</p>
      {!((events.find((e) => e.slug === slug) || {}).certificateTemplateAlt) && (
        <p className="text-xs text-ink/45">Template "nama saja" belum diunggah untuk event ini (Edit Event, bagian Sertifikat). Sebelum itu, peserta bertanda "Nama saja" tetap mendapat template utama.</p>
      )}
    </div>
  );
}

/* ============ LOGIN ADMIN ============ */
/* ============ TOKO (event berbentuk katalog produk, mis. IBF) ============
   Sebuah event menjadi toko setelah "Jadikan toko" ditekan di sini. Produk, banner, rekening, dan QRIS
   khusus toko disimpan di server lewat /api/admin/store/… (terpisah dari konten event, tidak ikut
   simpan-otomatis). Setiap bagian punya tombol Simpan sendiri. Pesanan toko tampil di tab Pendaftaran. */
async function tokoFetch(path, opts) {
  try {
    const res = await apiFetch(path, opts);
    if (res.status === 401) { location.reload(); return { ok: false, error: "Sesi berakhir." }; }
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, status: res.status, error: body.error || "Gagal memproses permintaan." };
    return { ok: true, data: body };
  } catch (e) {
    return { ok: false, error: "Tidak bisa terhubung ke server." };
  }
}
const tokoJson = (method, body) => ({ method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
/** Unggah gambar toko: diperkecil dulu di browser supaya halaman toko ringan dan kuota penyimpanan hemat. */
async function uploadStoreImage(file, maxSide) {
  try {
    let toUpload = file;
    try { toUpload = await compressImageForUpload(file, maxSide, 0.8); } catch (e) {}
    const form = new FormData();
    form.append("file", toUpload);
    const res = await apiFetch("/api/content/image", { method: "POST", body: form });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: body.error || "Gagal mengunggah gambar." };
    return { ok: true, url: body.url };
  } catch (e) {
    return { ok: false, error: "Tidak bisa terhubung ke server." };
  }
}
const rupiahToko = (n) => "Rp" + (Number(n) || 0).toLocaleString("id-ID");
const FASE_TOKO = {
  soon: { text: "Belum dibuka", cls: "bg-gold/25 text-orange" },
  open: { text: "Buka", cls: "bg-brand-50 text-brand-700" },
  preorder: { text: "Buka (pre-order)", cls: "bg-brand-50 text-brand-700" },
  closed: { text: "Tutup", cls: "bg-slate-200 text-ink/60" },
};
const btnUtama = "rounded-lg bg-brand px-4 py-2 text-sm font-bold text-white hover:bg-brand-600 disabled:opacity-50";
const btnBiasa = "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-ink/70 hover:bg-slate-50 disabled:opacity-50";

function emptyProduct() {
  return { name: "", description: "", price: 0, strikePrice: 0, weightGrams: 0, stock: 0, images: [], variantGroups: [], active: true, sortOrder: 0 };
}

function ProdukForm({ slug, initial, onSaved, onCancel }) {
  const isNew = !initial.id;
  const [p, setP] = useState(() => Object.assign(emptyProduct(), clone(initial)));
  // Varian diketik sebagai teks: pilihan dipisah koma.
  // images: foto per pilihan, { "Desain 1": url }. Kuncinya nama pilihan persis seperti diketik.
  const [groups, setGroups] = useState(() => (initial.variantGroups || []).map((g) => ({ name: g.name, text: g.options.join(", "), images: Object.assign({}, g.images || {}) })));
  const pilihanDari = (text) => { const out = []; text.split(",").map((o) => o.trim()).filter(Boolean).forEach((o) => { if (out.indexOf(o) === -1) out.push(o); }); return out; };
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const set = (k, v) => setP((x) => Object.assign({}, x, { [k]: v }));

  async function tambahFoto(e) {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length) return;
    setError(""); setUploading(true);
    let images = p.images.slice();
    for (const f of files) {
      if (images.length >= 6) { setError("Maksimal 6 foto per produk."); break; }
      const res = await uploadStoreImage(f, 1200);
      if (!res.ok) { setError(res.error); break; }
      images = images.concat(res.url);
      set("images", images);
    }
    setUploading(false);
  }
  async function fotoVarian(e, gi, opt) {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    setError(""); setUploading(true);
    const res = await uploadStoreImage(file, 1200);
    setUploading(false);
    if (!res.ok) { setError(res.error); return; }
    setGroups((gs) => gs.map((x, j) => (j === gi ? Object.assign({}, x, { images: Object.assign({}, x.images, { [opt]: res.url }) }) : x)));
  }
  const hapusFotoVarian = (gi, opt) => setGroups((gs) => gs.map((x, j) => {
    if (j !== gi) return x;
    const images = Object.assign({}, x.images); delete images[opt];
    return Object.assign({}, x, { images });
  }));
  const pindahFoto = (i, d) => {
    const arr = p.images.slice(); const j = i + d;
    if (j < 0 || j >= arr.length) return;
    const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    set("images", arr);
  };

  async function simpan(e) {
    e.preventDefault();
    const variantGroups = groups
      .map((g) => {
        const options = pilihanDari(g.text);
        const images = {};
        options.forEach((o) => { if (g.images && g.images[o]) images[o] = g.images[o]; });
        return { name: g.name.trim(), options, images };
      })
      .filter((g) => g.name || g.options.length);
    if (variantGroups.some((g) => !g.name || !g.options.length)) { setError("Setiap varian butuh nama (mis. Warna) dan minimal satu pilihan."); return; }
    // Batas panjang sama dengan server; tanpa pemeriksaan ini teks yang kepanjangan terpotong diam-diam saat disimpan.
    const namaVarianPanjang = variantGroups.find((g) => g.name.length > 30);
    if (namaVarianPanjang) { setError("Nama varian \"" + namaVarianPanjang.name + "\" terlalu panjang. Maksimal 30 huruf."); return; }
    const pilihanPanjang = variantGroups.reduce((found, g) => found || g.options.find((o) => o.length > 40), null);
    if (pilihanPanjang) { setError("Pilihan varian \"" + pilihanPanjang + "\" terlalu panjang (" + pilihanPanjang.length + " huruf). Maksimal 40 huruf per pilihan."); return; }
    if (!p.name.trim()) { setError("Nama produk wajib diisi."); return; }
    if (p.name.trim().length > 120) { setError("Nama produk terlalu panjang. Maksimal 120 huruf."); return; }
    if (!(p.price >= 1000)) { setError("Harga jual minimal Rp1.000."); return; }
    if (p.strikePrice && p.strikePrice <= p.price) { setError("Harga coret harus lebih besar dari harga jual. Kosongkan (0) bila tidak ada diskon."); return; }
    if (!(p.weightGrams >= 1)) { setError("Berat produk wajib diisi dalam gram. Dipakai untuk menghitung ongkir."); return; }
    setError(""); setSaving(true);
    const payload = {
      name: p.name, description: p.description, price: p.price, strikePrice: p.strikePrice || 0, weightGrams: p.weightGrams,
      stock: p.stock, images: p.images, variantGroups, active: p.active, sortOrder: p.sortOrder || 0,
    };
    if (!isNew) payload.stockWas = initial.stock;
    const res = isNew
      ? await tokoFetch("/api/admin/store/" + slug + "/products", tokoJson("POST", payload))
      : await tokoFetch("/api/admin/store/products/" + initial.id, tokoJson("PATCH", payload));
    setSaving(false);
    if (!res.ok) { setError(res.error); return; }
    onSaved(res.data.product);
  }

  const disc = p.strikePrice > p.price && p.price > 0 ? Math.round((1 - p.price / p.strikePrice) * 100) : 0;
  return (
    <form onSubmit={simpan} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-bold text-ink">{isNew ? "Produk baru" : "Ubah produk"}</h3>
        <Toggle label="Tampil di toko" checked={p.active} onChange={(v) => set("active", v)} />
      </div>
      <Text label="Nama produk" value={p.name} onChange={(v) => set("name", v)} placeholder="mis. Komik Sahabat Palestina Jilid 1" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Num label="Harga jual (Rp)" value={p.price} onChange={(v) => set("price", v)} />
        <Num label="Harga coret (Rp)" value={p.strikePrice} onChange={(v) => set("strikePrice", v)} hint={disc ? "Tampil diskon " + disc + "%" : "0 = tanpa harga coret"} />
        <Num label="Berat (gram)" value={p.weightGrams} onChange={(v) => set("weightGrams", v)} hint="Termasuk kemasan. Ongkir dihitung per kg." />
        <Num label="Stok tersedia" value={p.stock} onChange={(v) => set("stock", v)} hint={isNew ? "0 = tampil \"Stok habis\"" : "Sudah dikurangi pesanan yang berjalan"} />
      </div>
      <Area label="Deskripsi" value={p.description} onChange={(v) => set("description", v)} rows={5} hint="Baris kosong memisahkan paragraf." />

      <div>
        <Label>Foto produk</Label>
        <div className="flex flex-wrap gap-3">
          {p.images.map((src, i) => (
            <div key={src} className="w-24">
              <div className="relative aspect-square overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                <img src={src} alt="" className="h-full w-full object-cover" />
                {i === 0 && <span className="absolute left-1 top-1 rounded bg-brand px-1 text-[10px] font-bold text-white">Utama</span>}
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px] font-semibold text-ink/50">
                <span>
                  <button type="button" disabled={i === 0} onClick={() => pindahFoto(i, -1)} className="px-1 hover:text-ink disabled:opacity-30" aria-label="Geser ke kiri">‹</button>
                  <button type="button" disabled={i === p.images.length - 1} onClick={() => pindahFoto(i, 1)} className="px-1 hover:text-ink disabled:opacity-30" aria-label="Geser ke kanan">›</button>
                </span>
                <button type="button" onClick={() => set("images", p.images.filter((x) => x !== src))} className="text-orange hover:underline">Hapus</button>
              </div>
            </div>
          ))}
          {p.images.length < 6 && (
            <label className="grid aspect-square w-24 cursor-pointer place-items-center rounded-lg border border-dashed border-slate-300 bg-white text-center text-xs font-semibold text-ink/55 hover:bg-slate-50">
              {uploading ? "Mengunggah…" : "+ Foto"}
              <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={tambahFoto} disabled={uploading} />
            </label>
          )}
        </div>
        <p className="mt-1 text-xs text-ink/45">Foto persegi (1:1), maksimal 6. Foto pertama tampil di kartu produk. Gambar diperkecil otomatis saat diunggah.</p>
      </div>

      <div>
        <Label>Varian (opsional)</Label>
        <div className="space-y-2">
          {groups.map((g, i) => (
            <div key={i} className="flex flex-wrap items-start gap-2">
              <input className={inputCls + " max-w-[150px]"} value={g.name} placeholder="mis. Warna" aria-label="Nama varian" disabled={uploading}
                onChange={(e) => setGroups(groups.map((x, j) => (j === i ? Object.assign({}, x, { name: e.target.value }) : x)))} />
              <input className={inputCls + " min-w-[220px] flex-1"} value={g.text} placeholder="Pilihan dipisah koma, mis. Hitam, Putih" aria-label="Pilihan varian" disabled={uploading}
                onChange={(e) => setGroups(groups.map((x, j) => (j === i ? Object.assign({}, x, { text: e.target.value }) : x)))} />
              <button type="button" disabled={uploading} onClick={() => setGroups(groups.filter((_, j) => j !== i))} className="px-2 py-2 text-sm font-semibold text-orange hover:underline disabled:opacity-40">Hapus</button>
              {pilihanDari(g.text).length > 0 && (
                <div className="flex w-full flex-wrap gap-2 rounded-lg bg-slate-50 p-2">
                  {pilihanDari(g.text).map((o) => {
                    const src = g.images && g.images[o];
                    return (
                      <div key={o} className="w-20 text-center">
                        <label className={"relative grid aspect-square w-20 cursor-pointer place-items-center overflow-hidden rounded-lg border bg-white text-[11px] font-semibold text-ink/50 hover:bg-slate-50 " + (src ? "border-slate-200" : "border-dashed border-slate-300")}>
                          {src ? <img src={src} alt="" className="h-full w-full object-cover" /> : (uploading ? "…" : "+ Foto")}
                          <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" aria-label={"Foto untuk " + o} onChange={(e) => fotoVarian(e, i, o)} disabled={uploading} />
                        </label>
                        <p className="mt-1 line-clamp-2 break-words text-[11px] leading-tight text-ink/70" title={o}>{o}</p>
                        {src && <button type="button" disabled={uploading} onClick={() => hapusFotoVarian(i, o)} className="text-[11px] font-semibold text-orange hover:underline disabled:opacity-40">Hapus foto</button>}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
        {groups.length < 3 && (
          <button type="button" disabled={uploading} onClick={() => setGroups(groups.concat({ name: groups.length === 0 ? "Desain" : groups.length === 1 ? "Warna" : "", text: "", images: {} }))}
            className="mt-2 text-sm font-semibold text-brand hover:underline">+ Tambah varian</button>
        )}
        <p className="mt-1 text-xs text-ink/45">Pembeli wajib memilih satu pilihan dari tiap varian. Harga dan stok berlaku untuk semua varian produk ini. Foto pilihan (opsional) tampil saat pembeli memilihnya; kalau nama pilihan diubah, unggah ulang fotonya.</p>
      </div>

      <div className="max-w-[160px]"><Num label="Urutan tampil" value={p.sortOrder} onChange={(v) => set("sortOrder", v)} hint="Angka kecil tampil lebih dulu" /></div>

      {error && <p role="alert" className="rounded-lg bg-orange/10 px-3 py-2 text-sm font-semibold text-orange">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={saving || uploading} className={btnUtama}>{saving ? "Menyimpan…" : "Simpan produk"}</button>
        <button type="button" onClick={onCancel} className={btnBiasa}>Batal</button>
      </div>
    </form>
  );
}

function TokoProduk({ slug, products, reload }) {
  const [editing, setEditing] = useState(null); // null | "new" | id produk
  const [busyId, setBusyId] = useState(null);
  async function hapus(p) {
    if (!confirm("Hapus produk \"" + p.name + "\"?\n\nPesanan yang sudah ada tidak berubah. Kalau hanya ingin menyembunyikan, matikan \"Tampil di toko\".")) return;
    setBusyId(p.id);
    const res = await tokoFetch("/api/admin/store/products/" + p.id, { method: "DELETE" });
    setBusyId(null);
    if (!res.ok) alert(res.error);
    reload();
  }
  if (editing) {
    const initial = editing === "new" ? Object.assign(emptyProduct(), { sortOrder: (products.length + 1) * 10 }) : products.find((x) => x.id === editing);
    if (initial) return <ProdukForm key={editing} slug={slug} initial={initial} onSaved={() => { setEditing(null); reload(); }} onCancel={() => setEditing(null)} />;
  }
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-ink/60">{products.length} produk, {products.filter((p) => p.active).length} tampil di toko</p>
        <button type="button" onClick={() => setEditing("new")} className={btnUtama}>+ Produk</button>
      </div>
      {products.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white py-12 text-center text-sm text-ink/55">Belum ada produk. Tekan "+ Produk" untuk menambah yang pertama.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-ink/45">
              <tr><th className="min-w-[280px] px-3 py-2">Produk</th><th className="px-3 py-2">Harga</th><th className="px-3 py-2">Berat</th><th className="px-3 py-2">Stok</th><th className="px-3 py-2">Status</th><th className="px-3 py-2"></th></tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-3">
                      <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-50">{p.images[0] && <img src={p.images[0]} alt="" className="h-full w-full object-cover" />}</div>
                      <div className="min-w-0">
                        <p className="font-semibold text-ink">{p.name}</p>
                        <p className="text-xs text-ink/45">{p.variantGroups.length ? p.variantGroups.map((g) => g.name + ": " + g.options.join(", ")).join(" · ") : "Tanpa varian"}</p>
                      </div>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 font-semibold">{rupiahToko(p.price)}{p.strikePrice > p.price && <span className="ml-1.5 text-xs font-normal text-ink/40 line-through">{rupiahToko(p.strikePrice)}</span>}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-ink/70">{p.weightGrams} g</td>
                  <td className={"whitespace-nowrap px-3 py-2 font-semibold " + (p.stock <= 0 ? "text-orange" : p.stock <= 5 ? "text-orange" : "text-ink")}>{p.stock <= 0 ? "Habis" : p.stock}</td>
                  <td className="whitespace-nowrap px-3 py-2"><span className={"rounded-full px-2 py-0.5 text-[11px] font-bold " + (p.active ? "bg-brand-50 text-brand-700" : "bg-slate-200 text-ink/55")}>{p.active ? "Tampil" : "Disembunyikan"}</span></td>
                  <td className="whitespace-nowrap px-3 py-2 text-right">
                    <button type="button" onClick={() => setEditing(p.id)} className="font-semibold text-brand hover:underline">Ubah</button>
                    <button type="button" disabled={busyId === p.id} onClick={() => hapus(p)} className="ml-3 font-semibold text-orange hover:underline disabled:opacity-50">Hapus</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function TokoBanner({ slug, banners, products, onSave }) {
  const [list, setList] = useState(() => clone(banners));
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);
  const serverKey = JSON.stringify(banners);
  useEffect(() => { setList(clone(banners)); }, [serverKey]);
  const dirty = JSON.stringify(list) !== serverKey;
  const ubah = (i, patch) => { setMsg(null); setList(list.map((b, j) => (j === i ? Object.assign({}, b, patch) : b))); };
  async function tambah(e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (list.length >= 8) { setMsg({ ok: false, text: "Maksimal 8 banner." }); return; }
    setMsg(null); setUploading(true);
    const res = await uploadStoreImage(file, 1600);
    setUploading(false);
    if (!res.ok) { setMsg({ ok: false, text: res.error }); return; }
    setList(list.concat({ image: res.url, alt: "", link: "" }));
  }
  const pindah = (i, d) => {
    const arr = list.slice(); const j = i + d;
    if (j < 0 || j >= arr.length) return;
    const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    setMsg(null); setList(arr);
  };
  async function simpan() {
    if (list.some((x) => (x.alt || "").length > 120)) { setMsg({ ok: false, text: "Keterangan banner maksimal 120 huruf." }); return; }
    setSaving(true); setMsg(null);
    const res = await onSave({ banners: list });
    setSaving(false);
    setMsg(res.ok ? { ok: true, text: "Banner tersimpan dan tayang." } : { ok: false, text: res.error });
  }
  const linkProduk = (id) => "#/event/" + slug + "/produk/" + id;
  return (
    <div className="space-y-3">
      <p className="text-sm text-ink/60">Banner tampil sebagai slider di bagian atas halaman toko dan berganti sendiri tiap 5 detik. Ukuran yang disarankan 1600 × 640 piksel (5:2).</p>
      {list.length === 0 && <p className="rounded-xl border border-dashed border-slate-300 bg-white py-10 text-center text-sm text-ink/55">Belum ada banner. Tanpa banner, halaman toko menampilkan poster event.</p>}
      {list.map((b, i) => {
        const jenis = !b.link ? "none" : b.link.indexOf("#/event/" + slug + "/produk/") === 0 ? "produk" : "url";
        return (
          <div key={b.image} className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3 sm:flex-row">
            <img src={b.image} alt="" className="aspect-[5/2] w-full rounded-lg object-cover sm:w-64" />
            <div className="min-w-0 flex-1 space-y-2">
              <input className={inputCls} value={b.alt} placeholder="Keterangan singkat (untuk pembaca layar)" aria-label="Keterangan banner" onChange={(e) => ubah(i, { alt: e.target.value })} />
              <div className="flex flex-wrap gap-2">
                <select className={inputCls + " max-w-[200px]"} value={jenis} aria-label="Tujuan banner"
                  onChange={(e) => ubah(i, { link: e.target.value === "none" ? "" : e.target.value === "produk" ? (products[0] ? linkProduk(products[0].id) : "") : "https://" })}>
                  <option value="none">Tanpa tautan</option>
                  <option value="produk" disabled={!products.length}>Buka produk</option>
                  <option value="url">Buka alamat web</option>
                </select>
                {jenis === "produk" && (
                  <select className={inputCls + " min-w-[200px] flex-1"} value={b.link} aria-label="Produk tujuan" onChange={(e) => ubah(i, { link: e.target.value })}>
                    {products.map((p) => <option key={p.id} value={linkProduk(p.id)}>{p.name}</option>)}
                  </select>
                )}
                {jenis === "url" && <input className={inputCls + " min-w-[200px] flex-1"} value={b.link} placeholder="https://…" aria-label="Alamat web tujuan" onChange={(e) => ubah(i, { link: e.target.value })} />}
              </div>
              <div className="flex items-center gap-3 text-sm font-semibold text-ink/55">
                <button type="button" disabled={i === 0} onClick={() => pindah(i, -1)} className="hover:text-ink disabled:opacity-30">Naik</button>
                <button type="button" disabled={i === list.length - 1} onClick={() => pindah(i, 1)} className="hover:text-ink disabled:opacity-30">Turun</button>
                <button type="button" onClick={() => { setMsg(null); setList(list.filter((_, j) => j !== i)); }} className="text-orange hover:underline">Hapus</button>
              </div>
            </div>
          </div>
        );
      })}
      <div className="flex flex-wrap items-center gap-2">
        <label className={btnBiasa + " cursor-pointer"}>
          {uploading ? "Mengunggah…" : "+ Banner"}
          <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={tambah} disabled={uploading} />
        </label>
        <button type="button" onClick={simpan} disabled={!dirty || saving || uploading} className={btnUtama}>{saving ? "Menyimpan…" : "Simpan banner"}</button>
        {dirty && !saving && <span className="text-xs font-semibold text-orange">Ada perubahan yang belum disimpan</span>}
        {msg && <span className={"text-xs font-semibold " + (msg.ok ? "text-brand-700" : "text-orange")}>{msg.text}</span>}
      </div>
    </div>
  );
}

function TokoPengaturan({ store, event, onSave }) {
  const awal = () => ({
    enabled: store.enabled, headline: store.headline, notice: store.notice, preorderFrom: store.preorderFrom, preorderNote: store.preorderNote,
    bankName: store.bankName, accountNumber: store.accountNumber, accountHolder: store.accountHolder,
    qris: store.qris, qrisEnabled: store.qrisEnabled, infakEnabled: store.infakEnabled, infakLabel: store.infakLabel,
  });
  const [s, setS] = useState(awal);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);
  const serverKey = JSON.stringify(awal());
  useEffect(() => { setS(awal()); }, [serverKey]);
  const dirty = JSON.stringify(s) !== serverKey;
  const set = (k, v) => { setMsg(null); setS((x) => Object.assign({}, x, { [k]: v })); };
  async function simpan(e) {
    e.preventDefault();
    if (s.qris && !qrisValid(s.qris)) { setMsg({ ok: false, text: "Payload QRIS tidak valid. Salin ulang dari hasil scan QRIS." }); return; }
    if ((s.headline || "").length > 120) { setMsg({ ok: false, text: "Kalimat di bawah judul toko maksimal 120 huruf." }); return; }
    if ((s.notice || "").length > 300) { setMsg({ ok: false, text: "Pengumuman maksimal 300 huruf." }); return; }
    setSaving(true); setMsg(null);
    const res = await onSave(s);
    setSaving(false);
    setMsg(res.ok ? { ok: true, text: "Pengaturan tersimpan dan berlaku." } : { ok: false, text: res.error });
  }
  const kartu = "space-y-4 rounded-xl border border-slate-200 bg-white p-5";
  return (
    <form onSubmit={simpan} className="space-y-4">
      <div className={kartu}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-bold text-ink">Tampilan dan masa jualan</h3>
          <Toggle label="Toko aktif" checked={s.enabled} onChange={(v) => set("enabled", v)} />
        </div>
        {!s.enabled && <p className="rounded-lg bg-orange/10 px-3 py-2 text-xs text-orange">Toko nonaktif: halaman event kembali menjadi halaman event biasa dan pesanan baru ditolak.</p>}
        <Text label="Kalimat di bawah judul toko" value={s.headline} onChange={(v) => set("headline", v)} placeholder="mis. Komik dan merchandise Yakesma di IBF, 9–13 Desember 2026" />
        <Text label="Pengumuman (opsional)" value={s.notice} onChange={(v) => set("notice", v)} placeholder="mis. Promo IBF: harga khusus selama pameran" hint="Tampil sebagai pita kuning di bawah banner." />
        <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-ink/65">
          Toko buka {formatTanggal(event.date)} dan tutup {formatTanggal(event.dateEnd || event.date)}. Tanggal ini mengikuti tanggal mulai dan selesai event, ubah di menu Event.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Text type="date" label="Mulai pre-order" value={s.preorderFrom} onChange={(v) => set("preorderFrom", v)} hint="Sejak tanggal ini produk berlabel Pre-order. Kosongkan bila tidak ada." />
          <Text label="Catatan pre-order" value={s.preorderNote} onChange={(v) => set("preorderNote", v)} placeholder="mis. Pesanan pre-order dikirim mulai 21 Desember 2026" />
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Toggle label="Tawarkan infak tambahan di keranjang" checked={s.infakEnabled} onChange={(v) => set("infakEnabled", v)} />
        </div>
        {s.infakEnabled && <Text label="Judul infak" value={s.infakLabel} onChange={(v) => set("infakLabel", v)} />}
      </div>

      <div className={kartu}>
        <div>
          <h3 className="font-bold text-ink">Pembayaran khusus toko</h3>
          <p className="mt-0.5 text-xs text-ink/55">Hanya dipakai pesanan toko ini. Pendaftaran event lain tetap memakai QRIS dan rekening di menu Pengaturan.</p>
        </div>
        <Toggle label="Aktifkan pembayaran QRIS toko" checked={!!s.qris && s.qrisEnabled !== false} onChange={(v) => set("qrisEnabled", v)} />
        <Area label="Payload QRIS" value={s.qris} onChange={(v) => set("qris", v.replace(/[\r\n\t]+/g, ""))} rows={3} hint="Teks hasil scan gambar QRIS statis (diawali 000201). Total pesanan ditambah kode unik agar mudah dicocokkan dengan mutasi." />
        {s.qris ? (
          qrisValid(s.qris)
            ? <p className="text-xs font-semibold text-brand-700">QRIS valid, a.n. {qrisInfo(s.qris).merchant}{qrisInfo(s.qris).nmid ? " · NMID " + qrisInfo(s.qris).nmid : ""}</p>
            : <p className="text-xs font-semibold text-orange">Payload QRIS belum valid (CRC tidak cocok).</p>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-3">
          <Text label="Nama bank" value={s.bankName} onChange={(v) => set("bankName", v)} placeholder="mis. Bank Syariah Indonesia (BSI)" />
          <Text label="Nomor rekening" value={s.accountNumber} onChange={(v) => set("accountNumber", v)} />
          <Text label="Atas nama" value={s.accountHolder} onChange={(v) => set("accountHolder", v)} />
        </div>
        <p className="text-xs text-ink/45">Rekening ditampilkan ke pembeli hanya bila QRIS toko belum diisi atau dimatikan.</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={!dirty || saving} className={btnUtama}>{saving ? "Menyimpan…" : "Simpan pengaturan"}</button>
        {dirty && !saving && <span className="text-xs font-semibold text-orange">Ada perubahan yang belum disimpan</span>}
        {msg && <span className={"text-xs font-semibold " + (msg.ok ? "text-brand-700" : "text-orange")}>{msg.text}</span>}
      </div>
    </form>
  );
}

function TokoPanel({ events, onShowOrders }) {
  // Tidak ada pilihan bawaan selain event yang memang sudah toko: mencegah event berjalan (mis. event lari)
  // tidak sengaja dijadikan toko, yang akan menutup form pendaftarannya.
  const tokoAwal = (events.find((e) => e.store) || {}).slug || "";
  const [slug, setSlug] = useState(tokoAwal);
  const [state, setState] = useState({ status: "loading" });
  const [sub, setSub] = useState("produk");
  const [creating, setCreating] = useState(false);
  const event = events.find((e) => e.slug === slug) || null;

  async function load(diam) {
    if (!slug) { setState({ status: "ready", data: { store: null, products: [] } }); return; }
    if (!diam) setState({ status: "loading" });
    const res = await tokoFetch("/api/admin/store/" + slug);
    setState(res.ok ? { status: "ready", data: res.data } : { status: "error", error: res.error });
  }
  useEffect(() => { load(); }, [slug]);

  async function simpanPengaturan(patch) {
    const cur = state.data.store;
    const body = Object.assign({
      enabled: cur.enabled, headline: cur.headline, notice: cur.notice, banners: cur.banners, preorderFrom: cur.preorderFrom, preorderNote: cur.preorderNote,
      bankName: cur.bankName, accountNumber: cur.accountNumber, accountHolder: cur.accountHolder, qris: cur.qris, qrisEnabled: cur.qrisEnabled,
      infakEnabled: cur.infakEnabled, infakLabel: cur.infakLabel,
    }, patch);
    const res = await tokoFetch("/api/admin/store/" + slug, tokoJson("PUT", body));
    if (res.ok) await load(true);
    return res;
  }
  async function jadikanToko() {
    if (!confirm("Jadikan \"" + event.title + "\" sebagai toko?\n\nHalaman event ini akan berubah menjadi katalog produk dan form pendaftarannya tidak bisa dipakai lagi. Jangan lakukan ini pada event yang sedang menerima pendaftaran.")) return;
    setCreating(true);
    const res = await tokoFetch("/api/admin/store/" + slug, tokoJson("PUT", { enabled: true }));
    setCreating(false);
    if (!res.ok) { alert(res.error); return; }
    load();
  }

  const data = state.status === "ready" ? state.data : null;
  const fase = data && data.phase ? FASE_TOKO[data.phase] : null;
  const counts = (data && data.orderCounts) || {};
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-[240px] flex-1">
          <Label>Event</Label>
          <select className={inputCls + " max-w-md"} value={slug} onChange={(e) => { setSub("produk"); setSlug(e.target.value); }}>
            <option value="">Pilih event…</option>
            {events.map((e) => <option key={e.slug} value={e.slug}>{e.title}{e.store ? " (toko)" : ""}</option>)}
          </select>
        </div>
        {data && data.store && (
          <a href={"../#/event/" + slug} target="_blank" rel="noopener" className={btnBiasa}>Buka halaman toko</a>
        )}
      </div>

      {state.status === "loading" && <p className="py-10 text-center text-sm text-ink/45">Memuat…</p>}
      {state.status === "error" && (
        <div className="rounded-xl border border-orange/30 bg-orange/5 p-4 text-sm">
          <p className="font-semibold text-ink">{state.error}</p>
          <button type="button" onClick={() => load()} className="mt-2 font-semibold text-brand hover:underline">Coba lagi</button>
        </div>
      )}

      {data && !data.store && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm">
          <p className="font-bold text-ink">{event ? "\"" + event.title + "\" belum menjadi toko" : "Pilih event yang akan dijadikan toko"}</p>
          <p className="mt-1 text-ink/65">
            Event yang dijadikan toko tampil sebagai katalog produk dengan keranjang, ongkir POS per berat, serta rekening dan QRIS sendiri.
            Form pendaftaran event itu tidak dipakai lagi. Buat dulu event-nya di menu Event (judul, poster, tanggal mulai dan selesai), lalu jadikan toko di sini.
          </p>
          {event && <button type="button" onClick={jadikanToko} disabled={creating} className={btnUtama + " mt-4"}>{creating ? "Membuat…" : "Jadikan toko"}</button>}
        </div>
      )}

      {data && data.store && event && (
        <React.Fragment>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
            {!data.store.enabled
              ? <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-bold text-ink/60">Nonaktif</span>
              : fase && <span className={"rounded-full px-2.5 py-0.5 text-xs font-bold " + fase.cls}>{fase.text}</span>}
            <span className="text-ink/65">Menunggu bayar <b className="text-ink">{counts.pending_transfer || 0}</b></span>
            <span className="text-ink/65">Lunas <b className="text-ink">{counts.paid || 0}</b></span>
            <span className="text-ink/65">Batal <b className="text-ink">{counts.cancelled || 0}</b></span>
            <button type="button" onClick={() => onShowOrders(slug)} className="ml-auto font-semibold text-brand hover:underline">Lihat pesanan</button>
          </div>
          {data.store.enabled && !data.store.qris && !data.store.accountNumber && (
            <p className="rounded-xl bg-orange/10 px-4 py-2.5 text-sm font-semibold text-orange">QRIS dan rekening toko belum diisi. Pembeli belum bisa membayar; isi di bagian Pengaturan toko.</p>
          )}
          <div className="flex gap-1 border-b border-slate-200">
            {[["produk", "Produk"], ["banner", "Banner"], ["pengaturan", "Pengaturan toko"]].map(([k, lbl]) => (
              <button key={k} type="button" onClick={() => setSub(k)}
                className={"-mb-px border-b-2 px-3 py-2 text-sm font-semibold transition " + (sub === k ? "border-brand text-brand-dark" : "border-transparent text-ink/50 hover:text-ink")}>{lbl}</button>
            ))}
          </div>
          {sub === "produk" && <TokoProduk slug={slug} products={data.products} reload={() => load(true)} />}
          {sub === "banner" && <TokoBanner slug={slug} banners={data.store.banners} products={data.products.filter((p) => p.active)} onSave={simpanPengaturan} />}
          {sub === "pengaturan" && <TokoPengaturan store={data.store} event={event} onSave={simpanPengaturan} />}
        </React.Fragment>
      )}
    </div>
  );
}

function AdminLogin({ onLoggedIn, idleLoggedOut }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setError(""); setLoading(true);
    const res = await apiLogin(password);
    setLoading(false);
    if (!res.ok) { setError(res.error); setPassword(""); return; }
    setApiToken({ token: res.token, expiresAt: res.expiresAt });
    onLoggedIn();
  }
  return (
    <div className="grid min-h-screen place-items-center px-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
        <img src="../yakesma-logo.png" alt="YAKESMA" className="mx-auto h-9" />
        <h1 className="mt-5 text-center text-lg font-extrabold text-brand-dark">Panel Admin</h1>
        <p className="mt-1 text-center text-sm text-ink/50">Masuk dengan password admin untuk lanjut.</p>
        {idleLoggedOut && (
          <p className="mt-2 rounded-lg bg-gold/10 px-3 py-2 text-center text-xs font-semibold text-brand-dark">
            Sesi berakhir karena tidak ada aktivitas. Silakan masuk kembali.
          </p>
        )}
        <input autoFocus type="password" value={password}
          onChange={(e) => { setPassword(e.target.value); setError(""); }}
          placeholder="Password admin" className="mt-5 w-full rounded-xl border border-slate-300 px-4 py-3 text-center outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20" />
        {error && <p className="mt-2 text-center text-sm text-orange">{error}</p>}
        <button type="submit" disabled={loading} className="mt-4 w-full rounded-xl bg-brand px-4 py-3 text-sm font-bold text-white hover:bg-brand-600 disabled:opacity-60">
          {loading ? "Memeriksa…" : "Masuk"}
        </button>
      </form>
    </div>
  );
}

/* ============ APP ============ */
function AdminApp() {
  const [loadState, setLoadState] = useState("loading"); // loading | ready | error
  const [loadErrorMsg, setLoadErrorMsg] = useState("");
  const [data, setDataRaw] = useState(null);
  const [recovery, setRecovery] = useState(null);
  const [saveState, setSaveState] = useState("idle"); // idle | pending | saving | saved | error
  const [saveErrorMsg, setSaveErrorMsg] = useState("");
  const [saveErrorStatus, setSaveErrorStatus] = useState(null);
  const [tab, setTab] = useState("event");
  const [regAffiliate, setRegAffiliate] = useState(""); // filter awal tab Pendaftaran dari tombol "Lihat pendaftar" affiliate
  const [regEvent, setRegEvent] = useState(""); // filter event awal tab Pendaftaran dari tombol "Lihat pesanan" di tab Toko
  const [editing, setEditing] = useState(null); // index | "new" | null

  const latestDataRef = useRef(null);
  const updatedAtRef = useRef(null);
  const savingRef = useRef(false);
  const pendingRef = useRef(false);
  const saveTimer = useRef(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await loadContent();
      if (cancelled) return;
      if (!res.ok) { setLoadState("error"); setLoadErrorMsg(res.error); return; }
      setDataRaw(res.data);
      latestDataRef.current = res.data;
      updatedAtRef.current = res.updatedAt;
      setLoadState("ready");
      // WORK_KEY hanya ada kalau sesi sebelumnya berakhir dengan edit
      // yang belum sukses tersimpan (ditulis di setData, dihapus begitu
      // flushSave sukses) — jadi cukup cek keberadaannya, bukan
      // membandingkan isinya. Membandingkan isi akan salah-positif:
      // server menormalisasi field opsional (mis. menambah "speaker":"")
      // setiap kali disimpan, jadi salinan lokal & server bisa berbeda
      // padahal sama-sama sudah tersimpan.
      try {
        const saved = JSON.parse(localStorage.getItem(WORK_KEY) || "null");
        if (saved && saved.events && saved.events.length) setRecovery(saved);
      } catch (e) {}
    })();
    return () => { cancelled = true; };
  }, []);

  function flushSave() {
    if (savingRef.current) { pendingRef.current = true; return; }
    savingRef.current = true;
    setSaveState("saving");
    saveContent(latestDataRef.current, updatedAtRef.current).then((res) => {
      savingRef.current = false;
      if (!res.ok) {
        if (res.status === 401) { location.reload(); return; }
        setSaveState("error");
        setSaveErrorMsg(res.error);
        setSaveErrorStatus(res.status || null);
        return;
      }
      updatedAtRef.current = res.updatedAt;
      setSaveErrorStatus(null);
      setSaveState("saved");
      if (pendingRef.current) {
        pendingRef.current = false;
        scheduleSave();
      } else {
        try { localStorage.removeItem(WORK_KEY); } catch (e) {}
      }
    });
  }
  function scheduleSave() {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(flushSave, 600);
  }
  function retrySave() {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    flushSave();
  }
  function setData(d) {
    setDataRaw(d);
    latestDataRef.current = d;
    try { localStorage.setItem(WORK_KEY, JSON.stringify(d)); } catch (e) {}
    setSaveState("pending");
    scheduleSave();
  }
  function restoreRecovery() {
    const r = recovery;
    setRecovery(null);
    setData(r);
  }
  function dismissRecovery() {
    setRecovery(null);
    try { localStorage.removeItem(WORK_KEY); } catch (e) {}
  }

  if (loadState === "loading") {
    return <p className="grid min-h-screen place-items-center text-sm text-ink/40">Memuat konten…</p>;
  }
  if (loadState === "error") {
    return (
      <div className="grid min-h-screen place-items-center px-4 text-center">
        <div>
          <p className="text-sm text-orange">{loadErrorMsg}</p>
          <button onClick={() => location.reload()} className="mt-3 rounded-lg bg-brand px-4 py-2 text-sm font-bold text-white hover:bg-brand-600">Muat Ulang</button>
        </div>
      </div>
    );
  }

  const cats = (data.categories && data.categories.length ? data.categories : FALLBACK_CATEGORIES);
  const existingSlugs = data.events.map((e) => e.slug);

  function saveEvent(ev) {
    const arr = data.events.slice();
    if (editing === "new") arr.push(ev);
    else arr[editing] = ev;
    setData({ ...data, events: arr });
    setEditing(null);
  }

  // Tab bertabel (banyak kolom) memakai lebar layar; tab formulir tetap sempit supaya enak dibaca.
  const TAB_LEBAR = ["pendaftaran", "hasil-lari", "pratinjau"];
  const shellW = editing == null && TAB_LEBAR.includes(tab) ? "max-w-[1440px]" : editing == null && tab === "toko" ? "max-w-5xl" : "max-w-4xl";
  const tabs = [["event", "Event"], ["pendaftaran", "Pendaftaran"], ["toko", "Toko"], ["affiliate", "Affiliate"], ["hasil-lari", "Hasil Lari"], ["pengaturan", "Pengaturan"], ["pratinjau", "Pratinjau"]];
  const badge = {
    idle: { text: "Tersinkron", cls: "text-ink/35" },
    pending: { text: "Menunggu disimpan…", cls: "text-ink/40" },
    saving: { text: "Menyimpan…", cls: "text-ink/40" },
    saved: { text: "✓ Tersimpan & tayang", cls: "text-brand" },
    error: { text: "⚠ Gagal simpan", cls: "text-orange" },
  }[saveState];

  return (
    <div className="min-h-screen">
      <TanyaHost />
      {/* Top bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <img src="../yakesma-mark.png" alt="" className="h-7" />
            <span className="font-extrabold text-brand-dark">Admin</span>
            <span className={"ml-2 text-xs transition " + badge.cls}>{badge.text}</span>
            {saveState === "error" && (
              <button
                onClick={saveErrorStatus === 409 ? () => location.reload() : retrySave}
                title={saveErrorMsg}
                className="ml-1 rounded border border-orange/40 px-2 py-0.5 text-[11px] font-semibold text-orange hover:bg-orange/10"
              >
                {saveErrorStatus === 409 ? "Muat ulang" : "Coba lagi"}
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <a href="../" target="_blank" rel="noopener" className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-ink/70 hover:bg-slate-50">Buka situs ↗</a>
            <button onClick={revokeAllSessions} title="Keluarkan semua perangkat yang sedang login admin (mis. laptop/HP hilang)" className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-ink/60 hover:bg-slate-50">Keluar semua perangkat</button>
            <button onClick={() => { clearApiToken(); location.reload(); }} title="Kunci panel" aria-label="Kunci panel" className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-ink/60 hover:bg-slate-50"><LockIcon /></button>
          </div>
        </div>
        {!editing && (
          <div className="mx-auto flex max-w-[1440px] gap-1 overflow-x-auto px-4">
            {tabs.map(([k, lbl]) => (
              <button key={k} onClick={() => { if (k === "pendaftaran") { setRegAffiliate(""); setRegEvent(""); } setTab(k); }} className={"shrink-0 border-b-2 px-3 py-2 text-sm font-semibold transition " + (tab === k ? "border-brand text-brand-dark" : "border-transparent text-ink/50 hover:text-ink")}>{lbl}</button>
            ))}
          </div>
        )}
      </header>

      {recovery && (
        <div className={"mx-auto mt-3 px-4 " + shellW}>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gold/40 bg-gold/10 px-4 py-2.5 text-sm">
            <span className="text-ink/80">Ditemukan perubahan yang belum sempat tersimpan dari sesi sebelumnya.</span>
            <div className="flex gap-2">
              <button onClick={restoreRecovery} className="rounded-lg bg-brand px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-600">Pulihkan</button>
              <button onClick={dismissRecovery} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-ink/70 hover:bg-slate-50">Abaikan</button>
            </div>
          </div>
        </div>
      )}

      <main className={"mx-auto px-4 py-6 " + shellW}>
        {editing != null ? (
          <EventEditor
            initial={editing === "new" ? emptyEvent() : data.events[editing]}
            categories={cats}
            existingSlugs={existingSlugs.filter((_, i) => i !== editing)}
            onSave={saveEvent}
            onCancel={() => setEditing(null)}
          />
        ) : tab === "event" ? (
          <EventList data={data} setData={setData} onEdit={(i) => setEditing(i)} onNew={() => setEditing("new")} />
        ) : tab === "pendaftaran" ? (
          <PendaftaranPanel key={regAffiliate + "|" + regEvent} initialAffiliate={regAffiliate} initialEvent={regEvent} events={data.events} />
        ) : tab === "toko" ? (
          <TokoPanel events={data.events} onShowOrders={(slug) => { setRegAffiliate(""); setRegEvent(slug); setTab("pendaftaran"); }} />
        ) : tab === "affiliate" ? (
          <AffiliatePanel events={data.events} onShowRegistrations={(code) => { setRegAffiliate(code); setTab("pendaftaran"); }} />
        ) : tab === "hasil-lari" ? (
          <HasilLariPanel events={data.events} />
        ) : tab === "pengaturan" ? (
          <Settings data={data} setData={setData} />
        ) : (
          <Preview />
        )}
      </main>
    </div>
  );
}

// Auto-logout kalau panel tidak disentuh sama sekali selama sekian lama —
// melindungi data pendaftar & pengaturan situs kalau admin lupa mengunci
// panel di komputer bersama/tanpa pengawasan. Murni dicek di browser
// (bukan di server) — token sesi sendiri tetap berlaku sampai masa aktif
// 12 jam-nya habis, tapi begitu idle, panel dipaksa kembali ke layar
// login supaya orang lain yang lewat tidak bisa langsung pakai sesi ini.
const IDLE_TIMEOUT_MS = 15 * 60 * 1000; // 15 menit tanpa aktivitas
const IDLE_CHECK_INTERVAL_MS = 15 * 1000;
const IDLE_ACTIVITY_EVENTS = ["mousemove", "mousedown", "keydown", "scroll", "touchstart"];

function Root() {
  const [state, setState] = useState("checking"); // checking | out | in
  const [idleLoggedOut, setIdleLoggedOut] = useState(false);
  const lastActivityRef = useRef(Date.now());

  useEffect(() => {
    const tok = getApiToken();
    if (!tok) { setState("out"); return; }
    apiFetch("/api/admin/session").then((res) => setState(res.ok ? "in" : "out"));
  }, []);

  useEffect(() => {
    if (state !== "in") return;
    lastActivityRef.current = Date.now();
    const markActive = () => { lastActivityRef.current = Date.now(); };
    IDLE_ACTIVITY_EVENTS.forEach((ev) => window.addEventListener(ev, markActive, { passive: true }));
    const timer = setInterval(() => {
      if (Date.now() - lastActivityRef.current >= IDLE_TIMEOUT_MS) {
        clearApiToken();
        setIdleLoggedOut(true);
        setState("out");
      }
    }, IDLE_CHECK_INTERVAL_MS);
    return () => {
      IDLE_ACTIVITY_EVENTS.forEach((ev) => window.removeEventListener(ev, markActive));
      clearInterval(timer);
    };
  }, [state]);

  if (state === "checking") return <p className="grid min-h-screen place-items-center text-sm text-ink/40">Memuat…</p>;
  if (state === "out") {
    return <AdminLogin idleLoggedOut={idleLoggedOut} onLoggedIn={() => { setIdleLoggedOut(false); setState("in"); }} />;
  }
  return <AdminApp />;
}

ReactDOM.createRoot(document.getElementById("root")).render(<Root />);
