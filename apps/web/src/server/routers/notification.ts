import { router, protectedProcedure } from '~/server/trpc';
import courier from '~/server/lib/courier';

export const notificationRouter = router({
  getAuthToken: protectedProcedure.query(async ({ ctx }) => {
    if (!courier) {
      throw new Error('Courier is not configured');
    }

    // Generate JWT token via Courier's REST API
    const response = await fetch('https://api.courier.com/auth/issue-token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.COURIER_AUTH_TOKEN}`,
      },
      body: JSON.stringify({
        scope: `user_id:${ctx.auth.userId} inbox:read:messages inbox:write:events`,
        expires_in: '7d',
      }),
    });

    const { token } = await response.json();
    return { token };
  }),
});
