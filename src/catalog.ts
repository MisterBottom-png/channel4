import type { SongInfo } from './sound.ts'
import afterglow from '../assets/afterglow.mp3?url'
import skies from '../assets/paper-skies.mp3?url'
import iron from '../assets/iron-tide.mp3?url'
import signal from '../assets/void-signal.mp3?url'
import neon from '../assets/neon-current.mp3?url'
import wild from '../assets/wild-horizon.mp3?url'

export const songs: SongInfo[] = [
  { title: 'Afterglow', genre: 'Synthwave', url:afterglow, length:105, colors:['#151470','#ff3f74','#ffc463'] },
  { title: 'Paper Skies', genre: 'Pop', url:skies, length:98.4, colors:['#9f3ae5','#ff8eb6','#ffdfa0'] },
  { title: 'Iron Tide', genre: 'Metal', url:iron, length:99, colors:['#120f2c','#c01b33','#ff802e'] },
  { title: 'Void Signal', genre: 'Techno', url:signal, length:96.2, colors:['#051e32','#027d9f','#58ffe6'] },
  { title: 'Neon Current', genre: 'Electro house', url:neon, length:90.75, colors:['#3b0a7e','#7333ed','#3deeff'] },
  { title: 'Wild Horizon', genre: 'Rock', url:wild, length:102, colors:['#371558','#fd5243','#ffe450'] },
]
