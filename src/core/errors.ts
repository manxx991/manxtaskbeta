/**
 * Kesalahan aturan bisnis yang pesannya aman ditampilkan ke pengguna.
 * Dipakai command builder untuk menolak mutasi, misalnya transfer yang melebihi saldo.
 */
export class DomainRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DomainRuleError';
  }
}
