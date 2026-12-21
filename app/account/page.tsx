import type {Metadata} from 'next';
import {Container} from '@/components/ui/Container';
import {PageHeader} from '@/components/ui/PageHeader';
import {AccountPanel} from '@/components/account/AccountPanel';
export const metadata:Metadata={title:'My account', description:'Manage your private inventory and wishlist.',robots:{index:false,follow:false}};
export default function AccountPage(){
  return <Container className="py-8 sm:py-12"><PageHeader title="My account" description="Manage your private inventory and wishlist, and estimate the value of the items you manually record."/><div className="mt-8"><AccountPanel/></div></Container>;
}
