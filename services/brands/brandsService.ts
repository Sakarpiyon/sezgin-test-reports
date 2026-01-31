export type Brand = {
  id: string;
  name: string;
  code: string;
  status: "Aktif" | "Pasif";
};

const mockBrands: Brand[] = [
  { id: "br-1", name: "A Markası", code: "A", status: "Aktif" },
  { id: "br-2", name: "B Markası", code: "B", status: "Aktif" },
  { id: "br-3", name: "C Markası", code: "C", status: "Pasif" },
];

export async function getBrands() {
  return mockBrands;
}
