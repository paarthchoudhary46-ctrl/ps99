import type {Metadata} from 'next';
import {ToolShell} from '@/components/tools/ToolShell';
import {EggHatchPlanner} from '@/components/tools/EggHatchPlanner';
export const metadata:Metadata={title:'Egg Hatch Planner',description:'Explore recorded base hatch chances for PS99 eggs and calculate the chance of at least one hatch.',alternates:{canonical:'/tools/hatch/'}};
export default function Page(){return <ToolShell title="Egg Hatch Planner" description="Choose an egg and reward, then estimate your chances over multiple hatches."><EggHatchPlanner/></ToolShell>;}
