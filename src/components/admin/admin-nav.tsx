"use client";

import {
  Activity,
  Boxes,
  CreditCard,
  ExternalLink,
  Eye,
  FileText,
  FolderTree,
  Megaphone,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Mail,
  MessageSquareText,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Send,
  Settings,
  Shield,
  ShoppingBag,
  ShoppingCart,
  Star,
  TrendingUp,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { logout } from "@/server/actions/admin-auth";
import type { AdminIdentity, AdminRole } from "@/server/auth/admin-session";
import { useAdminMode } from "@/components/admin/admin-mode-context";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

type NavLink = {
  label: string;
  href: string;
  role: AdminRole;
  icon: React.ComponentType<{ className?: string }>;
};

type NavSection = {
  title: string;
  items: NavLink[];
};

// 🌿 Normal Mode: Only necessary pages for daily operations
const normalNavItems: NavLink[] = [
  { label: "Dashboard", href: "/admin", role: "staff", icon: LayoutDashboard },
  { label: "Shop stats", href: "/admin/traffic", role: "staff", icon: TrendingUp },
  { label: "Products", href: "/admin/products", role: "staff", icon: Package },
  { label: "Categories", href: "/admin/categories", role: "staff", icon: FolderTree },
  { label: "Inventory", href: "/admin/inventory", role: "staff", icon: Boxes },
  { label: "Orders", href: "/admin/orders", role: "staff", icon: ShoppingCart },
  { label: "Customers", href: "/admin/customers", role: "admin", icon: Users },
  { label: "Marketing", href: "/admin/marketing", role: "admin", icon: Megaphone },
  { label: "Enquiries", href: "/admin/enquiries", role: "staff", icon: MessageSquareText },
  { label: "Reviews", href: "/admin/reviews", role: "staff", icon: Star },
];

// ⚡ Pro Mode: All pages and options across full store suite
const proNavSections: NavSection[] = [
  {
    title: "Overview",
    items: [
      { label: "Dashboard", href: "/admin", role: "staff", icon: LayoutDashboard },
      { label: "Shop stats", href: "/admin/traffic", role: "staff", icon: TrendingUp },
    ],
  },
  {
    title: "Catalog",
    items: [
      { label: "Products", href: "/admin/products", role: "staff", icon: Package },
      { label: "Categories", href: "/admin/categories", role: "staff", icon: FolderTree },
      { label: "Inventory", href: "/admin/inventory", role: "staff", icon: Boxes },
    ],
  },
  {
    title: "Sales & Fulfillment",
    items: [
      { label: "Orders", href: "/admin/orders", role: "staff", icon: ShoppingCart },
      { label: "Abandoned Carts", href: "/admin/abandoned", role: "admin", icon: ShoppingBag },
      { label: "Returns", href: "/admin/returns", role: "staff", icon: RotateCcw },
      { label: "Payments", href: "/admin/payments", role: "admin", icon: CreditCard },
      { label: "Razorpay Gateway", href: "/admin/razorpay", role: "owner", icon: Activity },
    ],
  },
  {
    title: "Customers & Leads",
    items: [
      { label: "Customers", href: "/admin/customers", role: "admin", icon: Users },
      { label: "Support Desk", href: "/admin/support", role: "staff", icon: LifeBuoy },
      { label: "Enquiries", href: "/admin/enquiries", role: "staff", icon: MessageSquareText },
      { label: "Subscribers", href: "/admin/subscribers", role: "admin", icon: Mail },
      { label: "Reviews", href: "/admin/reviews", role: "staff", icon: Star },
    ],
  },
  {
    title: "Marketing & Store",
    items: [
      { label: "Live Visual Preview", href: "/admin/preview", role: "staff", icon: Eye },
      { label: "Marketing", href: "/admin/marketing", role: "admin", icon: Megaphone },
      { label: "Email & Quotas", href: "/admin/email", role: "owner", icon: Send },
      { label: "Settings", href: "/admin/settings", role: "owner", icon: Settings },
    ],
  },
  {
    title: "System & Governance",
    items: [
      { label: "Team & Admins", href: "/admin/team", role: "owner", icon: Shield },
      { label: "Audit Logs", href: "/admin/audit", role: "owner", icon: FileText },
    ],
  },
];

const roleHierarchy: Record<AdminRole, number> = {
  owner: 3,
  admin: 2,
  staff: 1,
};

function hasRole(admin: AdminIdentity, required: AdminRole) {
  return roleHierarchy[admin.role] >= roleHierarchy[required];
}

const countText = (count: number) => (count > 99 ? "99+" : String(count));

/** The number of orders still to ship, on the right of the "Orders" link. */
function NavCount({ count }: { count: number }) {
  return (
    <span
      title="Orders not shipped yet"
      className="ml-2 inline-flex min-w-6 shrink-0 items-center justify-center rounded-full bg-red-50 px-2 py-0.5 text-[13px] font-semibold text-red-700 tabular-nums ring-1 ring-red-100"
    >
      {countText(count)}
      <span className="sr-only"> orders not shipped yet</span>
    </span>
  );
}

/** The same number as a small round badge on the icon, when the sidebar is minimised. */
function IconCount({ count }: { count: number }) {
  return (
    <span className="absolute -top-1 -right-1 flex min-w-4 items-center justify-center rounded-full bg-red-50 px-1 text-[10px] leading-4 font-semibold text-red-700 ring-1 ring-red-200">
      {countText(count)}
      <span className="sr-only"> orders not shipped yet</span>
    </span>
  );
}

/** The first letter of the admin's email, in a round avatar. */
function Avatar({ email }: { email: string }) {
  return (
    <span
      aria-hidden="true"
      className="flex size-9 shrink-0 items-center justify-center rounded-full bg-gray-200 text-sm font-semibold text-gray-700 uppercase"
    >
      {email.charAt(0)}
    </span>
  );
}

const itemClass = (active: boolean) =>
  `group flex items-center justify-between rounded-lg px-3 py-2.5 text-[15px] transition-colors ${
    active ? "bg-[#e7f3ee] font-semibold text-[#1f4d3c]" : "font-medium text-gray-800 hover:bg-gray-100 hover:text-gray-950"
  }`;

const iconClass = (active: boolean) => `size-5 shrink-0 ${active ? "text-[#2f6f57]" : "text-gray-600 group-hover:text-gray-900"}`;

const compactClass = (active: boolean) =>
  `group relative flex size-10 items-center justify-center rounded-lg transition-colors ${
    active ? "bg-[#e7f3ee] text-[#1f4d3c]" : "text-gray-600 hover:bg-gray-100 hover:text-gray-950"
  }`;

/**
 * The admin sidebar, in the same light gray as the page: dark text and icons, and the open page
 * marked with a soft gray background. Normal mode lists the daily pages; Pro mode lists every page
 * in sections. Minimised, it shows the icons only, with the names in tooltips.
 */
export function AdminNav({
  admin,
  ordersToProcess = 0,
  onNavigate,
  isCollapsed = false,
  onToggleCollapse,
}: {
  admin: AdminIdentity;
  /** Orders not shipped yet; shown as a badge on "Orders". */
  ordersToProcess?: number;
  onNavigate?: () => void;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
}) {
  const pathname = usePathname();
  const { isPro } = useAdminMode();

  const countFor = (href: string) => (href === "/admin/orders" ? ordersToProcess : 0);

  function isActive(href: string) {
    if (href === "/admin") return pathname === "/admin";
    return pathname === href || pathname.startsWith(href + "/");
  }

  const sections: NavSection[] = isPro ? proNavSections : [{ title: "", items: normalNavItems }];
  const visibleSections = sections
    .map((section) => ({ ...section, items: section.items.filter((item) => hasRole(admin, item.role)) }))
    .filter((section) => section.items.length > 0);

  // 1. Minimised sidebar: icons only.
  if (isCollapsed) {
    return (
      <TooltipProvider delayDuration={150}>
        <div className="flex h-full w-full select-none flex-col items-center justify-between overflow-hidden bg-gray-50 py-3 text-gray-900">
          <div className="flex w-full shrink-0 flex-col items-center gap-2 px-2 pb-3">
            <Tooltip>
              <TooltipTrigger asChild>
                <Link
                  href="/admin"
                  onClick={onNavigate}
                  aria-label="Dashboard"
                  className="flex size-10 items-center justify-center rounded-xl bg-[#2f6f57] text-white"
                >
                  <Boxes className="size-5" />
                </Link>
              </TooltipTrigger>
              <TooltipContent side="right">Ganga Handmade Export</TooltipContent>
            </Tooltip>

            {onToggleCollapse && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={onToggleCollapse}
                    aria-label="Expand sidebar"
                    className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-gray-200 hover:text-gray-900"
                  >
                    <PanelLeftOpen className="size-4" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="right">Expand sidebar</TooltipContent>
              </Tooltip>
            )}
          </div>

          <nav
            aria-label="Admin"
            className="no-scrollbar flex min-h-0 w-full flex-1 flex-col items-center gap-1 overflow-x-hidden overflow-y-auto px-2 py-2"
            style={{ scrollbarWidth: "none" }}
          >
            {visibleSections.map((section, index) => (
              <div
                key={section.title || "pages"}
                className={`flex w-full flex-col items-center gap-1 ${index > 0 ? "mt-2 border-t border-gray-200 pt-3" : ""}`}
              >
                {section.items.map((item) => {
                  const active = isActive(item.href);
                  const Icon = item.icon;
                  return (
                    <Tooltip key={item.href}>
                      <TooltipTrigger asChild>
                        <Link
                          href={item.href}
                          onClick={onNavigate}
                          aria-label={item.label}
                          aria-current={active ? "page" : undefined}
                          className={compactClass(active)}
                        >
                          <Icon className="size-5 shrink-0" />
                          {countFor(item.href) > 0 && <IconCount count={countFor(item.href)} />}
                        </Link>
                      </TooltipTrigger>
                      <TooltipContent side="right">{item.label}</TooltipContent>
                    </Tooltip>
                  );
                })}
              </div>
            ))}
          </nav>

          <div className="flex w-full shrink-0 flex-col items-center gap-1 border-t border-gray-200 px-2 pt-3">
            <Tooltip>
              <TooltipTrigger asChild>
                <Link
                  href="/"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="View live store"
                  className="flex size-9 items-center justify-center rounded-lg text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-950"
                >
                  <ExternalLink className="size-4" />
                </Link>
              </TooltipTrigger>
              <TooltipContent side="right">View live store</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <form action={logout}>
                  <button
                    type="submit"
                    aria-label="Sign out"
                    className="flex size-9 cursor-pointer items-center justify-center rounded-lg text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-950"
                  >
                    <LogOut className="size-4" />
                  </button>
                </form>
              </TooltipTrigger>
              <TooltipContent side="right">Sign out · {admin.email}</TooltipContent>
            </Tooltip>
          </div>
        </div>
      </TooltipProvider>
    );
  }

  // 2. Full sidebar.
  return (
    <div className="flex h-full w-full select-none flex-col justify-between overflow-hidden bg-gray-50 text-gray-900">
      <div className="flex shrink-0 items-center justify-between gap-2 px-4 pt-6 pb-5">
        <Link href="/admin" onClick={onNavigate} className="flex min-w-0 flex-1 items-center gap-2.5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#2f6f57] text-white">
            <Boxes className="size-5" />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-base font-semibold tracking-tight text-gray-950">Ganga Handmade</span>
            <span className="block text-[13px] text-gray-500">Shop manager</span>
          </span>
        </Link>
        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Minimise sidebar"
            aria-label="Minimise sidebar"
            className="hidden size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-gray-200 hover:text-gray-900 lg:flex"
          >
            <PanelLeftClose className="size-5" />
          </button>
        )}
      </div>

      <nav
        aria-label="Admin"
        className="no-scrollbar min-h-0 flex-1 space-y-5 overflow-x-hidden overflow-y-auto px-3 pb-3"
        style={{ scrollbarWidth: "none" }}
      >
        {visibleSections.map((section) => (
          <div key={section.title || "pages"}>
            {section.title && <p className="px-3 pb-1.5 text-[13px] font-semibold text-gray-500">{section.title}</p>}
            <div className="space-y-1">
              {section.items.map((item) => {
                const active = isActive(item.href);
                const Icon = item.icon;
                const count = countFor(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={itemClass(active)}
                  >
                    <span className="flex min-w-0 items-center gap-3.5">
                      <Icon className={iconClass(active)} />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {count > 0 && <NavCount count={count} />}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="shrink-0 space-y-1 border-t border-gray-200 p-3">
        <Link href="/" target="_blank" rel="noopener noreferrer" className={itemClass(false)}>
          <span className="flex min-w-0 items-center gap-3.5">
            <ExternalLink className={iconClass(false)} />
            <span className="truncate">View live store</span>
          </span>
        </Link>
        <div className="flex items-center gap-2.5 rounded-lg px-2 py-2">
          <Avatar email={admin.email} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-semibold text-gray-900">{admin.email}</p>
            <p className="text-[13px] text-gray-500 capitalize">{admin.role}</p>
          </div>
          <form action={logout} className="shrink-0">
            <button
              type="submit"
              title="Sign out"
              aria-label="Sign out"
              className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-gray-200 hover:text-gray-900"
            >
              <LogOut className="size-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
