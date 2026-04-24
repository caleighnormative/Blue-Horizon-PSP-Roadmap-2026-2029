import { GoogleAnalytics, sendGAEvent } from '@next/third-parties/google';

const AnalyticsLoader = () => {
  if (!process.env.NEXT_PUBLIC_GOOGLE_ANALYTICS_ID) {
    return null;
  }

  return <GoogleAnalytics gaId={process.env.NEXT_PUBLIC_GOOGLE_ANALYTICS_ID} />;
};

function sendAnalyticsEvent(
  name: string,
  payload?: Parameters<typeof sendGAEvent>[2],
) {
  if (!process.env.NEXT_PUBLIC_GOOGLE_ANALYTICS_ID) {
    return;
  }

  sendGAEvent('event', name, payload ?? {});
}

export { AnalyticsLoader, sendAnalyticsEvent };
