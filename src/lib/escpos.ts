import {
  formatDateTime,
  formatIDR,
  formatShortDate,
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_META,
} from "./format";
import { Order, PrinterPaperWidth, ShopSettings } from "./types";

const ESC = 0x1b;
const GS = 0x1d;
const LF = 0x0a;

const PRINTER_BLE_SERVICES = [
  "000018f0-0000-1000-8000-00805f9b34fb",
  "e7810a71-73ae-499d-8c15-faa9aef0c3f2",
  "49535343-fe7d-4ae5-8fa9-9fafd205e455",
  "0000ff00-0000-1000-8000-00805f9b34fb",
  "0000ffe0-0000-1000-8000-00805f9b34fb",
  "0000ae30-0000-1000-8000-00805f9b34fb",
  "00001101-0000-1000-8000-00805f9b34fb",
];

interface MinimalBluetoothCharacteristic {
  properties: { write?: boolean; writeWithoutResponse?: boolean };
  writeValue: (value: BufferSource) => Promise<void>;
  writeValueWithoutResponse?: (value: BufferSource) => Promise<void>;
}

interface MinimalBluetoothDevice {
  name?: string;
  gatt?: {
    connected: boolean;
    connect: () => Promise<{
      getPrimaryServices: () => Promise<
        { getCharacteristics: () => Promise<MinimalBluetoothCharacteristic[]> }[]
      >;
    }>;
    disconnect: () => void;
  };
}

interface MinimalSerialPort {
  open: (options: { baudRate: number }) => Promise<void>;
  close: () => Promise<void>;
  writable: WritableStream<Uint8Array> | null;
}

type NavigatorWithHardware = Navigator & {
  bluetooth?: {
    requestDevice: (options: {
      acceptAllDevices: boolean;
      optionalServices: string[];
    }) => Promise<MinimalBluetoothDevice>;
  };
  serial?: {
    requestPort: () => Promise<MinimalSerialPort>;
  };
};

let cachedBleDevice: MinimalBluetoothDevice | null = null;
let cachedBleChar: MinimalBluetoothCharacteristic | null = null;

