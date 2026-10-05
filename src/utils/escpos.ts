import type { InvoiceData } from '../services/invoiceService';

const LINE_WIDTH = 32; // characters per line on a typical 58mm thermal printer at default font

class EscPosBuilder {
  private bytes: number[] = [];

  private raw(...values: number[]): this {
    this.bytes.push(...values);
    return this;
  }

  private text(value: string): this {
    // Most cheap ESC/POS printers only support a single-byte codepage (no ₹, no full Unicode),
    // so callers are expected to pass ASCII-safe strings (formatMoney below uses "Rs." not "₹").
    for (let i = 0; i < value.length; i += 1) {
      this.bytes.push(value.charCodeAt(i) & 0xff);
    }
    return this;
  }

  init(): this {
    return this.raw(0x1b, 0x40);
  }

  align(mode: 'left' | 'center' | 'right'): this {
    const n = mode === 'center' ? 1 : mode === 'right' ? 2 : 0;
    return this.raw(0x1b, 0x61, n);
  }

  bold(on: boolean): this {
    return this.raw(0x1b, 0x45, on ? 1 : 0);
  }

  line(value = ''): this {
    this.text(value);
    return this.raw(0x0a);
  }

  feed(lines = 1): this {
    for (let i = 0; i < lines; i += 1) this.raw(0x0a);
    return this;
  }

  cutPaper(): this {
    return this.raw(0x1d, 0x56, 0x00);
  }

  toBytes(): Uint8Array {
    return new Uint8Array(this.bytes);
  }
}

function formatMoney(value: number): string {
  return `Rs.${value.toFixed(2)}`;
}

function truncate(value: string, width: number): string {
  return value.length > width ? `${value.slice(0, width - 1)}.` : value;
}

/** Right-aligns `right` against `left` within a fixed character width, like a receipt line. */
function twoColumnRow(left: string, right: string, width = LINE_WIDTH): string {
  const space = Math.max(1, width - left.length - right.length);
  return `${left}${' '.repeat(space)}${right}`;
}

export function buildEscPosReceipt(data: InvoiceData): Uint8Array {
  const divider = '-'.repeat(LINE_WIDTH);
  const builder = new EscPosBuilder().init();

  builder.align('center').bold(true).line(truncate(data.companyName, LINE_WIDTH)).bold(false);
  if (data.companyAddress) builder.line(truncate(data.companyAddress, LINE_WIDTH));
  if (data.companyPhone) builder.line(data.companyPhone);

  builder.align('left').line(divider);
  builder.line(`Invoice: ${data.invoiceNumber}`);
  builder.line(data.invoiceDate.toLocaleString());
  builder.line(divider);

  for (const line of data.lines) {
    builder.line(truncate(line.itemName, LINE_WIDTH));
    builder.line(twoColumnRow(`${line.quantity} x ${formatMoney(line.price)}`, formatMoney(line.amount)));
  }

  builder.line(divider);
  builder.bold(true).line(twoColumnRow('Total', formatMoney(data.total))).bold(false);
  builder.line(twoColumnRow('Received', formatMoney(data.receivedAmount)));
  builder.line(twoColumnRow('Due', formatMoney(data.dueAmount)));
  builder.line(divider);

  builder.align('center').line(truncate(data.footerMessage, LINE_WIDTH));
  builder.feed(3);
  builder.cutPaper();

  return builder.toBytes();
}
