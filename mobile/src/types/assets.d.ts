// Deklarasi tipe untuk static asset import yang ditangani Metro (mis. logo PNG lokal).
declare module '*.png' {
  const source: number;
  export default source;
}
