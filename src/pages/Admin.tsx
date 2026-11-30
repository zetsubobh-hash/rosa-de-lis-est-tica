import { useEffect, useState, lazy, Suspense, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Shield, BarChart3, CalendarCheck, CreditCard, LogOut, Home, Palette, DollarSign, Menu, X, Users, Briefcase, Handshake, Eye, MessageCircle, Layers, History, Smartphone, Settings, ShoppingBag, Search, FileText, Bug, Gift, Megaphone, UserCheck, Wallet, FileUp, Activity, Ticket, Bell } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useUserRole } from "@/hooks/useUserRole";
import { supabase } from "@/integrations/supabase/client";
import { useBrandingLogos } from "@/hooks/useBrandingLogos";
import AdminDashboard from "@/components/admin/AdminDashboard";
import AdminAgenda from "@/components/admin/AdminAgenda";
import AdminPaymentSettings from "@/components/admin/AdminPaymentSettings";
import AdminBranding from "@/components/admin/AdminBranding";
import AdminPricing from "@/components/admin/AdminPricing";
import AdminUsers from "@/components/admin/AdminUsers";
import AdminServices from "@/components/admin/AdminServices";
import AdminPartners from "@/components/admin/AdminPartners";
import AdminPartnerView from "@/components/admin/AdminPartnerView";
import AdminWhatsApp from "@/components/admin/AdminWhatsApp";
import AdminClientPlans from "@/components/admin/AdminClientPlans";
import AdminHistory from "@/components/admin/AdminHistory";
import AdminInstallApp from "@/components/admin/AdminInstallApp";
import AdminSiteSettings from "@/components/admin/AdminSiteSettings";
import AdminThemeEditor from "@/components/admin/AdminThemeEditor";
import AdminCounterSales from "@/components/admin/AdminCounterSales";
import AdminSEO from "@/components/admin/AdminSEO";
import AdminAuditLog from "@/components/admin/AdminAuditLog";
import AdminDebugMonitor from "@/components/admin/AdminDebugMonitor";
import AdminWelcomeRoulette from "@/components/admin/AdminWelcomeRoulette";
import AdminPromoBroadcast from "@/components/admin/AdminPromoBroadcast";
import AdminClients from "@/components/admin/AdminClients";
import AdminCashRegister from "@/components/admin/AdminCashRegister";
import AdminClientImportExport from "@/components/admin/AdminClientImportExport";
import AdminSystemHealth from "@/components/admin/AdminSystemHealth";
import AdminRouletteTickets from "@/components/admin/AdminRouletteTickets";
import AdminClientView from "@/components/admin/AdminClientView";
import AdminRouletteClients from "@/components/admin/AdminRouletteClients";
import PasswordGate from "@/components/admin/PasswordGate";
import MasterPasswordChange from "@/components/admin/MasterPasswordChange";
const AdminEvolutionConversations = lazy(() => import("@/components/admin/AdminEvolutionConversations"));
const AdminInternalNotices = lazy(() => import("@/components/admin/AdminInternalNotices"));

type Tab = "dashboard" | "agenda" | "cash" | "counter-sales" | "clients" | "services" | "pricing" | "payments" | "branding" | "users" | "partners" | "partner-view" | "client-view" | "whatsapp" | "client-plans" | "history" | "install-app" | "site-settings" | "audit-log" | "debug-monitor" | "welcome-roulette" | "roulette-prizes" | "roulette-tickets" | "roulette-clients" | "promo-broadcast" | "import-export" | "system-health" | "whatsapp-conversations" | "internal-notices";

const MASTER_ADMIN_ID = "4649913b-f48b-470e-b407-251803756157";

