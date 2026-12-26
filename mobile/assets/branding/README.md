# ManxTask Branding Assets (mobile)

Sumber resmi: `D:\ManxTask\logo\ManxTask.png` (disediakan project owner, tidak diubah).

| File | Sumber | Dimensi | Keterangan |
| --- | --- | --- | --- |
| `D:\ManxTask\logo\ManxTask.png` | original | 1254 x 1254 px, RGB, PNG, 742.625 bytes, tanpa profil ICC, tanpa alpha (latar putih solid `#FEFEFE`) | Aset asli, tidak diubah. SHA-256 `589a6acd349a1557bbb0340d685c51bb1b1525e6cad7d1e3941e4fb3325c90ae` |
| `mobile/assets/branding/logo-full.png` | salinan byte-identik dari original | 1254 x 1254 px | Lockup penuh: monogram MT + orbit + bintang + wordmark `ManxTask`. SHA-256 sama dengan original |
| `mobile/assets/branding/logo-mark.png` | crop dari original, kotak `(189,316)-(1080,892)` | 891 x 576 px | Hanya monogram MT + orbit + bintang, tanpa wordmark. Latar putih tanpa transparansi. SHA-256 `cc7dcd5a8af1f1a7ec656ef749ad52310c25844751101c00933f3b0adb351ca3` |

Aturan:
- Tidak ada perubahan warna, bentuk, tipografi, atau efek. `logo-mark.png` hanya hasil cropping.
- Dipakai melalui static import Metro di `mobile/src/components/BrandLogo.tsx`; tidak ada remote URL.
- Karena aset memiliki latar putih bawaan, logo selalu ditempatkan pada brand surface putih (`colors.brandSurface`, `#FFFFFF`) di light maupun dark mode.
- Ukuran tampilan minimum berdasarkan inspeksi preview: `logo-mark` 64 px lebar (48 px borderline), `logo-full` 104 px lebar.
