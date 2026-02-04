import { SerialQuery } from "@/features/serial-query/SerialQuery";

type PageProps = {
  params: { brandCode: string };
};

export default function BrandSerialQueryPage({ params }: PageProps) {
  return <SerialQuery brandCode={params.brandCode} />;
}
