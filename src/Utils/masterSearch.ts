import type { ProductMaster } from '../services/productMasterService';

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Busca fichas por nombre o código, con o sin guion; las palabras van en cualquier orden
export const searchMasters = (masters: ProductMaster[], term: string) => {
  const words = plain(term).split(/\s+/).filter(Boolean);
  return masters.filter(m => {
    const code = plain(m.oem_code || '');
    const text = `${plain(m.name)} ${code} ${code.replace(/-/g, '')}`;
    return words.every(w => text.includes(w));
  });
};
