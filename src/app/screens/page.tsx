"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { motion } from "framer-motion";
import { AppFooter, AppHeader } from "@/components/AppHeader";
import { useAppState } from "@/components/AppProviders";
import { FloatingDock } from "@/components/FloatingDock";
import { PrivacyLockSettings } from "@/components/LockGate";
import { RecordEntryDialog } from "@/components/RecordEntryDialog";
import { AccountsScreen, BudgetsScreen, CurrenciesScreen, GoalsScreen, InvestmentsLoansScreen, PaymentsScreen, StatisticsScreen } from "@/components/screens/FinanceScreens";
import { AboutScreen, BackupScreen, MenuScreen, PrivacyScreen, ProfileScreen, QuickLinksSettingsScreen, SettingsWorkbench } from "@/components/screens/SettingsScreens";
import { CategoriesScreen, DebtsScreen, ImportsExportsScreen, LoyaltyCardsScreen, PreferencesTogglesScreen, ShoppingListsScreen, SimpleCollectionScreen, WarrantiesScreen } from "@/components/screens/ToolsScreens";

function routeTitle(route: string): { title: string; backHref: string; backLabel: string } {
  const id = Number(route);
  if (route === "quick-links") return { title: "Home quick links", backHref: "#1", backLabel: "Settings" };
  if (id === 1) return { title: "Settings", backHref: "#menu", backLabel: "Menu" };
  if (id === 2) return { title: "User profile", backHref: "#1", backLabel: "Settings" };
  if (id === 3 || id === 4 || id === 29 || (id >= 34 && id <= 38) || id === 169 || id === 171) return { title: id === 171 ? "Account detail" : "Accounts", backHref: id === 171 ? "#3" : "#menu", backLabel: id === 171 ? "Accounts" : "Menu" };
  if (id >= 5 && id <= 26) return { title: "Categories", backHref: "#1", backLabel: "Settings" };
  if (id >= 27 && id <= 28 || id === 39) return { title: "Labels", backHref: "#1", backLabel: "Settings" };
  if ((id >= 30 && id <= 33) || id === 192) return { title: "Investments & loans", backHref: "#menu", backLabel: "Menu" };
  if (id >= 40 && id <= 44) return { title: "Templates", backHref: "#1", backLabel: "Settings" };
  if (id === 45 || id === 46) return { title: "Filters", backHref: "#1", backLabel: "Settings" };
  if (id >= 47 && id <= 55) return { title: "Automatic rules", backHref: "#1", backLabel: "Settings" };
  if (id === 56 || id === 57 || id === 70 || id === 71) return { title: id >= 70 ? "Currency rates" : "Currencies", backHref: id >= 70 ? "#menu" : "#1", backLabel: id >= 70 ? "Menu" : "Settings" };
  if (id === 58 || id === 167) return { title: "Notifications", backHref: "#1", backLabel: "Settings" };
  if (id === 59) return { title: "Security", backHref: "#1", backLabel: "Settings" };
  if (id === 60) return { title: "Advanced settings", backHref: "#1", backLabel: "Settings" };
  if (id === 61) return { title: "Personal data & privacy", backHref: "#1", backLabel: "Settings" };
  if (id === 67) return { title: "Exports", backHref: "#menu", backLabel: "Menu" };
  if (id === 68) return { title: "Imports", backHref: "#menu", backLabel: "Menu" };
  if (id >= 72 && id <= 75) return { title: "Loyalty cards", backHref: "#menu", backLabel: "Menu" };
  if (id === 76 || id === 77) return { title: "Warranties", backHref: "#menu", backLabel: "Menu" };
  if (id >= 78 && id <= 84) return { title: "Shopping lists", backHref: "#menu", backLabel: "Menu" };
  if (id >= 85 && id <= 95) return { title: "Goals", backHref: "#menu", backLabel: "Menu" };
  if (id >= 96 && id <= 113) return { title: "Debts", backHref: "#menu", backLabel: "Menu" };
  if (id >= 114 && id <= 117) return { title: "Budgets", backHref: "#menu", backLabel: "Menu" };
  if (id >= 118 && id <= 125) return { title: "Planned payments", backHref: "#menu", backLabel: "Menu" };
  if (id >= 127 && id <= 152) return { title: "Statistics", backHref: "#menu", backLabel: "Menu" };
  if (id === 193) return { title: "Backup and recovery", backHref: "#1", backLabel: "Settings" };
  if (id === 194) return { title: "About OpenWalley", backHref: "#1", backLabel: "Settings" };
  return { title: "Menu", backHref: "/home", backLabel: "Home" };
}

