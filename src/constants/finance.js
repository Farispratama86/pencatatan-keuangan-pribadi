export const PAYMENT_METHODS = ['Cash', 'QRIS', 'Transfer Bank'];
export const QUICK_AMOUNTS = [5000, 10000, 20000, 50000, 100000];

export const EXPENSE_CATEGORIES = [
  'Makan & Minum',
  'Transport & Bensin',
  'Belanja & Kebutuhan',
  'Tagihan & Utilitas',
  'Hiburan & Nongkrong',
  'Kesehatan',
  'Pendidikan',
  'Lainnya',
];

export const INCOME_CATEGORIES = [
  'Gaji & Bonus',
  'Freelance & Proyek',
  'Bisnis & Jualan',
  'Hadiah & Transfer',
  'Lainnya',
];

export const ALL_CATEGORIES = Array.from(
  new Set([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES, 'Pindah Saldo'])
);

export const CATEGORY_COLORS = {
  'Makan & Minum': '#f97316',
  'Transport & Bensin': '#3b82f6',
  'Belanja & Kebutuhan': '#ec4899',
  'Tagihan & Utilitas': '#eab308',
  'Hiburan & Nongkrong': '#8b5cf6',
  Kesehatan: '#10b981',
  Pendidikan: '#06b6d4',
  'Gaji & Bonus': '#059669',
  'Freelance & Proyek': '#14b8a6',
  'Bisnis & Jualan': '#22c55e',
  'Hadiah & Transfer': '#6366f1',
  'Pindah Saldo': '#64748b',
  Lainnya: '#94a3b8',
};

export function getCategoriesForType(type) {
  if (type === 'masuk') return INCOME_CATEGORIES;
  if (type === 'pindah') return ['Pindah Saldo'];
  return EXPENSE_CATEGORIES;
}
