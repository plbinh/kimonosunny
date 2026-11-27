import { createBookingService, type BookingService } from "./service";
import { createBookingStore } from "./store";

export { toPublicBooking } from "./service";

const globalForBooking = globalThis as typeof globalThis & { __kimonoBookingService?: BookingService };

export const bookingService = (globalForBooking.__kimonoBookingService ??= createBookingService(createBookingStore()));
