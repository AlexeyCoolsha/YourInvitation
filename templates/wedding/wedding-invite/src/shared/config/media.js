import couple from '../assets/images/collage1-display.webp';
import intro from '../assets/images/intro.webp';
import restaurant from '../assets/images/restaurant.webp';
import weddingTheme from '../assets/audio/music.mp3';

// Snapshot fields use stable keys; only the Vite build knows the emitted URLs.
const images = new Map(Object.entries({ couple, intro, restaurant }));
const tracks = new Map([['wedding-theme', weddingTheme]]);

export const getImage = (key) => images.get(key);
export const getTrack = (key) => tracks.get(key);
