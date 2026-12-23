---
name: "Aplikasi Pelajar — Tema Gelap"
description: "Sistem desain Android tema gelap navy-biru yang tenang, kontras tinggi, dan nyaman dibaca tanpa glow untuk pengelolaan tugas, jadwal belajar, dan keuangan pribadi."
---

# Dasar Desain Aplikasi — Tema Gelap

Versi: 0.1  
Tanggal: 15 Desember 2026  
Platform: Android  
Mode: Tema Gelap (Navy & Biru Cerah)  
Sumber kebutuhan: PRD_Aplikasi_Pelajar_MVP_v0.1.md & design.md

## Overview

Tema gelap ini dirancang khusus dengan permukaan navy berlapis untuk penggunaan berulang oleh siswa dan mahasiswa pada kondisi cahaya redup atau malam hari. Alih-alih membalik tema terang secara mekanis atau memakai hitam pekat `#000000` yang menyilaukan teks terang, seluruh permukaan menggunakan spektrum biru navy yang tenang.

Header ringkasan memakai gradien biru navy (`#172F52` ke `#1E3A5F`), sedangkan aksi utama memakai biru cerah `#60A5FA` dengan teks gelap `#0B1220` (bukan putih) agar kontras tetap terjaga (7,36:1). Pemisahan kedalaman antar-lapisan dicapai melalui perbedaan warna permukaan (`background` → `surface` → `surface-raised`) dan garis batas halus, bukan efek glow atau glassmorphism.

## Colors

Seluruh komponen pada tema gelap mengambil warna dari token semantik di bawah ini, mencakup latar halaman, kartu, sheet/dialog, header ringkasan, dan status semantik.

- **Background & Surface:** Latar utama `#0B1220`, kartu dan navigasi `#111C2F`, sheet/dialog `#17243B`, serta permukaan pendukung `#1E2F4D`.
- **Primary & On-Primary:** Aksi utama memakai `#60A5FA` dengan label gelap `#0B1220` agar kontras memenuhi standar aksesibilitas.
- **Header Hero:** Gradien satu keluarga navy `#172F52` ke `#1E3A5F` dengan teks utama `#F1F5F9` dan keterangan `#BFDBFE`.
- **Status Bermakna:** Hijau `#86EFAC` pada `#123426` untuk pemasukan/berhasil, amber `#FCD34D` pada `#3A2C16` untuk peringatan, dan merah `#FCA5A5` pada `#3D1D2A` untuk kesalahan atau anggaran terlampaui.

```yaml
colors:
  background: "#0B1220"
  on-background: "#F1F5F9"
  surface: "#111C2F"
  on-surface: "#F1F5F9"
  surface-raised: "#17243B"
  on-surface-raised: "#F1F5F9"
  surface-muted: "#1E2F4D"
  on-surface-muted: "#CBD5E1"
  text: "#F1F5F9"
  text-secondary: "#CBD5E1"
  text-muted: "#94A3B8"
  primary: "#60A5FA"
  on-primary: "#0B1220"
  primary-pressed: "#93C5FD"
  primary-container: "#172F52"
  on-primary-container: "#BFDBFE"
  border-subtle: "#2A3A53"
  border-control: "#64748B"
  focus: "#93C5FD"
  success: "#86EFAC"
  success-container: "#123426"
  on-success-container: "#86EFAC"
  warning: "#FCD34D"
  warning-container: "#3A2C16"
  on-warning-container: "#FCD34D"
  danger: "#FCA5A5"
  danger-container: "#3D1D2A"
  on-danger-container: "#FCA5A5"
  disabled-surface: "#26344D"
  on-disabled: "#CBD5E1"
  progress-track: "#26344D"
  hero-start: "#172F52"
  hero-end: "#1E3A5F"
  on-hero: "#F1F5F9"
  on-hero-muted: "#BFDBFE"
  hero-control: "#1E3A5F"
```

## Typography

Menggunakan font sistem Android **Roboto** dengan angka tabular (`tabular-nums`) untuk seluruh nominal uang, tanggal, dan persentase agar deretan angka sejajar rapi dan mudah dipindai tanpa mengunduh font tambahan saat offline.

```yaml
typography:
  display-lg:
    fontFamily: "Roboto"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Roboto"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: -0.25px
  title-md:
    fontFamily: "Roboto"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 26px
    letterSpacing: 0px
  body-md:
    fontFamily: "Roboto"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Roboto"
    fontSize: 16px
    fontWeight: 500
    lineHeight: 24px
    letterSpacing: 0px
  label-md:
    fontFamily: "Roboto"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Roboto"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Roboto"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

Tata letak mobile Android (acuan 390×844) memakai margin horizontal `20px` (`16px` pada lebar di bawah 360px), tinggi minimum tombol dan input `52px`, target sentuh minimum `48×48px`, serta navigasi bawah minimal `72px` ditambah safe area dengan tombol tambah berdiameter `56px` menonjol di tengah.

```yaml
spacing:
  1: 4px
  2: 8px
  3: 12px
  4: 16px
  5: 20px
  6: 24px
  8: 32px
  12: 48px
```

## Elevation & Depth

- **Pemisahan lapisan:** Gunakan perbedaan warna permukaan (`background` `#0B1220` → `surface` `#111C2F` → `surface-raised` `#17243B`) bersama `border-subtle` (`#2A3A53`), tanpa bayangan besar atau efek glow neon.
- **Scrim & Overlay:** Bottom sheet dan dialog menggunakan scrim hitam 60% di belakang permukaan `surface-raised`.
- **Status bar:** Ikon status bar Android berwarna terang (`#F1F5F9`) di atas header navy maupun latar gelap.

## Shapes

Hierarki sudut membulat membedakan panel utama (`28px`), dialog (`24px`), kartu (`20px`), tombol (`16px`), input (`12px`), dan tag status (`8px`).

```yaml
rounded:
  tag: 8px
  DEFAULT: 12px
  input: 12px
  button: 16px
  card: 20px
  dialog: 24px
  panel: 28px
  full: 9999px
```

## Motion & Micro-interaction

Transisi singkat dan tenang (`100ms` untuk umpan balik tekan/status, `160–200ms` untuk perpindahan sheet/navigasi). Tidak ada animasi berulang, pulse, atau bounce, serta menghormati pengaturan pengurangan gerak sistem.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 160ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

Gunakan bahasa Indonesia yang singkat, langsung, dan berorientasi tindakan (`Simpan transaksi`, `Tandai selesai`, `Atur anggaran`). Status offline selalu dibedakan secara jujur (`Tersimpan di HP`, `Menunggu sinkronisasi`) dari `Tersinkron`. Data contoh pada prototipe selalu ditandai `Data contoh untuk desain`.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
