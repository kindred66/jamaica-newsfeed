import type { Metadata } from 'next';
import { GetAppClient } from '@/components/GetAppClient';

export const metadata: Metadata = {
  title: 'Get the App | My Jamaica News Feed',
  description: 'Install My Jamaica News Feed — News From Yaad on your phone home screen.',
  alternates: { canonical: '/get-app' },
};

export default function GetAppPage() {
  return <GetAppClient />;
}
