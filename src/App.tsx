import { lazy, Suspense, type ComponentType } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import UnassignedPartnerAlert from "@/components/admin/UnassignedPartnerAlert";
import LisAssistant from "@/components/LisAssistant";
import { AuthProvider } from "@/contexts/AuthContext";
import { CartProvider } from "@/contexts/CartContext";
import { usePageTracking } from "@/hooks/usePageTracking";
import { useBranding } from "@/hooks/useBranding";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useSEO } from "@/hooks/useSEO";
import { useErrorMonitor } from "@/hooks/useErrorMonitor";
import CookieConsent from "@/components/CookieConsent";
import AppAccessGate from "@/components/AppAccessGate";
import InternalNoticeListener from "@/components/InternalNoticeListener";

const CHUNK_RELOAD_KEY = "chunk_reload_ts";
const CHUNK_RELOAD_WINDOW_MS = 15_000;

// Retry dynamic imports — reloads page once per short window when chunk is missing (post-deploy cache issue)
const lazyRetry = (factory: () => Promise<{ default: ComponentType<any> }>) =>
  lazy(() =>
    factory()
      .then((module) => {
        sessionStorage.removeItem(CHUNK_RELOAD_KEY);
        return module;
      })
      .catch((err) => {
        const lastReload = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) || "0");
        const canReloadAgain =
          Number.isNaN(lastReload) || Date.now() - lastReload > CHUNK_RELOAD_WINDOW_MS;

        if (canReloadAgain) {
          sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
          const url = new URL(window.location.href);
          url.searchParams.set("reload", Date.now().toString());
          window.location.replace(url.toString());
          return new Promise(() => {}); // never resolves, page is reloading
        }

        sessionStorage.removeItem(CHUNK_RELOAD_KEY);
        throw err;
      })
  );

const Index = lazyRetry(() => import("./pages/Index"));
const ServiceDetail = lazyRetry(() => import("./pages/ServiceDetail"));
const Agendar = lazyRetry(() => import("./pages/Agendar"));
const Checkout = lazyRetry(() => import("./pages/Checkout"));
const MeusAgendamentos = lazyRetry(() => import("./pages/MeusAgendamentos"));
const MeuPerfil = lazyRetry(() => import("./pages/MeuPerfil"));
const Admin = lazyRetry(() => import("./pages/Admin"));
const PartnerDashboard = lazyRetry(() => import("./pages/PartnerDashboard"));
const PoliticaPrivacidade = lazyRetry(() => import("./pages/PoliticaPrivacidade"));
const Instalar = lazyRetry(() => import("./pages/Instalar"));
const Cancelar = lazyRetry(() => import("./pages/Cancelar"));
const RoletaPremio = lazyRetry(() => import("./pages/RoletaPremio"));
const NotFound = lazyRetry(() => import("./pages/NotFound"));

const PageLoader = () => (
  <div className="min-h-screen flex items-center justify-center bg-background">
    <div className="w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin" />
  </div>
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 3,
      retryDelay: (n) => Math.min(1000 * 2 ** n, 8000),
      refetchOnReconnect: true,
      staleTime: 30_000,
    },
  },
});

const AppInit = ({ children }: { children: React.ReactNode }) => {
  usePageTracking();
  useBranding();
  useThemeColors();
  useSEO();
  useErrorMonitor();
  return <>{children}</>;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <CartProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AppInit>
            <AppAccessGate>
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="/" element={<Index />} />
                <Route path="/servico/:slug" element={<ServiceDetail />} />
                <Route path="/agendar/:slug" element={<Agendar />} />
                <Route path="/checkout" element={<Checkout />} />
                <Route path="/meus-agendamentos" element={<MeusAgendamentos />} />
                <Route path="/meu-perfil" element={<MeuPerfil />} />
                <Route path="/admin" element={<Admin />} />
                <Route path="/parceiro" element={<PartnerDashboard />} />
                <Route path="/politica-de-privacidade" element={<PoliticaPrivacidade />} />
                <Route path="/instalar" element={<Instalar />} />
                <Route path="/cancelar" element={<Cancelar />} />
                <Route path="/roleta-premio" element={<RoletaPremio />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
            <CookieConsent />
            <UnassignedPartnerAlert />
            <LisAssistant />
            <InternalNoticeListener />
            </AppAccessGate>
          </AppInit>
        </BrowserRouter>
      </TooltipProvider>
      </CartProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
