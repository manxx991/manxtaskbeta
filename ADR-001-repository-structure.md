# ADR-001: Struktur Repository untuk Web Prototype dan Mobile App

Tanggal: 24 Desember 2026
Status: Diterima
Konteks tahap: Phase 5C - Expo Scaffold & Native Foundation

## Konteks

Repository `D:\ManxTask` berisi prototipe web React 19.3.1 + Vite 8 + TypeScript 7 di root:
`src/core/`, `src/application/`, `src/infrastructure/web/`, `src/store/`, `src/screens/`,
`src/components/`, dan 69 tes baseline di `tests/`.

Phase 5C membutuhkan aplikasi Android React Native + Expo + TypeScript yang memakai
implementasi shared core yang sama tanpa menyalin kode dan tanpa merusak prototipe web.

## Opsi yang dievaluasi

### Opsi A: Web tetap di root + aplikasi Expo di `mobile/` (tanpa npm workspaces)

- Web: `D:\ManxTask\package.json`, `src/`, `tests/`, `src/core/`, `src/application/` tidak berubah.
- Mobile: `D:\ManxTask\mobile\package.json` + `node_modules` sendiri.
- Shared core diakses lewat path TypeScript `@manxtask/core/*` -> `../src/core/*` dan
  `@manxtask/application/*` -> `../src/application/*`, dengan Metro `watchFolders` ke kedua folder.
- Tidak ada pemindahan file, tidak ada perubahan `package-lock.json` web, tidak ada perubahan
  import web.

### Opsi B: npm workspaces dengan `apps/web`, `apps/mobile`, `packages/core`, `packages/application`

- Membutuhkan pemindahan seluruh web app ke `apps/web` (134 file baseline) dan shared core ke
  `packages/core`/`packages/application`. Semua import web dan 69 tes harus diganti.
- npm workspaces akan meng-hoist dependency mobile ke root. Template Expo SDK 58 meminta
  `react@19.3.0`, `react-dom@19.3.0`, dan `react-native@0.88.2`, sedangkan web memakai
  `react@19.3.1` dan `react-dom@19.3.1`. Hoisting atau dedupe yang salah dapat membuat dua
  runtime React/React DOM pada satu bundle atau mengubah resolusi web.
- Biaya migrasi tinggi dan risiko regresi baseline web tinggi untuk manfaat yang tidak dibutuhkan
  Metro (Expo SDK 56+ sudah mendukung on-demand filesystem untuk modul di luar root project).

## Keputusan

**Opsi A dipilih.** Web tetap di root dan mobile berada di `mobile/` sebagai aplikasi Expo
mandiri dengan `node_modules` sendiri.

Struktur aktual:

```text
D:\ManxTask\
├─ src\core\                       # shared pure domain (dipakai web dan mobile)
├─ src\application\              # shared ports + CommitQueue (dipakai web dan mobile)
├─ src\infrastructure\web\        # web-only adapters
├─ src\store\, src\screens\, src\components\, src\App.tsx, src\main.tsx  # web UI
├─ tests\                        # 69 baseline unit tests (web + shared core)
├─ scripts\check-boundaries.mjs  # boundary checker untuk src dan mobile/src
├─ mobile\
│  ├─ app.json                 # Expo SDK 58, package sementara com.manxtask.dev
│  ├─ metro.config.js         # watchFolders ke root src/core dan src/application
│  ├─ tsconfig.json           # path alias @/ dan @manxtask/*
│  ├─ package.json            # dependency Expo terpisah dari web
│  └─ src\
│     ├─ app\                  # Expo Router routes
│     ├─ components\           # native components
│     ├─ theme\                # ThemeProvider dari shared tokens
│     ├─ navigation\           # custom bottom tab bar
│     ├─ store\                # NativeStoreProvider (React Context + CommitQueue)
│     ├─ platform\             # memory repository, memory auth, native IdGenerator
│     └─ dev\                  # smoke test shared core (development only)
└─ ADR-001-repository-structure.md, ADR-002-native-technology-stack.md
```

Alias yang dipakai mobile:

| Alias | Target | Contoh |
| --- | --- | --- |
| `@manxtask/core/*` | `../src/core/*` | `@manxtask/core/money`, `@manxtask/core/commands/taskCommands` |
| `@manxtask/application/*` | `../src/application/*` | `@manxtask/application/commitQueue` |
| `@/*` | `mobile/src/*` | `@/components`, `@/theme` |

## Alasan

1. **Satu implementasi shared core.** Tidak ada salinan file core di `mobile/`; Metro source map
   ekspor Android menunjukkan modul `../src/core/*.ts` dan `../src/application/commitQueue.ts`
   berasal langsung dari folder root.
2. **Baseline web tetap utuh.** Tidak ada file web yang dipindah atau diubah import-nya;
   `npm test` tetap 69 tes dan `npm run build` web tetap berjalan.
3. **Isolasi runtime.** React 19.3.0 + React DOM 19.3.0 + React Native 0.88.2 hanya ada di
   `mobile/node_modules`; React 19.3.1 milik web tetap di `node_modules` root. Metro mobile
   tidak me-resolve paket dari `node_modules` root karena tidak ada workspaces dan
   `watchFolders` dibatasi ke `src/core` dan `src/application` (yang tidak mengimpor paket luar).
4. **Windows-friendly.** Tidak perlu symlink workspace; seluruh perintah berjalan dari
   `D:\ManxTask` (web) dan `D:\ManxTask\mobile` (mobile).
5. **Biaya migrasi minimum.** Tidak ada pemindahan 134 file baseline; rollback cukup menghapus
   folder `mobile/`, ADR, dan perubahan dokumentasi.

## Konsekuensi

- Dua `package-lock.json`: root (web) dan `mobile/` (Expo). Keduanya harus diinstal terpisah.
- `npm test` root kini juga memeriksa `mobile/src` lewat boundary checker yang diperluas.
- Shared core tidak boleh mengimpor paket React Native/Expo; boundary checker menegakkan aturan
  ini dan mobile hanya boleh mengimpor `@manxtask/core/*` atau `@manxtask/application/*`.
- Jika suatu saat diperlukan npm workspaces penuh, migrasi dapat dilakukan terpisah tanpa
  mengubah kontrak shared core.
