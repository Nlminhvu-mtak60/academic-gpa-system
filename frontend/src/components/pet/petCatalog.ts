export type PetSpecies = 'owl' | 'dragon' | 'panda' | 'bunny' | 'capybara' | 'fox';

export interface PetMeta {
  species: PetSpecies;
  emoji: string;
  defaultNameVi: string;
  defaultNameEn: string;
  speciesLabelVi: string;
  speciesLabelEn: string;
  specialLabelVi: string;
  specialLabelEn: string;
  accentClass: string;
}

export const PET_CATALOG: Record<PetSpecies, PetMeta> = {
  owl: {
    species: 'owl',
    emoji: '🦉',
    defaultNameVi: 'Cú Mít',
    defaultNameEn: 'Mit the Owl',
    speciesLabelVi: 'Cú thông thái',
    speciesLabelEn: 'Wise Owl',
    specialLabelVi: 'Rỉa lông cánh',
    specialLabelEn: 'Wing Preen',
    accentClass: 'from-amber-50 to-orange-50',
  },
  dragon: {
    species: 'dragon',
    emoji: '🐉',
    defaultNameVi: 'Long Nhỏ',
    defaultNameEn: 'Draco the Dragon',
    speciesLabelVi: 'Rồng ngọc lục bảo',
    speciesLabelEn: 'Emerald Baby Dragon',
    specialLabelVi: 'Đập cánh & Khè lửa',
    specialLabelEn: 'Hover & Mini Fire Breath',
    accentClass: 'from-emerald-50 to-teal-50',
  },
  panda: {
    species: 'panda',
    emoji: '🐼',
    defaultNameVi: 'Panda Bơ',
    defaultNameEn: 'Bambo the Panda',
    speciesLabelVi: 'Gấu trúc mũm mĩm',
    speciesLabelEn: 'Chubby Panda',
    specialLabelVi: 'Ôm trúc & Nhai',
    specialLabelEn: 'Bamboo Munch & Belly Rub',
    accentClass: 'from-green-50 to-emerald-50',
  },
  bunny: {
    species: 'bunny',
    emoji: '🐰',
    defaultNameVi: 'Thỏ Bông',
    defaultNameEn: 'Bong the Bunny',
    speciesLabelVi: 'Thỏ trắng hồng',
    speciesLabelEn: 'Pastel Bunny',
    specialLabelVi: 'Gặm cà rốt & Binky',
    specialLabelEn: 'Carrot Nibble & Binky Hop',
    accentClass: 'from-pink-50 to-rose-50',
  },
  capybara: {
    species: 'capybara',
    emoji: '🐹',
    defaultNameVi: 'Capy Phú Quý',
    defaultNameEn: 'Capy the Capybara',
    speciesLabelVi: 'Capybara điềm tĩnh',
    speciesLabelEn: 'Zen Capybara',
    specialLabelVi: 'Tắm Onsen & Chim đậu',
    specialLabelEn: 'Onsen Soak & Bird Perch',
    accentClass: 'from-amber-50 to-yellow-50',
  },
  fox: {
    species: 'fox',
    emoji: '🦊',
    defaultNameVi: 'Cáo Kem',
    defaultNameEn: 'Kem the Fox',
    speciesLabelVi: 'Cáo nhanh nhẹn',
    speciesLabelEn: 'Clever Fox',
    specialLabelVi: 'Lắc hông & Vồ sao',
    specialLabelEn: 'Wiggle & Star Pounce',
    accentClass: 'from-orange-50 to-amber-50',
  },
};

export const PET_SPECIES_LIST: PetSpecies[] = ['owl', 'dragon', 'panda', 'bunny', 'capybara', 'fox'];

export function getPetMeta(species?: PetSpecies | string): PetMeta {
  if (species && species in PET_CATALOG) {
    return PET_CATALOG[species as PetSpecies];
  }
  return PET_CATALOG.owl;
}

export function isDefaultPetName(name: string): boolean {
  const trimmed = name.trim().toLowerCase();
  if (!trimmed) return true;
  return Object.values(PET_CATALOG).some(
    p => p.defaultNameVi.toLowerCase() === trimmed || p.defaultNameEn.toLowerCase() === trimmed,
  );
}

