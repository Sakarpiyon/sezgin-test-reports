export type SerialReport = {
  serial: string;
  productName: string;
  productCode: string;
  productionDate: string;
};

const mockData: Record<string, SerialReport> = {
  "TR-0001": {
    serial: "TR-0001",
    productName: "Ürün A",
    productCode: "PRD-001",
    productionDate: "2026-01-15",
  },
  "TR-0002": {
    serial: "TR-0002",
    productName: "Ürün B",
    productCode: "PRD-002",
    productionDate: "2026-01-20",
  },
};

export async function getSerialReport(
  serial: string
): Promise<SerialReport | null> {
  const normalized = serial.trim().toUpperCase();
  if (!normalized) {
    return null;
  }

  return mockData[normalized] ?? null;
}
