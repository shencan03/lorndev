import type { Metadata } from "next";
import type { Shelf } from "@/app/ui/curation-reel";
import CurationTiles, { type Preview } from "@/app/ui/curation-tiles";
import { MOVIES } from "@/app/lib/tmdb/catalogue/movie";
import { getMovie } from "@/app/lib/tmdb/getMovie";
import { getFavoriteSeries } from "@/app/lib/tmdb/getFavoriteSeries";
import { getFavoriteGames } from "@/app/lib/igdb/getFavoriteGames";
import { getFavoriteBooks } from "@/app/lib/googlebooks/getFavoriteBooks";
import { LIKED_SONGS } from "@/app/lib/ytmusic/getSong";
import { packSong, songArt } from "@/app/lib/ytmusic/songArt";
import { shuffled } from "@/app/lib/shuffle";

const description =
  "Songs, movies, TV shows, games and books I'd like to share";

export const metadata: Metadata = {
  title: "curation",
  description,
  alternates: { canonical: "/curation" },
  // A page's openGraph replaces the layout's wholesale, so restate the base.
  openGraph: {
    siteName: "lorndev",
    type: "website",
    locale: "en_US",
    url: "/curation",
    title: "curation · lorndev",
    description,
  },
};

const withYear = (noun: string, year?: number) =>
  year ? `${noun}, ${year}` : noun;

export default async function Curation() {
  const [series, movies, games, books] = await Promise.all([
    getFavoriteSeries(),
    Promise.all(MOVIES.map(getMovie)),
    getFavoriteGames(),
    getFavoriteBooks(),
  ]);

  const shelves: Shelf[] = [
    {
      id: "tv",
      label: "tv",
      items: series.map((tv) => ({
        key: tv.url,
        title: tv.name,
        meta: withYear("TV series", tv.year),
        href: tv.url,
        image: tv.poster_path,
      })),
    },
    {
      id: "movies",
      label: "movies",
      items: movies.map((movie) => ({
        key: movie.url,
        title: movie.title,
        meta: withYear("Movie", movie.year),
        href: movie.url,
        image: movie.poster_path,
      })),
    },
    {
      id: "games",
      label: "games",
      items: games.map((game) => ({
        key: game.url,
        title: game.name,
        meta: withYear("Game", game.year),
        href: game.url,
        image: game.cover,
      })),
    },
    {
      id: "books",
      label: "books",
      items: books.map((book) => ({
        key: book.url,
        title: book.title,
        meta: book.authors ? `Book by ${book.authors}` : "Book",
        href: book.url,
        image: book.cover,
      })),
    },
    {
      id: "songs",
      label: "songs",
      square: true,
      max: 24,
      songs: LIKED_SONGS.map(packSong),
    },
  ];

  // Three covers per kind for its tile, picked at build. The keys let the reel open on
  // these same three, so they can fly from the tile into it.
  const previews: Record<string, Preview[]> = Object.fromEntries(
    shelves.map((shelf) => [
      shelf.id,
      "songs" in shelf
        ? shuffled(LIKED_SONGS)
            .slice(0, 3)
            .map((song) => ({
              key: song.videoId,
              image: songArt(song.thumbnail, 240),
            }))
        : shuffled(shelf.items)
            .slice(0, 3)
            .map(({ key, image }) => ({ key, image })),
    ]),
  );

  return <CurationTiles shelves={shelves} previews={previews} />;
}
