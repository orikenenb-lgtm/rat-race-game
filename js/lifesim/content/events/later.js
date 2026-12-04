// מסלול חיים — the event catalogue of the later chapters (2 and 3) and of the dream thread. DATA ONLY.
// These lists are kept APART from EVENTS (./index.js): the engine adds them to the monthly pool only for a life on
// rules >= LATER_RULES (../people_later.js), so a life on older rules draws exactly the cards it always drew.
// An id is unique for ever and is never reused (it is part of a save).
import { CH2_BASE } from './ch2_base.js';
import { CH2_FOLLOWUPS } from './ch2_followups.js';
import { CH3_BASE } from './ch3_base.js';
import { CH3_FOLLOWUPS } from './ch3_followups.js';
import { CH4_BASE } from './ch4_base.js';
import { CH4_FOLLOWUPS } from './ch4_followups.js';
import { CH7_BASE } from './ch7_base.js'; // [ch7]
import { CH8_BASE } from './ch8_base.js'; // [ch8]
import { CH8_FOLLOWUPS } from './ch8_followups.js'; // [ch8]
import { CH9_BASE } from './ch9_base.js'; // [ch9]
import { CH9_FOLLOWUPS } from './ch9_followups.js'; // [ch9]
import { CH10_BASE } from './ch10_base.js'; // [ch10]
import { CH10_FOLLOWUPS } from './ch10_followups.js'; // [ch10]
import { CH11_BASE } from './ch11_base.js'; // [ch11]
import { CH11_FOLLOWUPS } from './ch11_followups.js'; // [ch11]
import { CH12_BASE } from './ch12_base.js'; // [ch12]
import { CH12_FOLLOWUPS } from './ch12_followups.js'; // [ch12]
import { CH13_BASE } from './ch13_base.js'; // [ch13]
import { CH15_BASE } from './ch15_base.js'; // [ch15]
import { CH15_FOLLOWUPS } from './ch15_followups.js'; // [ch15]
import { CH17_BASE } from './ch17_base.js'; // [ch17]
import { CH17_FOLLOWUPS } from './ch17_followups.js'; // [ch17]
import { CH18_BASE } from './ch18_base.js'; // [ch18]
import { CH19_BASE } from './ch19_base.js'; // [ch19]
import { CH19_FOLLOWUPS } from './ch19_followups.js'; // [ch19]
import { CH21_BASE } from './ch21_base.js'; // [ch21]
import { CH21_FOLLOWUPS } from './ch21_followups.js'; // [ch21]
import { CH18_FOLLOWUPS } from './ch18_followups.js'; // [ch18]
import { CH20_BASE } from './ch20_base.js'; // [ch20]
import { CH20_FOLLOWUPS } from './ch20_followups.js'; // [ch20]
import { CH22_BASE } from './ch22_base.js'; // [ch22]
import { CH22_FOLLOWUPS } from './ch22_followups.js'; // [ch22]
import { CH14_BASE } from './ch14_base.js'; // [ch14]
import { CH14_FOLLOWUPS } from './ch14_followups.js'; // [ch14]
import { CH16_BASE } from './ch16_base.js'; // [ch16]
import { CH16_FOLLOWUPS } from './ch16_followups.js'; // [ch16]
import { CH13_FOLLOWUPS } from './ch13_followups.js'; // [ch13]
import { CH7_FOLLOWUPS } from './ch7_followups.js'; // [ch7]
import { DREAM_THREAD } from './dream.js';

export const LATER_EVENTS = Object.freeze([...CH2_BASE, ...CH2_FOLLOWUPS, ...CH3_BASE, ...CH3_FOLLOWUPS, ...CH4_BASE, ...CH4_FOLLOWUPS, ...CH7_BASE, ...CH7_FOLLOWUPS, ...CH8_BASE, ...CH8_FOLLOWUPS, ...CH9_BASE, ...CH9_FOLLOWUPS, ...CH10_BASE, ...CH10_FOLLOWUPS, ...CH11_BASE, ...CH11_FOLLOWUPS, ...CH12_BASE, ...CH12_FOLLOWUPS, ...CH13_BASE, ...CH13_FOLLOWUPS, ...CH14_BASE, ...CH14_FOLLOWUPS, ...CH15_BASE, ...CH15_FOLLOWUPS, ...CH16_BASE, ...CH16_FOLLOWUPS, ...CH17_BASE, ...CH17_FOLLOWUPS, ...CH18_BASE, ...CH18_FOLLOWUPS, ...CH19_BASE, ...CH19_FOLLOWUPS, ...CH21_BASE, ...CH20_BASE, ...CH20_FOLLOWUPS, ...CH21_FOLLOWUPS, ...CH22_BASE, ...CH22_FOLLOWUPS, ...DREAM_THREAD]);      // [ch8] [ch10] [ch11] [ch13] [ch14] [ch15] [ch16]
export { CH2_BASE, CH2_FOLLOWUPS, CH3_BASE, CH3_FOLLOWUPS, CH4_BASE, CH4_FOLLOWUPS, CH7_BASE, CH7_FOLLOWUPS, CH8_BASE, CH8_FOLLOWUPS, CH9_BASE, CH9_FOLLOWUPS, CH10_BASE, CH10_FOLLOWUPS, DREAM_THREAD };
