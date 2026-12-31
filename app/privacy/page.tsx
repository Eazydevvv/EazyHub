import {Policy} from "@/app/_policies/view";
import {policies} from "@/app/_policies/content";
export const metadata={title:policies.privacy.title+" | EazyHub",description:policies.privacy.intro};
export default function Page(){return <Policy id="privacy"/>}
