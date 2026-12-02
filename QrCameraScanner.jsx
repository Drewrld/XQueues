import React, { useEffect, useRef } from "react";
import { Html5QrcodeScanner } from "html5-qrcode";

export default function QrCameraScanner({ onScanSuccess }) {
  const onScanRef = useRef(onScanSuccess);
  onScanRef.current = onScanSuccess;

  useEffect(() => {
    let hasScanned = false;
    const scanner = new Html5QrcodeScanner(
      "qr-reader",
      { fps: 10, qrbox: { width: 250, height: 250 } },
      false
    );

    scanner.render(
      (decodedText) => {
        if (!hasScanned) {
          hasScanned = true;
          onScanRef.current(decodedText);
        }
      },
      () => {}
    );

    return () => {
      scanner.clear().catch(() => {});
    };
  }, []);

  return <div id="qr-reader" style={{ maxWidth: "400px", marginTop: "12px" }} />;
}