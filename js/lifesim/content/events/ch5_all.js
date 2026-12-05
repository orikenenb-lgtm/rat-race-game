// מסלול חיים — the event catalogue of chapter 5, kept apart from LATER_EVENTS (registered in story.js at one marked point).
import { CH5_BASE } from './ch5_base.js';
import { CH5_FOLLOWUPS } from './ch5_followups.js';
export const CH5_EVENTS = Object.freeze([...CH5_BASE, ...CH5_FOLLOWUPS]);
export { CH5_BASE, CH5_FOLLOWUPS };
