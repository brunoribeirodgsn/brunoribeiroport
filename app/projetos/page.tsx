import { getPortfolioContent } from "../../lib/content";
import { ProjectsPage } from "../../components/ProjectsPage";

export const dynamic = "force-dynamic";
export default async function Page() { return <ProjectsPage content={await getPortfolioContent()} />; }
