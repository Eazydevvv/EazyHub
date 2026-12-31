import {Policy} from "@/app/_policies/view";
import {policies} from "@/app/_policies/content";
export const metadata={title:policies.terms.title+" | EazyHub",description:policies.terms.intro};
export default function Page(){return <Policy id="terms"/>}
