/**
 * Licensed stand-in photos (Wikimedia Commons) used until MoMo's own photos
 * arrive. User-approved 2026-12-12. Every photo shown anywhere comes from this
 * list, and the credits sheet and /credits page are generated from it.
 * Never add an unlicensed or AI-generated venue photo.
 */
export type PhotoKey = 'skyline' | 'burger' | 'rooftop' | 'nasiLemak' | 'towels' | 'train';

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
  skyline: {
    src960: '/photos/skyline-960.jpg',
    src500: '/photos/skyline-500.jpg',
    alt: 'Kuala Lumpur skyline at night',
    title: 'Kuala Lumpur skyline',
    author: 'Unknown author',
    licence: 'CC0',
    licenceUrl: CC0,
    sourceUrl: commons('Kuala_Lumpur_skyline_long_exposure.jpg'),
    width: 960,
    height: 640,
  },
  burger: {
    src960: '/photos/burger-960.jpg',
    src500: '/photos/burger-500.jpg',
    alt: 'A beef burger with cheese, tomato and red onion',
    title: 'Burger',
    author: 'Mosa Meat',
    licence: 'CC BY 4.0',
    licenceUrl: BY,
    sourceUrl: commons('Cultivated_hamburger,_2013.jpg'),
    width: 960,
    height: 960,
  },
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
