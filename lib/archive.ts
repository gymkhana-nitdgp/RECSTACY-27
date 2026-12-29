export const sections = [
  "atlas",
  "contact",
  "itinerary",
  "events",
  "sponsors",
  "about",
  "artists",
] as const;
export type Section = (typeof sections)[number];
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
  match?: RegExp;
  anchor: [number, number, number];
  empty: string;
  entries: Entry[];
};
export const archive: Record<Section, Archive> = {
  sponsors: {
    title: "Sponsors",
    object: "The entrance gate",
    match: /^Gate_Door_[LR]$/,
    anchor: [-3.59, 1.82, 3.59],
    empty: "RECstacy 2027 sponsors will be announced here.",
    entries: [],
  },
  about: {
    title: "About Us",
    object: "The enchanted book",
    anchor: [6.78, 2.56, 0.015],
    empty:
      "RECstacy is the annual cultural festival of the National Institute of Technology Durgapur. Organised by the Students’ Gymkhana, its 47th edition brings students together for music, dance, theatre, literature and creative competitions.",
    entries: [],
  },
  contact: {
    title: "Contact Us",
    object: "The winged letter",
    anchor: [1.57, 1.48, -0.43],
    empty:
      "RECstacy 2027 · Students’ Gymkhana, National Institute of Technology Durgapur. Contact details will be posted here.",
    entries: [],
  },
  atlas: {
    title: "Chamber Atlas",
    object: "The enchanted map",
    anchor: [1.37, 1.09, 0.1],
    empty: "",
    entries: [],
  },
  events: {
    title: "Events",
    object: "The lyre",
    anchor: [-0.3, 2.015, 4.4],
    empty: "Event details and registration links will appear here when announced.",
    entries: [],
  },
  itinerary: {
    title: "Itinerary",
    object: "The hourglass",
    anchor: [-1.365, 1.94, -4.01],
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

// Closed volumes are separate from the open About Us book in room.glb.
export const looseBook = /^book_low\d+$/;
// These start out under gravity. Shelved books stay in place until disturbed.
export const tableBook = /^book_low(03[6-9]|04[0-5]|09[7-9]|10[0-3569]|110)$/;
export const magicalBook = /^(cover[lr]|page[123])_low$/;
export type MapPoint = { x: number; y: number };
export type InteractionProps = {
  equipped: boolean;
  equip: (value: boolean) => void;
  trail: React.RefObject<MapPoint[]>;
  active: boolean;
  dragLook: boolean;
  interact: React.RefObject<(() => void) | null>;
  onFocus: (label: string | null) => void;
  onInspect: (id: Section) => void;
};
