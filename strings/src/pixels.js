// The raw picture of a camera frame, turned into colours by hand.
//
// Why not simply draw the video: in some browsers every video picture that is
// drawn leaves about a megabyte behind, until the page is out of memory. A copy
// leaves nothing.
const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);

// `planes`: where each part starts in `bytes` and how long its rows are, as
// VideoFrame.copyTo tells. `out` holds red, green, blue, alpha for each point.
export function toColours(format, bytes, planes, width, height, out) {
  if (/^(RGB|BGR)[AX]$/.test(format)) {
    const [{ offset, stride }] = planes, red = format[0] === 'R' ? 0 : 2;
    for (let y = 0, o = 0; y < height; y++) {
      for (let x = 0, i = offset + y * stride; x < width; x++, i += 4, o += 4) {
        out[o] = bytes[i + red]; out[o + 1] = bytes[i + 1]; out[o + 2] = bytes[i + 2 - red]; out[o + 3] = 255;
      }
    }
    return true;
  }
  const pairs = format === 'NV12';                    // both colour parts in one plane, taking turns
  if (!pairs && format !== 'I420' && format !== 'I420A') return false;
  const [light, blue] = planes, red = pairs ? { offset: blue.offset + 1, stride: blue.stride } : planes[2], step = pairs ? 2 : 1;
  for (let y = 0, o = 0; y < height; y++) {
    const l = light.offset + y * light.stride, b = blue.offset + (y >> 1) * blue.stride, r = red.offset + (y >> 1) * red.stride;
    for (let x = 0; x < width; x++, o += 4) {
      const v = 1.164 * (bytes[l + x] - 16), c = (x >> 1) * step, u = bytes[b + c] - 128, w = bytes[r + c] - 128;
      out[o] = clamp(v + 1.596 * w); out[o + 1] = clamp(v - 0.392 * u - 0.813 * w); out[o + 2] = clamp(v + 2.017 * u); out[o + 3] = 255;
    }
  }
  return true;
}

export const canRead = (format) => /^(I420A?|NV12|RGB[AX]|BGR[AX])$/.test(format ?? '');
