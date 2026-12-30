// Signed byte matrix multiplication for the small activity heads.
// Each term is an exact integer. Max |sum| is 3*48*127*127 < 2^22.
// The caller owns a single fixed arena and pads missing observations with zero.
// Build via engine/build-timbre.sh. No imports, host allocator or shared memory.
#include <wasm_simd128.h>
#include <stdint.h>

static int8_t scratch[256*1024] __attribute__((aligned(16)));
__attribute__((export_name("arena"))) int8_t *arena(void) {
    return scratch;
}
__attribute__((export_name("dot"))) void dot(int rows, int cols, int outputs, int gap) {
    const int taps = gap ? 3 : 1;
    const int8_t *in = scratch;
    const int8_t *matrix = in+rows*cols;
    int32_t *out = (int32_t *)(matrix+outputs*cols*taps);
    for (int i=0; i<rows; i++) {
        const int8_t *w = matrix;
        for (int o=0; o<outputs; o++) {
            v128_t acc = wasm_i32x4_splat(0);
            for (int j=0; j<taps; j++,w+=cols) {
                int f=i+(j-1)*gap;
                if ((unsigned)f >= (unsigned)rows) continue;
                const int8_t *x = in+f*cols;
                int k=0;
                for (; k+16<=cols; k+=16) {
                    v128_t a=wasm_v128_load(w+k), b=wasm_v128_load(x+k);
                    acc = wasm_i32x4_add(acc,wasm_i32x4_dot_i16x8(
                        wasm_i16x8_extend_low_i8x16(a),wasm_i16x8_extend_low_i8x16(b)));
                    acc = wasm_i32x4_add(acc,wasm_i32x4_dot_i16x8(
                        wasm_i16x8_extend_high_i8x16(a),wasm_i16x8_extend_high_i8x16(b)));
                }
                // All channel widths are multiples of eight.
                if (k<cols) {
                    acc = wasm_i32x4_add(acc,wasm_i32x4_dot_i16x8(
                        wasm_i16x8_load8x8(w+k),wasm_i16x8_load8x8(x+k)));
                }
            }
            *out++= wasm_i32x4_extract_lane(acc,0)+wasm_i32x4_extract_lane(acc,1)
                  + wasm_i32x4_extract_lane(acc,2)+wasm_i32x4_extract_lane(acc,3);
        }
    }
}