const Admin = ({ previewMode = false }: { previewMode?: boolean }) => {
  const { user, signOut } = useAuth();
  const { logoWhite: logo } = useBrandingLogos();
  const { isAdmin, loading: roleLoading } = useUserRole();
  const navigate = useNavigate();

  const [searchParams, setSearchParams] = useSearchParams();
  const validTabs = ["dashboard","agenda","cash","counter-sales","clients","services","pricing","payments","branding","users","partners","partner-view","client-view","whatsapp","client-plans","history","install-app","site-settings","audit-log","debug-monitor","welcome-roulette","roulette-prizes","roulette-tickets","roulette-clients","promo-broadcast","import-export","system-health","whatsapp-conversations","internal-notices"];
  const [activeTab, setActiveTab] = useState<Tab>(() => {
    if (previewMode) return "dashboard";
    const tabParam = searchParams.get("tab");
    if (tabParam && validTabs.includes(tabParam)) {
      return tabParam as Tab;
    }
    // Keep the admin on the last tab they chose (survives reloads/returning to the app)
    try {
      const saved = localStorage.getItem("admin_active_tab");
      if (saved && validTabs.includes(saved)) return saved as Tab;
    } catch { /* ignore */ }
    return "dashboard";
  });
  useEffect(() => {
    if (previewMode) return;
    try { localStorage.setItem("admin_active_tab", activeTab); } catch { /* ignore */ }
    // Keep the current tab in the address so reloads stay on it
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.get("tab") !== activeTab) {
        url.searchParams.set("tab", activeTab);
        window.history.replaceState(window.history.state, "", url.toString());
      }
    } catch { /* ignore */ }
  }, [activeTab, previewMode]);
  const [settingsMap, setSettingsMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [adminName, setAdminName] = useState<string | null>(null);
  const [adminAvatar, setAdminAvatar] = useState<string | null>(null);
  const [partnersUnlocked, setPartnersUnlocked] = useState(false);
  const [usersUnlocked, setUsersUnlocked] = useState(false);
  const [cashUnlocked, setCashUnlocked] = useState(false);

  // Sync tab from URL params (e.g. when navigating from Header "Parceiro" button)
  useEffect(() => {
    if (previewMode) return;
    const tabParam = searchParams.get("tab");
    if (tabParam && tabParam !== activeTab && validTabs.includes(tabParam)) {
      setActiveTab(tabParam as Tab);
    }
  }, [searchParams]);

  useEffect(() => {
    if (previewMode) return;
    const onOpen = (e: Event) => {
      const tab = (e as CustomEvent).detail;
      if (validTabs.includes(tab)) setActiveTab(tab as Tab);
    };
    window.addEventListener("admin-open-tab", onOpen);
    return () => window.removeEventListener("admin-open-tab", onOpen);
  }, []);

  const handleTabChange = (tab: Tab) => {
    if (tab !== activeTab) {
      setPartnersUnlocked(false);
      setUsersUnlocked(false);
      setCashUnlocked(false);
      // Audit log navigation
      if (!previewMode) import("@/lib/auditLog").then(({ logAudit }) => {
        logAudit({ action: "navigate_tab", details: { tab } });
      }).catch(() => {});
    }
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  useEffect(() => {
    if (!previewMode && !roleLoading && (!user || !isAdmin)) {
      navigate("/", { replace: true });
    }
  }, [user, isAdmin, roleLoading, navigate]);

  useEffect(() => {
    const fetchSettings = async () => {
      if (!user) return;
      const [settingsRes, profileRes] = await Promise.all([
        supabase.from("payment_settings").select("key, value"),
        supabase.from("profiles").select("full_name, avatar_url").eq("user_id", user.id).maybeSingle(),
      ]);
      if (settingsRes.data) {
        const map: Record<string, string> = {};
        settingsRes.data.forEach((row: any) => { map[row.key] = row.value; });
        setSettingsMap(map);
      }
      if (profileRes.data) {
        setAdminName(profileRes.data.full_name);
        setAdminAvatar(profileRes.data.avatar_url || null);
      }
      setLoading(false);
    };
    if (isAdmin) fetchSettings();
  }, [isAdmin]);

  if (roleLoading || loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!isAdmin) return null;

  const tabs: { key: Tab; label: string; icon: typeof BarChart3 }[] = [
    { key: "dashboard", label: "Dashboard", icon: BarChart3 },
    { key: "agenda", label: "Agenda", icon: CalendarCheck },
    { key: "cash", label: "Caixa", icon: Wallet },
    { key: "clients", label: "Clientes", icon: UserCheck },
    { key: "counter-sales", label: "Venda Balcão", icon: ShoppingBag },
    { key: "import-export", label: "Importar / Exportar", icon: FileUp },
    { key: "services", label: "Serviços", icon: Briefcase },
    { key: "pricing", label: "Preços", icon: DollarSign },
    { key: "payments", label: "Pagamento", icon: CreditCard },
    { key: "branding", label: "Identidade Visual", icon: Palette },
    { key: "partners", label: "Parceiros", icon: Handshake },
    { key: "partner-view", label: "Visão Parceiro", icon: Eye },
    { key: "client-view", label: "Visão Cliente", icon: Eye },
    { key: "client-plans", label: "Planos Clientes", icon: Layers },
    { key: "welcome-roulette", label: "Roleta Boas-Vindas", icon: Gift },
    { key: "roulette-tickets", label: "Tickets Roleta", icon: Ticket },
    { key: "roulette-prizes", label: "Prêmios da Roleta", icon: Gift },
    { key: "roulette-clients", label: "Clientes da Roleta", icon: Users },
    { key: "promo-broadcast", label: "Promoções WhatsApp", icon: Megaphone },
    { key: "history", label: "Finalizados", icon: History },
    { key: "whatsapp", label: "WhatsApp", icon: MessageCircle },
    { key: "users", label: "Usuários", icon: Users },
    { key: "install-app", label: "Instalar App", icon: Smartphone },
    { key: "site-settings", label: "Configurações", icon: Settings },
    { key: "system-health", label: "Saúde do Sistema", icon: Activity },
    ...(user?.id === MASTER_ADMIN_ID ? [
      { key: "internal-notices" as Tab, label: "Avisos internos", icon: Bell },
      { key: "whatsapp-conversations" as Tab, label: "Conversas WhatsApp", icon: MessageCircle },
      { key: "audit-log" as Tab, label: "Auditoria", icon: FileText },
      { key: "debug-monitor" as Tab, label: "Debug Monitor", icon: Bug },
    ] : []),
  ];

  return (
    <div className={`min-h-screen bg-background md:flex ${previewMode ? "pt-12" : ""}`}>
      {/* Mobile top bar */}
      <div className={`md:hidden fixed ${previewMode ? "top-12" : "top-0"} left-0 right-0 z-50 bg-gradient-to-r from-primary to-[hsl(var(--pink-dark))] px-4 py-3 flex items-center justify-between`}>
        <div className="flex items-center gap-3">
          <img src={logo} alt="Rosa de Lis" className="h-8 w-auto" />
          {adminName && (
            <span className="font-body text-xs text-primary-foreground font-semibold truncate max-w-[140px]">{adminName}</span>
          )}
        </div>
        <button
          aria-label={mobileMenuOpen ? "Fechar menu" : "Abrir menu"}
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="w-10 h-10 flex items-center justify-center rounded-xl bg-primary-foreground/10 text-primary-foreground"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile menu overlay */}
      {mobileMenuOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="md:hidden fixed inset-0 z-40 bg-black/50 backdrop-blur-sm"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Mobile slide-out menu */}
      <motion.aside
        initial={false}
        animate={{ x: mobileMenuOpen ? 0 : -280 }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
        className={`md:hidden fixed ${previewMode ? "top-12 h-[calc(100dvh-3rem)]" : "top-0 h-full"} left-0 w-[280px] bg-gradient-to-b from-primary via-primary to-[hsl(var(--pink-dark))] flex flex-col z-50 pt-16`}
      >
        <nav className="flex-1 px-3 pt-4 space-y-1 overflow-y-auto">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => handleTabChange(tab.key)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-body text-sm font-medium transition-all duration-200 ${
                activeTab === tab.key
                  ? "bg-primary-foreground/20 text-primary-foreground shadow-sm"
                  : "text-primary-foreground/60 hover:text-primary-foreground hover:bg-primary-foreground/10"
              }`}
            >
              <tab.icon className="w-5 h-5" />
              {tab.label}
            </button>
          ))}
        </nav>
        <div className="px-3 pb-6 space-y-1" {...(previewMode ? { inert: "" } : {})}>
          <MasterPasswordChange className="w-full justify-start text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground" />
          <button
            onClick={() => navigate("/")}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl font-body text-sm font-medium text-primary-foreground/60 hover:text-primary-foreground hover:bg-primary-foreground/10 transition-all duration-200"
          >
            <Home className="w-5 h-5" />
            Voltar ao Site
          </button>
          <button
            onClick={signOut}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl font-body text-sm font-medium text-primary-foreground/60 hover:text-primary-foreground hover:bg-primary-foreground/10 transition-all duration-200"
          >
            <LogOut className="w-5 h-5" />
            Sair
          </button>
        </div>
      </motion.aside>

      {/* Desktop Sidebar */}
      <aside className={`hidden md:flex fixed ${previewMode ? "top-12 h-[calc(100dvh-3rem)]" : "top-0 h-full"} left-0 w-64 bg-gradient-to-b from-primary via-primary to-[hsl(var(--pink-dark))] flex-col z-50`}>
        <div className="px-6 py-6 flex items-center gap-3">
          <img src={logo} alt="Rosa de Lis" className="h-10 w-auto" />
        </div>
        {adminName && (
          <div className="px-6 mb-3 flex items-center gap-2.5">
            {adminAvatar ? (
              <img src={adminAvatar} alt={adminName} className="w-8 h-8 rounded-full object-cover border-2 border-primary-foreground/20" />
            ) : (
              <div className="w-8 h-8 rounded-full bg-primary-foreground/20 flex items-center justify-center text-primary-foreground font-heading text-xs font-bold">
                {adminName.split(" ").slice(0, 2).map(n => n[0]).join("").toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="font-body text-xs text-primary-foreground font-semibold truncate">{adminName}</p>
              <p className="font-body text-[10px] text-primary-foreground/50 uppercase tracking-wider">Administrador</p>
            </div>
          </div>
        )}
        <div className="px-6 mb-6">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-primary-foreground/10 border border-primary-foreground/10">
            <Shield className="w-4 h-4 text-primary-foreground/70" />
            <span className="font-body text-xs text-primary-foreground/70 uppercase tracking-widest font-semibold">Painel Admin</span>
          </div>
        </div>
        <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => handleTabChange(tab.key)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-body text-sm font-medium transition-all duration-200 ${
                activeTab === tab.key
                  ? "bg-primary-foreground/20 text-primary-foreground shadow-sm"
                  : "text-primary-foreground/60 hover:text-primary-foreground hover:bg-primary-foreground/10"
              }`}
            >
              <tab.icon className="w-5 h-5" />
              {tab.label}
            </button>
          ))}
        </nav>
        <div className="px-3 pb-6 space-y-1" {...(previewMode ? { inert: "" } : {})}>
          <MasterPasswordChange className="w-full justify-start text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground" />
          <button
            onClick={() => navigate("/")}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl font-body text-sm font-medium text-primary-foreground/60 hover:text-primary-foreground hover:bg-primary-foreground/10 transition-all duration-200"
          >
            <Home className="w-5 h-5" />
            Voltar ao Site
          </button>
          <button
            onClick={signOut}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl font-body text-sm font-medium text-primary-foreground/60 hover:text-primary-foreground hover:bg-primary-foreground/10 transition-all duration-200"
          >
            <LogOut className="w-5 h-5" />
            Sair
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 min-w-0 md:ml-64 md:w-[calc(100%-16rem)] pt-14 md:pt-0">
        <div className={`sticky ${previewMode ? "top-[6.5rem] md:top-12" : "top-14 md:top-0"} z-30 bg-background/80 backdrop-blur-md border-b border-border px-4 md:px-8 py-4`}>
          <motion.h1
            key={activeTab}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            className="font-heading text-lg md:text-xl font-bold text-foreground"
          >
            {tabs.find((t) => t.key === activeTab)?.label}
          </motion.h1>
        </div>

        <div className="p-4 md:p-8" {...(previewMode ? { inert: "" } : {})}>
          {activeTab === "dashboard" && <AdminDashboard />}
          {activeTab === "agenda" && <AdminAgenda />}
          {activeTab === "cash" && (
            <PasswordGate unlocked={cashUnlocked} onUnlock={() => setCashUnlocked(true)} description="Digite sua senha de administrador para acessar o caixa e relatórios financeiros.">
              <AdminCashRegister />
            </PasswordGate>
          )}
          {activeTab === "clients" && <AdminClients />}
          {activeTab === "import-export" && <AdminClientImportExport />}
          {activeTab === "counter-sales" && <AdminCounterSales />}
          {activeTab === "services" && <AdminServices />}
          {activeTab === "pricing" && <AdminPricing />}
          {activeTab === "payments" && <AdminPaymentSettings initialSettings={settingsMap} />}
          {activeTab === "branding" && <AdminBranding />}
          {activeTab === "partners" && (
            <PasswordGate unlocked={partnersUnlocked} onUnlock={() => setPartnersUnlocked(true)}>
              <AdminPartners />
            </PasswordGate>
          )}
          {activeTab === "partner-view" && <AdminPartnerView />}
          {activeTab === "client-view" && <AdminClientView />}
          {activeTab === "whatsapp" && <AdminWhatsApp />}
          {activeTab === "whatsapp-conversations" && (user?.id === MASTER_ADMIN_ID ? <Suspense fallback={<p role="status">Carregando conversas…</p>}><AdminEvolutionConversations /></Suspense> : <p role="alert" className="text-destructive">Área exclusiva do administrador Walliston.</p>)}
          {activeTab === "internal-notices" && (user?.id === MASTER_ADMIN_ID ? <Suspense fallback={<p role="status">Carregando avisos…</p>}><AdminInternalNotices /></Suspense> : <p role="alert" className="text-destructive">Área exclusiva do administrador master.</p>)}
          {activeTab === "client-plans" && <AdminClientPlans />}
          {activeTab === "welcome-roulette" && <AdminWelcomeRoulette />}
          {activeTab === "roulette-prizes" && <AdminWelcomeRoulette prizesOnly />}
          {activeTab === "roulette-tickets" && <AdminRouletteTickets />}
          {activeTab === "roulette-clients" && <AdminRouletteClients />}
          {activeTab === "history" && <AdminHistory />}
          {activeTab === "promo-broadcast" && <AdminPromoBroadcast />}
          {activeTab === "users" && (
            <PasswordGate unlocked={usersUnlocked} onUnlock={() => setUsersUnlocked(true)} description="Digite sua senha para acessar o gerenciamento de usuários.">
              <AdminUsers />
            </PasswordGate>
          )}
          {activeTab === "install-app" && <AdminInstallApp />}
          {activeTab === "system-health" && <AdminSystemHealth />}
          {activeTab === "audit-log" && user?.id === MASTER_ADMIN_ID && <AdminAuditLog />}
          {activeTab === "debug-monitor" && user?.id === MASTER_ADMIN_ID && <AdminDebugMonitor />}
          {activeTab === "site-settings" && (
            <Tabs defaultValue="negocio" className="space-y-6">
              <TabsList className="w-full justify-start flex-wrap h-auto gap-1 p-1">
                <TabsTrigger value="negocio" className="gap-2">
                  <Settings className="w-4 h-4" />
                  Negócio
                </TabsTrigger>
                <TabsTrigger value="seo" className="gap-2">
                  <Search className="w-4 h-4" />
                  SEO
                </TabsTrigger>
                <TabsTrigger value="tema" className="gap-2">
                  <Palette className="w-4 h-4" />
                  Tema
                </TabsTrigger>
              </TabsList>
              <TabsContent value="negocio">
                <AdminSiteSettings />
              </TabsContent>
              <TabsContent value="seo">
                <AdminSEO />
              </TabsContent>
              <TabsContent value="tema">
                <AdminThemeEditor />
              </TabsContent>
            </Tabs>
          )}
        </div>
      </main>
    </div>
  );
};

export default Admin;
