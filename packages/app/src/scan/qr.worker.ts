/**
 * QR decoding off the main thread, so animations stay smooth while the camera runs.
 * zxing-wasm reads inverted (light-on-dark) codes, which the original cards use
 * (docs/ANALYSIS.md §3.1). The .wasm file is bundled, so scanning works offline.
 */
import wasmUrl from "zxing-wasm/reader/zxing_reader.wasm?url";
import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";

prepareZXingModule({
  overrides: {
    locateFile: (path: string, prefix: string) =>
      path.endsWith(".wasm") ? new URL(wasmUrl, self.location.href).href : prefix + path,
  },
});

export interface ScanRequest {
  readonly image: ImageData;
}
export interface ScanReply {
  readonly texts: readonly string[];
  readonly error?: string;
}

self.onmessage = async (message: MessageEvent<ScanRequest>) => {
  let reply: ScanReply;
  try {
    const results = await readBarcodes(message.data.image, {
      formats: ["QRCode"],
      tryInvert: true,
      tryHarder: true,
      maxNumberOfSymbols: 4,
    });
    reply = { texts: results.filter((r) => r.isValid).map((r) => r.text) };
  } catch (error) {
    reply = { texts: [], error: error instanceof Error ? error.message : String(error) };
  }
  self.postMessage(reply);
};
