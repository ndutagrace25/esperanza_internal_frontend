"use client";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { logout } from "@/lib/slices/authSlice";
import { cn } from "@/lib/utils";
import {
  BarChart3,
  Briefcase,
  BookOpen,
  ChevronDown,
  Coins,
  DollarSign,
  FileText,
  FileSignature,
  FolderTree,
  Globe,
  LogOut,
  Menu,
  Package,
  Percent,
  Plug,
  Receipt,
  KeyRound,
  MessageSquare,
  ShoppingCart,
  ShieldCheck,
  UserCog,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

type MenuItem = { name: string; icon: LucideIcon; href: string };
type MenuGroup = { name: string; items: MenuItem[] };

// Directors see everything, grouped because the list is long
const directorMenuGroups: MenuGroup[] = [
  {
    name: "Clients",
    items: [
      { name: "Potential Clients", icon: UserPlus, href: "/potential-clients" },
      { name: "Clients", icon: Briefcase, href: "/clients" },
      { name: "Clients Domains", icon: Globe, href: "/client-domains" },
      { name: "Client Integrations", icon: Plug, href: "/client-integrations" },
      {
        name: "Client Subscriptions",
        icon: KeyRound,
        href: "/client-subscriptions",
      },
    ],
  },
  {
    name: "Sales",
    items: [
      { name: "Quotations", icon: FileSignature, href: "/quotations" },
      { name: "Sales", icon: ShoppingCart, href: "/sales" },
      { name: "Invoices", icon: Receipt, href: "/invoices" },
      { name: "Sales People", icon: UserCog, href: "/sales-people" },
      { name: "Commissions", icon: Percent, href: "/commissions" },
    ],
  },
  {
    name: "Finance",
    items: [
      { name: "Business Analytics", icon: BarChart3, href: "/analytics" },
      { name: "Simaxis Revenue", icon: Coins, href: "/simaxis-revenue" },
      { name: "Expenses", icon: DollarSign, href: "/expenses" },
      { name: "Cheque Leaves", icon: BookOpen, href: "/cheque-leaves" },
    ],
  },
  {
    name: "Products & Jobs",
    items: [
      { name: "Products", icon: Package, href: "/products" },
      {
        name: "Product Categories",
        icon: FolderTree,
        href: "/product-categories",
      },
      { name: "Job Cards", icon: FileText, href: "/job-cards" },
    ],
  },
  {
    name: "Team & Messages",
    items: [
      { name: "Employees", icon: Users, href: "/employees" },
      { name: "Weekend Standby", icon: ShieldCheck, href: "/standby" },
      { name: "Bulk SMS", icon: MessageSquare, href: "/bulk-sms" },
    ],
  },
];

/**
 * Groups the user opened or closed. Kept outside React because every page renders its
 * own layout, which would otherwise forget them on each click. The group of the current
 * page is open unless closed by hand.
 */
let toggledGroups: Record<string, boolean> = {};

// Menu items visible to STAFF role
const staffMenuItems: MenuItem[] = [
  { name: "Employees", icon: Users, href: "/employees" },
  { name: "Clients", icon: Briefcase, href: "/clients" },
  { name: "Product Categories", icon: FolderTree, href: "/product-categories" },
  { name: "Products", icon: Package, href: "/products" },
  { name: "Job Cards", icon: FileText, href: "/job-cards" },
  { name: "Weekend Standby", icon: ShieldCheck, href: "/standby" },
];

function MenuLink({
  item,
  isActive,
  onClick,
}: {
  item: MenuItem;
  isActive: boolean;
  onClick?: () => void;
}) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onClick}
      aria-current={isActive ? "page" : undefined}
      className={cn(
        "flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors bg-card",
        isActive
          ? "bg-primary text-primary-foreground"
          : "text-foreground hover:bg-accent hover:text-accent-foreground"
      )}
    >
      <Icon className="h-5 w-5" />
      {item.name}
    </Link>
  );
}

