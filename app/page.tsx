import { getPortfolioContent } from "../lib/content";
import { PortfolioSite } from "../components/PortfolioSite";

export const dynamic = "force-dynamic";

export default async function Home() {
  return <PortfolioSite content={await getPortfolioContent()} />;
}