function sanitizeAscii(text: string): string {
  return text
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function getCharsPerLine(paperWidth: PrinterPaperWidth): number {
  return paperWidth === "80mm" ? 48 : 32;
}

function wrapText(text: string, width: number): string[] {
  const clean = sanitizeAscii(text);
  if (!clean) return [];
  const words = clean.split(" ");
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= width) {
      current = `${current} ${word}`;
    } else {
      lines.push(current);
      current = word.length > width ? word.slice(0, width) : word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function formatColumns(left: string, right: string, width: number): string {
  const l = sanitizeAscii(left);
  const r = sanitizeAscii(right);
  const gap = width - l.length - r.length;
  if (gap >= 1) {
    return `${l}${" ".repeat(gap)}${r}`;
  }
  const maxLeft = Math.max(4, width - r.length - 1);
  return `${l.slice(0, maxLeft)} ${r}`;
}

class EscPosBuilder {
  private bytes: number[] = [];
  private encoder = new TextEncoder();

  init(): this {
    this.bytes.push(ESC, 0x40);
    return this;
  }

  align(mode: "left" | "center" | "right"): this {
    const val = mode === "left" ? 0 : mode === "center" ? 1 : 2;
    this.bytes.push(ESC, 0x61, val);
    return this;
  }

  bold(enabled: boolean): this {
    this.bytes.push(ESC, 0x45, enabled ? 1 : 0);
    return this;
  }

  size(doubleWidthHeight: boolean): this {
    this.bytes.push(GS, 0x21, doubleWidthHeight ? 0x11 : 0x00);
    return this;
  }

  textLine(text: string): this {
    const encoded = this.encoder.encode(sanitizeAscii(text));
    for (const byte of encoded) this.bytes.push(byte);
    this.bytes.push(LF);
    return this;
  }

  rawLine(text: string): this {
    const encoded = this.encoder.encode(text);
    for (const byte of encoded) this.bytes.push(byte);
    this.bytes.push(LF);
    return this;
  }

  divider(width: number): this {
    return this.rawLine("-".repeat(width));
  }

  feed(lines = 3): this {
    this.bytes.push(ESC, 0x64, Math.max(0, Math.min(255, lines)));
    return this;
  }

  cut(): this {
    // Partial cut supported by most 58mm/80mm thermal printers.
    this.bytes.push(GS, 0x56, 0x42, 0x00);
    return this;
  }

  rawBytes(data: Uint8Array): this {
    for (let i = 0; i < data.length; i += 1) {
      this.bytes.push(data[i]);
    }
    return this;
  }

  build(): Uint8Array {
    return new Uint8Array(this.bytes);
  }
}

/**
 * Convert an app logo image (e.g. /sosa-logo.png) into an ESC/POS GS v 0
 * 1-bit monochrome raster command for 58mm/80mm thermal printers.
 */
const logoRasterCache = new Map<string, Uint8Array>();

export async function loadLogoRasterEscPos(
  imageUrl = "/sosa-logo.png",
  paperWidth: PrinterPaperWidth = "58mm"
): Promise<Uint8Array | null> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return null;
  }

  const cacheKey = `${imageUrl}|${paperWidth}`;
  const cached = logoRasterCache.get(cacheKey);
  if (cached) return cached;

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = "anonymous";
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Gagal memuat logo."));
      el.src = imageUrl;
    });

    const targetWidth = paperWidth === "80mm" ? 240 : 192;
    const widthBytes = targetWidth / 8;
    const aspect = img.naturalHeight / Math.max(1, img.naturalWidth);
    const targetHeight = Math.max(8, Math.round(targetWidth * aspect));

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const pixels = ctx.getImageData(0, 0, targetWidth, targetHeight).data;
    const rasterData = new Uint8Array(widthBytes * targetHeight);

    for (let y = 0; y < targetHeight; y += 1) {
      for (let xByte = 0; xByte < widthBytes; xByte += 1) {
        let byte = 0;
        for (let bit = 0; bit < 8; bit += 1) {
          const x = xByte * 8 + bit;
          const idx = (y * targetWidth + x) * 4;
          const r = pixels[idx];
          const g = pixels[idx + 1];
          const b = pixels[idx + 2];
          const a = pixels[idx + 3];
          const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
          if (a > 80 && luminance < 190) {
            byte |= 0x80 >> bit;
          }
        }
        rasterData[y * widthBytes + xByte] = byte;
      }
    }

    const xL = widthBytes & 0xff;
    const xH = (widthBytes >> 8) & 0xff;
    const yL = targetHeight & 0xff;
    const yH = (targetHeight >> 8) & 0xff;

    const result = new Uint8Array(8 + rasterData.length + 1);
    result[0] = GS;
    result[1] = 0x76;
    result[2] = 0x30;
    result[3] = 0x00;
    result[4] = xL;
    result[5] = xH;
    result[6] = yL;
    result[7] = yH;
    result.set(rasterData, 8);
    result[result.length - 1] = LF;
    logoRasterCache.set(cacheKey, result);
    return result;
  } catch {
    return null;
  }
}