function GroupedMenu({
  pathname,
  onItemClick,
}: {
  pathname: string;
  onItemClick?: () => void;
}) {
  const [toggled, setToggled] = useState(toggledGroups);

  return directorMenuGroups.map((group) => {
    const hasCurrentPage = group.items.some((item) => item.href === pathname);
    const isOpen = toggled[group.name] ?? hasCurrentPage;
    const id = `menu-${group.name.toLowerCase().replace(/[^a-z]+/g, "-")}`;
    return (
      <div key={group.name}>
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={id}
          onClick={() => {
            toggledGroups = { ...toggled, [group.name]: !isOpen };
            setToggled(toggledGroups);
          }}
          className={cn(
            "flex w-full items-center justify-between rounded-lg px-4 py-2.5 text-xs font-semibold uppercase tracking-wide transition-colors hover:bg-accent",
            hasCurrentPage ? "text-primary" : "text-muted-foreground"
          )}
        >
          {group.name}
          <ChevronDown
            className={cn(
              "h-4 w-4 transition-transform",
              !isOpen && "-rotate-90"
            )}
          />
        </button>
        {isOpen && (
          <div id={id} className="space-y-1 pb-2">
            {group.items.map((item) => (
              <MenuLink
                key={item.href}
                item={item}
                isActive={item.href === pathname}
                onClick={onItemClick}
              />
            ))}
          </div>
        )}
      </div>
    );
  });
}

interface SidebarContentProps {
  pathname: string;
  employee: {
    firstName: string;
    lastName: string;
    email: string;
    role: {
      name: string;
    } | null;
  } | null;
  onLogout: () => void;
  onItemClick?: () => void;
  isDirector: boolean;
}

const SidebarContent = ({
  pathname,
  employee,
  onLogout,
  onItemClick,
  isDirector,
}: SidebarContentProps) => (
  <div
    className="flex flex-col h-full bg-card"
    style={{ backgroundColor: "hsl(var(--card))" }}
  >
    {/* Logo */}
    <div
      className="flex items-center gap-3 p-6 border-b bg-card"
      style={{ backgroundColor: "hsl(var(--card))" }}
    >
      <div className="relative w-10 h-10">
        <Image
          src="/logo.jpeg"
          alt="Esperanza Logo"
          fill
          className="object-contain rounded"
        />
      </div>
      <div>
        <h1 className="font-bold text-lg text-foreground">Esperanza</h1>
        <p className="text-xs text-muted-foreground">Digital Solutions</p>
      </div>
    </div>

    {/* User Info */}
    {employee && (
      <div
        className="p-4 border-b bg-card"
        style={{ backgroundColor: "hsl(var(--card))" }}
      >
        <p className="text-sm font-medium text-foreground">
          {employee.firstName} {employee.lastName}
        </p>
        <p className="text-xs text-muted-foreground">{employee.email}</p>
      </div>
    )}

    {/* Menu Items */}
    <nav
      className="flex-1 p-4 space-y-1 overflow-y-auto bg-card"
      style={{ backgroundColor: "hsl(var(--card))" }}
    >
      {isDirector ? (
        <GroupedMenu pathname={pathname} onItemClick={onItemClick} />
      ) : (
        staffMenuItems.map((item) => (
          <MenuLink
            key={item.href}
            item={item}
            isActive={pathname === item.href}
            onClick={onItemClick}
          />
        ))
      )}
    </nav>

    {/* Logout Button */}
    <div
      className="p-4 border-t bg-card"
      style={{ backgroundColor: "hsl(var(--card))" }}
    >
      <Button
        variant="ghost"
        className="w-full justify-start text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950"
        onClick={onLogout}
      >
        <LogOut className="h-5 w-5 mr-3" />
        Logout
      </Button>
    </div>
  </div>
);

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const router = useRouter();
  const pathname = usePathname();
  const dispatch = useAppDispatch();
  const { employee } = useAppSelector((state) => state.auth);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isDirector = employee?.role?.name === "DIRECTOR";

  const handleLogout = () => {
    dispatch(logout());
    router.push("/login");
  };

  return (
    <div className="flex h-screen bg-background">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 md:border-r bg-card">
        <SidebarContent
          pathname={pathname}
          employee={employee}
          onLogout={handleLogout}
          isDirector={isDirector}
        />
      </aside>

      {/* Mobile Header */}
      <div className="md:hidden fixed top-0 left-0 right-0 z-50 bg-card border-b">
        <div className="flex items-center justify-between p-4">
          <div className="flex items-center gap-2">
            <div className="relative w-8 h-8">
              <Image
                src="/logo.jpeg"
                alt="Esperanza Logo"
                fill
                className="object-contain rounded"
              />
            </div>
            <div>
              <h1 className="font-bold text-sm">Esperanza</h1>
            </div>
          </div>
          <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-64 p-0 bg-card border-0">
              <SidebarContent
                pathname={pathname}
                employee={employee}
                onLogout={handleLogout}
                onItemClick={() => setMobileMenuOpen(false)}
                isDirector={isDirector}
              />
            </SheetContent>
          </Sheet>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 md:ml-64 pt-16 md:pt-0 overflow-y-auto">
        <div className="p-4 md:p-6 lg:p-8">{children}</div>
      </main>
    </div>
  );
}
