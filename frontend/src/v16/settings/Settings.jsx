import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { PageHead, Tabs } from '../leads/parts';
import Company from './Company';
import MyProfile from './MyProfile';
import QuoteTerms from './QuoteTerms';
import TaxRates from './TaxRates';
import Team from './Team';

const TABS = [
  { id: 'team', name: 'Team & roles', page: Team },
  { id: 'company', name: 'Company profile', page: Company },
  { id: 'terms', name: 'Quote terms', page: QuoteTerms },
  { id: 'tax', name: 'Tax rates', page: TaxRates },
  { id: 'me', name: 'My profile', page: MyProfile },
];

export default function Settings() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.find(t => t.id === params.get('tab')) || TABS[0];
  return (
    <div data-testid="v16-settings">
      <PageHead title="Settings" hint="Administration · Blue Diamond Voyage" />
      <Tabs label="Settings" options={TABS} value={tab.id} onChange={id => setParams(id === 'team' ? {} : { tab: id }, { replace: true })} />
      <div className="v16-visa"><tab.page /></div>
    </div>
  );
}
