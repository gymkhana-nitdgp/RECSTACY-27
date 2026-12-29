export type Section = "events" | "timeline" | "artists";
type Entry = {
  title: string;
  description?: string;
  time?: string;
  venue?: string;
  image?: string;
  link?: { label: string; url: string };
};
type Archive = {
  title: string;
  object: string;
  match: RegExp;
  anchor: [number, number, number];
  empty: string;
  entries: Entry[];
};
export const archive: Record<Section, Archive> = {
  events: {
    title: "Events",
    object: "The open book",
    match: /^(cover[lr]|page[123])_low$/,
    anchor: [1.4, 1.27, 0.08],
    empty: "Event details and registration links will appear here when announced.",
    entries: [],
  },
  timeline: {
    title: "Timeline",
    object: "The desk scrolls",
    match: /^scroll_low(_\d+)?$/,
    anchor: [1.51, 1.02, -0.61],
    empty: "The festival schedule has yet to be announced.",
    entries: [],
  },
  artists: {
    title: "Artists",
    object: "The framed staff",
    match: /^(staff_low|staffhandle(_\d+)?|frame_low)$/,
    anchor: [4.24, 2.48, -2.13],
    empty: "The artist lineup and performance times have yet to be announced.",
    entries: [],
  },
};
export const sections = Object.keys(archive) as Section[];
export type InteractionProps = {
  active: boolean;
  dragLook: boolean;
  onFocus: (id: Section | null) => void;
  onInspect: (id: Section) => void;
};
