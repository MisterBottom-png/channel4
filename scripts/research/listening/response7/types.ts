/** A single song, in isolation. No labels, filenames or kit metadata.
 * Scores are post-T6 but pre-threshold and pre-suppression. accepted uses
 * the complete original per-class peak competition. k = 0 kick 1 snare 2 cymbal.
 * Caution: a candidate may represent multiple kinds. Use flat index 3*i+k.
 * pcm is a second view of this recording at 12 kHz (mono) before normalization.
 * left and right are original 48 kHz. frames[i] / 200 is in seconds.
 */
export interface Signal {
    pcm: Float32Array
    left: Float32Array
    right: Float32Array
    frames: Int32Array
    scores: Float64Array
    cuts: readonly number[]
    accepted: Uint8Array
}
/** Indices refer to the unmodified T6 proposals. Use an existing class score
 * scale. The standard classifier will enforce timing and suppression.
 * 'reason' names an acoustic mechanism only. No generator data at runtime.
 */
export interface Change {i:number;k:number;score:number;reason:string}
export type Experiment = (signal:Signal)=>Change[]
