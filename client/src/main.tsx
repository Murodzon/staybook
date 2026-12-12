import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router';
import { BookingPage } from './pages/BookingPage';
import { BookingsPage } from './pages/BookingsPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { Layout } from './components/Layout';
import { RequireAuth } from './components/RequireAuth';
import { PreferencesProvider } from './lib/preferences';
import { FavoritesPage } from './pages/FavoritesPage';
import { HotelPage } from './pages/HotelPage';
import { ManageBookingsPage } from './pages/manage/ManageBookingsPage';
import { ManageHotelPage } from './pages/manage/ManageHotelPage';
import { ManageHotelsPage } from './pages/manage/ManageHotelsPage';
import { ManageRoomPage } from './pages/manage/ManageRoomPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ProfilePage } from './pages/ProfilePage';
import { ResultsPage } from './pages/ResultsPage';
import { SearchPage } from './pages/SearchPage';
import { SignInPage } from './pages/SignInPage';
import { SignUpPage } from './pages/SignUpPage';
import '@fontsource-variable/manrope';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PreferencesProvider>
      {/* Без переходов React: иначе после выхода защищённая страница успевает отправить на вход. */}
      <BrowserRouter useTransitions={false}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<SearchPage />} />
          <Route path="hotels" element={<ResultsPage />} />
          <Route path="hotels/:hotelId" element={<HotelPage />} />
          <Route path="signin" element={<SignInPage />} />
          <Route path="signup" element={<SignUpPage />} />
          <Route element={<RequireAuth />}>
            <Route path="profile" element={<ProfilePage />} />
          </Route>
          <Route element={<RequireAuth role="guest" />}>
            <Route path="checkout" element={<CheckoutPage />} />
            <Route path="bookings" element={<BookingsPage />} />
            <Route path="favorites" element={<FavoritesPage />} />
            <Route path="bookings/:bookingId" element={<BookingPage />} />
          </Route>
          <Route path="manage" element={<RequireAuth role="manager" />}>
            <Route index element={<ManageHotelsPage />} />
            <Route path="hotels/new" element={<ManageHotelPage />} />
            <Route path="hotels/:hotelId" element={<ManageHotelPage />} />
            <Route path="hotels/:hotelId/bookings" element={<ManageBookingsPage />} />
            <Route path="rooms/:roomId" element={<ManageRoomPage />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
    </PreferencesProvider>
  </StrictMode>,
);
