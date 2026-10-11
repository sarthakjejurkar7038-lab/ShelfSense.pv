"use client";

import { useState } from "react";
import AddStock from "@/components/AddStock";
import CsvImport from "@/components/CsvImport";
import DealsPanel from "@/components/DealsPanel";
import ManageStock from "@/components/ManageStock";

export default function MerchantTools({
  storeId,
  onChanged,
}: {
  storeId: number;
  onChanged: () => void;
}) {
  const [tick, setTick] = useState(0);

  const changed = () => {
    setTick((t) => t + 1);
    onChanged();
  };

  return (
    <>
      <AddStock storeId={storeId} refreshKey={tick} onDone={changed} />
      <CsvImport storeId={storeId} onDone={changed} />
      <DealsPanel storeId={storeId} refreshKey={tick} onChanged={onChanged} />
      <ManageStock storeId={storeId} refreshKey={tick} onChanged={changed} />
    </>
  );
}