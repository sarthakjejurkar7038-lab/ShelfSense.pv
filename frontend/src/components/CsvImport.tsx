"use client";

import { useRef, useState } from "react";
import { api } from "@/lib/api";

type Result = {
  dry_run: boolean;
  rows_checked: number;
  valid_rows: number;
  error_count: number;
  errors: { row: number; message: string }[];
  new_products: number;
  new_batches: number;
  imported: boolean;
};

const TEMPLATE =
  "name,brand,barcode,unit,mrp,category,batch_no,quantity,expiry_date,cost_price\n" +
  "Amul Milk,Amul,8901262010013,500 ml,30,Dairy,B101,20,2026-12-31,24\n" +
  "Brown Bread,Britannia,,400 g,45,Bakery,B7,15,2026-10-20,35\n";

export default function CsvImport({
  storeId,
  onDone,
}: {
  storeId: number;
  onDone: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  function downloadTemplate() {
    const url = URL.createObjectURL(new Blob([TEMPLATE], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "shelfsense-sample.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function send(dryRun: boolean) {
    const file = input.current?.files?.[0];
    if (!file) {
      setErr("Choose a CSV file first.");
      return;
    }
    setErr("");
    setMsg("");
    setBusy(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const r = await api<Result>(
        `/import/csv?store_id=${storeId}&dry_run=${dryRun}`,
        { method: "POST", body: form }
      );
      setResult(r);
      if (r.imported) {
        setMsg(`Imported ${r.new_batches} stock rows (${r.new_products} new products).`);
        setResult(null);
        setFileName("");
        if (input.current) input.current.value = "";
        onDone();
      }
    } catch (e) {
      setResult(null);
      setErr(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="bg-white rounded-xl shadow p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Import stock from a file</h2>
        <button onClick={downloadTemplate} className="text-sm text-green-700 underline">
          Download sample file
        </button>
      </div>
      <p className="text-sm text-gray-600 mt-1">
        Fill the sample in Excel, then save as <b>CSV UTF-8</b>. Required columns: name, unit,
        mrp, quantity, expiry_date. Dates like 2026-12-31 or 31/12/2026.
      </p>

      {msg && <p className="mt-3 text-sm bg-green-100 text-green-800 rounded p-2">{msg}</p>}
      {err && <p className="mt-3 text-sm bg-red-100 text-red-700 rounded p-2">{err}</p>}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input ref={input} type="file" accept=".csv,text/csv"
          onChange={(e) => {
            setFileName(e.target.files?.[0]?.name ?? "");
            setResult(null);
            setMsg("");
            setErr("");
          }}
          className="text-sm" />
        <button disabled={busy || !fileName} onClick={() => send(true)}
          className="border border-green-600 text-green-700 rounded px-3 py-1 text-sm disabled:opacity-50">
          {busy ? "Working..." : "Check file"}
        </button>
      </div>

      {result && (
        <div className="mt-3 text-sm">
          <p>
            Rows checked: <b>{result.rows_checked}</b> · OK: <b>{result.valid_rows}</b> · Problems:{" "}
            <b>{result.error_count}</b>
          </p>
          {result.error_count === 0 ? (
            <div className="mt-2">
              <p className="text-gray-700">
                This will add {result.new_batches} stock rows and {result.new_products} new products.
              </p>
              <button disabled={busy} onClick={() => send(false)}
                className="mt-2 bg-green-600 text-white rounded px-4 py-1 font-semibold disabled:opacity-50">
                Import now
              </button>
            </div>
          ) : (
            <div className="mt-2">
              <p className="text-red-700">Nothing is imported until every row is fixed:</p>
              <ul className="list-disc ml-5 text-red-700">
                {result.errors.map((x) => (
                  <li key={x.row}>Row {x.row}: {x.message}</li>
                ))}
              </ul>
              <p className="text-gray-600 mt-1">Fix the file, choose it again, and click Check file.</p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}