export function buildReceiptEscPos(
  order: Order,
  settings: ShopSettings,
  paperWidth: PrinterPaperWidth,
  autoCut: boolean,
  logoRaster?: Uint8Array | null
): Uint8Array {
  const width = getCharsPerLine(paperWidth);
  const remaining = Math.max(0, order.totalAmount - order.paidAmount);
  const builder = new EscPosBuilder();

  builder.init().align("center");
  if (logoRaster && logoRaster.length > 0) {
    builder.rawBytes(logoRaster);
  } else {
    builder.bold(true).size(true);
    builder.textLine(settings.shopName || "SOSA");
    builder.size(false).bold(false);
  }
  for (const line of wrapText(settings.tagline, width)) builder.rawLine(line);
  for (const line of wrapText(settings.address, width)) builder.rawLine(line);
  if (settings.whatsapp) builder.textLine(`WA: ${settings.whatsapp}`);

  builder.align("left").divider(width);
  builder.rawLine(formatColumns("Nota", order.invoiceNo, width));
  builder.rawLine(formatColumns("Masuk", formatDateTime(order.createdAt), width));
  builder.rawLine(formatColumns("Estimasi", formatShortDate(order.dueDate), width));
  builder.rawLine(formatColumns("Pelanggan", order.customerName, width));
  if (order.customerPhone) {
    builder.rawLine(formatColumns("No. WA", order.customerPhone, width));
  }

  builder.divider(width);
  for (const item of order.items) {
    builder.bold(true);
    builder.rawLine(
      formatColumns(`${item.brand} (${item.size})`, formatIDR(item.price), width)
    );
    builder.bold(false);
    for (const line of wrapText(
      `${item.serviceName}, ${item.material}, ${item.color}`,
      width
    )) {
      builder.rawLine(line);
    }
    if (item.addOnNames.length > 0) {
      for (const line of wrapText(`Add-on: ${item.addOnNames.join(", ")}`, width)) {
        builder.rawLine(line);
      }
    }
    if (item.conditionNote) {
      for (const line of wrapText(`Kondisi: ${item.conditionNote}`, width)) {
        builder.rawLine(line);
      }
    }
  }

  builder.divider(width);
  if (order.discount > 0) {
    builder.rawLine(formatColumns("Diskon", `-${formatIDR(order.discount)}`, width));
  }
  builder.bold(true);
  builder.rawLine(formatColumns("TOTAL", formatIDR(order.totalAmount), width));
  builder.bold(false);
  builder.rawLine(
    formatColumns(
      `Dibayar (${PAYMENT_METHOD_LABEL[order.paymentMethod]})`,
      formatIDR(order.paidAmount),
      width
    )
  );
  builder.rawLine(formatColumns("Sisa Bayar", formatIDR(remaining), width));
  builder.rawLine(
    formatColumns("Status", PAYMENT_STATUS_META[order.paymentStatus].label, width)
  );

  builder.divider(width).align("center");
  for (const line of wrapText(settings.receiptFooter, width)) {
    builder.rawLine(line);
  }
  builder.feed(4);
  if (autoCut) builder.cut();
  return builder.build();
}

export function buildLabelEscPos(
  order: Order,
  settings: ShopSettings,
  paperWidth: PrinterPaperWidth,
  autoCut: boolean,
  logoRaster?: Uint8Array | null
): Uint8Array {
  const width = getCharsPerLine(paperWidth);
  const builder = new EscPosBuilder();

  builder.init();
  order.items.forEach((item, index) => {
    builder.align("center");
    if (logoRaster && logoRaster.length > 0) {
      builder.rawBytes(logoRaster);
    }
    builder.bold(true).size(true);
    builder.textLine(order.invoiceNo);
    builder.size(false).bold(false);
    builder.textLine(
      `${settings.shopName} | ${index + 1}/${order.items.length}${
        order.isExpress ? " [EXPRESS]" : ""
      }`
    );
    builder.align("left").divider(width);
    builder.bold(true).textLine(order.customerName).bold(false);
    builder.textLine(`${item.brand} (${item.size})`);
    builder.textLine(`${item.color} | ${item.material}`);
    builder.textLine(item.serviceName);
    if (item.addOnNames.length > 0) {
      for (const line of wrapText(`+ ${item.addOnNames.join(", ")}`, width)) {
        builder.rawLine(line);
      }
    }
    builder.divider(width);
    builder.rawLine(formatColumns("Deadline", formatShortDate(order.dueDate), width));
    builder.feed(3);
    if (autoCut) builder.cut();
  });

  return builder.build();
}

export function buildTestPrintEscPos(
  settings: ShopSettings,
  paperWidth: PrinterPaperWidth,
  autoCut: boolean,
  logoRaster?: Uint8Array | null
): Uint8Array {
  const width = getCharsPerLine(paperWidth);
  const builder = new EscPosBuilder();
  builder.init().align("center");
  if (logoRaster && logoRaster.length > 0) {
    builder.rawBytes(logoRaster);
  } else {
    builder.bold(true).size(true).textLine(settings.shopName || "SOSA").size(false).bold(false);
  }
  builder
    .textLine("TES CETAK PRINTER THERMAL")
    .textLine(`Ukuran Kertas: ${paperWidth} (${width} kol)`)
    .divider(width)
    .align("left")
    .rawLine(formatColumns("Status", "TERHUBUNG", width))
    .rawLine(formatColumns("Waktu", formatDateTime(new Date().toISOString()), width))
    .divider(width)
    .align("center")
    .textLine("Siap mencetak nota kasir.")
    .feed(4);
  if (autoCut) builder.cut();
  return builder.build();
}

