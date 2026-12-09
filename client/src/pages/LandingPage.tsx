import { Hero } from '../components/Hero';
import { HowItWorksSection } from '../components/HowItWorksSection';
import { InvestorsSection } from '../components/InvestorsSection';
import { SiteFooter } from '../components/SiteFooter';
import { SiteHeader } from '../components/SiteHeader';

export function LandingPage() {
  return (
    <>
      <SiteHeader />
      <main>
        <Hero />
        <InvestorsSection />
        <HowItWorksSection />
      </main>
      <SiteFooter />
    </>
  );
}
