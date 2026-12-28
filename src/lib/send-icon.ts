/** Every "Send" button shows a paper plane. The word stays as its name for screen readers and tooltips. */
const PLANE = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" style="display:block"><path fill="currentColor" d="M3.4 20.4 21.8 12 3.4 3.6 3.4 10.1 15 12 3.4 13.9z"/></svg>';

export const sendIcons = (page: string): string => page.replace(/>Send<\/button>/g, () => ` aria-label="Send" title="Send">${PLANE}</button>`);
