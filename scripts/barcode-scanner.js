import {
  BarcodeFormat,
  BinaryBitmap,
  DecodeHintType,
  GlobalHistogramBinarizer,
  HybridBinarizer,
  ITFReader,
  MultiFormatReader,
  RGBLuminanceSource
} from '@zxing/library';

// Upstream @zxing/library divides (startEnd) / 4 as a float instead of Java int division,
// causing quietCount-- to stop at -0.5 !== 0 and falsely fail valid ITF barcodes.
const origValidateQuietZone = ITFReader.prototype.validateQuietZone;
ITFReader.prototype.validateQuietZone = function (row, startPattern) {
  this.narrowLineWidth = Math.floor(this.narrowLineWidth);
  return origValidateQuietZone.call(this, row, startPattern);
};

const FORMATS = [
  BarcodeFormat.QR_CODE,
  BarcodeFormat.EAN_13,
  BarcodeFormat.EAN_8,
  BarcodeFormat.UPC_A,
  BarcodeFormat.UPC_E,
  BarcodeFormat.CODE_128,
  BarcodeFormat.CODE_39,
  BarcodeFormat.CODE_93,
  BarcodeFormat.ITF,
  BarcodeFormat.CODABAR,
  BarcodeFormat.DATA_MATRIX,
  BarcodeFormat.AZTEC,
  BarcodeFormat.PDF_417
];

const reader = new MultiFormatReader();
let scratchCanvas;

function rotateGray90CCW(src, w, h) {
  const rot = new Uint8ClampedArray(w * h);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      rot[(w - 1 - x) * h + y] = src[row + x];
    }
  }
  return rot;
}

function makeLuminance(gray, w, h) {
  const source = new RGBLuminanceSource(gray, w, h);
  source.isRotateSupported = () => true;
  source.rotateCounterClockwise = () => makeLuminance(rotateGray90CCW(gray, w, h), h, w);
  return source;
}

function getSourceSize(source) {
  if (!source) return { width: 0, height: 0 };
  if ('videoWidth' in source && source.videoWidth) {
    return { width: source.videoWidth, height: source.videoHeight };
  }
  if ('naturalWidth' in source && source.naturalWidth) {
    return { width: source.naturalWidth, height: source.naturalHeight };
  }
  return { width: source.width || 0, height: source.height || 0 };
}

function toGrayscale(rgba, pixelCount) {
  const gray = new Uint8ClampedArray(pixelCount);
  for (let i = 0, p = 0; p < pixelCount; i += 4, p++) {
    if (rgba[i + 3] === 0) {
      gray[p] = 0xff;
    } else {
      gray[p] = (306 * rgba[i] + 601 * rgba[i + 1] + 117 * rgba[i + 2] + 0x200) >> 10;
    }
  }
  return gray;
}

function buildHints(tryHarder) {
  const hints = new Map();
  hints.set(DecodeHintType.POSSIBLE_FORMATS, FORMATS);
  if (tryHarder) hints.set(DecodeHintType.TRY_HARDER, true);
  return hints;
}

function tryRead(luminance, Binarizer, hints) {
  try {
    return reader.decode(new BinaryBitmap(new Binarizer(luminance)), hints);
  } catch {
    return null;
  } finally {
    if (reader.readers) reader.reset();
  }
}

/**
 * Decode a 1D barcode or 2D QR/matrix code from an image, canvas, bitmap, or video element.
 * Returns { text, format } or null when no code is found.
 */
export function decode(source, options = {}) {
  const { width: srcW, height: srcH } = getSourceSize(source);
  if (!srcW || !srcH) return null;

  const tryHarder = options.tryHarder !== false;
  const maxDim = options.maxDim || (tryHarder ? 1400 : 960);
  const pad = options.pad ?? (tryHarder ? 32 : 0);
  const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
  const drawW = Math.max(1, Math.round(srcW * scale));
  const drawH = Math.max(1, Math.round(srcH * scale));
  const totalW = drawW + pad * 2;
  const totalH = drawH + pad * 2;

  if (!scratchCanvas) scratchCanvas = document.createElement('canvas');
  scratchCanvas.width = totalW;
  scratchCanvas.height = totalH;

  const ctx = scratchCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, totalW, totalH);
  ctx.drawImage(source, pad, pad, drawW, drawH);

  const imageData = ctx.getImageData(0, 0, totalW, totalH);
  const gray = toGrayscale(imageData.data, totalW * totalH);
  const luminance = makeLuminance(gray, totalW, totalH);
  const hints = buildHints(tryHarder);

  const result =
    tryRead(luminance, HybridBinarizer, hints) ||
    tryRead(luminance, GlobalHistogramBinarizer, hints) ||
    (tryHarder ? tryRead(luminance.invert(), HybridBinarizer, hints) : null);

  return result
    ? { text: result.getText(), format: BarcodeFormat[result.getBarcodeFormat()] || '' }
    : null;
}
