import { Desk } from './desk';
import { workspace } from './workspace';
export const metadata = { title: 'Dosp' };
export default async function HomePage() {
  return <Desk work={await workspace()} />;
}
