// Viloyat modullari faqat kerak bo'lganda yuklanadi (xotira va yuklanish vaqtini tejaydi)
export const LOADERS = {
  samarqand: () => import('./samarqand.js'),
  buxoro: () => import('./buxoro.js'),
  xorazm: () => import('./xorazm.js'),
  fargona: () => import('./fargona.js'),
  andijon: () => import('./andijon.js'),
  namangan: () => import('./namangan.js'),
  toshkent: () => import('./toshkent.js'),
  jizzax: () => import('./jizzax.js'),
  navoiy: () => import('./navoiy.js'),
  qashqadaryo: () => import('./qashqadaryo.js'),
  surxondaryo: () => import('./surxondaryo.js'),
  sirdaryo: () => import('./sirdaryo.js'),
};
