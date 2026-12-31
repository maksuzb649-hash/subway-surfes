import { diffAt, speedAt, clamp } from '../config.js';

// Qiyinlik bosqichlari. Bosqich almashganda hech narsa birdaniga o'zgarmaydi: hamma ko'rsatkichlar silliq egri chiziqdan
// olinadi, bosqich esa o'yinchiga qayerda turganini bildiradi va yangi turdagi to'siq/naqshlarni asta-sekin ochadi.
export const STAGES = [
  { id: 'beginner', from: 0 },
  { id: 'normal', from: 500 },
  { id: 'advanced', from: 1500 },
  { id: 'expert', from: 3000 },
  { id: 'master', from: 5000 },
  { id: 'legendary', from: 10000 },
];

/** Bosqich raqami 0..5 */
export function stageAt(s) {
  let i = 0; while (i + 1 < STAGES.length && s >= STAGES[i + 1].from) i++;
  return i;
}
const ramp = (s, a, b) => clamp((s - a) / (b - a), 0, 1);
const sm = (t) => t * t * (3 - 2 * t);

/**
 * Generator sozlamalari s nuqtada. Hammasi uzluksiz: bosqich chegarasida sakrash yo'q.
 *  gap     — to'siqlar orasidagi masofa ko'paytmasi (o'yinchi reaksiyasi uchun vaqt)
 *  move    — harakatlanuvchi poyezdlar ulushi (Oddiy bosqichdan boshlab paydo bo'ladi)
 *  trainK  — kelayotgan poyezd tezligi (o'yinchi tezligiga nisbatan)
 *  fastK   — tezyurar poyezdlar ehtimoli (Ilg'or bosqichdan)
 *  dyn     — harakatlanuvchi/qulaydigan to'siqlar ulushi
 *  eventGap— maxsus hodisalar orasidagi o'rtacha masofa, m
 *  power   — kuchaytirgichlar orasidagi masofa oralig'i, m
 */
export function tune(s) {
  const d = diffAt(s);
  return {
    d, v: speedAt(s), stage: stageAt(s),
    gap: 1.32 - 0.5 * d,
    move: sm(ramp(s, 420, 1100)),
    trainK: 0.38 + 0.42 * d,
    fastK: 0.35 * sm(ramp(s, 1500, 4000)) + 0.15 * sm(ramp(s, 5000, 10000)),
    dyn: 0.5 * sm(ramp(s, 450, 1500)) + 0.35 * sm(ramp(s, 1500, 5000)) + 0.15 * sm(ramp(s, 5000, 12000)),
    eventGap: 1500 - 700 * sm(ramp(s, 500, 5000)) - 250 * sm(ramp(s, 5000, 12000)),
    power: [230 + 60 * d, 340 + 120 * d],
    maxRow: 2 + (s > 1200 ? 1 : 0),
  };
}

// Naqshlar va ular qaysi bosqichdan, qanday og'irlik bilan chiqadi. Oxirgi naqshlar takrorlanmaydi.
export const PATTERNS = {
  rows:      (t) => 3.2,
  corridor:  (t) => 2.0 + 2.5 * t.d,
  rest:      (t) => Math.max(0.15, 1.1 - 1.0 * t.d),
  rhythm:    (t) => (t.stage >= 1 ? 0.6 + t.d : 0),
  depot:     (t) => (t.stage >= 1 ? 0.7 + t.d : 0),
  zigzag:    (t) => (t.stage >= 1 ? 0.5 + 0.8 * t.d : 0),
  dynamic:   (t) => (t.stage >= 1 ? 2.4 * t.dyn : 0),
  crossing:  (t) => (t.stage >= 1 ? 0.5 + 0.5 * t.d : 0),
  gauntlet:  (t) => (t.stage >= 2 ? 0.4 + 0.9 * t.d : 0),
  construct: (t) => (t.stage >= 2 ? 0.5 + 0.6 * t.d : 0),
  combo:     (t) => (t.stage >= 3 ? 0.4 + 1.0 * t.d : 0),
};
