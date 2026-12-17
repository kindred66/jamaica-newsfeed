import type { Metadata } from 'next';
import FeedbackResultsDashboard from '@/components/FeedbackResultsDashboard';

export const metadata: Metadata = {
  title: 'Beta Feedback Results — My Jamaica News Feed',
  robots: { index: false, follow: false },
};

export default function FeedbackResultsPage() {
  return (
    <main className="mx-auto min-h-screen max-w-4xl px-4 py-8 sm:py-12">
      <FeedbackResultsDashboard />
    </main>
  );
}
