import React, { useEffect } from 'react';
import { Route, Switch, Router as WouterRouter, Redirect } from 'wouter';
import { AuthProvider } from '@/contexts/AuthContext';
import { AppProvider } from '@/contexts/AppContext';
import { Shell } from '@/components/layout/Shell';
import { setBaseUrl, setAuthTokenGetter } from '@workspace/api-client-react/custom-fetch';

// Initialize API client configuration synchronously before any component renders or queries fire
const apiBase =
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_API_URL ||
  null;
if (apiBase) {
  setBaseUrl(apiBase);
}
setAuthTokenGetter(() => localStorage.getItem('motohippi_token'));

// Pages
import Landing from '@/pages/Landing';
import Login from '@/pages/Login';
import Signup from '@/pages/Signup';
import VerifyEmail from '@/pages/VerifyEmail';
import ForgotPassword from '@/pages/ForgotPassword';
import ChooseUsername from '@/pages/ChooseUsername';
import Onboarding from '@/pages/Onboarding';
import Home from '@/pages/Home';
import Discover from '@/pages/Discover';
import Feed from '@/pages/Feed';
import PostDetail from '@/pages/PostDetail';

import Marketplace from '@/pages/Marketplace';
import Insurance from '@/pages/Insurance';
import Messages from '@/pages/Messages';
import Profile from '@/pages/Profile';
import CartPage from '@/pages/Cart';
import InsuranceOptionsAdmin from '@/pages/admin/InsuranceOptions';

import Terms from '@/pages/Terms';
import PrivacyPolicy from '@/pages/PrivacyPolicy';
import RefundPolicy from '@/pages/RefundPolicy';
import ShippingPolicy from '@/pages/ShippingPolicy';
import Plans from '@/pages/Plans';
import PaymentStatus from '@/pages/PaymentStatus';

import NotFound from '@/pages/not-found';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { QueryClientProvider, QueryClient } from '@tanstack/react-query';

import { UnreadCountProvider } from '@/hooks/useUnreadCount';

const queryClient = new QueryClient();

function Router() {
  return (
    <Shell>
      <Switch>
        <Route path="/" component={Landing} />
        <Route path="/login" component={Login} />
        <Route path="/signup" component={Signup} />
        <Route path="/choose-username" component={ChooseUsername} />
        <Route path="/verify-email" component={VerifyEmail} />
        <Route path="/forgot-password" component={ForgotPassword} />
        <Route path="/onboarding" component={Onboarding} />

        {/* Membership Plans & Payment Routes */}
        <Route path="/plans" component={Plans} />
        <Route path="/pricing" component={Plans} />
        <Route path="/payment-status" component={PaymentStatus} />

        {/* Legal & Policy Routes */}
        <Route path="/T&C" component={Terms} />
        <Route path="/T%26C" component={Terms} />
        <Route path="/terms" component={Terms} />
        <Route path="/terms-and-conditions" component={Terms} />
        <Route path="/tnc" component={Terms} />

        <Route path="/privacy_policy" component={PrivacyPolicy} />
        <Route path="/privacy" component={PrivacyPolicy} />
        <Route path="/privacy-policy" component={PrivacyPolicy} />

        <Route path="/refund_policy" component={RefundPolicy} />
        <Route path="/refund-policy" component={RefundPolicy} />
        <Route path="/refund-and-cancellation" component={RefundPolicy} />

        <Route path="/return_policy" component={RefundPolicy} />
        <Route path="/return-policy" component={RefundPolicy} />

        <Route path="/shipping_policy" component={ShippingPolicy} />
        <Route path="/shipping-policy" component={ShippingPolicy} />
        <Route path="/shipping" component={ShippingPolicy} />

        {/* Protected Routes */}
        <Route path="/home" component={Home} />
        <Route path="/discover" component={Discover} />
        <Route path="/groups">{() => <Redirect to="/messages" />}</Route>
        <Route path="/feed" component={Feed} />
        <Route path="/feed/:postId" component={PostDetail} />
        <Route path="/post/:postId" component={PostDetail} />
        <Route path="/marketplace" component={Marketplace} />
        <Route path="/insurance" component={Insurance} />
        <Route path="/messages" component={Messages} />
        <Route path="/search" component={Discover} />
        <Route path="/cart" component={CartPage} />
        <Route path="/profile" component={Profile} />

        {/* Admin (the page itself checks the role; the API enforces it) */}
        <Route path="/admin/insurance" component={InsuranceOptionsAdmin} />
        <Route path="/admin">{() => <Redirect to="/admin/insurance" />}</Route>

        <Route component={NotFound} />
      </Switch>
    </Shell>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AppProvider>
          <AuthProvider>
            <UnreadCountProvider>
              <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
                <Router />
              </WouterRouter>
            </UnreadCountProvider>
          </AuthProvider>
        </AppProvider>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;