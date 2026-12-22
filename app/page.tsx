import Home from "./browse";
import { readSearch, type Query } from "./listings";

export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  return <Home initialSearch={readSearch(await searchParams)} />;
}
