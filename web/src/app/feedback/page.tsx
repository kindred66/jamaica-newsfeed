import type { Metadata } from 'next';
import BetaFeedbackForm from '@/components/BetaFeedbackForm';

export const metadata: Metadata = {
  title: 'Beta Feedback — My Jamaica News Feed',
  description: 'Share quick beta testing feedback for My Jamaica News Feed.',
};

export default function FeedbackPage() {
  return (
    <main className="mx-auto min-h-screen max-w-2xl px-4 py-8 sm:py-12">
      <BetaFeedbackForm />
    </main>
  );
}
