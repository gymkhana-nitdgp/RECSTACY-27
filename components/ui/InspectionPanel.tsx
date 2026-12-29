import Image from "next/image";
import { emblemSrc } from "@/lib/branding";
import { useEffect, useRef } from "react";
import AtlasViewer from "./AtlasViewer";
import styles from "./Atlas.module.css";
import { archive, type MapPoint, type Section } from "@/lib/archive";

export default function InspectionPanel({
  route,
  section,
  close,
}: {
  route: MapPoint[];
  section: Section;
  close: () => void;
}) {
  const isMap = section === "atlas";
  const item = archive[section];
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    el.scrollTop = 0;
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      style={
        isMap
          ? { width: "min(96vw, 60rem, max(22rem, calc(123dvh - 5.5rem)))", maxHeight: "94dvh" }
          : undefined
      }
      aria-labelledby="archive-heading"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      className={
        isMap
          ? styles.atlasDialog
          : "m-auto max-h-[85dvh] w-[min(92vw,32rem)] overflow-auto border border-amber-200/50 bg-[#16111c] p-2 text-center text-amber-50 shadow-2xl backdrop:bg-[#090611]/75 backdrop:backdrop-blur-sm"
      }
    >
      {isMap ? (
        <AtlasViewer route={route} close={close} />
      ) : (
        <div className="border border-amber-200/15 px-6 py-9">
          {section === "about" && (
            <Image
              src={emblemSrc}
              alt="RECstacy"
              width={96}
              height={96}
              className="mx-auto mb-5 rounded-full"
              unoptimized
            />
          )}
          <div className="text-xs tracking-[.24em] text-amber-200 uppercase">{item.object}</div>
          <h1 id="archive-heading" className="mt-4 font-serif text-5xl">
            {item.title}
          </h1>
          <div aria-hidden className="my-5 text-amber-300">
            ─── ✧ ───
          </div>
          {!item.entries.length && (
            <p className="mx-auto max-w-xs leading-7 text-stone-300">{item.empty}</p>
          )}
          {item.entries.map((entry, i) => (
            <article key={i} className="mb-6 text-left">
              {entry.image && (
                <div
                  className="mb-4 aspect-video bg-contain bg-center bg-no-repeat"
                  role="img"
                  aria-label={entry.title}
                  style={{ backgroundImage: "url(" + JSON.stringify(entry.image) + ")" }}
                />
              )}
              <h2 className="font-serif text-2xl">{entry.title}</h2>
              <p className="text-amber-200">
                {[entry.time, entry.venue].filter(Boolean).join(" · ")}
              </p>
              <p>{entry.description}</p>
              {entry.link && (
                <a className="underline" href={entry.link.url} target="_blank" rel="noreferrer">
                  {entry.link.label}
                </a>
              )}
            </article>
          ))}
          <button
            className="mt-8 border border-amber-200/50 px-6 py-3 text-sm text-amber-200 hover:bg-amber-200 hover:text-black"
            onClick={close}
          >
            Return to library
          </button>
        </div>
      )}
    </dialog>
  );
}
