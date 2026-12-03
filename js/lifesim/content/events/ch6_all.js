// מסלול חיים — the event catalogue of chapter 6, kept apart from LATER_EVENTS (registered in story.js at one marked point).
import { CH6_BASE } from './ch6_base.js';
import { CH6_FOLLOWUPS } from './ch6_followups.js';
export const CH6_EVENTS = Object.freeze([...CH6_BASE, ...CH6_FOLLOWUPS]);
export { CH6_BASE, CH6_FOLLOWUPS };