export function isWebBluetoothSupported(): boolean {
  return (
    typeof navigator !== "undefined" &&
    Boolean((navigator as NavigatorWithHardware).bluetooth)
  );
}

export function isWebSerialSupported(): boolean {
  return (
    typeof navigator !== "undefined" &&
    Boolean((navigator as NavigatorWithHardware).serial)
  );
}

export function getConnectedBluetoothName(): string | null {
  if (cachedBleDevice?.gatt?.connected) {
    return cachedBleDevice.name || "Printer Thermal BLE";
  }
  return null;
}

export function disconnectBluetooth(): void {
  if (cachedBleDevice?.gatt?.connected) {
    cachedBleDevice.gatt.disconnect();
  }
  cachedBleChar = null;
  cachedBleDevice = null;
}

async function ensureBluetoothCharacteristic(): Promise<{
  deviceName: string;
  characteristic: MinimalBluetoothCharacteristic;
}> {
  if (cachedBleDevice?.gatt?.connected && cachedBleChar) {
    return {
      deviceName: cachedBleDevice.name || "Printer Thermal BLE",
      characteristic: cachedBleChar,
    };
  }

  const nav = navigator as NavigatorWithHardware;
  if (!nav.bluetooth) {
    throw new Error(
      "Browser ini belum mendukung Web Bluetooth. Gunakan Chrome/Edge atau tombol Print Browser."
    );
  }

  const device =
    cachedBleDevice ??
    (await nav.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: PRINTER_BLE_SERVICES,
    }));

  if (!device.gatt) {
    throw new Error("Perangkat Bluetooth tidak mendukung koneksi GATT.");
  }

  const server = await device.gatt.connect();
  const services = await server.getPrimaryServices();

  let writableChar: MinimalBluetoothCharacteristic | null = null;
  for (const service of services) {
    try {
      const chars = await service.getCharacteristics();
      const found = chars.find(
        (c) => c.properties.writeWithoutResponse || c.properties.write
      );
      if (found) {
        writableChar = found;
        break;
      }
    } catch {
      // Skip services that deny characteristic inspection.
    }
  }

  if (!writableChar) {
    device.gatt.disconnect();
    throw new Error(
      "Tidak ditemukan kanal cetak (writable characteristic) pada printer ini."
    );
  }

  cachedBleDevice = device;
  cachedBleChar = writableChar;

  return {
    deviceName: device.name || "Printer Thermal BLE",
    characteristic: writableChar,
  };
}

export async function connectBluetoothPrinter(): Promise<string> {
  const { deviceName } = await ensureBluetoothCharacteristic();
  return deviceName;
}

async function writeChunkedBle(
  characteristic: MinimalBluetoothCharacteristic,
  data: Uint8Array,
  chunkSize = 100
): Promise<void> {
  for (let offset = 0; offset < data.length; offset += chunkSize) {
    const chunk = data.slice(offset, offset + chunkSize);
    if (characteristic.properties.writeWithoutResponse && characteristic.writeValueWithoutResponse) {
      await characteristic.writeValueWithoutResponse(chunk);
    } else {
      await characteristic.writeValue(chunk);
    }
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
}

export async function printViaWebBluetooth(data: Uint8Array): Promise<string> {
  const { deviceName, characteristic } = await ensureBluetoothCharacteristic();
  await writeChunkedBle(characteristic, data);
  return deviceName;
}

export async function printViaWebSerial(
  data: Uint8Array,
  baudRate = 9600
): Promise<void> {
  const nav = navigator as NavigatorWithHardware;
  if (!nav.serial) {
    throw new Error(
      "Browser ini belum mendukung Web Serial (USB). Gunakan Chrome/Edge desktop atau tombol Print Browser."
    );
  }

  const port = await nav.serial.requestPort();
  await port.open({ baudRate });
  try {
    if (!port.writable) {
      throw new Error("Port USB printer tidak dapat ditulis.");
    }
    const writer = port.writable.getWriter();
    try {
      await writer.write(data);
    } finally {
      writer.releaseLock();
    }
  } finally {
    await port.close();
  }
}
