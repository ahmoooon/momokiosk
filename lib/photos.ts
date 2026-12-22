/**
 * Licensed stand-in photos (Wikimedia Commons) used until MoMo's own photos
 * arrive. User-approved 2026-12-12. Every photo shown anywhere comes from this
 * list, and the credits sheet and /credits page are generated from it.
 * Never add an unlicensed or AI-generated venue photo.
 */
export type PhotoKey = 'rooftop' | 'nasiLemak' | 'towels' | 'train';

export type Photo = {
  src960: string;
  src500: string;
  alt: string;
  /** What it stands in for, for the credits list. */
  title: string;
  author: string;
  licence: 'CC0' | 'CC BY 4.0' | 'CC BY-SA 4.0';
  licenceUrl: string | null;
  sourceUrl: string;
  width: number;
  height: number;
};

const CC0 = 'https://creativecommons.org/publicdomain/zero/1.0/';
const BY = 'https://creativecommons.org/licenses/by/4.0/';
const BY_SA = 'https://creativecommons.org/licenses/by-sa/4.0/';
const commons = (file: string) => `https://commons.wikimedia.org/wiki/File:${file}`;

export const PHOTOS: Record<PhotoKey, Photo> = {
  rooftop: {
    src960: '/photos/rooftop-960.jpg',
    src500: '/photos/rooftop-500.jpg',
    alt: 'Rooftop terrace with wooden chairs and lanterns at dusk',
    title: 'Rooftop terrace',
    author: 'BaonguyenCaravelas',
    licence: 'CC BY-SA 4.0',
    licenceUrl: BY_SA,
    sourceUrl: commons('Saigon_Saigon_Rooftop_Bar-March_2014.jpg'),
    width: 960,
    height: 641,
  },
  nasiLemak: {
    src960: '/photos/nasi-lemak-960.jpg',
    src500: '/photos/nasi-lemak-500.jpg',
    alt: 'Nasi lemak on a banana leaf',
    title: 'Nasi lemak',
    author: 'Jpatokal',
    licence: 'CC BY-SA 4.0',
    licenceUrl: BY_SA,
    sourceUrl: commons('Nasi_lemak_on_banana_leaf.jpg'),
    width: 960,
    height: 720,
  },
  towels: {
    src960: '/photos/towels-960.jpg',
    src500: '/photos/towels-500.jpg',
    alt: 'Folded wool blankets on a wooden table',
    title: 'Folded blankets',
    author: 'Kelly Sikkema',
    licence: 'CC0',
    licenceUrl: CC0,
    sourceUrl: commons('Kelly_Sikkema_2016-03-09_(Unsplash).jpg'),
    width: 960,
    height: 624,
  },
  train: {
    // Only a 500 px copy exists; both sizes point at it.
    src960: '/photos/train-500.jpg',
    src500: '/photos/train-500.jpg',
    alt: 'View from a train window over green fields and tracks',
    title: 'KLIA Ekspres train',
    author: 'Bigbug21',
    licence: 'CC BY-SA 4.0',
    licenceUrl: BY_SA,
    sourceUrl: commons('KLIA_Ekspres-2015-01-12.jpg'),
    width: 500,
    height: 667,
  },
};

export const PHOTO_LIST = Object.values(PHOTOS);

/** MoMo's own photos (supplied 2026-12-22). Not stand-ins, so not in the credits list. */
type OwnPhoto = { src960: string; src500: string; alt: string };
const own = (name: string, alt: string): OwnPhoto => ({ src960: `/photos/${name}-960.jpg`, src500: `/photos/${name}-500.jpg`, alt });

export const MOMO_PHOTOS = {
  hero1: own('momo-hero-1', "A MoMo's room corridor with glowing wall lights and a bunk bed"),
  hero2: own('momo-hero-2', "A wooden bunk bed in a MoMo's room"),
  hero3: own('momo-hero-3', "A MoMo's drawstring bag on a textured wall"),
  hero4: own('momo-hero-4', "MoMo's shampoo and body wash bottles"),
  hero5: own('momo-hero-5', "A MoMo's double room with a neon light and shower"),
  bigBuns: own('momo-big-buns', 'A Big Buns chicken burger'),
  playground: own('momo-playground', "MoMo's Playground café seating"),
} satisfies Record<string, OwnPhoto>;

export const HERO_SLIDES = [MOMO_PHOTOS.hero1, MOMO_PHOTOS.hero2, MOMO_PHOTOS.hero3, MOMO_PHOTOS.hero4, MOMO_PHOTOS.hero5];