function statsTabForId(id: number): string {
  if (id >= 152) return "Assets";
  if (id >= 149) return "Reports";
  if (id >= 147) return "Credit";
  if (id >= 140) return "Spending";
  if (id >= 135) return "Cash flow";
  if (id >= 133) return "Outlook";
  return "Balance";
}

export default function ScreensPage() {
  const { ready } = useAppState();
  const [hash, setHash] = useState("menu");
  const [entryOpen, setEntryOpen] = useState(false);
  const [entryOpenSms, setEntryOpenSms] = useState(false);
  const [entryAutoVoice, setEntryAutoVoice] = useState(false);
  const [entryAutoReceipt, setEntryAutoReceipt] = useState(false);

  useEffect(() => {
    const sync = () => {
      const raw = location.hash.replace(/^#/, "");
      const num = Number(raw);
      if (num >= 185 && num <= 191) {
        location.replace(`/?tour=${num - 184}`);
        return;
      }
      if ([62, 63, 64, 126, 184].includes(num) || !raw) {
        setHash("menu");
        return;
      }
      if (num >= 153 && num <= 156) {
        location.replace("/home?view=records");
        return;
      }
      if (num >= 157 && num <= 160) {
        location.replace("/home#add-record");
        return;
      }
      setHash(raw);
      window.scrollTo(0, 0);
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  if (!ready) {
    return (
      <>
        <AppHeader />
        <main className="ow-main ow-main-narrow">
          <p className="ow-muted">Loading…</p>
        </main>
      </>
    );
  }

  const isMenu = hash === "menu" || hash === "";
  const id = Number(hash);
  const meta = routeTitle(hash);

  const renderContent = () => {
    if (isMenu) return <MenuScreen />;
    if (hash === "quick-links") return <QuickLinksSettingsScreen />;
    if (id === 1) return <SettingsWorkbench />;
    if (id === 2) return <ProfileScreen />;
    if (id === 3 || id === 4 || id === 29 || (id >= 34 && id <= 38) || id === 169) return <AccountsScreen />;
    if (id === 171) return <AccountsScreen initialDetail />;
    if (id >= 5 && id <= 26) return <CategoriesScreen />;
    if (id === 27 || id === 28 || id === 39) return <SimpleCollectionScreen collection="labels" title="Label name" placeholder="e.g. Work, Groceries" />;
    if ((id >= 30 && id <= 33) || id === 192) return <InvestmentsLoansScreen createMode={id === 192} />;
    if (id >= 40 && id <= 44) {
      return (
        <SimpleCollectionScreen
          collection="templates"
          title="Template name"
          placeholder="e.g. Coffee, Reload"
          extraFields={[
            { key: "Amount", label: "Amount" },
            { key: "Category", label: "Category" },
            { key: "Type", label: "Type (Expense / Income / Transfer)" },
          ]}
        />
      );
    }
    if (id === 45 || id === 46) return <SimpleCollectionScreen collection="filters" title="Saved filter name" placeholder="e.g. Monthly food" extraFields={[{ key: "Query", label: "Keyword" }]} />;
    if (id >= 47 && id <= 55) return <SimpleCollectionScreen collection="rules" title="Rule name" placeholder="e.g. Uber → Travel" extraFields={[{ key: "Keywords", label: "Keywords" }, { key: "Category", label: "Category" }]} />;
    if (id === 56 || id === 57 || id === 70 || id === 71) return <CurrenciesScreen />;
    if (id === 58 || id === 167) return <PreferencesTogglesScreen id={58} />;
    if (id === 59) return <PrivacyLockSettings />;
    if (id === 60) return <PreferencesTogglesScreen id={60} />;
    if (id === 61) return <PrivacyScreen />;
    if (id === 67) return <ImportsExportsScreen mode="export" />;
    if (id === 68) return <ImportsExportsScreen mode="import" />;
    if (id >= 72 && id <= 75) return <LoyaltyCardsScreen />;
    if (id === 76 || id === 77) return <WarrantiesScreen />;
    if (id >= 78 && id <= 84) return <ShoppingListsScreen />;
    if (id >= 85 && id <= 95) return <GoalsScreen />;
    if (id >= 96 && id <= 113) return <DebtsScreen />;
    if (id >= 114 && id <= 117) return <BudgetsScreen />;
    if (id >= 118 && id <= 125) return <PaymentsScreen />;
    if (id >= 127 && id <= 152) return <StatisticsScreen initialTab={statsTabForId(id)} />;
    if (id === 193) return <BackupScreen />;
    if (id === 194) return <AboutScreen />;
    return <MenuScreen />;
  };

  const isStatsWide = id >= 127 && id <= 152;
  const dockActive = isStatsWide ? "stats" : id === 1 ? "settings" : "none";

  return (
    <>
      <AppHeader />
      <main className={`ow-main ${id === 1 || isStatsWide ? "" : "ow-main-narrow"}`}>
        <motion.div
          key={hash}
          initial={{ opacity: 0.01, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
          style={{ display: "grid", gap: 18 }}
        >
          {!isMenu && (
            <div style={{ display: "grid", gap: 6 }}>
              {meta.backHref.startsWith("#") ? (
                <a href={meta.backHref} style={{ display: "inline-flex", alignItems: "center", gap: 4, color: "var(--quiet)", textDecoration: "none", fontSize: 14, minHeight: 36 }}>
                  <ChevronLeft size={16} strokeWidth={1.9} />
                  {meta.backLabel}
                </a>
              ) : (
                <Link href={meta.backHref} style={{ display: "inline-flex", alignItems: "center", gap: 4, color: "var(--quiet)", textDecoration: "none", fontSize: 14, minHeight: 36 }}>
                  <ChevronLeft size={16} strokeWidth={1.9} />
                  {meta.backLabel}
                </Link>
              )}
              <h1 style={{ margin: 0, font: "650 32px/1.1 var(--heading)" }}>{meta.title}</h1>
            </div>
          )}
          {renderContent()}
        </motion.div>
      </main>
      <AppFooter />
      <FloatingDock
        active={dockActive}
        onNewRecord={() => {
          setEntryOpenSms(false);
          setEntryAutoVoice(false);
          setEntryAutoReceipt(false);
          setEntryOpen(true);
        }}
        onScanReceipt={() => {
          setEntryOpenSms(false);
          setEntryAutoVoice(false);
          setEntryAutoReceipt(true);
          setEntryOpen(true);
        }}
        onVoiceAdd={() => {
          setEntryOpenSms(false);
          setEntryAutoVoice(true);
          setEntryAutoReceipt(false);
          setEntryOpen(true);
        }}
        onPasteSms={() => {
          setEntryOpenSms(true);
          setEntryAutoVoice(false);
          setEntryAutoReceipt(false);
          setEntryOpen(true);
        }}
      />
      <RecordEntryDialog
        isOpen={entryOpen}
        onClose={() => {
          setEntryOpen(false);
          setEntryOpenSms(false);
          setEntryAutoVoice(false);
          setEntryAutoReceipt(false);
        }}
        initialOpenSms={entryOpenSms}
        autoStartVoice={entryAutoVoice}
        autoStartReceipt={entryAutoReceipt}
      />
    </>
  );
}
