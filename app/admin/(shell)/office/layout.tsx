import { OfficeBar } from "@/components/office/OfficeBar";
import { getBranchChoice } from "@/lib/office/data";

export default async function OfficeLayout({ children }: { children: React.ReactNode }) {
  const branch = await getBranchChoice();
  return (
    <>
      <OfficeBar branch={branch} />
      <div className="flex flex-1 flex-col gap-4 p-4 pb-24 lg:p-8 print:p-0">{children}</div>
    </>
  );
}
