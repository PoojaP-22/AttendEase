import { useEffect, useRef } from "react";
import { Html5QrcodeScanner } from "html5-qrcode";

export default function QrScannerModal({ open, onClose, onScanSuccess }) {
  const scannerRef = useRef(null);

  useEffect(() => {
    if (!open || scannerRef.current) return;

    scannerRef.current = new Html5QrcodeScanner(
      "qr-reader",
      { fps: 8, qrbox: 220 },
      false
    );

    scannerRef.current.render(
      (decodedText) => {
        onScanSuccess(decodedText);
        onClose();
      },
      () => {}
    );

    return () => {
      scannerRef.current?.clear().catch(() => {});
      scannerRef.current = null;
    };
  }, [open, onClose, onScanSuccess]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(event) => event.stopPropagation()}>
        <h3>Scan Student QR</h3>
        <div id="qr-reader" />
      </div>
    </div>
  );
}
