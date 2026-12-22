"use client";

import { useEffect, useRef, useState } from "react";
import { db } from "./public-db";

export function Cover({ path, alt }: { path: string; alt: string }) {
  const [src, setSrc] = useState<string | null>("");
  useEffect(() => {
    let active = true;
    let link: string | undefined;
    void db?.storage.from("listing-photos").download(path).then(({ data }) => {
      if (active && data) {
        link = URL.createObjectURL(data);
        setSrc(link);
      } else if (active) setSrc(null);
    });
    return () => {
      active = false;
      if (link) URL.revokeObjectURL(link);
    };
  }, [path]);
  return src ? <img className="cover" src={src} alt={alt} /> : <div className="photo-empty">{src === null ? "Photo unavailable" : "Loading photo…"}</div>;
}

type Photo = { object_path: string; alt_text: string };

export function Gallery({ photos }: { photos: Photo[] }) {
  const [index, setIndex] = useState(0);
  const start = useRef<number | null>(null);
  const photo = photos[index];
  if (!photo) return <div className="photo-empty">No photos yet</div>;

  function step(direction: number) {
    setIndex(current => (current + direction + photos.length) % photos.length);
  }

  return <figure className="gallery" aria-label="Home photos"
    onKeyDown={event => {
      if (event.key === "ArrowRight") step(1);
      if (event.key === "ArrowLeft") step(-1);
    }}>
    <div className="slide"
      onTouchStart={event => { start.current = event.touches[0].clientX; }}
      onTouchEnd={event => {
        if (start.current === null) return;
        const delta = start.current - event.changedTouches[0].clientX;
        if (Math.abs(delta) > 50) step(Math.sign(delta));
        start.current = null;
      }}>
      <Cover key={photo.object_path} path={photo.object_path} alt={photo.alt_text} />
    </div>
    <figcaption>
      {photos.length > 1 && <button aria-label="Previous photo" onClick={() => step(-1)}>←</button>}
      <span aria-live="polite">{index + 1} / {photos.length} · {photo.alt_text}</span>
      {photos.length > 1 && <button aria-label="Next photo" onClick={() => step(1)}>→</button>}
    </figcaption>
  </figure>;
}
