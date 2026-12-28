import type { Metadata } from 'next';
import { GetAppClient } from '@/components/GetAppClient';

export const metadata: Metadata = {
  title: 'Get the App | My Jamaica News Feed',
  description:
    'Install My Jamaica News Feed on your Android or iPhone home screen in 5 seconds for fast, data-light Jamaican news and government alerts.',
  alternates: { canonical: '/get-app' },
};

export default function GetAppPage() {
  return <GetAppClient />;
}
