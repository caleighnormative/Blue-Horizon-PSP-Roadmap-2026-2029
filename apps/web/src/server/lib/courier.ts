import CourierClient from '@trycourier/courier';

const courier = process.env.COURIER_AUTH_TOKEN
  ? new CourierClient({
      apiKey: process.env.COURIER_AUTH_TOKEN,
    })
  : null;

export default courier;
