"use client";

import { useEffect, useRef, useState } from "react";

export default function BarcodeScanner({
  onScan,
  onClose,
}: {
  onScan: (code: string) => void;
  onClose: () => void;
}) {
  const [error, setError] = useState("");
  const handler = useRef(onScan);

  useEffect(() => {
    handler.current = onScan;
  });

  useEffect(() => {
    let cancelled = false;
    let finished = false;
    let scanner: { stop: () => Promise<void>; clear: () => void } | null = null;

    (async () => {
      try {
        const lib = await import("html5-qrcode");
        if (cancelled) return;
        const instance = new lib.Html5Qrcode("shelfsense-reader", {
          verbose: false,
          formatsToSupport: [
            lib.Html5QrcodeSupportedFormats.EAN_13,
            lib.Html5QrcodeSupportedFormats.EAN_8,
            lib.Html5QrcodeSupportedFormats.UPC_A,
            lib.Html5QrcodeSupportedFormats.UPC_E,
            lib.Html5QrcodeSupportedFormats.CODE_128,
          ],
        });
        scanner = instance;
        await instance.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 260, height: 120 } },
          (text) => {
            if (finished) return;
            finished = true;
            handler.current(text);
          },
          () => {}
        );
      } catch {
        setError("Could not open the camera. Allow camera access, or type the barcode instead.");
      }
    })();

    return () => {
      cancelled = true;
      if (scanner) {
        const s = scanner;
        s.stop().then(() => s.clear()).catch(() => {});
      }
    };
  }, []);

  return (
    <div className="border-2 border-green-600 rounded-lg p-3 mb-4">
      <div id="shelfsense-reader" className="w-full max-w-sm mx-auto" />
      {error && <p className="text-sm text-red-600 mt-2">{error}</p>}
      <p className="text-xs text-gray-500 mt-2 text-center">
        Hold the barcode steady inside the box.
      </p>
      <div className="text-center mt-2">
        <button onClick={onClose} className="border rounded px-4 py-1 text-sm">
          Close scanner
        </button>
      </div>
    </div>
  );
}